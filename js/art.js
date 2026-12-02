/* Ертегілер әлемі — 2D cartoon art library.
   Character style: flat colours with one cel-shade, warm brown outline,
   sturdy storybook proportions. Every actor is drawn facing right,
   centred on x = 0 with its feet on y = 0; animated parts carry the class
   names that styles.css animates (.leg-*, .arm-*, .head, .eyes, .mouth ...). */
(function () {
  'use strict';

  const OL = '#3A2419';
  let uidN = 0;
  const uid = () => 'e' + (++uidN);

  // Deterministic pseudo-random numbers so backgrounds look the same every time.
  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shade(hex, k) { // k < 1 darkens, k > 1 lightens
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
  }

  const st = (w) => (w ? ` stroke="${OL}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : '');
  const P = (d, f, w = 3.5, x = '') => `<path d="${d}" fill="${f}"${st(w)} ${x}/>`;
  const C = (cx, cy, r, f, w = 3.5, x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"${st(w)} ${x}/>`;
  const E = (cx, cy, rx, ry, f, w = 3.5, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"${st(w)} ${x}/>`;
  const L = (d, col, w, x = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const stick = (d, col, w) => L(d, OL, w + 3.5) + L(d, col, w);
  const G = (cls, s, x = '') => `<g class="${cls}" ${x}>${s}</g>`;
  const T = (x, y, s, inner, extra = '') => `<g transform="translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ''}" ${extra}>${inner}</g>`;
  const shadow = (rx) => `<ellipse class="shadow" cx="0" cy="2" rx="${n1(rx * 1.15)}" ry="${n1(rx * 0.2)}" fill="url(#ea-shad)"/>`;
  const sparkle = (x, y, r, f) => { x = +x; y = +y; r = +r; return sparkleD(x, y, r, f); };
  const sparkleD = (x, y, r, f) => `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z" fill="${f}"/>`;
  const n1 = (v) => Math.round(v * 10) / 10;

  /* ---------- faces (also used by animals) ---------- */
  function eyes(x1, x2, y, kind, skin, r = 5) {
    let s = '';
    if (kind === 'happy') {
      s = L(`M${x1 - 6} ${y + 2} q6 -8 12 0 M${x2 - 6} ${y + 2} q6 -8 12 0`, OL, 3.2);
    } else if (kind === 'evil') {
      for (const x of [x1, x2]) s += E(x, y, r + 1.5, r + 0.5, '#F4E06D', 2.5) + E(x, y, r * 0.35, r * 0.8, OL, 0);
    } else {
      for (const x of [x1, x2]) s += E(x, y, r * 0.82, r * 1.12, '#2A1A12', 0) + C(x + r * 0.3, y - r * 0.45, r * 0.34, '#fff', 0);
      if (kind === 'sly') s += P(`M${x1 - 7} ${y - 8} h14 v7.5 h-14 Z M${x2 - 7} ${y - 8} h14 v7.5 h-14 Z`, skin, 0) + L(`M${x1 - 6.5} ${y - 0.5} h13 M${x2 - 6.5} ${y - 0.5} h13`, OL, 2.8);
      if (kind === 'old') s += L(`M${x1 - 8} ${y + 8} q4 3 8 0 M${x2} ${y + 8} q4 3 8 0`, shade(skin, 0.72), 2);
      if (kind === 'lash') s += L(`M${x1 - r - 2} ${y - r + 1} l-4 -3 M${x2 + r + 2} ${y - r + 1} l4 -3`, OL, 2.4);
    }
    return G('eyes', s);
  }

  function mouth(x, y, w = 8, kind = 'smile') {
    let closed;
    if (kind === 'frown') closed = L(`M${x - w} ${y + 4} q${w} -8 ${w * 2} 0`, OL, 3.2);
    else if (kind === 'grin') closed = P(`M${x - w - 2} ${y - 2} q${w + 2} ${w + 7} ${w * 2 + 4} 0 Z`, '#7B2D3B', 3) + P(`M${x - w + 1} ${y - 1} h${w * 2 - 2} v3 h-${w * 2 - 2} Z`, '#fff', 0);
    else if (kind === 'fang') closed = L(`M${x - w} ${y} q${w} ${w * 0.6} ${w * 2} 0`, OL, 3.2) + P(`M${x + 1} ${y + 3} l3 9 l3 -8 Z`, '#fff', 2);
    else if (kind === 'flat') closed = L(`M${x - w * 0.8} ${y + 1} q${w * 0.8} ${w * 0.35} ${w * 1.6} 0`, OL, 3);
    else closed = L(`M${x - w} ${y} q${w} ${w * 0.9} ${w * 2} 0`, OL, 3.2);
    const open = G('m-open', E(x, y + 3, w * 0.8, w * 0.78, '#7B2D3B', 2.6) + E(x, y + 6.8, w * 0.5, w * 0.3, '#EE7F93', 0));
    return G('mouth', G('m-closed', closed) + open);
  }

  /* ---------- people: storybook figures with soft volume and Kazakh costume ---------- */
  // Shared gradients and ornament patterns live in one hidden <svg> (see DEFS below),
  // so any shape can get volume with fill="url(#ea-vol)" whatever its base colour.
  const PO = '#2B1A12';
  const ps = (w) => (w ? ` stroke="${PO}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : '');
  const Q = (d, f, w = 2.4, x = '') => `<path d="${d}" fill="${f}"${ps(w)} ${x}/>`;
  const over = (d, g, op = 1) => `<path d="${d}" fill="url(#ea-${g})"${op < 1 ? ` opacity="${op}"` : ''}/>`;
  const band = (d, col, w, orn) => L(d, PO, w + 2.4) + L(d, col, w) + (orn ? `<path d="${d}" fill="none" stroke="url(#ea-${orn})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` : '');
  const thin = (d, col, w = 1.6, op = 1) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` opacity="${op}"` : ''}/>`;
  const GOLD = '#E9B43C';

  // sh = half shoulder width, w = half waist, sy = shoulder line, hem = robe hem,
  // lx = leg offset, aw = sleeve width, hand = hand size, hy/rx/ry = head.
  const BUILDS = {
    hero: { sh: 45, w: 33, sy: -198, hem: -72, lx: 15, aw: 16, hand: 11.5, hy: -246, rx: 29, ry: 33 },
    man: { sh: 38, w: 29, sy: -191, hem: -70, lx: 13, aw: 14, hand: 10.5, hy: -238, rx: 28, ry: 32 },
    fat: { sh: 42, w: 50, sy: -187, hem: -68, lx: 16, aw: 15, hand: 11, hy: -234, rx: 30, ry: 32 },
    old: { sh: 35, w: 30, sy: -182, hem: -60, lx: 13, aw: 13, hand: 10, hy: -228, rx: 28, ry: 32 },
    girl: { sh: 27, w: 22, sy: -181, hem: -16, lx: 10, aw: 9.5, hand: 8.6, hy: -225, rx: 27, ry: 31 },
    woman: { sh: 31, w: 28, sy: -177, hem: -14, lx: 11, aw: 11, hand: 9, hy: -221, rx: 27, ry: 31 },
    kid: { sh: 25, w: 22, sy: -128, hem: -46, lx: 10, aw: 9.5, hand: 8.2, hy: -173, rx: 31, ry: 33 },
  };

  /* ----- small costume pieces ----- */
  // Owl feathers (үкі) — the charm on girls' caps and heroes' helmets.
  function uki(x, y, n, size) {
    const k = size || 1;
    let s = '';
    const fan = n === 5 ? [-34, -17, 0, 17, 34] : n === 1 ? [6] : [-22, 0, 22];
    fan.forEach((a, i) => {
      const len = (i === Math.floor(fan.length / 2) ? 44 : 36) * k;
      const f = `M0 0 C${-8 * k} ${-len * 0.35} ${-6 * k} ${-len * 0.75} 0 ${-len} C${6 * k} ${-len * 0.75} ${8 * k} ${-len * 0.35} 0 0 Z`;
      s += `<g transform="translate(${x} ${y}) rotate(${a})">` + Q(f, '#FBFAF6', 1.6) +
        thin(`M0 -2 L0 ${-len * 0.92}`, '#D9D4C8', 1.1) +
        thin(`M${-4 * k} ${-len * 0.45} l${8 * k} -3 M${-4.5 * k} ${-len * 0.62} l${9 * k} -3`, '#6B625A', 1.5, 0.75) +
        `<path d="M0 ${-len} C${-4 * k} ${-len * 0.86} ${-4 * k} ${-len * 0.78} 0 ${-len * 0.8} C${4 * k} ${-len * 0.78} ${4 * k} ${-len * 0.86} 0 ${-len} Z" fill="#3A332E"/></g>`;
    });
    return G('plume', s + `<circle cx="${x}" cy="${y}" r="${4.2 * k}" fill="url(#ea-gold)"${ps(1.4)}/>`);
  }

  function ear(x, k, skin) {
    const d = `M${x} -3 C${x + k * 8} -7 ${x + k * 10} 8 ${x + k * 5} 13 C${x + k * 2.5} 15 ${x} 12 ${x} 10 Z`;
    return Q(d, skin) + thin(`M${x + k * 2} 0 C${x + k * 6.5} -1 ${x + k * 6.5} 8 ${x + k * 3} 10`, shade(skin, 0.72), 1.4);
  }

  // Braids (шаш) with silver pendants (шолпы) at the ends, hanging over the shoulders.
  function braids(col, rx, len) {
    let s = '';
    for (const k of [-1, 1]) {
      const x0 = k * (rx - 3), x1 = k * (rx + 4);
      for (let i = 0; i < 7; i++) {
        const t = i / 6, x = x0 + (x1 - x0) * t + k * Math.sin(t * 3) * 2, y = 14 + t * len;
        s += E(x, y, 6.2 - t * 1.4, 9, col, 1.6) + thin(`M${x - 4} ${y - 2} q4 4 8 0`, shade(col, 1.7), 1.2, 0.8);
      }
      const ex = x1 + k * 1, ey = 14 + len + 8;
      s += thin(`M${ex} ${ey - 4} V${ey + 6}`, '#B8BCC6', 1.6) +
        `<circle cx="${ex}" cy="${ey + 10}" r="5.4" fill="#DDE1E8"${ps(1.4)}/><circle cx="${ex}" cy="${ey + 10}" r="2.2" fill="#9AA3B5"/>` +
        `<circle cx="${ex - 5}" cy="${ey + 18}" r="3.6" fill="#DDE1E8"${ps(1.2)}/><circle cx="${ex + 5}" cy="${ey + 18}" r="3.6" fill="#DDE1E8"${ps(1.2)}/>`;
    }
    return s;
  }

  /* ----- hats and hair (head-centred coordinates) ----- */
  function furBand(rx, ry, fur, bottom, extra) {
    const t = -ry - 6 - (extra || 0);
    const d = `M${-rx - 3} ${bottom} C${-rx - 7} ${t + 6} ${-rx + 1} ${t} 0 ${t} C${rx - 1} ${t} ${rx + 7} ${t + 6} ${rx + 3} ${bottom} C${rx * 0.5} ${bottom + 5} ${-rx * 0.5} ${bottom + 5} ${-rx - 3} ${bottom} Z`;
    let tufts = '';
    for (let x = -rx + 1; x <= rx - 1; x += 6) tufts += `M${x} ${t + 3 + Math.abs(x) * 0.12} l2 -5 l2 5 `;
    return Q(d, fur) + over(d, 'fur') + over(d, 'vol') + thin(tufts, shade(fur, 1.3), 1.3, 0.9);
  }
  const hairCap = (col, rx, ry) => {
    const d = `M${-rx - 1} 5 C${-rx - 4} ${-ry - 4} ${-rx * 0.3} ${-ry - 12} ${rx * 0.2} ${-ry - 8} C${rx + 4} ${-ry - 6} ${rx + 3} ${-ry * 0.3} ${rx + 1} 5 C${rx - 3} -8 ${rx - 7} -14 ${rx * 0.35} -15 C${rx * 0.12} -9 ${-rx * 0.22} -13 ${-rx * 0.45} -17 C${-rx + 4} -12 ${-rx + 1} -5 ${-rx - 1} 5 Z`;
    return Q(d, col) + over(d, 'vol') + thin(`M${-rx * 0.5} ${-ry - 2} q8 -6 18 -2 M${-rx * 0.1} ${-ry - 6} q8 -3 16 2`, shade(col, 1.9), 1.4, 0.7);
  };
  const sideburns = (col, rx) => Q(`M${-rx + 1} -10 C${-rx - 1} -2 ${-rx} 6 ${-rx + 3} 10 L${-rx + 5} -8 Z M${rx - 1} -10 C${rx + 1} -2 ${rx} 6 ${rx - 3} 10 L${rx - 5} -8 Z`, col, 1.4);

  const HATS = {
    none: () => ({}),
    hair: (o, rx, ry) => ({ front: hairCap(o.hair || '#2E1E16', rx, ry) }),
    // Boy's embroidered cap
    skullcap: (o, rx, ry) => {
      const b = -ry * 0.32, cap = `M${-rx + 1} ${b} C${-rx} ${-ry - 16} ${rx} ${-ry - 16} ${rx - 1} ${b} C${rx * 0.5} ${b - 7} ${-rx * 0.5} ${b - 7} ${-rx + 1} ${b} Z`;
      return {
        front: sideburns(o.hair || '#2E1E16', rx) + Q(cap, o.hatCol || '#1D2748') + `<path d="${cap}" fill="url(#ea-ornW)" opacity=".55"/>` + over(cap, 'vol') +
          band(`M${-rx + 2} ${b - 3} C${-rx * 0.5} ${b - 10} ${rx * 0.5} ${b - 10} ${rx - 2} ${b - 3}`, GOLD, 4) +
          `<circle cx="0" cy="${-ry - 11}" r="3.4" fill="url(#ea-gold)"${ps(1.3)}/>`,
      };
    },
    // Бөрік: velvet crown and a fur band; o.uki adds owl feathers
    borik: (o, rx, ry) => {
      const fur = o.fur || '#7A4E2E', velvet = o.hatCol || '#8E1F2F', bt = -ry * 0.62;
      const crown = `M${-rx + 4} ${-ry + 2} C${-rx + 2} ${-ry - 32} ${rx - 2} ${-ry - 32} ${rx - 4} ${-ry + 2} Z`;
      let s = Q(crown, velvet) + over(crown, 'side') + over(crown, 'vol');
      s += thin(`M0 ${-ry - 25} V${-ry - 6} M${-rx * 0.62} ${-ry - 6} Q${-rx * 0.46} ${-ry - 22} 0 ${-ry - 25} M${rx * 0.62} ${-ry - 6} Q${rx * 0.46} ${-ry - 22} 0 ${-ry - 25}`, o.trim || '#F2C14E', 1.6);
      s += thin(`M-9 ${-ry - 12} C-9 ${-ry - 20} -2 ${-ry - 20} -2 ${-ry - 15} M9 ${-ry - 12} C9 ${-ry - 20} 2 ${-ry - 20} 2 ${-ry - 15}`, o.trim || '#F2C14E', 1.8);
      s += `<circle cx="0" cy="${-ry - 26}" r="4.2" fill="url(#ea-gold)"${ps(1.5)}/>`;
      if (o.uki) s += uki(0, -ry - 28, 3, 0.8);
      s += furBand(rx, ry, fur, bt);
      return { front: sideburns(o.hair || '#2E1E16', rx) + s };
    },
    // Дулыға: steel helmet with a mail curtain and owl feathers
    dulyga: (o, rx, ry) => {
      const b = -ry * 0.36, top = -ry - 52;
      const dome = `M${-rx - 4} ${b} C${-rx - 7} ${-ry - 14} ${-rx * 0.45} ${-ry - 32} 0 ${top} C${rx * 0.45} ${-ry - 32} ${rx + 7} ${-ry - 14} ${rx + 4} ${b} C${rx * 0.5} ${b - 7} ${-rx * 0.5} ${b - 7} ${-rx - 4} ${b} Z`;
      const mail = `M${-rx - 8} ${b + 2} C${-rx - 13} 12 ${-rx - 9} ${ry + 8} ${-rx + 4} ${ry + 20} L${rx - 4} ${ry + 20} C${rx + 9} ${ry + 8} ${rx + 13} 12 ${rx + 8} ${b + 2} Z`;
      const rim = `M${-rx - 6} ${b + 3} C${-rx * 0.5} ${b - 6} ${rx * 0.5} ${b - 6} ${rx + 6} ${b + 3} L${rx + 6} ${b - 6} C${rx * 0.5} ${b - 15} ${-rx * 0.5} ${b - 15} ${-rx - 6} ${b - 6} Z`;
      return {
        headBack: Q(mail, '#C9D1DD') + over(mail, 'mail') + over(mail, 'vol'),
        noEars: true,
        front: Q(dome, 'url(#ea-steel)') + over(dome, 'side') +
          thin(`M${-rx * 0.35} ${b - 8} C${-rx * 0.4} ${-ry - 18} ${-rx * 0.2} ${-ry - 34} -3 ${top + 8}`, '#FFFFFF', 3, 0.6) +
          thin(`M0 ${top + 4} V${b - 10}`, '#7D889C', 1.6) +
          Q(rim, 'url(#ea-gold)') + `<path d="${rim}" fill="url(#ea-ornD)" opacity=".6"/>` +
          Q(`M-3.5 ${top + 3} L0 ${top - 14} L3.5 ${top + 3} Z`, 'url(#ea-steel)', 1.6) +
          uki(0, top - 10, 3, 0.85),
      };
    },
    // Ақ қалпақ: white felt with black velvet lining
    kalpak: (o, rx, ry) => {
      const b = -ry * 0.3;
      const crown = `M${-rx - 4} ${b} L${-rx + 1} ${-ry - 32} C${-rx * 0.45} ${-ry - 56} ${rx * 0.45} ${-ry - 56} ${rx - 1} ${-ry - 32} L${rx + 4} ${b} C${rx * 0.5} ${b - 6} ${-rx * 0.5} ${b - 6} ${-rx - 4} ${b} Z`;
      const brim = `M${-rx - 9} ${b + 4} C${-rx * 0.5} ${b - 4} ${-6} ${b - 4} -3 ${b - 4} L0 ${b + 5} L3 ${b - 4} C6 ${b - 4} ${rx * 0.5} ${b - 4} ${rx + 9} ${b + 4} L${rx + 7} ${b - 8} C${rx * 0.5} ${b - 16} ${-rx * 0.5} ${b - 16} ${-rx - 7} ${b - 8} Z`;
      return {
        front: Q(crown, '#F6F1E4') + over(crown, 'side') + over(crown, 'vol') +
          thin(`M0 ${-ry - 46} C-5 ${-ry - 36} 5 ${-ry - 28} 0 ${-ry - 18} M-8 ${-ry - 30} c4 3 4 -6 8 -3 c4 3 4 -6 8 -3`, '#2C2A36', 1.4, 0.8) +
          Q(brim, '#2C2A36') + over(brim, 'vol') + `<circle cx="0" cy="${-ry - 52}" r="3" fill="#2C2A36"/>`,
      };
    },
    // Тақия with owl feathers, centre-parted hair and two braids
    takiya: (o, rx, ry) => {
      const hair = o.hair || '#2A1A14', b = -ry * 0.38;
      const cap = `M${-rx + 1} ${b} C${-rx} ${-ry - 17} ${rx} ${-ry - 17} ${rx - 1} ${b} C${rx * 0.5} ${b - 7} ${-rx * 0.5} ${b - 7} ${-rx + 1} ${b} Z`;
      const front = `M${-rx - 2} 10 C${-rx - 3} -6 ${-rx + 1} ${b + 1} -1 ${b + 2} L1 ${b + 2} C${rx - 1} ${b + 1} ${rx + 3} -6 ${rx + 2} 10 C${rx - 3} 2 ${rx - 4} -6 ${rx * 0.5} ${b + 9} C${rx * 0.25} ${b + 6} 4 ${b + 5} 0 ${b + 4} C-4 ${b + 5} ${-rx * 0.25} ${b + 6} ${-rx * 0.5} ${b + 9} C${-rx + 4} -6 ${-rx + 3} 2 ${-rx - 2} 10 Z`;
      return {
        headBack: Q(`M${-rx - 3} 0 C${-rx - 6} 18 ${-rx} 30 ${-rx + 6} 34 L${rx - 6} 34 C${rx} 30 ${rx + 6} 18 ${rx + 3} 0 Z`, hair),
        braids: braids(hair, rx, o.braid || 92),
        front: Q(front, hair) + over(front, 'vol') + Q(cap, o.hatCol || '#B8234F') + `<path d="${cap}" fill="url(#ea-orn)" opacity=".7"/>` + over(cap, 'vol') +
          band(`M${-rx + 2} ${b - 3} C${-rx * 0.5} ${b - 10} ${rx * 0.5} ${b - 10} ${rx - 2} ${b - 3}`, GOLD, 4.2) +
          uki(2, -ry - 12, o.ukiN || 5, 0.75),
      };
    },
    // Кимешек with шылауыш: married women and grandmothers
    kimeshek: (o, rx, ry) => {
      const back = `M${-rx - 14} -2 C${-rx - 18} ${-ry - 26} ${rx + 18} ${-ry - 26} ${rx + 14} -2 C${rx + 22} ${ry + 18} ${rx + 16} ${ry + 44} 0 ${ry + 50} C${-rx - 16} ${ry + 44} ${-rx - 22} ${ry + 18} ${-rx - 14} -2 Z`;
      const frame = `M${-rx - 4} 2 C${-rx - 5} ${-ry - 8} ${rx + 5} ${-ry - 8} ${rx + 4} 2 C${rx + 4} ${ry * 0.7} ${rx * 0.6} ${ry + 7} 0 ${ry + 7} C${-rx * 0.6} ${ry + 7} ${-rx - 4} ${ry * 0.7} ${-rx - 4} 2 Z`;
      const bib = `M-17 ${ry + 12} C-8 ${ry + 18} 8 ${ry + 18} 17 ${ry + 12} L14 ${ry + 38} C6 ${ry + 44} -6 ${ry + 44} -14 ${ry + 38} Z`;
      const wrap = `M${-rx - 13} ${-ry * 0.45} C${-rx - 18} ${-ry - 26} ${rx + 18} ${-ry - 26} ${rx + 13} ${-ry * 0.45} C${rx * 0.5} ${-ry * 0.45 - 9} ${-rx * 0.5} ${-ry * 0.45 - 9} ${-rx - 13} ${-ry * 0.45} Z`;
      return {
        headBack: Q(back, '#FFFDF8') + over(back, 'vol') + Q(bib, '#FFFDF8', 1.6) + `<path d="${bib}" fill="url(#ea-ornR)"/>`,
        noEars: true,
        frame: `<path d="${frame}" fill="none" stroke="${PO}" stroke-width="10.4"/><path d="${frame}" fill="none" stroke="#FFFDF8" stroke-width="8"/>` + thin(frame.replace(/^M/, 'M'), '#C8336A', 1.4, 0.8),
        front: Q(wrap, '#FFFDF8') + over(wrap, 'vol') + thin(`M${-rx - 8} ${-ry - 4} C${-rx * 0.3} ${-ry - 14} ${rx * 0.3} ${-ry - 14} ${rx + 8} ${-ry - 4} M${-rx - 10} ${-ry * 0.75} C${-rx * 0.3} ${-ry - 6} ${rx * 0.3} ${-ry - 6} ${rx + 10} ${-ry * 0.75}`, '#D8D0C0', 1.6),
      };
    },
    // Сәлде (turban) for Қожанасыр and the vizier
    turban: (o, rx, ry) => {
      const d = `M${-rx - 12} ${-ry * 0.35} C${-rx - 22} ${-ry - 26} ${-rx * 0.4} ${-ry - 42} 0 ${-ry - 42} C${rx * 0.4} ${-ry - 42} ${rx + 22} ${-ry - 26} ${rx + 12} ${-ry * 0.35} C${rx * 0.5} ${-ry * 0.35 - 9} ${-rx * 0.5} ${-ry * 0.35 - 9} ${-rx - 12} ${-ry * 0.35} Z`;
      return {
        front: sideburns(o.hair || '#3A2A20', rx) + Q(d, '#FBF7EC') + over(d, 'side') + over(d, 'vol') +
          thin(`M${-rx - 8} ${-ry * 0.5} C${-rx * 0.2} ${-ry - 8} ${rx * 0.4} ${-ry - 22} ${rx + 10} ${-ry - 18} M${-rx - 4} ${-ry - 18} C${-rx * 0.2} ${-ry - 30} ${rx * 0.4} ${-ry - 34} ${rx + 4} ${-ry - 30} M${-rx - 10} ${-ry - 6} C${-rx * 0.3} ${-ry - 22} ${rx * 0.2} ${-ry - 26} ${rx + 14} ${-ry - 8}`, '#D9CFB8', 1.8) +
          `<ellipse cx="2" cy="${-ry - 14}" rx="6" ry="7" fill="#1E8C5E"${ps(1.4)}/><circle cx="2" cy="${-ry - 15}" r="2.4" fill="#FFFFFF" opacity=".7"/>`,
      };
    },
    // Тымақ: fur hat with ear flaps
    tymaq: (o, rx, ry) => {
      const fur = o.fur || '#9B6B43';
      const crown = `M${-rx + 3} ${-ry + 2} C${-rx + 1} ${-ry - 30} -6 ${-ry - 52} 5 ${-ry - 58} C${rx * 0.45} ${-ry - 42} ${rx} ${-ry - 24} ${rx - 3} ${-ry + 2} Z`;
      const flap = (k) => `M${k * (rx + 8)} ${-ry * 0.5} C${k * (rx + 17)} 4 ${k * (rx + 17)} 30 ${k * (rx + 10)} ${ry + 18} C${k * (rx + 1)} ${ry + 20} ${k * (rx - 3)} ${ry + 8} ${k * (rx - 2)} 10 C${k * (rx - 3)} 0 ${k * (rx - 1)} -8 ${k * (rx + 8)} ${-ry * 0.5} Z`;
      return {
        noEars: true,
        front: Q(crown, o.hatCol || '#4E3B7A') + over(crown, 'side') + over(crown, 'vol') +
          thin(`M5 ${-ry - 54} C2 ${-ry - 40} -4 ${-ry - 24} -2 ${-ry - 6}`, o.trim || '#F2C14E', 1.6) +
          `<circle cx="5" cy="${-ry - 58}" r="4.5" fill="url(#ea-gold)"${ps(1.5)}/>` +
          Q(flap(-1), fur) + over(flap(-1), 'fur') + over(flap(-1), 'vol') + Q(flap(1), fur) + over(flap(1), 'fur') + over(flap(1), 'vol') +
          furBand(rx + 1, ry, fur, -ry * 0.58, 2),
      };
    },
    // Хан бөрігі: tall velvet hat with a fur brim, jewel and plume
    crown: (o, rx, ry) => {
      const vel = o.hatCol || '#7A1F3D';
      const d = `M${-rx + 1} ${-ry + 2} L${-rx - 3} ${-ry - 42} C${-rx * 0.4} ${-ry - 56} ${rx * 0.4} ${-ry - 56} ${rx + 3} ${-ry - 42} L${rx - 1} ${-ry + 2} Z`;
      return {
        front: Q(d, vel) + `<path d="${d}" fill="url(#ea-orn)" opacity=".55"/>` + over(d, 'side') + over(d, 'vol') +
          thin(`M${-rx * 0.45} ${-ry - 2} L${-rx * 0.6} ${-ry - 50} M${rx * 0.45} ${-ry - 2} L${rx * 0.6} ${-ry - 50}`, GOLD, 2.4) +
          `<g transform="translate(0 ${-ry - 26})"><path d="M0 -12 L9 0 L0 12 L-9 0 Z" fill="url(#ea-gold)"${ps(1.5)}/><circle r="4.6" fill="#D21F4A"${ps(1.2)}/><circle cx="-1.5" cy="-1.6" r="1.4" fill="#fff"/></g>` +
          uki(2, -ry - 52, 3, 0.8) +
          furBand(rx, ry, '#F4EFE6', -ry * 0.6, 1) +
          thin(`M${-rx + 2} ${-ry - 4} v5 M-10 ${-ry - 7} v5 M4 ${-ry - 8} v5 M${rx - 4} ${-ry - 4} v5`, '#1A1414', 2.6),
      };
    },
    // Тазшаның қарыны: a shiny bladder cap over a bald head
    qaryn: (o, rx, ry) => {
      const d = `M${-rx - 1} 1 C${-rx - 3} ${-ry - 10} ${rx + 3} ${-ry - 10} ${rx + 1} 1 C${rx * 0.6} -10 ${-rx * 0.6} -10 ${-rx - 1} 1 Z`;
      return {
        front: Q(d, '#EEDDB6') + over(d, 'vol') + thin(`M${-rx * 0.45} ${-ry + 2} C${-rx * 0.3} ${-ry - 4} ${-rx * 0.05} ${-ry - 6} ${rx * 0.12} ${-ry - 5}`, '#FFFFFF', 3, 0.75) +
          thin(`M${-rx * 0.6} ${-ry * 0.6} q6 4 12 0 M4 ${-ry - 1} q6 4 12 0 M-8 -16 q5 3 10 0 M${rx * 0.3} -12 q4 3 8 0`, '#C9B48A', 1.4),
      };
    },
    // Жалмауыз кемпір: wild grey hair
    witch: (o, rx, ry) => {
      const back = `M${-rx - 6} -4 C${-rx - 30} 30 ${-rx - 20} 70 ${-rx - 24} 96 L${-rx - 6} 80 L${-rx - 10} 104 L${-rx + 4} 74 C${-rx} 40 ${-rx + 2} 10 ${-rx + 2} 2 Z M${rx + 6} -4 C${rx + 30} 30 ${rx + 20} 70 ${rx + 24} 96 L${rx + 6} 80 L${rx + 10} 104 L${rx - 4} 74 C${rx} 40 ${rx - 2} 10 ${rx - 2} 2 Z`;
      const top = `M${-rx - 4} 6 L${-rx - 22} -12 L${-rx - 8} -18 L${-rx - 18} -40 L${-rx + 5} -36 L${-rx + 8} -58 L-4 -42 L6 -64 L15 -42 L${rx + 8} -56 L${rx + 5} -32 L${rx + 24} -34 L${rx + 13} -12 L${rx + 26} 2 L${rx + 7} 6 C${rx} -14 ${rx * 0.5} -20 0 -22 C${-rx * 0.5} -20 ${-rx} -14 ${-rx - 4} 6 Z`;
      return {
        headBack: Q(back, '#B5B1C4') + over(back, 'vol'),
        front: Q(top, '#C4C0D2') + over(top, 'vol') + thin(`M${-rx} -20 l10 6 M${-rx * 0.2} -34 l4 10 M${rx * 0.5} -36 l-3 10`, '#8E8AA0', 1.6),
      };
    },
  };

  /* ----- beards, eyes, brows, mouths for people ----- */
  function pBeard(kind, rx, ry, col, fx) {
    if (kind === 'stubble') return `<path d="M${-rx + 2} 2 C${-rx + 2} ${ry * 0.8} ${-rx * 0.4} ${ry + 2} ${fx} ${ry + 2} C${rx * 0.4} ${ry + 2} ${rx - 2} ${ry * 0.8} ${rx - 2} 2 C${rx - 5} 18 ${rx * 0.4} 29 ${fx} 29 C${-rx * 0.4} 29 ${-rx + 5} 18 ${-rx + 2} 2 Z" fill="${col}" opacity=".32"/>`;
    if (kind === 'goatee') return Q(`M${fx - 8} 31 C${fx - 6} ${ry + 10} ${fx - 2} ${ry + 18} ${fx + 1} ${ry + 22} C${fx + 4} ${ry + 16} ${fx + 7} ${ry + 10} ${fx + 8} 31 C${fx + 3} 33 ${fx - 3} 33 ${fx - 8} 31 Z`, col, 1.8);
    const len = kind === 'white' ? 58 : kind === 'grey' ? 40 : 30;
    const c = kind === 'white' ? '#F7F6F2' : kind === 'grey' ? '#BDB9C6' : col;
    const d = `M${-rx + 2} 0 C${-rx + 1} ${ry * 0.9} ${-rx * 0.55} ${ry + len * 0.45} ${fx} ${ry + len} C${rx * 0.55} ${ry + len * 0.45} ${rx - 1} ${ry * 0.9} ${rx - 2} 0 C${rx - 5} 20 ${rx * 0.45} 33 ${fx} 32 C${-rx * 0.45} 33 ${-rx + 5} 20 ${-rx + 2} 0 Z`;
    return Q(d, c) + over(d, 'vol') + thin(`M${fx - 9} ${ry + 6} q-3 ${len * 0.35} 4 ${len * 0.62} M${fx + 8} ${ry + 4} q3 ${len * 0.35} -3 ${len * 0.64} M${fx} ${ry + 10} v${len * 0.6}`, shade(c, 0.82), 1.5, 0.9);
  }
  const pMustache = (col, fx) => Q(`M${fx} 18 C${fx - 8} 15 ${fx - 14} 17 ${fx - 17} 22 C${fx - 19} 26 ${fx - 19} 31 ${fx - 21} 34 C${fx - 14} 31 ${fx - 10} 23 ${fx} 21.5 C${fx + 10} 23 ${fx + 14} 31 ${fx + 21} 34 C${fx + 19} 31 ${fx + 19} 26 ${fx + 17} 22 C${fx + 14} 17 ${fx + 8} 15 ${fx} 18 Z`, col, 1.5) + thin(`M${fx - 4} 19 q-5 0 -9 4 M${fx + 4} 19 q5 0 9 4`, shade(col, 1.6), 1.1, 0.7);

  function pEyes(kind, x1, x2, y, r, skin, fem) {
    const one = (x, side) => {
      if (kind === 'happy') return thin(`M${x - r} ${y + 1.5} Q${x} ${y - r - 1.5} ${x + r} ${y + 1.5}`, PO, 2.8) + (fem ? thin(`M${x + side * r} ${y} l${side * 3} -3`, PO, 1.8) : '');
      const rxs = r * 0.86, rys = r;
      const evil = kind === 'evil';
      let e = `<ellipse cx="${x}" cy="${y}" rx="${rxs}" ry="${rys}" fill="${evil ? '#F2E59A' : '#FFFFFF'}"/>`;
      const ix = x + r * (kind === 'sly' ? 0.3 : 0.12), iy = y + r * 0.14, ir = r * (evil ? 0.4 : 0.72);
      e += evil ? `<ellipse cx="${ix}" cy="${iy}" rx="${ir * 0.5}" ry="${ir * 1.5}" fill="#1A0D08"/>` :
        `<circle cx="${ix}" cy="${iy}" r="${ir}" fill="url(#ea-iris)"/><circle cx="${ix}" cy="${iy}" r="${ir * 0.5}" fill="#160A05"/>` +
        `<circle cx="${ix - ir * 0.32}" cy="${iy - ir * 0.38}" r="${ir * 0.36}" fill="#FFFFFF"/><circle cx="${ix + ir * 0.38}" cy="${iy + ir * 0.36}" r="${ir * 0.16}" fill="#FFFFFF" opacity=".85"/>`;
      if (kind === 'old') {
        // kind, smiling eyes: the cheeks push the lower lid up
        e += `<path d="M${x - rxs - 2} ${y + rys * 0.55} Q${x} ${y - rys * 0.05} ${x + rxs + 2} ${y + rys * 0.55} L${x + rxs + 2} ${y + rys + 3} L${x - rxs - 2} ${y + rys + 3} Z" fill="${skin}"/>`;
        e += thin(`M${x - rxs - 1} ${y + rys * 0.5} Q${x} ${y} ${x + rxs + 1} ${y + rys * 0.5}`, shade(skin, 0.62), 1.6);
        e += Q(`M${x - rxs - 1.5} ${y + 1} C${x - rxs} ${y - rys - 2} ${x + rxs} ${y - rys - 2} ${x + rxs + 1.5} ${y} C${x + rxs} ${y - rys} ${x - rxs} ${y - rys} ${x - rxs - 1.5} ${y + 1} Z`, PO, 1.2);
      } else if (kind === 'sly' || evil) {
        const lidY = y - rys * (evil ? 0.2 : 0.12);
        e += `<path d="M${x - rxs - 1.5} ${lidY + (evil ? side * -2 : 0)} Q${x} ${lidY - 3} ${x + rxs + 1.5} ${lidY + (evil ? side * 2 : 0)} L${x + rxs + 1.5} ${y - rys - 3} L${x - rxs - 1.5} ${y - rys - 3} Z" fill="${skin}"/>`;
        e += thin(`M${x - rxs - 1.5} ${lidY + (evil ? side * -2 : 0)} Q${x} ${lidY - 3} ${x + rxs + 1.5} ${lidY + (evil ? side * 2 : 0)}`, PO, 2.6);
      } else {
        if (kind !== 'old') e += Q(`M${x - rxs - 1.5} ${y} C${x - rxs} ${y - rys - 2.5} ${x + rxs} ${y - rys - 2.5} ${x + rxs + 1.5} ${y - 1.5} C${x + rxs} ${y - rys - 0.5} ${x - rxs} ${y - rys - 0.5} ${x - rxs - 1.5} ${y} Z`, PO, 1.4);
      }
      if (fem && kind !== 'evil') e += thin(`M${x + side * (rxs - 0.5)} ${y - rys * 0.55} l${side * 3.6} -3.4 M${x + side * (rxs - 2.5)} ${y - rys * 0.85} l${side * 2.6} -3.6`, PO, 1.7);
      if (kind === 'old') e += thin(`M${x + side * (rxs + 2.5)} ${y + 2} l${side * 4} -1.5 M${x + side * (rxs + 2.5)} ${y + 5} l${side * 4} 1`, shade(skin, 0.7), 1.1, 0.8);
      else e += thin(`M${x - rxs * 0.7} ${y + rys * 1.02} Q${x} ${y + rys * 1.25} ${x + rxs * 0.7} ${y + rys * 1.02}`, shade(skin, 0.72), 1.1, 0.8);
      return e;
    };
    return G('eyes', one(x1, -1) + one(x2, 1));
  }

  function pBrows(kind, x1, x2, y, col, old) {
    if (kind === 'evil') return Q(`M${x1 - 9} ${y - 5} L${x1 + 7} ${y + 2} L${x1 + 6} ${y + 5} L${x1 - 9} ${y - 1} Z M${x2 + 9} ${y - 5} L${x2 - 7} ${y + 2} L${x2 - 6} ${y + 5} L${x2 + 9} ${y - 1} Z`, col, 1.2);
    const t = old ? 4.2 : 3.2;
    const b = (x) => `M${x - 8.5} ${y + 1.5} C${x - 5} ${y - 4.5} ${x + 4} ${y - 5.5} ${x + 8.5} ${y - 1} C${x + 4} ${y - 5.5 + t} ${x - 4} ${y - 4.5 + t} ${x - 8.5} ${y + 1.5} Z`;
    // each brow is its own group so emotions can raise, lower or slant it
    return G('brow brow-l', Q(b(x1), col, old ? 1.4 : 0)) + G('brow brow-r', Q(b(x2), col, old ? 1.4 : 0));
  }

  function pMouth(kind, x, y, w, skin) {
    const lip = shade(skin, 0.62);
    let closed;
    if (kind === 'frown') closed = thin(`M${x - w} ${y + 4} Q${x} ${y - 2} ${x + w} ${y + 4}`, '#5A2418', 2.4);
    else if (kind === 'grin') closed = Q(`M${x - w - 2} ${y - 2} Q${x} ${y - 4} ${x + w + 2} ${y - 2} Q${x + w} ${y + w + 3} ${x} ${y + w + 4} Q${x - w} ${y + w + 3} ${x - w - 2} ${y - 2} Z`, '#6E1F24', 2) + Q(`M${x - w} ${y - 1.5} Q${x} ${y - 3} ${x + w} ${y - 1.5} L${x + w - 1} ${y + 2.5} Q${x} ${y + 1.5} ${x - w + 1} ${y + 2.5} Z`, '#FFFFFF', 0) + `<ellipse cx="${x}" cy="${y + w * 0.75}" rx="${w * 0.5}" ry="${w * 0.28}" fill="#E8697A"/>`;
    else if (kind === 'fang') closed = thin(`M${x - w} ${y} Q${x} ${y + w * 0.6} ${x + w} ${y - 1}`, '#3A1A12', 2.4) + Q(`M${x + 2} ${y + 2.5} l2.5 7 l2.5 -6.4 Z`, '#FFFFFF', 1.2);
    else if (kind === 'flat') closed = thin(`M${x - w * 0.75} ${y + 1} Q${x} ${y + 2.5} ${x + w * 0.75} ${y}`, '#5A2418', 2.2);
    else closed = thin(`M${x - w} ${y - 1} Q${x} ${y + w * 0.7} ${x + w} ${y - 2}`, '#5A2418', 2.4) + thin(`M${x - w * 0.35} ${y + w * 0.72} Q${x} ${y + w * 0.9} ${x + w * 0.35} ${y + w * 0.7}`, lip, 1.6, 0.8);
    const o = `M${x - w * 0.78} ${y - 1} Q${x} ${y - 2.5} ${x + w * 0.78} ${y - 1} Q${x + w * 0.62} ${y + w * 1.15} ${x} ${y + w * 1.2} Q${x - w * 0.62} ${y + w * 1.15} ${x - w * 0.78} ${y - 1} Z`;
    const open = Q(o, '#6E1F24', 1.8) + `<path d="M${x - w * 0.6} ${y - 0.5} Q${x} ${y - 1.6} ${x + w * 0.6} ${y - 0.5} L${x + w * 0.5} ${y + 2} Q${x} ${y + 1} ${x - w * 0.5} ${y + 2} Z" fill="#FFFFFF"/>` + `<ellipse cx="${x}" cy="${y + w * 0.88}" rx="${w * 0.42}" ry="${w * 0.24}" fill="#E8697A"/>`;
    return G('mouth', G('m-closed', closed) + G('m-open', open));
  }

  /* ----- things a hand can hold (drawn at the front hand) ----- */
  const wood = (d, w, col) => L(d, PO, w + 2.6) + L(d, col || '#9A6A3A', w) + thin(d, '#FFFFFF', w * 0.28, 0.25);
  const HOLD = {
    // Садақ: a recurve bow with a wrapped grip
    bow: (x, y) => {
      const b = `M${x + 4} ${y - 84} C${x + 16} ${y - 88} ${x + 15} ${y - 72} ${x + 19} ${y - 62} Q${x + 44} ${y} ${x + 19} ${y + 62} C${x + 15} ${y + 72} ${x + 16} ${y + 88} ${x + 4} ${y + 84}`;
      return thin(`M${x + 5} ${y - 83} L${x + 5} ${y + 83}`, '#EFE6D2', 1.4) + wood(b, 5.5, '#8A4F26') + band(`M${x + 30} ${y - 8} L${x + 31} ${y + 8}`, '#C8336A', 6) +
        thin(`M${x + 12} ${y - 78} l4 4 M${x + 12} ${y + 78} l4 -4`, GOLD, 2.4);
    },
    staff: (x, y) => wood(`M${x} ${y + 78} L${x} ${y - 98} C${x} ${y - 116} ${x + 20} ${y - 118} ${x + 20} ${y - 102}`, 6),
    // Найза: spear with a red horsehair tassel
    spear: (x, y) => wood(`M${x} ${y + 78} L${x} ${y - 120}`, 5.5) + Q(`M${x - 8} ${y - 118} C${x - 8} ${y - 134} ${x - 2} ${y - 146} ${x} ${y - 154} C${x + 2} ${y - 146} ${x + 8} ${y - 134} ${x + 8} ${y - 118} Z`, 'url(#ea-steel)', 2) +
      Q(`M${x - 3} ${y - 116} C${x - 14} ${y - 104} ${x - 10} ${y - 92} ${x - 12} ${y - 84} C${x - 4} ${y - 92} ${x + 4} ${y - 92} ${x + 12} ${y - 84} C${x + 10} ${y - 92} ${x + 14} ${y - 104} ${x + 3} ${y - 116} Z`, '#C8233F', 1.6) + band(`M${x - 5} ${y - 117} h10`, GOLD, 4),
    book: (x, y) => Q(`M${x - 8} ${y - 26} h34 v40 h-34 Z`, '#2F6FB5') + over(`M${x - 8} ${y - 26} h34 v40 h-34 Z`, 'vol') + thin(`M${x} ${y - 14} q9 -8 18 0 M${x} ${y} q9 -8 18 0`, '#F2C14E', 2),
    saqa: (x, y) => `<g transform="translate(${x + 6} ${y - 6}) scale(.7)">${saqaPath()}</g>`,
    mallet: (x, y) => wood(`M${x} ${y + 12} L${x} ${y - 66}`, 6) + Q(`M${x - 20} ${y - 92} h40 v28 h-40 Z`, '#B9824E') + over(`M${x - 20} ${y - 92} h40 v28 h-40 Z`, 'vol'),
    // Қылыш: curved sabre with a gold guard
    sword: (x, y) => wood(`M${x} ${y + 12} L${x} ${y - 14}`, 6, '#5A3420') + Q(`M${x - 15} ${y - 18} h30 v7 h-30 Z`, 'url(#ea-gold)', 1.8) +
      Q(`M${x - 4.5} ${y - 20} C${x - 6} ${y - 70} ${x - 2} ${y - 108} ${x + 12} ${y - 140} C${x + 6} ${y - 108} ${x + 4} ${y - 70} ${x + 5} ${y - 20} Z`, 'url(#ea-steel)', 2) + thin(`M${x} ${y - 24} C${x - 1} ${y - 70} ${x + 2} ${y - 104} ${x + 10} ${y - 132}`, '#FFFFFF', 1.6, 0.7),
    // Домбыра for the storyteller
    dombra: (x, y) => {
      const by = y + 44, body = `M${x + 6} ${by - 34} C${x - 16} ${by - 30} ${x - 20} ${by + 10} ${x + 6} ${by + 26} C${x + 32} ${by + 10} ${x + 28} ${by - 30} ${x + 6} ${by - 34} Z`;
      return wood(`M${x + 4} ${by - 30} L${x - 2} ${y - 112}`, 7, '#7A4A26') + Q(`M${x - 7} ${y - 120} l9 -3 l2 12 l-9 3 Z`, '#5A3420', 1.4) +
        thin(`M${x - 1} ${y - 70} l7 0 M${x - 2} ${y - 88} l7 0 M${x} ${y - 52} l7 0`, '#E6D2A8', 1.2) +
        Q(body, '#B06A32') + over(body, 'vol') + `<path d="${body}" fill="url(#ea-ornD)" opacity=".22"/>` + `<circle cx="${x + 6}" cy="${by - 4}" r="5" fill="#4A2A16"/>` +
        Q(`M${x - 4} ${by + 12} h20 v4 h-20 Z`, '#4A2A16', 1.2) + thin(`M${x + 4} ${by + 12} L${x - 2} ${y - 112} M${x + 8} ${by + 12} L${x + 2} ${y - 112}`, '#F3E9D2', 0.9);
    },
  };

  // A hand with a thumb; k = -1 back hand, 1 front hand.
  function hand(k, x, y, r, skin) {
    const s = r / 10;
    const palm = `M${x - 6.5 * s} ${y - 6 * s} C${x - 9.5 * s} ${y + 2 * s} ${x - 7.5 * s} ${y + 11 * s} ${x} ${y + 11 * s} C${x + 7.5 * s} ${y + 11 * s} ${x + 9.5 * s} ${y + 2 * s} ${x + 6.5 * s} ${y - 6 * s} Z`;
    const thumb = `M${x - k * 5 * s} ${y - 3 * s} C${x - k * 12 * s} ${y - 2 * s} ${x - k * 12 * s} ${y + 5 * s} ${x - k * 6 * s} ${y + 5 * s} Z`;
    return Q(thumb, skin, 1.8) + Q(palm, skin, 2) + over(palm, 'vol') + thin(`M${x - 3 * s} ${y + 4 * s} v5 M${x} ${y + 4.5 * s} v5.5 M${x + 3 * s} ${y + 4 * s} v5`, shade(skin, 0.7), 1.1, 0.8);
  }

  // Sleeve bent at the elbow, tapering to a trimmed cuff, then the hand; k = -1 back arm, 1 front arm.
  // The held item is drawn in the same group so it swings with the arm.
  function arm(k, B, o, sleeve, skin, hold, up) {
    const beltY = B.sy + (B.hem - B.sy) * 0.46;
    const x0 = k * (B.sh - 11), y0 = B.sy + 3;
    const xe = up ? k * (B.sh + 16) : k * (B.sh + 11), ye = up ? B.sy - 38 : B.sy + (beltY - B.sy) * 0.6;
    const x1 = up ? k * (B.sh + 8) : k * (B.sh + 15), y1 = up ? B.sy - 88 : beltY + 16;
    const unit = (ax, ay) => { const l = Math.hypot(ax, ay) || 1; return [ax / l, ay / l]; };
    const [u0x, u0y] = unit(xe - x0, ye - y0), [u1x, u1y] = unit(x1 - xe, y1 - ye), [umx, umy] = unit(u0x + u1x, u0y + u1y);
    const w0 = B.aw * 0.98, we = B.aw * 0.8, w1 = B.aw * (o.fem ? 0.56 : 0.7);
    const side = (sg) => [[x0 - u0y * w0 * sg, y0 + u0x * w0 * sg], [xe - umy * we * sg, ye + umx * we * sg], [x1 - u1y * w1 * sg, y1 + u1x * w1 * sg]];
    const L1 = side(1), R1 = side(-1);
    const pt = (p) => `${n1(p[0])} ${n1(p[1])}`;
    const d = `M${pt(L1[0])} Q${pt(L1[1])} ${pt(L1[2])} L${pt(R1[2])} Q${pt(R1[1])} ${pt(R1[0])} Z`;
    const col = k < 0 ? shade(sleeve, 0.84) : shade(sleeve, 0.95);
    let s = Q(d, col) + over(d, 'vol') + over(d, 'side');
    if (o.armor) s += over(d, 'mail');
    s += thin(`M${n1(xe - umy * we * 0.2)} ${n1(ye + umx * we * 0.2)} q${k * 4} 3 ${k * 2} 9`, shade(sleeve, 0.7), 1.4, 0.7);
    const cx = x1 - u1x * 6, cy = y1 - u1y * 6;
    const cuff = `M${n1(cx - u1y * (w1 + 1.5))} ${n1(cy + u1x * (w1 + 1.5))} L${n1(cx + u1y * (w1 + 1.5))} ${n1(cy - u1x * (w1 + 1.5))}`;
    s += o.fem ? band(cuff, '#FFFFFF', 6) + thin(cuff, '#E9DCC8', 1, 0.9) : band(cuff, o.armor ? '#8E6A3A' : (o.trim || GOLD), 7, o.armor ? '' : 'ornD');
    if (o.armor) {
      const pd = `M${k * (B.sh - 24)} ${B.sy - 6} C${k * (B.sh - 10)} ${B.sy - 16} ${k * (B.sh + 12)} ${B.sy - 8} ${k * (B.sh + 10)} ${B.sy + 18} C${k * B.sh} ${B.sy + 22} ${k * (B.sh - 16)} ${B.sy + 14} ${k * (B.sh - 24)} ${B.sy - 6} Z`;
      s += Q(pd, 'url(#ea-steel)') + thin(`M${k * (B.sh - 18)} ${B.sy - 2} C${k * (B.sh - 6)} ${B.sy - 8} ${k * (B.sh + 6)} ${B.sy - 2} ${k * (B.sh + 6)} ${B.sy + 12}`, GOLD, 2.2);
    }
    const hx = x1 + u1x * B.hand * 0.35, hy = y1 + u1y * B.hand * 0.35;
    const held = k > 0 && hold ? HOLD[hold](hx, hy, B) : '';
    s += hand(k, hx, hy, B.hand, skin);
    return G(`limb arm-${k < 0 ? 'l' : 'r'}`, held + s, `style="transform-box:view-box;transform-origin:${n1(x0)}px ${n1(y0)}px"`);
  }

  // Kazakh boots (етік) with a slightly upturned toe.
  function boot(x, top, col) {
    const d = `M${x - 11} ${top} L${x + 11} ${top} L${x + 11} -17 C${x + 19} -16 ${x + 27} -13 ${x + 30} -7 C${x + 31} -2 ${x + 28} 0 ${x + 22} 0 L${x - 11} 0 C${x - 14} -3 ${x - 13} -9 ${x - 12} -14 Z`;
    return Q(d, col) + over(d, 'vol') + Q(`M${x - 11} -5 h9 v5 h-9 Z`, shade(col, 0.6), 1.2) +
      band(`M${x - 10} ${top + 4} h20`, shade(col, 1.5), 3.4) + thin(`M${x - 5} ${top + 14} V-20`, '#FFFFFF', 2.4, 0.28);
  }

  function human(o) {
    o = Object.assign({}, o);
    const B = BUILDS[o.build || 'man'];
    const skin = o.skin || '#F2C29A', coat = o.coat || '#2F6FB5', trim = o.trim || GOLD;
    const pants = o.pants || '#3E3346', bootCol = o.boot || '#7A4428', belt = o.belt || '#C8541F', shirt = o.shirt || '#F7EFE2';
    const dress = !!o.dress || o.build === 'girl' || o.build === 'woman';
    o.fem = dress;
    const kid = o.build === 'kid';
    const hem = dress ? (kid ? -20 : B.hem) : B.hem;
    const sy = B.sy, sh = B.sh, beltY = sy + (B.hem - sy) * 0.46;
    const bw = dress ? (kid ? 38 : 54) : B.w + 13;
    const side = Math.max(sh, B.w) + (o.build === 'fat' ? 15 : 7);
    const hat = (HATS[o.hat || 'hair'] || HATS.hair)(o, B.rx, B.ry);
    let s = o.seated ? '' : shadow(o.build === 'fat' || o.build === 'hero' ? 54 : 42);

    // legs and boots
    if (!o.seated) {
      const bootTop = kid ? -48 : dress ? -40 : -66;
      const leg = (x, cls) => {
        const p = `M${x - 10} ${hem + 4} L${x - 10} ${bootTop + 4} L${x + 10} ${bootTop + 4} L${x + 10} ${hem + 4} Z`;
        return G('limb ' + cls, (hem < bootTop ? Q(p, pants) + over(p, 'vol') : '') + boot(x, bootTop, bootCol), `style="transform-box:view-box;transform-origin:${x}px ${bootTop}px"`);
      };
      s += leg(-B.lx, 'leg-l') + leg(B.lx, 'leg-r');
    }
    // quiver on the back for archers
    if (o.quiver) {
      s += `<g transform="translate(${-sh + 6} ${sy + 30}) rotate(-24)">` + Q('M-9 -60 h18 v92 h-18 Z', '#7A4428') + over('M-9 -60 h18 v92 h-18 Z', 'vol') + band('M-9 -40 h18 M-9 10 h18', GOLD, 3) +
        [-5, 0, 5].map((x) => thin(`M${x} -60 v-16`, '#6B4A2A', 2.2) + Q(`M${x} -92 l-4 10 l4 6 l4 -6 Z`, x === 0 ? '#C8233F' : '#FBFAF6', 1.2)).join('') + '</g>';
    }
    s += hat.back || '';
    const sleeve = o.armor ? '#C9D1DD' : dress ? (o.dressCol || '#FFFFFF') : coat;
    s += arm(-1, B, o, sleeve, skin, '', o.armsUp);

    // robe or dress
    const outline = `M${-sh} ${sy + 16} C${-sh} ${sy - 3} ${-sh + 14} ${sy - 10} ${-sh + 24} ${sy - 10} L${sh - 24} ${sy - 10} C${sh - 14} ${sy - 10} ${sh} ${sy - 3} ${sh} ${sy + 16} Q${side} ${beltY} ${bw} ${hem} Q0 ${hem + 8} ${-bw} ${hem} Q${-side} ${beltY} ${-sh} ${sy + 16} Z`;
    const body = dress ? (o.dressCol || '#FFFFFF') : coat;
    s += Q(outline, body, 0) + over(outline, 'side') + over(outline, 'vol') + over(outline, 'rim', 0.8);
    if (o.brocade) s += `<path d="${outline}" fill="url(#ea-orn)" opacity=".38"/>`;
    if (dress) {
      // two-tier frilled skirt (етек)
      const t1 = hem - (kid ? 16 : 30);
      const frill = `M${-bw + 2} ${t1} Q0 ${t1 + 6} ${bw - 2} ${t1} L${bw + 5} ${hem + 1} ` + Array.from({ length: 8 }, (_, i) => { const xa = bw + 5 - ((i + 1) * (2 * bw + 10)) / 8; return `Q${n1(xa + (2 * bw + 10) / 16)} ${hem + 9} ${n1(xa)} ${hem + 1}`; }).join(' ') + ' Z';
      s += Q(frill, shade(body, 1.06), 1.8) + over(frill, 'vol') + thin(Array.from({ length: 7 }, (_, i) => { const x = -bw + ((i + 1) * 2 * bw) / 8; return `M${n1(x)} ${t1 + 5} L${n1(x * 1.08)} ${hem + 3}`; }).join(' '), shade(body, 0.82), 1.3, 0.8);
      s += band(`M${-bw + 3} ${t1} Q0 ${t1 + 6} ${bw - 3} ${t1}`, o.lace || trim, 3);
      // камзол over the dress
      const vb = beltY + (kid ? 14 : 26);
      const vest = `M${-sh + 1} ${sy - 9} Q${-sh - 3} ${beltY - 12} ${-B.w - 6} ${vb} Q0 ${vb + 9} ${B.w + 6} ${vb} Q${sh + 3} ${beltY - 12} ${sh - 1} ${sy - 9} Q12 ${sy - 9} 9 ${sy + 4} L0 ${sy + 36} L-9 ${sy + 4} Q-12 ${sy - 9} ${-sh + 1} ${sy - 9} Z`;
      s += Q(vest, coat, 0) + `<path d="${vest}" fill="url(#ea-orn)" opacity=".35"/>` + over(vest, 'side') + over(vest, 'vol');
      s += band(`M-9 ${sy + 4} L0 ${sy + 36} L9 ${sy + 4}`, trim, 4.4, 'ornD') + band(`M${-B.w - 4} ${vb - 1} Q0 ${vb + 8} ${B.w + 4} ${vb - 1}`, trim, 4.4, 'ornD');
      for (const yy of [sy + 14, sy + 26, beltY - 2]) s += `<circle cx="-7" cy="${yy}" r="2.8" fill="url(#ea-gold)"${ps(1)}/><circle cx="7" cy="${yy}" r="2.8" fill="url(#ea-gold)"${ps(1)}/>`;
      s += Q(vest, 'none', 2.4);
    } else {
      s += thin(`M${-bw * 0.42} ${beltY + 18} Q${-bw * 0.5} ${(beltY + hem) / 2} ${-bw * 0.56} ${hem - 4} M${bw * 0.3} ${beltY + 20} Q${bw * 0.34} ${(beltY + hem) / 2} ${bw * 0.4} ${hem - 4}`, shade(body, 0.74), 1.6, 0.7);
      s += Q(`M-12 ${sy - 10} L1 ${sy + 9} L12 ${sy - 10} Z`, shirt, 0);
      if (o.armor) {
        const mh = Math.min(hem - 12, beltY + 50);
        const mail = `M${-sh - 2} ${sy + 16} C${-sh - 2} ${sy - 4} ${-sh + 13} ${sy - 11} ${-sh + 24} ${sy - 11} L${sh - 24} ${sy - 11} C${sh - 13} ${sy - 11} ${sh + 2} ${sy - 4} ${sh + 2} ${sy + 16} Q${side + 2} ${beltY} ${side + 3} ${mh} ` +
          Array.from({ length: 6 }, (_, i) => { const xa = side + 3 - ((i + 1) * (2 * side + 6)) / 6; return `Q${n1(xa + (2 * side + 6) / 12)} ${mh + 8} ${n1(xa)} ${mh}`; }).join(' ') + ` Q${-side - 2} ${beltY} ${-sh - 2} ${sy + 16} Z`;
        s += Q(mail, '#C9D1DD') + over(mail, 'mail') + over(mail, 'side') + over(mail, 'vol');
        s += `<circle cx="0" cy="${sy + 36}" r="17" fill="url(#ea-gold)"${ps(2)}/><circle cx="0" cy="${sy + 36}" r="11.5" fill="url(#ea-steel)"${ps(1.4)}/>` + thin(`M-5 ${sy + 31} q4 -4 9 -1`, '#FFFFFF', 2, 0.8);
      } else {
        s += band(`M-8 ${sy - 9} L9 ${beltY - 4} L7 ${hem + 5}`, trim, 7, 'ornD') + band(`M13 ${sy - 9} L3 ${sy + 5}`, trim, 5, 'ornD');
        s += band(`M${-bw + 5} ${hem - 4} Q0 ${hem + 4} ${bw - 5} ${hem - 4}`, trim, 7, 'ornD');
        if (o.patches) s += Q(`M${-sh + 10} ${sy + 24} h14 v13 h-14 Z`, '#5B8DC9', 1.6) + thin(`M${-sh + 12} ${sy + 26} h10 M${-sh + 12} ${sy + 35} h10`, '#FFFFFF', 1, 0.6) + Q(`M${sh - 26} ${beltY + 16} h14 v12 h-14 Z`, '#C8336A', 1.6);
        if (o.furCollar) s += Q(`M${-sh + 4} ${sy - 4} C${-sh + 10} ${sy - 16} -14 ${sy - 14} -6 ${sy + 12} C-16 ${sy + 8} ${-sh} ${sy + 12} ${-sh + 4} ${sy - 4} Z M${sh - 4} ${sy - 4} C${sh - 10} ${sy - 16} 14 ${sy - 14} 6 ${sy + 12} C16 ${sy + 8} ${sh} ${sy + 12} ${sh - 4} ${sy - 4} Z`, o.furCollar, 1.8) + over(`M${-sh + 4} ${sy - 4} C${-sh + 10} ${sy - 16} -14 ${sy - 14} -6 ${sy + 12} C-16 ${sy + 8} ${-sh} ${sy + 12} ${-sh + 4} ${sy - 4} Z`, 'fur');
      }
      // belt: leather with gold plates for warriors, a sash (белбеу) for the rest
      const bwid = side - 2;
      const bd = `M${-bwid} ${beltY - 8} Q0 ${beltY - 3} ${bwid} ${beltY - 8} L${bwid + 1} ${beltY + 8} Q0 ${beltY + 13} ${-bwid - 1} ${beltY + 8} Z`;
      if (o.armor || o.leather) {
        s += Q(bd, '#4A2A18') + over(bd, 'vol');
        for (let i = -2; i <= 2; i++) s += `<rect x="${n1(i * bwid * 0.42 - 4)}" y="${n1(beltY - 5 + Math.abs(i) * 0.6)}" width="8" height="10" rx="1.5" fill="url(#ea-gold)"${ps(1)}/>`;
        s += Q(`M${bwid * 0.42 - 3} ${beltY + 8} l-2 22 l6 0 l1 -22 Z`, '#4A2A18', 1.4);
      } else {
        s += Q(bd, belt) + over(bd, 'vol') + Q(`M${bwid * 0.3} ${beltY + 4} C${bwid * 0.25} ${beltY + 22} ${bwid * 0.32} ${beltY + 34} ${bwid * 0.2} ${beltY + 42} L${bwid * 0.42} ${beltY + 40} C${bwid * 0.48} ${beltY + 30} ${bwid * 0.5} ${beltY + 18} ${bwid * 0.5} ${beltY + 4} Z`, shade(belt, 0.86), 1.8) +
          E(bwid * 0.38, beltY + 1, 7, 6, shade(belt, 0.92), 1.8);
      }
      s += Q(outline, 'none', 2.4);
    }
    if (dress) s += Q(outline, 'none', 2.4);

    if (o.seated) {
      const th = `M4 ${hem + 2} L36 ${hem} L38 ${hem + 50} L20 ${hem + 52} Z`;
      s += Q(th, pants) + over(th, 'vol') + `<g transform="translate(26 ${hem + 92}) scale(.9)">${boot(0, -46, bootCol)}</g>`;
    }

    s += arm(1, B, o, sleeve, skin, o.hold, o.armsUp);

    // head
    const rx = B.rx, ry = B.ry, fx = 3;
    const face = o.face || skin;
    let h = hat.headBack || '';
    const neckBottom = B.sy - B.hy + 4;
    h += Q(`M-8.5 ${ry - 14} L8.5 ${ry - 14} L9.5 ${neckBottom} L-9.5 ${neckBottom} Z`, shade(skin, 0.86), 1.8) + `<path d="M-8.5 ${ry - 2} Q0 ${ry + 6} 8.5 ${ry - 2} L8.5 ${ry + 4} Q0 ${ry + 10} -8.5 ${ry + 4} Z" fill="#5A2A14" opacity=".18"/>`;
    if (!hat.noEars) h += ear(-rx + 1.5, -1, face) + ear(rx - 1.5, 1, face);
    const faceD = o.build === 'hero'
      ? `M${-rx} -3 C${-rx} ${-ry * 1.12} ${rx} ${-ry * 1.12} ${rx} -3 C${rx + 1} ${ry * 0.5} ${rx * 0.84} ${ry * 0.86} ${rx * 0.4} ${ry * 0.98} L${-rx * 0.4} ${ry * 0.98} C${-rx * 0.84} ${ry * 0.86} ${-rx - 1} ${ry * 0.5} ${-rx} -3 Z`
      : o.build === 'old'
      ? `M${-rx * 0.94} -3 C${-rx * 0.94} ${-ry * 1.14} ${rx * 0.94} ${-ry * 1.14} ${rx * 0.94} -3 C${rx * 0.92} ${ry * 0.6} ${rx * 0.5} ${ry * 1.08} 0 ${ry * 1.1} C${-rx * 0.5} ${ry * 1.08} ${-rx * 0.92} ${ry * 0.6} ${-rx * 0.94} -3 Z`
      : o.build === 'fat'
      ? `M${-rx} -3 C${-rx} ${-ry * 1.1} ${rx} ${-ry * 1.1} ${rx} -3 C${rx + 5} ${ry * 0.55} ${rx * 0.72} ${ry} 0 ${ry} C${-rx * 0.72} ${ry} ${-rx - 5} ${ry * 0.55} ${-rx} -3 Z`
      : kid
      ? `M${-rx} 0 C${-rx} ${-ry * 1.1} ${rx} ${-ry * 1.1} ${rx} 0 C${rx} ${ry * 0.78} ${rx * 0.5} ${ry} 0 ${ry} C${-rx * 0.5} ${ry} ${-rx} ${ry * 0.78} ${-rx} 0 Z`
      : `M${-rx} -3 C${-rx} ${-ry * 1.12} ${rx} ${-ry * 1.12} ${rx} -3 C${rx} ${ry * 0.52} ${rx * 0.62} ${ry * 0.94} 0 ${ry} C${-rx * 0.62} ${ry * 0.94} ${-rx} ${ry * 0.52} ${-rx} -3 Z`;
    h += Q(faceD, face) + over(faceD, 'face');
    if (o.build === 'old' || o.eyes === 'old') h += thin(`M${fx - 12} -15 q12 -4 24 0 M${fx - 9} -20 q9 -3 18 0`, shade(face, 0.78), 1.2, 0.7);
    h += `<ellipse cx="${fx - 18}" cy="15" rx="8.5" ry="5.5" fill="url(#ea-blush)"/><ellipse cx="${fx + 18}" cy="15" rx="8.5" ry="5.5" fill="url(#ea-blush)"/>`;
    const browCol = o.brows || (o.hair && o.hat !== 'takiya' ? o.hair : '#2A1A12');
    const ex = kid ? 13.5 : 12.5;
    h += pBrows(o.eyes === 'evil' ? 'evil' : 'n', fx - ex, fx + ex, kid ? -13 : -12.5, browCol, browCol === '#FFFFFF' || o.build === 'old');
    h += pEyes(o.eyes || 'round', fx - ex, fx + ex, 3, kid ? 9.4 : dress ? 8.6 : 7.8, face, dress);
    h += o.nose === 'hook'
      ? Q(`M${fx} -2 C${fx + 18} 6 ${fx + 20} 18 ${fx + 6} 18 C${fx + 2} 16 ${fx} 12 ${fx + 1} 8 Z`, shade(face, 0.94), 1.8)
      : thin(`M${fx + 1} 9 Q${fx + 5.5} 14.5 ${fx + 1.5} 16.5 Q${fx - 1} 17 ${fx - 3} 15.8`, shade(face, 0.6), kid ? 1.9 : 2.1);
    if (o.beard) h += pBeard(o.beard, rx, ry, o.beardCol || '#3A2A20', fx);
    h += pMouth(o.mouth || 'smile', fx, kid ? 23.5 : 23.5, kid ? 6 : 6.6, face);
    if (o.mustache) h += pMustache(o.mustache, fx);
    h += hat.frame || '';
    h += hat.front || '';
    s += G('head', T(0, B.hy, 1, h + (hat.braids || '')));
    return G('body', s, `style="--lk:${o.seated ? 1 : n1(-(kid ? -48 : dress ? -40 : -66) / 66)}"`);
  }

  /* ---------- animals: same storybook style as the people (soft volume, fine outline) ---------- */
  // One eye in profile: almond white, coloured iris, pupil, two highlights and a lid line.
  function pEye(x, y, r, iris, kind) {
    const w = r * 1.15, h = r;
    let s = `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${kind === 'evil' ? '#F2E59A' : '#FFFFFF'}"/>`;
    s += kind === 'evil' ? `<ellipse cx="${x + r * 0.15}" cy="${y}" rx="${r * 0.22}" ry="${r * 0.8}" fill="#170B05"/>` :
      `<circle cx="${x + r * 0.22}" cy="${y + r * 0.08}" r="${r * 0.78}" fill="${iris || 'url(#ea-iris)'}"/><circle cx="${x + r * 0.28}" cy="${y + r * 0.1}" r="${r * 0.4}" fill="#160A05"/>` +
      `<circle cx="${x}" cy="${y - r * 0.28}" r="${r * 0.3}" fill="#FFFFFF"/><circle cx="${x + r * 0.55}" cy="${y + r * 0.4}" r="${r * 0.13}" fill="#FFFFFF" opacity=".85"/>`;
    if (kind === 'sly' || kind === 'evil') s += thin(`M${x - w - 1} ${y - h * 0.1} Q${x} ${y - h * 0.62} ${x + w + 1} ${y - h * 0.3}`, PO, 2.4);
    else s += Q(`M${x - w - 1} ${y + 0.5} C${x - w} ${y - h - 2} ${x + w} ${y - h - 2} ${x + w + 1.5} ${y - 1} C${x + w} ${y - h} ${x - w} ${y - h} ${x - w - 1} ${y + 0.5} Z`, PO, 1.2);
    if (kind === 'lash') s += thin(`M${x + w} ${y - h * 0.5} l4 -3 M${x + w - 2} ${y - h * 0.85} l3 -4`, PO, 1.6);
    return G('eyes', s);
  }
  const strands = (d, col, op = 0.7) => thin(d, col, 1.3, op);
  const shadowSoft = (rx) => `<ellipse class="shadow" cx="0" cy="2" rx="${n1(rx * 1.15)}" ry="${n1(rx * 0.18)}" fill="url(#ea-shad)"/>`;

  // Seven-headed giant (жеті басты дәу) for «Керқұла атты Кендебай».
  function dau() {
    let body = human({ build: 'fat', hat: 'none', coat: '#5E6B3A', trim: '#B98A14', belt: '#7A4428', pants: '#3A3A2A', boot: '#4A3022', skin: '#9FB07A', hold: 'mallet', leather: true, patches: true });
    body = body.replace(/<g class="head">[\s\S]*$/, '</g>');
    const skin = '#9FB07A';
    let heads = '';
    const pos = [[-64, -206], [-44, -236], [-16, -254], [14, -256], [40, -238], [60, -208], [-2, -222]];
    pos.forEach(([x, y]) => { heads += L(`M${x * 0.35} -182 Q${x * 0.7} ${y + 20} ${x} ${y + 12}`, PO, 13) + L(`M${x * 0.35} -182 Q${x * 0.7} ${y + 20} ${x} ${y + 12}`, shade(skin, 0.9), 10); });
    pos.forEach(([x, y], i) => {
      const f = 'M-24 -6 C-26 -36 26 -36 24 -6 C24 18 12 28 0 28 C-12 28 -24 18 -24 -6 Z';
      heads += T(x, y, 0.62, Q(f, skin) + over(f, 'face') + Q('M-24 -14 l5 -16 l6 10 l6 -16 l6 10 l6 -16 l6 10 l6 -14 l5 16 C10 -22 -10 -22 -24 -14 Z', '#4A3428', 1.8) +
        pBrows('evil', -9, 9, -10, '#3A2A20') + pEyes(i % 3 ? 'evil' : 'sly', -9, 9, 0, 6.5, skin, false) + pMouth(i % 2 ? 'fang' : 'frown', 0, 15, 7, skin) +
        `<ellipse cx="-14" cy="9" rx="5" ry="3" fill="#6E7F4A" opacity=".5"/><ellipse cx="14" cy="9" rx="5" ry="3" fill="#6E7F4A" opacity=".5"/>`);
    });
    return body + G('head', heads);
  }

  // Самұрық — the giant bird from «Ер Төстік», flying, centred on (0, 0).
  function samuryq() {
    const gold = '#E9B43C', teal = '#1E7F78', deep = '#145C5A', cream = '#F6E3A6';
    const wing = (d, col) => Q(d, col) + over(d, 'vol') + `<path d="${d}" fill="url(#ea-orn)" opacity=".35"/>`;
    let s = G('wing wing-b', wing('M-10 -12 C-50 -110 -130 -168 -220 -176 C-190 -150 -196 -132 -176 -118 C-200 -112 -196 -94 -168 -88 C-186 -76 -170 -62 -140 -62 C-120 -40 -70 -30 -40 -8 Z', deep) +
      strands('M-40 -40 C-80 -90 -130 -130 -190 -150 M-60 -30 C-100 -60 -140 -84 -170 -92', shade(deep, 1.5)));
    // tail: long ornamental feathers
    const tail = 'M-118 4 C-170 -30 -220 -40 -250 -24 C-222 -12 -212 0 -232 16 C-206 22 -196 40 -220 60 C-180 58 -150 40 -112 20 Z';
    s += Q(tail, gold) + over(tail, 'vol') + strands('M-130 6 C-170 -10 -200 -18 -236 -20 M-132 12 C-168 14 -196 24 -222 52', '#B07E18');
    [[-238, -20], [-224, 14], [-214, 54]].forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="7" fill="${teal}"${ps(1.4)}/><circle cx="${x}" cy="${y}" r="3" fill="${gold}"/>`; });
    const body = 'M-132 4 C-100 -44 -10 -44 40 -36 C84 -28 104 -12 100 4 C96 26 60 38 0 38 C-80 40 -120 28 -132 4 Z';
    s += Q(body, teal) + over(body, 'side') + over(body, 'vol');
    s += `<path d="M-100 16 C-40 40 40 36 92 10 C70 30 30 36 0 37 C-60 38 -92 30 -100 16 Z" fill="${cream}"/>`;
    s += thin('M-96 -6 q10 8 20 0 q10 8 20 0 q10 8 20 0 q10 8 20 0 q10 8 20 0 q10 8 20 0', gold, 2.4);
    const head = (k) => {
      const d = 'M0 0 C-8 -30 0 -58 22 -64 C42 -70 56 -58 58 -44 L84 -36 L58 -24 C52 -6 30 4 14 4 Z';
      return Q(d, k ? shade(teal, 1.12) : teal) + over(d, 'vol') + Q('M58 -44 L86 -36 L58 -24 C62 -32 62 -36 58 -44 Z', 'url(#ea-gold)', 1.6) +
        Q('M8 -56 C2 -74 10 -86 18 -90 C16 -80 20 -74 26 -70 C26 -82 34 -90 42 -92 C38 -80 40 -72 36 -64 Z', gold, 1.6) + (k ? '' : pEye(34, -44, 6.5, '#E07B2A'));
    };
    s += `<g transform="translate(74 -14) rotate(-16)">${head(1)}</g><g transform="translate(58 -24)">${head(0)}</g>`;
    s += G('wing', wing('M-20 -16 C-40 -140 -120 -230 -186 -262 C-160 -222 -170 -200 -150 -178 C-176 -168 -164 -146 -136 -142 C-150 -126 -132 -110 -104 -114 C-90 -78 -50 -48 -14 -20 Z', teal) +
      strands('M-30 -50 C-60 -120 -110 -190 -160 -230 M-24 -36 C-50 -90 -86 -136 -128 -160 M-20 -26 C-36 -60 -62 -92 -96 -118', cream, 0.8));
    return G('body', s);
  }

  /* ----- hoofed animals ----- */
  // Hoofed leg in two parts: the upper leg swings from the body, the cannon (knee to hoof) folds at the knee.
  // The cannon is drawn first so the upper leg's rounded end hides the joint at any angle.
  function hoofLeg(x, top, knee, col, hoofCol, cls, hind, sock) {
    const up = hind
      ? `M${x - 15} ${top} C${x - 18} ${top + 26} ${x - 5} ${knee - 12} ${x - 7} ${knee + 6} C${x - 7} ${knee + 13} ${x + 6.5} ${knee + 12} ${x + 6.5} ${knee + 4} C${x + 9} ${knee - 12} ${x + 14} ${top + 24} ${x + 14} ${top} Z`
      : `M${x - 12} ${top} C${x - 13} ${top + 24} ${x - 9} ${knee - 8} ${x - 7} ${knee + 6} C${x - 7} ${knee + 13} ${x + 7.5} ${knee + 13} ${x + 7.5} ${knee + 6} C${x + 9} ${knee - 10} ${x + 12} ${top + 22} ${x + 12} ${top} Z`;
    const lo = `M${x - 7} ${knee + 2} C${x - 7} ${knee + 22} ${x - 5.5} -36 ${x - 7.5} -27 C${x - 8.5} -22 ${x - 7.5} -18 ${x - 6} -18 L${x + 6.5} -18 C${x + 9.5} -20 ${x + 10} -27 ${x + 8} -33 C${x + 6} ${knee + 22} ${x + 6.5} ${knee + 12} ${x + 7} ${knee + 2} Z`;
    const h = `M${x - 8} -19 L${x + 8} -19 C${x + 10} -12 ${x + 11} -5 ${x + 11} 0 L${x - 10} 0 C${x - 10} -6 ${x - 9} -13 ${x - 8} -19 Z`;
    let c = Q(lo, col) + over(lo, 'vol');
    if (sock) c += `<path d="M${x - 7} ${knee + 10} L${x - 6.5} -18 L${x + 6.5} -18 L${x + 7} ${knee + 10} Z" fill="${sock}"/>`;
    c += Q(`M${x - 9} -26 C${x - 12} -20 ${x - 10} -16 ${x - 8} -17 L${x + 8} -17 C${x + 11} -18 ${x + 11} -23 ${x + 9} -26 Z`, sock || shade(col, 0.88), 1.4);
    c += Q(h, hoofCol) + thin(`M${x - 5} -14 L${x - 4} -3`, '#FFFFFF', 1.6, 0.35);
    const u = Q(up, col) + over(up, 'vol') + thin(`M${x - 6} ${knee + 4} q6 3 12 0`, shade(col, 0.7), 1.3, 0.8);
    const pivot = (px, py) => `style="transform-box:view-box;transform-origin:${px}px ${py}px"`;
    return G('limb ' + cls, G('cannon', c, pivot(x, knee + 6)) + u, pivot(x, top + 6));
  }

  function horse(o) {
    o = o || {};
    const b = o.body || '#A8683A', m = o.mane || '#4A2C1E', hoof = '#2E2420';
    const far = shade(b, 0.82), sock = o.points || null, sockFar = sock ? shade(sock, 0.85) : null;
    let s = shadowSoft(96);
    s += hoofLeg(-62, -106, -50, far, hoof, 'leg-bf', true, sockFar) + hoofLeg(56, -100, -46, far, hoof, 'leg-ff', false, sockFar);
    // tail
    const tl = o.longTail ? 0 : 1;
    const tail = `M-90 -126 C-122 -130 -138 -100 -134 ${-60 + tl * 10} C-132 ${-30 + tl * 14} -122 ${-8 + tl * 8} -104 ${-2 + tl * 6} C-112 -30 -110 -56 -100 -78 C-104 -56 -96 -36 -86 ${-26 + tl * 6} C-90 -58 -86 -86 -80 -108 Z`;
    s += G('tail', Q(tail, m) + over(tail, 'vol') + strands(`M-96 -118 C-118 -110 -124 -80 -120 -40 M-90 -108 C-104 -90 -106 -64 -100 -30`, shade(m, 1.6)));
    // barrel with rump and chest
    const body = 'M-94 -116 C-100 -88 -88 -68 -64 -66 C-30 -62 30 -62 58 -68 C82 -72 100 -88 100 -112 C100 -130 88 -140 70 -142 L-28 -140 C-50 -152 -88 -146 -94 -116 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol') + over(body, 'fur', 0.5) + over(body, 'rim');
    s += `<path d="M-70 -72 C-30 -64 30 -64 70 -74 C50 -66 0 -63 -40 -66 Z" fill="${shade(b, 0.78)}" opacity=".6"/>`;
    if (o.patches) s += `<path d="M-60 -124 C-40 -134 -18 -126 -22 -108 C-28 -92 -54 -96 -60 -110 Z M10 -110 C24 -118 40 -110 36 -96 C30 -86 12 -90 10 -100 Z" fill="${shade(b, 0.62)}" opacity=".85"/>`;
    if (o.stripe) s += thin('M-60 -142 C-20 -140 30 -140 66 -140', shade(b, 0.62), 4, 0.8);
    s += thin('M-58 -128 C-66 -112 -64 -94 -52 -84', shade(b, 0.7), 1.5, 0.7) + thin('M64 -128 C76 -114 78 -98 72 -86', shade(b, 0.72), 1.5, 0.6);
    // Kazakh saddle (ер-тұрман) on an ornamented cloth (тоқым)
    if (o.saddle) {
      const cloth = o.cloth || '#2F6FB5';
      const cd = 'M-44 -142 L38 -142 C44 -122 44 -102 42 -88 C10 -84 -20 -84 -46 -88 C-48 -102 -48 -122 -44 -142 Z';
      s += Q(cd, cloth) + over(cd, 'vol') + band('M-42 -94 C-10 -90 16 -90 40 -94', GOLD, 5, 'ornD') + band('M-44 -98 L-44 -138 M40 -98 L36 -138', GOLD, 3);
      s += `<path d="${cd}" fill="url(#ea-orn)" opacity=".35"/>`;
      s += Q('M-2 -100 L-1 -66 L5 -66 L6 -100 Z', '#4A2A18', 1.4);
      const sad = 'M-32 -140 C-38 -152 -34 -164 -24 -162 C-12 -150 10 -150 22 -164 C32 -168 38 -156 30 -140 Z';
      s += Q(sad, '#8E4F25') + over(sad, 'vol') + thin('M-26 -150 C-10 -142 10 -142 24 -152', GOLD, 2) +
        [[-24, -158], [26, -160], [0, -146]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="url(#ea-gold)"${ps(1)}/>`).join('');
      s += thin('M-6 -140 L-8 -96', '#4A2A18', 2.4) + Q('M-16 -98 C-16 -86 0 -86 0 -98 Z', 'none', 2.6) + thin('M-16 -98 C-16 -86 0 -86 0 -98', GOLD, 1.6);
    }
    s += hoofLeg(-46, -108, -50, b, hoof, 'leg-bn', true, sock) + hoofLeg(72, -102, -46, b, hoof, 'leg-fn', false, sock);
    // neck, mane, head
    const neck = 'M44 -134 C56 -162 74 -188 92 -206 L128 -190 C112 -172 106 -146 102 -112 C94 -98 70 -102 56 -116 Z';
    let hd = Q(neck, b) + over(neck, 'side') + over(neck, 'vol');
    if (o.saddle) hd += band('M58 -124 C74 -106 88 -98 102 -100', '#4A2A18', 4) + [[66, -116], [80, -104], [94, -100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="url(#ea-gold)"${ps(1)}/>`).join('');
    const head = 'M88 -208 C96 -228 124 -230 134 -214 L164 -174 C172 -160 168 -146 152 -145 C142 -144 134 -148 128 -156 L100 -182 C92 -190 86 -198 88 -208 Z';
    if (!o.longEars) hd += Q('M106 -218 L112 -244 L122 -214 Z', shade(b, 0.85), 1.8);
    hd += Q(head, b) + over(head, 'face');
    if (o.blaze) hd += `<path d="M104 -214 C112 -206 132 -186 150 -164 C152 -158 148 -154 144 -158 C128 -178 110 -198 100 -208 Z" fill="#FFFFFF" opacity=".92"/>`;
    hd += `<ellipse cx="150" cy="-159" rx="15" ry="12" fill="${shade(b, 0.78)}" opacity=".55"/>` + thin('M154 -166 q5 -3 7 2', '#2A1A12', 2) + thin('M164 -152 C158 -149 150 -149 144 -152', '#2A1A12', 1.6);
    hd += thin('M108 -196 C102 -184 108 -174 120 -172', shade(b, 0.66), 1.5, 0.8);
    hd += o.longEars ? Q('M96 -212 L84 -262 L108 -214 Z', b, 2) + Q('M106 -216 L108 -264 L118 -214 Z', b, 2) + thin('M92 -220 L88 -248 M108 -222 L110 -250', '#E7A1B0', 3)
      : Q('M96 -212 L94 -242 L110 -216 Z', b, 2) + thin('M98 -218 L97 -234', '#C98A8A', 2.4, 0.7);
    hd += pEye(117, -200, 6.2, '#3A2214', 'lash');
    if (o.saddle) hd += thin('M100 -214 L140 -152 M108 -186 C120 -178 140 -170 158 -162 M100 -214 C104 -204 104 -194 106 -186', '#4A2A18', 2.6) +
      [[104, -204], [124, -176], [146, -166]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#DDE1E8"${ps(1)}/>`).join('') + thin('M152 -150 C120 -140 60 -150 30 -158', '#4A2A18', 1.8);
    if (!o.longEars) {
      const mane = 'M96 -214 C78 -210 64 -192 56 -174 C48 -158 42 -146 36 -134 C30 -142 28 -152 32 -160 C24 -158 20 -170 28 -178 C20 -186 24 -198 34 -196 C32 -208 42 -216 54 -210 C58 -222 78 -224 96 -214 Z';
      hd += Q(mane, m) + over(mane, 'vol') + strands('M90 -212 C70 -204 56 -186 48 -166 M78 -214 C62 -206 50 -192 40 -176', shade(m, 1.7)) +
        Q('M100 -218 C112 -216 120 -206 118 -194 C112 -202 106 -206 98 -207 Z', m, 1.4);
    }
    s += G('head', hd);
    return G('body', s);
  }

  function camel(o) {
    o = o || {};
    const b = o.body || '#CFA066', fur = shade(b, 0.82), hoof = '#5A4030';
    let s = shadowSoft(96);
    const leg = (x, cls, col, hind) => {
      // thigh, knobbly knee, slender shin flaring into a wide padded foot
      const d = `M${x - 12} -120 C${x - 14} -98 ${x - 8} -78 ${x - 6} -62 C${x - 10} -54 ${x - 8} -46 ${x - 5} -42 C${x - 4} -32 ${x - 5} -22 ${x - 7} -15 L${x + 8} -15 C${x + 6} -22 ${x + 5} -32 ${x + 6} -42 C${x + 10} -48 ${x + 10} -56 ${x + 6} -62 C${x + 9} -78 ${x + 13} -98 ${x + 12} -120 Z`;
      return G('limb ' + cls, Q(d, col) + over(d, 'vol') + Q(`M${x - 10} -15 h21 c3 6 3 12 0 15 h-21 c-3 -4 -3 -10 0 -15 Z`, hoof, 1.8) + (hind ? '' : ''));
    };
    s += leg(-56, 'leg-bf', fur, true) + leg(46, 'leg-ff', fur);
    s += G('tail', L('M-84 -152 q-16 10 -12 36', PO, 7) + L('M-84 -152 q-16 10 -12 36', b, 4.4) + Q('M-102 -120 q4 -10 12 -2 q2 12 -8 14 Z', fur, 1.4));
    // two tall humps (the mouse climbs the front one)
    const body = 'M-88 -146 C-92 -112 -62 -104 -40 -106 L56 -106 C84 -110 92 -128 86 -148 C82 -166 64 -168 54 -172 C48 -236 14 -230 10 -180 C4 -174 -6 -174 -12 -180 C-18 -232 -50 -238 -52 -172 C-70 -168 -86 -164 -88 -146 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol') + over(body, 'fur', 0.45) + over(body, 'rim');
    s += `<path d="M-52 -168 C-50 -206 -22 -214 -16 -184 C-30 -196 -42 -192 -52 -168 Z M10 -180 C16 -212 44 -214 50 -172 C40 -194 24 -198 10 -180 Z" fill="${fur}" opacity=".9"/>`;
    s += strands('M-46 -186 l-4 -8 M-38 -194 l-2 -9 M18 -192 l2 -9 M28 -196 l3 -8 M38 -188 l5 -7', shade(b, 0.62));
    if (o.cloth) s += Q('M-30 -168 C-10 -164 0 -164 6 -168 L10 -120 L-34 -120 Z', o.cloth, 1.8) + band('M-34 -126 L10 -126', GOLD, 3, 'ornD');
    s += leg(-40, 'leg-bn', b, true) + leg(62, 'leg-fn', b);
    const neck = 'M60 -152 C96 -150 104 -170 108 -192 C110 -214 126 -224 138 -222 L148 -206 C132 -200 128 -182 126 -166 C120 -122 96 -112 74 -112 Z';
    let hd = Q(neck, b) + over(neck, 'side') + over(neck, 'vol') + `<path d="M74 -116 C96 -120 112 -134 116 -158 C116 -134 106 -116 88 -108 Z" fill="${fur}" opacity=".8"/>`;
    const head = 'M122 -226 C138 -242 160 -236 168 -222 L178 -204 C180 -192 172 -186 160 -190 L134 -198 C124 -204 118 -214 122 -226 Z';
    hd += Q(head, b) + over(head, 'face') + Q('M128 -228 L122 -244 L136 -232 Z', b, 1.6);
    hd += pEye(146, -216, 5.4, '#3A2214', 'lash') + thin('M168 -200 q6 2 9 -2', '#2A1A12', 1.8) + thin('M170 -211 q3 -2 5 1', '#2A1A12', 1.6);
    s += G('head', hd);
    return G('body', s);
  }

  function cow(o) {
    o = o || {};
    const b = o.body || '#F6F1E8', spot = o.spot || '#4A3A33', hoof = '#2E2420';
    let s = shadowSoft(96);
    s += hoofLeg(-58, -84, -40, shade(b, 0.84), hoof, 'leg-bf', true) + hoofLeg(48, -80, -38, shade(b, 0.84), hoof, 'leg-ff');
    s += G('tail', L('M-88 -112 q-16 24 -10 62', PO, 6.4) + L('M-88 -112 q-16 24 -10 62', b, 4) + Q('M-106 -54 q6 -8 14 0 q-1 14 -12 12 Z', spot, 1.4));
    const body = 'M-92 -102 C-96 -64 -70 -56 -56 -58 L60 -58 C88 -60 98 -76 96 -100 C94 -126 72 -132 54 -132 L-50 -130 C-82 -130 -90 -118 -92 -102 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol') + over(body, 'rim');
    s += `<path d="M-56 -126 C-30 -130 -20 -112 -32 -98 C-46 -86 -66 -96 -66 -110 Z M14 -100 C30 -108 46 -96 42 -84 C36 -74 16 -76 12 -88 Z M60 -126 C70 -128 80 -120 76 -112 C70 -106 60 -110 60 -118 Z" fill="${spot}"/>`;
    s += Q('M-18 -60 C-14 -46 6 -46 12 -60 Z', '#F5B6C0', 1.6);
    s += hoofLeg(-42, -86, -40, b, hoof, 'leg-bn', true) + hoofLeg(64, -82, -38, b, hoof, 'leg-fn');
    let hd = Q('M82 -140 C70 -152 72 -170 80 -176 C80 -164 86 -156 92 -150 Z M126 -140 C138 -152 136 -170 128 -176 C128 -164 122 -156 116 -150 Z', '#EFE3C8', 1.6);
    hd += Q('M58 -138 C54 -128 64 -122 78 -128 Z', b, 1.6) + Q('M150 -138 C154 -128 144 -122 130 -128 Z', b, 1.6);
    const head = 'M78 -136 C76 -162 132 -162 130 -136 L126 -100 C116 -88 92 -88 82 -100 Z';
    hd += Q(head, b) + over(head, 'face') + `<path d="M86 -152 C96 -158 104 -150 102 -140 C94 -138 86 -142 86 -152 Z" fill="${spot}"/>`;
    hd += pEye(94, -128, 5, '#3A2214', 'lash') + pEye(114, -128, 5, '#3A2214', 'lash');
    hd += Q('M80 -104 C80 -120 128 -120 128 -104 C128 -88 80 -88 80 -104 Z', '#F5B6C0') + `<ellipse cx="94" cy="-104" rx="3.4" ry="4" fill="#7A3A44"/><ellipse cx="114" cy="-104" rx="3.4" ry="4" fill="#7A3A44"/>`;
    s += G('head', hd);
    return G('body', s);
  }

  function goat(o) {
    o = o || {};
    const b = o.body || '#EFEAE2', hoof = '#4A3A33', kid = !!o.kid;
    let s = shadowSoft(66);
    const leg = (x, cls, col) => {
      const d = `M${x - 7} -60 C${x - 8} -40 ${x - 5.5} -18 ${x - 5} -11 L${x + 5} -11 C${x + 5.5} -18 ${x + 8} -40 ${x + 7} -60 Z`;
      return G('limb ' + cls, Q(d, col) + over(d, 'vol') + thin(`M${x - 4} -34 q4 2 8 0`, shade(col, 0.7), 1.2, 0.7) + Q(`M${x - 6} -12 h12 l1.5 12 h-15 Z`, hoof, 1.4));
    };
    s += leg(-42, 'leg-bf', shade(b, 0.84)) + leg(34, 'leg-ff', shade(b, 0.84));
    s += G('tail', Q('M-58 -88 C-70 -100 -66 -114 -58 -116 C-56 -104 -52 -96 -48 -90 Z', b, 1.6));
    const body = 'M-62 -72 C-66 -44 -46 -40 -34 -42 L42 -42 C62 -44 66 -58 64 -74 C62 -94 44 -98 34 -98 L-36 -96 C-56 -96 -60 -86 -62 -72 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol');
    if (o.spot) s += `<path d="M-34 -92 C-16 -96 -8 -84 -16 -74 C-26 -66 -42 -74 -40 -86 Z" fill="${o.spot}"/>`;
    s += strands('M-40 -60 q-4 8 -2 14 M-24 -58 q-2 8 0 14 M30 -58 q2 8 0 14', shade(b, 0.8));
    s += leg(-30, 'leg-bn', b) + leg(46, 'leg-fn', b);
    const neck = 'M36 -94 C48 -114 62 -126 70 -132 L86 -118 C74 -104 68 -90 64 -76 C56 -70 44 -72 38 -80 Z';
    let hd = Q(neck, b) + over(neck, 'vol');
    const head = 'M60 -134 C70 -150 90 -148 96 -136 L110 -112 C114 -102 106 -96 96 -98 L76 -104 C64 -110 56 -122 60 -134 Z';
    // Golden saiga horns are unbranched.
    if (o.antlers) hd += ['M70 -140 C66 -164 66 -180 70 -195', 'M79 -140 C78 -163 82 -180 89 -194'].map((d) => L(d, PO, 7) + L(d, o.antlers, 4.4)).join('');
    else if (!kid) hd += L('M70 -142 C66 -164 52 -172 44 -168', PO, 8) + L('M70 -142 C66 -164 52 -172 44 -168', '#CDB892', 5.4) + thin('M66 -152 l-5 2 M62 -160 l-5 1', '#9A8460', 1.4);
    else hd += Q('M70 -142 C70 -150 74 -152 76 -146 Z', '#CDB892', 1.4);
    hd += Q('M66 -130 L44 -128 L58 -118 Z', b, 1.6) + thin('M62 -128 L50 -126', '#E7A1B0', 2.4, 0.8);
    hd += Q(head, b) + over(head, 'face');
    if (!kid && !o.antlers) hd += Q('M96 -100 C94 -88 92 -80 86 -76 C84 -86 86 -94 88 -100 Z', b, 1.4);
    hd += pEye(80, -128, kid ? 5.6 : 4.8, '#8A5A14', kid ? 'lash' : '');
    hd += `<ellipse cx="106" cy="-112" rx="2.2" ry="2.8" fill="#3A2420"/>`;
    hd += G('mouth', G('m-closed', thin('M98 -102 q4 2 8 -1', '#3A2420', 1.8)) + G('m-open', Q('M96 -103 C96 -96 106 -96 106 -103 Z', '#6E1F24', 1.4)));
    s += G('head', hd);
    return G('body', s);
  }

  // Wool as overlapping puffs with a light top and shaded bottom.
  function fluffy(circles, fill) {
    return circles.map(([x, y, r]) => C(x, y, r, fill, 3)).join('') + circles.map(([x, y, r]) => C(x, y, r - 1.6, fill, 0) + `<circle cx="${x}" cy="${y}" r="${r - 1.6}" fill="url(#ea-vol)"/>`).join('');
  }
  function sheep(o) {
    o = o || {};
    const face = '#4A4250', wool = o.wool || '#FBF8F2';
    const leg = (x, cls) => G('limb ' + cls, Q(`M${x - 6} -44 C${x - 7} -32 ${x - 4} -26 ${x - 5} -20 C${x - 5} -14 ${x - 4.5} -9 ${x - 4} -6 L${x + 4.5} -6 C${x + 5} -10 ${x + 5.5} -16 ${x + 5} -22 C${x + 6} -28 ${x + 7} -34 ${x + 6} -44 Z`, face, 1.8) + Q(`M${x - 5.5} -7 h11 c1.5 2 1.5 5 0.5 7 h-12 c-1 -2 -1 -5 0.5 -7 Z`, '#2A2228', 1.4));
    let s = shadowSoft(60) + leg(-30, 'leg-bf') + leg(24, 'leg-ff');
    s += fluffy([[-38, -62, 22], [-14, -76, 24], [12, -74, 24], [34, -60, 21], [8, -50, 22], [-22, -48, 21]], wool);
    s += leg(-18, 'leg-bn') + leg(36, 'leg-fn');
    const head = 'M38 -88 C44 -104 62 -104 68 -92 L80 -72 C82 -60 72 -56 62 -58 C48 -62 36 -74 38 -88 Z';
    let hd = Q('M40 -88 C30 -88 24 -80 26 -74 C34 -74 40 -78 44 -84 Z', face, 1.6) + Q(head, face) + over(head, 'face');
    hd += fluffy([[46, -98, 10], [58, -102, 9], [68, -96, 7]], wool);
    hd += pEye(60, -82, 4.6, '#6A4A2A', 'lash') + thin('M74 -66 q-3 3 -7 1', '#E7A1B0', 1.6);
    s += G('head', hd);
    return G('body', s);
  }

  /* ----- wild animals ----- */
  function canine(o) {
    const kind = o.kind, b = o.body, belly = o.belly || shade(b, 1.5), paw = o.paw || shade(b, 0.6);
    const big = kind === 'bear' || kind === 'lion';
    const far = shade(b, 0.82);
    const leg = (x, cls, col, hind) => {
      const top = big ? -62 : -50, w = big ? 12 : 8;
      const d = hind
        ? `M${x - w - 6} ${top} C${x - w - 8} ${top + 22} ${x - 2} ${top + 30} ${x - w + 2} -12 L${x + w - 1} -12 C${x + w} ${top + 26} ${x + w + 4} ${top + 16} ${x + w + 4} ${top} Z`
        : `M${x - w} ${top} C${x - w - 1} ${top + 24} ${x - w + 1} -24 ${x - w + 2} -12 L${x + w - 1} -12 C${x + w} -26 ${x + w + 1} ${top + 22} ${x + w} ${top} Z`;
      const p = `M${x - w} -14 C${x - w - 2} -4 ${x - w + 2} 0 ${x} 0 L${x + w + 6} 0 C${x + w + 8} -6 ${x + w + 4} -14 ${x + w} -14 Z`;
      return G('limb ' + cls, Q(d, col) + over(d, 'vol') + Q(p, paw) + thin(`M${x + 2} -4 v4 M${x + 7} -4 v4`, shade(paw, 0.6), 1.1, 0.7));
    };
    let s = shadowSoft(big ? 86 : 68) + leg(-40, 'leg-bf', far, true) + leg(34, 'leg-ff', far);
    if (kind === 'fox') {
      const t = 'M-58 -64 C-96 -92 -136 -70 -134 -36 C-122 -26 -100 -30 -86 -38 C-74 -44 -64 -50 -54 -50 Z';
      s += G('tail', Q(t, b) + over(t, 'vol') + Q('M-134 -36 C-122 -26 -104 -30 -94 -36 C-104 -50 -120 -54 -130 -50 Z', '#FFF8EE', 1.6) + strands('M-66 -60 C-90 -70 -110 -64 -122 -48', shade(b, 0.78)));
    }
    if (kind === 'wolf') { const t = 'M-56 -70 C-90 -72 -110 -44 -112 -20 C-100 -18 -88 -26 -80 -36 C-72 -50 -62 -54 -54 -54 Z'; s += G('tail', Q(t, b) + over(t, 'vol') + strands('M-64 -64 C-84 -56 -96 -40 -104 -24', shade(b, 0.7))); }
    if (kind === 'dog') { const t = 'M-56 -66 C-82 -80 -78 -106 -66 -108 C-62 -96 -64 -86 -50 -74 Z'; s += G('tail', Q(t, b) + over(t, 'vol')); }
    if (kind === 'lion') s += G('tail', L('M-64 -76 Q-100 -64 -102 -26', PO, 7) + L('M-64 -76 Q-100 -64 -102 -26', b, 4.6) + Q('M-112 -30 C-112 -42 -98 -42 -96 -30 C-94 -20 -110 -18 -112 -30 Z', o.mane || '#A6582A', 1.6));
    if (kind === 'bear') s += `<circle cx="-70" cy="-90" r="9" fill="${b}"${ps(1.8)}/>`;
    const body = big
      ? 'M-72 -76 C-78 -34 -52 -30 -40 -30 L44 -30 C70 -32 76 -50 72 -76 C68 -104 44 -112 20 -112 L-28 -112 C-58 -110 -70 -98 -72 -76 Z'
      : 'M-62 -60 C-68 -34 -52 -28 -36 -30 L34 -32 C52 -34 62 -46 60 -62 C58 -80 40 -86 22 -84 L-30 -84 C-52 -84 -60 -74 -62 -60 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol') + over(body, 'fur', 0.6) + over(body, 'rim');
    s += `<path d="${big ? 'M-46 -36 C0 -46 40 -40 54 -36 C30 -30 -20 -30 -46 -36 Z' : 'M-34 -36 C0 -44 30 -40 44 -38 C20 -32 -16 -32 -34 -36 Z'}" fill="${belly}" opacity=".85"/>`;
    s += strands(big ? 'M-50 -98 q8 -6 16 -2 M-10 -106 q8 -6 16 -2 M20 -104 q8 -6 14 0' : 'M-40 -80 q6 -5 12 -2 M-8 -84 q6 -5 12 -2 M18 -82 q6 -5 12 0', shade(b, 0.7));
    s += leg(-26, 'leg-bn', b, true) + leg(48, 'leg-fn', b);
    let hd = '';
    if (big) {
      if (kind === 'lion') {
        let mane = 'M72 -152';
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r1 = 50, r2 = 36; mane += ` L${n1(72 + Math.cos(a + 0.2) * r1)} ${n1(-100 + Math.sin(a + 0.2) * r1)} L${n1(72 + Math.cos(a + 0.4) * r2)} ${n1(-100 + Math.sin(a + 0.4) * r2)}`; }
        mane += ' Z';
        hd += Q(mane, o.mane || '#A6582A') + over(mane, 'vol');
      }
      hd += `<circle cx="52" cy="-126" r="11" fill="${b}"${ps(2)}/><circle cx="92" cy="-126" r="11" fill="${b}"${ps(2)}/><circle cx="52" cy="-126" r="5" fill="${shade(b, 0.7)}"/><circle cx="92" cy="-126" r="5" fill="${shade(b, 0.7)}"/>`;
      const f = 'M42 -100 C42 -136 102 -136 102 -100 C102 -76 88 -66 72 -66 C56 -66 42 -76 42 -100 Z';
      hd += Q(f, b) + over(f, 'face') + Q('M58 -86 C58 -100 90 -100 90 -86 C90 -74 82 -70 74 -70 C66 -70 58 -74 58 -86 Z', belly, 1.6);
      hd += `<ellipse cx="74" cy="-91" rx="7.5" ry="5.5" fill="#2A1A12"/><ellipse cx="72" cy="-93" rx="2.4" ry="1.4" fill="#fff" opacity=".7"/>`;
      hd += pEyes('round', 62, 86, -106, 5.6, b, false);
      hd += G('mouth', G('m-closed', thin('M66 -80 q8 5 16 0', '#2A1A12', 2)) + G('m-open', Q('M66 -81 C66 -70 82 -70 82 -81 Z', '#6E1F24', 1.6)));
    } else {
      const earBack = kind === 'fox' ? '#3A2420' : shade(b, 0.75);
      if (kind !== 'dog') hd += Q('M52 -110 L46 -142 L68 -118 Z', earBack, 1.8) + Q('M66 -118 L74 -146 L84 -114 Z', b, 1.8) + Q('M68 -120 L74 -138 L80 -118 Z', '#F2B8C3', 0);
      const head = 'M40 -92 C38 -114 52 -126 70 -124 C84 -124 92 -114 96 -104 L118 -94 C124 -90 122 -82 114 -80 L92 -78 C80 -72 58 -72 48 -80 C44 -84 40 -86 40 -92 Z';
      hd += Q(head, b) + over(head, 'face');
      hd += `<path d="M48 -84 C56 -70 74 -72 86 -78 C74 -80 62 -84 54 -94 Z" fill="${belly}"/>` + `<path d="M76 -88 C92 -88 106 -86 114 -82 C100 -78 86 -78 76 -82 Z" fill="${belly}" opacity=".9"/>`;
      if (kind === 'dog') hd += Q('M56 -118 C44 -116 44 -92 50 -84 C60 -90 66 -104 68 -114 Z', paw, 1.8);
      hd += pEye(76, -104, 5.2, kind === 'dog' ? '#5A3214' : '#D89A1E', kind === 'fox' ? 'sly' : '');
      hd += `<ellipse cx="117" cy="-90" rx="5.4" ry="4.4" fill="#1E140F"/><ellipse cx="116" cy="-92" rx="1.8" ry="1.1" fill="#fff" opacity=".7"/>`;
      hd += G('mouth', G('m-closed', thin('M112 -81 C104 -78 96 -78 88 -80', '#1E140F', 2) + (kind === 'wolf' ? Q('M98 -79 l3 7 l3 -6 Z', '#fff', 1.2) : '')) +
        G('m-open', Q('M88 -80 L114 -82 C112 -74 104 -68 96 -68 C90 -70 88 -74 88 -80 Z', '#6E1F24', 1.6) + `<ellipse cx="100" cy="-72" rx="6" ry="3" fill="#E8697A"/>`));
      hd += strands('M100 -86 l14 -2 M100 -84 l14 3', '#FFFFFF', 0.6);
    }
    s += G('head', hd);
    return G('body', s);
  }

  function hare(o) {
    o = o || {};
    const b = o.body || '#B9B1A6', belly = '#F4EFE8';
    let s = shadowSoft(46);
    const hind = 'M-40 -12 C-44 -30 -20 -34 0 -22 C10 -14 6 0 -6 0 L-36 0 C-42 0 -42 -6 -40 -12 Z';
    s += G('limb leg-bn', Q(hind, shade(b, 0.9)) + over(hind, 'vol'));
    s += G('tail', `<circle cx="-38" cy="-42" r="10" fill="#FFFFFF"${ps(1.8)}/>`);
    const body = 'M-36 -30 C-42 -76 -6 -82 10 -78 C30 -72 30 -46 26 -30 C22 -14 -4 -10 -18 -12 C-30 -14 -34 -20 -36 -30 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol') + `<path d="M4 -66 C22 -60 22 -36 14 -22 C8 -34 10 -50 4 -66 Z" fill="${belly}"/>`;
    s += G('limb leg-fn', Q('M8 -42 C6 -24 8 -10 10 -4 L22 -4 C22 -14 20 -30 20 -42 Z', b) + Q('M8 -6 L24 -6 C26 -2 24 0 20 0 L8 0 Z', shade(b, 0.9), 1.4));
    const ear = (x, rot, col) => `<g transform="translate(${x} -92) rotate(${rot})">${Q('M-7 0 C-12 -26 -8 -50 0 -54 C8 -50 12 -26 7 0 Z', col)}${Q('M-3 -6 C-6 -24 -4 -42 0 -46 C4 -42 6 -24 3 -6 Z', '#F2B8C3', 0)}</g>`;
    let hd = G('ears', ear(18, -10, shade(b, 0.9)) + ear(32, 12, b));
    const head = 'M4 -80 C4 -102 44 -104 50 -80 C54 -64 40 -56 26 -56 C12 -56 4 -66 4 -80 Z';
    hd += Q(head, b) + over(head, 'face') + `<path d="M30 -70 C36 -58 48 -60 50 -70 C44 -66 36 -66 30 -70 Z" fill="${belly}"/>`;
    hd += pEye(30, -82, 5.4, '#4A2A14', 'lash') + `<ellipse cx="49" cy="-73" rx="3.4" ry="2.6" fill="#E7798F"/>`;
    hd += strands('M46 -70 l14 -3 M46 -68 l14 3', '#5A4A40', 0.8);
    hd += G('mouth', G('m-closed', thin('M44 -66 q3 3 6 0', '#3A2420', 1.6)) + G('m-open', Q('M43 -66 C43 -60 50 -60 50 -66 Z', '#6E1F24', 1.2)));
    s += G('head', hd);
    return G('body', s);
  }

  function cat(o) {
    o = o || {};
    const b = o.body || '#3E4570', light = shade(b, 1.6);
    let s = shadowSoft(44);
    if (o.tail === false) s += L('M26 -12 q10 -2 12 -10', PO, 8) + L('M26 -12 q10 -2 12 -10', b, 5.6);
    else { const t = 'M26 -12 C66 -8 70 -48 56 -62 C52 -64 48 -60 50 -56 C60 -40 52 -22 24 -24 Z'; s += G('tail', Q(t, b) + over(t, 'vol')); }
    const body = 'M-31 -4 C-40 -56 -14 -68 0 -68 C14 -68 40 -56 31 -4 C10 2 -10 2 -31 -4 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol') + `<path d="M-12 -54 C-6 -44 6 -44 12 -54 C12 -30 4 -22 0 -22 C-4 -22 -12 -30 -12 -54 Z" fill="${light}"/>`;
    s += Q('M-22 -10 C-22 -2 -4 -2 -4 -10 C-4 -14 -22 -14 -22 -10 Z M4 -10 C4 -2 22 -2 22 -10 C22 -14 4 -14 4 -10 Z', b, 1.6);
    let hd = Q('M-26 -100 L-28 -130 L-6 -112 Z M26 -100 L28 -130 L6 -112 Z', b, 1.8) + `<path d="M-23 -106 L-24 -122 L-12 -110 Z M23 -106 L24 -122 L12 -110 Z" fill="#F2B8C3"/>`;
    const head = 'M-30 -86 C-30 -118 30 -118 30 -86 C30 -66 16 -58 0 -58 C-16 -58 -30 -66 -30 -86 Z';
    hd += Q(head, b) + over(head, 'face') + `<path d="M-14 -74 C-10 -62 10 -62 14 -74 C8 -70 -8 -70 -14 -74 Z" fill="${light}"/>`;
    hd += strands('M-6 -112 l2 8 M0 -114 v9 M6 -112 l-2 8', shade(b, 0.7));
    const eye = (x) => `<ellipse cx="${x}" cy="-88" rx="6" ry="7" fill="#F6C445"/><ellipse cx="${x}" cy="-88" rx="2" ry="5.4" fill="#170B05"/><circle cx="${x - 1.6}" cy="-91" r="1.8" fill="#fff"/>` + thin(`M${x - 7} -92 C${x - 4} -97 ${x + 4} -97 ${x + 7} -92`, PO, 1.8);
    hd += G('eyes', eye(-11) + eye(11)) + Q('M-4 -79 L4 -79 L0 -74 Z', '#E7798F', 1);
    hd += strands('M-6 -76 L-28 -80 M-6 -73 L-28 -70 M6 -76 L28 -80 M6 -73 L28 -70', '#FFFFFF', 0.8);
    hd += G('mouth', G('m-closed', thin('M-5 -70 q2.5 3 5 0 q2.5 3 5 0', '#2A1A12', 1.6)) + G('m-open', Q('M-5 -71 C-5 -63 5 -63 5 -71 Z', '#6E1F24', 1.2)));
    s += G('head', hd);
    return G('body', s);
  }

  function mouse(o) {
    o = o || {};
    const b = o.body || '#9C9AA8';
    let s = (o.glow ? '<circle class="glow-pulse" cx="6" cy="-26" r="58" fill="url(#ea-halo)"/>' : '') + shadowSoft(32);
    s += G('tail', L('M-26 -12 Q-62 -8 -66 -32', PO, 4.4) + L('M-26 -12 Q-62 -8 -66 -32', '#E7A9B6', 2.4));
    const body = 'M-30 -10 C-32 -44 0 -48 14 -44 C30 -40 36 -30 38 -24 L48 -17 C50 -8 40 -6 36 -6 L-26 -4 C-32 -5 -31 -8 -30 -10 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol') + `<path d="M0 -12 C16 -14 30 -12 40 -8 C26 -5 10 -5 0 -6 Z" fill="${shade(b, 1.4)}"/>`;
    s += `<circle cx="8" cy="-46" r="13" fill="${b}"${ps(1.8)}/><circle cx="8" cy="-46" r="7.5" fill="#F2B8C3"/>`;
    s += pEye(28, -30, 4.2, '#2A1A12');
    s += `<circle cx="48" cy="-15" r="3.4" fill="#E7798F"/>` + strands('M42 -14 l13 -5 M42 -12 l13 3', '#3A2A26', 0.8);
    return G('body', s);
  }

  /* ----- birds ----- */
  function bird(o) {
    // A flying bird centred on (0, 0).
    const back = o.back, belly = o.belly || '#FFFFFF', head = o.head || back;
    let s = '';
    if (o.tail === 'fork') s += Q('M-28 -6 L-82 -26 L-54 -2 L-82 16 L-28 6 Z', back) + over('M-28 -6 L-82 -26 L-54 -2 L-82 16 L-28 6 Z', 'vol');
    else if (o.tail === 'whole') s += Q('M-28 -7 L-76 -10 C-82 -2 -82 4 -76 10 L-28 7 Z', back);
    else s += Q('M-28 -7 L-60 -13 L-60 11 L-28 7 Z', back);
    const wingB = 'M-4 -8 C-10 -36 -26 -58 -48 -74 C-34 -54 -30 -40 -20 -30 C-30 -36 -36 -36 -40 -34 C-24 -20 -6 -12 14 -10 Z';
    s += G('wing wing-b', Q(wingB, shade(back, 1.25)) + over(wingB, 'vol'));
    const body = 'M-34 -2 C-20 -18 10 -17 26 -14 C38 -12 46 -4 44 2 C34 14 6 14 -10 12 C-24 10 -32 6 -34 -2 Z';
    s += Q(body, back) + over(body, 'side') + over(body, 'vol') + `<path d="M-22 5 C2 15 30 10 40 3 C28 13 8 14 -8 12 Z" fill="${belly}"/>`;
    s += `<circle cx="40" cy="-5" r="12.5" fill="${head}"${ps(2)}/><circle cx="40" cy="-5" r="12.5" fill="url(#ea-face)"/>`;
    if (o.cap) s += Q('M30 -13 C36 -24 50 -22 52 -12 C44 -15 36 -15 30 -13 Z', o.cap, 1.4);
    if (o.throat) s += `<ellipse cx="47" cy="3" rx="5.5" ry="4.2" fill="${o.throat}"/>`;
    s += o.flatBeak ? Q('M50 -6 C64 -8 68 -2 66 1 C60 4 54 3 50 2 Z', o.beak || '#E8B32B', 1.6) : Q(`M51 -8 L${51 + (o.beakLen || 9)} -3 L51 1 Z`, o.beak || '#3A2A26', 1.4);
    s += pEye(44, -8, 3.2, '#2A1A12');
    const wing = 'M-2 -6 C-4 -40 -18 -70 -36 -92 C-24 -84 -18 -80 -12 -74 C-14 -82 -14 -90 -10 -96 C-2 -82 4 -66 6 -58 C8 -70 12 -78 18 -84 C20 -58 22 -30 18 -8 Z';
    s += G('wing', Q(wing, back) + over(wing, 'vol') + strands('M2 -14 C0 -40 -10 -64 -26 -84 M10 -14 C10 -36 6 -52 0 -70', shade(back, 1.6), 0.6));
    return G('body', s);
  }

  function goose(o) {
    o = o || {};
    const b = o.body || '#FFFFFF', feet = '#F08A24';
    let s = shadowSoft(46);
    s += G('limb leg-l', L('M-8 -28 v24', PO, 6.4) + L('M-8 -28 v24', feet, 4) + Q('M-18 -4 h18 l-6 -6 Z', feet, 1.4));
    s += G('limb leg-r', L('M8 -28 v24', PO, 6.4) + L('M8 -28 v24', feet, 4) + Q('M-2 -4 h18 l-6 -6 Z', feet, 1.4));
    const body = 'M-50 -52 C-52 -22 -14 -18 -6 -18 L26 -20 C42 -24 42 -48 36 -56 C30 -66 12 -66 0 -66 L-30 -64 C-40 -64 -52 -70 -62 -76 C-64 -64 -56 -58 -50 -52 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol');
    const wing = 'M-36 -56 C-14 -72 16 -64 22 -52 C10 -36 -14 -32 -40 -40 C-44 -46 -42 -52 -36 -56 Z';
    s += G('wing', Q(wing, shade(b, 0.92)) + over(wing, 'vol') + strands('M-30 -48 q8 4 16 2 M-26 -42 q10 3 20 1 M-16 -56 q10 2 18 6', shade(b, 0.7)));
    const neck = 'M18 -58 C30 -80 24 -100 26 -110 C28 -122 40 -126 50 -122 C58 -118 58 -106 56 -100 C44 -96 42 -86 42 -56 Z';
    let hd = Q(neck, b) + over(neck, 'side') + over(neck, 'vol');
    hd += Q('M54 -114 L80 -106 C78 -100 66 -98 54 -100 Z', feet, 1.6) + Q('M52 -116 C52 -122 58 -122 58 -116 Z', shade(feet, 0.8), 1.2);
    hd += pEye(44, -112, 3.8, '#2A1A12');
    if (o.crown) hd += Q('M30 -122 L32 -142 L38 -130 L44 -144 L48 -130 L54 -140 L54 -120 C46 -124 38 -124 30 -122 Z', 'url(#ea-gold)', 1.6) + `<circle cx="43" cy="-128" r="2.6" fill="#D21F4A"/>`;
    s += G('head', hd);
    return G('body', s, 'style="--lk:.36"');
  }

  function hen(o) {
    o = o || {};
    const b = o.body || '#F4E2C4';
    let s = shadowSoft(36);
    s += G('limb leg-l', L('M-6 -22 v20', PO, 5.6) + L('M-6 -22 v20', '#E8A92B', 3.4)) + G('limb leg-r', L('M8 -22 v20', PO, 5.6) + L('M8 -22 v20', '#E8A92B', 3.4));
    const tail = 'M-30 -44 C-54 -74 -44 -90 -38 -90 C-34 -74 -26 -64 -22 -58 C-30 -82 -22 -94 -16 -92 C-14 -74 -14 -60 -12 -52 Z';
    s += G('tail', Q(tail, o.tail || '#B5502E') + over(tail, 'vol'));
    const body = 'M-32 -40 C-34 -14 -6 -16 0 -16 C26 -16 34 -26 32 -42 C30 -62 18 -70 8 -70 C-8 -62 -26 -56 -32 -40 Z';
    s += Q(body, b) + over(body, 'side') + over(body, 'vol');
    s += G('wing', Q('M-16 -46 C2 -56 18 -44 18 -38 C6 -26 -12 -28 -18 -34 Z', shade(b, 0.9)) + strands('M-12 -38 q10 2 20 -2 M-8 -44 q8 0 16 -2', shade(b, 0.7)));
    let hd = `<circle cx="18" cy="-72" r="14" fill="${b}"${ps(2)}/><circle cx="18" cy="-72" r="14" fill="url(#ea-face)"/>` + Q('M6 -84 C6 -94 14 -92 15 -88 C16 -96 24 -96 24 -88 C28 -94 34 -90 30 -82 Z', '#D8463E', 1.6);
    hd += Q('M31 -74 L43 -70 L31 -66 Z', '#E8A92B', 1.4) + `<ellipse cx="30" cy="-61" rx="3.6" ry="5" fill="#D8463E"/>` + pEye(22, -75, 3.4, '#5A2A14');
    s += G('head', hd);
    return G('body', s, 'style="--lk:.36"');
  }

  function snake(o) {
    o = o || {};
    const b = o.body || '#5FA35E', big = !!o.big, w = big ? 34 : 22;
    const d = big ? 'M-180 -18 C-140 -60 -100 20 -60 -16 S20 -60 64 -30' : 'M-120 -12 C-92 -40 -62 18 -32 -10 S26 -38 58 -18';
    let s = G('snake-body', L(d, PO, w + 3) + L(d, b, w) + L(d, shade(b, 1.45), w * 0.3, 'opacity=".5"') + `<path d="${d}" fill="none" stroke="url(#ea-mail)" stroke-width="${w}" opacity=".35"/>` +
      (big ? L(d, '#C8463E', 3, 'stroke-dasharray="2 14" transform="translate(0 -15)" opacity=".9"') : ''));
    const hx = big ? 84 : 72, hy = big ? -36 : -22, k = big ? 1.4 : 1;
    const head = `M${hx - 22 * k} ${hy} C${hx - 22 * k} ${hy - 18 * k} ${hx + 6 * k} ${hy - 22 * k} ${hx + 22 * k} ${hy - 8 * k} C${hx + 26 * k} ${hy - 2 * k} ${hx + 24 * k} ${hy + 10 * k} ${hx + 10 * k} ${hy + 12 * k} C${hx - 8 * k} ${hy + 14 * k} ${hx - 22 * k} ${hy + 10 * k} ${hx - 22 * k} ${hy} Z`;
    let hd = Q(head, b) + over(head, 'face');
    if (big) hd += Q(`M${hx - 20} ${hy - 20} L${hx - 26} ${hy - 50} L${hx - 8} ${hy - 26} Z M${hx} ${hy - 24} L${hx + 2} ${hy - 54} L${hx + 14} ${hy - 22} Z`, '#E9D7A0', 1.6) +
      Q(`M${hx - 30} ${hy - 6} l-14 -10 l4 14 Z`, shade(b, 0.7), 1.4);
    hd += pEye(hx + 4 * k, hy - 7 * k, 4.2 * k, '#E9B43C', 'evil');
    hd += thin(`M${hx + 22 * k} ${hy + 4} l14 4 l6 -6 M${hx + 36 * k} ${hy + 8} l6 6`, '#D8463E', 2.2);
    s += G('head', hd);
    return G('body', s);
  }

  // Mantis: four walking legs, two folded grasping forelegs, and a triangular head.
  function mantis() {
    const green = '#79AA42', light = '#B8D66F', dark = '#527B32';
    let s = G('mantis-leg', stick('M-29 -46 L-72 -31 L-82 -3 L-88 -1', dark, 3)) +
      G('mantis-leg', stick('M-2 -58 L-34 -24 L-26 -2 L-19 0', dark, 3));
    const abdomen = 'M3 -65 C-17 -68 -48 -59 -63 -44 C-52 -29 -17 -28 7 -46 Z';
    s += Q(abdomen, green) + over(abdomen, 'vol') +
      thin('M-51 -44 L-46 -35 M-37 -51 L-30 -32 M-23 -56 L-16 -35', dark, 1.3);
    const wing = 'M5 -63 C-16 -70 -42 -59 -60 -45 C-34 -43 -9 -49 5 -63 Z';
    s += G('wing mantis-wing', Q(wing, light, 1.8) + thin('M-55 -46 Q-22 -52 1 -62 M-35 -51 l-5 -6 M-20 -55 l-4 -7', dark, 1.1));
    s += G('mantis-foreleg', stick('M20 -88 L41 -64 L51 -82 L39 -72', dark, 5));
    const thorax = 'M-5 -55 C1 -71 9 -91 17 -103 L29 -98 C22 -83 18 -66 10 -50 Z';
    s += Q(thorax, green) + over(thorax, 'vol') + thin('M3 -59 L19 -94', light, 3);
    s += G('mantis-leg', stick('M-27 -37 L-61 -16 L-66 0 L-74 2', green, 3.5)) +
      G('mantis-leg', stick('M8 -52 L6 -20 L28 0 L36 1', green, 3.5));
    s += G('mantis-foreleg', stick('M12 -83 L30 -49 L57 -69 L38 -58', green, 6) +
      thin('M32 -53 l-2 -6 M39 -58 l-2 -5 M46 -63 l-2 -4', dark, 1.5));
    let head = thin('M16 -113 Q8 -134 -4 -144 M40 -117 Q54 -138 74 -143', dark, 1.7);
    const triangle = 'M8 -114 Q24 -121 43 -118 Q48 -111 39 -101 L25 -89 Q15 -95 8 -114 Z';
    head += Q(triangle, light, 2.2) + over(triangle, 'face') +
      E(11, -111, 7, 8, '#CDE886', 2) + E(43, -114, 7.5, 8.5, '#CDE886', 2) +
      eyes(13, 45, -112, 'normal', light, 3.2) + mouth(27, -98, 4.5);
    s += G('head', head);
    return G('body mantis', s);
  }

  function mosquito() {
    let s = G('wing', `<ellipse cx="-4" cy="-14" rx="13" ry="6" fill="#DDEBFA" opacity=".85"${ps(1.2)}/><ellipse cx="4" cy="-16" rx="11" ry="5" fill="#DDEBFA" opacity=".85"${ps(1.2)}/>`);
    s += Q('M-20 0 C-20 -6 10 -6 12 0 C10 6 -20 6 -20 0 Z', '#6A584C') + `<circle cx="14" cy="-2" r="5.5" fill="#6A584C"${ps(1.6)}/>` + thin('M19 0 l15 6', PO, 1.6);
    s += thin('M-8 4 l-8 14 M-2 4 l-2 16 M4 4 l6 14', PO, 1.4) + `<circle cx="16" cy="-4" r="1.6" fill="#fff"/>`;
    return G('body', s);
  }

  /* ---------- objects ---------- */
  function saqaPath() {
    return P('M-14 -2 C-20 -10 -10 -18 -4 -11 C0 -15 6 -15 9 -11 C15 -17 24 -9 17 -1 C23 6 14 15 8 9 C4 13 -2 13 -5 9 C-11 15 -21 6 -14 -2 Z', '#F6C445', 3) +
      L('M-6 -2 q4 4 10 0', '#B98A14', 2) + sparkle(14, -14, 6, '#fff');
  }

  // Бауырсақ: a puffy golden piece of fried dough with a cheerful face.
  function bauyrsaq() {
    const dough = '#E2A04A';
    const d = 'M-34 -36 C-36 -62 -18 -72 0 -70 C20 -72 38 -60 36 -36 C38 -12 20 0 0 -1 C-20 0 -36 -12 -34 -36 Z';
    let b = Q(d, dough) + `<path d="${d}" fill="url(#ea-face)"/>` + over(d, 'vol');
    b += `<path d="M-31 -22 C-20 -6 20 -6 31 -22 C25 -7 12 -1 0 -1 C-12 -1 -25 -7 -31 -22 Z" fill="#A85F1C" opacity=".55"/>`;
    b += thin('M-22 -60 C-8 -66 10 -66 22 -58', '#FBD99A', 3.2, 0.85) + thin('M-28 -46 C-30 -40 -30 -34 -28 -30', '#FBD99A', 2, 0.6);
    const r = rng(5);
    for (let i = 0; i < 14; i++) b += `<circle cx="${n1(-26 + r() * 52)}" cy="${n1(-62 + r() * 54)}" r="${n1(0.8 + r() * 1.4)}" fill="#B9742A" opacity=".55"/>`;
    b += `<ellipse cx="-17" cy="-28" rx="7" ry="4.5" fill="url(#ea-blush)"/><ellipse cx="17" cy="-28" rx="7" ry="4.5" fill="url(#ea-blush)"/>`;
    b += pBrows('n', -10, 10, -50, '#7A4214') + pEyes('round', -10, 10, -40, 6.4, dough, false) + pMouth('smile', 0, -25, 6.2, dough);
    return G('body', shadowSoft(36) + G('roller', b));
  }

  function shalqan(o) {
    o = o || {};
    let s = shadow(70);
    let leaves = P('M-4 -116 Q-40 -150 -36 -190 Q-10 -170 -2 -120 Z', '#5FA35E', 3) + P('M4 -116 Q30 -160 58 -176 Q50 -140 8 -116 Z', '#4F9A4E', 3) + P('M0 -116 Q-6 -170 14 -210 Q24 -170 6 -116 Z', '#6DB35E', 3);
    s += G('leaves', leaves);
    s += P('M-62 -58 Q-66 -112 0 -114 Q66 -112 62 -58 Q52 -10 4 0 Q-52 -10 -62 -58 Z', '#F4EFF6', 3.5);
    s += P('M-62 -62 Q-64 -112 0 -114 Q64 -112 62 -62 Q30 -84 0 -84 Q-30 -84 -62 -62 Z', '#9A5BB5', 0);
    s += L('M-44 -40 q8 4 16 0 M18 -30 q8 4 16 0 M-8 -18 q6 3 12 0', '#D8CDE0', 2.4);
    if (o.ground) s += P('M-120 -40 Q-80 -64 -40 -56 Q0 -44 40 -56 Q86 -66 120 -40 L120 4 L-120 4 Z', '#8A5A3B', 3) + L('M-90 -36 q6 -4 12 0 M40 -40 q6 -4 12 0 M-20 -30 q6 -4 12 0', '#6E4429', 2.4);
    return G('body', s);
  }

  function qazan() {
    let s = shadow(56) + G('steam', L('M-20 -80 q-12 -20 4 -36 q12 -16 -2 -34 M10 -84 q-10 -18 6 -32 q10 -14 -2 -30', '#FFFFFF', 6, 'opacity=".85"'));
    s += P('M-38 -10 l-6 12 M38 -10 l6 12', 'none', 4) + stick('M-38 -10 l-6 10 M38 -10 l6 10', '#2E2E3A', 4);
    s += P('M-48 -60 L48 -60 Q50 -12 0 -4 Q-50 -12 -48 -60 Z', '#3A3A48', 3.5) + E(0, -60, 50, 10, '#56566C', 3.5) + E(0, -60, 40, 6, '#E9C56E', 0);
    s += stick('M-50 -52 q-14 0 -14 -10 M50 -52 q14 0 14 -10', '#56566C', 4) + L('M-36 -30 Q0 -18 36 -30', '#56566C', 3);
    return G('body', s);
  }

  function toqpaq() {
    return G('body', shadow(30) + G('mallet', stick('M0 0 L0 -70', '#9A6A3A', 7) + P('M-22 -100 h44 v32 h-44 Z', '#B9824E', 3.5) + L('M-16 -90 h32 M-16 -80 h32', '#8A5A3B', 2)));
  }

  function sandyq() {
    let s = shadow(70);
    s += P('M-64 -76 C-64 -100 64 -100 64 -76 Z', '#8E1F49', 3.5) + P('M-64 -76 H64 V-4 H-64 Z', '#C8336A', 3.5);
    s += L('M-40 -94 V-4 M40 -94 V-4', '#F2C14E', 6);
    s += L('M0 -10 V-28 C0 -40 -12 -42 -14 -34 C-16 -26 -6 -24 -4 -30 M0 -28 C0 -40 12 -42 14 -34 C16 -26 6 -24 4 -30', '#F2C14E', 3);
    s += P('M-8 -84 h16 v18 h-16 Z', '#F2C14E', 2.6);
    return G('body', s);
  }

  function coat(o) {
    o = o || {};
    const fur = !!o.fur, col = o.col || (fur ? '#8B5A36' : '#9C7A52');
    let s = shadow(56);
    s += P('M-26 -120 H26 L54 -100 L72 -40 L54 -34 L42 -70 L44 0 H-44 L-42 -70 L-54 -34 L-72 -40 L-54 -100 Z', col, 3.5);
    if (fur) s += P('M-28 -122 Q0 -100 28 -122 L20 -100 Q0 -88 -20 -100 Z', '#F1E3C6', 3) + L('M-40 -4 H40', '#F1E3C6', 8);
    else s += P('M-30 -90 h16 v14 h-16 Z', '#5B8DC9', 2.4) + P('M12 -50 h16 v14 h-16 Z', '#C8336A', 2.4) + C(20, -96, 6, '#F0E6D2', 2) + C(-18, -36, 5, '#F0E6D2', 2);
    s += L('M0 -116 V0', shade(col, 0.65), 3);
    return G('body', s);
  }

  const simple = {
    et: () => G('body', shadow(30) + P('M-28 -10 Q-32 -36 -4 -38 Q26 -38 30 -16 Q26 0 0 0 Q-24 0 -28 -10 Z', '#D8636B', 3.2) + L('M-18 -24 Q0 -30 18 -20', '#F4C6C9', 4) + stick('M26 -20 l18 -6', '#F4EFE6', 5)),
    qaqpan: () => G('body', shadow(46) + P('M-44 -6 H44 V0 H-44 Z', '#6B6F7E', 3) + L('M-40 -6 Q-40 -40 0 -40 Q40 -40 40 -6', OL, 4) + L('M-30 -10 l6 -10 l6 10 l6 -10 l6 10 l6 -10 l6 10 l6 -10 l6 10 l6 -10 l6 10', '#C9D2E0', 3)),
    gauhar: () => G('body floaty', P('M-24 -40 L-12 -56 L12 -56 L24 -40 L0 -8 Z', '#6FC3F0', 3.2) + L('M-24 -40 H24 M-12 -56 L-6 -40 L0 -8 L6 -40 L12 -56', '#2F7BB8', 2) + sparkle(18, -60, 8, '#fff')),
    qumyra: () => G('body', shadow(34) + P('M-22 -4 Q-34 -40 -14 -58 L-14 -76 H14 V-58 Q34 -40 22 -4 Z', '#F2C14E', 3.2) + stick('M22 -56 Q40 -50 30 -30', '#F2C14E', 4) + L('M-18 -36 H18', '#C99A1E', 3) + sparkle(-6, -46, 6, '#fff')),
    okpe: () => G('body floaty', P('M-4 -20 Q-34 -24 -32 -50 Q-28 -70 -8 -60 Q-4 -46 -4 -20 Z M4 -20 Q34 -24 32 -50 Q28 -70 8 -60 Q4 -46 4 -20 Z', '#D8463E', 3.2) + L('M0 -60 V-76', '#B23A34', 5) + E(-18, -48, 5, 8, '#F08A84', 0)),
    kese: () => G('body', shadow(34) + P('M-34 -30 H34 Q34 -2 0 0 Q-34 -2 -34 -30 Z', '#FFFFFF', 3.2) + E(0, -30, 34, 7, '#FFFDF6', 3) + L('M-28 -18 H28', '#2F6FB5', 3)),
    meiz: () => G('body', shadow(34) + P('M-34 -24 H34 Q34 -2 0 0 Q-34 -2 -34 -24 Z', '#FFFFFF', 3.2) + C(-12, -28, 6, '#6B3A5B', 2) + C(2, -32, 6, '#7A4569', 2) + C(16, -28, 6, '#6B3A5B', 2) + C(-4, -24, 6, '#7A4569', 2)),
    zhumyrtqa: () => G('body', shadow(16) + E(0, -20, 15, 20, '#FFFBF2', 3) + E(-5, -28, 3, 5, '#fff', 0)),
    zhapyraq: () => G('body floaty', P('M-26 -10 Q-20 -46 24 -50 Q22 -10 -26 -10 Z', '#6DB35E', 3) + L('M-22 -14 Q0 -26 20 -46', '#3F8A42', 2.4)),
    shelek: () => G('body', shadow(30) + P('M-26 -46 H26 L20 0 H-20 Z', '#8DB8DE', 3.2) + E(0, -46, 26, 6, '#5FB3E0', 3) + L('M-26 -46 Q0 -84 26 -46', OL, 3)),
    dan: () => G('body', shadow(40) + P('M-40 0 Q-30 -40 0 -44 Q30 -40 40 0 Z', '#E8C766', 3.2) + C(-14, -20, 2.5, '#B98A14', 0) + C(6, -30, 2.5, '#B98A14', 0) + C(16, -12, 2.5, '#B98A14', 0) + C(-4, -10, 2.5, '#B98A14', 0)),
    altyn: () => G('body', shadow(44) + E(-14, -8, 18, 7, '#F2C14E', 3) + E(12, -10, 18, 7, '#F2C14E', 3) + E(0, -20, 18, 7, '#F6D06A', 3) + E(-4, -32, 18, 7, '#F2C14E', 3) + sparkle(18, -40, 8, '#fff')),
    saqa: () => G('body floaty', `<g transform="translate(0 -24) scale(1.6)">${saqaPath()}</g>`),
    poof: () => G('body', G('poof-cloud', fluffy([[-30, -40, 26], [0, -60, 32], [30, -40, 26], [0, -24, 28]], '#FFFFFF') + sparkle(-40, -80, 10, '#F6C445') + sparkle(44, -84, 8, '#F6C445'))),
    heart: () => G('body floaty', P('M0 -10 C-30 -30 -26 -60 -6 -56 C-2 -55 0 -52 0 -50 C0 -52 2 -55 6 -56 C26 -60 30 -30 0 -10 Z', '#E0457B', 3)),
    tau: () => G('body', P('M-110 0 L-40 -120 L-10 -90 L30 -150 L110 0 Z', '#8DA6C2', 3.5) + P('M30 -150 L12 -122 L24 -126 L32 -114 L42 -126 L50 -118 Z', '#FFFFFF', 2.6) + P('M-40 -120 L-54 -96 L-42 -100 L-34 -92 Z', '#FFFFFF', 2.4) + P('M-110 0 Q0 -30 110 0 Z', '#6DB35E', 3)),
    agash: () => G('body', shadow(70) + stick('M0 0 L0 -110 M0 -70 L-30 -100 M0 -84 L26 -112', '#7A5230', 10) + G('leaves', fluffy([[-40, -130, 40], [0, -160, 48], [42, -128, 40], [0, -110, 40]], '#5FA35E'))),
    'altyn-agash': () => G('body', shadow(70) + stick('M0 0 L0 -110 M0 -70 L-30 -100 M0 -84 L26 -112', '#B98A2A', 10) + G('leaves', fluffy([[-40, -130, 40], [0, -160, 48], [42, -128, 40], [0, -110, 40]], '#F2C14E'))),
    baiterek: () => G('body', shadow(80) + stick('M0 0 L0 -300', '#7A5230', 18) + G('leaves', fluffy([[0, -380, 54], [-36, -320, 46], [36, -320, 46], [-30, -250, 40], [30, -250, 40], [0, -290, 44]], '#3E8E5A'))),
    qamshy: () => G('body', stick('M0 0 L0 -40', '#7A5230', 5)),
    mountain: () => G('body', P('M-90 0 L-20 -110 L10 -80 L40 -130 L90 0 Z', '#8DA6C2', 3.5) + P('M40 -130 L24 -104 L36 -108 L44 -98 L54 -110 L60 -104 Z', '#FFFFFF', 2.4) + P('M-90 0 Q0 -22 90 0 Z', '#6DB35E', 3) + fluffy([[-40, -10, 12], [-10, -14, 10], [30, -10, 12]], '#4F9A4E')),
  };


  /* ---------- the cast ---------- */
  // Horses and camels are drawn small in their base files, so the cast scales them up to stand beside people.
  const HS = 1.22;
  const big = (svg, k) => `<g transform="scale(${k})">${svg}</g>`;
  function ride(horseOpts, humanOpts) {
    const B = BUILDS[humanOpts.build || 'man'], k = 0.8;
    return big(horse(horseOpts), HS) + `<g class="rider" transform="translate(-10 ${n1(-136 * HS - B.hem * k + 4)}) scale(${k})">${human(Object.assign({}, humanOpts, { seated: true }))}</g>`;
  }
  const SKIN = '#F2C29A', SKIN2 = '#E5AE82', SKIN3 = '#D49A6C';
  const TOSTIK = { build: 'hero', hat: 'dulyga', coat: '#2456A6', armor: true, boot: '#7A2A22', skin: SKIN, quiver: true };
  const KENDEBAI = { build: 'hero', hat: 'borik', hatCol: '#17775A', fur: '#6B4A33', uki: true, coat: '#8E4F25', leather: true, boot: '#5A321E', skin: SKIN2, mustache: '#3A2418', hair: '#2A1A12', quiver: true };
  const A = {
    // «Ер Төстік»
    tostik: () => human(Object.assign({ hold: 'bow' }, TOSTIK)),
    'tostik-ride': () => ride({ body: '#ECEAF2', mane: '#8E94AE', saddle: true, cloth: '#C8336A' }, TOSTIK),
    'tostik-bala': () => human({ build: 'kid', hat: 'skullcap', hatCol: '#1F4E9A', coat: '#2F6FB5', belt: '#C8336A', hold: 'bow', skin: SKIN }),
    shalkuiryk: () => big(horse({ body: '#ECEAF2', mane: '#8E94AE', saddle: true, cloth: '#C8336A' }), HS),
    ernazar: () => human({ build: 'old', hat: 'kalpak', beard: 'white', eyes: 'old', brows: '#FFFFFF', coat: '#5B3F86', skin: SKIN2, hold: 'staff' }),
    kenzhekei: () => human({ build: 'girl', hat: 'takiya', hatCol: '#1F5FAE', coat: '#1F5FAE', dressCol: '#FFFFFF', skin: SKIN }),
    zhalmauyz: () => human({ build: 'woman', hat: 'witch', skin: '#B9CC98', coat: '#3A2F4A', dressCol: '#55476B', trim: '#8F9A60', lace: '#7A7090', eyes: 'evil', mouth: 'fang', nose: 'hook', brows: '#5A5470' }),
    aga: () => human({ build: 'man', hat: 'tymaq', hatCol: '#5B3F86', coat: '#4F7F43', belt: '#C8541F', beard: 'stubble', skin: SKIN2, mustache: '#3A2418' }),
    aga2: () => human({ build: 'man', hat: 'borik', hatCol: '#8E1F2F', coat: '#3E62A0', belt: '#E9B43C', mustache: '#3A2418', skin: SKIN }),
    samuryq: samuryq,
    // «Керқұла атты Кендебай»
    kendebai: () => human(Object.assign({ hold: 'bow' }, KENDEBAI)),
    'kendebai-sword': () => human(Object.assign({ hold: 'sword' }, KENDEBAI)),
    'kendebai-bala': () => human({ build: 'kid', hat: 'borik', hatCol: '#17775A', fur: '#6B4A33', coat: '#8E4F25', belt: '#E07B2A', skin: SKIN2 }),
    'kendebai-ride': () => ride({ body: '#C27A45', mane: '#5A3220', saddle: true, cloth: '#1E8C5E' }, KENDEBAI),
    kerqula: () => big(horse({ body: '#C27A45', mane: '#5A3220', saddle: true, cloth: '#1E8C5E' }), HS),
    qulyn: () => big(horse({ body: '#C27A45', mane: '#5A3220' }), 0.7),
    'altyn-tai': () => big(horse({ body: '#F2D58C', mane: '#E7B23B' }), 0.85),
    qazanqap: () => human({ build: 'old', hat: 'kalpak', beard: 'white', eyes: 'old', brows: '#FFFFFF', coat: '#7A5A3A', trim: '#C9A86A', patches: true, skin: SKIN3 }),
    'qazanqap-kempir': () => human({ build: 'woman', hat: 'kimeshek', coat: '#6B3A5B', dressCol: '#8E6A9E', eyes: 'old', skin: SKIN3 }),
    mergenbai: () => human({ build: 'hero', hat: 'dulyga', coat: '#5E3F7A', armor: true, beard: 'black', mustache: '#2A1A14', hold: 'spear', skin: SKIN2 }),
    'qoishy-bala': () => human({ build: 'kid', hat: 'skullcap', hatCol: '#8E1F2F', coat: '#4F7F43', belt: '#E9B43C', hold: 'staff', skin: SKIN2 }),
    alyp: () => human({ build: 'hero', hat: 'skullcap', hatCol: '#5A3420', coat: '#4F7A3A', trim: '#C9B48A', belt: '#A8502A', mustache: '#2A1A14', beard: 'stubble', skin: SKIN3, patches: true }),
    khan: () => human({ build: 'fat', hat: 'crown', coat: '#7A1F3D', brocade: true, furCollar: '#F4EFE6', leather: true, beard: 'black', mustache: '#2A1A14', skin: SKIN }),
    'khan-qyzy': () => human({ build: 'girl', hat: 'takiya', hatCol: '#7A1F3D', coat: '#7A1F3D', dressCol: '#FCE7EE', skin: SKIN, braid: 104 }),
    dau: dau,
    // other tales
    qoishy: () => human({ build: 'man', hat: 'borik', hatCol: '#5A3A2A', fur: '#8A6A4A', coat: '#4F7F43', hold: 'staff', skin: SKIN3, mustache: '#3A2418' }),
    shal: () => human({ build: 'old', hat: 'kalpak', beard: 'white', eyes: 'old', brows: '#FFFFFF', coat: '#2F5F9E', skin: SKIN2, hold: 'staff' }),
    kempir: () => human({ build: 'woman', hat: 'kimeshek', coat: '#6B3A5B', dressCol: '#8E6A9E', eyes: 'old', skin: SKIN2 }),
    bala: () => human({ build: 'kid', hat: 'skullcap', hatCol: '#1D2748', coat: '#1E8C5E', belt: '#E07B2A', skin: SKIN }),
    'bala-saqa': () => human({ build: 'kid', hat: 'skullcap', hatCol: '#1D2748', coat: '#1E8C5E', belt: '#E07B2A', hold: 'saqa', skin: SKIN }),
    'bala-ride': () => ride({ body: '#B58A5E', mane: '#6B4A33', patches: true }, { build: 'kid', hat: 'skullcap', hatCol: '#1D2748', coat: '#1E8C5E', belt: '#E07B2A', skin: SKIN }),
    bai: () => human({ build: 'fat', hat: 'tymaq', hatCol: '#7A1F3D', fur: '#B98A5E', coat: '#4E3B7A', brocade: true, leather: true, beard: 'black', mustache: '#2A1A14', skin: SKIN }),
    zhylqyshy: () => human({ build: 'man', hat: 'tymaq', hatCol: '#4F7F43', coat: '#8A6A45', beard: 'grey', hold: 'staff', skin: SKIN3 }),
    tazsha: () => human({ build: 'man', hat: 'qaryn', coat: '#8A7A5A', trim: '#B9A57A', patches: true, eyes: 'sly', belt: '#7A4428', skin: SKIN2, mouth: 'grin' }),
    'oner-bai': () => human({ build: 'fat', hat: 'tymaq', hatCol: '#2B2140', fur: '#6B6F7E', coat: '#3A2F4A', brocade: true, leather: true, beard: 'black', eyes: 'evil', mouth: 'frown', skin: SKIN }),
    'bai-qyzy': () => human({ build: 'girl', hat: 'takiya', hatCol: '#C8336A', coat: '#1E8C5E', dressCol: '#FFF4D6', skin: SKIN }),
    zhaqsylyq: () => human({ build: 'man', hat: 'borik', hatCol: '#1F4E9A', fur: '#8A6A4A', coat: '#F1ECDF', trim: '#2F6FB5', belt: '#2F6FB5', skin: SKIN, mustache: '#3A2418' }),
    'zhaqsylyq-ride': () => ride({ body: '#8B5A36', mane: '#3A2A26', saddle: true }, { build: 'man', hat: 'borik', hatCol: '#1F4E9A', fur: '#8A6A4A', coat: '#F1ECDF', trim: '#2F6FB5', belt: '#2F6FB5', skin: SKIN }),
    zhamandyq: () => human({ build: 'man', hat: 'tymaq', hatCol: '#3A2F4A', fur: '#6B6F7E', coat: '#4A4458', trim: '#9AA36B', eyes: 'sly', mouth: 'frown', beard: 'goatee', beardCol: '#2E2420', skin: SKIN2 }),
    'zhamandyq-ride': () => ride({ body: '#8B5A36', mane: '#3A2A26', saddle: true }, { build: 'man', hat: 'tymaq', hatCol: '#3A2F4A', fur: '#6B6F7E', coat: '#4A4458', trim: '#9AA36B', eyes: 'sly', skin: SKIN2 }),
    aldar: () => human({ build: 'man', hat: 'tymaq', hatCol: '#C8336A', fur: '#A87A4E', coat: '#9C7A52', trim: '#C9B48A', patches: true, eyes: 'sly', mouth: 'grin', skin: SKIN2, beard: 'goatee', beardCol: '#2E2420' }),
    'aldar-ishik': () => human({ build: 'man', hat: 'tymaq', hatCol: '#C8336A', fur: '#A87A4E', coat: '#8B5A36', trim: '#F1E3C6', furCollar: '#F1E3C6', eyes: 'sly', mouth: 'grin', skin: SKIN2, beard: 'goatee', beardCol: '#2E2420' }),
    shygaibai: () => human({ build: 'fat', hat: 'tymaq', hatCol: '#2F6FB5', fur: '#E9DCC0', coat: '#8B5A36', furCollar: '#F1E3C6', leather: true, beard: 'black', mustache: '#2A1A14', skin: SKIN }),
    'shygaibai-ton': () => human({ build: 'fat', hat: 'tymaq', hatCol: '#2F6FB5', fur: '#E9DCC0', coat: '#9C7A52', trim: '#C9B48A', patches: true, beard: 'black', mustache: '#2A1A14', mouth: 'frown', skin: SKIN }),
    qozhanasyr: () => human({ build: 'old', hat: 'turban', beard: 'grey', coat: '#1E8C5E', eyes: 'happy', skin: SKIN2, mouth: 'grin' }),
    korshi: () => human({ build: 'man', hat: 'tymaq', hatCol: '#8E1F49', coat: '#5E4F72', mustache: '#2A1A14', skin: SKIN }),
    tolagai: () => human({ build: 'hero', hat: 'borik', hatCol: '#7A1F3D', fur: '#5A3A26', coat: '#9A5B2E', armor: true, mustache: '#2A1A14', skin: SKIN2 }),
    'tolagai-lift': () => human({ build: 'hero', hat: 'borik', hatCol: '#7A1F3D', fur: '#5A3A26', coat: '#9A5B2E', armor: true, mustache: '#2A1A14', armsUp: true, skin: SKIN2 }),
    ayaz: () => human({ build: 'man', hat: 'borik', hatCol: '#4F7F43', fur: '#8A6A4A', coat: '#8A7A5A', trim: '#C9B48A', patches: true, skin: SKIN2 }),
    'ayaz-bi': () => human({ build: 'man', hat: 'borik', hatCol: '#1F4E9A', fur: '#3A2A20', coat: '#1D2748', beard: 'goatee', beardCol: '#2A1A14', mustache: '#2A1A14', skin: SKIN2 }),
    'madan-khan': () => human({ build: 'fat', hat: 'crown', hatCol: '#1F4E9A', coat: '#7A1F3D', brocade: true, furCollar: '#F4EFE6', leather: true, beard: 'grey', mustache: '#BDB9C6', skin: SKIN }),
    uazir: () => human({ build: 'man', hat: 'turban', coat: '#5E4F72', beard: 'black', eyes: 'sly', skin: SKIN2 }),
    mendi: () => human({ build: 'girl', hat: 'takiya', hatCol: '#1E8C5E', coat: '#1E8C5E', dressCol: '#FFFFFF', skin: SKIN2 }),
    ata: () => human({ build: 'old', hat: 'borik', hatCol: '#1D3E6E', fur: '#4A3326', uki: false, beard: 'white', eyes: 'old', brows: '#FFFFFF', coat: '#17674B', trim: '#E9B43C', hold: 'dombra', skin: SKIN2 }),
    aje: () => human({ build: 'woman', hat: 'kimeshek', coat: '#2F5F9E', dressCol: '#C8336A', eyes: 'old', skin: SKIN2 }),
    nemere: () => human({ build: 'kid', dress: true, hat: 'takiya', hatCol: '#E9B43C', coat: '#C8336A', dressCol: '#FFFFFF', skin: SKIN, ukiN: 3, braid: 60 }),
    maqta: () => human({ build: 'girl', hat: 'takiya', hatCol: '#E0457B', coat: '#E0457B', dressCol: '#FFFFFF', skin: SKIN }),
    dukenshi: () => human({ build: 'fat', hat: 'tymaq', hatCol: '#1E8C5E', coat: '#C27A45', mustache: '#2A1A14', skin: SKIN2 }),
    qyz: () => human({ build: 'girl', hat: 'takiya', hatCol: '#2F6FB5', coat: '#E9B43C', dressCol: '#FFFFFF', skin: SKIN }),
    balalar: () => human({ build: 'kid', hat: 'skullcap', hatCol: '#1E8C5E', coat: '#E0457B', eyes: 'sly', mouth: 'grin', skin: SKIN2 }),
    aiaru: () => human({ build: 'girl', hat: 'takiya', hatCol: '#C8233F', coat: '#B8234F', dressCol: '#FFFFFF', skin: SKIN, braid: 100 }),
    // animals
    tulpar: () => big(horse({ body: '#F2D58C', mane: '#B98A14', saddle: true, cloth: '#C8336A' }), HS),
    tai: () => big(horse({ body: '#B58A5E', mane: '#6B4A33', patches: true }), 0.95),
    at: () => big(horse({ body: '#8B5A36', mane: '#3A2A26', saddle: true }), HS),
    zhylqy: () => big(horse({ body: '#A8683A', mane: '#4A2C1E' }), HS),
    kerbie: () => big(horse({ body: '#B9733F', mane: '#4A2C1E' }), HS),
    esek: () => horse({ body: '#9A9AA8', mane: '#55556A', longEars: true }),
    tuie: () => big(camel({}), 1.22),
    'quba-ingen': () => big(camel({ body: '#D8B98A' }), 1.22),
    siyr: () => big(cow({}), 1.1),
    eshki: () => goat({}),
    'altyn-bugy': () => goat({ body: '#C98A4A', spot: '#F3DDB0', antlers: '#F2C14E' }),
    laq: () => goat({ kid: true, body: '#F6F2EA', spot: '#CDB892' }),
    qoi: () => sheep({}),
    toqty: () => sheep({ wool: '#EFE6D6' }),
    tobet: () => canine({ kind: 'dog', body: '#B07A4A', belly: '#EBD3B0', paw: '#6B4A33' }),
    kushik: () => big(canine({ kind: 'dog', body: '#E0B07A', belly: '#FFF2DC', paw: '#9A6A3A' }), 0.7),
    qasqyr: () => canine({ kind: 'wolf', body: '#8E97A8', belly: '#DDE1E8', paw: '#5C6478' }),
    tulki: () => canine({ kind: 'fox', body: '#E8792B', belly: '#FFF4E6', paw: '#3B2A24' }),
    ayu: () => big(canine({ kind: 'bear', body: '#8A5A3B', belly: '#C9A07A', paw: '#5A3A28' }), 1.15),
    arystan: () => big(canine({ kind: 'lion', body: '#D9A04A', belly: '#F4DDA8', paw: '#A6582A', mane: '#A6582A' }), 1.15),
    qoyan: () => big(hare({}), 0.8),
    mysyq: () => big(cat({}), 0.65),
    'mysyq-qyiryqsyz': () => big(cat({ tail: false }), 0.65),
    tyshqan: () => big(mouse({}), 0.8),
    'tyshqan-zhyl': () => big(mouse({ glow: true }), 1),
    qaz: () => big(goose({}), 0.85),
    qazbai: () => goose({ crown: true }),
    'qaz-ush': () => bird({ back: '#FFFFFF', belly: '#F2F2F2', head: '#FFFFFF', beak: '#F08A24', beakLen: 14, tail: 'whole' }),
    'altyn-qaz': () => bird({ back: '#F2C14E', belly: '#FFF1C7', head: '#FFFFFF', beak: '#F08A24', beakLen: 14, tail: 'whole' }),
    targaq: () => bird({ back: '#9A7A52', belly: '#EFE3C8', head: '#7A6A5A', beakLen: 10 }),
    qarlygash: () => bird({ back: '#22306A', belly: '#FFFFFF', throat: '#D8463E', tail: 'fork' }),
    'qarlygash-butin': () => bird({ back: '#22306A', belly: '#FFFFFF', throat: '#D8463E', tail: 'whole' }),
    dauit: mantis,
    torgai: () => bird({ back: '#8A6342', belly: '#E9D9BE', head: '#7A5638' }),
    uirek: () => bird({ back: '#6B8A5A', belly: '#D9CBB0', head: '#2E6B46', beak: '#E8B32B', flatBeak: true }),
    qarga: () => bird({ back: '#2B2B33', belly: '#4A4A55', beakLen: 12 }),
    tauyq: () => hen({}),
    zhylan: () => snake({}),
    aidahar: () => snake({ big: true, body: '#4F8A5A' }),
    masa: () => mosquito(),
    // things
    bauyrsaq: bauyrsaq,
    shalqan: () => shalqan({ ground: true }),
    'shalqan-out': () => shalqan({}),
    qazan: qazan,
    toqpaq: toqpaq,
    sandyq: sandyq,
    ishik: () => coat({ fur: true }),
    ton: () => coat({}),
  };
  Object.keys(simple).forEach((k) => { A[k] = simple[k]; });
  A.kebis = () => G('body floaty', P('M-30 -10 Q-34 -34 -8 -36 L20 -36 Q36 -30 34 -14 Q40 -6 30 0 L-26 0 Q-34 -2 -30 -10 Z', '#F2C14E', 3) + L('M-20 -24 q8 -6 16 0 q8 -6 16 0', '#B98A14', 2.4) + sparkle(30, -40, 8, '#fff'));
  A.egeu = () => G('body floaty', stick('M-30 0 L30 -20', '#9AA6BD', 6) + P('M26 -26 L44 -24 L30 -14 Z', '#C9D2E0', 2.4) + sparkle(-24, -18, 7, '#F6C445'));
  A.syrga = () => G('body floaty', C(0, -20, 12, 'none', 0) + L('M0 -44 v10', '#E7B23B', 3) + C(0, -22, 12, '#F2C14E', 3) + C(0, -22, 5, '#C8336A', 2) + sparkle(14, -36, 6, '#fff'));
  A.orme = () => G('body', shadow(70) + P('M-80 -6 L80 -6 L70 -40 L-70 -40 Z', '#E8D3A8', 3) + L('M-64 -36 L-74 -10 M-40 -36 L-46 -10 M-16 -36 L-18 -10 M8 -36 L8 -10 M32 -36 L36 -10 M56 -36 L64 -10', '#C8336A', 3) + L('M-70 -26 H70 M-74 -16 H74', '#1E8C5E', 3));

  // Approximate drawn height (scene units at scale 1) — used for speech bubbles and portraits.
  const H = {
    default: 300, hero: 330, tostik: 345, 'tostik-ride': 400, 'kendebai-ride': 380, 'bala-ride': 320, 'zhaqsylyq-ride': 380, 'zhamandyq-ride': 380,
    kendebai: 320, 'kendebai-sword': 320, mergenbai: 345, alyp: 320, tolagai: 320, 'tolagai-lift': 360, khan: 345, 'madan-khan': 345, dau: 330,
    shal: 300, ernazar: 300, qazanqap: 300, ata: 300, qozhanasyr: 290, kempir: 260, 'qazanqap-kempir': 260, aje: 260, zhalmauyz: 290,
    kenzhekei: 300, 'khan-qyzy': 300, 'bai-qyzy': 300, mendi: 300, maqta: 300, qyz: 300, aiaru: 300,
    bala: 215, 'bala-saqa': 215, 'tostik-bala': 215, 'kendebai-bala': 225, 'qoishy-bala': 215, balalar: 215, nemere: 240,
    shalkuiryk: 285, kerqula: 285, tulpar: 285, at: 285, zhylqy: 285, kerbie: 285, tai: 220, qulyn: 165, 'altyn-tai': 200, esek: 250,
    tuie: 300, 'quba-ingen': 300, siyr: 190, eshki: 150, 'altyn-bugy': 175, 'altyn-agash': 230, laq: 130, qoi: 110, toqty: 110, tobet: 130, kushik: 95, qasqyr: 130, tulki: 130, ayu: 175, arystan: 175,
    qoyan: 115, mysyq: 85, 'mysyq-qyiryqsyz': 85, tyshqan: 45, 'tyshqan-zhyl': 56, qaz: 115, qazbai: 150, 'qaz-ush': 70, 'altyn-qaz': 70, targaq: 70, qarlygash: 70, 'qarlygash-butin': 70,
    dauit: 146, torgai: 70, uirek: 70, qarga: 70, samuryq: 200, tauyq: 90, zhylan: 70, aidahar: 110, masa: 40, bauyrsaq: 80, shalqan: 210, 'shalqan-out': 210,
    qazan: 70, toqpaq: 100, sandyq: 100, ishik: 130, ton: 130, baiterek: 440, agash: 210, tau: 150, mountain: 130, kebis: 50, egeu: 40, syrga: 50, orme: 50,
  };

  // Width and horizontal centre of each drawing, so portraits frame it snugly.
  const WD = {};
  const setWD = (keys, w, cx) => keys.split(' ').forEach((k) => { WD[k] = [w, cx]; });
  setWD('shalkuiryk kerqula tulpar at zhylqy kerbie', 390, 20); setWD('tai altyn-tai', 300, 16); setWD('qulyn', 220, 12); setWD('esek', 330, 16);
  setWD('tostik-ride kendebai-ride bala-ride zhaqsylyq-ride zhamandyq-ride', 400, 20);
  setWD('tuie quba-ingen', 420, 50); setWD('siyr', 300, 10); setWD('eshki laq', 200, 22); setWD('qoi toqty', 170, 10);
  setWD('tobet qasqyr tulki', 260, 0); setWD('kushik', 190, 0); setWD('ayu arystan', 300, 16);
  setWD('qoyan', 120, 2); setWD('mysyq mysyq-qyiryqsyz', 110, 8); setWD('tyshqan', 110, -4);
  setWD('qaz', 140, 10); setWD('qazbai', 160, 12); setWD('tauyq', 120, 0); setWD('samuryq', 480, -40);
  setWD('dauit', 190, -6);
  setWD('qarlygash qarlygash-butin torgai uirek qarga qaz-ush altyn-qaz targaq', 190, -8); setWD('masa', 90, 6);
  setWD('zhylan', 270, -10); setWD('aidahar', 360, -30); setWD('dau', 260, 0);
  setWD('bauyrsaq', 110, 0); setWD('qazan', 150, 0); setWD('toqpaq', 90, 0); setWD('sandyq', 160, 0);
  setWD('ishik ton', 170, 0); setWD('shalqan shalqan-out', 250, 0); setWD('baiterek', 250, 0); setWD('agash', 210, 0);
  setWD('et kese meiz zhumyrtqa zhapyraq shelek dan altyn saqa gauhar qumyra okpe heart qaqpan kebis egeu syrga', 120, 0); setWD('orme', 200, 0);
  setWD('tostik mergenbai kendebai kendebai-sword alyp tolagai khan madan-khan', 240, 8);

  /* ---------- backgrounds: layered for parallax (sky, far, mid, near, front) ---------- */
  const PAL = {
    day: { sky: ['#5DB6EC', '#A6DAF6', '#EAF7FB'], sun: '#FFE58A', far: ['#9CB6DD', '#C9D9EF'], h1: ['#AEDA8A', '#8CC56F'], h2: ['#7CC266', '#5EA552'], h3: ['#62AC56', '#3F8A42'], grass: '#2F7A3A', path: '#EAD7A0', water: ['#5FB3E0', '#3E8FC7'], cloud: '#FFFFFF', haze: '#E8F6FD' },
    morning: { sky: ['#78BDEB', '#BFE2F4', '#FFE7BF'], sun: '#FFD976', far: ['#A8B4DA', '#D8D3E6'], h1: ['#BCD889', '#98C46F'], h2: ['#86BE62', '#66A453'], h3: ['#6BAA55', '#46873F'], grass: '#356F35', path: '#EDD39A', water: ['#79BEE0', '#4E98C8'], cloud: '#FFF6EA', haze: '#FFF1DD' },
    evening: { sky: ['#5E4F9E', '#E9806A', '#FCD49B'], sun: '#FFB65C', far: ['#8D6E9E', '#C79AA8'], h1: ['#B7B26E', '#93995A'], h2: ['#8C9852', '#6E7D44'], h3: ['#6F8440', '#4D6230'], grass: '#3D5226', path: '#E2B77E', water: ['#E39A7E', '#B4677E'], cloud: '#FFD9C7', haze: '#F7C9A8' },
    dusk: { sky: ['#231B57', '#8E4B86', '#F2A15C'], sun: '#FFB45A', far: ['#4C3E7E', '#7E5D93'], h1: ['#5D6A6E', '#46545E'], h2: ['#3F5258', '#2F4249'], h3: ['#2E4A45', '#1E3532'], grass: '#16302A', path: '#8D7A72', water: ['#6E5C9A', '#45386E'], cloud: '#C98CA8', haze: '#B77A9A' },
    night: { sky: ['#08112F', '#182A60', '#2E4382'], sun: '#F9E7A6', far: ['#22305F', '#2E3D70'], h1: ['#2B4E5D', '#21414E'], h2: ['#213F4C', '#183341'], h3: ['#1B3A44', '#112831'], grass: '#0E2128', path: '#3E4E60', water: ['#28477A', '#1A3160'], cloud: '#43548A', haze: '#2A3A70' },
    winter: { sky: ['#8DB8E4', '#C9DEF3', '#F2F7FC'], sun: '#FFF3C2', far: ['#B4C8E6', '#DCE6F4'], h1: ['#F4F8FD', '#E3ECF7'], h2: ['#E8F0FA', '#D4E1F1'], h3: ['#EEF4FB', '#CCDAEC'], grass: '#A9BED6', path: '#FFFFFF', water: ['#9CC4EA', '#7AA8D8'], cloud: '#FFFFFF', haze: '#F2F7FC' },
  };

  const stopC = (c) => (c.length === 9 ? `stop-color="${c.slice(0, 7)}" stop-opacity="${(parseInt(c.slice(7), 16) / 255).toFixed(2)}"` : `stop-color="${c}"`);
  const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${(i / (stops.length - 1)).toFixed(2)}" ${stopC(c)}/>`).join('')}</linearGradient>`;
  const rg = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a == null ? 1 : a}"/>`).join('')}</radialGradient>`;

  function yurt(x, y, sc, door, felt) {
    felt = felt || '#FFF8EC';
    let s = P('M-120 0 V-72 H120 V0 Z', shade(felt, 0.97), 3);
    s += L('M-110 -64 L-80 -6 M-80 -64 L-50 -6 M-50 -64 L-20 -6 M20 -64 L50 -6 M50 -64 L80 -6 M80 -64 L110 -6 M-80 -64 L-110 -6 M-50 -64 L-80 -6 M-20 -64 L-50 -6 M50 -64 L20 -6 M80 -64 L50 -6 M110 -64 L80 -6', '#E2CCA2', 2);
    s += P('M60 -72 H120 V0 H70 Z', '#000', 0, 'opacity=".06"');
    s += P('M-134 -66 C-112 -178 112 -178 134 -66 Z', felt, 3);
    s += P('M20 -160 C80 -150 118 -110 134 -66 L40 -66 Z', '#000', 0, 'opacity=".06"');
    s += L('M0 -152 L-74 -70 M0 -152 L-34 -70 M0 -152 L34 -70 M0 -152 L74 -70', '#E2CCA2', 2.4);
    s += P('M-124 -82 H124 V-62 H-124 Z', '#C8336A', 3);
    s += L('M-120 -67 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10', '#F6C445', 2.2);
    s += E(0, -152, 30, 8, '#D9A441', 3) + L('M-22 -152 H22 M-14 -158 L14 -146 M14 -158 L-14 -146', '#9A6A3A', 2);
    s += P('M-28 0 V-48 Q-28 -62 0 -62 Q28 -62 28 -48 V0 Z', door || '#C8336A', 3);
    s += L('M0 -6 V-22 C0 -32 -9 -34 -11 -28 C-13 -22 -5 -20 -3 -24 M0 -22 C0 -32 9 -34 11 -28 C13 -22 5 -20 3 -24', '#F6C445', 2.4);
    s += `<g class="smoke">${L('M6 -162 q-12 -22 4 -38 q14 -20 -2 -40', '#FFFFFF', 8, 'opacity=".5"')}</g>`;
    return `<g transform="translate(${x} ${y}) scale(${sc})">${s}</g>`;
  }
  function tree(x, y, sc, col) {
    return `<g transform="translate(${x} ${y}) scale(${sc})">${stick('M0 0 L0 -90 M0 -60 L-26 -88', '#7A5230', 12)}<g class="sway">${fluffy([[-36, -112, 36], [0, -140, 44], [38, -110, 36], [0, -96, 36]], col)}${C(-14, -130, 14, shade(col, 1.25), 0, 'opacity=".6"')}</g></g>`;
  }
  function poplar(x, y, sc, col) {
    return `<g transform="translate(${x} ${y}) scale(${sc})">${stick('M0 0 L0 -60', '#7A5230', 9)}<g class="sway">${P('M0 -230 C30 -170 30 -80 0 -50 C-30 -80 -30 -170 0 -230 Z', col, 3)}${L('M0 -210 C14 -160 14 -90 0 -66', shade(col, 1.3), 4)}</g></g>`;
  }
  function birch(x, y, sc) {
    return `<g transform="translate(${x} ${y}) scale(${sc})">${stick('M0 0 L0 -150', '#F4F1EA', 10)}${L('M-4 -30 h6 M2 -62 h-6 M-3 -96 h7 M2 -126 h-6', '#3A2419', 3)}<g class="sway">${fluffy([[-30, -150, 30], [8, -176, 36], [34, -146, 28]], '#9ACD5F')}</g></g>`;
  }
  function fir(x, y, sc, col, snow) {
    let s = stick('M0 0 V-24', '#6B4A33', 10) + P('M-56 -20 L0 -150 L56 -20 Z', col, 3) + P('M-46 -70 L0 -170 L46 -70 Z', shade(col, 1.15), 3);
    if (snow) s += P('M-24 -130 L0 -170 L24 -130 Q12 -124 0 -132 Q-12 -124 -24 -130 Z', '#FFFFFF', 2.4) + P('M-40 -60 L-30 -74 Q-10 -66 0 -74 Q14 -66 34 -76 L44 -62 Q20 -56 0 -62 Q-20 -54 -40 -60 Z', '#FFFFFF', 2.4);
    return `<g transform="translate(${x} ${y}) scale(${sc})">${s}</g>`;
  }
  function tulips(r, n, yMin, yMax, tod, scale) {
    if (tod === 'night' || tod === 'winter') return '';
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = -200 + r() * 2000, y = yMin + r() * (yMax - yMin), col = ['#E0457B', '#F6C445', '#D8463E', '#FFFFFF', '#F08A24'][Math.floor(r() * 5)], k = (scale || 1) * (0.8 + r() * 0.5);
      s += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})">${L('M0 0 v20', '#2F7A3A', 3)}${P('M0 14 C-7 10 -10 4 -10 0 C-5 2 -2 7 0 12', '#2F7A3A', 0)}${P('M-7 0 C-7 -10 -3 -13 0 -8 C3 -13 7 -10 7 0 C7 6 -7 6 -7 0 Z', col, 1.8)}</g>`;
    }
    return s;
  }
  function mixC(a, b, t) {
    const ca = parseInt(a.slice(1, 7), 16), cb = parseInt(b.slice(1, 7), 16);
    return '#' + [16, 8, 0].map((s) => { const x = (ca >> s) & 255, y = (cb >> s) & 255; return Math.round(x + (y - x) * t).toString(16).padStart(2, '0'); }).join('');
  }
  // Smooth line through points (Catmull-Rom as cubic Béziers); `bottom` closes it into a filled shape.
  function curve(pts) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${n1(p1[0] + (p2[0] - p0[0]) / 6)} ${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)} ${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])} ${n1(p2[1])}`;
    }
    return d;
  }
  const closeDown = (pts, bottom) => curve(pts) + ` L${pts[pts.length - 1][0]} ${bottom} L${pts[0][0]} ${bottom} Z`;
  // Peaks and saddles across the stage: peak heights yHi..yLo, saddles a bit lower.
  function range(r, step, yPeak, yVar, drop) {
    const pts = [];
    for (let x = -560, i = 0; x < 2200; x += step * (0.75 + r() * 0.5), i++) pts.push([n1(x), n1(i % 2 ? yPeak + drop + r() * yVar * 0.6 : yPeak + r() * yVar)]);
    return pts;
  }

  // Wide cumulus with a shaded belly and a sunlit crown; dur = drift seconds.
  function softCloud(x, y, s, fill, dur) {
    const circles = [[-92, 4, 34], [-52, -20, 46], [-6, -38, 56], [44, -22, 46], [86, 2, 34], [-30, 10, 40], [30, 10, 40]];
    const blob = circles.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('');
    const crown = [[-52, -30, 30], [-8, -50, 34], [40, -32, 28]].map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('');
    return `<g class="drift" style="animation-duration:${dur}s"><g transform="translate(${x} ${y}) scale(${s})"><g fill="${fill}">${blob}</g>` +
      `<g fill="url(#ea-cloudsh)">${blob}</g><g fill="#FFFFFF" opacity=".35">${crown}</g></g></g>`;
  }
  // Thin high streaks (cirrus) for depth in the upper sky.
  const cirrus = (x, y, w, col, op) => `<path d="M${x} ${y} q${w * 0.3} -${w * 0.06} ${w * 0.6} -${w * 0.02} t${w * 0.4} -${w * 0.03}" fill="none" stroke="${col}" stroke-width="${n1(w * 0.03)}" stroke-linecap="round" opacity="${op}"/>`;

  function grassTufts(r, n, y0, y1, col) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = (-200 + r() * 2000).toFixed(0), y = (y0 + r() * (y1 - y0)).toFixed(0);
      s += L(`M${x} ${y} q-4 -14 -10 -18 M${x} ${y} q0 -16 2 -22 M${x} ${y} q4 -12 10 -16`, col, 3, 'opacity=".75"');
    }
    return s;
  }
  // Feather grass (қау / селеу): silvery plumes bending with the wind.
  function featherGrass(r, n, y0, y1, col, k) {
    let s = '<g class="sway-soft">';
    for (let i = 0; i < n; i++) {
      const x = -200 + r() * 2000, y = y0 + r() * (y1 - y0), sc = (k || 1) * (0.6 + ((y - y0) / Math.max(1, y1 - y0)) * 0.8) * (0.8 + r() * 0.4);
      let g = '';
      for (let j = 0; j < 5; j++) { const h = 40 + r() * 34, b = 10 + r() * 26; g += `M0 0 q${n1(b * 0.2)} -${n1(h * 0.6)} ${n1(b)} -${n1(h)}`; }
      s += `<path transform="translate(${n1(x)} ${n1(y)}) scale(${n1(sc)})" d="${g}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>`;
    }
    return s + '</g>';
  }
  // Rounded boulders with a lit top and a contact shadow.
  function stone(x, y, w, col) {
    const h = w * 0.55;
    return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="2" rx="${n1(w * 0.62)}" ry="${n1(w * 0.12)}" fill="url(#ea-shad)"/>` +
      Q(`M-${w / 2} 0 C-${w / 2} -${h * 0.7} -${w * 0.2} -${h} ${w * 0.08} -${h} C${w * 0.38} -${h} ${w / 2} -${h * 0.55} ${w / 2} 0 Z`, col, 2) +
      `<path d="M-${w / 2} 0 C-${w / 2} -${h * 0.7} -${w * 0.2} -${h} ${w * 0.08} -${h} C${w * 0.38} -${h} ${w / 2} -${h * 0.55} ${w / 2} 0 Z" fill="url(#ea-vol)"/>` +
      thin(`M-${n1(w * 0.28)} -${n1(h * 0.78)} C-${n1(w * 0.1)} -${n1(h * 0.96)} ${n1(w * 0.14)} -${n1(h * 0.98)} ${n1(w * 0.3)} -${n1(h * 0.8)}`, '#FFFFFF', 2.2, 0.35) + '</g>';
  }
  function frontGrass(p, tod) {
    const col = shade(p.h3[1], 0.68), col2 = shade(p.h3[1], 0.56);
    let s = P('M-300 900 Q-220 800 -150 846 Q-100 770 -30 836 Q20 760 90 842 Q140 800 210 870 Q240 880 280 900 Z', col2, 0);
    s += P('M-300 900 Q-200 830 -110 862 Q-50 812 30 858 Q90 820 170 880 L200 900 Z', col, 0);
    s += P('M1380 900 Q1430 806 1500 846 Q1560 770 1640 838 Q1720 790 1800 860 L1900 900 Z', col2, 0);
    s += P('M1420 900 Q1480 836 1540 864 Q1600 820 1680 866 L1760 900 Z', col, 0);
    s += stone(1480, 900, 150, mixC(p.far[0], '#8A8478', 0.6));
    if (tod !== 'night' && tod !== 'winter') s += tulips(rng(7), 6, 860, 890, tod, 1.6).replace(/translate\((-?\d+)/g, (m, x) => `translate(${+x < 800 ? Math.min(+x, 200) - 120 : Math.max(+x, 1400) + 80}`);
    s += featherGrass(rng(12), 9, 870, 900, mixC(p.h3[0], '#FFFFFF', 0.55), 2.2).replace(/translate\((-?[\d.]+)/g, (m, x) => `translate(${+x < 800 ? Math.min(+x, 180) - 140 : Math.max(+x, 1420) + 60}`);
    return s;
  }

  // Mountain range: valleys and peaks joined by concave flanks, so the peaks stay sharp.
  function peaksOf(r, step, yPeak, yVar, drop) {
    const pts = [];
    for (let x = -600, i = 0; x < 2300; i++) { pts.push([n1(x), n1(i % 2 ? yPeak + drop + r() * yVar * 0.5 : yPeak + r() * yVar)]); x += step * (0.7 + r() * 0.6); }
    return pts;
  }
  function flank(a, b) { // concave slope from a to b (gentle near the valley, steep near the peak)
    const peakIsB = b[1] < a[1], v = peakIsB ? a : b, pk = peakIsB ? b : a;
    const cx = n1(v[0] + (pk[0] - v[0]) * 0.62), cy = n1(v[1] - (v[1] - pk[1]) * 0.18);
    return ` Q${cx} ${cy} ${b[0]} ${b[1]}`;
  }
  const massif = (pts, bottom) => `M${pts[0][0]} ${bottom} L${pts[0][0]} ${pts[0][1]}` + pts.slice(1).map((q, i) => flank(pts[i], q)).join('') + ` L${pts[pts.length - 1][0]} ${bottom} Z`;
  function snowCaps(pts, depth, op) {
    let s = '';
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i]; if (pts[i - 1][1] < y) continue; // only peaks
      const dl = Math.min(depth, (pts[i - 1][1] - y) * 0.4), dr = Math.min(depth, (pts[i + 1][1] - y) * 0.4);
      const lx = n1(x - (x - pts[i - 1][0]) * 0.16), rx = n1(x + (pts[i + 1][0] - x) * 0.16);
      s += `<path d="M${x} ${y} L${lx} ${n1(y + dl)} L${n1(x - (x - lx) * 0.5)} ${n1(y + dl * 0.7)} L${n1(x - 6)} ${n1(y + dl)} L${n1(x + 8)} ${n1(y + dr * 0.8)} L${n1((x + rx) / 2)} ${n1(y + dr)} L${rx} ${n1(y + dr * 0.9)} Z" fill="#FFFFFF" opacity="${op}"/>`;
    }
    return s;
  }
  function shadeFaces(pts, col, op) { // the side of each peak away from the light (left)
    let s = '';
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i]; if (pts[i - 1][1] < y) continue;
      s += `<path d="M${x} ${y}${flank(pts[i], pts[i - 1])} L${n1(x + (pts[i - 1][0] - x) * 0.15)} ${pts[i - 1][1]} Q${n1(x - 6)} ${n1((y + pts[i - 1][1]) / 2)} ${x} ${y} Z" fill="${col}" opacity="${op}"/>`;
    }
    return s;
  }
  // Two ranges fading into the air: the far one paler and bluer, both with snow caps.
  function mountainsFar(p, id, snowy) {
    const r = rng(4242);
    const back = peaksOf(r, 170, 236, 90, 150), front = peaksOf(r, 230, 330, 80, 140);
    const backCol = mixC(mixC(p.far[1], p.haze, 0.45), p.sky[1], 0.3);
    let s = `<path d="${massif(back, 760)}" fill="${backCol}"/>` + shadeFaces(back, '#2A3560', 0.08);
    if (snowy !== false) s += snowCaps(back, 46, 0.6);
    s += `<path d="${massif(front, 760)}" fill="url(#${id}fa)"/>` + shadeFaces(front, '#1C2340', 0.14);
    if (snowy !== false) s += snowCaps(front, 60, 0.9);
    s += `<rect x="-600" y="470" width="2800" height="260" fill="url(#${id}hz)"/>`;
    return s;
  }
  function hillsMid(p, id) {
    const r = rng(777);
    const h1 = [[-560, 640], [-200, 590], [200, 612], [560, 588], [900, 622], [1240, 576], [1600, 600], [2000, 590], [2200, 600]].map(([x, y]) => [x, y + n1(r() * 12)]);
    const h2 = [[-560, 690], [-120, 664], [300, 680], [700, 668], [1100, 684], [1500, 662], [1900, 680], [2200, 672]].map(([x, y]) => [x, y + n1(r() * 10)]);
    const lit = mixC(p.sun, '#FFFFFF', 0.4);
    return `<path d="${closeDown(h1, 1000)}" fill="url(#${id}h1)"/>` + `<path d="${curve(h1)}" fill="none" stroke="${lit}" stroke-width="3" opacity=".35"/>` +
      `<path d="${closeDown(h2, 1000)}" fill="url(#${id}h2)"/>` + `<path d="${curve(h2)}" fill="none" stroke="${lit}" stroke-width="2.4" opacity=".3"/>`;
  }
  function groundNear(p, id) {
    const g = [[-560, 736], [-100, 712], [400, 726], [800, 716], [1200, 708], [1600, 724], [2200, 712]];
    return `<path d="${closeDown(g, 1100)}" fill="url(#${id}h3)"/>` + `<path d="${curve(g)}" fill="none" stroke="${mixC(p.sun, '#FFFFFF', 0.5)}" stroke-width="2" opacity=".28"/>`;
  }

  const BG = {
    steppe: (p, tod, r, id) => ({
      far: mountainsFar(p, id),
      mid: hillsMid(p, id) + poplar(1480, 690, 0.6, shade(p.h2[1], 0.9)) + poplar(1530, 696, 0.45, shade(p.h2[1], 0.85)),
      near: groundNear(p, id) + L('M720 1000 C770 860 840 800 990 760 C1090 734 1170 726 1260 722', p.path, 46, 'opacity=".85"') + featherGrass(r, 26, 724, 760, mixC(p.h3[0], '#FFFFFF', 0.5), 0.8) +
        stone(260, 752, 70, mixC(p.far[0], '#8A8478', 0.6)) + stone(1340, 742, 44, mixC(p.far[0], '#8A8478', 0.6)) + tulips(r, 22, 740, 890, tod) + grassTufts(r, 40, 740, 900, p.grass) + featherGrass(r, 18, 800, 900, mixC(p.h3[0], '#FFFFFF', 0.45), 1.2),
      front: frontGrass(p, tod),
    }),
    aul: (p, tod, r, id) => ({
      far: mountainsFar(p, id),
      mid: hillsMid(p, id) + yurt(860, 664, 0.55, '#2F6FB5') + yurt(1080, 672, 0.42, '#1E8C5E'),
      near: groundNear(p, id) + yurt(1270, 736, 1.0, '#C8336A') + yurt(300, 742, 0.85, '#1E8C5E') + stick('M520 742 V664 M690 738 V660', '#7A5230', 7) + L('M520 674 Q605 692 690 670', OL, 2.4) + tulips(r, 20, 760, 890, tod) + grassTufts(r, 30, 750, 900, p.grass),
      front: frontGrass(p, tod),
    }),
    forest: (p, tod, r, id) => {
      let far = mountainsFar(p, id, false), mid = hillsMid(p, id), near = groundNear(p, id);
      for (let i = 0; i < 12; i++) far += fir(-200 + i * 180 + r() * 40, 640, 0.9 + r() * 0.4, shade(p.h3[1], 0.75));
      for (let i = 0; i < 6; i++) mid += i % 2 ? birch(-80 + i * 330 + r() * 60, 700 + r() * 10, 1 + r() * 0.2) : tree(-80 + i * 330 + r() * 60, 704, 1.1 + r() * 0.3, shade(p.h2[0], 0.95));
      near += L('M600 1000 C640 860 720 800 860 768 C980 740 1100 732 1220 728', p.path, 42, 'opacity=".85"') + grassTufts(r, 30, 750, 900, p.grass) + tulips(r, 10, 770, 890, tod);
      return { far, mid, near, front: frontGrass(p, tod) + tree(-60, 960, 1.9, shade(p.h3[1], 0.7)) };
    },
    mountains: (p, tod, r, id) => ({
      far: `<path d="M-500 660 L-200 280 L0 420 L240 160 L460 430 L660 300 L860 520 L1080 220 L1300 450 L1480 280 L1700 470 L2100 380 V760 H-500 Z" fill="url(#${id}fa)"/>` +
        '<path d="M240 160 L190 236 L222 226 L246 248 L270 222 L300 236 Z M1080 220 L1036 286 L1064 278 L1084 298 L1108 276 L1130 286 Z M-200 280 L-236 334 L-212 326 L-196 342 L-178 322 Z M1480 280 L1446 330 L1468 324 L1484 340 L1500 320 L1518 328 Z" fill="#FFFFFF"/>' + `<rect x="-500" y="520" width="2600" height="200" fill="url(#${id}hz)"/>`,
      mid: hillsMid(p, id) + fir(140, 690, 1, '#2F6B4A') + fir(220, 700, 0.8, '#2F6B4A') + fir(1420, 690, 1.1, '#2F6B4A'),
      near: groundNear(p, id) + `<path d="M1000 1000 C1040 860 1120 820 1180 770 C1220 738 1300 722 1420 716 L2100 712 V734 C1440 738 1320 748 1250 780 C1180 820 1120 880 1100 1000 Z" fill="url(#${id}wa)"/>` +
        E(300, 820, 66, 26, '#9AA3B5', 3) + E(1480, 860, 44, 18, '#9AA3B5', 3) + grassTufts(r, 24, 760, 900, p.grass) + tulips(r, 10, 770, 890, tod),
      front: frontGrass(p, tod),
    }),
    winter: (p, tod, r, id) => {
      let mid = hillsMid(p, id);
      for (let i = 0; i < 7; i++) mid += fir(-100 + i * 300 + r() * 60, 700 + r() * 20, 0.9 + r() * 0.3, '#3E7A5A', true);
      return { far: mountainsFar(p, id), mid, near: groundNear(p, id) + yurt(1260, 740, 0.85, '#2F6FB5', '#F4F0E8'), front: frontGrass(p, tod) };
    },
    palace: (p, tod, r, id) => ({
      far: mountainsFar(p, id),
      mid: hillsMid(p, id) + yurt(420, 690, 0.6, '#2F6FB5') + yurt(1200, 690, 0.6, '#1E8C5E'),
      near: groundNear(p, id) + yurt(800, 700, 1.95, '#7A1F3D', '#FFFDF6') + stick('M420 742 V470 M1180 742 V470', '#7A5230', 8) +
        `<g class="flag">${P('M424 474 L520 494 L424 516 Z', '#C8336A', 3)}</g><g class="flag">${P('M1184 474 L1280 494 L1184 516 Z', '#1E8C5E', 3)}</g>` +
        P('M640 1000 L720 716 L880 716 L960 1000 Z', '#B8325E', 0) + L('M680 1000 L744 716 M920 1000 L856 716', '#F2C14E', 5) + tulips(r, 14, 760, 890, tod),
      front: frontGrass(p, tod),
    }),
    interior: (p, tod, r, id) => {
      let far = '<rect x="-400" y="-300" width="2400" height="1500" fill="#F3DDB3"/><g opacity=".5">';
      for (let x = -800; x < 2200; x += 60) far += L(`M${x} 260 L${x + 400} 700 M${x + 400} 260 L${x} 700`, '#C9A26B', 4);
      far += '</g>' + P('M-400 -300 H2000 V250 Q800 330 -400 250 Z', '#E9C98F', 0);
      for (let i = -4; i <= 20; i++) far += L(`M800 40 L${i * 100} 270`, '#B07A43', 7);
      far += C(800, 40, 90, '#BFE3F7', 5) + L('M710 40 H890 M800 -50 V130 M736 -24 L864 104 M864 -24 L736 104', '#B07A43', 7);
      far += `<path d="M640 120 L960 120 L1100 760 L500 760 Z" fill="url(#${id}ray)" opacity=".35"/>`;
      far += P('M-400 250 Q800 330 2000 250 V280 Q800 360 -400 280 Z', '#C8336A', 0);
      const mid = P('M1240 700 h260 v-60 h-260 Z', '#2F6FB5', 3) + P('M1250 640 h240 v-50 h-240 Z', '#F6C445', 3) + P('M1260 590 h220 v-46 h-220 Z', '#1E8C5E', 3) + P('M1270 544 h200 v-40 h-200 Z', '#C8336A', 3) +
        P('M90 700 h200 v-110 h-200 Z', '#9A5B2E', 3) + L('M110 610 h160 M110 650 h160', '#F2C14E', 4);
      let near = P('M-400 700 H2000 V1100 H-400 Z', '#B8325E', 0) + P('M120 730 H1480 V900 H120 Z', '#D9534F', 3) + L('M160 760 H1440 M160 860 H1440', '#F6C445', 5);
      near += L('M220 812 q20 -30 40 0 q20 -30 40 0 M520 812 q20 -30 40 0 q20 -30 40 0 M820 812 q20 -30 40 0 q20 -30 40 0 M1120 812 q20 -30 40 0 q20 -30 40 0', '#F6C445', 5);
      return { far, mid, near, front: '' };
    },
    lake: (p, tod, r, id) => {
      let near = groundNear(p, id) + `<ellipse cx="800" cy="800" rx="600" ry="96" fill="url(#${id}wa)"/>` + E(800, 788, 540, 70, '#FFFFFF', 0, 'opacity=".12"');
      near += '<g class="ripple">' + L('M520 780 q20 -8 40 0 M780 810 q20 -8 40 0 M1040 786 q20 -8 40 0 M660 830 q20 -8 40 0', '#FFFFFF', 3, 'opacity=".7"') + '</g>';
      for (let i = 0; i < 14; i++) { const x = 160 + r() * 180; near += L(`M${x.toFixed(0)} 840 q-6 -60 4 -110`, '#5E7A3C', 4) + E(x + 2, 726, 5, 14, '#8A5A3B', 0); }
      return { far: mountainsFar(p, id), mid: hillsMid(p, id), near: near + grassTufts(r, 20, 760, 900, p.grass), front: frontGrass(p, tod) };
    },
    garden: (p, tod, r, id) => {
      let near = groundNear(p, id);
      for (let i = 0; i < 5; i++) near += P(`M${100 + i * 40} ${780 + i * 22} H${1500 - i * 40} V${800 + i * 22} H${100 + i * 40} Z`, '#8A5A3B', 0, 'opacity=".5"');
      near += stick('M60 770 V660 M240 770 V660 M420 770 V660', '#9A6A3A', 7) + stick('M40 690 H440 M40 730 H440', '#9A6A3A', 6) + tulips(r, 12, 750, 770, tod);
      return { far: mountainsFar(p, id), mid: hillsMid(p, id) + yurt(1320, 700, 0.7, '#C8336A'), near, front: frontGrass(p, tod) };
    },
    cave: (p, tod, r, id) => {
      const crystal = (x, y, sc, col) => `<g class="glow-pulse" transform="translate(${x} ${y}) scale(${sc})">${C(0, -30, 60, col, 0, 'opacity=".18"')}${P('M-14 0 L-8 -56 L0 -70 L8 -56 L14 0 Z', col, 3)}${P('M10 0 L18 -36 L26 -40 L28 0 Z', shade(col, 0.8), 3)}</g>`;
      const far = '<rect x="-400" y="-300" width="2400" height="1500" fill="#1E1640"/>' + C(800, 380, 420, '#7A5CC0', 0, 'opacity=".16"') +
        P('M-400 -300 H2000 V160 L1540 260 L1480 170 L1400 300 L1320 180 L1220 240 L1140 140 L1040 280 L960 150 L860 230 L780 120 L680 260 L600 160 L500 230 L420 140 L320 280 L240 170 L140 250 L60 150 L-400 220 Z', '#33275C', 3);
      const mid = P('M-400 640 C0 600 300 660 600 630 C900 600 1200 640 2000 610 V900 H-400 Z', '#2F2458', 0) + crystal(260, 660, 1.2, '#7FE3F0') + crystal(1330, 650, 1.4, '#F07FD0');
      const near = P('M-400 710 C300 670 700 700 1000 680 C1300 660 1500 690 2000 680 V1100 H-400 Z', '#43356E', 3) + crystal(180, 760, 1.4, '#A7F07F') + crystal(1420, 770, 1.6, '#F6C445') + crystal(980, 740, 1, '#7FE3F0');
      return { far, mid, near, front: '' };
    },
    'fire-river': (p, tod, r, id) => {
      const far = mountainsFar(PAL.dusk, id, false);
      const mid = hillsMid(p, id);
      let near = groundNear(p, id) + `<path d="M-500 800 C0 760 500 820 900 790 C1300 760 1700 800 2100 780 V880 C1700 900 1300 860 900 890 C500 920 0 860 -500 900 Z" fill="url(#${id}lava)"/>`;
      near += '<g class="embers-flicker">' + Array.from({ length: 16 }, (_, i) => P(`M${i * 110 - 60} 820 q14 -40 4 -70 q22 26 18 70 Z`, i % 2 ? '#FFB347' : '#FF6A2B', 0, 'opacity=".85"')).join('') + '</g>';
      return { far, mid, near, front: '' };
    },
    island: (p, tod, r, id) => ({
      far: mountainsFar(p, id),
      mid: hillsMid(p, id),
      near: groundNear(p, id) + `<path d="M-500 700 C0 690 500 710 900 700 C1300 690 1700 708 2100 700 V1100 H-500 Z" fill="url(#${id}wa)"/>` +
        '<g class="ripple">' + L('M200 780 q30 -10 60 0 M700 830 q30 -10 60 0 M1200 800 q30 -10 60 0', '#FFFFFF', 3, 'opacity=".6"') + '</g>' +
        `<ellipse cx="1150" cy="740" rx="380" ry="60" fill="url(#${id}h3)"/>` + yurt(1150, 730, 1.2, '#7A1F3D', '#FFFDF6') + poplar(900, 740, 0.7, '#3E8E5A'),
      front: '',
    }),
  };

  function background(name, tod, id) {
    if (name === 'winter') tod = 'winter';
    const p = PAL[tod] || PAL.day;
    const r = rng(name.length * 977 + String(tod).length * 131);
    const defs = lg(id + 'sk', p.sky) + lg(id + 'fa', p.far) + lg(id + 'h1', p.h1) + lg(id + 'h2', p.h2) + lg(id + 'h3', p.h3) + lg(id + 'wa', p.water) +
      lg(id + 'hz', [p.haze + '00', p.haze, p.haze + '00'].map((c) => c)) +
      rg(id + 'sun', [[0, p.sun, 0.95], [0.35, p.sun, 0.45], [1, p.sun, 0]]) +
      rg(id + 'vig', [[0.55, '#000', 0], [1, '#1A0E08', 0.38]]) +
      lg(id + 'ray', ['#FFF6D8', '#FFF6D800']) +
      lg(id + 'lava', ['#FFD166', '#FF7A2E', '#C2361C']);
    let sky = `<rect x="-500" y="-400" width="2600" height="1600" fill="url(#${id}sk)"/>`;
    if (tod === 'night') {
      for (let i = 0; i < 70; i++) sky += `<circle class="twinkle" style="animation-delay:${(r() * 3).toFixed(2)}s" cx="${(-300 + r() * 2200).toFixed(0)}" cy="${(-200 + r() * 700).toFixed(0)}" r="${(1.2 + r() * 2.6).toFixed(1)}" fill="#FFF6D2"/>`;
      sky += `<circle cx="1300" cy="160" r="170" fill="url(#${id}sun)" opacity=".5"/>` + C(1300, 160, 60, '#F9E7A6', 0) + C(1326, 142, 54, p.sky[0], 0);
    } else if (name !== 'interior' && name !== 'cave') {
      const sx = tod === 'evening' || tod === 'dusk' ? 1240 : 1320, sy = tod === 'evening' || tod === 'dusk' ? 520 : tod === 'morning' ? 300 : 170;
      sky += `<circle cx="${sx}" cy="${sy}" r="${tod === 'evening' || tod === 'dusk' ? 420 : 320}" fill="url(#${id}sun)"/>` + C(sx, sy, tod === 'evening' || tod === 'dusk' ? 92 : 62, p.sun, 0);
    }
    if (name !== 'interior' && name !== 'cave') {
      if (tod !== 'night') sky += cirrus(-100, 120, 520, p.cloud, 0.35) + cirrus(560, 60, 380, p.cloud, 0.3) + cirrus(1060, 110, 460, p.cloud, 0.28);
      sky += softCloud(200, 150, 1.1, p.cloud, 70) + softCloud(760, 90, 0.8, p.cloud, 90) + softCloud(1100, 250, 0.95, p.cloud, 80) + softCloud(-200, 260, 0.9, p.cloud, 100) +
        `<g opacity=".75">${softCloud(420, 420, 0.45, p.cloud, 140) + softCloud(980, 440, 0.38, p.cloud, 160) + softCloud(1500, 410, 0.5, p.cloud, 150)}</g>`;
    }
    const layers = (BG[name] || BG.steppe)(p, tod, r, id);
    // One light source: a warm (or moonlit) wash centred on the sun/moon, laid over the whole picture.
    const lx = tod === 'night' ? 1300 : tod === 'evening' || tod === 'dusk' ? 1240 : 1320, ly = tod === 'night' ? 160 : tod === 'evening' || tod === 'dusk' ? 520 : tod === 'morning' ? 300 : 170;
    const light = name === 'interior' || name === 'cave' ? '' : `<radialGradient id="${id}lw" cx="${lx}" cy="${ly}" r="1300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${p.sun}" stop-opacity="${tod === 'night' ? 0.14 : tod === 'day' ? 0.16 : 0.26}"/><stop offset=".6" stop-color="${p.sun}" stop-opacity="0"/></radialGradient><rect x="-200" y="-200" width="2000" height="1300" fill="url(#${id}lw)" pointer-events="none"/>`;
    return { light, defs, sky: name === 'interior' || name === 'cave' ? '' : sky, far: layers.far || '', mid: layers.mid || '', near: layers.near || '', front: layers.front || '', id };
  }

  /* ---------- atmosphere effects (screen space, over the picture) ---------- */
  function particles(n, seed, make) { const r = rng(seed); let s = ''; for (let i = 0; i < n; i++) s += make(r, i); return s; }
  const FX = {
    rays: (id) => `<g class="rays" style="mix-blend-mode:screen">${Array.from({ length: 6 }, (_, i) => `<path d="M1320 120 L${300 + i * 210} 1000 L${380 + i * 210} 1000 Z" fill="url(#${id}ray)" opacity="${(0.22 + (i % 3) * 0.06).toFixed(2)}"/>`).join('')}</g>`,
    sparkles: () => `<g>${particles(26, 11, (r) => `<g class="twinkle" style="animation-delay:${(r() * 3).toFixed(2)}s;animation-duration:${(1.6 + r() * 2).toFixed(2)}s">${sparkle((r() * 1600).toFixed(0), (60 + r() * 700).toFixed(0), (5 + r() * 9).toFixed(1), r() > 0.4 ? '#FFE59A' : '#FFFFFF')}</g>`)}</g>`,
    magic: () => `<g>${particles(40, 21, (r) => `<g class="rise" style="animation-delay:-${(r() * 6).toFixed(2)}s;animation-duration:${(4 + r() * 4).toFixed(2)}s">${sparkle((r() * 1600).toFixed(0), (700 + r() * 200).toFixed(0), (4 + r() * 8).toFixed(1), ['#FFE59A', '#BFA7FF', '#9BE7FF'][Math.floor(r() * 3)])}</g>`)}</g>`,
    fireflies: () => `<g>${particles(30, 31, (r) => `<circle class="firefly" style="animation-delay:-${(r() * 5).toFixed(2)}s;animation-duration:${(4 + r() * 4).toFixed(2)}s" cx="${(r() * 1600).toFixed(0)}" cy="${(300 + r() * 500).toFixed(0)}" r="${(2.5 + r() * 3).toFixed(1)}" fill="#FFF0A0"/>`)}</g>`,
    snow: () => `<g>${particles(90, 41, (r) => `<circle class="fall" style="animation-delay:-${(r() * 8).toFixed(2)}s;animation-duration:${(6 + r() * 6).toFixed(2)}s" cx="${(r() * 1700 - 50).toFixed(0)}" cy="-20" r="${(2 + r() * 5).toFixed(1)}" fill="#FFFFFF" opacity="${(0.6 + r() * 0.4).toFixed(2)}"/>`)}</g>`,
    rain: () => `<g>${particles(80, 51, (r) => `<path class="fall fast" style="animation-delay:-${(r() * 2).toFixed(2)}s;animation-duration:${(0.8 + r() * 0.6).toFixed(2)}s" d="M${(r() * 1800 - 100).toFixed(0)} -40 l-10 34" stroke="#CFE6FF" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`)}</g>`,
    leaves: () => `<g>${particles(18, 61, (r) => `<path class="fall sway-fall" style="animation-delay:-${(r() * 9).toFixed(2)}s;animation-duration:${(7 + r() * 5).toFixed(2)}s" d="M${(r() * 1600).toFixed(0)} -30 q10 -12 22 0 q-10 12 -22 0 Z" fill="${['#F2B33D', '#E07B2A', '#9ACD5F'][Math.floor(r() * 3)]}"/>`)}</g>`,
    petals: () => `<g>${particles(22, 71, (r) => `<ellipse class="fall sway-fall" style="animation-delay:-${(r() * 9).toFixed(2)}s;animation-duration:${(8 + r() * 5).toFixed(2)}s" cx="${(r() * 1600).toFixed(0)}" cy="-20" rx="7" ry="4" fill="${r() > 0.5 ? '#F7A1B8' : '#FFFFFF'}"/>`)}</g>`,
    fog: (id) => `<g>${[[200, 760, 520], [900, 800, 640], [1500, 740, 480], [-100, 820, 420]].map(([x, y, rr], i) => `<ellipse class="fog" style="animation-duration:${30 + i * 8}s" cx="${x}" cy="${y}" rx="${rr}" ry="${rr * 0.28}" fill="#FFFFFF" opacity=".28"/>`).join('')}</g>`,
    embers: () => `<g>${particles(40, 81, (r) => `<circle class="rise" style="animation-delay:-${(r() * 5).toFixed(2)}s;animation-duration:${(3 + r() * 3).toFixed(2)}s" cx="${(r() * 1600).toFixed(0)}" cy="${(760 + r() * 140).toFixed(0)}" r="${(2 + r() * 3).toFixed(1)}" fill="${r() > 0.5 ? '#FFB347' : '#FF6A2B'}"/>`)}</g>`,
    dust: () => `<g>${particles(14, 91, (r) => `<circle class="dust" style="animation-delay:-${(r() * 2).toFixed(2)}s;animation-duration:${(1.4 + r()).toFixed(2)}s" cx="${(r() * 1600).toFixed(0)}" cy="${(800 + r() * 60).toFixed(0)}" r="${(16 + r() * 22).toFixed(0)}" fill="#E8D4A8" opacity=".5"/>`)}</g>`,
  };
  const GRADE = { warm: '#FFB05C', cool: '#5C8DFF', epic: '#8E5CFF', night: '#2A3A8A', gold: '#FFD27A', none: '' };

  /* ---------- scene composition ---------- */
  const cache = {};
  // Animals and props were drawn flat; give each outlined shape the same soft volume
  // and a slightly finer outline as the people, so the whole cast shares one style.
  function volumize(svg) {
    return svg.replace(/<path d="([^"]+)" fill="(#[0-9A-Fa-f]{6})" stroke="#3A2419" stroke-width="([\d.]+)"([^>]*)\/>/g, (m, d, f, w, rest) => {
      const tf = (rest.match(/ transform="[^"]*"/) || [''])[0];
      return `<path d="${d}" fill="${f}" stroke="#3A2419" stroke-width="${(+w * 0.8).toFixed(1)}"${rest}/><path d="${d}" fill="url(#ea-vol)"${tf}/>`;
    });
  }
  function actor(key) {
    if (!cache[key]) cache[key] = volumize(A[key] ? A[key]() : A.poof());
    return cache[key];
  }

  function actorTag(a, i) {
    const s = a.s || 1, flip = a.f ? -1 : 1, y = a.y == null ? 800 : a.y;
    // emo: happy | sad | angry | scared | surprised | curious | proud | sly; --d staggers blinks and idle glances.
    return `<g class="actor ${a.act || 'idle'}${a.emo ? ' emo-' + a.emo : ''}" data-i="${i}" style="transform:translate(${a.x}px,${y}px);--d:${((i * 1.37 + (a.x || 0) / 97) % 4.2).toFixed(2)}s"><g class="pose" transform="scale(${flip * s} ${s})">${actor(a.a)}</g></g>`;
  }

  // A scene is a camera group of parallax layers plus screen-space effects,
  // a colour grade and a vignette.
  function scene(sc, opts) {
    opts = opts || {};
    const id = uid();
    const bg = background(sc.bg || 'steppe', sc.tod || 'day', id);
    const actors = (sc.actors || []).map(actorTag).join('');
    const fx = opts.still ? '' : (sc.fx || []).map((f) => (FX[f] ? FX[f](id) : '')).join('');
    const grade = GRADE[sc.grade || ''] || '';
    return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${(sc.alt || '').replace(/"/g, '&quot;')}">` +
      `<defs>${bg.defs}</defs>` +
      `<g class="cam"><g class="lyr" data-d="0.12">${bg.sky}</g><g class="lyr" data-d="0.35">${bg.far}</g><g class="lyr" data-d="0.65">${bg.mid}</g>` +
      `<g class="lyr" data-d="1">${bg.near}<g class="actors">${actors}</g><g class="bubbles"></g></g><g class="lyr" data-d="1.3">${bg.front}</g></g>` +
      bg.light + `<g class="fx">${fx}</g>` +
      (grade ? `<rect x="0" y="0" width="1600" height="900" fill="${grade}" opacity=".16" style="mix-blend-mode:soft-light"/>` : '') +
      (opts.noVignette ? '' : `<rect x="-200" y="-200" width="2000" height="1300" fill="url(#${id}vig)" pointer-events="none"/>`) +
      '</svg>';
  }

  // Speech bubble drawn inside the scene so it moves with the camera.
  function bubble(x, y, name, text) {
    const words = text.split(' '), lines = [];
    let cur = '';
    words.forEach((w) => { if ((cur + ' ' + w).trim().length > 26) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; });
    if (cur.trim()) lines.push(cur.trim());
    const lh = 36, h = lines.length * lh + (name ? 40 : 18) + 14;
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const tx = lines.map((l, i) => `<tspan x="0" dy="${i ? lh : 0}">${esc(l)}</tspan>`).join('');
    return `<g class="sbubble" transform="translate(${x} ${y})"><g class="sb-pop">` +
      `<rect class="sb-box" x="-150" y="${-h - 26}" width="300" height="${h}" rx="26" fill="#FFFFFF" stroke="${OL}" stroke-width="4"/>` +
      `<path d="M-16 ${-28} L0 0 L18 ${-28} Z" fill="#FFFFFF" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M-13 -31 H15" stroke="#FFFFFF" stroke-width="6"/>` +
      (name ? `<text class="sb-name" x="0" y="${-h - 26 + 34}" text-anchor="middle" font-size="22" font-weight="800" fill="#0E7C5A">${esc(name)}</text>` : '') +
      `<text class="sb-text" x="0" y="${-h - 26 + (name ? 70 : 46)}" text-anchor="middle" font-size="28" font-weight="700" fill="#1D2748">${tx}</text></g></g>`;
  }

  // A single character on a soft backdrop (cards, intros, pickers).
  const NOT_PERSON = /^(shalkuiryk|kerqula|tulpar|at|zhylqy|kerbie|tai|altyn-tai|qulyn|esek|tuie|quba-ingen|samuryq|shalqan|shalqan-out|agash|baiterek|.*-ride)$/;
  function portrait(key, opts) {
    opts = opts || {};
    const h = H[key] || H.default;
    const flying = /^(qarlygash|torgai|uirek|qarga|masa|qaz-ush|altyn-qaz|targaq|samuryq)/.test(key);
    const pad = Math.max(26, h * 0.16), top = flying ? -(h * 0.75) : -(h + pad * 0.62), height = flying ? h * 1.25 : h + pad;
    const wd = WD[key] || [Math.max(220, height * 0.8), 0];
    const width = Math.max(wd[0], height * 0.72);
    let view = `${wd[1] - width / 2} ${top} ${width} ${height}`;
    if (opts.face) {
      // Round avatars: head and shoulders for people, the whole figure for animals and things.
      if (h >= 215 && !flying && !NOT_PERSON.test(key)) { const s = h * 0.5; view = `${wd[1] - s / 2} ${-h - 10} ${s} ${s}`; }
      else { const s = Math.max(width, height); view = `${wd[1] - s / 2} ${top - (s - height) / 2} ${s} ${s}`; }
    }
    return `<svg class="portrait-svg" viewBox="${view}" ${opts.alt ? 'role="img"' : 'aria-hidden="true"'} aria-label="${(opts.alt || '').replace(/"/g, '&quot;')}"><g class="actor ${opts.act || (flying ? 'fly' : 'idle')}"><g class="pose">${actor(key)}</g></g></svg>`;
  }

  // Round avatar with an ornament ring (the assistant's face, the quiz host): head and shoulders, still animated.
  function avatar(key, opts) {
    opts = opts || {};
    const id = uid(), b = BUILDS[{ ata: 'old', aiaru: 'girl' }[key] || 'man'];
    const sc = opts.scale || 0.78, ty = 8 - b.hy * sc;
    let ring = '';
    for (let i = 0; i < 12; i++) ring += `<g transform="rotate(${i * 30}) translate(0 -55)"><path d="M0 3 V0 M0 0 C0 -3.5 -4.5 -3.5 -4.5 -0.5 C-4.5 1.8 -1.6 1.8 -1.6 0.2 M0 0 C0 -3.5 4.5 -3.5 4.5 -0.5 C4.5 1.8 1.6 1.8 1.6 0.2" fill="none" stroke="#B07E18" stroke-width="1.2" stroke-linecap="round"/></g>`;
    return `<svg class="avatar-svg" viewBox="-60 -60 120 120" ${opts.alt ? 'role="img"' : 'aria-hidden="true"'} aria-label="${(opts.alt || '').replace(/"/g, '&quot;')}">` +
      `<defs><radialGradient id="${id}bg" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#FFF8E6"/><stop offset=".7" stop-color="#F6E3B4"/><stop offset="1" stop-color="#E9C77A"/></radialGradient><clipPath id="${id}c"><circle r="49"/></clipPath></defs>` +
      `<circle r="59" fill="url(#ea-gold)"/><circle r="58" fill="#FFF6DD"/>${ring}<circle r="49.5" fill="url(#${id}bg)" stroke="#B07E18" stroke-width="1.4"/>` +
      `<g clip-path="url(#${id}c)"><g class="actor ${opts.act || 'idle'}" transform="translate(0 ${n1(ty)}) scale(${sc})"><g class="pose">${actor(key)}</g></g></g>` +
      `<circle r="49.5" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1"/></svg>`;
  }

  // Home-page steppe: paper-cut layers whose colours follow CSS variables (--lf, --lm, --ln),
  // so the landscape can turn from morning green to golden evening as the page scrolls.
  function landscape() {
    const who = (k, x, y, sc, f, act) => `<g class="actor ${act || 'idle'}" style="transform:translate(${x}px,${y}px)"><g class="pose" transform="scale(${f ? -sc : sc} ${sc})">${actor(k)}</g></g>`;
    const peaks = [[330, 150], [700, 118], [1100, 108], [1365, 168]];
    let snow = '';
    peaks.forEach(([x, y]) => { snow += `<path d="M${x} ${y} L${x - 26} ${y + 34} L${x - 12} ${y + 28} L${x - 2} ${y + 40} L${x + 10} ${y + 28} L${x + 26} ${y + 34} Z" fill="#FFFFFF" opacity=".95"/>`; });
    let tulips = '';
    const r = rng(77);
    for (let i = 0; i < 46; i++) {
      const x = r() * 1600, y = 392 + r() * 26, c = ['#E0457B', '#F6C445', '#D8463E', '#FFFFFF'][i % 4];
      tulips += `<path d="M${n1(x)} ${n1(y)} v-10" stroke="#2F7A3A" stroke-width="2"/><path d="M${n1(x - 4)} ${n1(y - 10)} q4 -9 8 0 q-4 3 -8 0 Z" fill="${c}"/>`;
    }
    return '<svg class="land-svg" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      `<path class="lf" d="M0 300 L120 214 L210 258 L330 150 L460 250 L560 202 L700 118 L840 240 L960 182 L1100 108 L1240 232 L1365 168 L1480 240 L1600 192 V420 H0 Z"/>${snow}` +
      '<path class="lm" d="M0 326 C200 272 380 300 560 290 C760 280 900 252 1100 282 C1300 304 1450 262 1600 280 V420 H0 Z"/>' +
      yurt(236, 312, 0.38) + yurt(1250, 304, 0.44, '#1E8C5E') + yurt(1390, 318, 0.3) +
      '<path class="ln" d="M0 384 C220 336 420 346 620 356 C840 366 1000 328 1240 344 C1400 354 1500 334 1600 344 V420 H0 Z"/>' +
      who('kendebai-ride', 500, 382, 0.36, false, 'idle') + who('ata', 872, 380, 0.4, true) + who('aiaru', 726, 384, 0.4, false, 'talk') + who('laq', 980, 386, 0.42, true) + who('toqty', 1040, 392, 0.46, true) +
      tulips + '<path class="lg" d="M0 408 C300 396 600 404 900 400 C1200 396 1400 404 1600 400 V420 H0 Z"/></svg>';
  }

  // Қиялшам — the AI companion: a golden magic lamp with a living flame, big eyes and
  // ram-horn ornament. Its mood is a class on the root (.is-talk, .is-listen, .is-think,
  // .is-happy, .is-surprised, .is-cheer); styles.css animates each one. The mouth opening
  // follows --mouth (0…1), which the page sets from the voice's loudness while it speaks.
  function qiyalsham(opts) {
    opts = opts || {};
    const id = uid();
    const ink = '#3A2108';
    const qs = (d, f, w = 2.6, x = '') => `<path d="${d}" fill="${f}" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
    const horn = (x, y, k) => `<path d="M${x} ${y + 5 * k} V${y} M${x} ${y} C${x} ${y - 6 * k} ${x - 7 * k} ${y - 6 * k} ${x - 7 * k} ${y - 1 * k} C${x - 7 * k} ${y + 3 * k} ${x - 2.5 * k} ${y + 3 * k} ${x - 2.5 * k} ${y} M${x} ${y} C${x} ${y - 6 * k} ${x + 7 * k} ${y - 6 * k} ${x + 7 * k} ${y - 1 * k} C${x + 7 * k} ${y + 3 * k} ${x + 2.5 * k} ${y + 3 * k} ${x + 2.5 * k} ${y}" fill="none" stroke="#9A6510" stroke-width="1.6" stroke-linecap="round"/>`;
    const star = (x, y, r, c) => `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z" fill="${c}"/>`;
    const eye = (x) => `<ellipse cx="${x}" cy="0" rx="13" ry="15.5" fill="#FFFFFF" stroke="${ink}" stroke-width="2.4"/>` +
      `<g class="qs-pupil"><circle cx="${x + 1.5}" cy="2" r="9.5" fill="url(#${id}ir)"/><circle cx="${x + 1.8}" cy="2.4" r="4.6" fill="#0E0A1A"/>` +
      `<circle cx="${x - 2.4}" cy="-3" r="3.3" fill="#FFFFFF"/><circle cx="${x + 5}" cy="6" r="1.5" fill="#FFFFFF" opacity=".85"/></g>`;
    const body = 'M-62 8 C-66 -28 -36 -46 0 -46 C36 -46 66 -28 62 8 C58 40 30 54 0 54 C-30 54 -58 40 -62 8 Z';
    let ring = '';
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; ring += star(n1(Math.cos(a) * 92), n1(Math.sin(a) * 74 - 10), k % 2 ? 4.5 : 6.5, k % 3 ? '#FFE9A6' : '#9FF3E6'); }
    let horns = '';
    for (let k = -3; k <= 3; k++) horns += horn(k * 15, 34 - Math.abs(k) * 1.8, 1);
    const svg = `<svg class="qs${opts.state ? ' is-' + opts.state : ''}" viewBox="-115 -140 230 222" ${opts.alt ? 'role="img"' : 'aria-hidden="true"'} aria-label="${(opts.alt || 'Қиялшам').replace(/"/g, '&quot;')}">` +
      `<defs><radialGradient id="${id}gl"><stop offset="0" stop-color="#FFE9A6" stop-opacity=".9"/><stop offset=".45" stop-color="#FFD36B" stop-opacity=".35"/><stop offset="1" stop-color="#FFD36B" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="${id}au" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#FFF6CC"/><stop offset=".35" stop-color="#F7CF5A"/><stop offset=".75" stop-color="#D9971E"/><stop offset="1" stop-color="#99600C"/></radialGradient>` +
      `<linearGradient id="${id}fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFB13B"/><stop offset=".55" stop-color="#FFE07A"/><stop offset="1" stop-color="#7FF0E0"/></linearGradient>` +
      `<linearGradient id="${id}fi" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C8FFF6"/></linearGradient>` +
      `<radialGradient id="${id}ir" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#3FC7B5"/><stop offset=".6" stop-color="#16756E"/><stop offset="1" stop-color="#0B3E3B"/></radialGradient></defs>` +
      `<circle class="qs-glow" cx="0" cy="-10" r="104" fill="url(#${id}gl)"/>` +
      `<g class="qs-sparks">${ring}</g>` +
      `<g class="qs-rings" fill="none" stroke="#7FF0E0" stroke-width="2.4"><path d="M-84 -18 C-96 -4 -96 16 -84 30"/><path d="M-96 -30 C-114 -6 -114 26 -96 44"/></g>` +
      `<g class="qs-dots">${star(-26, -96, 5, '#FFE9A6')}${star(-40, -112, 4, '#9FF3E6')}${star(-54, -126, 3, '#FFE9A6')}</g>` +
      `<g class="qs-heart"><path d="M64 -84 C52 -96 38 -84 50 -72 L64 -60 L78 -72 C90 -84 76 -96 64 -84 Z" fill="#FF7A9A" stroke="${ink}" stroke-width="2"/></g>` +
      `<g class="qs-float"><g class="qs-lamp">` +
      `<ellipse cx="0" cy="70" rx="44" ry="7" fill="#3A2108" opacity=".16"/>` +
      qs('M-28 52 C-26 62 26 62 28 52 L32 64 C12 72 -12 72 -32 64 Z', `url(#${id}au)`) +
      qs('M-56 -10 C-92 -16 -98 28 -62 30', 'none', 9) + `<path d="M-56 -10 C-92 -16 -98 28 -62 30" fill="none" stroke="#E6AE34" stroke-width="5.4" stroke-linecap="round"/>` +
      qs('M50 -4 C74 -10 90 -24 104 -40 C108 -43 112 -38 109 -34 C98 -12 84 6 58 22 Z', `url(#${id}au)`) + star(108, -42, 6, '#FFFFFF') +
      qs(body, `url(#${id}au)`) + `<path d="M-46 -26 C-34 -40 -12 -44 4 -42" fill="none" stroke="#FFF6CC" stroke-width="5" stroke-linecap="round" opacity=".8"/>` +
      `<g>${horns}</g><path d="M-52 26 C-30 40 30 40 52 26" fill="none" stroke="#9A6510" stroke-width="1.6"/>` +
      qs('M-32 -42 C-30 -64 30 -64 32 -42 C16 -38 -16 -38 -32 -42 Z', `url(#${id}au)`) +
      `<path d="M-26 -50 C-12 -46 12 -46 26 -50" fill="none" stroke="#9A6510" stroke-width="1.6" stroke-dasharray="2 4"/>` +
      `<g class="qs-flame"><circle cx="0" cy="-94" r="30" fill="url(#${id}gl)"/><path d="M0 -63 C-23 -78 -21 -108 -6 -126 C-4 -112 7 -110 10 -120 C24 -105 25 -80 0 -63 Z" fill="url(#${id}fl)" stroke="${ink}" stroke-width="2"/>` +
      `<path d="M0 -68 C-11 -78 -10 -96 -2 -105 C2 -95 12 -88 0 -68 Z" fill="url(#${id}fi)"/></g>` +
      `<circle cx="0" cy="-60" r="7.5" fill="#2EC4B6" stroke="${ink}" stroke-width="2.2"/><circle cx="-2.4" cy="-62.4" r="2.4" fill="#FFFFFF" opacity=".85"/>` +
      // face
      `<g class="qs-face">` +
      `<path class="qs-brow" d="M-30 -22 Q-20 -29 -10 -23 M10 -23 Q20 -29 30 -22" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<g class="qs-eyes qs-open">${eye(-20)}${eye(20)}</g>` +
      `<g class="qs-eyes qs-arc"><path d="M-32 2 Q-20 -12 -8 2 M8 2 Q20 -12 32 2" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/></g>` +
      `<g class="qs-eyes qs-wink">${eye(-20)}<path d="M8 2 Q20 -10 32 2" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/></g>` +
      `<ellipse cx="-36" cy="16" rx="8" ry="5" fill="#FF8A80" opacity=".45"/><ellipse cx="36" cy="16" rx="8" ry="5" fill="#FF8A80" opacity=".45"/>` +
      `<path class="qs-m qs-m-smile" d="M-10 21 Q0 30 10 21" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>` +
      `<g class="qs-m qs-m-talk"><path d="M-11 20 Q0 18 11 20 Q9 34 0 35 Q-9 34 -11 20 Z" fill="#6E1F24" stroke="${ink}" stroke-width="2.2"/><ellipse cx="0" cy="30" rx="5.5" ry="3" fill="#F2788A"/></g>` +
      `<g class="qs-m qs-m-o"><ellipse cx="0" cy="25" rx="5.5" ry="7" fill="#6E1F24" stroke="${ink}" stroke-width="2.2"/></g>` +
      `<g class="qs-m qs-m-grin"><path d="M-15 19 Q0 21 15 19 Q12 36 0 37 Q-12 36 -15 19 Z" fill="#6E1F24" stroke="${ink}" stroke-width="2.2"/><path d="M-12 20 Q0 22 12 20 L11 24 Q0 26 -11 24 Z" fill="#FFFFFF"/><ellipse cx="0" cy="31" rx="6" ry="3" fill="#F2788A"/></g>` +
      `</g></g></g></svg>`;
    return svg;
  }

  // Shared gradients and ornament patterns used by every character (one hidden <svg> per page).
  const DEFS = '<svg id="ea-defs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>' +
    '<linearGradient id="ea-vol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1A0A00" stop-opacity=".22"/></linearGradient>' +
    '<linearGradient id="ea-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#1A0A00" stop-opacity="0"/><stop offset="1" stop-color="#1A0A00" stop-opacity=".24"/></linearGradient>' +
    '<radialGradient id="ea-face" cx=".38" cy=".32" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#7A2E10" stop-opacity=".2"/></radialGradient>' +
    '<radialGradient id="ea-blush"><stop offset="0" stop-color="#FF6A6A" stop-opacity=".5"/><stop offset="1" stop-color="#FF6A6A" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ea-iris" cx=".45" cy=".38" r=".62"><stop offset="0" stop-color="#A86C42"/><stop offset=".62" stop-color="#5A2E16"/><stop offset="1" stop-color="#26120A"/></radialGradient>' +
    '<linearGradient id="ea-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5F8FC"/><stop offset=".42" stop-color="#BCC6D5"/><stop offset=".72" stop-color="#8994A9"/><stop offset="1" stop-color="#CBD3E0"/></linearGradient>' +
    '<linearGradient id="ea-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFEDB0"/><stop offset=".5" stop-color="#EBB63E"/><stop offset="1" stop-color="#B07E18"/></linearGradient>' +
    ['orn:#F4C84E', 'ornD:#6A1E14', 'ornW:#FFFFFF', 'ornR:#C8233F'].map((p) => { const [id, c] = p.split(':'); return `<pattern id="ea-${id}" width="18" height="12" patternUnits="userSpaceOnUse"><path d="M9 11 V6 M9 6 C9 1.5 3 1.5 3 5.5 C3 8.5 7 8.5 7 6.2 M9 6 C9 1.5 15 1.5 15 5.5 C15 8.5 11 8.5 11 6.2" fill="none" stroke="${c}" stroke-width="1.3" stroke-linecap="round"/></pattern>`; }).join('') +
    '<pattern id="ea-mail" width="8" height="7" patternUnits="userSpaceOnUse"><path d="M0 0 a4 3.5 0 0 0 8 0 M-4 3.5 a4 3.5 0 0 0 8 0 M4 3.5 a4 3.5 0 0 0 8 0" fill="none" stroke="#6E7A90" stroke-width="1" opacity=".8"/></pattern>' +
    '<pattern id="ea-fur" width="6" height="8" patternUnits="userSpaceOnUse"><path d="M1 8 Q2.4 3.5 0.6 0 M4 8 Q5.4 3.5 3.6 0" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="1.1"/></pattern>' +
    '<radialGradient id="ea-shad"><stop offset="0" stop-color="#1A0E08" stop-opacity=".42"/><stop offset=".55" stop-color="#1A0E08" stop-opacity=".22"/><stop offset="1" stop-color="#1A0E08" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="ea-cloudsh" x1="0" y1="-90" x2="0" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".5" stop-color="#5B6A98" stop-opacity="0"/><stop offset="1" stop-color="#5B6A98" stop-opacity=".32"/></linearGradient>' +
    '<linearGradient id="ea-rim" x1="0" y1="0" x2="1" y2="0"><stop offset=".78" stop-color="#FFE2A8" stop-opacity="0"/><stop offset=".97" stop-color="#FFE2A8" stop-opacity=".42"/><stop offset="1" stop-color="#FFF4D8" stop-opacity=".55"/></linearGradient>' +
    '<radialGradient id="ea-halo"><stop offset="0" stop-color="#FFF3C4" stop-opacity=".75"/><stop offset=".5" stop-color="#FFE08A" stop-opacity=".25"/><stop offset="1" stop-color="#FFE08A" stop-opacity="0"/></radialGradient>' +
    '</defs></svg>';
  if (typeof document !== 'undefined' && document.body && !document.getElementById('ea-defs')) document.body.insertAdjacentHTML('afterbegin', DEFS);

  window.ART = {
    scene,
    portrait,
    avatar,
    landscape,
    qiyalsham,
    bubble,
    actor,
    height: (key) => H[key] || H.default,
    fx: (name, id) => (FX[name] ? FX[name](id) : ''),
    grade: (name) => GRADE[name] || '',
    has: (key) => !!A[key],
    keys: () => Object.keys(A),
    defs: DEFS,
  };
})();
