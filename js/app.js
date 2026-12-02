/* Ертегілер әлемі — single-page app: router, home 3D story, cartoon player,
   audio read-along, characters you can talk to, Айару's games, memorising,
   the story studio and the site assistant. Open index.html through a local
   server (see README). */
(function () {
  'use strict';

  const { TALES, CHARS, PROVERBS, PICK } = window.DATA;
  const CATS = window.DATA.CATS;
  const PRIORITY = window.DATA.PRIORITY;
  const ART = window.ART, SOUND = window.SOUND;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = $('#main');
  const tale = (id) => TALES.find((t) => t.id === id);
  const ready = (t) => !t.soon && !t.link;
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ertegi:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) {
      try { localStorage.setItem('ertegi:' + k, JSON.stringify(v)); return true; }
      catch (e) {
        let notice = $('#save-error');
        if (!notice) { notice = document.createElement('p'); notice.id = 'save-error'; notice.setAttribute('role', 'alert'); document.body.appendChild(notice); }
        notice.textContent = 'Браузер сақтай алмады. Жұмысыңды «Жобаны сақтау» арқылы файлға жүктеп ал.';
        return false;
      }
    },
  };
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const linesOf = (sc) => sc.lines || (sc.text ? [{ t: sc.text }] : []);
  // Gaits (styles.css, tools/gait.js): cycle length and the ground the planted foot covers per cycle.
  const LOCO = /^(walk|run|gallop)$/, LEGLESS = /^(idle|talk|float|roll|wiggle)$/;
  function gaitOf(node, act) {
    // scale from a part's local units to stage units (rotation-proof)
    const k = (el) => { const m = node.getCTM().inverse().multiply(el.getCTM()); return Math.hypot(m.c, m.d); };
    const leg = $('.leg-l', node), quad = $('.leg-fn', node);
    if (quad) {
      const L = quad.getBBox().height * k(quad), fast = act !== 'walk', cyc = fast ? 0.52 : 1.1;
      return { cyc, v: (fast ? 0.64 / 0.3 : 1) * L / cyc }; // hoof sweep per stance, from the leg's full height
    }
    if (leg) {
      const lk = parseFloat(getComputedStyle(leg).getPropertyValue('--lk')) || 1, run = act !== 'walk', cyc = (run ? 0.62 : 1) * Math.sqrt(lk);
      return { cyc, v: (run ? 81.4 / 0.375 : 61.5 / 0.5) * lk * k(leg) / cyc };
    }
    return null;
  }

  const readTime = (text) => Math.min(14000, Math.max(2600, text.length * 62));

  /* ---------- icons ---------- */
  const ic = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    play: ic('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
    pause: ic('<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>'),
    prev: ic('<path d="M18 5 9 12l9 7zM6 5v14"/>'),
    next: ic('<path d="m6 5 9 7-9 7zM18 5v14"/>'),
    sound: ic('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'),
    music: ic('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    cc: ic('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/>'),
    full: ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    film: ic('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M3 15h18M8 4v5M16 4v5M8 15v5M16 15v5"/>'),
    ear: ic('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="5" height="7" rx="2"/><rect x="16" y="13" width="5" height="7" rx="2"/>'),
    users: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/>'),
    book: ic('<path d="M3 6c3-1.5 6-1.5 9 1 3-2.5 6-2.5 9-1v13c-3-1.5-6-1.5-9 1-3-2.5-6-2.5-9-1zM12 7v13"/>'),
    star: ic('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
    spark: ic('<path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8z"/>'),
    arrow: ic('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    upright: ic('<path d="M7 17 17 7M8 7h9v9"/>'),
    down: ic('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    back: ic('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    x: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
    send: ic('<path d="M4 12 20 4l-6 16-3-7z"/>'),
    redo: ic('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    trash: ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    left: ic('<path d="M15 5l-7 7 7 7"/>'),
    right: ic('<path d="M9 5l7 7-7 7"/>'),
    flip: ic('<path d="M7 7h11l-3-3M17 17H6l3 3"/>'),
    print: ic('<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7"/>'),
    check: ic('<path d="M5 12l5 5 9-10"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
    clock: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    eye: ic('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    hide: ic('<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.1 6.1C3.6 7.8 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 4-.9"/>'),
    pointer: ic('<path d="M4 4l7 17 2.5-7.5L21 11z"/>'),
    bulb: ic('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>'),
    save: ic('<path d="M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7"/>'),
  };

  function setTitle(t) { document.title = (t ? t + ' — ' : '') + 'Ертегілер әлемі'; }
  const NO_VOICE = 'Бұл шолғышта қазақша дауыс табылмады, сондықтан мәтін экранда жазылып тұрады. Басқа шолғышта ашсаң, қазақша дауысты естуің мүмкін.';

  /* ---------- voice for one line: recording → Kazakh TTS → reading time ---------- */
  let lineToken = 0;
  function speakLine(taleId, n, text, role, onend) {
    const tk = ++lineToken;
    const done = () => { if (tk === lineToken && onend) onend(); };
    const tts = () => { if (tk !== lineToken) return; if (!SOUND.say(text, role, done)) setTimeout(done, readTime(text)); };
    if (!SOUND.voiceEnabled) { setTimeout(done, readTime(text)); return; }
    if (!taleId) { if (!SOUND.sayDraft(text, role, done)) setTimeout(done, readTime(text)); return; }
    SOUND.hasRecording(taleId).then((yes) => {
      if (tk !== lineToken) return;
      const recording = window.VOICE_CLIPS?.clips?.[role + '|' + text];
      if (yes && recording) SOUND.play(recording, done, tts); else tts();
    });
  }
  function stopLines() { lineToken++; SOUND.stopVoice(); }

  /* ---------- points ---------- */
  function award(n, key) {
    const earned = store.get('earned', []);
    if (!key || earned.includes(key)) return;
    store.set('earned', earned.concat(key));
    store.set('points', store.get('points', 0) + n);
  }

  /* ---------- shared bits ---------- */
  const FLYING = /^(qarlygash|dauit|torgai|uirek|qarga|masa|samuryq|qaz-ush)/;
  function coverScene(t, opts) {
    const painted = ART.cover && ART.cover(t.id);
    if (painted) return painted;
    const first = t.scenes && t.scenes[0];
    const fly = FLYING.test(t.cover);
    const s = Math.min(2.3, 580 / ART.height(t.cover));
    return ART.scene({ bg: first ? first.bg : 'steppe', tod: first ? first.tod : 'day', grade: t.grade, fx: opts && opts.fx && first ? first.fx : [], alt: t.title,
      actors: [{ a: t.cover, x: 800, y: fly ? 420 : 880, s: fly ? 2.4 : s, act: fly ? 'fly' : 'idle' }] }, { still: !(opts && opts.fx) });
  }
  const castOf = (t) => (t.chars || []).slice(0, 4).map((c) => `<span>${ART.portrait(CHARS[c].art, { alt: '', face: true })}</span>`).join('');

  function taleCard(t) {
    const badge = t.soon ? '<span class="badge badge-soon">Жақында</span>' : t.link ? '<span class="badge">Кейіпкер</span>' : PRIORITY.includes(t.id) ? '<span class="badge">Толық мультфильм</span>' : '';
    const href = t.link ? `#/ertegi/${t.link}/keyipkerler` : `#/ertegi/${t.id}`;
    return `<a class="tale-card${t.soon ? ' is-soon' : ''}" href="${href}">
      <span class="tale-thumb thumb">${coverScene(t)}${badge}</span>
      <span class="tale-body">
        <span class="tale-meta"><span class="tag">${esc(CATS[t.cat] || '')}</span>${t.age ? `<span class="tag gold">${esc(t.age)} жас</span>` : ''}${t.minutes && !t.soon ? `<span class="tag">${I.clock}${t.minutes} мин</span>` : ''}</span>
        <span class="tale-title">${esc(t.title)}</span>
        <span class="tale-sum">${esc(t.summary)}</span>
        <span class="tale-foot"><span class="mini-cast">${castOf(t)}</span><span class="tale-go">${I.arrow}</span></span>
      </span></a>`;
  }

  /* ---------- cartoon player ---------- */
  let current = null; // active player / reader, stopped on navigation

  class Player {
    constructor(el, scenes, opts) {
      this.el = el; this.scenes = scenes; this.opts = opts || {};
      this.i = -1; this.li = 0; this.playing = false; this.ended = false; this.token = 0; this.anims = []; this.timer = 0;
      this.cc = store.get('cc', true);
      this.hasNarration = SOUND.hasTTS(!this.opts.taleId) || !!window.VOICE_CLIPS?.tales.includes(this.opts.taleId);
      // Global line numbers (01, 02 …) match the recorded files audio/<tale>/<NN>.mp3.
      let n = 0; this.lineNo = scenes.map((sc) => linesOf(sc).map(() => ++n));
      el.innerHTML = `<div class="player paused" tabindex="0" aria-label="Мультфильм ойнатқышы. Бос орын пернесі — ойнату не тоқтату.">
        <div class="stage"><div class="stage-inner"></div><div class="card-layer"></div></div>
        <p class="subs" aria-live="polite"></p>
        <div class="controls">
          <div class="playback-main" role="group" aria-label="Ойнату">
            <button class="ctl" data-k="prev" aria-label="Алдыңғы кадр">${I.prev}</button>
            <button class="ctl ctl-main" data-k="play" aria-label="Ойнату">${I.play}</button>
            <button class="ctl" data-k="next" aria-label="Келесі кадр">${I.next}</button>
            <span class="ctl-count" aria-label="Кадр нөмірі"></span>
            <button class="ctl" data-k="full" aria-label="Толық экран">${I.full}</button>
          </div>
          <div class="playback-options" role="group" aria-label="Дыбыс пен мәтін">
            <button class="ctl" data-k="voice" aria-pressed="${SOUND.voiceEnabled}" aria-label="Дауыс">${I.sound}<span>Дауыс</span></button>
            <button class="ctl" data-k="music" aria-pressed="${SOUND.musicEnabled}" aria-label="Домбыра әуені">${I.music}<span>Әуен</span></button>
            <button class="ctl" data-k="cc" aria-pressed="${this.cc}" aria-label="Субтитр">${I.cc}<span>Мәтін</span></button>
          </div>
          <div class="segs" role="group" aria-label="Кадрлар">${scenes.map((_, i) => `<button class="seg" data-i="${i}" aria-label="${i + 1}-кадр"><span></span></button>`).join('')}</div>
        </div>
        ${this.hasNarration ? '' : `<p class="voice-note">${esc(NO_VOICE)}</p>`}
      </div>`;
      this.box = $('.player', el); this.stage = $('.stage-inner', el); this.subs = $('.subs', el); this.cards = $('.card-layer', el);
      $('.controls', el).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.i != null) { this.go(+b.dataset.i, true); return; }
        const k = b.dataset.k;
        if (k === 'play') this.toggle();
        if (k === 'prev') this.go(Math.max(0, this.i - 1), true);
        if (k === 'next') this.advance();
        if (k === 'voice') toggleVoice();
        if (k === 'music') { SOUND.setMusic(!SOUND.musicEnabled); b.setAttribute('aria-pressed', SOUND.musicEnabled); syncSwitches(); if (SOUND.musicEnabled && this.playing) SOUND.music(this.opts.mood); }
        if (k === 'cc') { this.cc = !this.cc; store.set('cc', this.cc); b.setAttribute('aria-pressed', this.cc); this.box.classList.toggle('no-cc', !this.cc); }
        if (k === 'full') this.toggleFull();
      });
      this.box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.box.classList.contains('expanded')) { e.preventDefault(); this.closeExpanded(); $('[data-k="full"]', this.box).focus(); return; }
        if (e.key === 'Tab' && this.box.classList.contains('expanded')) {
          const controls = $$('button:not(:disabled)', this.box).filter(b => b.getClientRects().length);
          const first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && (e.target === first || e.target === this.box)) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && e.target === last) { e.preventDefault(); first?.focus(); }
        }
        if (e.target !== this.box) return;
        if (e.key === ' ' || e.key === 'k') { e.preventDefault(); this.toggle(); }
        if (e.key === 'ArrowRight') this.advance();
        if (e.key === 'ArrowLeft') this.go(Math.max(0, this.i - 1), true);
      });
      this.box.classList.toggle('no-cc', !this.cc);
      this.renderScene(0, false);
      this.titleCard();
    }

    titleCard() {
      const o = this.opts;
      this.cards.innerHTML = `<div class="title-card"><p class="tc-kind">${esc(o.kind || '')}</p><h3 class="tc-title">${esc(o.title || '')}</h3>
        <button class="pill pill-lg tc-play">Мультфильмді бастау<span class="orb gold">${I.play}</span></button>
        <p class="tc-hint">${this.scenes.length} кадр${o.minutes ? ` · шамамен ${o.minutes} минут` : ''} · ${this.hasNarration ? 'қазақша дауыспен' : 'субтитрмен'} · домбыра әуенімен</p></div>`;
      $('.tc-play', this.cards).addEventListener('click', () => this.play());
    }

    endCard() {
      const o = this.opts;
      this.cards.innerHTML = `<div class="title-card"><p class="tc-kind">Соңы</p><h3 class="tc-title">Ертегі бітті!</h3>
        <div class="tc-row"><button class="btn btn-gold tc-again">${I.redo} Қайта көру</button>
        ${o.onChars ? `<button class="btn btn-ghost tc-chars">${I.users} Кейіпкерлермен сөйлесу</button>` : ''}
        ${o.quiz ? `<a class="btn btn-ghost" href="${o.quiz}">${I.star} Айарумен тексер</a>` : ''}</div></div>`;
      $('.tc-again', this.cards).addEventListener('click', () => this.go(0, true));
      const c = $('.tc-chars', this.cards); if (c) c.addEventListener('click', o.onChars);
    }

    // Camera keyframes for a scene: push (slow zoom in), pull (reveal), pan (follow a mover), close (on actor cf).
    camPlan(sc) {
      const acts = sc.actors || [];
      const fit = (p) => ({ z: p.z, x: Math.max(800 / p.z, Math.min(1600 - 800 / p.z, p.x)), y: Math.max(450 / p.z, Math.min(900 - 450 / p.z, p.y)) });
      const t = sc.cam || 'push';
      let from, to;
      if (t === 'close') {
        const a = acts[sc.cf || 0] || acts[0];
        const fy = a ? (a.y == null ? 800 : a.y) - ART.height(a.a) * (a.s || 1) * 0.6 : 450;
        from = { x: 800, y: 460, z: 1.04 }; to = { x: a ? a.x : 800, y: fy, z: 1.42 };
      } else if (t === 'pan') {
        const m = acts.find((a) => a.to != null);
        from = { x: m ? m.x : 660, y: 470, z: 1.16 }; to = { x: m ? m.to : 940, y: 470, z: 1.16 };
      } else if (t === 'pull') {
        from = { x: 800, y: 470, z: 1.24 }; to = { x: 800, y: 450, z: 1 };
      } else { from = { x: 800, y: 450, z: 1 }; to = { x: 800, y: 470, z: 1.1 }; }
      return { from: fit(from), to: fit(to) };
    }
    camTf(p) { return `translate(${(800 - p.x * p.z).toFixed(1)}px, ${(450 - p.y * p.z).toFixed(1)}px) scale(${p.z})`; }
    lyrTf(p, d) { return `translate(${((p.x - 800) * (1 - d)).toFixed(1)}px, ${((p.y - 450) * (1 - d) * 0.5).toFixed(1)}px)`; }
    applyCam(svg, p) {
      const cam = $('.cam', svg); if (cam) cam.style.transform = this.camTf(p);
      $$('.lyr', svg).forEach((l) => { l.style.transform = this.lyrTf(p, +l.dataset.d); });
    }

    // One shot per line of a dialogue scene: a close shot on whoever speaks; while the narrator
    // reads, the camera takes the next step of the scene's own path. Starts from where it is now.
    shot(sc, svg, line, i, n) {
      // A speaker on the move is followed by the scene's own path (pan) rather than a close shot of where they end up.
      const plan = this.camPlan(sc), w = line.who != null ? (sc.actors || [])[line.who] : null, a = w && w.to == null && !w.via ? w : null, k = (i + 1) / n;
      let p = { x: plan.from.x + (plan.to.x - plan.from.x) * k, y: plan.from.y + (plan.to.y - plan.from.y) * k, z: plan.from.z + (plan.to.z - plan.from.z) * k };
      if (a) {
        const h = ART.height(a.a) * (a.s || 1), z = Math.max(1.2, Math.min(1.38, 450 / h));
        p = { z, x: Math.max(800 / z, Math.min(1600 - 800 / z, a.to != null ? a.to : a.x)), y: Math.max(450 / z, Math.min(900 - 450 / z, (a.y == null ? 800 : a.y) - h * 0.66)) };
      }
      if (reduceMotion) { this.applyCam(svg, p); return; }
      const ease = { duration: a ? 1300 : Math.max(2600, readTime(line.t)), easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' };
      const cam = $('.cam', svg);
      if (cam) this.anims.push(cam.animate([{ transform: this.camTf(p) }], ease));
      $$('.lyr', svg).forEach((l) => { const d = +l.dataset.d; if (d !== 1) this.anims.push(l.animate([{ transform: this.lyrTf(p, d) }], ease)); });
    }

    renderScene(i, animate) {
      const sc = Object.assign({ grade: this.opts.grade, tale: this.opts.taleId }, this.scenes[i]);
      sc.alt = linesOf(sc).map(l => l.t).join(' ');
      this.anims.forEach((a) => a.cancel()); this.anims = [];
      const draw = () => {
        this.stage.innerHTML = ART.scene(sc);
        const svg = $('svg', this.stage);
        this.applyCam(svg, this.camPlan(sc).from);
        if (animate) this.startMotion(sc, svg);
      };
      if (animate && !reduceMotion && this.stage.firstChild) {
        this.stage.classList.remove('iris-in'); this.stage.classList.add('iris-out');
        SOUND.sfx('whoosh');
        // Own token: pausing mid-transition must still draw the new scene.
        const rk = this.rk = (this.rk || 0) + 1;
        setTimeout(() => { if (rk !== this.rk) return; draw(); this.stage.classList.remove('iris-out'); this.stage.classList.add('iris-in'); }, 330);
      } else draw();
      $$('.seg', this.el).forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
      $('.ctl-count', this.el).textContent = `${i + 1} / ${this.scenes.length}`;
    }

    startMotion(sc, svg) {
      const dur = linesOf(sc).reduce((n, l) => n + readTime(l.t) + 500, 0) + 600;
      if (!reduceMotion) {
        const moves = this.planMoves(sc, svg, Math.min(dur, 9000));
        const { from, to } = this.camPlan(sc);
        // A panning camera keeps pace with the actor it follows.
        const lead = sc.cam === 'pan' && moves.find((m) => m && m.a.to != null);
        const ease = { duration: lead ? lead.t + lead.wait + 500 : dur, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' };
        // Dialogue scenes are filmed shot by shot in runLine(); the others keep one slow camera move.
        if (!linesOf(sc).some((l) => l.who != null)) {
          const cam = $('.cam', svg);
          if (cam) this.anims.push(cam.animate([{ transform: this.camTf(from) }, { transform: this.camTf(to) }], ease));
          $$('.lyr', svg).forEach((l) => { const d = +l.dataset.d; if (d !== 1) this.anims.push(l.animate([{ transform: this.lyrTf(from, d) }, { transform: this.lyrTf(to, d) }], ease)); });
        }
        moves.forEach((m) => m && this.runMove(m));
        if (!this.playing) this.anims.forEach((a) => a.pause());
      }
      if (sc.sfx && this.playing) setTimeout(() => SOUND.sfx(sc.sfx), 250);
    }

    // Movers (to = end x, toY = end y, via = [[x, y], ...] waypoints). Walkers cross the stage at the speed
    // their own stride gives, so feet never skate; anything legless that moves with them keeps their pace.
    planMoves(sc, svg, avail) {
      const nodes = $$('.actor', svg);
      const moves = (sc.actors || []).map((a, k) => {
        const node = nodes[k];
        if ((a.to == null && a.via == null) || !node) return null;
        const y = a.y == null ? 800 : a.y, pts = [[a.x, y]].concat(a.via || [], [[a.to == null ? a.x : a.to, a.toY == null ? y : a.toY]]);
        const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), dist = segs.reduce((n, d) => n + d, 0);
        const act = a.act || 'idle', loco = LOCO.test(act) ? act : /^(idle|talk)$/.test(act) ? 'walk' : null;
        const g = loco && dist > 1 ? gaitOf(node, loco) : null;
        const m = { a, node, pts, segs, dist, act, loco: g ? loco : null, t: avail, wait: 0, cyc: 0 };
        if (g) {
          // natural pace; a slower cycle may stretch the move to fit the narration (a stroll, a canter), no further
          const tn = (dist / g.v) * 1000;
          m.t = Math.min(avail, tn * (loco === 'walk' ? 1.6 : 2.2));
          m.cyc = (g.cyc * m.t) / tn; m.wait = 260;
        }
        return m;
      });
      const pace = moves.find((m) => m && m.loco);
      moves.forEach((m) => { if (m && !m.loco && pace && LEGLESS.test(m.act)) { m.t = pace.t; m.wait = pace.wait; } });
      return moves;
    }

    runMove(m) {
      const { node, pts, segs, dist } = m;
      // face the way they go
      const dx = pts[pts.length - 1][0] - pts[0][0], pose = $('.pose', node), tf = pose && pose.getAttribute('transform');
      const sx = tf && tf.match(/scale\((-?[\d.]+)[ ,]+(-?[\d.]+)\)/);
      if (sx && Math.abs(dx) > 30 && (dx < 0) !== (+sx[1] < 0)) pose.setAttribute('transform', tf.replace(sx[0], `scale(${-sx[1]} ${sx[2]})`));
      let acc = 0;
      const frames = pts.map(([px, py], i) => ({ transform: `translate(${px}px,${py}px)`, offset: i ? (acc += segs[i - 1]) / (dist || 1) : 0 }));
      if (!dist) frames.forEach((f, i) => { f.offset = i / (frames.length - 1); });
      const mv = node.animate(frames, { duration: m.t, delay: m.wait, easing: m.loco ? 'linear' : 'ease-in-out', fill: 'forwards' });
      this.anims.push(mv);
      if (!m.loco) return;
      node.style.setProperty('--cyc', m.cyc.toFixed(3) + 's');
      const bodies = $$('.pose > .body, .pose > g > .body', node), swap = (x, y) => { node.classList.remove(x); node.classList.add(y); };
      const squash = (k, ms, easing) => bodies.map((b) => { const an = b.animate([{ transform: 'none' }, { transform: `translateY(${3 * k}px) scale(${1 + 0.05 * k}, ${1 - 0.08 * k})`, offset: 0.6 }, { transform: 'none' }], { duration: ms, easing }); this.anims.push(an); return an; });
      // anticipation: a small crouch, then the gait starts with the move; a settle when they arrive
      const antic = squash(1, m.wait, 'ease-in-out')[0];
      (antic ? antic.finished : Promise.resolve()).then(() => swap(m.act, m.loco), () => {});
      mv.finished.then(() => { swap(m.loco, LOCO.test(m.act) ? 'idle' : m.act); squash(0.8, 420, 'cubic-bezier(.3, 1.5, .5, 1)'); }, () => {});
    }

    go(i, play) {
      this.token++; clearTimeout(this.timer); stopLines();
      this.ended = false; this.i = i; this.li = 0; this.cards.innerHTML = '';
      if (play) this.setPlaying(true);
      this.renderScene(i, true);
      const tk = this.token;
      setTimeout(() => { if (tk === this.token) this.runLine(); }, reduceMotion ? 50 : 650);
    }

    // Make actors idxs the speakers (mouth, gesture, a bubble with their words over the first); [] silences everyone.
    // part: words inside a narrated line, where a long one also brings the camera in on the speaker.
    voice(sc, svg, idxs, text, part) {
      this.follow = null;
      $$('.speaking', svg).forEach((n) => n.classList.remove('speaking', 'lips'));
      const bl = $('.bubbles', svg); if (bl) bl.innerHTML = '';
      const nodes = $$('.actor', svg), a = (sc.actors || [])[idxs[0]];
      idxs.forEach((k) => nodes[k] && nodes[k].classList.add('speaking'));
      if (!a || !text) return;
      // the bubble goes over where the speaker is now, and travels with a speaker on the move (runLine's tick)
      const node = nodes[idxs[0]], at = () => Math.max(190, Math.min(1410, node ? new DOMMatrix(getComputedStyle(node).transform).e : a.x));
      const top = Math.max(150, (a.y == null ? 800 : a.y) - ART.height(a.a) * (a.s || 1) - 16);
      if (bl) { bl.innerHTML = ART.bubble(at(), top, a.n || '', text); fitBubble(bl); }
      this.follow = bl && (a.to != null || a.via) ? () => { const g = $('.sbubble', bl); if (g) g.setAttribute('transform', `translate(${at().toFixed(1)} ${top})`); } : null;
      if (part === undefined) SOUND.sfx('pop');
      else if (part && this.playing) this.shot(sc, svg, { who: idxs[0], t: text }, 0, 1);
    }

    runLine() {
      const tk = this.token, sc = this.scenes[this.i], lines = linesOf(sc), line = lines[this.li];
      const svg = $('svg', this.stage);
      const bl = svg && $('.bubbles', svg);
      if (svg) $$('.speaking', svg).forEach((n) => n.classList.remove('speaking', 'lips'));
      cancelAnimationFrame(this.lipRaf);
      if (bl) bl.innerHTML = '';
      if (!line) { this.subs.textContent = ''; return; }
      const who = line.who != null ? (sc.actors || [])[line.who] : null;
      this.subs.innerHTML = who && who.n ? `<b>${esc(who.n)}:</b> ${esc(line.t)}` : esc(line.t);
      // While the narrator reads, the characters on stage gesture with their mouths shut.
      if (svg) svg.classList.add('voiced');
      if (who && svg) this.voice(sc, svg, [line.who], line.t);
      if (svg && this.playing && lines.some((l) => l.who != null)) this.shot(sc, svg, line, this.li, lines.length);
      // A narrated line can hold a character's own words (js/voice-parts.js): they speak while those words play.
      const key = `${this.opts.taleId}/${String(this.lineNo[this.i][this.li]).padStart(2, '0')}`;
      const parts = !who && window.VOICE_PARTS && window.VOICE_PARTS[key], say = parts && window.DATA.SAY && window.DATA.SAY[key];
      if (svg && !reduceMotion && (who || say)) {
        let cur = -1;
        const tick = () => {
          if (say) {
            const t = SOUND.voiceTime(), k = t == null ? -1 : parts.findIndex((p) => t >= p[0] - 0.05 && t <= p[1] + 0.12);
            if (k !== cur) { cur = k; this.voice(sc, svg, k < 0 ? [] : [].concat(say[k]), k < 0 ? '' : parts[k][2], parts[k] && parts[k][1] - parts[k][0] > 1.2); }
          }
          // Lip-sync: the mouth opens with the recording's loudness; without an analyser it keeps its rhythmic flap.
          const v = SOUND.level ? SOUND.level() : null;
          if (v != null) $$('.speaking', svg).forEach((n) => { n.classList.add('lips'); n.style.setProperty('--mouth', v.toFixed(2)); });
          if (this.follow) this.follow();
          this.lipRaf = requestAnimationFrame(tick);
        };
        this.lipRaf = requestAnimationFrame(tick);
      }
      if (!this.playing) return;
      speakLine(this.opts.taleId, this.lineNo[this.i][this.li], line.t, who ? who.v || 'man' : 'narrator', () => {
        if (tk !== this.token || !this.playing) return;
        this.timer = setTimeout(() => {
          if (tk !== this.token || !this.playing) return;
          this.li++;
          if (this.li < lines.length) this.runLine(); else this.advance();
        }, 450);
      });
    }

    refreshVoice() {
      if (!this.playing) return;
      this.token++; clearTimeout(this.timer); this.runLine();
    }

    advance() { this.i < this.scenes.length - 1 ? this.go(this.i + 1, true) : this.end(); }
    async toggleFull() {
      if (document.fullscreenElement) { await document.exitFullscreen(); return; }
      if (this.box.classList.contains('expanded')) { this.closeExpanded(); return; }
      try {
        if (!this.box.requestFullscreen) throw new Error('unsupported');
        await this.box.requestFullscreen();
      } catch {
        this.box.classList.add('expanded'); document.body.classList.add('player-expanded');
        $('[data-k="full"]', this.box).setAttribute('aria-label', 'Толық экраннан шығу');
        this.box.focus({ preventScroll: true });
      }
    }
    closeExpanded() {
      this.box.classList.remove('expanded'); document.body.classList.remove('player-expanded');
      $('[data-k="full"]', this.box).setAttribute('aria-label', 'Толық экран');
    }
    setPlaying(p) {
      this.playing = p;
      const b = $('[data-k="play"]', this.el);
      b.innerHTML = p ? I.pause : I.play; b.setAttribute('aria-label', p ? 'Тоқтату' : 'Ойнату');
      this.box.classList.toggle('paused', !p);
      if (p) { SOUND.unlock(); SOUND.music(this.opts.mood); } else SOUND.stopMusic();
    }
    play() { if (this.i < 0 || this.ended) this.go(0, true); else this.resume(); }
    toggle() { this.playing ? this.pause() : this.play(); }
    pause() {
      if (!this.playing) return;
      this.token++; this.setPlaying(false); clearTimeout(this.timer); stopLines(); this.anims.forEach((a) => a.pause());
      if (!this.subs.textContent && this.i >= 0) this.runLine(); // paused before the first line showed: still show it
    }
    resume() { this.setPlaying(true); this.cards.innerHTML = ''; this.anims.forEach((a) => a.play()); this.runLine(); }
    end() { this.token++; clearTimeout(this.timer); stopLines(); this.setPlaying(false); this.ended = true; this.endCard(); SOUND.sfx('win'); award(5, this.opts.taleId && "film:" + this.opts.taleId); }
    destroy() { this.closeExpanded(); this.token++; clearTimeout(this.timer); cancelAnimationFrame(this.lipRaf); stopLines(); SOUND.stopMusic(); this.anims.forEach((a) => a.cancel()); }
  }

  // Size a speech bubble's box to its text once it is in the document.
  function fitBubble(root) {
    const g = $('.sbubble', root); if (!g) return;
    const text = $('.sb-text', g), name = $('.sb-name', g), box = $('.sb-box', g);
    try {
      const w = Math.max(text.getBBox().width, name ? name.getBBox().width : 0) + 52;
      box.setAttribute('x', (-w / 2).toFixed(0)); box.setAttribute('width', w.toFixed(0));
    } catch (e) { /* not rendered yet */ }
  }

  /* ---------- characters: talking portrait + verified Q&A ---------- */
  // text may be a list of parts (each a recorded clip), e.g. a question and its answers.
  function talk(box, text, role) {
    const actor = $('.actor', box); if (!actor) return;
    clearTimeout(box._t); actor.classList.add('speaking');
    const stop = () => actor.classList.remove('speaking');
    stopLines();
    const ok = Array.isArray(text) ? SOUND.sayParts(text, role, stop) : SOUND.say(text, role, stop);
    if (!ok) box._t = setTimeout(stop, Math.min(9000, String(text).length * 55));
  }
  const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
  // ponytail: word-stem overlap, swap for a real retriever when the QA lists grow large.
  const STOP = new Set(['сен', 'сені', 'сенің', 'саған', 'сенде', 'менің', 'маған', 'қалай', 'неге', 'неліктен', 'қандай', 'қашан', 'қайда', 'қанша', 'кім', 'кімге', 'кімді', 'нені', 'неден', 'деген', 'бар', 'ма', 'ме', 'ба', 'бе', 'па', 'пе', 'ғой', 'шы', 'ші', 'бір', 'және', 'мен', 'сол', 'осы', 'бұл']);
  function bestAnswer(c, q) {
    const words = norm(q).split(' ').filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.slice(0, 5));
    let best = null, score = 0;
    (c.qa || []).forEach((x) => {
      const qw = norm(x.q).split(' ').map((w) => w.slice(0, 5));
      const s = words.filter((w) => qw.includes(w)).length;
      if (s > score) { score = s; best = x; }
    });
    return best && score > 0 ? best.a : null;
  }

  function openCharDialog(id) {
    const c = CHARS[id]; if (!c) return;
    if (current && current.pause) current.pause();
    const contextId = location.hash.split('/')[1] === 'ertegi' ? location.hash.split('/')[2] : null;
    const context = tale(contextId);
    const t = context?.chars?.includes(id) ? context : tale(c.tale);
    const dlg = $('#dlg');
    const facts = [['Рөлі', c.role], ['Мінезі', (c.traits || []).join(', ')], ['Қабілеті', (c.abilities || []).join(', ')], ['Өмірбаяны', c.bio]].filter((f) => f[1]);
    dlg.innerHTML = `<div class="dlg-card char-dlg" style="--c:${t ? t.color : '#0E8A65'}">
      <button class="icon-btn dlg-x" aria-label="Жабу">${I.x}</button>
      <div class="char-stage">${ART.portrait(c.art, { alt: c.name })}</div>
      <div class="char-info">
        <p class="label">${t ? '«' + esc(t.title) + '» ертегісінен' : ''}</p>
        <h2 id="dlg-title">${esc(c.name)}</h2>
        <div class="qa-log"><div class="speech">${esc(c.intro)}</div></div>
        ${facts.length ? `<div class="facts">${facts.map(([k, v]) => `<div class="fact"><b>${k}</b>${esc(v)}</div>`).join('')}</div>` : ''}
        ${(c.qa || []).length ? `<p class="label" style="margin-top:6px">Кейіпкерге сұрақ қой</p><div class="chips">${c.qa.map((x, i) => `<button class="chip chip-sm" data-qa="${i}">${esc(x.q)}</button>`).join('')}</div>
        <form class="qa-form"><label class="sr" for="qa-in">Сұрағың</label><input id="qa-in" class="field" maxlength="120" autocomplete="off" placeholder="Өз сұрағыңды жаз…"><button class="btn btn-primary" type="submit" aria-label="Сұрау">${I.send}</button></form>` : ''}
        <div class="row"><button class="btn btn-ghost btn-sm say-again">${I.sound} Тағы тыңдау</button>${t ? `<a class="btn btn-ghost btn-sm" href="#/ertegi/${t.id}">${I.film} Ертегісін көру</a>` : ''}${`<button class="btn btn-ghost btn-sm qs-btn" type="button" data-qs="${esc(c.name + ' туралы айтшы. Ол неге осындай?')}"><span class="qs-mini">${ART.qiyalsham({ alt: '' })}</span>Қиялшамнан сұра</button>`}</div>
        ${SOUND.hasClip(c.intro, c.voice) || SOUND.hasTTS() ? '' : `<p class="voice-note small">${esc(NO_VOICE)}</p>`}
      </div></div>`;
    dlg.setAttribute('aria-labelledby', 'dlg-title');
    const box = $('.char-stage', dlg), log = $('.qa-log', dlg);
    const ask = (q, a) => {
      log.insertAdjacentHTML('beforeend', `<div class="speech me">${esc(q)}</div><div class="speech">${esc(a)}</div>`);
      log.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      stopLines(); clearTimeout(box._t); $('.actor', box)?.classList.remove('speaking');
    };
    $('.dlg-x', dlg).addEventListener('click', () => dlg.close());
    $('.say-again', dlg).addEventListener('click', () => talk(box, c.intro, c.voice));
    $$('[data-qa]', dlg).forEach((b) => b.addEventListener('click', () => { const x = c.qa[+b.dataset.qa]; ask(x.q, x.a); }));
    const f = $('.qa-form', dlg);
    if (f) f.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('#qa-in', dlg), q = inp.value.trim(); if (!q) return;
      inp.value = '';
      ask(q, bestAnswer(c, q) || 'Бұл туралы ертегіде айтылмаған, сондықтан ойдан айтпаймын. Жоғарыдағы сұрақтардың бірін таңдап көр!');
    });
    $$('a', dlg).forEach((a) => a.addEventListener('click', () => dlg.close()));
    dlg.showModal();
    talk(box, c.intro, c.voice);
    award(1, "character:" + id);
  }

  function charCard(id, opts) {
    const c = CHARS[id], t = tale(c.tale) || {};
    return `<button class="char-card" data-char="${id}" style="--c:${t.color || '#0E8A65'}">
      <span class="char-pic thumb">${ART.portrait(c.art, { alt: '' })}</span>
      <span class="char-name">${esc(c.name)}</span>
      ${opts && opts.showTale ? `<span class="char-tale">${esc(t.title)}</span>` : ''}
      <span class="char-hint">${I.sound} ${c.qa?.length ? 'Сұрақ қою' : 'Танысу'}</span></button>`;
  }
  function bindCharCards(root) {
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-char]'); if (b) openCharDialog(b.dataset.char); });
  }

  /* ---------- reveal on scroll ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.18 }) : null;
  function watchReveals(root) { $$('.rv:not(.in)', root).forEach((el) => (io ? io.observe(el) : el.classList.add('in'))); }

  /* ---------- smooth wheel scroll on the home story (lerp 0.09) ---------- */
  const Smooth = (() => {
    let on = false, target = 0, lastWheel = 0, raf = 0;
    const inner = (el) => {
      for (; el && el !== document.body; el = el.parentElement) {
        if (el.matches('dialog, .ai-panel, .drawer, textarea')) return true;
        const s = getComputedStyle(el);
        if (/(auto|scroll)/.test(s.overflowY + s.overflowX) && (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth)) return true;
      }
      return false;
    };
    const max = () => document.documentElement.scrollHeight - innerHeight;
    function onWheel(e) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || inner(e.target)) return;
      e.preventDefault();
      if (performance.now() - lastWheel > 400) target = scrollY;
      lastWheel = performance.now();
      target = Math.max(0, Math.min(max(), target + e.deltaY * (e.deltaMode === 1 ? 32 : 1)));
    }
    function loop() {
      raf = requestAnimationFrame(loop);
      if (performance.now() - lastWheel > 1800) return;
      const d = target - scrollY;
      if (Math.abs(d) > 0.5) scrollTo(0, scrollY + d * 0.09);
    }
    return {
      enable() { if (on || reduceMotion) return; on = true; target = scrollY; addEventListener('wheel', onWheel, { passive: false }); loop(); },
      disable() { if (!on) return; on = false; removeEventListener('wheel', onWheel); cancelAnimationFrame(raf); },
    };
  })();

  /* ---------- home: loader + 3D field + scroll story ---------- */
  const THEMES = {
    emerald: { name: 'Изумруд пен інжу', desc: 'Терең изумруд шарлар, жұмсақ інжу жарқылы.', color: '#0E8A65' },
    gold: { name: 'Алтын мен күн', desc: 'Алтын сақадай жылы, күн нұрлы шарлар.', color: '#E8A817' },
    sky: { name: 'Көгілдір аспан', desc: 'Кең даланың мөлдір, көгілдір аспаны.', color: '#4FB4F0' },
    tulip: { name: 'Қызғалдақ', desc: 'Көктемгі далада гүлдеген қызғалдақ.', color: '#E85D75' },
  };
  let home = null; // { holder, onScroll, field } while the home page is open
  let loaderShown = false;
  const mousePos = { x: 99, y: 99, isDown: false };
  addEventListener('pointermove', (e) => { mousePos.x = (e.clientX / innerWidth) * 2 - 1; mousePos.y = -(e.clientY / innerHeight) * 2 + 1; });
  addEventListener('pointerdown', () => { mousePos.isDown = true; });
  addEventListener('pointerup', () => { mousePos.isDown = false; });

  function renderHome() {
    setTitle('');
    document.body.classList.add('home');
    const rest = TALES.filter((t) => ready(t) && !PRIORITY.includes(t.id)).slice(0, 8);
    const tiles = [
      { href: '#/test', art: 'aiaru', title: 'Айарумен сұрақ-жауап', text: 'Сұрақтарға жауап беріп, ұпай жина.', c: '#E85D75' },
      { href: '#/test/order', art: 'tostik', title: 'Оқиғаны ретте', text: 'Ертегі оқиғаларын дұрыс ретке қой.', c: '#2F6FB5' },
      { href: '#/test/who', art: 'zhalmauyz', title: 'Кейіпкерді тап', text: 'Суретке қарап, кейіпкерді таны.', c: '#6B4A8F' },
      { href: '#/zhattayiq', art: 'ata', title: 'Бірге жаттайық', text: 'Мақал мен кейіпкер сөзін жатта.', c: '#0E8A65' },
      { href: '#/qurastyr', art: 'kendebai', title: 'Ертегі жаса', text: 'Өз мультфильміңді құрастыр.', c: '#E8A817' },
    ];
    main.innerHTML = `
      <section class="hsec hero" aria-labelledby="hero-title">
        <div class="hero-row">
          <div class="hero-in" id="hero-in">
            <p class="eyebrow">[ Қазақ халық ертегілері ]</p>
            <h1 id="hero-title" class="h-display">Ертегі әлеміне<br><em>қош келдің.</em></h1>
            <div class="row" style="margin-top:28px"><a class="pill pill-lg" href="#/ertegiler">Ертегі таңдау<span class="orb">${I.arrow}</span></a><a class="btn btn-ghost" href="#/ertegi/kendebai">${I.play} Мультфильм көру</a></div>
          </div>
          <div class="hero-side hero-in" id="hero-side">
            <p>Ертегіні мультфильмнен көр, қазақша дауыспен тыңда, кейіпкерлермен сөйлес — сосын өз ертегіңді жаса.</p>
            <p class="credit">© 2026 — Ертегілер әлемі</p>
            <p class="scroll-cue">${I.down} Төмен айналдыр</p>
          </div>
        </div>
      </section>
      <section class="hsec sec-drop" aria-labelledby="s2">
        <div class="grid12">
          <div class="span7">
            <p class="label rv">[ 01 — Көр ]</p>
            <h2 id="s2" class="h-section rv" style="transition-delay:.1s">Ертегі тіріліп,<br>мультфильмге айналады.</h2>
            <p class="sec-p rv" style="transition-delay:.2s">Әр ертегі — жеке әлем: батырлық дала, жұмбақ жер асты елі, жып-жылы киіз үй. Кейіпкерлер жүреді, шабады, сөйлейді; камера жақындайды, домбыра үні естіледі.</p>
          </div>
          <div class="span5 stats">
            <div class="stat glass rv" style="transition-delay:.2s"><div class="stat-top"><b>01</b>Мультфильм<span class="stat-dot"></span></div><div class="stat-v">${TALES.filter(ready).length} ертегі · жанды анимация</div><div class="stat-d">Камера, жарық, қар, от, сиқыр ұшқындары</div></div>
            <div class="stat glass rv" style="transition-delay:.3s"><div class="stat-top"><b>02</b>Кейіпкерлер<span class="stat-dot"></span></div><div class="stat-v">${Object.keys(CHARS).length} кейіпкер сөйлейді</div><div class="stat-d">Өзін таныстырады, сұраққа жауап береді</div></div>
            <div class="stat glass rv" style="transition-delay:.4s"><div class="stat-top"><b>03</b>Дыбыс<span class="stat-dot"></span></div><div class="stat-v">Диктор, бала, қыз дауысы</div><div class="stat-d">Домбыра әуені мен табиғат дыбыстары</div></div>
          </div>
        </div>
      </section>
      <section class="hsec sec-shape" aria-labelledby="s3">
        <div>
          <p class="label rv">[ 02 — Таны · Үйрен ]</p>
          <h2 id="s3" class="h-section rv" style="max-width:780px;transition-delay:.1s">Шашырап барып,<br>шаңыраққа жиналады.</h2>
        </div>
        <div class="shape-bottom">
          <p class="sec-p rv" style="transition-delay:.15s">Оюлы киіз доптар мен інжулер бір шаңыраққа жиналғандай, ертегі де бәрімізді бір шаңырақ астына жинайды. Кейіпкерлермен таныс, Айарумен біліміңді тексер, мақалды бірге жатта.</p>
          <span class="hint-pill rv" style="transition-delay:.28s">${I.pointer} Киіз доптарды курсормен шашырат</span>
        </div>
      </section>
      <section class="hsec sec-release" aria-labelledby="s4">
        <div style="max-width:820px">
          <p class="label rv">[ 03 — Жаса ]</p>
          <h2 id="s4" class="h-section rv" style="transition-delay:.12s">Ал енді —<br>өз ертегіңді жаса.</h2>
          <p class="sec-p rv" style="margin-inline:auto;transition-delay:.24s">Кейіпкерлер мен ортаны таңда, оқиғаны өз сөзіңмен жаз. Шеберхана кеңес береді, бірақ авторы — әрқашан өзің.</p>
          <div class="row rv" style="justify-content:center;margin-top:30px;transition-delay:.32s"><a class="pill pill-lg" href="#/qurastyr">Шеберханаға кіру<span class="orb gold">${I.upright}</span></a></div>
        </div>
      </section>
      <div class="home-after">
        <section class="wrap section" aria-labelledby="pr">
          <div class="sec-head row-between"><div><p class="label rv">[ Басты ертегілер ]</p><h2 id="pr" class="rv">Толық мультфильмдер</h2></div><a class="btn btn-ghost rv" href="#/ertegiler">Барлық ертегілер ${I.arrow}</a></div>
          <div class="tales-grid">${PRIORITY.map((id, i) => `<div class="rv" style="transition-delay:${i * 0.08}s">${taleCard(tale(id))}</div>`).join('')}</div>
        </section>
        <section class="wrap section" aria-labelledby="rl">
          <div class="sec-head row-between"><div><p class="label rv">[ Ертегілер сөресі ]</p><h2 id="rl" class="rv">Тағы да ертегілер</h2></div>
            <div class="rail-arrows rv"><button class="glass-btn" data-rail="-1" aria-label="Солға">${I.left}</button><button class="glass-btn" data-rail="1" aria-label="Оңға">${I.right}</button></div></div>
          <div class="rail" id="rail">${rest.map(taleCard).join('')}</div>
        </section>
        <section class="wrap section" aria-labelledby="pl">
          <div class="sec-head"><p class="label rv">[ Ойна да үйрен ]</p><h2 id="pl" class="rv">Ойын арқылы үйрен</h2></div>
          <div class="tiles">${tiles.map((s, i) => `<a class="tile rv" href="${s.href}" style="--c:${s.c};transition-delay:${i * 0.06}s"><span class="tile-pic thumb">${ART.portrait(s.art, { alt: '' })}</span><span class="tile-play">${I.play}</span><span class="tile-title">${s.title}</span><span class="tile-text">${s.text}</span></a>`).join('')}</div>
        </section>
        <section class="wrap section" id="about" aria-labelledby="ab">
          <div class="about glass rv">
            <div>
              <p class="label">[ Жоба туралы ]</p>
              <h2 id="ab" style="margin-top:14px">Генеративті ЖИ — ертегіге сурет, балаға шабыт</h2>
              <p class="lead">«Генеративті ЖИ технологиялары арқылы қазақ ертегілерін визуализациялау және оқушылардың шығармашылық қабілетін дамыту» жобасы.</p>
              <ul class="ticks">
                <li>${I.check}<span>Кейіпкерлер, кадрлар және басты беттегі көлемді әлем жасанды интеллект көмегімен кодпен салынды. Кейіпкер әр кадрда бірдей көрінеді.</span></li>
                <li>${I.check}<span>Ертегілер дереккөзбен салыстырылып, балаларға бейімделді. Әр ертегінің «Мәтін» бөлімінде дереккөзі көрсетілген.</span></li>
                <li>${I.check}<span>ЖИ көмекші тек тексерілген деректен жауап береді. Оқушыдан жеке дерек сұралмайды.</span></li>
              </ul>
            </div>
            <div class="pillars">
              <div class="pillar"><span class="num">01</span><b>Көр</b><span>Сапалы мультфильм, камера мен дыбыс</span></div>
              <div class="pillar"><span class="num">02</span><b>Таны</b><span>Кейіпкерлермен танысу және сөйлесу</span></div>
              <div class="pillar"><span class="num">03</span><b>Үйрен</b><span>Тыңда, оқы, Айарумен тексер, жатта</span></div>
              <div class="pillar"><span class="num">04</span><b>Жаса</b><span>Өз ертегіңді құрастыр, шеберхана кеңес береді</span></div>
            </div>
          </div>
        </section>
      </div>`;
    $$('[data-rail]', main).forEach((b) => b.addEventListener('click', () => { const r = $('#rail'); r.scrollBy({ left: r.clientWidth * 0.8 * +b.dataset.rail, behavior: 'smooth' }); }));
    startHome();
  }

  function startHome() {
    const bg = $('#bg'), head = $('#head');
    const control = { progress: 0, started: false };
    const holder = document.createElement('div');
    holder.className = 'field3d'; holder.setAttribute('aria-hidden', 'true'); holder.innerHTML = '<canvas></canvas>';
    document.body.insertBefore(holder, main);
    // The steppe with yurts and tale characters sits in front of the balls, so they float in its sky.
    const land = document.createElement('div');
    land.className = 'hero-land'; land.setAttribute('aria-hidden', 'true'); land.innerHTML = ART.landscape();
    document.body.insertBefore(land, main);
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const progress = scrollY / (innerHeight || 1);
        control.progress = progress;
        bg.dataset.stage = land.dataset.stage = progress > 1.55 ? '2' : progress > 0.7 ? '1' : '0';
        holder.style.opacity = progress > 3.4 ? '0' : '1';
        const away = Math.min(1, Math.max(0, (progress - 1.15) / 0.45));
        land.style.transform = `translateY(${(progress * 36 + away * 140).toFixed(1)}px)`;
        land.style.opacity = String(1 - away);
      });
    };
    home = { holder, land, onScroll, field: null };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    Smooth.enable();
    const reveal = () => { $$('.hero-in', main).forEach((e) => e.classList.add('shown')); head.classList.remove('hide-in'); head.classList.add('show-in'); };
    const color = (THEMES[store.get('theme', 'emerald')] || THEMES.emerald).color;
    let fieldReady = false;
    if (reduceMotion) { fieldReady = true; holder.remove(); }
    else import('./home3d.js').then((m) => {
      if (!home || home.holder !== holder) return;
      home.field = m.createField(holder, $('canvas', holder), control, mousePos, color, () => { fieldReady = true; });
    }).catch(() => { fieldReady = true; holder.remove(); }); // no WebGL / offline: the page still works without the 3D field
    setTimeout(() => { fieldReady = true; }, 6000);
    if (loaderShown) { const wait = () => (fieldReady ? (control.started = true, reveal()) : setTimeout(wait, 60)); wait(); return; }
    loaderShown = true;
    head.classList.add('hide-in');
    const ld = document.createElement('div');
    ld.className = 'loader'; ld.setAttribute('role', 'status');
    ld.innerHTML = `<span class="ld-mark" aria-hidden="true">${$('.brand-mark').innerHTML}</span><p class="ld-status">Ертегі әлемі ашылуда</p><span class="ld-bar"><span></span></span><p class="ld-count">000%</p>`;
    document.body.appendChild(ld);
    let v = 0, last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!fieldReady) v += (92 - v) * 1.7 * dt; else { v += (100 - v) * 6 * dt; if (v >= 99.4) v = 100; }
      $('.ld-bar span', ld).style.width = v + '%';
      $('.ld-count', ld).textContent = String(Math.round(v)).padStart(3, '0') + '%';
      if (v >= 100) {
        $('.ld-status', ld).textContent = 'Саяхат басталды';
        setTimeout(() => ld.classList.add('leaving'), 160);
        setTimeout(() => { ld.remove(); control.started = true; reveal(); }, 700);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function stopHome() {
    if (!home) return;
    removeEventListener('scroll', home.onScroll);
    if (home.field) home.field.destroy();
    home.holder.remove();
    home.land.remove();
    home = null;
    Smooth.disable();
    document.body.classList.remove('home');
    $('#bg').dataset.stage = 'page';
    $('#head').classList.remove('hide-in');
  }

  // Page headers get a small living scene from the tales beside the title.
  const HEAD_ART = {
    library: { bg: 'aul', tod: 'morning', actors: [{ a: 'ata', x: 640, y: 880, s: 1.5, act: 'talk', f: true }, { a: 'nemere', x: 880, y: 880, s: 1.5 }, { a: 'bala-saqa', x: 1060, y: 880, s: 1.5, f: true }, { a: 'kushik', x: 1240, y: 880, s: 1.4, f: true }] },
    chars: { bg: 'steppe', tod: 'day', actors: [{ a: 'kendebai-ride', x: 480, y: 890, s: 1.05 }, { a: 'tostik', x: 820, y: 880, s: 1.25 }, { a: 'aiaru', x: 1010, y: 880, s: 1.35, act: 'talk', f: true }, { a: 'tulki', x: 1220, y: 884, s: 1.4, f: true }] },
    memo: { bg: 'interior', tod: 'day', actors: [{ a: 'ata', x: 720, y: 900, s: 1.7, act: 'talk' }, { a: 'nemere', x: 980, y: 900, s: 1.6, f: true }] },
    studio: { bg: 'steppe', tod: 'evening', actors: [{ a: 'balalar', x: 640, y: 880, s: 1.5 }, { a: 'qyz', x: 860, y: 880, s: 1.4, act: 'talk', f: true }, { a: 'bauyrsaq', x: 1040, y: 880, s: 2.2, act: 'jump' }, { a: 'qarlygash', x: 1180, y: 520, s: 1.4, act: 'fly', f: true }] },
  };
  const headArt = (k) => `<figure class="head-art" aria-hidden="true">${ART.scene(HEAD_ART[k], { noVignette: true }).replace('preserveAspectRatio="xMidYMid slice"', 'preserveAspectRatio="xMidYMax slice"')}</figure>`;

  /* ---------- library ---------- */
  function renderLibrary() {
    setTitle('Ертегілер');
    const st = store.get('libraryFilters', { q: '', cat: 'all', age: 'all' });
    const cats = [['all', 'Барлығы']].concat(Object.entries(CATS).filter(([k]) => TALES.some((t) => t.cat === k)));
    const ages = [['all', 'Барлық жас'], ['6–8', '6–8 жас'], ['8–10', '8–10 жас'], ['10–12', '10–12 жас']];
    main.innerHTML = `<section class="wrap section page-enter">
      <div class="sec-head with-art"><div class="head-text"><p class="label">[ Кітапхана ]</p><h1>Ертегілер</h1><p class="lead">Ертегіні таңда: мультфильмін көр, дауыспен тыңда, кейіпкерлерімен сөйлес немесе мәтінін өзің оқы.</p></div>${headArt('library')}</div>
      <div class="filters">
        <label class="search">${I.search}<span class="sr">Ертегі іздеу</span><input type="search" id="q" placeholder="Ертегі не кейіпкер іздеу…" autocomplete="off"></label>
        <div class="chips" role="group" aria-label="Түрі бойынша">${cats.map(([k, v]) => `<button class="chip" data-cat="${k}" aria-pressed="${k === 'all'}">${esc(v)}</button>`).join('')}</div>
        <div class="chips" role="group" aria-label="Жасы бойынша">${ages.map(([k, v]) => `<button class="chip chip-sm" data-age="${k}" aria-pressed="${k === 'all'}">${esc(v)}</button>`).join('')}</div>
      </div>
      <p class="count" aria-live="polite"></p>
      <div class="tales-grid" id="grid"></div>
      <div class="empty" hidden>${ART.portrait('tulki', { alt: '' })}<p><b>Ештеңе табылмады.</b> Басқа сөзбен іздеп көр.</p></div>
    </section>`;
    const draw = () => {
      const q = st.q.trim().toLowerCase();
      store.set('libraryFilters', st);
      const list = TALES.filter(ready).filter((t) => (st.cat === 'all' || t.cat === st.cat) && (st.age === 'all' || t.age === st.age) &&
        (!q || t.title.toLowerCase().includes(q) || (t.chars || []).some((c) => CHARS[c].name.toLowerCase().includes(q))));
      $('#grid').innerHTML = list.map(taleCard).join('');
      $('.count', main).textContent = `${list.length} ертегі`;
      $('.empty', main).hidden = list.length > 0;
    };
    $('#q').value = st.q;
    $$('[data-cat]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === st.cat));
    $$('[data-age]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.age === st.age));
    $('#q').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
    $$('[data-cat]', main).forEach((b) => b.addEventListener('click', () => { st.cat = b.dataset.cat; $$('[data-cat]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }));
    $$('[data-age]', main).forEach((b) => b.addEventListener('click', () => { st.age = b.dataset.age; $$('[data-age]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }));
    draw();
  }

  /* ---------- tale page ---------- */
  const TABS = [
    { k: 'multfilm', label: 'Көру', icon: 'film' },
    { k: 'audio', label: 'Тыңдау', icon: 'ear' },
    { k: 'keyipkerler', label: 'Кейіпкерлер', icon: 'users' },
    { k: 'matin', label: 'Оқу', icon: 'book' },
  ];
  function renderTale(id, tab) {
    const t = tale(id);
    if (!t) { location.hash = '#/ertegiler'; return; }
    if (t.link) { location.hash = `#/ertegi/${t.link}/keyipkerler`; return; }
    setTitle(t.title);
    if (ready(t)) store.set('seen', [t.id].concat(store.get('seen', []).filter((x) => x !== t.id)).slice(0, 20));
    if (t.soon) {
      main.innerHTML = `<section class="wrap section page-enter"><a class="crumb" href="#/ertegiler">${I.back} Ертегілер</a>
        <div class="soon-box glass"><div class="soon-pic thumb">${coverScene(t)}</div><div><p class="label">${esc(t.kind)}</p><h1 style="margin-top:12px">${esc(t.title)}</h1>
        <p class="lead">${esc(t.summary)}</p><p>Ертегінің мәтінін сенімді дереккөзбен тексергеннен кейін ғана мультфильмге айналдырамыз. Сондықтан әзірге көрсетпейміз.</p>
        <a class="btn btn-primary" href="#/ertegiler">${I.back} Басқа ертегі таңдау</a></div></div></section>`;
      return;
    }
    tab = TABS.some((x) => x.k === tab) ? tab : 'multfilm';
    const list = TALES.filter(ready), idx = list.indexOf(t);
    const prev = list[(idx - 1 + list.length) % list.length], next = list[(idx + 1) % list.length];
    main.innerHTML = `<section class="wrap section page-enter">
      <a class="crumb" href="#/ertegiler">${I.back} Барлық ертегілер</a>
      <header class="tale-hero">
        <div class="tale-hero-art thumb">${coverScene(t, { fx: true })}</div>
        <div>
          <div class="tale-meta"><span class="tag">${esc(CATS[t.cat] || '')}</span><span class="tag gold">${esc(t.age)} жас</span>${t.minutes ? `<span class="tag">${I.clock}${t.minutes} мин</span>` : ''}</div>
          <h1>${esc(t.title)}</h1>
          <p class="label">${esc(t.kind)}</p>
          <p class="lead">${esc(t.summary)}</p>
          <div class="cast-row">${(t.chars || []).map((c) => `<button class="cast-chip" data-char="${c}"><span>${ART.portrait(CHARS[c].art, { alt: '', face: true })}</span>${esc(CHARS[c].name)}</button>`).join('')}</div>
          ${`<button class="btn btn-ghost btn-sm qs-btn" type="button" data-qs="${esc('«' + t.title + '» туралы айтшы')}"><span class="qs-mini">${ART.qiyalsham({ alt: '' })}</span>Қиялшамнан сұра</button>`}
        </div>
      </header>
      <div class="tabs" role="tablist" aria-label="Ертегімен қалай танысасың?">
        ${TABS.map((x) => `<a role="tab" class="tab-btn" href="#/ertegi/${t.id}/${x.k}" aria-selected="${x.k === tab}"><span class="tab-ic">${I[x.icon]}</span><span>${x.label}</span></a>`).join('')}
      </div>
      <div role="tabpanel" id="panel"></div>
      <nav class="tale-nav" aria-label="Басқа ертегілер"><a class="btn btn-ghost" href="#/ertegi/${prev.id}">${I.left} ${esc(prev.title)}</a><a class="btn btn-ghost" href="#/ertegi/${next.id}">${esc(next.title)} ${I.right}</a></nav>
    </section>`;
    bindCharCards($('.cast-row', main));
    const panel = $('#panel');
    if (tab === 'multfilm') {
      panel.innerHTML = `<div id="player"></div><div class="player-actions"><button class="btn btn-primary scene-to-studio" type="button">Көрініс жасау</button><button class="btn btn-ghost qs-btn" type="button" data-qs="${esc(t.title + ' туралы айтшы')}">Қиялшамнан сұра</button></div><div class="strip"><h2 class="h3">Кейіпкерлер</h2><p class="muted">Кейіпкерді бас — ол өзін таныстырып, сұрағыңа жауап береді.</p><div class="chars-row">${t.chars.map((c) => charCard(c)).join('')}</div></div>`;
      current = new Player($('#player'), t.scenes, { title: t.title, kind: t.kind, taleId: t.id, mood: t.mood, grade: t.grade, minutes: t.minutes, quiz: `#/test/${t.id}`, onChars: () => { location.hash = `#/ertegi/${t.id}/keyipkerler`; } });
      $('.scene-to-studio').addEventListener('click', () => {
        const scene = t.scenes[Math.max(0, current.i)];
        const existing = store.get('builder', null);
        if (existing && !confirm('Осы көріністен жаңа жоба бастаймыз ба? Қазіргі жоба қалпына келтіру үшін сақталады.')) return;
        if (existing && !store.set('builderConflicts', store.get('builderConflicts', []).concat(existing))) return;
        const actors = (scene.actors || []).filter(a => PICK.actors.some(p => p.k === a.a)).slice(0, 5).map(a => ({ a: a.a, x: a.x || 800, y: a.y || 800, f: !!a.f, act: 'idle' }));
        const bg = PICK.bgs.find(b => b.k === scene.bg) || PICK.bgs[0];
        const project = { title: t.title, frames: [{ bg: bg.k, tod: bg.tod, actors, text: '' }], cur: 0, sourceTale: t.id };
        if (store.set('builder', project)) location.hash = '#/qurastyr';
      });
      bindCharCards($('.strip', panel));
    }
    if (tab === 'audio') audioTab(t, panel);
    if (tab === 'keyipkerler') {
      panel.innerHTML = `<div class="chars-world">${t.chars.map((cid) => { const c = CHARS[cid]; return `<article class="world-card" style="--c:${t.color}">
        <button class="world-pic thumb" data-char="${cid}" aria-label="${esc(c.name)}: сөйлесу">${ART.portrait(c.art, { alt: '' })}</button>
        <div><h3>${esc(c.name)}</h3>${c.role ? `<p class="role">${esc(c.role)}</p>` : ''}<p>${esc(c.desc)}</p>
        ${(c.traits || []).length ? `<div class="traits">${c.traits.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}${(c.abilities || []).map((x) => `<span class="tag gold">${esc(x)}</span>`).join('')}</div>` : ''}
        <button class="btn btn-primary btn-sm" data-char="${cid}">${I.sound} Танысу</button></div></article>`; }).join('')}</div>`;
      bindCharCards(panel);
    }
    if (tab === 'matin') textTab(t, panel);
  }

  // One list of voiced lines per tale (narrator + who-tagged dialogue).
  function flatLines(t) {
    const out = [];
    t.scenes.forEach((sc) => linesOf(sc).forEach((l) => { const who = l.who != null ? (sc.actors || [])[l.who] : null; out.push({ t: l.t, who: who && who.n ? who.n : '', role: who ? who.v || 'man' : 'narrator' }); }));
    return out;
  }
  // Read-along: voices each line in turn and highlights its element.
  function readAlong(t, els, lines, onState) {
    let i = 0, playing = false, token = 0;
    const mark = () => {
      els.forEach((e, k) => e.classList.toggle('on', playing && k === i));
      if (playing && els[i]) els[i].scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      if (onState) onState(i, playing);
    };
    const step = () => {
      const tk = ++token; mark();
      speakLine(t.id, i + 1, lines[i].t, lines[i].role, () => {
        if (tk !== token || !playing) return;
        i++;
        if (i >= lines.length) { playing = false; i = 0; mark(); SOUND.stopMusic(); award(3, "audio:" + t.id); return; }
        setTimeout(() => { if (tk === token && playing) step(); }, 350);
      });
    };
    const start = () => { playing = true; SOUND.unlock(); SOUND.music(t.mood); step(); };
    return {
      toggle() { if (playing) { token++; playing = false; stopLines(); SOUND.stopMusic(); mark(); } else start(); return playing; },
      jump(k) { token++; stopLines(); i = k; start(); },
      pause() { if (playing) this.toggle(); },
      refreshVoice() { if (playing) step(); },
      stop() { token++; playing = false; stopLines(); SOUND.stopMusic(); },
    };
  }

  function sourceNote(t) {
    const src = t.source || {};
    const link = src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.label)}</a>` : esc(src.label || '');
    return `<p class="source">${I.book}<span><b>Бейімделген баяндау.</b> ${esc(t.kind)}. Кейіпкерлердің кей сөздері балаларға арнап қысқартылды.${link ? ' Дереккөзі: ' + link + '.' : ''}${t.note ? ' ' + esc(t.note) : ''}</span></p>`;
  }

  function textTab(t, panel) {
    let size = store.get('fontSize', 1);
    const sizes = ['17px', '20px', '23px'];
    const lines = flatLines(t);
    panel.innerHTML = `<article class="reader">
      <div class="reader-tools"><button class="btn btn-primary btn-sm r-listen">${I.ear} <span>Тыңдай отырып оқу</span></button><span class="muted small">Сөздік батырмасынан сөздің мағынасын біл.</span><span class="muted small">Әріп өлшемі:</span><button class="chip chip-sm" data-fs="-1" aria-label="Әріпті кішірейту">А−</button><button class="chip chip-sm" data-fs="1" aria-label="Әріпті үлкейту">А+</button></div>
      <h2 class="print-title">${esc(t.title)}</h2><details class="reader-glossary"><summary>Сөздік</summary><div class="chips">${Object.entries(DATA.WORDS).map(([word, meaning]) => `<button class="chip" data-word="${esc(word)}">${esc(word)}</button>`).join('')}</div><p id="word-meaning" role="status"></p></details><div class="reader-text">${lines.map((l, i) => `<p${l.who ? ' class="say"' : ''}><span class="p-num" aria-hidden="true">${i + 1}</span>${l.who ? `<span class="who">${esc(l.who)}:</span> — ` : ''}${esc(l.t)}</p>`).join('')}</div>
      <aside class="moral"><b>Ертегінің түйіні:</b> ${esc(t.moral)}</aside>
      ${sourceNote(t)}<p class="voice-note">Дыбыс мәтінге сәйкес жазбадан оқылады. Жаңарған жолдарға құрылғының қазақша дауысы қолданылады.</p>
      <div class="row"><a class="btn btn-gold" href="#/test/${t.id}">${I.star} Айарумен тексер</a><a class="btn btn-ghost" href="#/qurastyr">${I.spark} Өз ертегіңді жаса</a></div>
    </article>`;
    $$('[data-word]', panel).forEach(b => b.addEventListener('click', () => { $('#word-meaning').textContent = b.dataset.word + ' — ' + DATA.WORDS[b.dataset.word]; }));
    const txt = $('.reader-text', panel), els = $$('p', txt);
    const apply = () => { txt.style.fontSize = sizes[size]; store.set('fontSize', size); };
    $$('[data-fs]', panel).forEach((b) => b.addEventListener('click', () => { size = Math.max(0, Math.min(2, size + (+b.dataset.fs))); apply(); }));
    apply();
    txt.addEventListener('dblclick', () => {
      const w = String(window.getSelection ? window.getSelection() : '').replace(/[^\p{L}-]/gu, ' ').trim().split(/\s+/)[0] || '';
      if (w.length > 1) Assistant.ask(`«${w}» деген сөз нені білдіреді? («${t.title}» ертегісінен)`);
    });
    const btn = $('.r-listen', panel);
    const ra = readAlong(t, els, lines, (i, p) => { btn.innerHTML = `${p ? I.pause : I.ear} <span>${p ? 'Тоқтату' : 'Тыңдай отырып оқу'}</span>`; });
    btn.addEventListener('click', () => ra.toggle());
    current = { destroy: ra.stop, pause: () => ra.pause(), refreshVoice: ra.refreshVoice };
  }

  function audioTab(t, panel) {
    const lines = flatLines(t);
    panel.innerHTML = `<div class="audio-card">
      <div class="audio-art thumb">${coverScene(t, { fx: true })}</div>
      <div class="audio-main">
        <div class="row"><button class="btn btn-primary btn-big a-play">${I.play} <span>Тыңдау</span></button><button class="btn btn-ghost a-stop">${I.redo} Басынан</button></div>
        <div class="a-bar" aria-hidden="true"><span></span></div>
        <p class="voice-note small a-mode"></p>
        <ol class="a-lines">${lines.map((l, i) => `<li><button data-i="${i}">${l.who ? `<span class="who">${esc(l.who)}:</span> ` : ''}${esc(l.t)}</button></li>`).join('')}</ol>
      </div></div>`;
    const els = $$('.a-lines button', panel), bar = $('.a-bar span', panel), btn = $('.a-play', panel);
    SOUND.hasRecording(t.id).then((rec) => {
      $('.a-mode', panel).textContent = rec ? 'Диктор жазбасы бар. Жаңарған жолдар құрылғының қазақша дауысымен оқылады. Бір жолды бассаң, сол жерден басталады.'
        : SOUND.hasTTS() ? 'Бұл ертегіні шолғыштың қазақша дауысы оқиды. Тыңдау үшін бір жолды таңда.'
          : 'Қазақша дауыс табылмады: оқылып жатқан жол түспен белгіленеді — бірге оқиық!';
    });
    const ra = readAlong(t, els, lines, (i, p) => { bar.style.width = (p ? (i + 1) / lines.length * 100 : 0) + '%'; btn.innerHTML = `${p ? I.pause : I.play} <span>${p ? 'Тоқтату' : 'Тыңдау'}</span>`; });
    btn.addEventListener('click', () => ra.toggle());
    $('.a-stop', panel).addEventListener('click', () => ra.jump(0));
    els.forEach((e, k) => e.addEventListener('click', () => ra.jump(k)));
    current = { destroy: ra.stop, pause: () => ra.pause(), refreshVoice: ra.refreshVoice };
  }

  /* ---------- characters page ---------- */
  function renderChars() {
    setTitle('Кейіпкерлер әлемі');
    const tales = TALES.filter((t) => ready(t) && t.chars);
    main.innerHTML = `<section class="wrap section page-enter">
      <div class="sec-head with-art"><div class="head-text"><p class="label">[ Кейіпкерлер әлемі ]</p><h1>Ертегі кейіпкерлері</h1><p class="lead">Кейіпкердің тарихын біл. «Сұрақ қою» белгісі бар кейіпкермен сөйлес.</p></div>${headArt('chars')}</div>
      <div class="chips" role="group" aria-label="Ертегі бойынша"><button class="chip" data-f="all" aria-pressed="true">Барлығы</button>
        ${tales.map((t) => `<button class="chip chip-sm" data-f="${t.id}" aria-pressed="false">${esc(t.title)}</button>`).join('')}</div>
      <div class="chars-grid" id="cg"></div></section>`;
    const draw = (f) => { const ids = f === 'all' ? Object.keys(CHARS) : tale(f).chars; $('#cg').innerHTML = ids.map((id) => charCard(id, { showTale: true })).join(''); };
    $$('[data-f]', main).forEach((b) => b.addEventListener('click', () => { $$('[data-f]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(b.dataset.f); }));
    bindCharCards($('#cg'));
    draw('all');
  }

  /* ---------- Бірге жаттайық ---------- */
  function renderMemorize() {
    setTitle('Бірге жаттайық');
    const quotes = [];
    PRIORITY.map(tale).forEach((t) => t.scenes.forEach((sc) => linesOf(sc).forEach((l) => {
      const who = l.who != null ? sc.actors[l.who] : null;
      if (who && who.n && l.t.split(' ').length >= 4 && l.t.split(' ').length <= 12 && !quotes.some((q) => q.t === l.t)) quotes.push({ t: l.t, m: `${who.n} — «${t.title}» ертегісінен.`, tale: t.id, role: who.v, kind: 'Кейіпкер сөзі' });
    })));
    const balanced = [];
    for (let round = 0; balanced.length < 8 && round < quotes.length; round++) {
      PRIORITY.forEach(id => { const q = quotes.filter(q => q.tale === id)[round]; if (q && balanced.length < 8) balanced.push(q); });
    }
    const ITEMS = PROVERBS.map((p) => Object.assign({ kind: 'Мақал', role: 'narrator' }, p)).concat(balanced);
    const learned = new Set(store.get('learned2', []));
    let cur = 0, mode = 'read', hidden = [], built = [], order = null;
    main.innerHTML = `<section class="wrap section page-enter">
      <div class="sec-head with-art"><div class="head-text"><p class="label">[ Бірге жаттайық ]</p><h1>Мақал мен кейіпкер сөзін жаттайық</h1><p class="lead">Тыңда, бірте-бірте жасырып айт, сосын сөздерден өзің құрастыр.</p></div>${headArt('memo')}</div>
      <div class="mem"><aside class="mem-list"><p class="mem-progress"></p><ol id="ml"></ol></aside>
        <div class="mem-card"><div class="mem-ata thumb">${ART.portrait('ata', { alt: 'Ертегіші ата' })}</div><div class="mem-body">
          <div class="seg-tabs" role="tablist" aria-label="Жаттау тәсілі"><button role="tab" data-m="read">1. Тыңда</button><button role="tab" data-m="hide">2. Жасырып айт</button><button role="tab" data-m="build">3. Құрастыр</button></div>
          <div id="mm"></div></div></div></div></section>`;
    const words = () => ITEMS[cur].t.split(' ');
    const reset = (m) => { mode = m; hidden = []; built = []; order = null; };
    const drawList = () => {
      $('#ml').innerHTML = ITEMS.map((p, i) => `<li><button class="${i === cur ? 'on' : ''}" data-p="${i}">${learned.has(p.t) ? I.check : `<span class="dot">${i + 1}</span>`}<span>${esc(p.t)}<br><small class="muted">${p.kind}</small></span></button></li>`).join('');
      $('.mem-progress', main).innerHTML = `${I.star} Жатталды: <b>${ITEMS.filter((p) => learned.has(p.t)).length}</b> / ${ITEMS.length}`;
    };
    const drawMode = () => {
      const p = ITEMS[cur], box = $('#mm');
      $$('[data-m]', main).forEach((b) => b.setAttribute('aria-selected', b.dataset.m === mode));
      if (mode === 'read') {
        const t = tale(p.tale);
        box.innerHTML = `<p class="label">${p.kind}</p><blockquote class="proverb">${esc(p.t)}</blockquote><p><b>${p.kind === 'Мақал' ? 'Мағынасы:' : 'Кім айтты:'}</b> ${esc(p.m)}</p>
          ${t ? `<p class="muted">Байланысты ертегі: <a href="#/ertegi/${t.id}">«${esc(t.title)}»</a></p>` : ''}
          <div class="row"><button class="btn btn-primary m-say">${I.sound} Тыңдау</button><button class="btn btn-ghost m-go">${I.arrow} Жасырып айтуға көшу</button>${`<button class="btn btn-ghost btn-sm qs-btn" type="button" data-qs="${esc('«' + p.t + '» — осының мағынасын түсіндірші, мысал келтірші')}"><span class="qs-mini">${ART.qiyalsham({ alt: '' })}</span>Қиялшам түсіндірсін</button>`}</div>`;
        $('.m-say', box).addEventListener('click', () => { if (!SOUND.say(p.t, p.role || 'old')) { const q = $('.proverb', box); q.classList.remove('pulse'); void q.offsetWidth; q.classList.add('pulse'); } });
        $('.m-go', box).addEventListener('click', () => { reset('hide'); drawMode(); });
      }
      if (mode === 'hide') {
        const w = words(), all = hidden.length >= w.length;
        box.innerHTML = `<blockquote class="proverb">${w.map((x, i) => (hidden.includes(i) ? `<span class="blank">${'_'.repeat(Math.max(3, x.replace(/[^\p{L}]/gu, '').length))}</span>` : esc(x))).join(' ')}</blockquote>
          <p class="muted">Дауыстап айт. Сосын бір сөзді жасырып, қайта айт.</p>
          <div class="row"><button class="btn btn-primary m-hide" ${all ? 'disabled' : ''}>${I.hide} Бір сөзді жасыру</button><button class="btn btn-ghost m-show">${I.eye} Бәрін көрсету</button>${all ? `<button class="btn btn-gold m-go">${I.arrow} Енді құрастыр</button>` : ''}</div>`;
        $('.m-hide', box).addEventListener('click', () => { const left = w.map((_, i) => i).filter((i) => !hidden.includes(i)); hidden.push(left[Math.floor(Math.random() * left.length)]); drawMode(); });
        $('.m-show', box).addEventListener('click', () => { hidden = []; drawMode(); });
        const g = $('.m-go', box); if (g) g.addEventListener('click', () => { reset('build'); drawMode(); });
      }
      if (mode === 'build') {
        const w = words();
        if (!order) order = shuffle(w.map((_, i) => i));
        const done = built.length === w.length, ok = done && built.every((k, i) => w[k] === w[i]);
        box.innerHTML = `<p class="muted">Сөздерді дұрыс ретімен бас.</p><div class="built" aria-live="polite">${built.map((k) => `<span class="word">${esc(w[k])}</span>`).join(' ') || '<span class="muted">…</span>'}</div>
          <div class="pool">${order.map((k) => `<button class="word-btn" data-w="${k}" ${built.includes(k) ? 'disabled' : ''}>${esc(w[k])}</button>`).join('')}</div>
          ${done ? (ok ? `<p class="result ok">${I.check} Жарайсың! Жаттап алдың!</p>` : '<p class="result bad">Рет сәл шатасты. Қайта байқап көр!</p>') : ''}
          <div class="row"><button class="btn btn-ghost m-reset">${I.redo} Қайта бастау</button>${ok && cur < ITEMS.length - 1 ? `<button class="btn btn-primary m-next">${I.arrow} Келесісі</button>` : ''}</div>`;
        $$('.word-btn', box).forEach((b) => b.addEventListener('click', () => { built.push(+b.dataset.w); drawMode(); }));
        $('.m-reset', box).addEventListener('click', () => { reset('build'); drawMode(); });
        const n = $('.m-next', box); if (n) n.addEventListener('click', () => { cur++; reset('read'); drawList(); drawMode(); });
        if (ok && !learned.has(p.t)) { learned.add(p.t); store.set('learned2', Array.from(learned)); SOUND.sfx('win'); award(5, "memorize:" + p.t); drawList(); }
      }
    };
    $('#ml').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; cur = +b.dataset.p; reset('read'); drawList(); drawMode(); });
    $$('[data-m]', main).forEach((b) => b.addEventListener('click', () => { reset(b.dataset.m); drawMode(); }));
    drawList(); drawMode();
  }

  /* ---------- Өзіңді тексер: Айару's games ---------- */
  function renderQuiz(arg) {
    setTitle('Өзіңді тексер');
    const pool = TALES.filter(ready).flatMap((t) => (t.quiz || []).map((q) => Object.assign({}, q, { tale: t })));
    const LET = ['А', 'В', 'С', 'Д'];
    let mode = arg === 'order' || arg === 'who' ? arg : 'quiz', sel = tale(arg) ? arg : 'all';
    main.innerHTML = `<section class="wrap section page-enter">
      <div class="sec-head"><p class="label">[ Өзіңді тексер ]</p><h1>Айарумен ойнайық</h1></div>
      <div class="quiz"><div class="aiaru"><div class="aiaru-pic" id="ap">${ART.portrait('aiaru', { alt: 'Айару — ұлттық киім киген оқушы қыз' })}</div><div class="say-bubble" id="say" aria-live="polite"></div></div>
        <div><div class="seg-tabs" role="tablist" aria-label="Ойын түрі" style="margin-bottom:16px"><button role="tab" data-g="quiz">Сұрақ-жауап</button><button role="tab" data-g="order">Оқиғаны ретте</button><button role="tab" data-g="who">Кейіпкерді тап</button></div><div id="qm"></div></div></div></section>`;
    const box = $('#ap'), say = $('#say'), qm = $('#qm');
    const speak = (text, spoken) => { say.textContent = text; talk(box, spoken || text, 'girl'); };
    const points = () => store.get('points', 0);
    $$('[data-g]', main).forEach((b) => b.addEventListener('click', () => { mode = b.dataset.g; start(); }));
    function start() {
      $$('[data-g]', main).forEach((b) => b.setAttribute('aria-selected', b.dataset.g === mode));
      if (mode === 'quiz') quizIntro(); else if (mode === 'order') orderGame(); else whoGame();
    }

    function quizIntro() {
      qm.innerHTML = `<div class="quiz-card"><h2 class="h3">Қай ертегі бойынша ойнаймыз?</h2>
        <label class="field-l" for="qsel">Ертегі</label>
        <select id="qsel" class="field"><option value="all">Барлық ертегілер (10 сұрақ)</option>${TALES.filter((t) => ready(t) && t.quiz).map((t) => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
        <label class="field-l" for="qlvl">Күрделілігі</label>
        <select id="qlvl" class="field"><option value="0">Барлық деңгей</option><option value="1">Оңай</option><option value="2">Орташа</option><option value="3">Қиын</option></select>
        <div class="row" style="margin-top:18px"><button class="btn btn-primary btn-big q-start">${I.play} Бастау</button><span class="tag gold">${I.star} Ұпайың: ${points()}</span></div>
        ${SOUND.hasTTS() ? '' : `<p class="voice-note small">${esc(NO_VOICE)}</p>`}</div>`;
      const levels = () => {
        const available = pool.filter(q => $('#qsel').value === 'all' || q.tale.id === $('#qsel').value);
        $$('#qlvl option').forEach(o => { o.disabled = +o.value !== 0 && !available.some(q => (q.lvl || 1) === +o.value); });
        if ($('#qlvl').selectedOptions[0].disabled) $('#qlvl').value = '0';
      };
      $('#qsel').addEventListener('change', levels); levels();
      $('.q-start', qm).addEventListener('click', () => { sel = $('#qsel').value; quizRun(+$('#qlvl').value); });
      const tn = tale(sel) ? `«${tale(sel).title}» ертегісі бойынша` : 'ертегілер бойынша';
      speak(`Сәлем, балалар! Мен — Айарумын. Бүгін ${tn} біліміңді тексеріп көрейік! Дайынсыңдар ма?`);
    }

    function quizRun(lvl) {
      let src = sel === 'all' ? pool : pool.filter((q) => q.tale.id === sel);
      if (lvl) src = src.filter((q) => (q.lvl || 1) === lvl);
      if (!src.length) { start(); return; }
      const qs = shuffle(src).slice(0, 10).map((q) => Object.assign({}, q, { opts: shuffle(q.a.map((txt, k) => ({ txt, ok: k === 0 }))) }));
      let n = 0, score = 0;
      const ask = () => {
        const q = qs[n], lv = q.lvl || 1; let answered = false;
        qm.innerHTML = `<div class="quiz-card">
          <div class="q-top"><span>${n + 1}-сұрақ / ${qs.length} <span class="lvl" aria-label="Күрделілігі: ${lv}">${[1, 2, 3].map((k) => `<i class="${k <= lv ? 'on' : ''}"></i>`).join('')}</span></span><span class="q-score">${I.star} ${score}</span></div>
          <div class="q-bar"><span style="width:${n / qs.length * 100}%"></span></div>
          <p class="label">«${esc(q.tale.title)}»</p>
          <h2 class="q-text">${esc(q.q)}</h2>
          <div class="q-opts">${q.opts.map((o, k) => `<button class="opt" data-k="${k}"><span class="opt-l">${LET[k]}</span><span>${esc(o.txt)}</span></button>`).join('')}</div>
          <p class="q-fb" aria-live="assertive"></p>
          <div class="row"><button class="btn btn-ghost q-repeat">${I.sound} Қайта айтшы</button><button class="btn btn-primary q-next" hidden>${n < qs.length - 1 ? 'Келесі сұрақ' : 'Нәтижені көру'} ${I.arrow}</button></div></div>`;
        const spoken = [`Балалар, ${q.q}`].concat(...q.opts.map((o, k) => [LET[k], o.txt]));
        speak(`Балалар, ${q.q}`, spoken);
        $('.q-repeat', qm).addEventListener('click', () => speak(`Балалар, ${q.q}`, spoken));
        $$('.opt', qm).forEach((b) => b.addEventListener('click', () => {
          if (answered) return; answered = true;
          const o = q.opts[+b.dataset.k], right = q.opts.find((x) => x.ok), fb = $('.q-fb', qm);
          $$('.opt', qm).forEach((x) => { x.disabled = true; if (q.opts[+x.dataset.k].ok) x.classList.add('right'); });
          if (o.ok) {
            score++; award(10, "quiz:" + q.tale.id + ":" + q.q); fb.classList.add('ok');
            fb.innerHTML = `${I.check} Дұрыс! ${esc(q.why || '')}`;
            speak(shuffle(['Жарайсың! Дұп-дұрыс!', 'Керемет! Сен нағыз білгірсің!', 'Бәрекелді! Тамаша жауап!'])[0]); SOUND.sfx('win'); burst(b);
          } else {
            b.classList.add('wrong'); SOUND.sfx('lose');
            fb.innerHTML = `Дұрыс жауап: <b>${esc(right.txt)}</b>. ${esc(q.why || '')} <a href="#/ertegi/${q.tale.id}">Ертегіні қайта көру</a>`;
            speak(`Өкінішке қарай, қате. Дұрыс жауап: ${right.txt}.`, ['Өкінішке қарай, қате. Дұрыс жауап:', right.txt]);
          }
          fb.insertAdjacentHTML('beforeend', `<button class="btn btn-ghost btn-sm qs-btn" type="button" data-qs="${esc('«' + q.tale.title + '» ертегісі: «' + q.q + '» деген сұрақтың жауабы неге «' + right.txt + '»?')}"><span class="qs-mini">${ART.qiyalsham({ alt: '' })}</span>Қиялшам түсіндірсін</button>`);
          $('.q-score', qm).innerHTML = `${I.star} ${score}`;
          const nx = $('.q-next', qm); nx.hidden = false; nx.focus();
          nx.addEventListener('click', () => { n++; n < qs.length ? ask() : finish(); });
        }));
      };
      const finish = () => {
        const stars = score === qs.length ? 3 : score >= qs.length * 0.6 ? 2 : score > 0 ? 1 : 0;
        qm.innerHTML = `<div class="quiz-card result-card"><p class="label">Нәтиже</p><h2>${score} / ${qs.length}</h2>
          <div class="stars" aria-label="${stars} жұлдыз">${[0, 1, 2].map((k) => `<span class="${k < stars ? 'on' : ''}">${I.star}</span>`).join('')}</div>
          <p class="muted">Жалпы ұпайың: <b>${points()}</b></p>
          <div class="row" style="justify-content:center"><button class="btn btn-primary q-again">${I.redo} Қайта ойнау</button><a class="btn btn-ghost" href="#/ertegiler">${I.film} Ертегілерге оралу</a></div></div>`;
        speak(stars === 3 ? 'Тамаша! Сен — нағыз ертегі білгірісің!' : stars >= 1 ? 'Жақсы нәтиже! Ертегілерді тағы көріп, қайта байқап көр.' : 'Ештеңе етпейді! Ертегілерді көріп келіп, қайта ойнайық.');
        if (stars === 3) SOUND.sfx('win');
        $('.q-again', qm).addEventListener('click', quizIntro);
      };
      ask();
    }

    function orderGame() {
      const withOrder = TALES.filter((t) => t.order);
      let t = tale(sel) && tale(sel).order ? tale(sel) : withOrder[0];
      const draw = () => {
        const items = shuffle(t.order.map((txt, i) => ({ txt, i })));
        const picked = [];
        const render = () => {
          const done = picked.length === items.length, ok = done && picked.every((p, k) => p.i === k);
          qm.innerHTML = `<div class="quiz-card"><label class="field-l" for="osel" style="margin-top:0">Ертегі</label><select id="osel" class="field">${withOrder.map((x) => `<option value="${x.id}" ${x === t ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select>
            <h2 class="q-text">Оқиғаларды болған ретімен бас</h2>
            <div class="order-done">${picked.map((p, k) => `<div class="${done && p.i !== k ? 'bad' : ''}"><span class="opt-l">${k + 1}</span>${esc(p.txt)}</div>`).join('')}</div>
            <div class="order-list">${items.map((p) => `<button class="order-item" data-o="${p.i}" ${picked.includes(p) ? 'disabled' : ''}>${I.plus}${esc(p.txt)}</button>`).join('')}</div>
            ${done ? (ok ? `<p class="result ok">${I.check} Керемет! Ертегіні жақсы білесің!</p>` : '<p class="result bad">Кей оқиғалардың орны ауысып кетті. Мультфильмді қайта көріп, тағы байқап көр!</p>') : ''}
            <div class="row"><button class="btn btn-ghost o-reset">${I.redo} Қайта бастау</button><a class="btn btn-ghost" href="#/ertegi/${t.id}">${I.film} Мультфильмді көру</a></div></div>`;
          $('#osel').addEventListener('change', (e) => { t = tale(e.target.value); draw(); });
          $$('[data-o]', qm).forEach((b) => b.addEventListener('click', () => { picked.push(items.find((p) => p.i === +b.dataset.o)); render(); }));
          $('.o-reset', qm).addEventListener('click', draw);
          if (done) { if (ok) { award(15, "order:" + t.id); SOUND.sfx('win'); speak('Керемет! Оқиғаларды дұп-дұрыс ретке қойдың!'); } else { SOUND.sfx('lose'); speak('Сәл шатасты. Тағы бір байқап көрейік!'); } }
        };
        render();
        speak(`«${t.title}» ертегісінің оқиғаларын ретімен қой!`);
      };
      draw();
    }

    function whoGame() {
      const keys = Object.keys(CHARS);
      const ids = shuffle(keys).slice(0, 8);
      let n = 0, score = 0;
      const ask = () => {
        const id = ids[n], c = CHARS[id];
        const opts = shuffle([id].concat(shuffle(keys.filter((k) => CHARS[k].name !== c.name)).slice(0, 3)));
        let answered = false;
        qm.innerHTML = `<div class="quiz-card"><div class="q-top"><span>${n + 1} / ${ids.length}</span><span class="q-score">${I.star} ${score}</span></div>
          <div class="who-pic thumb">${ART.portrait(c.art, { alt: 'Жасырын кейіпкер' })}</div>
          <h2 class="q-text">Бұл қай кейіпкер?</h2>
          <div class="q-opts">${opts.map((k, i) => `<button class="opt" data-c="${k}"><span class="opt-l">${LET[i]}</span><span>${esc(CHARS[k].name)}</span></button>`).join('')}</div>
          <p class="q-fb" aria-live="assertive"></p><div class="row"><button class="btn btn-primary w-next" hidden>${n < ids.length - 1 ? 'Келесі' : 'Нәтиже'} ${I.arrow}</button></div></div>`;
        speak('Суретке қара. Бұл қай кейіпкер?');
        $$('[data-c]', qm).forEach((b) => b.addEventListener('click', () => {
          if (answered) return; answered = true;
          const ok = b.dataset.c === id, t = tale(c.tale);
          $$('[data-c]', qm).forEach((x) => { x.disabled = true; if (x.dataset.c === id) x.classList.add('right'); });
          $('.q-fb', qm).innerHTML = `${ok ? I.check + ' Дұрыс! ' : ''}Бұл — <b>${esc(c.name)}</b>${t ? `, «${esc(t.title)}» ертегісінен` : ''}.`;
          if (ok) { score++; award(5, "guess:" + id); SOUND.sfx('win'); speak(`Дұрыс! Бұл — ${c.name}.`, ['Дұрыс!', `Бұл — ${c.name}.`]); burst(b); } else { b.classList.add('wrong'); SOUND.sfx('lose'); speak(`Бұл — ${c.name}.`); }
          const nx = $('.w-next', qm); nx.hidden = false; nx.focus();
          nx.addEventListener('click', () => {
            n++;
            if (n < ids.length) { ask(); return; }
            qm.innerHTML = `<div class="quiz-card result-card"><p class="label">Нәтиже</p><h2>${score} / ${ids.length}</h2><button class="btn btn-primary w-again">${I.redo} Қайта ойнау</button></div>`;
            $('.w-again', qm).addEventListener('click', whoGame);
            speak(score >= ids.length * 0.6 ? 'Жарайсың! Кейіпкерлерді жақсы танисың!' : 'Кейіпкерлер әлемін аралап шығып, қайта ойнайық!');
          });
        }));
      };
      ask();
    }
    start();
  }

  function burst(el) {
    if (reduceMotion) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.className = 'confetti'; s.innerHTML = I.star;
      s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + r.height / 2) + 'px';
      s.style.setProperty('--dx', (Math.random() * 260 - 130) + 'px'); s.style.setProperty('--dy', (Math.random() * -200 - 40) + 'px');
      s.style.color = ['#E8A817', '#0E8A65', '#4FB4F0', '#E85D75'][i % 4];
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1100);
    }
  }

  /* ---------- Ертегі жаса: the story studio ---------- */
  const ACTS = [['idle', 'Тұрады'], ['walk', 'Жүреді'], ['talk', 'Сөйлейді'], ['jump', 'Секіреді'], ['shake', 'Қорқады'], ['fly', 'Ұшады']];
  function renderBuilder() {
    setTitle('Ертегі жаса');
    const blank = () => ({ bg: 'steppe', tod: 'day', actors: [], text: '' });
    let st = store.get('builder', null) || { title: '', frames: [blank()], cur: 0 };
    if (!st.frames || !st.frames.length) st = { title: '', frames: [blank()], cur: 0 };
    st.cur = Math.min(st.cur || 0, st.frames.length - 1);
    let baseline = JSON.stringify(st);
    const save = () => {
      const latest = store.get('builder', null);
      if (latest && JSON.stringify(latest) !== baseline) {
        const previous = JSON.parse(baseline);
        if (st.title === previous.title) st.title = latest.title;
        if (JSON.stringify(st.frames) === JSON.stringify(previous.frames)) st.frames = latest.frames;
        else if (JSON.stringify(latest.frames) !== JSON.stringify(previous.frames)) {
          const backup = store.get('builderConflicts', []);
          if (!store.set('builderConflicts', backup.concat(latest))) return;
          $('#b-status').textContent = 'Екі қойындыда кадр өзгерді. Екінші нұсқа «Қалпына келтіру» ішінде сақталды.';
        }
      }
      st.cur = Math.min(st.cur, st.frames.length - 1);
      if (store.set('builder', st)) baseline = JSON.stringify(st);
      $('#b-title').value = st.title;
    };
    main.innerHTML = `<section class="wrap section page-enter">
      <div class="sec-head with-art"><div class="head-text"><p class="label">[ Шығармашылық студия ]</p><h1>Өз ертегіңді жаса</h1><p class="lead">Атау бер, кейіпкер мен ортаны таңда, оқиғаны өз сөзіңмен жаз. Шеберхана кеңес береді — бірақ авторы әрқашан өзің.</p></div>${headArt('studio')}</div>
      ${st.sourceTale && tale(st.sourceTale) ? `<p>Көрініс <a href="#/ertegi/${st.sourceTale}/matin">«${esc(tale(st.sourceTale).title)}»</a> ертегісі бойынша құрастырылады.</p>` : ''}<div class="steps" aria-label="Кезеңдер">${['Атауы', 'Кейіпкерлер', 'Орта', 'Оқиға', 'Мәтін', 'Шеберхана кеңесі', 'Сақтау'].map((s, i) => `<span class="step-pill" data-step="${i + 1}">${i + 1} ${s}</span>`).join('')}</div>
      <div class="builder">
        <aside class="frames">
          <label class="field-l" for="b-title">Ертегіңнің атауы</label>
          <input id="b-title" class="field" maxlength="60" placeholder="Мысалы: Ақылды қарлығаш">
          <p class="field-l">Кадрлар</p><ol id="b-frames" class="frame-list"></ol>
          <button class="btn btn-ghost btn-sm b-add">${I.plus} Жаңа кадр</button>
        </aside>
        <div class="b-main">
          <div class="b-stage thumb" id="b-stage"></div>
          <div class="b-placed" id="b-placed"></div>
          <label class="field-l" for="b-text">Осы кадрда не болады? Өз сөзіңмен жаз</label>
          <textarea id="b-text" class="field" rows="3" maxlength="280" placeholder="Мысалы: Ерте, ерте, ертеде бір ақылды қарлығаш өмір сүріпті…"></textarea>
          <p class="hint"><span id="b-count">0</span> / 280 · Атыңды, мектебіңді не мекенжайыңды жазба.</p>
          <div class="row">
            <button class="btn btn-primary btn-big b-play">${I.play} Мультфильмді көру</button>
            <button class="btn btn-gold b-help">${I.bulb} Кеңес алу</button>
            ${`<button class="btn btn-ghost btn-sm qs-btn" type="button" data-qs="${esc('Мәтінімдегі қатені түсіндірші')}"><span class="qs-mini">${ART.qiyalsham({ alt: '' })}</span>Қиялшам: емле мен ой</button>`}
            <button class="btn btn-ghost b-idea">${I.spark} Ой сал</button>
            <button class="btn btn-ghost b-print">${I.print} Басып шығару</button>
            <button class="btn btn-ghost b-file">${I.save} Мәтінді сақтау</button><button class="btn btn-ghost b-export">Жобаны сақтау</button><label class="btn btn-ghost">Жобаны ашу<input id="b-import" type="file" accept=".json,application/json" class="sr"></label><button class="btn btn-ghost b-recover">Қалпына келтіру</button>
            <button class="btn btn-ghost b-new">${I.redo} Жаңа ертегі</button>
          </div>
          <p id="b-status" role="status">Өзгерістер осы браузерде сақталады.</p><div class="helper" id="b-helper" hidden></div>
        </div>
        <div class="b-pick">
          <div class="seg-tabs" role="tablist" aria-label="Суреттер"><button role="tab" data-pt="actors">Кейіпкерлер</button><button role="tab" data-pt="bg">Орта</button></div>
          <div class="pick-grid" id="b-pick"></div>
        </div>
      </div>
      <div id="print-area" aria-hidden="true"></div></section>`;
    let pickTab = 'actors';
    const fr = () => st.frames[st.cur];
    const label = (k) => (PICK.actors.find((p) => p.k === k) || { label: k }).label;
    const steps = () => {
      const has = { 1: !!st.title.trim(), 2: st.frames.some((f) => f.actors.length), 3: st.frames.some((f) => f.bg !== 'steppe' || f.tod !== 'day'), 4: st.frames.length > 1, 5: st.frames.every((f) => f.text.trim()), 6: !$('#b-helper').hidden, 7: st.frames.some((f) => f.text.trim()) };
      $$('.step-pill', main).forEach((p) => p.classList.toggle('on', !!has[p.dataset.step]));
    };
    const drawStage = () => {
      $('#b-stage').innerHTML = ART.scene(Object.assign({ alt: 'Сенің кадрың' }, fr()));
      $('#b-placed').innerHTML = fr().actors.length ? fr().actors.map((a, i) => `<div class="placed" data-i="${i}"><span class="placed-name">${esc(label(a.a))}</span>
          <button class="icon-btn sm" data-op="left" aria-label="Солға жылжыту">${I.left}</button><button class="icon-btn sm" data-op="right" aria-label="Оңға жылжыту">${I.right}</button>
          <button class="icon-btn sm" data-op="flip" aria-label="Бұру">${I.flip}</button>
          <select class="field sm" data-op="act" aria-label="Не істейді?">${ACTS.map(([k, v]) => `<option value="${k}" ${a.act === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <button class="icon-btn sm" data-op="del" aria-label="Алып тастау">${I.trash}</button></div>`).join('')
        : '<p class="muted">Кейіпкерлер тізімінен таңдап, кадрға қос (5-ке дейін).</p>';
    };
    const drawFrames = () => {
      $('#b-frames').innerHTML = st.frames.map((f, i) => `<li><button class="frame-btn ${i === st.cur ? 'on' : ''}" data-f="${i}" aria-label="${i + 1}-кадр"><span class="frame-thumb thumb">${ART.scene(f, { still: true })}</span><span class="frame-n">${i + 1}</span></button>
        ${st.frames.length > 1 ? `<button class="icon-btn sm frame-del" data-del="${i}" aria-label="${i + 1}-кадрды өшіру">${I.trash}</button>` : ''}</li>`).join('');
      $('.b-add', main).disabled = st.frames.length >= 8;
    };
    const drawPick = () => {
      $$('[data-pt]', main).forEach((b) => b.setAttribute('aria-selected', b.dataset.pt === pickTab));
      $('#b-pick').innerHTML = pickTab === 'bg'
        ? PICK.bgs.map((b) => `<button class="pick ${fr().bg === b.k && fr().tod === b.tod ? 'on' : ''}" data-bg="${b.k}" data-tod="${b.tod}"><span class="thumb pick-bg">${ART.scene({ bg: b.k, tod: b.tod }, { still: true, noVignette: true })}</span><span>${b.label}</span></button>`).join('')
        : PICK.actors.map((a) => `<button class="pick" data-a="${a.k}"><span class="thumb pick-a">${ART.portrait(a.k, { alt: '', vector: true })}</span><span>${a.label}</span></button>`).join('');
    };
    const all = () => { drawStage(); drawFrames(); drawPick(); $('#b-text').value = fr().text; $('#b-count').textContent = fr().text.length; save(); steps(); };
    $('#b-title').value = st.title;
    $('#b-title').addEventListener('input', (e) => { st.title = e.target.value; save(); steps(); });
    $('#b-text').addEventListener('input', (e) => { fr().text = e.target.value.slice(0, 280); $('#b-count').textContent = fr().text.length; save(); steps(); });
    $$('[data-pt]', main).forEach((b) => b.addEventListener('click', () => { pickTab = b.dataset.pt; drawPick(); }));
    $('#b-pick').addEventListener('click', (e) => {
      const b = e.target.closest('.pick'); if (!b) return;
      if (b.dataset.bg) { fr().bg = b.dataset.bg; fr().tod = b.dataset.tod; all(); return; }
      if (fr().actors.length >= 5) { b.classList.add('nope'); setTimeout(() => b.classList.remove('nope'), 500); return; }
      const slots = [420, 1180, 800, 240, 1360], x = slots[fr().actors.length], k = b.dataset.a, fly = FLYING.test(k);
      fr().actors.push({ a: k, x, y: fly ? 420 : 800, f: x > 800, act: fly ? 'fly' : 'idle' });
      SOUND.sfx('pop'); all();
    });
    $('#b-placed').addEventListener('click', (e) => {
      const b = e.target.closest('[data-op]'); if (!b || b.tagName === 'SELECT') return;
      const i = +b.closest('.placed').dataset.i, a = fr().actors[i];
      if (b.dataset.op === 'left') a.x = Math.max(120, a.x - 110);
      if (b.dataset.op === 'right') a.x = Math.min(1480, a.x + 110);
      if (b.dataset.op === 'flip') a.f = !a.f;
      if (b.dataset.op === 'del') fr().actors.splice(i, 1);
      all();
    });
    $('#b-placed').addEventListener('change', (e) => { if (e.target.dataset.op !== 'act') return; fr().actors[+e.target.closest('.placed').dataset.i].act = e.target.value; all(); });
    $('#b-frames').addEventListener('click', (e) => {
      const d = e.target.closest('[data-del]');
      if (d) { st.frames.splice(+d.dataset.del, 1); st.cur = Math.min(st.cur, st.frames.length - 1); all(); return; }
      const f = e.target.closest('[data-f]'); if (f) { st.cur = +f.dataset.f; all(); }
    });
    $('.b-add', main).addEventListener('click', () => { if (st.frames.length >= 8) return; const prev = fr(); st.frames.push({ bg: prev.bg, tod: prev.tod, actors: prev.actors.map((a) => Object.assign({}, a)), text: '' }); st.cur = st.frames.length - 1; all(); $('#b-text').focus(); });
    $('.b-new', main).addEventListener('click', () => { if (!confirm('Жаңа ертегі бастаймыз ба? Қазіргі кадрлар өшіріледі.')) return; st = { title: '', frames: [blank()], cur: 0 }; $('#b-title').value = ''; $('#b-helper').hidden = true; all(); });
    $('.b-play', main).addEventListener('click', () => {
      const dlg = $('#dlg');
      dlg.innerHTML = `<div class="dlg-card dlg-wide"><button class="icon-btn dlg-x" aria-label="Жабу">${I.x}</button><div id="b-player"></div></div>`;
      $('.dlg-x', dlg).addEventListener('click', () => dlg.close());
      dlg.showModal();
      const scenes = st.frames.map((f) => Object.assign({}, f, { cam: 'push', lines: [{ t: f.text.trim() || '…' }] }));
      current = new Player($('#b-player'), scenes, { title: st.title.trim() || 'Менің ертегім', kind: 'Авторы — сен!', mood: 'warm' });

    });
    // Writing coach: checks only — it never writes the story for the child.
    $('.b-help', main).addEventListener('click', () => {
      const tips = [], good = [];
      const texts = st.frames.map((f) => f.text.trim());
      if (!st.title.trim()) tips.push('Ертегіңе атау бер — атау оқырманды қызықтырады.'); else good.push('Атауы бар — жақсы!');
      texts.forEach((t, i) => {
        const n = i + 1;
        if (!t) { tips.push(`${n}-кадрға мәтін жаз.`); return; }
        if (t[0] !== t[0].toUpperCase()) tips.push(`${n}-кадр: сөйлемді бас әріппен баста.`);
        if (!/[.!?…»]$/.test(t)) tips.push(`${n}-кадр: сөйлем соңына нүкте, леп не сұрақ белгісін қой.`);
        if (t.split(/[.!?]/).some((s) => s.trim().split(/\s+/).length > 22)) tips.push(`${n}-кадр: бір сөйлем тым ұзын, екіге бөліп көр.`);
        const rep = t.toLowerCase().match(/(^|\s)(\p{L}{3,})\s+\2(?=\s|[.,!?]|$)/u);
        if (rep) tips.push(`${n}-кадр: «${rep[2]}» сөзі қатар екі рет қайталанды.`);
        st.frames[i].actors.forEach((a) => { const name = label(a.a).toLowerCase(); if (name.length > 2 && !t.toLowerCase().includes(name.slice(0, 4))) tips.push(`${n}-кадрдағы «${label(a.a)}» мәтінде аталмады — ол не істеп жатқанын жаз.`); });
      });
      if (texts[0] && !/ерте|бір күні|бірде|баяғыда/i.test(texts[0])) tips.push('Ертегілер көбіне «Ерте, ерте, ертеде…» не «Бір күні…» деп басталады. Сен де солай бастап көр.');
      if (st.frames.length < 3) tips.push('Ертегінің басы, ортасы және соңы болсын — кемінде үш кадр жаса.'); else if (texts.every(Boolean)) good.push('Барлық кадрға мәтін жаздың. Енді оқиғаның басы мен соңын байланыстырып оқы.');
      const h = $('#b-helper'); h.hidden = false;
      h.innerHTML = `<h3>${I.bulb} Шеберхана кеңесі</h3><ul>${good.map((g) => `<li class="ok">${esc(g)}</li>`).join('')}${tips.slice(0, 7).map((t) => `<li>${esc(t)}</li>`).join('') || '<li class="ok">Қате таппадым. Ертегің дайын сияқты — мультфильмін көр!</li>'}</ul><p class="muted small" style="margin-top:10px">Кеңесші тек ұсыныс береді, мәтінді сенің орныңа жазбайды. Ол осы шолғыштың ішінде жұмыс істейді, мәтінің ешқайда жіберілмейді.</p>`;
      steps();
    });
    $('.b-idea', main).addEventListener('click', () => {
      const who = fr().actors.map((a) => label(a.a));
      const a = who[0] || 'Кейіпкерің';
      const ideas = [`${a} жолда біреуді кездестірді. Ол кім және не сұрады?`, `${a} неден қорықты, бірақ батылдығын қалай тапты?`, `${a} кімге көмектесті және ол үшін не алды?`, 'Кенет аспаннан сиқырлы бір нәрсе түсті. Ол не еді?', `${a} уәде берді. Ол уәдесінде тұра ала ма?`];
      const h = $('#b-helper'); h.hidden = false;
      h.innerHTML = `<h3>${I.spark} Ойлануға сұрақ</h3><p class="prompt-text">${esc(shuffle(ideas)[0])}</p><p class="muted small">Бұл — тек ой салатын сұрақ. Жауабын өз сөзіңмен жаз!</p>`;
      steps();
    });
    $('.b-print', main).addEventListener('click', () => {
      $('#print-area').innerHTML = `<h1>${esc(st.title.trim() || 'Менің ертегім')}</h1>` + st.frames.map((f, i) => `<figure class="print-frame">${ART.scene(f, { still: true })}<figcaption><b>${i + 1}.</b> ${esc(f.text)}</figcaption></figure>`).join('');
      window.print();
    });
    $('.b-file', main).addEventListener('click', () => {
      const text = [st.title.trim() || 'Менің ертегім', ''].concat(st.frames.map((f, i) => `${i + 1}. ${f.text.trim()}`)).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = (st.title.trim() || 'ertegi') + '.txt'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    const downloadProject = (value, name) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
      a.download = name + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $('.b-export').addEventListener('click', () => downloadProject(st, st.title || 'ertegi'));
    $('.b-recover').addEventListener('click', () => {
      const backups = store.get('builderConflicts', []);
      if (!backups.length) { $('#b-status').textContent = 'Қосымша сақталған нұсқа жоқ.'; return; }
      const dlg = $('#dlg');
      dlg.innerHTML = `<div class="dlg-card"><button class="icon-btn dlg-x" aria-label="Жабу">${I.x}</button><h2 id="dlg-title">Сақталған нұсқалар</h2><label for="recovery-version">Жүктейтін жобаңды таңда</label><select class="field" id="recovery-version">${backups.map((value, i) => `<option value="${i}">${i + 1}. ${esc(value.title || 'Атаусыз ертегі')} · ${value.frames.length} кадр</option>`).join('')}</select><button class="btn btn-primary" id="recovery-download">Жобаны жүктеу</button><p>Жүктелген файлды «Жобаны ашу» арқылы қайта аша аласың.</p></div>`;
      dlg.setAttribute('aria-labelledby', 'dlg-title');
      $('.dlg-x', dlg).addEventListener('click', () => dlg.close());
      $('#recovery-download').addEventListener('click', () => { const index = +$('#recovery-version').value; downloadProject(backups[index], 'ertegi-' + (index + 1)); });
      dlg.showModal();
    });
    $('#b-import').addEventListener('change', async e => {
      const file = e.target.files[0]; if (!file) return;
      try {
        if (file.size > 1000000) throw Error();
        const value = JSON.parse(await file.text());
        if (typeof value.title !== 'string' || value.title.length > 60 || !Array.isArray(value.frames) || !value.frames.length || value.frames.length > 8) throw Error();
        const frames = value.frames.map(f => {
          if (!PICK.bgs.some(b => b.k === f.bg && b.tod === f.tod) || typeof f.text !== 'string' || f.text.length > 280 || !Array.isArray(f.actors) || f.actors.length > 5) throw Error();
          const actors = f.actors.map(a => {
            if (!PICK.actors.some(p => p.k === a.a) || !ACTS.some(x => x[0] === a.act) || !Number.isFinite(a.x) || !Number.isFinite(a.y)) throw Error();
            return { a: a.a, x: Math.max(120, Math.min(1480, a.x)), y: Math.max(100, Math.min(900, a.y)), act: a.act, f: !!a.f };
          });
          return { bg: f.bg, tod: f.tod, text: f.text, actors };
        });
        if (!confirm('Файлдағы жобаны ашамыз ба? Қазіргі жұмысыңның көшірмесі сақталады.')) return;
        if (!store.set('builderConflicts', store.get('builderConflicts', []).concat(st))) return;
        st = { title: value.title, frames, cur: 0 };
        if (tale(value.sourceTale)) st.sourceTale = value.sourceTale;
        all();
        $('#b-status').textContent = 'Жоба ашылды.';
      } catch { $('#b-status').textContent = 'Файл ашылмады. Осы шеберханада сақталған JSON жобасын таңда.'; }
      e.target.value = '';
    });
    pickTab = 'actors';
    all();
  }

  /* ---------- assistant (verified site knowledge only) ---------- */
  const WORDS = window.DATA.WORDS;

  /* ---------- Қиялшам: the AI fairy-tale companion ---------- */
  const Assistant = (() => {
    const fab = $('.ai-fab'), panel = $('#ai-panel'), log = $('#ai-log'), form = $('#ai-form'), input = $('#ai-input'), chipsBox = $('#ai-chips'), mic = $('#ai-mic');
    let returnFocus = null;
    const restoreFocus = () => { const target = returnFocus?.isConnected && returnFocus.getClientRects().length ? returnFocus : $('.menu-btn'); target.focus(); };
    let greeted = false, pending = null, riddle = null, history = [], status = { ai: false };
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const readyTales = () => TALES.filter(ready);
    const todayTale = () => { const list = readyTales(); const d = new Date(); return list[(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % list.length]; };
    const currentTale = () => { const m = location.hash.match(/^#\/ertegi\/([^/]+)/); const t = m && tale(m[1]); return t && ready(t) ? t : null; };
    const SECTION = { '': 'home', ertegiler: 'library', ertegi: 'tale', keyipkerler: 'chars', zhattayiq: 'memo', test: 'quiz', qurastyr: 'studio', kabinet: 'cabinet' };
    const section = () => SECTION[location.hash.replace(/^#\/?/, '').split('/')[0]] || 'home';
    const seenTales = () => store.get('seen', []);

    // Games and verified look-ups stay on the page; only site-authored prompts may go to the local AI server.
    const LOCAL = /не істейміз|мәзір|сұрақ қой|тексер мені|жұмбақ|мен кіммін|кейіпкерді тап|ертегі айт|айтып бер|бүгінгі ертегі|сөз түсіндір|сөздік|мақал айт|^сәлем|^салем|рақмет|рахмет/;
    const ACTIONS = [
      { label: 'Ертегі айтып бер', ico: 'book' }, { label: 'Мен кіммін? Жұмбақ', ico: 'eye' }, { label: 'Маған сұрақ қойшы', ico: 'star' },
      { label: 'Маған ертегі ұсыншы', ico: 'film' }, { label: 'Сөз түсіндірші', ico: 'search' }, { label: 'Ертегі жазуға ой сал', ico: 'spark' },
    ];

    /* moods: idle, talk, listen, think, happy, surprised, cheer */
    let moodT = 0;
    const lamps = () => $$('#ai-face .qs, .ai-fab-face .qs');
    function mood(state, ms) {
      lamps().forEach((el) => { el.classList.remove('is-talk', 'is-listen', 'is-think', 'is-happy', 'is-surprised', 'is-cheer', 'auto'); if (state && state !== 'idle') el.classList.add('is-' + state); });
      clearTimeout(moodT);
      if (ms) moodT = setTimeout(() => mood('idle'), ms);
    }
    const MOOD = { happy: 'happy', surprised: 'surprised', encourage: 'cheer', cheer: 'cheer', calm: null };

    // Қиялшам answers in text only: the chat has no voice-over (owner's request).
    function stopVoice() { SOUND.stopVoice(); }

    // Only use an installed voice recognizer that processes speech on this device.
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    if (Recognition?.available && 'processLocally' in Recognition.prototype) {
      Recognition.available({ langs: ['kk-KZ'], processLocally: true })
        .then((availability) => { mic.hidden = availability !== 'available'; }).catch(() => {});
    }
    function listen() {
      if (recognition) { recognition.stop(); return; }
      const rec = new Recognition();
      rec.lang = 'kk-KZ';
      rec.processLocally = true;
      rec.onresult = (e) => { input.value = e.results[0][0].transcript; input.focus(); };
      rec.onend = () => { recognition = null; mic.setAttribute('aria-pressed', 'false'); mic.classList.remove('on'); mood('idle'); };
      rec.onerror = () => add('bot', 'Дауысты тану іске қосылмады. Сұрағыңды жазып көр.', {});
      try {
        rec.start(); recognition = rec; mic.setAttribute('aria-pressed', 'true'); mic.classList.add('on'); mood('listen');
      } catch { rec.onerror(); }
    }

    /* messages: text plus an optional tale card, links, answer buttons or the action tiles */
    const add = (who, text, extra) => {
      extra = extra || {};
      const m = document.createElement('div'); m.className = 'msg ' + who;
      const p = document.createElement('p'); p.textContent = text; m.appendChild(p);
      log.appendChild(m);
      if (extra.card) {
        const t = extra.card;
        m.insertAdjacentHTML('beforeend', `<a class="msg-card" href="#/ertegi/${t.id}"><span class="thumb">${coverScene(t)}</span><span><small>${esc(extra.cardLabel || CATS[t.cat] || '')}</small><b>${esc(t.title)}</b><span>${esc(t.minutes || '')} мин · ${esc(t.age)} жас</span></span></a>`);
      }
      (extra.links || []).forEach((l) => { const a = document.createElement('a'); a.href = l.href; a.className = 'msg-link'; a.textContent = l.label; m.appendChild(a); });
      if (extra.choices) {
        const box = document.createElement('div'); box.className = 'msg-choices';
        box.innerHTML = extra.choices.map((c, i) => `<button type="button" class="msg-choice" data-i="${i}">${c.pic ? `<span class="pic">${ART.portrait(c.pic, { alt: '', face: true })}</span>` : ''}${c.letter ? `<b>${c.letter}</b>` : ''}<span>${esc(c.label)}</span></button>`).join('');
        box.addEventListener('click', (e) => { const b = e.target.closest('.msg-choice'); if (!b) return; $$('.msg-choice', box).forEach((x) => { x.disabled = true; }); b.classList.add('on'); const c = extra.choices[+b.dataset.i]; send(c.value || c.label); });
        m.appendChild(box);
      }
      if (extra.actions) {
        const box = document.createElement('div'); box.className = 'ai-actions';
        box.innerHTML = ACTIONS.map((x) => `<button type="button" class="ai-act"><span class="ico">${I[x.ico] || I.spark}</span>${x.label}</button>`).join('');
        box.addEventListener('click', (e) => { const b = e.target.closest('.ai-act'); if (b) send(b.textContent.trim()); });
        m.appendChild(box);
      }
      $$('a', m).forEach((a) => a.addEventListener('click', close));
      log.scrollTop = log.scrollHeight;
      return m;
    };
    const cap = (w) => w[0].toUpperCase() + w.slice(1);
    const LET = ['А', 'В', 'С', 'Д'];

    function quizQuestion(t) {
      const all = (t ? [t] : readyTales()).flatMap((x) => (x.quiz || []).map((q) => Object.assign({}, q, { tale: x })));
      if (!all.length) return null;
      pending = pick(all);
      return { text: `Ойланып көрейік! «${pending.tale.title}» ертегісінен сұрақ: ${pending.q}`, mood: 'think', choices: shuffle(pending.a).map((o, k) => ({ label: o, letter: LET[k] })) };
    }
    function makeRiddle() {
      const ids = Object.keys(CHARS).filter((id) => CHARS[id].role && (CHARS[id].traits || []).length);
      const id = pick(ids), c = CHARS[id], t = tale(c.tale);
      riddle = id;
      const others = shuffle(Object.keys(CHARS).filter((k) => k !== id && CHARS[k].name !== c.name)).slice(0, 2);
      const hints = [`Мен — «${t.title}» ертегісінің кейіпкерімін.`, `Менің рөлім: ${c.role.toLowerCase()}.`, `Мінезім: ${c.traits.slice(0, 2).join(', ').toLowerCase()}.`];
      if ((c.abilities || []).length) hints.push(`Қолымнан келеді: ${c.abilities[0].toLowerCase()}.`);
      return { text: `Жұмбақ! ${hints.join(' ')} Мен кіммін?`, mood: 'happy', choices: shuffle([id].concat(others)).map((k) => ({ label: CHARS[k].name, pic: CHARS[k].art })) };
    }
    function recommend() {
      const seen = seenTales(), list = readyTales().filter((t) => !seen.includes(t.id));
      const t = pick(list.length ? list : readyTales());
      return { text: `Саған «${t.title}» ертегісін ұсынамын! ${t.summary}`, mood: 'happy', card: t, cardLabel: 'Қиялшамның ұсынысы' };
    }

    // Answers that need no AI: games, the dictionary and the verified tale cards.
    function answer(raw) {
      const q = norm(raw);
      const proverb = PROVERBS.find(p => q.includes(norm(p.t)));
      if (proverb) return { text: proverb.m };
      const quiz = TALES.flatMap(t => (t.quiz || []).map(item => ({ ...item, tale: t }))).find(item => q.includes(norm(item.q)));
      if (quiz) return { text: quiz.why || quiz.a[0], links: [{ href: '#/ertegi/' + quiz.tale.id + '/matin', label: 'Мәтіннен оқу' }] };
      if (!q) return { text: 'Сұрағыңды жазшы, досым.' };
      if (riddle) {
        const c = CHARS[riddle]; riddle = null;
        const ok = norm(c.name).split(' ').some((w) => w.length > 2 && q.includes(w.slice(0, 5)));
        return { text: ok ? `Тапқырсың! Иә, бұл — ${c.name}. ${c.intro || ''}` : `Жақсы ойладың, бірақ бұл — ${c.name}. ${c.desc || ''}`, mood: ok ? 'happy' : 'cheer', links: [{ href: `#/ertegi/${c.tale}/keyipkerler`, label: `${c.name}: сөйлесу` }] };
      }
      if (pending) {
        const p = pending; pending = null;
        const right = norm(p.a[0]);
        const ok = q === right;
        return { text: ok ? `Дұп-дұрыс! Жарайсың! ${p.why || ''}` : `Ештеңе етпейді, досым! Дұрыс жауап: ${p.a[0]}. ${p.why || ''}`, mood: ok ? 'happy' : 'cheer', links: [{ href: `#/ertegi/${p.tale.id}`, label: 'Ертегіні көру' }, { href: `#/test/${p.tale.id}`, label: 'Айарумен ойнау' }] };
      }
      if (/не істейміз|мәзір/.test(q)) return { text: 'Мына істердің бірін таңда, досым:', actions: true };
      if (/^(сәлем|салем|сәлеметсіз|ассалау|қайырлы)/.test(q)) return { text: 'Сәлем, досым! Мен — Қиялшам, ертегі әлеміндегі сиқырлы шаммын. Не істейміз?', mood: 'happy', actions: true };
      if (/рақмет|рахмет/.test(q)) return { text: 'Саған да рақмет, досым! Жалығып кетсең, мен осындамын — шамымды сипасаң болды.', mood: 'happy' };
      if (/сұрақ қой|тексер мені/.test(q)) return quizQuestion(currentTale()) || quizQuestion(null);
      if (/жұмбақ|мен кіммін|кейіпкерді тап/.test(q)) return makeRiddle();
      if (/ұсын/.test(q)) return recommend();
      if (/ертегі айт|айтып бер|бүгінгі ертегі/.test(q)) {
        const t = /бүгінгі/.test(q) ? todayTale() : (currentTale() || pick(readyTales()));
        return { text: `Тыңда, досым. «${t.title}». ${t.summary} Бұл ертегі бізге мынаны үйретеді: ${t.moral}`, card: t, cardLabel: 'Мультфильмін көр' };
      }
      if (section() === 'studio' && /емле|қате/.test(q)) return { text: 'Кадрыңның мәтінін жазып, «Кеңес алу» батырмасын бас. Шеберхана сөйлемдеріңді осы құрылғыда тексереді.', links: [{ href: '#/qurastyr', label: 'Шеберханаға' }] };
      if (/сөз түсіндір|сөздік|түсініксіз сөз/.test(q)) return { text: 'Қай сөзді түсіндірейін? Біреуін таңда немесе өзің жаз: «Жұрт деген не?»', choices: shuffle(Object.keys(WORDS)).slice(0, 8).map((w) => ({ label: cap(w), value: `${cap(w)} деген не?` })) };
      if (/идея|ой бер|ой сал|не жазам|ертегі жаз/.test(q)) {
        const h = pick(['Кендебай', 'Бауырсақ', 'кішкентай тышқан', 'ақылды қарлығаш', 'Тазша бала']);
        return { text: `Ойлан: ${h} бір күні сиқырлы алтын сақа тауып алды делік. Ол оны кімге апарады? Жолда кімді кездестіреді? Жауабын өзің жаз — мен тек сұрақ қоямын!`, mood: 'cheer', links: [{ href: '#/qurastyr', label: 'Шеберханаға' }] };
      }
      if (/мақал|мәтел/.test(q)) { const p = pick(PROVERBS); return { text: `Мына мақалды жаттап ал: «${p.t}» Мағынасы: ${p.m}`, links: [{ href: '#/zhattayiq', label: 'Бірге жаттайық' }] }; }
      if (/(қандай|қанша|барлық|тізім).*ертегі|ертегілер (бар|тізім)/.test(q)) return { text: 'Сайтта мына ертегілер бар: ' + readyTales().map((t) => '«' + t.title + '»').join(', ') + '.', links: [{ href: '#/ertegiler', label: 'Ертегілер' }] };
      if (/(сен|өзің) кім|кімсің/.test(q)) return { text: 'Мен — Қиялшам, ертегі әлеміндегі сиқырлы шаммын. Мен ЖИ көмекшімін: ертегілер туралы айтамын, сұрақ қоямын, ойыңды толықтыруға көмектесемін.', mood: 'happy' };
      const wk = Object.keys(WORDS).find((w) => new RegExp(`(^|\\s)${w}`).test(q));
      if (wk && /(деген|дегеніміз) не|мағына|не деген|нені білдіреді|деген сөз/.test(q)) return { text: `«${cap(wk)}» — ${WORDS[wk]}` };
      const askTale = /ертегі|туралы|мазмұн|не болды|оқиға/.test(q);
      const lessonQ = /неге үйрет|не үйрет|тағылым|түйін|ойы|сабақ/.test(q);
      const castQ = /кейіпкер/.test(q);
      let ch = null, chLen = 0;
      Object.entries(CHARS).forEach(([id, c]) => (c.keys || []).forEach((k) => { if (k && q.includes(k) && k.length > chLen) { ch = id; chLen = k.length; } }));
      let tl = null, tLen = 0;
      TALES.forEach((t) => { const k = norm(t.title); if (q.includes(k) && k.length > tLen) { tl = t; tLen = k.length; } });
      if (tl && tl.link) tl = tale(tl.link);
      if (!tl && !ch && (lessonQ || castQ || /осы ертегі/.test(q))) tl = currentTale();
      const askWho = /(^|\s)кім(\s|$)|кімдер/.test(q) && !askTale;
      if (tl && castQ && !ch) return { text: `«${tl.title}» ертегісінің кейіпкерлері: ${(tl.chars || []).map((c) => CHARS[c].name).join(', ')}. Біреуін таңда — ол өзі сөйлесін!`, choices: (tl.chars || []).slice(0, 6).map((c) => ({ label: CHARS[c].name, pic: CHARS[c].art, value: `${CHARS[c].name} деген кім?` })) };
      if (tl && (askTale || lessonQ || !ch || (tLen > chLen && !askWho))) {
        if (tl.soon) return { text: `«${tl.title}» ертегісінің мазмұнын әлі тексеріп жатырмыз. Тексерілген соң мультфильмі қосылады.` };
        if (lessonQ) return { text: `«${tl.title}» ертегісінің түйіні: ${tl.moral}`, links: [{ href: `#/ertegi/${tl.id}`, label: 'Ертегіні көру' }] };
        return { text: `«${tl.title}» — ${tl.kind.toLowerCase()}. ${tl.summary} Қаласаң, мультфильмін көрейік!`, card: tl, links: [{ href: `#/test/${tl.id}`, label: 'Айарумен тексер' }] };
      }
      if (ch) { const c = CHARS[ch]; return { text: c.desc + (c.traits ? ` Мінезі: ${c.traits.join(', ').toLowerCase()}.` : '') + ' Қаласаң, онымен өзің сөйлесіп көр!', links: [{ href: `#/ertegi/${c.tale}/keyipkerler`, label: `${c.name}: сөйлесу` }] }; }
      if (wk) return { text: `«${cap(wk)}» — ${WORDS[wk]}` };
      return { text: 'Бұл туралы менің ертегі кітабымда жазылмаған, досым, сондықтан ойдан айтпаймын. Мына істердің бірін таңдашы:', mood: 'surprised', actions: true };
    }

    function reply(a) {
      add('bot', a.text, a);
      const m = MOOD[a.mood] || null;
      if (m) mood(m, 1600);
    }
    function send(v, sitePrompt = false) {
      current?.pause?.();
      add('me', v); input.value = '';
      stopVoice();
      const typing = document.createElement('div'); typing.className = 'msg bot typing'; typing.setAttribute('aria-label', 'Қиялшам ойланып отыр');
      typing.innerHTML = '<span></span><span></span><span></span>'; log.appendChild(typing); log.scrollTop = log.scrollHeight;
      mood('think');
      const local = () => setTimeout(() => { typing.remove(); mood('idle'); reply(answer(v)); }, reduceMotion ? 50 : 700);
      if (!sitePrompt || section() === 'studio' || !status.ai || riddle || pending || LOCAL.test(norm(v))) { local(); return; }
      const page = currentTale(), sec = section();
      fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: v, tale: page ? page.id : '', section: sec, history }) })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((j) => {
          typing.remove(); mood('idle');
          history = history.concat([{ role: 'user', text: v }, { role: 'assistant', text: j.text }]).slice(-6);
          const t = j.tale && j.tale !== (page && page.id) ? tale(j.tale) : null;
          reply({ text: j.text, mood: j.mood, card: t, cardLabel: 'Ертегіні көру' });
        })
        .catch(() => { typing.remove(); mood('idle'); reply(answer(v)); });
    }

    // Suggestions follow the section the child is in.
    function drawChips() {
      const t = currentTale(), s = section();
      const chips = t ? [`«${t.title}» туралы айтшы`, 'Осы ертегінің кейіпкерлері кім?', 'Оқиғалардың ретін түсіндірші', 'Осы ертегінің түйіні не?']
        : s === 'studio' ? ['Ертегіме ой салшы', 'Мәтінімдегі қатені түсіндірші', 'Кейіпкеріме қандай мінез берсем болады?']
          : s === 'memo' ? ['Бір мақалды түсіндірші', 'Мақалды қалай тез жаттаймын?']
            : s === 'quiz' ? ['Маған сұрақ қойшы', 'Мен кіммін? Жұмбақ']
              : s === 'chars' ? ['Мен кіммін? Жұмбақ', 'Ең батыл кейіпкер кім?']
                : ['Маған ертегі ұсыншы', 'Бүгінгі ертегі', 'Мен кіммін? Жұмбақ'];
      chipsBox.innerHTML = chips.map((c) => `<button class="ai-chip" type="button">${esc(c)}</button>`).join('');
    }
    chipsBox.addEventListener('click', (e) => { const b = e.target.closest('.ai-chip'); if (b) send(b.textContent, true); });
    function open(q, trigger = document.activeElement) {
      if (panel.hidden) returnFocus = trigger;
      current?.pause?.();
      panel.classList.remove('is-closing'); panel.hidden = false; fab.setAttribute('aria-expanded', 'true'); document.body.classList.add('ai-open');
      $('.ai-fab-hint').hidden = true;
      drawChips();
      if (!greeted && !q) {
        greeted = true;
        const t = currentTale(), s = section();
        const hello = t ? `Сәлем, досым! «${t.title}» ертегісін оқып жатыр екенсің ғой. Сұрағың болса, сұра — бірге ойланайық.`
          : s === 'studio' ? 'Сәлем, досым! Өз ертегіңді жазып жатырсың ба? Мен ой салып, қателеріңді түсіндіріп берем — бірақ ертегінің авторы әрқашан өзің.'
            : 'Сәлем, досым! Мен — Қиялшам, ертегі әлеміндегі сиқырлы шаммын. Бүгінгі ертегіні көресің бе, әлде жұмбақ шешесің бе?';
        reply({ text: hello, mood: 'happy', actions: !t && s !== 'studio' });
        if (!t && s !== 'studio') { const td = todayTale(); setTimeout(() => add('bot', `Бүгінгі ертегі — «${td.title}».`, { card: td, cardLabel: 'Бүгінгі ертегі' }), 600); }
      }
      if (q) { greeted = true; send(q, true); }
      setTimeout(() => input.focus(), 50);
    }
    // With motion allowed, the sheet slides away first (.is-closing), then hides.
    function close() {
      if (panel.hidden) return;
      if (!reduceMotion) { panel.classList.add('is-closing'); setTimeout(() => { panel.classList.remove('is-closing'); if (fab.getAttribute('aria-expanded') === 'false') panel.hidden = true; }, 210); } else panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); document.body.classList.remove('ai-open'); stopVoice(); if (recognition) recognition.abort(); mood('idle'); }
    fab.addEventListener('click', () => (fab.getAttribute('aria-expanded') === 'true' ? close() : open(undefined, fab)));
    $('#ai-close').addEventListener('click', () => { close(); restoreFocus(); });
    mic.addEventListener('click', listen);
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); restoreFocus(); } });
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value.trim(); if (v) send(v); });
    addEventListener('hashchange', () => { if (!panel.hidden) drawChips(); });
    $('#ai-face').innerHTML = ART.qiyalsham({ alt: '' });
    $('.ai-fab-face').innerHTML = ART.qiyalsham({ alt: '' });
    // Is a real model behind Қиялшам? Say so plainly either way.
    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) fetch('/api/status').then((r) => (r.ok ? r.json() : null)).then((s) => {
      if (!s) return;
      status = s;
      if (!s.ai) return;
      $('#ai-mode').classList.add('on');
      $('#ai-mode-label').textContent = 'ЖИ көмекшісі';
      $('#ai-note').hidden = true; // a real model answers: the demo line goes away
    }).catch(() => { /* a plain static server: demo mode */ });
    // A one-time invitation bubble, a few seconds after the first visit.
    try {
      if (!sessionStorage.getItem('ertegi:hint')) setTimeout(() => { if (panel.hidden) { $('.ai-fab-hint').hidden = false; mood('happy', 1500); sessionStorage.setItem('ertegi:hint', '1'); setTimeout(() => { $('.ai-fab-hint').hidden = true; }, 7000); } }, 6000);
    } catch (e) { /* storage blocked: no hint */ }
    return { open, close, ask: (q, trigger) => open(q, trigger) };
  })();

  /* ---------- drawer: palette and sound ---------- */
  function toggleVoice() {
    SOUND.setVoice(!SOUND.voiceEnabled);
    current?.refreshVoice?.();
    syncSwitches();
  }
  function syncSwitches() {
    document.querySelector('[data-k="voice"]')?.setAttribute('aria-pressed', SOUND.voiceEnabled);
    $$('[data-sw]').forEach((b) => b.setAttribute('aria-pressed', { music: SOUND.musicEnabled, sfx: SOUND.sfxEnabled, voice: SOUND.voiceEnabled }[b.dataset.sw]));
    $('#voice-state').textContent = SOUND.hasVoice() ? 'Қазақша дауыс бар' : 'Қазақша дауыс жоқ';
  }
  (function drawer() {
    const d = $('#drawer'), s = $('#scrim');
    const open = () => { d.inert = false; d.classList.add('open'); s.classList.add('open'); d.setAttribute('aria-hidden', 'false'); $('#close-drawer').focus(); };
    const close = () => { $('#open-drawer').focus(); d.inert = true; d.classList.remove('open'); s.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); };
    const drawThemes = () => {
      const cur = store.get('theme', 'emerald');
      $('#themes').innerHTML = Object.entries(THEMES).map(([k, t]) => `<button class="theme" data-theme="${k}" aria-pressed="${k === cur}"><b>${t.name}<i style="background:${t.color}"></i></b><span>${t.desc}</span></button>`).join('');
    };
    $('#open-drawer').addEventListener('click', open);
    $('#close-drawer').addEventListener('click', close);
    s.addEventListener('click', close);
    d.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const nodes = $$('button:not([disabled]), input, select, a[href]', d).filter(n => n.getClientRects().length);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !d.inert) close(); });
    $('#themes').addEventListener('click', (e) => {
      const b = e.target.closest('[data-theme]'); if (!b) return;
      store.set('theme', b.dataset.theme); drawThemes();
      $('#themes [aria-pressed="true"]').focus();
      if (home) { stopHome(); renderHome(); watchReveals(main); }
    });
    $$('[data-sw]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.sw;
      if (k === 'music') SOUND.setMusic(!SOUND.musicEnabled);
      if (k === 'sfx') SOUND.setSfx(!SOUND.sfxEnabled);
      if (k === 'voice') toggleVoice();
      syncSwitches();
    }));
    drawThemes(); syncSwitches();
    SOUND.onVoices(syncSwitches);
  })();

  /* ---------- Менің кабинетім: progress kept only on this device ---------- */
  function renderCabinet() {
    setTitle('Менің кабинетім');
    const seen = store.get('seen', []).map(tale).filter((t) => t && ready(t));
    const learned = store.get('learned2', []).length;
    const story = store.get('builder', null);
    const frames = story ? (story.frames || []).filter((f) => (f.text || '').trim()).length : 0;
    const qs = (q, label, primary) => `<button class="btn ${primary ? 'btn-primary' : 'btn-ghost'} qs-btn" type="button" data-qs="${esc(q)}"><span class="qs-mini">${ART.qiyalsham({ alt: '' })}</span>${label}</button>`;
    main.innerHTML = `<section class="wrap section page-enter">
      <div class="sec-head with-art"><div class="head-text"><p class="label">[ Менің кабинетім ]</p><h1>Менің ертегі жолым</h1><p class="lead">Мұнда сенің жетістіктерің жиналады. Тіркелу де, жеке дерек те керек емес: бәрі тек осы құрылғыда сақталады.</p></div>
        <figure class="head-art cab-art" aria-hidden="true">${ART.qiyalsham({ alt: '', state: 'happy' })}</figure></div>
      <div class="cab-stats">
        <div class="cab-stat glass"><b>${store.get('points', 0)}</b><span>ұпай</span></div>
        <div class="cab-stat glass"><b>${seen.length}</b><span>ашқан ертегі</span></div>
        <div class="cab-stat glass"><b>${learned}</b><span>жатталған мақал мен сөз</span></div>
        <div class="cab-stat glass"><b>${frames}</b><span>менің ертегімдегі кадр</span></div>
      </div>
      <div class="cab-qs glass">
        <div class="cab-qs-pic" aria-hidden="true">${ART.qiyalsham({ alt: '' })}</div>
        <div><h2 class="h3">Қиялшамның ұсынысы</h2><p class="muted">Қиялшам сен ашқан ертегілерге қарап, жаңасын ұсынады, біліміңді тексереді, ертегіңе ой салады.</p>
          <div class="row">${qs('Маған ертегі ұсыншы', 'Ертегі ұсыншы', true)}${qs('Маған сұрақ қойшы', 'Білімімді тексерші')}${story && frames ? qs('Ертегіме ой салшы', 'Ертегіме ой сал') : ''}</div></div>
      </div>
      <h2 class="h3" style="margin-top:36px">Ашқан ертегілерім</h2>
      ${seen.length ? `<div class="tales-grid">${seen.map(taleCard).join('')}</div>` : `<p class="muted">Әзірге бірде-бір ертегі көрмепсің. <a href="#/ertegiler">Ертегілерге</a> кіріп, біреуін таңда!</p>`}
      ${story && (story.title || frames) ? `<h2 class="h3" style="margin-top:36px">Менің ертегім</h2><p><b>${esc(story.title || 'Атаусыз ертегі')}</b> — ${frames} кадр. <a href="#/qurastyr">Жалғастыру</a></p>` : ''}
      <p class="cab-privacy">${I.check} Ұпай, ашқан ертегілер мен ертегің тек осы шолғышта сақталады. <button class="btn btn-ghost btn-sm cab-clear" type="button">${I.trash} Деректерімді өшіру</button></p>
    </section>`;
    $('.cab-clear', main).addEventListener('click', () => {
      if (!confirm('Ұпайың, ашқан ертегілерің, жатталған мақалдарың мен ертегің осы құрылғыдан өшіріледі. Келісесің бе?')) return;
      try { Object.keys(localStorage).filter((k) => k.startsWith('ertegi:')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* storage blocked */ }
      location.reload();
    });
  }

  /* ---------- router ---------- */
  const routes = { ertegiler: renderLibrary, ertegi: renderTale, keyipkerler: renderChars, zhattayiq: renderMemorize, test: renderQuiz, qurastyr: renderBuilder, kabinet: renderCabinet };
  function onScrollHead() {
    const h = $('#head');
    h.classList.toggle('scrolled', scrollY > 24);
    h.classList.toggle('deep', scrollY > innerHeight * 3.5); // past the 3D story on the home page
  }
  function route() {
    const tabNavigation = document.activeElement?.getAttribute('role') === 'tab';
    if (current && current.destroy) current.destroy();
    current = null; stopLines(); SOUND.stopMusic();
    const dlg = $('#dlg'); if (dlg.open) dlg.close();
    stopHome();
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const render = Object.hasOwn(routes, parts[0]) ? routes[parts[0]] : renderHome;
    render(...parts.slice(1));
    $$('.nav a').forEach((a) => {
      const on = a.getAttribute('href') === '#/' + (parts[0] === 'ertegi' ? 'ertegiler' : parts[0]);
      a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.body.classList.remove('nav-open');
    $('.menu-btn').setAttribute('aria-expanded', 'false');
    // Switching tabs on a tale page keeps the scroll position; everything else starts at the top.
    if (!(parts[0] === 'ertegi' && parts[2])) window.scrollTo(0, 0);
    const focusTarget = tabNavigation ? $('[role=tab][aria-selected=true]', main) || main : main;
    focusTarget.focus({ preventScroll: true });
    watchReveals(document);
    onScrollHead();
  }
  addEventListener('scroll', onScrollHead, { passive: true });
  $('#marquee').innerHTML = Array(2).fill(['Көр', 'Таны', 'Үйрен', 'Жаса', 'Ертегілер әлемі'].map((w) => `<span>${w}</span>`).join('')).join('');
  $('#dlg').addEventListener('close', () => { if ($('#b-player') && current && current.destroy) { current.destroy(); current = null; } stopLines(); });
  $('#dlg').addEventListener('click', (e) => { if (e.target.id === 'dlg') e.target.close(); });
  $('.menu-btn').addEventListener('click', (e) => { const o = document.body.classList.toggle('nav-open'); e.currentTarget.setAttribute('aria-expanded', o); });
  $$('.nav-ai, .nav-assistant').forEach(b => b.addEventListener('click', () => { document.body.classList.remove('nav-open'); $('.menu-btn').setAttribute('aria-expanded', 'false'); Assistant.open(undefined, b); }));
  // Any «Қиялшамнан сұра» button on the site: data-qs holds the question.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-qs]'); if (!b) return;
    const dlg = $('#dlg'); if (dlg.open) dlg.close();
    Assistant.ask(b.dataset.qs, b);
  });
  $$('[data-about]').forEach((a) => a.addEventListener('click', () => setTimeout(() => { const el = $('#about'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 900)));
  $('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); main.scrollIntoView(); });
  document.addEventListener('keydown', e => {
    const tab = e.target.closest('[role="tab"]');
    if (!tab || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    const tabs = $$('[role="tab"]', tab.closest('[role="tablist"]'));
    let index = tabs.indexOf(tab);
    if (e.key === 'Home') index = 0;
    else if (e.key === 'End') index = tabs.length - 1;
    else index = (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    e.preventDefault(); tabs[index].focus(); tabs[index].click();
  });
  $('.nav').addEventListener('click', e => {
    if (!e.target.closest('a')) return;
    document.body.classList.remove('nav-open'); $('.menu-btn').setAttribute('aria-expanded', 'false');
  });
  addEventListener('hashchange', route);
  route();
})();
