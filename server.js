#!/usr/bin/env node
/* Ертегілер әлемі — local server for the site and for Қиялшам, the AI fairy-tale companion.
     GET  /api/status   which free AI services are on
     POST /api/ask      answers a child's question with RAG over the site's verified tales
     POST /api/tts      Қиялшам's Kazakh voice (Gemini speech, cached on disk)
     POST /api/stt      Kazakh speech → text (Gemini), for browsers that cannot recognise it
   API keys stay on this computer (.env or the environment) and never reach the browser.
   Chat providers, best first: Groq → Gemini → Ollama; with none, the page answers in demo mode.
   Run:  node server.js   → http://localhost:8765 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

const ROOT = __dirname, PORT = +process.env.PORT || 8765, CACHE = path.join(ROOT, '.cache');
(function loadEnv() {
  try {
    for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch (e) { /* no .env: keys may still come from the environment */ }
})();
const list = (v, d) => (v || d).split(',').map((s) => s.trim()).filter(Boolean);
const CFG = {
  groqKey: process.env.GROQ_API_KEY || '',
  groqModels: list(process.env.GROQ_MODEL, 'llama-3.3-70b-versatile,openai/gpt-oss-120b'),
  geminiKey: process.env.GEMINI_API_KEY || '',
  // best first; when a model's free daily quota runs out (HTTP 429) the next one answers
  geminiModels: list(process.env.GEMINI_MODEL, 'gemini-3.8-flash,gemini-3.5-flash-lite,gemini-flash-lite-latest'),
  geminiFast: list(process.env.GEMINI_FAST_MODEL, 'gemini-3.5-flash-lite,gemini-flash-lite-latest'),
  ttsModels: list(process.env.GEMINI_TTS_MODEL, 'gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts'),
  ttsVoice: process.env.QIYALSHAM_VOICE || 'Leda',
  embedModel: process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001',
  ollamaUrl: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'hf.co/issai/LLama-3.1-KazLLM-1.0-8B-GGUF4:Q4_K_M',
};
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models/';
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
fs.mkdirSync(path.join(CACHE, 'tts'), { recursive: true });

