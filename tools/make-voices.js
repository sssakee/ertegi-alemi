#!/usr/bin/env node
/* Voice-over for the site, read by a real narrator.
     node tools/make-voices.js                 lists every line the site speaks:
                                               tools/lines.js (for tools/record.html),
                                               audio/DIKTORGA.md (script for the narrator),
                                               js/voices.js (map of the recordings that exist)
     node tools/make-voices.js --import DIR    takes the files saved by tools/record.html
                                               (audio__kendebai__01.webm …) from DIR, trims the
                                               silence, evens the loudness, saves them as mp3 in
                                               audio/ and refreshes js/voices.js. Needs ffmpeg. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const ctx = { window: {}, console };
vm.createContext(ctx);
for (const f of ['js/data.js', 'js/data-plus.js', 'js/data-new-tales.js', 'js/learning.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const D = ctx.window.DATA;

const ROLES = ['narrator', 'woman', 'girl', 'boy', 'man', 'hero', 'khan', 'old', 'oldwoman', 'witch', 'creature', 'giant'];
const ROLE_KK = { narrator: 'Диктор', woman: 'Әйел', girl: 'Қыз (Айару және қыздар)', boy: 'Ұл бала', man: 'Ер адам', hero: 'Батыр', khan: 'Хан', old: 'Қария', oldwoman: 'Кемпір', witch: 'Мыстан', creature: 'Жануар, құс', giant: 'Дәу' };
const linesOf = (sc) => sc.lines || (sc.text ? [{ t: sc.text }] : []);
const ready = D.TALES.filter((t) => !t.soon && !t.link);
const hash = (s) => { let h = 0x811c9dc5; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };

// Every line, in the order a narrator would read it. The key "role|text" is what js/audio.js looks up.
const lines = [], seen = new Set();
const add = (group, role, text, file, who) => {
  role = ROLES.includes(role) ? role : 'narrator';
  const key = role + '|' + text;
  if (seen.has(key)) return;
  seen.add(key);
  lines.push({ group, role, who: who || ROLE_KK[role], text, key, file: file || `audio/say/${hash(key)}.mp3` });
};
for (const t of ready) {
  let n = 0;
  t.scenes.forEach((sc) => linesOf(sc).forEach((l) => {
    n++;
    const w = l.who != null ? (sc.actors || [])[l.who] : null;
    add(`«${t.title}»`, w ? w.v || 'man' : 'narrator', l.t, `audio/${t.id}/${String(n).padStart(2, '0')}.mp3`, w && w.n);
  }));
}
const NOT_IN_TALE = 'Бұл туралы ертегіде айтылмаған, сондықтан ойдан айтпаймын. Жоғарыдағы сұрақтардың бірін таңдап көр!';
for (const [id, c] of Object.entries(D.CHARS)) {
  add('Кейіпкерлер', c.voice, c.intro, `audio/characters/${id}.mp3`, c.name);
  (c.qa || []).forEach((x) => add('Кейіпкерлер', c.voice, x.a, null, c.name));
  if ((c.qa || []).length) add('Кейіпкерлер', c.voice, NOT_IN_TALE, null, c.name);
}
D.PROVERBS.forEach((p, i) => add('Мақал-мәтелдер', 'narrator', p.t, `audio/proverbs/${String(i + 1).padStart(2, '0')}.mp3`, 'Диктор'));
const tn = (t) => (t ? `«${t.title}» ертегісі бойынша` : 'ертегілер бойынша');
[null].concat(ready.filter((t) => t.quiz)).forEach((t) => add('Айару', 'girl', `Сәлем, балалар! Мен — Айарумын. Бүгін ${tn(t)} біліміңді тексеріп көрейік! Дайынсыңдар ма?`, null, 'Айару'));
['А', 'В', 'С', 'Д', 'Өкінішке қарай, қате. Дұрыс жауап:', 'Дұрыс!', 'Суретке қара. Бұл қай кейіпкер?',
  'Жарайсың! Дұп-дұрыс!', 'Керемет! Сен нағыз білгірсің!', 'Бәрекелді! Тамаша жауап!',
  'Тамаша! Сен — нағыз ертегі білгірісің!', 'Жақсы нәтиже! Ертегілерді тағы көріп, қайта байқап көр.', 'Ештеңе етпейді! Ертегілерді көріп келіп, қайта ойнайық.',
  'Керемет! Оқиғаларды дұп-дұрыс ретке қойдың!', 'Сәл шатасты. Тағы бір байқап көрейік!',
  'Жарайсың! Кейіпкерлерді жақсы танисың!', 'Кейіпкерлер әлемін аралап шығып, қайта ойнайық!'].forEach((s) => add('Айару', 'girl', s, null, 'Айару'));
ready.forEach((t) => (t.quiz || []).forEach((q) => { add('Айару: сұрақтар', 'girl', `Балалар, ${q.q}`, null, 'Айару'); q.a.forEach((a) => add('Айару: жауаптар', 'girl', a, null, 'Айару')); }));
ready.filter((t) => t.order).forEach((t) => add('Айару', 'girl', `«${t.title}» ертегісінің оқиғаларын ретімен қой!`, null, 'Айару'));
Object.values(D.CHARS).forEach((c) => add('Айару', 'girl', `Бұл — ${c.name}.`, null, 'Айару'));

const write = (rel, s) => fs.writeFileSync(path.join(root, rel), s);
const exists = (f) => fs.existsSync(path.join(root, f));
const manifestPath = path.join(root, 'audio/recordings.json');
let recordings = {};
if (fs.existsSync(manifestPath)) recordings = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
else {
  const previous = { window: {} }; vm.createContext(previous);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/voices.js'), 'utf8'), previous);
  for (const [key, file] of Object.entries(previous.window.VOICE_CLIPS.clips)) recordings[file] = key;
}
const recorded = (line) => exists(line.file) && recordings[line.file] === line.key;

function importDir(dir) {
  const files = fs.readdirSync(dir).filter((f) => /^audio__.+\.(webm|ogg|m4a|mp4|wav|mp3|aac)$/i.test(f));
  let n = 0;
  for (const f of files) {
    const target = f.replace(/\.[^.]+$/, '').replace(/ \(\d+\)$/, '').split('__').join('/') + '.mp3';
    if (!lines.some((l) => l.file === target)) { console.log('skip (unknown line):', f); continue; }
    fs.mkdirSync(path.join(root, path.dirname(target)), { recursive: true });
    // trim leading/trailing silence, cut rumble, even out loudness, mono mp3
    const af = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,highpass=f=70,loudnorm=I=-17:LRA=9:TP=-1.5';
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, f), '-af', af, '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-q:a', '3', path.join(root, target)]);
    recordings[target] = lines.find(l => l.file === target).key;
    n++;
  }
  console.log(`imported ${n} of ${files.length} file(s)`);
}

const i = process.argv.indexOf('--import');
if (i > 0) importDir(path.resolve(process.argv[i + 1] || path.join(require('os').homedir(), 'Downloads')));

// js/voices.js: only the recordings that exist, so the site never asks for a missing file
const clips = {};
lines.forEach((l) => { if (recorded(l)) clips[l.key] = l.file; });
const tales = ready.filter(t => lines.some(l => l.file.startsWith('audio/' + t.id + '/') && recorded(l))).map(t => t.id);
fs.writeFileSync(manifestPath, JSON.stringify(recordings, null, 2) + '\n');
write('js/voices.js', `/* Generated by tools/make-voices.js — recorded narration ("role|text" -> file). */\nwindow.VOICE_CLIPS = ${JSON.stringify({ tales, clips })};\n`);
// tools/lines.js: everything to record, for tools/record.html
write('tools/lines.js', `/* Generated by tools/make-voices.js */\nwindow.LINES = ${JSON.stringify(lines.map(({ group, role, who, text, file }) => ({ group, role, who, text, file, done: recorded(lines.find(l => l.file === file)) })))};\nwindow.ROLE_KK = ${JSON.stringify(ROLE_KK)};\n`);
// audio/DIKTORGA.md: the same list as a printable script
let md = '# Дикторға арналған мәтін\n\nЕң оңай жолы — жазу беті: сайт серверін қосып, `http://localhost:8765/tools/record.html` адресін ашыңыз. Әр сөйлем экранда шығады, бір батырмамен жазып, тыңдап, сақтайсыз. Сосын:\n\n```bash\nnode tools/make-voices.js --import ~/Downloads\n```\n\nБасқа бағдарламада жазсаңыз, файлды төмендегі «Файл» бағанындағы атпен сақтаңыз.\n\n';
let group = '';
lines.forEach((l, k) => {
  if (l.group !== group) { group = l.group; md += `\n## ${group}\n\n| № | Кім | Дауыс | Мәтін | Файл |\n|---|---|---|---|---|\n`; }
  md += `| ${k + 1} | ${l.who} | ${ROLE_KK[l.role]} | ${l.text.replace(/\|/g, '/')} | \`${l.file}\` |\n`;
});
write('audio/DIKTORGA.md', md);
console.log(`lines: ${lines.length}, recorded: ${Object.keys(clips).length}, tales with narration: ${tales.length}`);
