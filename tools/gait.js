// Gait keyframes for the people in js/art.js (paste the output into css/styles.css):  node tools/gait.js
// The leg group pivots at the knee (top of the boot); the thigh is hidden under the robe, so the knee rides on
// an arc around the hip (radius LT) and the boot turns at the knee. During the stance the foot rolls heel ->
// flat -> toe, and the point touching the ground is solved to stay put in the world while the body moves on;
// the body's bob is solved so the lowest point of the sole always rests on the ground. Units: man's leg (--lk 1).
const LT = 40, LS = 66, R = Math.PI / 180, N = 16;
const HEEL = [-12, 0], TOE = [24, 0], SOLE = [HEEL, TOE, [30, -5]];

// Periodic Catmull-Rom through [phase, value] keys (phase 0..100, last key == first key).
function cr(keys, p) {
  const n = keys.length - 1;
  p = ((p % 100) + 100) % 100;
  let i = 0;
  while (i < n - 1 && p > keys[i + 1][0]) i++;
  const g = (j) => keys[((j % n) + n) % n][1], t = (p - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}
// A sole point after the knee arc (hip angle, forward +) and the boot's turn r (CSS rotate, clockwise +).
const at = (hip, r, [px, py], lift = 0) => ({
  x: LT * Math.sin(hip * R) + px * Math.cos(r * R) - (LS + py) * Math.sin(r * R),
  y: LT * Math.cos(hip * R) - lift + px * Math.sin(r * R) + (LS + py) * Math.cos(r * R),
});
const low = (hip, r, lift) => Math.max(...SOLE.map((q) => at(hip, r, q, lift).y));

function gen(name, o) {
  const { stance, rKeys, hipKeys, kneeKeys, liftKeys, lean = 0, flight = 0 } = o;
  // planted point: heel while the toe is up, toe once the heel lifts; it slides back linearly relative to the body
  const x0 = at(o.hip0, cr(rKeys, 0), HEEL).x;
  const x1 = at(o.hip1, cr(rKeys, stance), TOE).x + (TOE[0] - HEEL[0]) * 0; // toe at the end of the stance
  const S = x0 + (TOE[0] - HEEL[0]) - x1; // relative sweep of the planted point over the stance
  const pose = (p) => {
    p = ((p % 100) + 100) % 100;
    // swing: the hidden thigh also lifts the knee (a cartoon high step), so the toe clears the ground
    if (p > stance) return { hip: cr(hipKeys, p), r: cr(kneeKeys, p) - cr(hipKeys, p), lift: Math.max(0, cr(liftKeys, p)) };
    const r = cr(rKeys, p), q = r > 0 ? TOE : HEEL, target = x0 - (S * p) / stance + (r > 0 ? TOE[0] - HEEL[0] : 0);
    let lo = -70, hi = 70;
    for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (at(m, r, q).x < target) lo = m; else hi = m; }
    return { hip: (lo + hi) / 2, r, lift: 0 };
  };
  const f = (v) => +v.toFixed(1);
  const ps = Array.from({ length: N + 1 }, (_, i) => (i * 100) / N);
  const legs = ps.map((p) => {
    const q = pose(p);
    return `${f(p)}% { transform: translate(calc(var(--lk, 1) * ${f(LT * Math.sin(q.hip * R))}px), calc(var(--lk, 1) * ${f(-LT * (1 - Math.cos(q.hip * R)) - q.lift)}px)) rotate(${f(q.r)}deg); }`;
  });
  // body height: the planted sole rests on the ground; with no foot down (run), it arcs between the stances
  const planted = (p) => [p, p + 50].map((x) => ((x % 100) + 100) % 100).filter((x) => x <= stance).map((x) => { const q = pose(x); return low(q.hip, q.r, q.lift); });
  const ys = ps.map((p) => {
    const h = planted(p);
    if (h.length) return LT + LS - Math.max(...h);
    const u = ((p % 50) - stance) / (50 - stance), a = LT + LS - Math.max(...planted(stance)), b = LT + LS - Math.max(...planted(0));
    return a + (b - a) * u - flight * Math.sin(u * Math.PI);
  });
  const bob = ps.map((p, i) => `${f(p)}% { transform: translateY(calc(var(--lk, 1) * ${f(ys[i])}px))${lean ? ` rotate(${lean}deg)` : ''}; }`);
  // the swinging foot must clear the ground
  const clear = Math.min(...ps.map((p, i) => { const x = ((p + 50) % 100); if (x <= stance) return 99; const q = pose(x); return LT + LS - (low(q.hip, q.r, q.lift) + ys[i]); }), ...ps.map((p, i) => { if (p <= stance) return 99; const q = pose(p); return LT + LS - (low(q.hip, q.r, q.lift) + ys[i]); }));
  console.log(`/* ${name}: lowest swing-foot clearance ${f(clear)} units */`);
  if (process.env.DEBUG) ps.forEach((p, i) => { if (p > stance) { const q = pose(p); console.log(p, f(LT + LS - (low(q.hip, q.r, q.lift) + ys[(i + N / 2) % N]))); } });
  console.log(`@keyframes ${name}Leg { ${legs.join(' ')} }`);
  console.log(`@keyframes ${name}Bob { ${bob.join(' ')} }`);
  console.log(`/* ${name}: the planted foot covers ${f(S)} units per stance (${stance}% of the cycle) */`);
}

// walk: heel strike at 0, flat foot mid-stance, toe-off at 50, knee lifted in the swing
gen('walk', {
  stance: 50, hip0: 24, hip1: -14,
  rKeys: [[0, -12], [12.5, -3], [18.75, 0], [31.25, 0], [43.75, 8], [50, 18], [100, -12]],
  hipKeys: [[0, 24], [50, -14], [62.5, -8], [75, 12], [87.5, 25], [100, 24]],
  kneeKeys: [[0, 12], [50, 4], [62.5, 46], [75, 54], [87.5, 26], [100, 12]],
  liftKeys: [[0, 0], [50, 0], [62.5, 7], [75, 11], [87.5, 5], [100, 0]],
});
// run: short stance, deep knee fold in the swing, forward lean, a flight phase between steps
gen('run', {
  stance: 37.5, hip0: 30, hip1: -20, lean: 5, flight: 4,
  rKeys: [[0, -14], [9, -2], [15, 0], [24, 0], [32, 14], [37.5, 26], [100, -14]],
  hipKeys: [[0, 30], [37.5, -20], [50, -20], [62.5, -4], [75, 26], [87.5, 38], [100, 30]],
  kneeKeys: [[0, 16], [37.5, 6], [50, 44], [62.5, 92], [75, 96], [87.5, 48], [100, 16]],
  liftKeys: [[0, 0], [37.5, 0], [50, 6], [62.5, 14], [75, 12], [87.5, 4], [100, 0]],
});