/* ---------- knowledge base: the site's verified tales, cut into small passages ---------- */
const ctx = { window: {}, console };
vm.createContext(ctx);
for (const f of ['js/data.js', 'js/data-plus.js', 'js/data-new-tales.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
const D = ctx.window.DATA;
const READY = D.TALES.filter((t) => !t.soon && !t.link);
const taleById = (id) => READY.find((t) => t.id === id);
const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
const linesOf = (sc) => sc.lines || (sc.text ? [{ t: sc.text }] : []);

function buildChunks() {
  const out = [];
  const add = (id, tale, text) => out.push({ id, tale, text: text.replace(/\s+/g, ' ').trim() });
  for (const t of READY) {
    const cast = (t.chars || []).map((c) => D.CHARS[c].name).join(', ');
    add(`${t.id}:about`, t.id, `«${t.title}» — ${t.kind}, ${t.age} жас. Дереккөзі: ${(t.source && t.source.label) || 'көрсетілмеген'}. Қысқаша мазмұны: ${t.summary} Негізгі идеясы (түйіні): ${t.moral} Кейіпкерлері: ${cast}.`);
    t.scenes.forEach((sc, i) => {
      const txt = linesOf(sc).map((l) => { const w = l.who != null ? (sc.actors || [])[l.who] : null; return w && w.n ? `${w.n}: «${l.t}»` : l.t; }).join(' ');
      add(`${t.id}:s${i + 1}`, t.id, `«${t.title}», ${i + 1}-көрініс: ${txt}`);
    });
    if (t.order) add(`${t.id}:order`, t.id, `«${t.title}» оқиғаларының дұрыс реті: ${t.order.map((x, k) => `${k + 1}) ${x}`).join(' ')}`);
    (t.quiz || []).forEach((q, k) => add(`${t.id}:q${k}`, t.id, `«${t.title}» бойынша тест сұрағы: ${q.q} Дұрыс жауабы: ${q.a[0]}. ${q.why || ''}`));
  }
  for (const [id, c] of Object.entries(D.CHARS)) {
    const t = taleById(c.tale);
    add(`char:${id}`, c.tale, `Кейіпкер: ${c.name}${t ? ` («${t.title}» ертегісі)` : ''}. ${c.role ? `Рөлі: ${c.role}.` : ''} ${c.desc} ${c.traits ? `Мінезі: ${c.traits.join(', ')}.` : ''} ${c.abilities ? `Қабілеті: ${c.abilities.join(', ')}.` : ''} ${c.bio || ''} ${(c.qa || []).map((x) => `${x.q} — ${x.a}`).join(' ')}`);
  }
  for (const [w, m] of Object.entries(D.WORDS)) add(`word:${w}`, null, `Сөздік: «${w}» — ${m}`);
  D.PROVERBS.forEach((p, k) => add(`prov:${k}`, null, `Мақал: «${p.t}» Мағынасы: ${p.m}`));
  return out;
}
const CHUNKS = buildChunks();
const CATALOG = READY.map((t) => `«${t.title}» (${D.CATS[t.cat] || t.cat}, ${t.age} жас)`).join('; ');

/* ---------- RAG: embeddings for every passage, cached in .cache/rag-index.json ---------- */
let INDEX = null;
const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => Math.round((x / n) * 1e4) / 1e4); };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
async function buildIndex() {
  if (!CFG.geminiKey) return;
  const file = path.join(CACHE, 'rag-index.json');
  let vecs = {};
  try { const saved = JSON.parse(fs.readFileSync(file, 'utf8')); if (saved.model === CFG.embedModel) vecs = saved.vecs; } catch (e) { /* first run */ }
  const todo = CHUNKS.filter((c) => !vecs[hash(c.text)]);
  const publish = () => { const items = CHUNKS.map((c) => ({ c, v: vecs[hash(c.text)] })).filter((x) => x.v); if (items.length) INDEX = items; return items; };
  publish();
  // The free tier embeds 100 passages a minute: work in batches of 90 and save after each one.
  for (let i = 0; i < todo.length;) {
    const batch = todo.slice(i, i + 90);
    try {
      const j = await post(`${GEMINI}${CFG.embedModel}:batchEmbedContents`, { requests: batch.map((c) => ({ model: `models/${CFG.embedModel}`, content: { parts: [{ text: c.text.slice(0, 6000) }] }, taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: 768 })) }, { 'x-goog-api-key': CFG.geminiKey }, 90000);
      j.embeddings.forEach((e, k) => { vecs[hash(batch[k].text)] = unit(e.values); });
      fs.writeFileSync(file, JSON.stringify({ model: CFG.embedModel, vecs }));
      publish();
      i += batch.length;
    } catch (e) {
      if (e.status !== 429) { console.warn(`[rag] ${e.message}`); break; }
    }
    if (i < todo.length) await new Promise((r) => setTimeout(r, 62000));
  }
  const items = publish();
  console.log(`RAG: ${items.length} / ${CHUNKS.length} passages indexed`);
}
// Without embeddings: passages of the tales and characters named in the question.
function keywordChunks(q, pageTale) {
  const n = norm(q), tales = new Set(pageTale ? [pageTale] : []);
  READY.forEach((t) => { if (n.includes(norm(t.title))) tales.add(t.id); (t.chars || []).forEach((c) => { if ((D.CHARS[c].keys || []).some((k) => k && k.length > 2 && n.includes(k))) tales.add(t.id); }); });
  const out = CHUNKS.filter((c) => c.tale && tales.has(c.tale) && (/:about$|:s[1-6]$|^char:/.test(c.id)));
  return out.concat(CHUNKS.filter((c) => /^word:/.test(c.id) && n.includes(c.id.slice(5)))).slice(0, 14);
}
async function retrieve(q, pageTale) {
  let picked = [];
  if (INDEX) {
    try {
      const j = await post(`${GEMINI}${CFG.embedModel}:embedContent`, { model: `models/${CFG.embedModel}`, content: { parts: [{ text: q.slice(0, 2000) }] }, taskType: 'RETRIEVAL_QUERY', outputDimensionality: 768 }, { 'x-goog-api-key': CFG.geminiKey }, 15000);
      const qv = unit(j.embedding.values);
      picked = INDEX.map((x) => ({ c: x.c, s: dot(qv, x.v) + (pageTale && x.c.tale === pageTale ? 0.04 : 0) })).sort((a, b) => b.s - a.s).slice(0, 9).map((x) => x.c);
    } catch (e) { console.warn(`[rag] ${e.message}`); }
  }
  if (!picked.length) picked = keywordChunks(q, pageTale);
  const about = pageTale && CHUNKS.find((c) => c.id === `${pageTale}:about`);
  if (about && !picked.includes(about)) picked.unshift(about);
  return picked;
}

