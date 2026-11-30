/* Ертегілер әлемі — hand-painted staging for the cartoon player.
   A scene is staged with painted art only when its plate and every actor's sprite exist
   (assets/<tale>/bg/*.jpg, assets/<tale>/spr/*.png); otherwise the vector scene is drawn,
   so a film never mixes the two looks. Wraps ART.scene; the camera, parallax layers,
   speech bubbles and effects of the player keep working unchanged. */
(function () {
  'use strict';

  // Per tale: cover (key art); plates per "bg/tod" (a file name, or { f, grade, light } to grade a
  // plate to another time of day / to light sprites for a plate painted at another time);
  // available sprites and sprite variants per action.
  window.PAINTED = {
    kendebai: {
      cover: 'cover.jpg',
      bg: {
        'aul/morning': { f: 'aul-day', grade: 'morning', light: 'morning' }, 'aul/day': 'aul-day',
        'aul/evening': { f: 'aul-day', grade: 'evening', light: 'evening' },
        'steppe/day': 'steppe-day', 'steppe/evening': 'steppe-evening', 'steppe/night': 'steppe-night',
        'lake/day': 'lake-day', 'island/day': 'island-day', 'fire-river/dusk': 'fire-river',
        'cave/night': { f: 'cave-night', light: 'torch' }, 'palace/evening': 'palace-evening',
      },
      spr: ['kendebai', 'kendebai-walk', 'kendebai-sword', 'kendebai-bala', 'kendebai-ride', 'kerqula', 'qazanqap', 'mergenbai',
        'qazanqap-kempir', 'qoishy-bala', 'qasqyr', 'kerbie', 'qulyn', 'qoi', 'toqty', 'siyr', 'qaz-ush', 'altyn-qaz', 'kebis',
        'altyn-tai', 'khan', 'khan-qyzy', 'alyp', 'dau', 'arystan', 'fg-grass', 'fg-tuft'],
      fg: ['fg-grass', 'fg-tuft'],
      act: { kendebai: { walk: 'kendebai-walk', run: 'kendebai-walk' } },
    },
    'er-tostik': { cover: 'cover.jpg' }, bauyrsaq: { cover: 'cover.jpg' }, 'ayaz-bi': { cover: 'cover.jpg' },
    tazsha: { cover: 'cover.jpg' }, zhaqsylyq: { cover: 'cover.jpg' }, 'ur-toqpaq': { cover: 'cover.jpg' },
    maqta: { cover: 'cover.jpg' }, 'zheti-laq': { cover: 'cover.jpg' }, 'altyn-saqa': { cover: 'cover.jpg' },
    'zhyl-basy': { cover: 'cover.jpg' }, 'tulki-qasqyr': { cover: 'cover.jpg' }, shalqan: { cover: 'cover.jpg' },
    aldar: { cover: 'cover.jpg' }, qozhanasyr: { cover: 'cover.jpg' }, tolagai: { cover: 'cover.jpg' },
    'qarlygash-quiryq': { cover: 'cover.jpg' }, 'qarlygash-dauit': { cover: 'cover.jpg' },
    // Link card (Шалқұйрық → Ер Төстік) and the «Жақында» tales: title character and setting only.
    shalkuiryk: { cover: 'cover.jpg' }, 'qanbaq-shal': { cover: 'cover.jpg' }, muzbalaq: { cover: 'cover.jpg' }, kunekei: { cover: 'cover.jpg' },
  };
  const P = window.PAINTED;

  // Scene light, applied to sprites so painted-on-white characters sit in the plate's light.
  const LIGHT = {
    day: '1.03 0 0 0 0  0 1.01 0 0 0  0 0 .97 0 0  0 0 0 1 0',
    morning: '1.04 .02 0 0 .02  0 .98 .02 0 .01  0 0 .9 0 .02  0 0 0 1 0',
    evening: '1.06 .05 0 0 .02  .02 .92 0 0 0  0 0 .74 0 0  0 0 0 1 0',
    dusk: '.98 .08 0 0 .03  0 .74 0 0 0  .02 0 .66 0 .02  0 0 0 1 0',
    night: '.34 .22 .06 0 0  .18 .38 .1 0 .01  .16 .26 .46 0 .05  0 0 0 1 0',
    torch: '.95 .1 0 0 .02  .02 .78 0 0 0  0 0 .6 0 0  0 0 0 1 0',
  };
  const HAZE = { day: '#E9F1F7', morning: '#FFE6C8', evening: '#FFD39A', dusk: '#FF9E6B', night: '#5B6FA8', torch: '#FFB56B' };
  const lightOf = (sc, b) => b.light || (sc.tod === 'night' ? 'night' : sc.bg === 'cave' || sc.bg === 'interior' ? 'torch' : LIGHT[sc.tod] ? sc.tod : 'day');
  const WIDE = /ride|kerqula|tai|kerbie|qulyn|siyr|arystan|qasqyr|qoi|toqty|dau/;

  const spriteName = (t, a) => (t.act && t.act[a.a] && t.act[a.a][a.act]) || a.a;
  function sceneArt(t, sc) {
    const bg = t.bg && t.bg[`${sc.bg || 'steppe'}/${sc.tod || ''}`];
    return bg && (sc.actors || []).every((a) => t.spr.includes(spriteName(t, a))) ? bg : null;
  }
  // A film switches to painted staging only when every scene has its art; ?painted previews partial sets.
  const preview = /[?&]painted\b/.test(location.search), ready = {};
  function staged(sc) {
    const t = sc.tale && P[sc.tale];
    if (!t || !t.bg) return null;
    if (!(sc.tale in ready)) {
      const tale = window.DATA && DATA.TALES.find((x) => x.id === sc.tale);
      ready[sc.tale] = !!tale && tale.scenes.every((s) => sceneArt(t, s));
    }
    const bg = (ready[sc.tale] || preview) && sceneArt(t, sc);
    return bg ? { t, bg } : null;
  }

  function sprite(t, a, i, dir, id) {
    const h = ART.height(a.a) * (a.s || 1), y = a.y == null ? 800 : a.y, w = h * 2.4;
    const onGround = y >= 600 && a.act !== 'fly' && a.act !== 'float';
    const rx = h * (WIDE.test(a.a) ? 0.42 : 0.2);
    return `<g class="actor ${a.act || 'idle'}" data-i="${i}" style="transform:translate(${a.x}px,${y}px)">` +
      (onGround ? `<ellipse class="cshadow" cx="0" cy="0" rx="${rx.toFixed(0)}" ry="${(rx * 0.16).toFixed(0)}" fill="url(#${id}sh)"/>` : '') +
      `<g class="pose" transform="scale(${a.f ? -1 : 1} 1)"><g class="spr"><image href="${dir}spr/${spriteName(t, a)}.png" x="${(-w / 2).toFixed(0)}" y="${(-h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" preserveAspectRatio="xMidYMax meet" filter="url(#${id}lit)"/></g></g></g>`;
  }

  function paintedScene(sc, opts, t, bg) {
    const id = 'p' + Math.random().toString(36).slice(2, 8), dir = `assets/${sc.tale}/`;
    const b = typeof bg === 'string' ? { f: bg } : bg, file = b.f, grade = b.grade;
    const lit = lightOf(sc, b), haze = HAZE[lit];
    const defs = `<filter id="${id}lit" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${LIGHT[lit]}"/></filter>` +
      (grade ? `<filter id="${id}gr" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${LIGHT[grade]}"/></filter>` : '') +
      `<radialGradient id="${id}sh"><stop offset="0" stop-color="#140A04" stop-opacity=".42"/><stop offset="1" stop-color="#140A04" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="${id}hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${haze}" stop-opacity="0"/><stop offset=".55" stop-color="${haze}" stop-opacity=".22"/><stop offset="1" stop-color="${haze}" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="${id}ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6D8"/><stop offset="1" stop-color="#FFF6D8" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="${id}vig"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#120A04" stop-opacity=".5"/></radialGradient>`;
    // The 3:2 plate overscans the 1600x900 stage so camera moves never show its edge.
    const plate = `<image href="${dir}bg/${file}.jpg" x="-260" y="-257" width="2120" height="1413" preserveAspectRatio="xMidYMid slice"${grade ? ` filter="url(#${id}gr)"` : ''}/>`;
    // Foreground grass only on open ground, lit like the actors.
    const fg = (t.fg || []).length && /^(steppe|aul|lake|island)$/.test(sc.bg || 'steppe') ? `<image href="${dir}spr/${t.fg[0]}.png" x="-240" y="640" width="520" height="340" preserveAspectRatio="xMinYMax meet" filter="url(#${id}lit)"/><image href="${dir}spr/${t.fg[t.fg.length - 1]}.png" x="1330" y="660" width="520" height="320" preserveAspectRatio="xMaxYMax meet" filter="url(#${id}lit)" transform="translate(3180 0) scale(-1 1)"/>` : '';
    const fx = opts.still ? '' : (sc.fx || []).map((f) => ART.fx(f, id)).join('');
    const grd = ART.grade(sc.grade || '');
    return `<svg class="scene-svg painted" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${(sc.alt || '').replace(/"/g, '&quot;')}">` +
      `<defs>${defs}</defs>` +
      `<g class="cam"><g class="lyr" data-d="0.4">${plate}</g>` +
      `<g class="lyr" data-d="0.7"><rect x="-400" y="360" width="2400" height="420" fill="url(#${id}hz)"/></g>` +
      `<g class="lyr" data-d="1"><g class="actors">${(sc.actors || []).map((a, i) => sprite(t, a, i, dir, id)).join('')}</g><g class="bubbles"></g></g>` +
      `<g class="lyr fg" data-d="1.35">${fg}</g></g>` +
      `<g class="fx">${fx}</g>` +
      (grd ? `<rect x="0" y="0" width="1600" height="900" fill="${grd}" opacity=".12" style="mix-blend-mode:soft-light"/>` : '') +
      (opts.noVignette ? '' : `<rect x="-200" y="-200" width="2000" height="1300" fill="url(#${id}vig)" pointer-events="none"/>`) +
      '</svg>';
  }

  const vector = ART.scene;
  ART.scene = (sc, opts) => {
    const s = staged(sc);
    return s ? paintedScene(sc, opts || {}, s.t, s.bg) : vector(sc, opts);
  };
  // Tale cover from the key art, in the same box the vector cover used.
  ART.cover = (taleId) => {
    const t = P[taleId];
    return t && t.cover ? `<svg class="scene-svg painted-cover" viewBox="0 0 1600 1067" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="assets/${taleId}/${t.cover}" width="1600" height="1067" preserveAspectRatio="xMidYMid slice"/></svg>` : '';
  };

  // Character portraits (cards, cast chips, talking dialog) from the painted sprites.
  // The same .actor/.pose structure as the vector portrait, so talk() animates it too.
  // opts.vector keeps the drawn figure where the scene itself is vector (the studio).
  const SPRITE = {};
  Object.keys(P).forEach((id) => (P[id].spr || []).forEach((k) => { if (!SPRITE[k]) SPRITE[k] = `assets/${id}/spr/${k}.png`; }));
  const vectorPortrait = ART.portrait;
  ART.portrait = (key, opts) => {
    opts = opts || {};
    const src = !opts.vector && SPRITE[key];
    if (!src) return vectorPortrait(key, opts);
    const animal = WIDE.test(key);
    // Full figure filling the box height; round avatars show the head and shoulders of people.
    const view = opts.face ? (animal ? '-60 -110 120 120' : '-21 -101 42 42') : animal ? '-60 -103 120 104' : '-50 -103 100 104';
    return `<svg class="portrait-svg painted" viewBox="${view}" role="img" aria-label="${(opts.alt || '').replace(/"/g, '&quot;')}">` +
      `<g class="actor ${opts.act || 'idle'}"><g class="pose"><g class="spr"><image href="${src}" x="-60" y="-100" width="120" height="100" preserveAspectRatio="xMidYMax meet"/></g></g></g></svg>`;
  };
})();
