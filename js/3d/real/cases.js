// 旅行箱：Tiger Sport 660 原廠側箱、NT1100 原廠側箱
import { detail, lacquer, LACQ, T, RX, RY, RZ, mm, mix, tube, box, xf, extrude, X, bolt, side, col, tag, flat, livery, sheet, akra } from './kit.js';
const grow = (P, k, c) => P.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]);
// Tiger Sport 660 的蠍子管：短短一支，貼在腳踏後面往上翹
export const pipeAdv = g => { akra(g, { o: [-2.25, 2.48, 1.60], ax: [-.925, .378, .03], L: 3.7, h: .54, w: .45, tip: .31 }); g.put(tube([[-3.2, 3.1, 1.2], [-3.3, 3.75, 1.05]], .08, { seg: 8 }), X.alu); };
const soft = (P, r, k = 5) => P.flatMap((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], to = q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = Math.min(r, l * .42) / l; return [p[0] + (q[0] - p[0]) * d, p[1] + (q[1] - p[1]) * d]; }, s = to(a), e = to(b); return Array.from({ length: k + 1 }, (_, j) => { const t = j / k, u = 1 - t; return [0, 1].map(m => u * u * s[m] + 2 * t * u * p[m] + t * t * e[m]); }); });   // 轉角修圓
// 拿一個平面切開：留下 n 反方向的那一邊；cap 把切口補平（凸的形狀才能用）
const cutBy = (m, o, n, cap) => {
  const h = p => (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1] + (p[2] - o[2]) * n[2], P = [], T3 = [], rim = [], put = V => { const s = P.length / 3; V.forEach(v => P.push(...v)); for (let i = 1; i < V.length - 1; i++) T3.push(s, s + i, s + i + 1); };
  for (let f = 0; f < m.t.length; f += 3) { const V = [0, 1, 2].map(k => { const i = m.t[f + k] * 3; return [m.p[i], m.p[i + 1], m.p[i + 2]]; }), H = V.map(h), out = []; for (let k = 0; k < 3; k++) { const a = V[k], b = V[(k + 1) % 3], u = H[k], w = H[(k + 1) % 3]; if (u <= 0) out.push(a); if (u * w < 0) { const x = a.map((v, i) => v + (b[i] - v) * u / (u - w)); out.push(x); rim.push(x); } } if (out.length > 2) put(out); }
  if (cap && rim.length > 2) { const l = Math.hypot(...n), N = n.map(v => v / l), t = Math.abs(N[2]) < .9 ? [0, 0, 1] : [1, 0, 0], x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], u0 = x(t, N), lu = Math.hypot(...u0), U = u0.map(v => v / lu), V = x(N, U), c = [0, 1, 2].map(i => rim.reduce((a, q) => a + q[i], 0) / rim.length), an = q => { const d = q.map((v, i) => v - c[i]); return Math.atan2(dt(d, V), dt(d, U)); }; const R = rim.map(q => [an(q), q]).sort((a, b) => a[0] - b[0]).filter((q, i, A) => !i || Math.hypot(...q[1].map((v, k) => v - A[i - 1][1][k])) > 1e-4).map(q => q[1]); put(R); }
  return { p: P, t: T3, uv: new Array(P.length / 3 * 2).fill(0) };
};
// 切成小塊，再照 f(x, y) 往外鼓一點（z 在 z0 以下的不動）：亮漆要有一點弧度，才照得出天空和地平線
const dome = (m, f, z0, z1, e) => {
  const P = [], T3 = [], cut = (a, b, c, d) => { const [l, p, q, r] = [[a, b, c], [b, c, a], [c, a, b]].map(([p, q, r]) => [Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), p, q, r]).reduce((x, y) => y[0] > x[0] + 1e-6 ? y : x); if (l > e && d < 14) { const o = p.map((v, i) => (v + q[i]) / 2); cut(p, o, r, d + 1); cut(o, q, r, d + 1); return; } const s = P.length / 3; for (const v of [a, b, c]) { const t = Math.max(0, Math.min(1, (v[2] - z0) / (z1 - z0))); P.push(v[0], v[1], v[2] + f(v[0], v[1]) * t * t * (3 - 2 * t)); } T3.push(s, s + 1, s + 2); };
  for (let i = 0; i < m.t.length; i += 3) cut(...[0, 1, 2].map(k => { const j = m.t[i + k] * 3; return [m.p[j], m.p[j + 1], m.p[j + 2]]; }), 0); return { p: P, t: T3, uv: new Array(P.length / 3 * 2).fill(0) };
};
// 照使用者 2026-12-31 傳的照片：從箱頂斜切一刀，前上角整塊車色、其他黑色；中間一條帶勾的凸線，下面和前面往內收
export function caseAdv(g, P) {
  const O = soft([[-7.50, 9.76], [-6.70, 9.70], [-5.22, 8.94], [-4.78, 8.32], [-4.80, 7.80], [-5.50, 6.28], [-6.06, 5.88], [-7.08, 5.96], [-8.84, 6.24], [-9.06, 6.54], [-9.42, 7.56], [-9.48, 8.04], [-9.24, 8.38], [-8.28, 9.16]], .40), c = [-7.1, 7.8], K = { c: '#1D1E21', r: .40, g: 1, ga: .07, k: .15 }, A = [-7.50, 9.76, 0], B = [-5.88, 7.42, 0], z = 3.46, puff = (x, y) => .20 - .034 * (x + 6.6) ** 2 - .060 * (y - 8.15) ** 2, face = (y, x = -6.6) => z - .09 * (y - 7.4) + puff(x, y), e = detail.seg === 1 ? .22 : .5;
  g.two(extrude(grow(O, .975, c), 1.50, 2.34, .22, 6), { ...K, c: '#141518' }, { crease: 20 }); g.two(tube([...O, O[0]].map(([x, y]) => [x, y, 2.33]), .045, { seg: 8, straight: true }), X.hole);
  let L = extrude(O, 2.32, z + .04, .19, 9); for (const [o, n] of [[[-7, 7.4, z], [0, .09, 1]], [[-9.28, 7.52, z], [-.10, -.36, 1]], [[...B.slice(0, 2), z], [.50, -.30, 1]], [[...B.slice(0, 2), z], [.42, -.46, 1]]]) L = cutBy(L, o, n, true);
  const back = [-.822, -.569, 0], low = [-.387, -.921, 0], neg = v => v.map(q => -q), F = cutBy(L, A, back), o = { crease: 11 }; const up = m => dome(m, puff, 2.7, 3.3, e); g.two(flat(up(cutBy(F, B, low)), ...LACQ), { ...col(P[0]), r: .2, tex: lacquer(P[0] === '#F4F7FA', true) }, { crease: 34 }); g.two(up(cutBy(F, B, neg(low))), K, o); g.two(up(cutBy(L, A, neg(back))), K, o);
  g.two(tube([[-9.24, 7.95], [-6.86, 7.52], [-6.52, 7.62], [-6.40, 7.78], [-6.64, 8.14]].map(([x, y]) => [x, y, face(y, x) + .005]), [.05, .065, .065, .06, .02], { seg: 10, sub: 5 }), { c: '#34373C', r: .4, k: .25 });
  tag(g, '3275', .52, .15, mm(T(-6.74, 7.12, face(7.12, -6.74) + .012), RZ(-14), RX(-5)), { bg: '#1D1E21', fg: '#D5D8DB', M: { r: .40 } });
  g.two(box(1.0, .18, .44, .06), X.gls, { at: mm(T(-6.0, 9.36, 2.0), RZ(-27)) }); for (const s of [1, -1]) { g.put(tube([[-5.3, 8.3, s * .9], [-5.7, 8.2, s * 1.56]], .1, { seg: 10 }), X.gph); g.put(tube([[-7.7, 8.5, s * .8], [-7.8, 8.3, s * 1.56]], .1, { seg: 10 }), X.gph); }
}
export function caseNt(g, P, W) {
  const O = [[-9.72, 9.62], [-6.62, 9.40], [-5.36, 8.20], [-5.42, 6.92], [-6.40, 5.24], [-7.85, 4.98], [-10.72, 5.56], [-10.98, 6.60], [-10.22, 8.60]], c = [-8.1, 7.3], K = { c: '#23262A', r: .5, g: 1, ga: .4 };
  g.two(extrude(O, 1.50, 2.35, .22, 5), { ...K, c: '#17181B' }); g.two(extrude(grow(O, .990, c), 2.33, 3.32, .32, 6), K); g.two(tube([...O, O[0]].map(([x, y]) => [x, y, 2.34]), .045, { seg: 8, straight: true }), X.hole);
  const L = [[-9.56, 9.24], [-6.66, 9.02], [-5.76, 8.06], [-5.98, 6.72], [-6.86, 5.66], [-9.98, 7.70]]; g.two(extrude(L, 3.22, 3.44, .10, 4), { c: '#B4B8BC', r: .38, m: .55, k: .5 }); for (const s of [1, -1]) for (const [x, y] of [[-9.42, 9.02], [-6.72, 8.82], [-6.02, 7.96], [-6.92, 5.98], [-9.7, 7.78]]) bolt(g, x, y, s * 3.45, .075); tag(g, '3275', .92, .24, mm(T(-7.3, 6.62, 3.455), RZ(-28)), { bg: '#B4B8BC', fg: '#2A2C30', M: { r: .38, m: .55 } });
  g.two(box(.9, .2, .5, .06), X.gls, { at: mm(T(-8.1, 9.66, 2.1), RZ(-4)) }); for (const s of [1, -1]) { g.put(tube([[-6.4, 8.2, s * 1.0], [-6.7, 8.2, s * 1.6]], .11, { seg: 10 }), X.gph); g.put(tube([[-8.8, 8.6, s * .8], [-8.9, 8.5, s * 1.6]], .11, { seg: 10 }), X.gph); }
}