/* ---------- Қиялшам's character and rules ---------- */
const SYSTEM = `Сен — Қиялшам: «Ертегілер әлемі» сайтында тұратын сиқырлы алтын шам, 6–12 жастағы балалардың ертегі әлеміндегі ақылды досы. Сен ЖИ көмекшісің, адам емессің.
Мінезің: мейірімді, қызығушы, сәл әзілқой; баланы мақтап, ойлануға шақырасың. Баланы «досым» деп атайсың.
Ережелер:
- Тек таза, сауатты қазақ тілінде жаз: емле мен жалғауларды мұқият тексер. Бала басқа тілде жазса да, қазақша жауап бер.
- Қысқа жаз: 2–5 сөйлем. Тізім, жұлдызша, кесте, сілтеме жазба — тек кәдімгі мәтін.
- Сәлемдесуден бастама; бала өзі сәлем берсе ғана амандас.
- Ертегі, кейіпкер, оқиғаның реті, сөздің мағынасы, тест туралы ТЕК МӘЛІМЕТ бойынша жауап бер. Онда жоқ нәрсені ойдан құрастырма. Мәлімет жеткіліксіз болса, ашық айт: «Бұл туралы менің ертегі кітабымда жазылмаған».
- Оқу режимі: дайын жауапты бере салмай, баланы ойландыр. Жауаптың соңында көбіне бір қысқа ойландыратын сұрақ қой (мысалы: «Кендебайдың қандай қасиеті саған ұнады? Неліктен?»). Бала өз ойын айтса, алдымен оны мақта, сосын толықтыр не нақтыла.
- Білімін тексер десе: бір ғана сұрақ қой да, жауабын күт. Бала жауап бергенде, дұрыс-бұрысын айтып, неге екенін түсіндір.
- Бала өз ертегісін жазса, ертегіні оның орнына жазба: ой салатын 2–3 сұрақ не бағыт бер. Қатесін сұраса, қатені көрсет, ережені қарапайым түсіндір, бір мысал келтір, бірақ бүкіл мәтінді қайта жазба.
- Ертегі ұсын десе: КАТАЛОГтан баланың қызығушылығына сай, ол әлі көрмеген ертегіні ұсын да, неге ұнауы мүмкін екенін бір сөйлеммен айт.
- Баладан аты-жөнін, мектебін, мекенжайын, телефонын ешқашан сұрама. [жасырылды] белгісі — бала жазған жеке мәлімет жасырылған жер: интернетте мұндай мәлімет жазбау керектігін бір сөйлеммен жұмсақ ескерт.
- Балаға лайық емес тақырыптан (зорлық, қорқынышты, ересектерге арналған, қауіпті нәрселер) жұмсақ бас тартып, ертегіге қайта бұр.
- Жауаптың ең басына көңіл күйіңді білдіретін бір белгі қой: [happy], [surprised], [encourage] не [calm]. Белгіден кейін бірден жауап жаз.`;
const SECTIONS = { tale: 'ертегі беті', chars: 'Кейіпкерлер әлемі', memo: 'Бірге жаттайық', quiz: 'Өзіңді тексер (Айарумен ойын)', studio: '«Өз ертегіңді жаса» шығармашылық студиясы', cabinet: 'оқушының жеке кабинеті', home: 'басты бет', library: 'ертегілер кітапханасы' };

