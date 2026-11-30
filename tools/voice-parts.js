#!/usr/bin/env node
/* Where a character speaks inside a recorded narration line.
   The ElevenLabs scripts (audio/script-*.txt) give each line's voices as segments:
     tale|NN|D:narrator words||ROLE:the character's words||D:narrator words
   For every line with a character segment this finds the pauses in audio/<tale>/NN.mp3 that best match
   the segment boundaries and writes js/voice-parts.js:
     window.VOICE_PARTS = { "<tale>/<NN>": [[from, to, "words"], …] }   (seconds, character segments in order)
   The player makes the character speak (mouth, gesture, speech bubble) while their words play.
   Where the voices change is first estimated by Gemini (GEMINI_API_KEY; answers cached in
   .cache/voice-hints.json), or by the words' share of the line without it, then snapped to a real pause.
   Lines whose recording no longer matches the text on screen are skipped and listed.
     node tools/voice-parts.js        (needs ffmpeg) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['js/data.js', 'js/data-plus.js', 'js/data-new-tales.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const linesOf = (sc) => sc.lines || (sc.text ? [{ t: sc.text }] : []);
const shown = {}; // "tale/NN" -> text on screen
for (const t of ctx.window.DATA.TALES) { let n = 0; (t.scenes || []).forEach((sc) => linesOf(sc).forEach((l) => { shown[`${t.id}/${String(++n).padStart(2, '0')}`] = l.t; })); }

const untag = (s) => s.replace(/\[[a-z ]+\]/g, '').replace(/\s+/g, ' ').trim();
const norm = (s) => untag(s).replace(/[«»"“”—–\-,.!?:;…()]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const letters = (s) => (untag(s).match(/\p{L}/gu) || []).length;

function pauses(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'silencedetect=noise=-36dB:d=0.1', '-f', 'null', '-'], { encoding: 'utf8' });
  const out = r.stderr || '', dur = +((out.match(/Duration: (\d+):(\d+):([\d.]+)/) || []).slice(1).reduce((a, v, i) => a + v * [3600, 60, 1][i], 0));
  const s = [...out.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]), e = [...out.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  return { dur, sil: s.map((a, i) => [a, e[i] == null ? dur : e[i]]) };
}

// Gemini's estimate of each segment's start and end, cached per line.
const HINTS = path.join(root, '.cache/voice-hints.json');
const hints = fs.existsSync(HINTS) ? JSON.parse(fs.readFileSync(HINTS, 'utf8')) : {};
async function hint(key, file, segs) {
  if (hints[key] || !process.env.GEMINI_API_KEY) return hints[key];
  const prompt = 'This Kazakh audio is read by several voices. Its transcript, split into consecutive segments, is:\n' + segs.map((s, i) => `${i}: ${s.text}`).join('\n') +
    '\nFor every segment give the time (seconds, 2 decimals) where its first word starts and its last word ends. Answer only JSON: [{"i":0,"start":0.00,"end":0.00}, ...]';
  for (const model of ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest']) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/mpeg', data: fs.readFileSync(file).toString('base64') } }, { text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
      });
      if (!r.ok) continue;
      const t = JSON.parse((await r.json()).candidates[0].content.parts.map((x) => x.text || '').join(''));
      if (Array.isArray(t) && t.length === segs.length) { hints[key] = t.map((x) => [+x.start, +x.end]); break; }
    } catch (e) { /* next model */ }
  }
  return hints[key];
}

// Gemini transcript of a stretch of a recording (cached), to check a candidate split.
async function heard(file, a, b) {
  const id = `${path.relative(root, file)}@${a}-${b}`;
  hints.stt = hints.stt || {};
  if (id in hints.stt || !process.env.GEMINI_API_KEY) return hints.stt[id] || '';
  const r = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, a - 0.03)), '-to', String(b + 0.05), '-i', file, '-ac', '1', '-ar', '16000', '-f', 'wav', '-'], { maxBuffer: 1e8 });
  for (const model of ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.8-flash']) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: r.stdout.toString('base64') } }, { text: 'Transcribe this Kazakh speech exactly in Kazakh Cyrillic. Only the words, nothing else.' }] }], generationConfig: { temperature: 0 } }),
      });
      if (!res.ok) continue;
      return (hints.stt[id] = (await res.json()).candidates[0].content.parts.map((x) => x.text || '').join(' ').trim());
    } catch (e) { /* next model */ }
  }
  return '';
}
// How well the character's stretches hold their words and only their words.
const words = (t) => norm(t).split(' ').filter(Boolean);
const near = (x, y) => x.slice(0, 3) === y.slice(0, 3) || x.slice(-3) === y.slice(-3);
async function score(file, segs, times) {
  let v = 0;
  for (let k = 0; k < segs.length; k++) {
    if (segs[k].role === 'D') continue;
    const want = words(segs[k].text), got = words(await heard(file, times[k][0], times[k][1]));
    v += want.filter((w) => got.some((g) => near(w, g))).length / want.length - 0.5 * got.filter((g) => !want.some((w) => near(w, g))).length / Math.max(1, want.length);
  }
  return v;
}

