/* Ертегілер әлемі — sound: a synthesised dombra score, sound effects and
   Kazakh voices. The dombra is a Karplus–Strong plucked string, effects are
   shaped noise and sine tones. Voices are the narrator's recordings (listed in
   js/voices.js by tools/make-voices.js), with the browser's own Kazakh voice
   as a fallback. */
(function () {
  'use strict';

  let ctx = null, master, musicBus, sfxBus, noiseBuf = null;
  const listeners = new Set();

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(master);
      const sr = ctx.sampleRate, n = sr * 2;
      noiseBuf = ctx.createBuffer(1, n, sr);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* ---------- dombra (Karplus–Strong plucked string) ---------- */
  const plucks = new Map();
  function pluckBuffer(freq, bright) {
    const key = Math.round(freq * 10) + (bright ? 'b' : '');
    if (plucks.has(key)) return plucks.get(key);
    const sr = ctx.sampleRate, len = Math.floor(sr * 1.8), N = Math.max(2, Math.round(sr / freq));
    const buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0), ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = (Math.random() * 2 - 1) * (bright ? 1 : 0.8);
    const decay = bright ? 0.9965 : 0.9952;
    for (let i = 0, k = 0; i < len; i++) {
      const a = ring[k], b = ring[(k + 1) % N];
      ring[k] = decay * 0.5 * (a + b);
      out[i] = a;
      k = (k + 1) % N;
    }
    plucks.set(key, buf);
    return buf;
  }
  function pluck(freq, t, vol, pan, bright) {
    const src = ctx.createBufferSource(); src.buffer = pluckBuffer(freq, bright);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright ? 4200 : 2600;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(lp); lp.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan || 0; g.connect(p); p.connect(musicBus); } else g.connect(musicBus);
    src.start(t);
  }

  // Original short motifs in Kazakh-sounding modes, as semitones above D3.
  // Each step: [melody semitone or null, strum the drone string?]
  const D3 = 146.83;
  const hz = (semi) => D3 * Math.pow(2, semi / 12);
  const SCORES = {
    epic: { bpm: 138, steps: [[7, 1], [null, 0], [10, 1], [7, 1], [null, 0], [5, 1], [3, 1], [null, 0], [5, 1], [7, 1], [null, 0], [3, 1],
      [2, 1], [null, 0], [3, 1], [5, 1], [null, 0], [3, 1], [0, 1], [null, 0], [2, 1], [3, 1], [5, 0], [7, 1]] },
    heroic: { bpm: 146, steps: [[12, 1], [null, 0], [11, 1], [9, 1], [null, 0], [7, 1], [9, 1], [null, 0], [7, 1], [5, 1], [null, 0], [4, 1],
      [5, 1], [null, 0], [7, 1], [9, 1], [null, 0], [7, 1], [5, 1], [4, 0], [2, 1], [0, 1], [null, 0], [7, 1]] },
    warm: { bpm: 112, steps: [[7, 1], [9, 0], [11, 1], [12, 1], [11, 0], [9, 1], [7, 1], [null, 0], [4, 1], [5, 0], [7, 1], [null, 1],
      [9, 1], [7, 0], [5, 1], [4, 1], [2, 0], [4, 1], [5, 1], [null, 0], [7, 1], [null, 0], [12, 1], [null, 1]] },
    calm: { bpm: 96, steps: [[7, 1], [null, 0], [5, 0], [7, 1], [null, 0], [9, 0], [7, 1], [null, 0], [5, 0], [4, 1], [null, 0], [2, 0],
      [0, 1], [null, 0], [2, 0], [4, 1], [null, 0], [5, 0], [7, 1], [null, 0], [null, 0], [7, 1], [null, 0], [null, 0]] },
    mystery: { bpm: 100, steps: [[3, 1], [null, 0], [1, 0], [0, 1], [null, 0], [null, 0], [3, 1], [null, 0], [7, 0], [6, 1], [null, 0], [3, 0],
      [5, 1], [null, 0], [3, 0], [1, 1], [null, 0], [0, 0], [-2, 1], [null, 0], [0, 0], [null, 1], [null, 0], [null, 0]] },
  };
  let musicTimer = 0, step = 0, nextT = 0, score = null, musicOn = false;
  function schedule() {
    if (!score) return;
    const dt = 60 / score.bpm / 2;
    while (nextT < ctx.currentTime + 0.25) {
      const [m, strum] = score.steps[step % score.steps.length];
      const accent = step % 3 === 0 ? 1 : 0.7;
      if (strum) { pluck(D3, nextT, 0.22 * accent, -0.2); pluck(D3 * 4 / 3, nextT + 0.012, 0.16 * accent, 0.1); }
      if (m != null) pluck(hz(m + 12), nextT + (strum ? 0.02 : 0), 0.26 * accent, 0.25, true);
      if (step % 24 === 0) pluck(D3 / 2, nextT, 0.2, 0);
      nextT += dt; step++;
    }
  }
  function music(mood) {
    if (!ensure()) return;
    score = SCORES[mood] || SCORES.calm;
    if (!musicOn) { step = 0; nextT = ctx.currentTime + 0.05; musicTimer = setInterval(schedule, 90); musicOn = true; }
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(Sound.musicEnabled ? 0.55 : 0, ctx.currentTime, 0.4);
  }
  function stopMusic() {
    if (!ctx || !musicOn) return;
    musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    const t = musicTimer; musicOn = false;
    setTimeout(() => clearInterval(t), 700);
  }
  function duck(on) { if (ctx && musicOn && Sound.musicEnabled) musicBus.gain.setTargetAtTime(on ? 0.22 : 0.55, ctx.currentTime, 0.2); }

  /* ---------- effects ---------- */
  function noise(t, dur, type, f0, f1, vol, q) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q || 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  function tone(t, freq, dur, vol, type, f1) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  const SFX = {
    hooves(t) { for (let i = 0; i < 12; i++) { const b = t + i * 0.26; noise(b, 0.08, 'lowpass', 260, 0, 0.5); noise(b + 0.09, 0.07, 'lowpass', 220, 0, 0.35); noise(b + 0.15, 0.06, 'bandpass', 1400, 0, 0.12, 2); } },
    magic(t) { [1046, 1318, 1568, 2093, 2637].forEach((f, i) => { tone(t + i * 0.09, f, 0.9, 0.12); tone(t + i * 0.09, f * 2.01, 0.5, 0.04); }); },
    whoosh(t) { noise(t, 0.55, 'bandpass', 300, 2400, 0.25, 1.4); },
    birds(t) { for (let i = 0; i < 5; i++) { const b = t + 0.2 + i * 0.32 + Math.random() * 0.1; tone(b, 2600, 0.09, 0.05, 'sine', 3800); tone(b + 0.12, 3400, 0.07, 0.04, 'sine', 2900); } },
    wind(t) { noise(t, 4, 'bandpass', 380, 520, 0.12, 0.8); },
    roar(t) { noise(t, 1.2, 'lowpass', 500, 140, 0.6); tone(t, 90, 1.1, 0.12, 'sawtooth', 60); },
    fire(t) { for (let i = 0; i < 18; i++) noise(t + Math.random() * 3, 0.04, 'highpass', 1800, 0, 0.12); noise(t, 3, 'lowpass', 300, 0, 0.12); },
    pop(t) { tone(t, 660, 0.12, 0.08, 'sine', 990); },
    win(t) { [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.08, f, 0.35, 0.1, 'triangle')); },
    lose(t) { [392, 330].forEach((f, i) => tone(t + i * 0.14, f, 0.3, 0.07, 'triangle')); },
    door(t) { noise(t, 0.18, 'lowpass', 900, 200, 0.3); },
    chime(t) { tone(t, 1568, 1.2, 0.08); tone(t + 0.15, 2093, 1.2, 0.06); },
  };
  function sfx(name) {
    if (!Sound.sfxEnabled || !SFX[name] || !ensure()) return;
    SFX[name](ctx.currentTime + 0.02);
  }

  /* ---------- voices ---------- */
  // Role → preferred voice gender and pitch/rate. Browsers offer at most two
  // Kazakh voices (Microsoft Edge: Aigul, female; Daulet, male), so children
  // and girls are made with a brighter pitch. Pitch stays within ±10%: stronger
  // shifts smear Kazakh vowels (ә, ө, ү, ұ, ы). Khan and giant keep their deep voices on purpose.
  const ROLES = {
    narrator: { g: 'f', pitch: 1, rate: 0.9 },
    man: { g: 'm', pitch: 1, rate: 0.92 },
    hero: { g: 'm', pitch: 0.97, rate: 0.92 },
    old: { g: 'm', pitch: 0.92, rate: 0.86 },
    khan: { g: 'm', pitch: 0.82, rate: 0.9 },
    boy: { g: 'f', pitch: 1.1, rate: 0.95 },
    girl: { g: 'f', pitch: 1.08, rate: 0.94 },
    woman: { g: 'f', pitch: 1, rate: 0.92 },
    oldwoman: { g: 'f', pitch: 0.94, rate: 0.86 },
    witch: { g: 'f', pitch: 0.9, rate: 0.86 },
    creature: { g: 'm', pitch: 1.06, rate: 0.94 },
    giant: { g: 'm', pitch: 0.55, rate: 0.85 },
  };
  let kk = [];
  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    kk = vs.filter((v) => /^kk/i.test(v.lang));
    document.documentElement.classList.toggle('has-voice', kk.length > 0);
    listeners.forEach((f) => f());
  }
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener('voiceschanged', loadVoices); }
  function voiceFor(g, voices = kk) {
    const male = voices.find((v) => /daulet|дәулет|male|ер/i.test(v.name));
    const female = voices.find((v) => /aigul|айгүл|female/i.test(v.name)) || voices.find((v) => v !== male);
    return g === 'm' ? male || female || voices[0] : female || male || voices[0];
  }
  let speakToken = 0, currentAudio = null;
  function stopVoice() {
    speakToken++;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (currentAudio) { currentAudio.pause(); currentAudio = null; }
    duck(false);
  }
  // The narrator's recordings (js/voices.js) come first; the
  // browser's Kazakh voice is the fallback. Returns false when neither exists.
  const CLIPS = (window.VOICE_CLIPS && window.VOICE_CLIPS.clips) || {};
  const clipFor = (text, role) => CLIPS[(ROLES[role] ? role : 'narrator') + '|' + text];
  function tts(text, role, onend, localOnly = false) {
    const voices = localOnly ? kk.filter((v) => v.localService) : kk;
    if (!voices.length) return false;
    stopVoice();
    const tk = speakToken, r = ROLES[role] || ROLES.narrator;
    const u = new SpeechSynthesisUtterance(text.replace(/[«»—]/g, ' ').replace(/…/g, '.'));
    const v = voiceFor(r.g, voices); u.voice = v; u.lang = v.lang; u.pitch = r.pitch; u.rate = r.rate;
    let done = false;
    const fin = () => { if (done) return; done = true; duck(false); if (tk === speakToken && onend) onend(); };
    u.onend = fin; u.onerror = fin;
    duck(true);
    speechSynthesis.speak(u);
    return true;
  }
  function say(text, role, onend) {
    if (!Sound.voiceEnabled) return false;
    const clip = clipFor(text, role);
    if (clip) { play(clip, onend, () => { if (!tts(text, role, onend) && onend) onend(); }); return true; }
    return tts(text, role, onend);
  }
  // Several clips one after another (a question, then each answer with its letter).
  function sayParts(parts, role, onend) {
    if (!Sound.voiceEnabled) return false;
    if (!parts.every((p) => clipFor(p, role))) return say(parts.join(' '), role, onend);
    let i = 0; // play() only calls back while nothing else has started speaking
    const next = () => {
      if (i >= parts.length) { if (onend) onend(); return; }
      play(clipFor(parts[i++], role), () => {
        const token = speakToken;
        setTimeout(() => { if (token === speakToken) next(); }, 120);
      }, next);
    };
    next();
    return true;
  }
  let voiceAn = null; const lvBuf = new Uint8Array(512);
  // Loudness of the voice clip now playing, 0..1 (null when no analyser is attached).
  function level() {
    if (!voiceAn || !currentAudio || currentAudio.paused) return null;
    voiceAn.getByteTimeDomainData(lvBuf);
    let sum = 0; for (let i = 0; i < lvBuf.length; i++) { const v = (lvBuf[i] - 128) / 128; sum += v * v; }
    return Math.min(1, Math.sqrt(sum / lvBuf.length) * 5);
  }
  // Seconds into the voice clip now playing (null when none plays).
  const voiceTime = () => (currentAudio && !currentAudio.paused ? currentAudio.currentTime : null);
  // Play a recorded line; calls onfail() if the file is missing.
  function play(url, onend, onfail) {
    if (!Sound.voiceEnabled) { onfail(); return; }
    stopVoice();
    const tk = speakToken, a = new Audio(url);
    currentAudio = a;
    // Route the clip through an analyser so the speaking character's mouth can follow its loudness.
    voiceAn = null;
    if (ctx && ctx.state === 'running') {
      try { const src = ctx.createMediaElementSource(a), an = ctx.createAnalyser(); an.fftSize = 512; src.connect(an); an.connect(master); voiceAn = an; } catch (e) { voiceAn = null; }
    }
    let failed = false;
    const fail = () => { if (!failed && tk === speakToken) { failed = true; duck(false); onfail(); } };
    a.addEventListener('playing', () => duck(true));
    a.addEventListener('ended', () => { duck(false); if (tk === speakToken && onend) onend(); });
    a.addEventListener('error', fail);
    a.play().catch(fail);
  }
  // A tale has recorded narration if the voice map (js/voices.js) lists it; without the map, probe its first line.
  const probed = {};
  function hasRecording(taleId) {
    if (window.VOICE_CLIPS) return Promise.resolve(window.VOICE_CLIPS.tales.includes(taleId));
    if (probed[taleId]) return probed[taleId];
    probed[taleId] = new Promise((res) => {
      const a = new Audio(); let done = false;
      const fin = (v) => { if (!done) { done = true; res(v); } };
      a.addEventListener('loadedmetadata', () => fin(true));
      a.addEventListener('error', () => fin(false));
      setTimeout(() => fin(false), 2500);
      a.preload = 'metadata'; a.src = `audio/${taleId}/01.mp3`;
    });
    return probed[taleId];
  }

  const store = (k, d) => { try { const v = localStorage.getItem('ertegi:' + k); return v == null ? d : v === '1'; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem('ertegi:' + k, v ? '1' : '0'); } catch (e) { /* private mode */ } };
  const Sound = {
    musicEnabled: store('music', true),
    sfxEnabled: store('sfx', true),
    voiceEnabled: store('voice', true),
    hasVoice: () => kk.length > 0 || Object.keys(CLIPS).length > 0,
    hasClip: (text, role) => !!clipFor(text, role),
    hasTTS: (localOnly = false) => kk.some((v) => !localOnly || v.localService),
    sayDraft: (text, role, onend) => Sound.voiceEnabled && tts(text, role, onend, true),
    onVoices: (f) => listeners.add(f),
    unlock: ensure,
    music, stopMusic, sfx, say, sayParts, play, stopVoice, hasRecording, level, voiceTime,
    setMusic(v) { this.musicEnabled = v; save('music', v); if (ctx && musicOn) musicBus.gain.setTargetAtTime(v ? 0.55 : 0, ctx.currentTime, 0.2); },
    setSfx(v) { this.sfxEnabled = v; save('sfx', v); },
    setVoice(v) { this.voiceEnabled = v; save('voice', v); if (!v) stopVoice(); },
  };
  window.SOUND = Sound;
})();