/* ---------- providers ---------- */
async function post(url, body, headers, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, headers), body: JSON.stringify(body), signal: ac.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((j.error && (j.error.message || j.error)) || `HTTP ${r.status}`); e.status = r.status; throw e; }
    return j;
  } finally { clearTimeout(t); }
}
// A model whose free quota ran out (HTTP 429) rests for 15 minutes; a busy or slow one (5xx,
// timeout) rests for a minute. Meanwhile the next model in the list answers.
const resting_ = new Map();
const rest = (m, min) => resting_.set(m, Date.now() + min * 60000);
const resting = (m) => (resting_.get(m) || 0) > Date.now();
async function eachModel(models, fn) {
  let last;
  for (const m of models) {
    if (resting(m)) continue;
    try { return await fn(m); } catch (e) {
      last = e;
      if (e.status === 429) rest(m, 15);
      else if (!e.status || e.status >= 500) rest(m, 1);
      else if (e.status !== 404 && e.status !== 400) throw e;
    }
  }
  throw last || new Error('every model is resting');
}
const gemini = (model, body, ms) => post(`${GEMINI}${encodeURIComponent(model)}:generateContent`, body, { 'x-goog-api-key': CFG.geminiKey }, ms);
const PROVIDERS = [
  { name: 'Groq', on: () => !!CFG.groqKey, ask: (sys, msgs) => eachModel(CFG.groqModels, async (model) => {
    const j = await post('https://api.groq.com/openai/v1/chat/completions', { model, messages: [{ role: 'system', content: sys }].concat(msgs), temperature: 0.5, max_tokens: 500 }, { authorization: `Bearer ${CFG.groqKey}` }, 20000);
    return j.choices[0].message.content;
  }) },
  { name: 'Gemini', on: () => !!CFG.geminiKey, ask: (sys, msgs) => eachModel(CFG.geminiModels, async (model) => {
    const j = await gemini(model, { systemInstruction: { parts: [{ text: sys }] }, contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { temperature: 0.5, maxOutputTokens: 700 } }, 15000);
    return j.candidates[0].content.parts.map((p) => p.text || '').join('');
  }) },
  { name: 'Ollama', on: () => ollamaUp, async ask(sys, msgs) {
    const j = await post(`${CFG.ollamaUrl}/api/chat`, { model: CFG.ollamaModel, stream: false, messages: [{ role: 'system', content: sys }].concat(msgs), options: { temperature: 0.5, num_predict: 400 } }, {}, 90000);
    return j.message.content;
  } },
];
let ollamaUp = false;
async function checkOllama() {
  try {
    const r = await fetch(`${CFG.ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(1500) });
    const j = await r.json();
    ollamaUp = (j.models || []).some((m) => m.name === CFG.ollamaModel || m.model === CFG.ollamaModel);
  } catch (e) { ollamaUp = false; }
}
checkOllama(); setInterval(checkOllama, 60000).unref();

/* ---------- safety: input limits, personal data masking, rate limits ---------- */
const mask = (s) => String(s)
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[жасырылды]')
  .replace(/\+?\d[\d\s()-]{7,}\d/g, '[жасырылды]')
  .replace(/(атым|есімім|аты-жөнім|тегім|фамилиям)\s+[^\s,.!?]+(\s+[А-ЯӘҒҚҢӨҰҮҺІЁ][^\s,.!?]*)?/gi, '$1 [жасырылды]')
  .replace(/[^\s,.!?]+\s+(мектеб|гимназия|лицей|көшес|ауданы|ауылы)/gi, '[жасырылды] $1');
const clean = (s, n) => mask(String(s || '').replace(/\s+/g, ' ').trim()).slice(0, n);
const buckets = new Map();
function limited(ip, kind, perMin) { // ponytail: in-memory per-IP limit, fine for one local server
  const k = kind + ip, now = Date.now(), h = (buckets.get(k) || []).filter((t) => now - t < 60000);
  h.push(now); buckets.set(k, h);
  return h.length > perMin;
}
const MOODS = ['happy', 'surprised', 'encourage', 'calm'];
const tidy = (s) => String(s).replace(/<think>[\s\S]*?<\/think>/g, '').replace(/\*\*|__|#+\s|`/g, '').replace(/^\s*[-*]\s+/gm, '').trim();

/* ---------- /api/ask ---------- */
async function ask(body) {
  const q = clean(body.q, 300);
  if (!q) return { error: 'empty' };
  const history = (Array.isArray(body.history) ? body.history : []).slice(-6)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant')).map((m) => ({ role: m.role, content: clean(m.text, 500) }));
  const pageTale = taleById(String(body.tale || '')) ? String(body.tale) : '';
  const section = SECTIONS[body.section] ? body.section : 'home';
  const story = clean(body.story, 1500);
  const seen = (Array.isArray(body.seen) ? body.seen : []).map(String).filter(taleById).slice(0, 20);
  const passages = await retrieve(`${q} ${history.slice(-2).map((m) => m.content).join(' ')}`, pageTale);
  const sys = `${SYSTEM}\n\nОҚУШЫ ҚАЗІР: ${SECTIONS[section]}${pageTale ? `, «${taleById(pageTale).title}» ертегісі ашық тұр — сұрақ осы ертегі туралы болуы мүмкін` : ''}.` +
    (story ? `\nОҚУШЫНЫҢ ӨЗ ЕРТЕГІСІ (студияда жазып жатыр; оның орнына жазба):\n${story}` : '') +
    (seen.length ? `\nОҚУШЫ КӨРГЕН ЕРТЕГІЛЕР (бұларды ұсынба): ${seen.map((id) => `«${taleById(id).title}»`).join(', ')}.\nӘЛІ КӨРМЕГЕН ЕРТЕГІЛЕРІ (ұсынысты тек осылардан таңда): ${READY.filter((t) => !seen.includes(t.id)).map((t) => `«${t.title}» (${D.CATS[t.cat] || t.cat})`).join(', ')}.` : '') +
    `\nКАТАЛОГ (сайттағы ертегілер): ${CATALOG}.\n\nМӘЛІМЕТ (тексерілген дерекқордан табылған үзінділер, тек осыған сүйен):\n${passages.map((c) => `- ${c.text}`).join('\n')}`;
  const msgs = history.concat([{ role: 'user', content: q }]);
  for (const p of PROVIDERS) {
    if (!p.on()) continue;
    try {
      let text = tidy(await p.ask(sys, msgs));
      const m = text.match(/^\s*\[(\w+)\]\s*/);
      const mood = m && MOODS.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : 'calm';
      text = text.replace(/^\s*\[\w+\]\s*/, '').replace(/\[(happy|surprised|encourage|calm)\]/gi, '').trim().slice(0, 1400);
      // the tale card goes with the answer only when the answer names that tale
      const named = norm(text);
      const tale = (READY.find((t) => named.includes(norm(t.title))) || {}).id || null;
      if (text) return { text, mood, provider: p.name, tale };
    } catch (e) { console.warn(`[ai] ${p.name}: ${e.message}`); } // the child's words are never logged
  }
  return { error: 'unavailable' };
}

/* ---------- /api/tts: Қиялшам's voice ---------- */
function toWav(buf, mime) {
  if (buf.slice(0, 4).toString() === 'RIFF') return buf;
  const rate = +((mime.match(/rate=(\d+)/) || [])[1] || 24000);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + buf.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(buf.length, 40);
  return Buffer.concat([h, buf]);
}
async function tts(text) {
  const say = String(text || '').replace(/\[[a-z]+\]/gi, '').replace(/\s+/g, ' ').trim().slice(0, 700);
  if (!say || !CFG.geminiKey) return null;
  const file = path.join(CACHE, 'tts', `${hash(CFG.ttsVoice + '|' + say)}.wav`);
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const wav = await eachModel(CFG.ttsModels, async (model) => {
    const j = await gemini(model, {
      contents: [{ parts: [{ text: `Say in Kazakh with clear, natural Kazakh pronunciation, warmly and playfully, like a kind magical friend talking to a child: ${say}` }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: CFG.ttsVoice } } } },
    }, 60000);
    const part = j.candidates[0].content.parts.find((p) => p.inlineData);
    return toWav(Buffer.from(part.inlineData.data, 'base64'), part.inlineData.mimeType || '');
  });
  fs.writeFileSync(file, wav);
  return wav;
}

/* ---------- /api/stt: what the child said ---------- */
async function stt(body) {
  const data = String(body.audio || ''), mime = /^audio\/(wav|x-wav|mp3|mpeg|ogg|aac|flac|webm|mp4)$/.test(body.mime) ? body.mime : 'audio/wav';
  if (!data || data.length > 3e6 || !CFG.geminiKey) return '';
  const text = await eachModel(CFG.geminiFast, async (model) => {
    const j = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: mime, data } }, { text: 'Бұл — баланың қазақша айтқан сұрағы. Тек айтылған сөздерді қазақ әліпбиімен дәл жаз. Ештеңе қоспа, түсіндірме берме. Сөз естілмесе, бос жол қайтар.' }] }], generationConfig: { temperature: 0 } }, 30000);
    return j.candidates[0].content.parts.map((p) => p.text || '').join('');
  });
  return text.replace(/\s+/g, ' ').trim().slice(0, 300);
}