// Choose one pause per boundary: close to the estimate, and long.
function align(segs, file, h) {
  const { dur, sil } = pauses(file);
  const t0 = sil.length && sil[0][0] < 0.05 ? sil[0][1] : 0;
  const t1 = sil.length && sil[sil.length - 1][1] > dur - 0.05 ? sil[sil.length - 1][0] : dur;
  // pauses inside the speech (touching pauses merged)
  const cand = [];
  sil.filter(([x, y]) => x > t0 + 0.1 && y < t1 - 0.1).forEach((c) => { const l = cand[cand.length - 1]; if (l && c[0] - l[1] < 0.06) l[1] = c[1]; else cand.push(c.slice()); });
  const total = segs.reduce((n, s) => n + s.n, 0);
  let acc = 0;
  let expect = segs.slice(0, -1).map((s) => t0 + ((acc += s.n) / total) * (t1 - t0));
  const est = h && h.slice(0, -1).map((x, k) => (x[1] + h[k + 1][0]) / 2);
  if (est && est.every((v, k) => v > 0 && v < dur && (!k || v > est[k - 1]))) expect = est;
  // options per boundary: every pause, or no pause at the expected place (a voice change without a gap)
  const opts = expect.map((e) => cand.map((c) => ({ c, v: Math.abs((c[0] + c[1]) / 2 - e) - 0.8 * (c[1] - c[0]) })).concat([{ c: [e, e], v: 0.6 }]));
  const dp = opts.map((o) => o.map(() => ({ v: Infinity, from: -1 })));
  opts[0].forEach((o, j) => { dp[0][j] = { v: o.v, from: -1 }; });
  for (let k = 1; k < opts.length; k++) opts[k].forEach((o, j) => opts[k - 1].forEach((p, i) => {
    if (p.c[1] >= o.c[0] - 0.2) return; // keep the order, leave room for words
    const v = dp[k - 1][i].v + o.v;
    if (v < dp[k][j].v) dp[k][j] = { v, from: i };
  }));
  const pick = [];
  let j = dp[opts.length - 1].reduce((b, d, x, arr) => (d.v < arr[b].v ? x : b), 0);
  for (let k = opts.length - 1; k >= 0; k--) { pick.unshift(opts[k][j].c); j = dp[k][j].from; }
  const bounds = [[t0, t0]].concat(pick, [[t1, t1]]);
  return segs.map((s, k) => [bounds[k][1], bounds[k + 1][0]]);
}

// Splits checked by transcribing the stretches, where neither estimate was right: [from, to] per character segment.
const CHECKED = {
  'maqta/02': [null, [5.85, 7.62]],
  'qozhanasyr/04': [[2.2, 3.42], null],
  'qarlygash-quiryq/03': [[4.13, 5.42], [7.73, 8.33]],
};

(async () => {
const parts = {}, skipped = [];
for (const f of fs.readdirSync(path.join(root, 'audio')).filter((x) => /^script-.*\.txt$/.test(x))) {
  for (const row of fs.readFileSync(path.join(root, 'audio', f), 'utf8').split('\n')) {
    const m = row.match(/^([a-z-]+)\|(\d+)\|([A-Z]+:.*)$/);
    if (!m || !m[3].includes('||')) continue;
    const key = `${m[1]}/${m[2].padStart(2, '0')}`, file = path.join(root, 'audio', `${key}.mp3`);
    const segs = m[3].split('||').map((p) => { const [, role, text] = p.match(/^([A-Z]+):(.*)$/); return { role, text: untag(text), n: Math.max(1, letters(text)) }; });
    if (!fs.existsSync(file)) { skipped.push(`${key}: no recording`); continue; }
    if (norm(segs.map((s) => s.text).join(' ')) !== norm(shown[key] || '')) { skipped.push(`${key}: recording differs from the text on screen`); continue; }
    // two candidate splits (words' share, Gemini's estimate); keep the one whose stretches sound right
    let times = align(segs, file);
    const h = await hint(key, file, segs), alt = h && align(segs, file, h);
    if (alt && JSON.stringify(alt) !== JSON.stringify(times)) {
      const [a, b] = [await score(file, segs, times), await score(file, segs, alt)];
      if (b > a) times = alt;
      console.log(`  ${key}: ${b > a ? 'Gemini' : 'share'} split (${a.toFixed(2)} / ${b.toFixed(2)})`);
    }
    parts[key] = segs.map((s, k) => [+times[k][0].toFixed(2), +times[k][1].toFixed(2), s.role === 'D' ? '' : s.text.replace(/[,]$/, '')]).filter((p) => p[2]);
    (CHECKED[key] || []).forEach((t, k) => { if (t) parts[key][k] = [t[0], t[1], parts[key][k][2]]; });
  }
}
fs.writeFileSync(path.join(root, 'js/voice-parts.js'), '/* Generated by tools/voice-parts.js — when each character speaks inside a recorded line (seconds). */\nwindow.VOICE_PARTS = ' + JSON.stringify(parts) + ';\n');
console.log(`js/voice-parts.js: ${Object.keys(parts).length} lines`);
skipped.forEach((s) => console.log('  skipped ' + s));
fs.mkdirSync(path.dirname(HINTS), { recursive: true });
fs.writeFileSync(HINTS, JSON.stringify(hints));
})();