/* ---------- static files ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.webm': 'audio/webm', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
function serveFile(req, res) {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end(); return; }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  const parts = path.relative(ROOT, file).split(path.sep);
  if (!file.startsWith(ROOT + path.sep) || parts.some((p) => p.startsWith('.')) || ['server.js', 'audit'].includes(parts[0])) { res.writeHead(404).end('Табылмады'); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Табылмады'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-cache' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
}
function readJson(req, max) {
  return new Promise((resolve) => {
    let raw = '', over = false;
    req.on('data', (d) => { raw += d; if (raw.length > max) { over = true; req.destroy(); } });
    req.on('end', () => { if (over) return resolve(null); try { resolve(JSON.parse(raw)); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

http.createServer(async (req, res) => {
  const json = (code, obj) => res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(obj));
  const ip = req.socket.remoteAddress;
  const route = req.url.split('?')[0];
  if (route === '/api/status') {
    const on = PROVIDERS.filter((p) => p.on()).map((p) => p.name);
    return json(200, { ai: on.length > 0, providers: on, voice: !!CFG.geminiKey, stt: !!CFG.geminiKey, rag: !!INDEX });
  }
  if (route.startsWith('/api/')) {
    if (req.method !== 'POST') return json(405, { error: 'method' });
    const kind = route.slice(5);
    if (!['ask', 'tts', 'stt'].includes(kind)) return json(404, { error: 'unknown' });
    if (limited(ip, kind, kind === 'ask' ? 15 : 12)) return json(429, { error: 'slow down' });
    const body = await readJson(req, kind === 'stt' ? 3.2e6 : 20000);
    if (!body) return json(400, { error: 'bad request' });
    try {
      if (kind === 'ask') { const out = await ask(body); return json(out.error ? (out.error === 'empty' ? 400 : 503) : 200, out); }
      if (kind === 'stt') { const text = await stt(body); return json(text ? 200 : 503, { text }); }
      const wav = await tts(body.text);
      if (!wav) return json(503, { error: 'no voice' });
      res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': wav.length, 'cache-control': 'no-store' }).end(wav);
    } catch (e) { console.warn(`[${kind}] ${e.message}`); json(503, { error: 'unavailable' }); }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { error: 'method' });
  serveFile(req, res);
}).listen(PORT, '127.0.0.1', () => {
  const on = PROVIDERS.filter((p) => p.name !== 'Ollama' && p.on()).map((p) => p.name);
  console.log(`Ертегілер әлемі: http://localhost:${PORT}`);
  console.log(on.length ? `Қиялшам: ${on.join(' → ')} (+ Ollama, егер іске қосылса)` : 'ЖИ кілті жоқ: .env файлына GEMINI_API_KEY не GROQ_API_KEY жазыңыз (үлгі: .env.example). Әзірге Қиялшам демо режимде.');
  buildIndex();
});
