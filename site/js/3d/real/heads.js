// 寫實動物的頭：曲面＋一根一根的毛。x 往鼻子、y 往上、z 右耳；頭的半徑大約 1.4
import { sin, cos, PI, abs, max, min, sqrt, hypot, sign, pow, exp, floor, rad, lerp, mix, clamp, smooth, add, sub, mul, norm, cross, dot, len, T, SC, RX, RY, RZ, mm, pt, along, xf, join, skin, curve, se, tube, lathe, cyl, torus, box, ell, extrude, field, flat, paint, sd, smin, smax, detail } from '../lib.js';
import { X, sheet } from './real.js';

/* ---------- 雜訊、毛、上色 ---------- */
const h3 = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
export const vn = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (a, b, t) => a + (b - a) * t; return l(l(l(h3(i, j, k), h3(i + 1, j, k), u), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
let S0 = 7; export const rnd = () => { S0 = (S0 * 1664525 + 1013904223) >>> 0; return S0 / 4294967296; }, seed = n => { S0 = n; };
// 手機版的毛：只存中心線、方向、半寬，畫的時候才正對鏡頭展開，轉到哪一面都是滿的。D 每點方向、w(i) 半寬、c(i) 顏色
const ribbon = (H, q, D, w, c) => { const W = H.w ||= [], I = H.i ||= [], n = q.length - 1; let b = W.length; q.forEach((x, i) => { const k = w(i), [r, g, l] = c(i); for (const s of i < n ? [1, -1] : [0]) { H.p.push(x[0], x[1], x[2]); H.t.push(D[i][0], D[i][1], D[i][2]); H.c.push(min(1, r), min(1, g), min(1, l), 1); W.push(k * s); } if (i < n - 1) I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else if (i < n) I.push(b, b + 1, b + 2); b += 2; }); };
export function fur(m, { per = 1700, flow, len: L, col, up = .32, w = .024, seg = 3, bend = .25, eye = [27, 20, 40], skip }) {
  const few = detail.hair, R = few && { p: [], t: [], c: [], w: [], i: [] }; if (few) { per *= few.k; w *= few.w; seg = few.seg; }
  const P = [], T3 = [], C = [], tri = m.t.length / 3, v3 = i => [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]], n3 = i => [m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]];
  for (let f = 0; f < tri; f++) {
    const [a, b, c] = [0, 1, 2].map(k => m.t[f * 3 + k]), A = v3(a), B = v3(b), D = v3(c), ar = len(cross(sub(B, A), sub(D, A))) / 2; let k = ar * per; k = floor(k) + (rnd() < k % 1 ? 1 : 0);
    while (k--) {
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const q = add(add(mul(A, 1 - u - v), mul(B, u)), mul(D, v)), N = norm(add(add(mul(n3(a), 1 - u - v), mul(n3(b), u)), mul(n3(c), v))); if (skip?.(q, N)) continue;
      const l = L(q, N) * (.72 + .5 * rnd()); if (l < .012) continue; let d = flow(q, N); d = norm(sub(d, mul(N, dot(d, N)))); const j = [rnd() - .5, rnd() - .5, rnd() - .5]; let dir = norm(add(add(mul(d, 1), mul(N, up * (.6 + .8 * rnd()))), mul(j, .34))); const [r, g, bl] = col(q, N), sh = .86 + .28 * rnd();
      let x = q; const pts = [x], ts = [dir]; for (let i = 1; i <= seg; i++) { x = add(x, mul(dir, l / seg)); pts.push(x); dir = norm(add(dir, add(mul(d, bend), [0, -bend * .35, 0]))); ts.push(dir); }
      if (few) { const ww = w * (.75 + .5 * rnd()) * .5; ribbon(R, pts, ts, i => ww * (1 - pow(i / seg, 1.6)), i => { const s = lerp(.50, 1.08, i / seg) * sh; return [r * s, g * s, bl * s]; }); continue; }
      const view = norm(sub(eye, q)), ww = w * (.75 + .5 * rnd()), sidev = i => mul(norm(cross(ts[i], view)), ww * .5 * (1 - pow(i / seg, 1.6)));
      for (let i = 0; i < seg; i++) { const s0 = sidev(i), s1 = sidev(i + 1), a0 = add(pts[i], s0), b0 = sub(pts[i], s0), a1 = add(pts[i + 1], s1), b1 = sub(pts[i + 1], s1), t0 = lerp(.50, 1.08, i / seg) * sh, t1 = lerp(.50, 1.08, (i + 1) / seg) * sh, put = (q, t, s) => { P.push(q[0], q[1], q[2]); T3.push(t[0], t[1], t[2]); C.push(min(1, r * s), min(1, g * s), min(1, bl * s), 1); }; put(a0, ts[i], t0); put(b0, ts[i], t0); put(a1, ts[i + 1], t1); if (i < seg - 1) { put(b0, ts[i], t0); put(b1, ts[i + 1], t1); put(a1, ts[i + 1], t1); } }
    }
  }
  return R || { p: P, t: T3, c: C };
}
export const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// 手機版的面比較大，兩種顏色的交界會毛毛的：交界經過的邊從中間切開，切兩輪就跟原本一樣利
const split = (m, f) => {
  const { p, n, vc: C } = m, mid = new Map(), t = [], far = (a, b) => max(abs(C[a * 3] - C[b * 3]), abs(C[a * 3 + 1] - C[b * 3 + 1]), abs(C[a * 3 + 2] - C[b * 3 + 2])) > .09;
  const half = (a, b) => { const k = min(a, b) * 2097152 + max(a, b); let i = mid.get(k); if (i !== undefined) return i; mid.set(k, i = p.length / 3); const q = [0, 1, 2].map(d => (p[a * 3 + d] + p[b * 3 + d]) / 2), v = n && norm([0, 1, 2].map(d => n[a * 3 + d] + n[b * 3 + d])); p.push(...q); if (n) n.push(...v); C.push(...f(q, v)); return i; };
  for (let i = 0; i < m.t.length; i += 3) { let a = m.t[i], b = m.t[i + 1], c = m.t[i + 2], x = far(a, b), y = far(b, c), z = far(c, a); if (!x && !y && !z) { t.push(a, b, c); continue; } if (x && y && z) { const d = half(a, b), e = half(b, c), g = half(c, a); t.push(a, d, g, d, b, e, g, e, c, d, e, g); continue; }
    while (!x || z) [a, b, c, x, y, z] = [b, c, a, y, z, x]; const d = half(a, b); if (y) { const e = half(b, c); t.push(a, d, c, d, e, c, d, b, e); } else t.push(a, d, c, d, b, c); }   // 轉到 ab 要切、ca 不用切
  m.t = t;
};
const dk = v => detail.hair ? lerp(v, 1, .62) : v;   // 毛底下的皮：手機版毛比較少，皮跟毛的顏色要接近，轉動時才不會花
export const tint = (m, f) => { m.vc = new Array(m.p.length); for (let i = 0; i < m.p.length; i += 3) { const c = f([m.p[i], m.p[i + 1], m.p[i + 2]], m.n && [m.n[i], m.n[i + 1], m.n[i + 2]]); m.vc[i] = c[0]; m.vc[i + 1] = c[1]; m.vc[i + 2] = c[2]; } if (detail.hair) for (let k = 0; k < 2; k++) split(m, f); return m; };
export const putc = (g, m, mat, o) => { g.put(m, mat, o); g.parts.at(-1).m.vc = m.vc; };   // 轉了方向，每點的顏色也要跟著
export const putFur = (g, h, at) => { if (at) { const o = h.p, t = h.t, z = pt(at, [0, 0, 0]); for (let i = 0; i < o.length; i += 3) { const q = pt(at, [o[i], o[i + 1], o[i + 2]]), d = sub(pt(at, [t[i], t[i + 1], t[i + 2]]), z); o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2]; const u = norm(d); t[i] = u[0]; t[i + 1] = u[1]; t[i + 2] = u[2]; } } g.parts.push({ hair: h, mat: { c: '#C08040', r: .5 }, id: ++g.id, layer: g.layer, spin: null, turn: g.turn }); };
// 一根長毛（瀏海、鬃毛、馬尾）：q 沿線的點
export function strand(H, q, w0, c, cam, pw = 4) { if (detail.hair) { const m = Math.max(3, Math.round((q.length - 1) / 4)); q = Array.from({ length: m + 1 }, (_, i) => q[Math.round(i / m * (q.length - 1))]); const D = q.map((_, i) => norm(sub(q[min(m, i + 1)], q[max(0, i - 1)]))); return ribbon(H, q, D, i => w0 * detail.hair.w * (1 - pow(i / m, pw)), () => c); } const n = q.length - 1, D = q.map((_, i) => norm(sub(q[min(n, i + 1)], q[max(0, i - 1)]))), V = q.map((x, i) => mul(norm(cross(D[i], sub(cam, x))), w0 * (1 - pow(i / n, pw)))); for (let m = 0; m < n; m++) for (const [i, s] of [[m, 1], [m, -1], [m + 1, 1], [m, -1], [m + 1, -1], [m + 1, 1]]) { H.p.push(q[i][0] + V[i][0] * s, q[i][1] + V[i][1] * s, q[i][2] + V[i][2] * s); H.t.push(...D[i]); H.c.push(c[0], c[1], c[2], 1); } }
export function normals(m) { const n = new Float64Array(m.p.length), v = i => [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]], key = new Map(), w = []; for (let i = 0; i < m.p.length / 3; i++) { const k = v(i).map(x => Math.round(x * 2e3)).join(); if (!key.has(k)) key.set(k, i); w.push(key.get(k)); } for (let i = 0; i < m.t.length; i += 3) { const [a, b, c] = [w[m.t[i]], w[m.t[i + 1]], w[m.t[i + 2]]], q = cross(sub(v(b), v(a)), sub(v(c), v(a))); for (const k of [a, b, c]) for (let d = 0; d < 3; d++) n[k * 3 + d] += q[d]; } m.n = []; for (let i = 0; i < w.length; i++) { const k = w[i]; m.n.push(...norm([n[k * 3], n[k * 3 + 1], n[k * 3 + 2]])); } return m; }
const M = q => [q[0], q[1], abs(q[2])], E = sd.ell, K = sd.cap;

/* ---------- 耳朵：杯子一樣的薄片，w(t) 半寬、d 厚、cup 凹多深、lean 往前傾 ---------- */
function cupEar({ H = 1.26, w = t => .6 * sqrt(max(0, 1 - pow(t, 1.55))) * (1 - .3 * t), d = .24, cup = 1.45, lean = .16, curl = 0 }) {
  const R = [], W = t => w(t) + .012; for (let i = 0; i <= 18; i++) { const t = i / 18, dd = d * sqrt(max(0, 1 - pow(t, 1.8))) + .012, o = []; for (let j = 0; j < 44; j++) { const a = j / 44 * 2 * PI, c = cos(a), s = sin(a), f = max(0, c); o.push([dd * c - f * dd * cup * pow(max(0, 1 - pow(abs(s) / .86, 2)), .6) * smooth(1, .75, t) + t * lean + curl * t * t, t * H, W(t) * s]); } R.push(o); }
  const m = normals(skin(R)); m.half = y => w(clamp(y / H, 0, 1)) + .012; m.off = y => { const t = clamp(y / H, 0, 1); return t * lean + curl * t * t; }; m.H = H; return m;
}
function putEar(g, e, A, eyeW, { out, inn, skinIn, skinOut, lo = .15, li = .36, lc = .10, per = 2300, w = .022 }) {
  const hw = e.half, IN = (q, n) => n[0] > .12 && q[0] - e.off(q[1]) > -.03 && abs(q[2]) < hw(q[1]) * .80, EW = pt(inv(A), eyeW);
  tint(e, (q, n) => IN(q, n) ? skinIn : skinOut); putc(g, e, { c: '#9A5A28', r: .75 }, { at: A });
  putFur(g, fur(e, { per, flow: (q, n) => IN(q, n) ? [.25, 1, q[2] > 0 ? -.9 : .9] : [-.1, 1, q[2] * .5], len: (q, n) => IN(q, n) ? (abs(q[2]) > hw(q[1]) * .42 ? li : lc) * (1 - .55 * q[1] / e.H) : lo, col: (q, n) => IN(q, n) ? inn(q) : out(q), up: .34, w, eye: EW }), A);
}
const inv = A => { const s = [0, 1, 2].map(i => hypot(A[i * 3], A[i * 3 + 1], A[i * 3 + 2])), R = [0, 1, 2].map(i => [0, 1, 2].map(j => A[j * 3 + i] / s[j] / s[j])); const t = [A[9], A[10], A[11]], o = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) o.push(A[i * 3 + j] / (s[i] * s[i])); for (let i = 0; i < 3; i++) o.push(-(A[i * 3] * t[0] + A[i * 3 + 1] * t[1] + A[i * 3 + 2] * t[2]) / (s[i] * s[i])); return o; };

const LINES = [];   // 嘴巴、閉起來的眼睛：旁邊的毛要剪短
/* ---------- 眼睛 ---------- */
const IRIS = {};
const irisTex = (k, { pupil = 'round', p = .5, a = '#241006', b = '#3E1F0C', rim = '#080402' }) => IRIS[k] ||= paint(256, 256, x => { const G = x.createRadialGradient(128, 128, 6, 128, 128, 128); G.addColorStop(0, a); G.addColorStop(.62, b); G.addColorStop(.88, b); G.addColorStop(.97, rim); G.addColorStop(1, rim); x.fillStyle = G; x.fillRect(0, 0, 256, 256); x.globalAlpha = .28; for (let i = 0; i < 150; i++) { const t = i / 150 * 2 * PI, r0 = 128 * p * .8, r1 = 118; x.strokeStyle = i % 2 ? '#FFFFFF' : '#000000'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(128 + r0 * cos(t), 128 + r0 * sin(t)); x.lineTo(128 + r1 * cos(t + .06), 128 + r1 * sin(t + .06)); x.globalAlpha = .06 + .16 * ((i * 7919) % 13) / 13; x.stroke(); } x.globalAlpha = 1; const Q = x.createRadialGradient(128, 128, 0, 128, 128, 128 * p); x.fillStyle = '#020101'; x.beginPath(); if (pupil === 'slit') x.ellipse(128, 128, 128 * p * 1.45, 128 * p * .50, 0, 0, 7); else if (pupil === 'bar') x.ellipse(128, 128, 128 * p * .62, 128 * p * 1.35, 0, 0, 7); else x.arc(128, 128, 128 * p, 0, 7); x.filter = 'blur(2px)'; x.fill(); });
function eyes(g, at, S, F, eyeW, mood) {
  const Z = F.E, eW = pt(inv(at), eyeW); for (const s of [1, -1]) {
    const mz = v => [v[0], v[1], v[2] * s], V = (u, v) => add(add(F.e0, mul(F.ax, u)), mul(F.av, v)), onto = q => { q = add(q, mul(F.look, .3)); for (let k = 0; k < 30; k++) { const w = F.f0(q); if (w < .004) break; q = sub(q, mul(F.look, w * .8)); } return mz(add(q, mul(F.look, .004))); };
    if (Z.shut) { const L = []; for (let i = 0; i <= 26; i++) { const u = lerp(-1.02, 1.05, i / 26); L.push(onto(V(Z.w * u, -Z.h * (Z.arc ?? .35) * (1 - u * u) + (Z.arc < 0 ? Z.h * .1 : 0)))); } LINES.push(...L); g.put(tube(L, L.map((_, i) => lerp(.012, .034, sin(i / 26 * PI))), { seg: 10, straight: true }), { c: Z.line || '#0C0706', r: .5 }, { at });
      if (Z.lash) for (let i = 4; i < 25; i += 2) { const q = L[i], d = norm(add(mul(mz(F.look), .7), [0, -.5, (i - 13) * .05 * s])); g.put(tube([q, add(q, mul(d, .13))], [.012, .003], { seg: 5 }), { c: '#0C0706', r: .5 }, { at, id: 41 }); } continue; }
    const c = mz(sub(F.e0, mul(F.look, Z.r - (Z.out ?? .010)))), gz = norm(add(mul(mz(F.look), 1 - (Z.gaze ?? .35)), mul(norm(sub(eW, c)), Z.gaze ?? .35))), A = mm(at, along(c, gz)), k = Z.r * (Z.ik ?? .70);
    g.put(flat(ell(Z.r, Z.r, Z.r, 24), -k, -k, k, k, [1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0]), { c: Z.white || '#120905', r: .03, k: 1, tex: irisTex(S.id, Z.iris) }, { at: A });
    { const c1 = pt(at, c), W = norm(sub(eyeW, c1)), R = Z.r + .0015, n = norm(add(W, [-.30, .62 * (Z.hi ?? 1), -.05])), q = add(c1, mul(n, R)), a = Z.w * .19; g.put(ell(a, .004, a * .82, 12), { c: '#FFFFFF', r: .5, e: 2.4 }, { at: along(q, n) }); const n2 = norm(add(W, [.34, -.30, .1])), q2 = add(c1, mul(n2, R)); g.put(ell(a * .3, .003, a * .25, 8), { c: '#DDE8F2', r: .5, e: .7 }, { at: along(q2, n2) }); }
    if (Z.lid !== undefined && s > 0) { const c0 = sub(F.e0, mul(F.look, Z.r - (Z.out ?? .010))), R2 = Z.r + .030, ln = u => Z.h * Z.lid + (Z.tilt || 0) * u - .55 * u * u, lo = u => -Z.h * (Z.low ?? 9) + .55 * u * u, uv = p => { const d = sub(p, c0); return [dot(d, F.ax), dot(d, F.av), dot(d, F.look), len(d)]; }, lm = field(p => { const [u, v, w, r] = uv(p); return smax(smax(r - R2, Z.r + .003 - r, .012), smin(ln(u) - v, v - lo(u), .01), .014); }, c0.map(v => v - R2 - .05), c0.map(v => v + R2 + .05), .02); tint(lm, p => { const [u, v] = uv(p), e = min(abs(ln(u) - v), abs(v - lo(u))); return mixc(hx(Z.line || '#0C0706'), mul(S.lidc || S.skin(p), .86 + .2 * vn(p[0] * 9, p[1] * 9, p[2] * 9)), smooth(.018, .055, e)); }); for (const k of [1, -1]) putc(g, lm, { c: '#8A5022', r: .72 }, { at: mm(at, SC(1, 1, k)) }); }
    const rim = []; for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * PI, u = Z.w * 1.03 * cos(a), v0 = Z.h * 1.04 * (1 - Z.tip * cos(a)) * sin(a) - .02 * u, v = clamp(v0, -Z.h * (Z.dn ?? 1.1), Z.h * (Z.up ?? 1.1)); rim.push(onto(V(u, v))); } g.put(tube([...rim, rim[0], rim[1]], Z.rim ?? .026, { seg: 10, straight: true }), { c: Z.line || '#080505', r: .25, k: .6 }, { at });
  }
}
// 眼窩：找到眼睛在臉上的位置，挖一個跟眼睛一樣形狀的洞
function socket(S, mood) {
  const Z = { tip: .25, ...S.eye, ...(S.eye[mood] || {}) }, look = norm(Z.look), f0 = S.f0; let e0 = add(Z.c, mul(look, 1.2)); for (let k = 0; k < 90; k++) { const v = f0(e0); if (abs(v) < .002) break; e0 = sub(e0, mul(look, v * .7)); } const rt = norm(cross([0, 1, 0], look)), a = rad(Z.a ?? 0), ax = norm(add(mul(rt, -cos(a)), [0, -sin(a), 0])), ay = norm(cross(look, ax)), av = ay[1] < 0 ? mul(ay, -1) : ay;
  const eye = p => { if (Z.shut) return 9; const d = sub(M(p), e0), u = dot(d, ax), v = dot(d, av), w = dot(d, look); if (hypot(u, v, w) > Z.w * 2.4) return hypot(u, v, w) - Z.w; const o = E([u, v + .02 * u, w], [0, 0, 0], [Z.w, Z.h * (1 - Z.tip * clamp(u / Z.w, -1, 1)), Z.r * 1.4]); return max(o, v - Z.h * (Z.up ?? 9), -v - Z.h * (Z.dn ?? 9)); };
  return { f0, E: Z, e0, look, ax, av, eye };
}
// 沿著臉畫一條線（嘴、鼻溝）：給前後兩個座標，往 dir 的反方向貼到臉上
const stick = (f, q, dir) => { let x = add(q, mul(dir, .8)); for (let k = 0; k < 50; k++) { const w = f(x); if (w < .004) break; x = sub(x, mul(dir, w * .8)); } return x; };
const seam = (g, at, f, pts, r, mat = { c: '#1A0E0A', r: .4 }, dir = [1, 0, 0]) => { const L = curve(pts.map(q => stick(f, q, norm(q[3] || dir))), 5); LINES.push(...L); g.put(tube(L, r, { seg: 8, straight: true }), mat, { at }); }, nearLine = q => { let b = 9; for (const c of LINES) { const d = abs(c[0] - q[0]) + abs(c[1] - q[1]) + abs(c[2] - q[2]); if (d < b) b = d; } return b; };
const whisk = (g, at, eW, list, c, w0 = .008) => { const W = { p: [], t: [], c: [] }; for (const [o, d0, l] of list) { let a = o, d = norm(d0); if (detail.hair) { const q = [a], D = [d]; for (let k = 0; k < 4; k++) { q.push(a = add(a, mul(d, l / 4))); D.push(d = norm(add(d, [-.075, -.09, 0]))); } ribbon(W, q, D, k => w0 * 1.3 * (1 - k / 4), () => c); continue; } for (let k = 0; k < 6; k++) { const b = add(a, mul(d, l / 6)), v = norm(cross(sub(b, a), sub(eW, a))), wa = w0 * (1 - k / 6), wb = w0 * (1 - (k + 1) / 6); for (const [q, w] of [[a, wa], [a, -wa], [b, wb], [a, -wa], [b, -wb], [b, wb]]) { W.p.push(...add(q, mul(v, w))); W.t.push(...d); W.c.push(...c, 1); } a = b; d = norm(add(d, [-.05, -.06, 0])); } } putFur(g, W, at); };
const teeth = (g, at, list) => { for (const [p, d, h, r, z = 1] of list) g.put(xf(lathe([[r, 0], [r * .95, h * .5], [r * .6, h * .85], [.004, h]], { seg: 14 }), mm(along(p, d), SC(1, 1, z))), { c: '#FFFBF0', r: .2, k: .6 }, { at, id: 40 }); };
// 笑開的嘴：上緣、下緣兩條往上彎的弧線中間挖空
const maw = ({ x, y, w, h, k = .3, d = 1.2 }) => p => { const z = abs(p[2]) / w, yu = y + k * h * z * z, yl = y - h * (1 - z * z) + k * h * z * z; return max(p[1] - yu, yl - p[1], abs(p[2]) - w, x - d - p[0]); };

const lipc = '#0A0807', dark = p => hx(p[0] < 1.2 ? '#160506' : '#2A0B0E');

/* ---------- 七隻動物 ---------- */
export const HEADS = {
  dog(mood) {
    const C = { red: hx('#BD7233'), deep: hx('#82471C'), gold: hx('#D69B58'), cream: hx('#F4EADA') }, gape = { open: 14, happy: 20, sleep: 0 }[mood], G = rad(gape), hj = [.30, -.80], jx = (x, y) => { const a = x - hj[0], b = y - hj[1]; return [hj[0] + a * cos(G) + b * sin(G), hj[1] - a * sin(G) + b * cos(G), 0]; }, j0 = jx(.45, -1.0), j1 = jx(1.92, -1.06), m0 = jx(.95, -.80), m1 = jx(2.6, -.98);
    const pale = p => { const z = abs(p[2]), x = p[0], y = p[1], side = smooth(.20, .40, z) * smooth(.70, 1.2, x) * smooth(.0, -.24, y - .06 * (x - 1.2)), low = smooth(-.50, -.86, y), cheek = smooth(-.10, -.46, y - .20 * smooth(-.4, 1.0, x)) * smooth(-.35, .35, x) * smooth(.3, .6, z), brow = 1 - smooth(.09, .23, hypot((x - 1.14) * .7, y - .62, z - .40)), neck = smooth(-1.0, -1.7, y) * smooth(-1.5, -.6, x); return clamp(max(side, low * smooth(-1.2, -.2, x), cheek, brow * .75, neck)); }, nose = [2.62, -.34, 0];
    return { id: 'dog', C, pale, H: 1.0,
      f0: p => { const z = abs(p[2]), q = [p[0], p[1], z]; let d = E(p, [-.35, .22, 0], [1.36, 1.24, 1.42]); d = smin(d, E(p, [.52, .34, 0], [.80, .74, 1.04]), .5); d = smin(d, E(q, [.0, -.52, .82], [1.0, .92, .76]), .5); d = smin(d, K(p, [.95, -.42, 0], [2.16, -.55, 0], .68, .43), .42); d = smin(d, E(q, [1.62, -.74, .24], [.74, .25, .27]), .16); let j = K(p, j0, j1, .47, .27); j = smin(j, E(p, [j1[0] - .3, j1[1] - .02, 0], [.62, .22, .36]), .12); d = smin(d, j, .16); d = smin(d, K(p, [-.55, -.7, 0], [-1.35, -2.7, 0], 1.12, 1.25), .6); return smin(d, E(q, [1.02, .40, .44], [.3, .2, .3]), .22); },
      cav: gape ? p => { const z = abs(p[2]), t = clamp((p[0] - .7) / 1.7), yt = lerp(-.80, -.93, t) + .10 * z, yb = lerp(m0[1], m1[1], t) - .02; return max(max(p[1] - yt, yb - p[1]), z - lerp(.72, .34, t), .74 - p[0]); } : null,
      eye: { c: [1.04, .14, .585], look: [.90, 0, .36], a: -10, w: .222, h: .156, r: .245, iris: { p: .5, a: '#241006', b: '#3E1F0C' }, happy: { h: .15, dn: .55, up: .8 }, sleep: { shut: 1 } },
      skin: p => mixc(mixc(C.red, C.deep, .45), mul(C.cream, dk(.72)), pale(p)),
      flow: p => { const d = norm(sub(p, [nose[0] + .2, nose[1], 0])), back = smooth(.6, -.8, p[0]), nk = smooth(-1.0, -1.8, p[1]); return norm(add(add(mul(d, 1 - .5 * back), [-.55 * back, -.42 * back * smooth(.9, -.5, p[1]), 0]), mul([-.25, -1, 0], nk * 1.6))); },
      len: p => { const x = p[0], y = p[1], muz = smooth(.75, 1.35, x), ck = smooth(.45, 1.0, abs(p[2])) * smooth(.35, -.5, y) * smooth(1.0, .2, x), nk = smooth(-.9, -1.5, y); let l = lerp(.22, .08, muz); l = lerp(l, .56, ck); l = max(l, .62 * nk * smooth(1.6, .6, x)); return x > 2.2 ? min(l, .045) : l; },
      col: p => { const k = pale(p), n = vn(p[0] * 3, p[1] * 3, p[2] * 3); let c = mixc(C.red, C.deep, .06 + .34 * n * smooth(.5, -1.2, p[0]) + .20 * smooth(.9, 1.3, p[1]) + .22 * smooth(.28, .0, abs(p[2])) * smooth(.3, .8, p[1])); c = mixc(c, C.gold, .45 * smooth(.35, 1.1, abs(p[2])) + .15 * n); c = mixc(c, C.cream, k); const mask = smooth(.34, .18, hypot(p[0] - 2.42, (p[1] + .46) * .8, p[2] * .7)); return mixc(c, hx('#4A3324'), mask * .5); },
      skip: q => q[1] < -1.75 || q[0] > 2.38 && hypot(q[1] - nose[1], q[2]) < .33,
      parts(g, at, F, eW) {
        const nf = p => { const z = abs(p[2]), q = [p[0], p[1], z]; let d = E(p, [2.50, -.34, 0], [.27, .235, .325]); d = smin(d, E(q, [2.46, -.40, .19], [.22, .19, .17]), .08); d = smax(d, -E(q, [2.76, -.39, .145], [.14, .055, .07]), .05); d = smax(d, -E(q, [2.66, -.47, .29], [.12, .028, .08]), .04); return smax(d, -sd.box(p, [2.78, -.5, 0], [.1, .2, .009], .004), .03); }; g.put(field(nf, [2.0, -.9, -.5], [3.0, .05, .5], .022), { c: '#0B0A0A', r: .34, k: .5, g: 2, ga: .4 }, { at });
        if (gape) { const q = jx, tn = curve([q(.9, -.94), q(1.4, -.88), q(1.8, -.86), q(2.06, -.89), q(2.22, -.98)].map(v => [v[0], v[1], 0]), 7), tr = tn.map((_, i) => { const t = i / (tn.length - 1); return [lerp(.38, .27, t) * sqrt(max(.02, 1 - pow(t, 6))), .07 * sqrt(max(.05, 1 - pow(t, 8)))]; }); g.put(tube(tn, tr, { seg: 26, straight: true, up: [0, 1, 0], cap: 'round' }), { c: '#C96A74', r: .36, k: .6, g: 5, ga: .25 }, { at });
          const L = []; for (const s of [1, -1]) { L.push([[...q(2.02, -.93).slice(0, 2), .25 * s], [.1, 1, .1 * s], .13, .038], [[2.16, -.86, .29 * s], [.05, -1, 0], .13, .038]); for (let i = 0; i < 3; i++) L.push([[...q(2.11, -.92).slice(0, 2), (.04 + i * .065) * s], [.1, 1, 0], .07, .03], [[2.30, -.86, (.04 + i * .065) * s], [.05, -1, 0], .07, .03]); } teeth(g, at, L); }
        else for (const s of [1, -1]) g.put(tube([[2.60, -.56, 0], [2.55, -.74, .02 * s], [2.42, -.84, .13 * s], [2.05, -.90, .30 * s], [1.55, -.87, .47 * s], [1.12, -.70, .64 * s]], [.022, .024, .026, .028, .026, .012], { seg: 8 }), { c: '#1A0E0A', r: .4 }, { at });
        const W = []; for (const s of [1, -1]) for (let i = 0; i < 9; i++) W.push([[1.9 - .12 * (i % 3), -.52 - .08 * floor(i / 3), .46 * s], [.15 - .25 * (i % 3), .10 - .16 * floor(i / 3), s], .7 + .45 * rnd()]); whisk(g, at, eW, W, [.16, .13, .12]);
      },
      ears(g, at, eyeW) { for (const s of [1, -1]) putEar(g, cupEar({}), mm(at, SC(1, 1, s), T(-.34, 1.12, .92), RX(20), RY(-22), RZ(-6)), eyeW, { out: q => mixc(C.red, C.deep, .10 + .5 * q[1] / 1.26), inn: q => mixc(hx('#F2E6D6'), hx('#C9A48C'), .15 + .5 * q[1] / 1.26), skinIn: hx('#B98F80'), skinOut: mul(C.red, .75) }); },
      helm: { C: [-.42, .30, 0], R: [1.70, 1.56, 1.74], cut: [-.62, 1.0], hole: [[-.30, 1.62, 1.22, .605, .84, .65]] } };
  },
  cat(mood) {
    const C = { blue: hx('#76818F'), deep: hx('#4C5663'), lite: hx('#A3ADB8'), white: hx('#F5F3F0') }, pale = p => { const z = abs(p[2]), x = p[0], y = p[1], muz = smooth(.40, .75, x) * smooth(-.10, -.28, y - .22 * smooth(.35, .0, z)), blaze = smooth(.20, .09, z - .10 * smooth(.6, -.2, y)) * smooth(.75, .45, y) * smooth(.4, .8, x), low = smooth(-.62, -.92, y) * smooth(-.6, .1, x), neck = smooth(-1.0, -1.5, y) * smooth(-1.4, -.6, x); return clamp(max(muz, blaze, low, neck)); }, op = mood === 'happy', cav = maw({ x: 1.5, y: -.66, w: .30, h: .22, k: .3, d: .5 });
    return { id: 'cat', C, pale,
      f0: p => { const q = M(p); let d = E(p, [-.35, .20, 0], [1.34, 1.24, 1.44]); d = smin(d, E(q, [.10, -.46, .74], [.98, .82, .74]), .45); d = smin(d, E(p, [.72, .06, 0], [.66, .55, .62]), .4); d = smin(d, E(q, [1.20, -.44, .25], [.40, .30, .32]), .14); d = smin(d, E(p, [1.02, -.84, 0], [.42, .26, .36]), .16); d = smin(d, E(p, [1.34, -.14, 0], [.22, .20, .19]), .18); return smin(d, K(p, [-.55, -.7, 0], [-1.35, -2.7, 0], 1.10, 1.25), .6); },
      cav: op ? cav : null,
      eye: { c: [.72, .17, .545], look: [.90, .02, .40], a: -10, w: .305, h: .262, r: .345, tip: .12, ik: .95, gaze: .6, out: -.052, rim: .019, iris: { pupil: 'slit', p: .40, a: '#A7B04C', b: '#C98A24', rim: '#3A2408' }, open: { lid: .86 }, happy: { lid: .66, tilt: -.26, low: .40 }, sleep: { shut: 1, arc: .3 } },
      skin: p => mixc(mul(C.blue, dk(.7)), mul(C.white, dk(.78)), pale(p)),
      flow: p => { const d = norm(sub(p, [1.7, -.2, 0])), b = smooth(.5, -.6, p[0]), nk = smooth(-1.0, -1.8, p[1]); return norm(add(add(d, [-.5 * b, -.45 * b, 0]), mul([-.25, -1, 0], nk * 1.6))); },
      len: p => { const x = p[0], ck = smooth(.5, 1.05, abs(p[2])) * smooth(.2, -.5, p[1]); let l = lerp(.20, .075, smooth(.75, 1.2, x)); l = lerp(l, .34, ck); return max(l, .5 * smooth(-.95, -1.5, p[1])); },
      col: p => { const n = vn(p[0] * 2.6, p[1] * 2.6, p[2] * 2.6); let c = mixc(C.blue, C.deep, .30 * n + .22 * smooth(.6, 1.2, p[1])); c = mixc(c, C.lite, .25 * smooth(.4, 1.1, abs(p[2]))); return mixc(c, C.white, pale(p)); },
      skip: q => q[1] < -1.75 || q[0] > 1.46 && q[1] > -.30 && q[1] < .02 && abs(q[2]) < .15,
      parts(g, at, F, eW) {
        const nf = p => { const q = M(p); let d = E(p, [1.46, -.15, 0], [.16, .095, .185]); d = smin(d, E(p, [1.47, -.26, 0], [.13, .09, .075]), .07); d = smax(d, -E(q, [1.60, -.20, .095], [.09, .032, .05]), .03); return d; }; g.put(field(nf, [1.2, -.45, -.3], [1.75, .02, .3], .016), { c: '#B77B78', r: .42, k: .3, g: 2, ga: .4 }, { at });
        seam(g, at, F.f0, [[1.6, -.32, 0], [1.6, -.46, 0]], .014, { c: '#5A3532', r: .5 }); if (!op) for (const s of [1, -1]) seam(g, at, F.f0, [[1.6, -.46, 0], [1.6, -.575, .10 * s], [1.55, -.61, .24 * s], [1.45, -.56, .38 * s, [.8, 0, .6 * s]], [1.3, -.46, .50 * s, [.6, 0, .8 * s]]], .013, { c: '#4A2C2A', r: .5 });
        if (op) { g.put(ell(.24, .06, .20), { c: '#D77F86', r: .4, k: .6 }, { at: mm(at, T(1.27, -.84, 0), RZ(-10)) }); teeth(g, at, [1, -1].flatMap(s => [[[1.40, -.68, .17 * s], [.05, -1, 0], .10, .026]])); }
        const W = []; for (const s of [1, -1]) for (let i = 0; i < 12; i++) W.push([[1.38 - .07 * (i % 4), -.40 - .07 * floor(i / 4), .40 * s], [.25 - .2 * (i % 4), .22 - .2 * floor(i / 4), s], 1.5 + .5 * rnd()]); for (const s of [1, -1]) for (let i = 0; i < 3; i++) W.push([[.92, .62, (.5 + .07 * i) * s], [.35, 1, .25 * s], .6]); whisk(g, at, eW, W, [.95, .95, .95], .009);
      },
      ears(g, at, eyeW) { const w = t => .64 * pow(max(0, 1 - pow(t, 1.35)), .62); for (const s of [1, -1]) putEar(g, cupEar({ H: 1.06, w, d: .20 }), mm(at, SC(1, 1, s), T(-.30, 1.08, .92), RX(24), RY(-26), RZ(-4)), eyeW, { out: q => mixc(C.blue, C.deep, .2 + .4 * q[1]), inn: q => mixc(hx('#D9C6C2'), C.blue, .15 + .5 * q[1]), skinIn: hx('#C79A94'), skinOut: mul(C.blue, .7), li: .42, lc: .06, lo: .12 }); },
      helm: { C: [-.42, .28, 0], R: [1.68, 1.55, 1.74], cut: [-.62, 1.0], hole: [[-.28, 1.55, 1.24, .60, .80, .66]] } };
  },
  rabbit(mood) {
    const C = { white: hx('#F7F5F3'), cream: hx('#E9DED6'), pink: hx('#E3A8A6') }, op = mood === 'happy', cav = maw({ x: 1.75, y: -.70, w: .22, h: .24, k: .2, d: .45 });
    return { id: 'rabbit', C, pale: () => 1,
      f0: p => { const q = M(p); let d = E(p, [-.40, .22, 0], [1.28, 1.16, 1.20]); d = smin(d, K(p, [.35, -.06, 0], [1.26, -.36, 0], .88, .52), .4); d = smin(d, E(q, [.12, -.60, .54], [.88, .72, .60]), .4); d = smin(d, E(q, [1.44, -.44, .18], [.42, .32, .28]), .16); d = smin(d, E(p, [1.22, -.84, 0], [.44, .24, .32]), .16); return smin(d, K(p, [-.55, -.7, 0], [-1.35, -2.7, 0], 1.12, 1.25), .6); },
      cav: op ? cav : null,
      eye: { c: [.42, .26, .70], look: [.62, .06, .78], a: -6, w: .275, h: .25, r: .31, tip: .08, ik: .95, line: '#C98A88', rim: .028, iris: { p: .55, a: '#2A0E08', b: '#5A2314', rim: '#1A0805' }, happy: { lid: .66, tilt: -.16, low: .34 }, sleep: { shut: 1, arc: .35, line: '#6A4442' } },
      skin: () => hx('#E6CFC9'),
      flow: p => { const d = norm(sub(p, [2.1, -.2, 0])), b = smooth(.5, -.6, p[0]), nk = smooth(-1.0, -1.8, p[1]); return norm(add(add(d, [-.5 * b, -.45 * b, 0]), mul([-.25, -1, 0], nk * 1.6))); },
      len: p => { const x = p[0]; let l = lerp(.26, .10, smooth(.7, 1.4, x)); l = lerp(l, .42, smooth(.5, 1.0, abs(p[2])) * smooth(.1, -.6, p[1])); return max(l, .55 * smooth(-.95, -1.5, p[1])); },
      col: p => mixc(C.white, C.cream, .45 * vn(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2) + .25 * smooth(1.3, 1.8, p[0])),
      skip: q => q[1] < -1.75 || q[0] > 1.68 && q[1] > -.42 && q[1] < -.10 && abs(q[2]) < .14,
      parts(g, at, F, eW) {
        const nf = p => { const q = M(p); let d = E(p, [1.72, -.26, 0], [.15, .10, .17]); d = smin(d, E(p, [1.74, -.36, 0], [.11, .10, .05]), .06); return smax(d, -E(q, [1.86, -.30, .10], [.08, .028, .06]), .03); }; g.put(field(nf, [1.45, -.6, -.3], [2.0, -.08, .3], .016), { c: '#D9918F', r: .5, k: .2 }, { at });
        seam(g, at, F.f0, [[1.9, -.44, 0], [1.9, -.62, 0]], .016, { c: '#A56A66', r: .5 }); if (!op) for (const s of [1, -1]) seam(g, at, F.f0, [[1.9, -.62, 0], [1.85, -.70, .10 * s], [1.75, -.70, .24 * s], [1.6, -.62, .36 * s, [.8, 0, .6 * s]]], .013, { c: '#8A5450', r: .5 });
        for (const s of [1, -1]) g.put(box(.05, op ? .27 : .10, .095, .02), { c: '#FFFBF0', r: .2, k: .6 }, { at: mm(at, T(1.70, op ? -.80 : -.73, .052 * s)) }); const W = []; for (const s of [1, -1]) for (let i = 0; i < 10; i++) W.push([[1.55 - .07 * (i % 4), -.38 - .07 * floor(i / 4), .42 * s], [.2 - .2 * (i % 4), .15 - .18 * floor(i / 4), s], 1.3 + .5 * rnd()]); whisk(g, at, eW, W, [.96, .95, .95]);
      },
      ears(g, at, eyeW) { const w = t => .50 * pow(sin(PI * clamp(.13 + .87 * t)), .62) * (1 - .12 * t) + .0; for (const s of [1, -1]) putEar(g, cupEar({ H: 2.38, w, d: .20, cup: 1.45, lean: -.12, curl: -.50 }), mm(at, SC(1, 1, s), T(-.42, .98, .42), RX(s > 0 ? 13 : 17), RY(-30), RZ(17)), eyeW, { out: q => mixc(C.white, C.cream, .3 * vn(q[1] * 3, q[2] * 3, 1)), inn: () => hx('#E8AEA5'), skinIn: hx('#D98F88'), skinOut: hx('#E0D2CC'), li: .10, lc: .02, lo: .16, per: 1900 }); },
      helm: { C: [-.44, .26, 0], R: [1.60, 1.48, 1.52], cut: [-.62, .98], hole: [[-.42, 1.72, .62, .50, .62, .52]] } };
  },
  chihuahua(mood) {
    const C = { fawn: hx('#D3A172'), deep: hx('#9A6A40'), cream: hx('#F0DCC2'), mask: hx('#6E4B33') }, op = mood === 'happy', cav = maw({ x: 1.95, y: -.78, w: .36, h: .30, k: .75, d: .75 }), bc = [.86, .10, .62];
    const pale = p => clamp(max(smooth(-.55, -.85, p[1]) * smooth(-.6, .2, p[0]), smooth(.16, .34, abs(p[2])) * smooth(.95, 1.3, p[0]) * smooth(-.15, -.35, p[1]), smooth(-1.0, -1.6, p[1]) * smooth(-1.4, -.6, p[0]), .7 * (1 - smooth(.08, .22, hypot((p[0] - 1.05) * .6, p[1] - .66, abs(p[2]) - .42)))));
    return { id: 'chihuahua', C, pale,
      f0: p => { const q = M(p); let d = E(p, [-.28, .42, 0], [1.38, 1.32, 1.38]); d = smin(d, E(p, [.62, .52, 0], [.66, .72, .95]), .4); d = smin(d, E(q, [.18, -.44, .56], [.86, .70, .66]), .4); d = smin(d, K(p, [.85, -.42, 0], [1.72, -.56, 0], .54, .34), .26); d = smin(d, E(q, [1.40, -.66, .20], [.50, .22, .23]), .14); d = smin(d, K(p, [.7, -.86, 0], [1.50, -.92, 0], .34, .22), .14); d = smin(d, E(q, bc, [.42, .43, .42]), .10); return smin(d, K(p, [-.55, -.7, 0], [-1.35, -2.7, 0], .98, 1.2), .6); },
      cav: op ? cav : null,
      eye: { c: bc, look: [.90, -.03, .43], a: 7, w: .345, h: .315, r: .40, tip: .06, ik: .82, gaze: .5, out: .055, rim: .030, hi: .10, white: '#E9DDD2', tilt: -.16, iris: { p: .55, a: '#1C0B05', b: '#4A2412', rim: '#0A0402' }, open: { lid: .20, low: .86 }, happy: { lid: .02, low: .42 }, sleep: { shut: 1, arc: .5 } },   // 半瞇眼、又大又凸
      skin: p => mixc(mul(C.fawn, dk(.8)), mul(C.cream, dk(.82)), pale(p)),
      flow: p => { const d = norm(sub(p, [2.1, -.3, 0])), nk = smooth(-1.0, -1.8, p[1]); return norm(add(d, mul([-.25, -1, 0], nk * 1.4))); },
      len: p => max(lerp(.085, .05, smooth(.8, 1.4, p[0])), .24 * smooth(-1.0, -1.6, p[1])),
      col: p => { const n = vn(p[0] * 3, p[1] * 3, p[2] * 3), z = abs(p[2]); let c = mixc(C.fawn, C.deep, .25 * n + .18 * smooth(.9, 1.5, p[1]) + .35 * smooth(.62, .40, hypot(p[0] - 1.1, p[1] - .1, z - .75))); c = mixc(c, C.cream, pale(p)); return mixc(c, C.mask, .55 * smooth(.42, .15, hypot(p[0] - 1.95, p[1] + .40, p[2] * .8))); },
      skip: q => q[1] < -1.75 || q[0] > 1.90 && hypot(q[1] + .36, q[2]) < .22,
      parts(g, at, F, eW) {
        const nf = p => { const q = M(p); let d = E(p, [1.98, -.36, 0], [.20, .16, .215]); d = smin(d, E(q, [1.96, -.40, .12], [.16, .13, .11]), .06); d = smax(d, -E(q, [2.17, -.38, .10], [.10, .036, .048]), .035); return smax(d, -sd.box(p, [2.18, -.48, 0], [.08, .14, .007], .003), .02); }; g.put(field(nf, [1.6, -.75, -.35], [2.4, -.1, .35], .017), { c: '#14100F', r: .34, k: .5, g: 2, ga: .4 }, { at });
        // 壞笑：一邊嘴角翹得比另一邊高
        seam(g, at, F.f0, [[2.2, -.50, 0], [2.2, -.66, 0]], .015); if (!op) for (const s of [1, -1]) { const u = s > 0 ? .17 : .02; seam(g, at, F.f0, [[2.2, -.66, 0], [2.1, -.76, .10 * s, [.95, -.1, .3 * s]], [1.9, -.80, .24 * s, [.85, -.1, .5 * s]], [1.62, -.80 + u * .35, .38 * s, [.6, -.1, .8 * s]], [1.36, -.74 + u * .9, .50 * s, [.4, -.05, .9 * s]], [1.16, -.64 + u * 1.5, .58 * s, [.3, 0, .95 * s]]], .024, { c: '#1A0D09', r: .45 }); }
        else { g.put(ell(.42, .06, .23), { c: '#C96A74', r: .36, k: .6 }, { at: mm(at, T(1.48, -1.02, 0), RZ(-8)) }); teeth(g, at, [1, -1].flatMap(s => [[[1.72, -.80, .22 * s], [.05, -1, 0], .13, .034], ...[0, 1, 2].map(i => [[1.83, -.80, (.035 + i * .06) * s], [.05, -1, 0], .06, .026])])); }
        const W = []; for (const s of [1, -1]) for (let i = 0; i < 6; i++) W.push([[1.55 - .1 * (i % 3), -.50 - .08 * floor(i / 3), .36 * s], [.1 - .25 * (i % 3), .1 - .2 * floor(i / 3), s], .6 + .3 * rnd()]); whisk(g, at, eW, W, [.14, .11, .1]);
      },
      ears(g, at, eyeW) { const w = t => .70 * pow(sin(PI * clamp(.20 + .80 * t)), .70); for (const s of [1, -1]) putEar(g, cupEar({ H: 1.55, w, d: .20, cup: 1.5, lean: .06 }), mm(at, SC(1, 1, s), T(-.42, .86, 1.06), RX(47), RY(-34), RZ(-2)), eyeW, { out: q => mixc(C.fawn, C.deep, .25 + .25 * q[1]), inn: () => hx('#E8C6AE'), skinIn: hx('#CF9A84'), skinOut: mul(C.fawn, .75), li: .16, lc: .03, lo: .07, per: 2300, w: .018 }); },
      helm: { C: [-.50, .54, 0], R: [1.60, 1.46, 1.60], cut: [-.42, 1.36], back: 10, hole: [[-.36, 1.24, 1.50, .52, .62, .62]] } };
  },
  bull(mood) {
    const C = { black: hx('#2A211E'), deep: hx('#120E0D'), brown: hx('#5A4032'), muz: hx('#3A3231') }, op = mood === 'happy', cav = maw({ x: 2.4, y: -1.42, w: .42, h: .20, k: .5, d: .7 });
    return { id: 'bull', C, pale: () => 0,
      f0: p => { const q = M(p); let d = E(p, [-.38, .36, 0], [1.22, 1.16, 1.26]); d = smin(d, E(p, [.30, .68, 0], [.72, .52, .98]), .4); d = smin(d, K(p, [.25, .12, 0], [1.95, -.86, 0], .96, .62), .4); d = smin(d, E(p, [2.02, -.98, 0], [.60, .50, .72]), .25); d = smin(d, E(q, [2.22, -.86, .38], [.34, .30, .30]), .14); d = smin(d, K(p, [.05, -.72, 0], [1.75, -1.44, 0], .66, .40), .3); d = smin(d, E(q, [.55, .42, .78], [.34, .20, .28]), .2); d = smin(d, K(p, [-.45, -.5, 0], [-1.25, -2.7, 0], 1.25, 1.45), .6); return smax(d, -E(q, [2.52, -.84, .40], [.20, .13, .12]), .08); },
      cav: op ? cav : null,
      eye: { c: [.55, .18, .80], look: [.52, .06, .85], a: 8, w: .26, h: .205, r: .29, tip: .12, ik: .92, rim: .032, white: '#CFC4B8', iris: { pupil: 'bar', p: .5, a: '#2A1509', b: '#6A3C1E', rim: '#080403' }, open: { lid: .62, tilt: .10 }, happy: { lid: .42, tilt: -.12, low: .50 }, sleep: { shut: 1 } },   // 眉頭壓低
      skin: p => p[0] > 2.02 - .4 * smooth(-.9, -1.3, p[1]) ? C.muz : mul(C.black, dk(.55)),
      flow: p => { const fh = smooth(.35, .75, p[1]) * smooth(-.6, .2, p[0]), n = vn(p[0] * 3.2, p[1] * 3.2, p[2] * 3.2) * 9; return norm(add(add(mul(norm(sub(p, [2.7, -.9, 0])), 1 - .7 * fh), mul([0, sin(n), cos(n)], .9 * fh)), mul([-.25, -1, 0], smooth(-1.1, -1.8, p[1])))); },   // 額頭捲毛
      len: p => { const fh = smooth(.45, .8, p[1]) * smooth(-.6, .2, p[0]) * smooth(1.2, .8, p[0]); return max(lerp(.085, .055, smooth(1.0, 1.8, p[0])), .24 * fh, .20 * smooth(-1.0, -1.6, p[1])); },
      col: p => { const n = vn(p[0] * 2.4, p[1] * 2.4, p[2] * 2.4); return mixc(mixc(C.black, C.deep, .5 * n), C.brown, .5 * smooth(.45, .8, p[1]) * smooth(-.6, .3, p[0]) + .3 * smooth(1.5, 1.9, p[0])); },
      skip: q => q[1] < -2.0 || q[0] > 2.12 - .35 * smooth(-.95, -1.25, q[1]) && q[1] < -.42,
      parts(g, at, F) {
        for (const s of [1, -1]) { seam(g, at, F.f0, [[2.8, -1.30, 0], [2.7, -1.34, .22 * s], [2.45, -1.36, .45 * s, [.8, 0, .6 * s]], [2.1, -1.28, .62 * s, [.5, 0, .85 * s]], [1.75, -1.10, .74 * s, [.3, 0, .95 * s]]], .020, { c: '#0A0706', r: .5 });
          const h = curve([[-.28, .82, .92 * s], [-.30, .92, 1.45 * s], [-.12, .92, 2.05 * s], [.30, 1.12, 2.50 * s], [.72, 1.62, 2.62 * s], [.92, 2.12, 2.54 * s]], 6), n = h.length - 1; const hm = tube(h, h.map((_, i) => lerp(.30, .012, pow(i / n, 1.25)) + .02 * sin(i * 2.2) * smooth(.45, .1, i / n)), { seg: 28, straight: true }); tint(hm, q => { const t = clamp((abs(q[2]) - .9) / 1.7) * .62 + clamp((q[1] - .9) / 1.2) * .38; return mixc(mixc(hx('#8E7C66'), hx('#E6DCC6'), smooth(.05, .35, t)), hx('#17120F'), smooth(.62, .86, t)); }); putc(g, hm, { c: '#D9CDB6', r: .38, k: .35, g: 5, ga: .3 }, { at }); }
        g.put(xf(torus(.26, .042, 48, 14), mm(T(2.62, -1.16, 0), RY(90), RX(90))), { c: '#D9A93A', r: .16, m: 1 }, { at });
        if (op) g.put(ell(.42, .07, .30), { c: '#8E5560', r: .4, k: .5 }, { at: mm(at, T(2.0, -1.58, 0), RZ(-16)) });
      },
      ears(g, at, eyeW) { const w = t => .36 * pow(sin(PI * clamp(.16 + .84 * t)), .75); for (const s of [1, -1]) putEar(g, cupEar({ H: 1.25, w, d: .17, cup: 1.5, lean: .1, curl: .1 }), mm(at, SC(1, 1, s), T(-.42, .40, 1.12), RX(104), RY(-52), RZ(0)), eyeW, { out: () => C.black, inn: () => C.brown, skinIn: hx('#5A4038'), skinOut: mul(C.black, .6), li: .3, lc: .12, lo: .12 }); },
      helm: { C: [-.50, .42, 0], R: [1.56, 1.44, 1.58], cut: [-.45, 1.12], hole: [[-.30, .86, 1.62, .52, .46, .75], [-.40, .36, 1.62, .46, .42, .7]] } };
  },
  horse(mood) {
    const C = { bay: hx('#8E4A22'), deep: hx('#4E2510'), gold: hx('#B86C34'), white: hx('#F4F0EA'), mane: hx('#2A1710'), muz: hx('#5E463C') }, op = false, joy = mood === 'happy' ? .16 : 0, cav = null;
    const blaze = p => smooth(.17 + .05 * vn(p[0] * 2, 1, 1), .10 + .05 * vn(p[0] * 2, 1, 1), abs(p[2] + .02)) * smooth(-.2, .0, p[1] + .62 * (p[0] - .6) + .25) * smooth(.95, .75, p[1]) * smooth(.35, .6, p[0]);
    return { id: 'horse', C, pale: blaze,
      f0: p => { const q = M(p); let d = E(p, [-.42, .42, 0], [1.16, 1.08, 1.0]); d = smin(d, K(p, [.20, .30, 0], [2.38, -1.02, 0], .84, .44), .4); d = smin(d, E(q, [.12, -.34, .40], [.96, .92, .46]), .35); d = smin(d, E(p, [2.52, -1.18, 0], [.46, .46, .50]), .22); d = smin(d, E(q, [2.62, -1.04, .27], [.30, .27, .22]), .12); d = smin(d, K(p, [.7, -.85, 0], [2.15, -1.56, 0], .46, .28), .22); d = smin(d, E(p, [2.32, -1.62, 0], [.34, .22, .28]), .12); d = smin(d, E(q, [.55, .52, .60], [.32, .20, .26]), .2); d = smin(d, K(p, [-.5, -.4, 0], [-1.45, -2.7, 0], 1.0, 1.3), .6); return smax(d, -E(q, [2.86, -1.00, .30], [.20, .15, .10]), .07); },
      cav: op ? cav : null,
      eye: { c: [.42, .36, .62], look: [.46, .05, .88], a: 4, w: .26, h: .205, r: .30, tip: .14, ik: .95, rim: .032, iris: { pupil: 'bar', p: .48, a: '#1C0D07', b: '#4A2814', rim: '#0A0503' }, open: { lid: .84 }, happy: { lid: .52, tilt: -.22, low: .52 }, sleep: { shut: 1, lash: 1 } },
      skin: p => p[0] > 2.35 ? C.muz : mixc(mul(C.bay, dk(.62)), mul(C.white, dk(.8)), blaze(p)),
      flow: p => norm(add([-.9, .5 * smooth(1.8, .4, p[0]) - .1, 0], mul([-.25, -1, 0], smooth(-1.0, -1.8, p[1])))),
      len: p => lerp(.065, .04, smooth(1.4, 2.2, p[0])),
      col: p => { const n = vn(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2); let c = mixc(C.bay, C.deep, .28 * n + .25 * smooth(-.3, -1.1, p[1] + .5 * p[0])); c = mixc(c, C.gold, .35 * smooth(.2, .7, abs(p[2])) * smooth(1.8, .6, p[0])); c = mixc(c, C.white, blaze(p)); return mixc(c, C.muz, smooth(2.1, 2.45, p[0]) * (1 - blaze(p) * .6)); },
      skip: q => q[1] < -2.0 || q[0] > 2.72,
      parts(g, at, F, eW) {
        if (op) { const L = []; for (const s of [1, -1]) for (let i = 0; i < 3; i++) for (const [y, v] of [[-1.42, -1], [-1.80, 1]]) g.put(box(.12, .22, .118, .03), { c: '#F3E9D2', r: .22, k: .6 }, { at: mm(at, T(2.72 - .05 * i * i - (v > 0 ? .16 : 0), y + (v > 0 ? .0 : -.02), (.062 + i * .124) * s), RZ(v > 0 ? -28 : -22)), id: 42 }); }
        else for (const s of [1, -1]) seam(g, at, F.f0, [[3.0, -1.44, 0], [2.9, -1.46, .16 * s], [2.65, -1.44, .36 * s, [.7, 0, .7 * s]], [2.35, -1.36 + joy * .4, .46 * s, [.4, 0, .9 * s]], [2.08, -1.26 + joy * 1.5, .52 * s, [.3, 0, .95 * s]]], .016 + joy * .05, { c: '#1C100B', r: .5 });
        const W = []; for (const s of [1, -1]) for (let i = 0; i < 10; i++) W.push([[2.45 - .07 * (i % 5), -1.62 + .3 * floor(i / 5), (.24 + .16 * floor(i / 5)) * s], [.2 - .1 * (i % 5), -.5 + .5 * floor(i / 5), s], .3 + .2 * rnd()]); whisk(g, at, eW, W, [.3, .2, .15], .006);
        // 瀏海：從風鏡底下掉出來幾撮；鬃毛在脖子後面
        const lock = (a, b, c, n, sp, w0 = .011) => { const H = { p: [], t: [], c: [] }, tuft = Array.from({ length: 23 }, () => [(rnd() - .5) * sp, (rnd() - .5) * sp * .5, (rnd() - .5) * sp * 2.2, .85 + .3 * rnd(), .60 + .42 * rnd(), (rnd() - .5) * sp * 1.8]); if (detail.hair) n *= detail.hair.k * 1.8; for (let i = 0; i < n; i++) { const u = tuft[i % 23], j = [u[0] + (rnd() - .5) * sp * .6, u[1] + (rnd() - .5) * sp * .3, u[2] + (rnd() - .5) * sp * .9], e = [u[5] * .5 + (rnd() - .5) * .05, 0, u[5] + (rnd() - .5) * .10], lk = u[4] * (.8 + .3 * rnd()), q0 = curve([add(a, j), add(b, mul(add(j, e), .75)), add(c, e)], 7), q = q0.slice(0, max(3, Math.round(q0.length * lk))), k = u[3] * (.7 + .6 * rnd()); strand(H, q, w0, mul(C.mane, k), eW); } putFur(g, H, at); };
        lock([.78, 1.20, .02], [1.18, .74, .10], [1.42, -.10, .22], 2600, .20); for (let i = 0; i < 7; i++) lock([-1.30 - .10 * i, .30 - .36 * i, .25], [-1.45 - .12 * i, .20 - .40 * i, .95 + .03 * i], [-1.15 - .14 * i, -.75 - .42 * i, 1.22 + .05 * i], 900, .24, .013);
      },
      ears(g, at, eyeW) { const w = t => .36 * pow(sin(PI * clamp(.24 + .76 * t)), .80); for (const s of [1, -1]) putEar(g, cupEar({ H: 1.38, w, d: .20, cup: 1.55, lean: .10, curl: .16 }), mm(at, SC(1, 1, s), T(-.42, 1.10, .50), RX(10), RY(-28), RZ(-10)), eyeW, { out: q => mixc(C.bay, C.deep, .2 + .5 * smooth(.9, 1.38, q[1])), inn: () => hx('#A08070'), skinIn: hx('#6E4C3C'), skinOut: mul(C.bay, .6), li: .22, lc: .10, lo: .06, w: .018 }); },
      helm: { C: [-.50, .42, 0], R: [1.52, 1.42, 1.40], cut: [-.45, 1.10], hole: [[-.40, 1.76, .60, .48, .62, .46]] } };
  },
  monkey(mood) {
    const C = { brown: hx('#7A5434'), deep: hx('#4A2F1B'), gold: hx('#A97C4C'), skin: hx('#D79C7E'), rose: hx('#C67A62'), pale: hx('#E8C2A6') }, op = false, joy = mood === 'happy' ? .13 : 0, cav = null;
    const bare = p => { const z = abs(p[2]), y = p[1], e = hypot((y - .16) / .44, (z - .10) / .74), m = hypot((y + .48) / .66, z / .72); return smooth(.18, .42, p[0]) * max(smooth(1.10, .86, e), smooth(1.10, .88, m)); };
    return { id: 'monkey', C, pale: bare,
      f0: p => { const q = M(p); let d = E(p, [-.34, .34, 0], [1.32, 1.22, 1.30]); d = smin(d, E(p, [.62, .06, 0], [.55, .62, .82]), .35); d = smin(d, E(q, [.98, .43, .34], [.28, .17, .36]), .16); d = smin(d, E(p, [.86, -.52, 0], [.80, .60, .66]), .24); d = smin(d, E(p, [1.02, .02, 0], [.36, .36, .20]), .16); d = smin(d, E(p, [1.38, -.20, 0], [.18, .13, .20]), .12); d = smin(d, E(q, [.42, -.42, .62], [.70, .62, .50]), .3); d = smin(d, K(p, [-.55, -.7, 0], [-1.35, -2.7, 0], 1.05, 1.25), .6); const wr = .010 * sin(p[1] * 26 + 4 * p[2] * p[2]) * smooth(.5, .62, p[1]) * smooth(.8, .7, p[1]) * smooth(.6, .9, p[0]); return smax(d + wr, -E(q, [1.55, -.23, .075], [.09, .030, .042]), .03); },
      cav: op ? cav : null,
      eye: { c: [.90, .19, .36], look: [.98, .0, .20], a: -4, w: .175, h: .128, r: .20, tip: .10, ik: .62, gaze: .6, white: '#D9CFC4', line: '#5A3022', rim: .020, iris: { p: .42, a: '#5E3214', b: '#A8622A', rim: '#1A0C05' }, happy: { lid: .62, tilt: -.30, low: .26 }, sleep: { shut: 1, line: '#5A3022' } },
      skin: p => { const k = bare(p), z = abs(p[2]), n = vn(p[0] * 5, p[1] * 5, p[2] * 5); let c = mixc(C.skin, C.rose, .30 * n + .35 * smooth(.34, .12, hypot(p[1] - .19, z - .36) - .06) + .30 * smooth(-.50, -.62, p[1]) * smooth(-.78, -.68, p[1]) * smooth(.45, .3, z)); c = mixc(c, C.pale, .5 * smooth(-.3, -.9, p[1])); return mixc(mul(C.brown, dk(.55)), c, k); },
      flow: p => { const d = norm(sub(p, [1.5, -.1, 0])), nk = smooth(-1.0, -1.8, p[1]); return norm(add(add(d, [-.4, -.2 * smooth(.3, -.4, p[1]), 0]), mul([-.25, -1, 0], nk * 1.5))); },
      len: p => { const k = bare(p); return k > .5 ? .03 * (1 - k) : max(.24, .42 * smooth(.6, 1.1, abs(p[2])) * smooth(.3, -.4, p[1]), .5 * smooth(-.95, -1.5, p[1])) * (1 - k); },
      col: p => { const n = vn(p[0] * 3, p[1] * 3, p[2] * 3); return mixc(mixc(C.brown, C.deep, .45 * n + .25 * smooth(.7, 1.3, p[1])), C.gold, .45 * smooth(.5, 1.1, abs(p[2])) * smooth(.4, -.4, p[1])); },
      skip: q => q[1] < -1.75 || bare(q) > .62,
      parts(g, at, F) {
        if (!op) { for (const s of [1, -1]) seam(g, at, F.f0, [[1.9, -.655, 0], [1.85, -.655, .16 * s], [1.7, -.64 + joy * .2, .34 * s, [.85, 0, .5 * s]], [1.45, -.56 + joy * .8, .52 * s, [.6, 0, .8 * s]], [1.25, -.49 + joy * 1.7, .62 * s, [.45, 0, .9 * s]]], .016 + joy * .04, { c: '#4A2018', r: .5 }); }
        else { for (const s of [1, -1]) for (let i = 0; i < 4; i++) { g.put(box(.09, .13, i === 2 ? .085 : .098, .026), { c: '#FFFBF0', r: .2, k: .6 }, { at: mm(at, T(1.55 - .035 * i * i, -.655 + .012 * i * i, (.052 + i * .102) * s)), id: 43 }); g.put(box(.08, .11, .09, .024), { c: '#F4EBD8', r: .2, k: .6 }, { at: mm(at, T(1.46 - .035 * i * i, -.93 + .03 * i * i, (.048 + i * .094) * s)), id: 43 }); } g.put(ell(.34, .07, .30), { c: '#C96A74', r: .4, k: .5 }, { at: mm(at, T(1.12, -.88, 0)) }); }
        seam(g, at, F.f0, [[1.9, -.34, 0], [1.9, -.52, 0]], .008, { c: '#A8664E', r: .6 });
      },
      ears(g, at, eyeW) { for (const s of [1, -1]) { const A = mm(at, SC(1, 1, s), T(-.18, .10, 1.24), RY(-38), RX(8)), f = p => { let d = E(p, [0, .06, .26], [.13, .52, .40]); d = smax(d, -E(p, [.16, .08, .28], [.15, .36, .26]), .06); d = smin(d, E(p, [.05, -.02, .20], [.06, .16, .07]), .05); return d; }, m = field(f, [-.4, -.7, -.3], [.4, .8, .8], .03); tint(m, q => mixc(C.skin, C.rose, .5 * smooth(.05, -.02, q[0]) + .2)); putc(g, m, { c: '#D79C7E', r: .55 }, { at: A }); putFur(g, fur(m, { per: 900, w: .02, len: q => q[0] < .0 ? .16 : .02, flow: () => [-.6, .3, .6], col: () => C.brown, eye: pt(inv(A), eyeW) }), A); } },
      helm: { C: [-.46, .36, 0], R: [1.62, 1.50, 1.60], cut: [-.55, 1.02], hole: [[-.10, .12, 1.72, .62, .66, .80]] } };
  },
};

/* ---------- 安全帽：半罩，耳朵、角伸出來。gog 推上去的風鏡、visor 掀起來的面罩 ---------- */
export function helmet(g, at0, { C, R, cut: [y0, y1], hole, back = 0 }, [c, c2], kind = 'gog') {
  const at = back ? mm(at0, T(C[0], C[1], 0), RZ(back), T(-C[0], -C[1], 0)) : at0, f = p => { const o = E(p, C, R), i = E(p, C, R.map(r => r - .12)), z = abs(p[2]), cut = p[1] - (lerp(y0, y1, smooth(-.95, .85, p[0])) + .06 * smooth(.8, 0, z)); let d = smax(smax(o, -i, .05), -cut, .06); const w = back ? pt(mm(T(C[0], C[1], 0), RZ(back), T(-C[0], -C[1], 0)), [p[0], p[1], z]) : [p[0], p[1], z]; for (const [x, y, q, a, b, e] of hole) d = smax(d, -(hypot((w[0] - x) / a, (w[1] - y) / b, (w[2] - q) / e) - 1) * min(a, b, e), .06); return d; };
  g.put(field(f, [C[0] - R[0] - .2, y0 - .4, -R[2] - .2], [C[0] + R[0] + .2, C[1] + R[1] + .2, R[2] + .2], .042), { c, r: .26, k: 1 }, { at });
  g.put(sheet([-1, -.5, 0, .5, 1].map(k => Array.from({ length: 9 }, (_, i) => { const a = lerp(Math.asin(clamp((y1 + .12 - C[1]) / R[1], .2, .95)), rad(158), i / 8); return [C[0] + (R[0] + .012) * cos(a), C[1] + (R[1] + .012) * sin(a), k * .30]; })), { t: .02, c: [C[0], C[1], 0] }), { c: c2, r: .28, k: 1 }, { at });
  const k0 = R[1] / 1.56, on = (a, y, e) => { const v = clamp((y - C[1]) / R[1], -.99, .99), k = sqrt(1 - v * v); return [C[0] + (R[0] + e) * k * cos(a), y, C[2] + (R[2] + e) * k * sin(a)]; }, G = (a0, a1, e, w, pw = .55) => [0, .25, .5, .75, 1].map(t => Array.from({ length: 13 }, (_, i) => { const a = lerp(-w, w, i / 12), h = 1 - pw * pow(abs(i / 6 - 1), 3); return on(a, lerp(lerp(a0, a1, .5) - (a1 - a0) / 2 * h, lerp(a0, a1, .5) + (a1 - a0) / 2 * h, t), e); })), Y = y1 - .02;
  if (kind === 'gog') {
    g.put(sheet(G(Y, Y + .64 * k0, .20, .98), { t: .22, e: .07, c: [C[0], C[1], 0] }), X.gls, { at }); g.put(sheet(G(Y + .08, Y + .57 * k0, .235, .88), { t: .05, c: [C[0], C[1], 0] }), { c: '#3A78B8', r: .06, m: .85, k: 1 }, { at });
    g.put(sheet([.30, .10, -.10].map(o => Array.from({ length: 25 }, (_, i) => { const a = lerp(.95, 2 * PI - .95, i / 24); return on(a, Y + .24 * k0 - .62 * k0 * pow(sin((a - .95) / (2 * PI - 1.9) * PI), .8) + o * .7, .03); })), { t: .03, c: [C[0], C[1], 0] }), { c: '#141517', r: .8, g: 3 }, { at });
  } else {
    g.put(sheet(G(Y - .02, Y + .86 * k0, .10, 1.42, .42), { t: .05, e: .03, c: [C[0], C[1], 0] }), { c: '#15181C', r: .05, m: .35, k: 1 }, { at }); g.put(sheet(G(Y - .05, Y + .06, .115, 1.40, 0), { t: .04, e: .02, c: [C[0], C[1], 0] }), X.gls, { at });
    for (const s of [1, -1]) { const q = on(1.46 * s, Y + .30 * k0, .10), n = norm(sub(q, C)); g.put(xf(cyl(.20, .10, .03), along(q, n)), X.gph, { at }); g.put(xf(cyl(.09, .13, .02), along(q, n)), X.alu, { at }); }
  }
  for (const s of [1, -1]) g.put(tube([[-.55, .05, R[2] * .87 * s], [-.25, -.7, R[2] * .86 * s], [.05, -1.35, R[2] * .55 * s], [.12, -1.62, 0]], [[.02, .10], [.02, .10], [.02, .10], [.02, .10]], { seg: 10, e: 3 }), { c: '#17181A', r: .75, g: 3 }, { at: at0 });
}
export const GEAR = { dog: ['#1450A8', '#F0F1F2'], cat: ['#E8A312', '#22262B'], rabbit: ['#6A55C2', '#F0F1F2'], chihuahua: ['#C93A72', '#F0F1F2'], bull: ['#B3141A', '#E8B21E'], horse: ['#E6DFCF', '#B3141A'], monkey: ['#0E7F79', '#E8B21E'] };   // 安全帽主色、條紋

// sag：身體往前趴得多斜（tan）。趴著騎的時候脖子要往後彎進衣領，不然會懸在胸口前面
export function head(g, id, mood, at, { eyeW, helm = 'gog', per = 2300, sag = 0 } = {}) {
  seed(7 + id.length); const S = HEADS[id](mood), F = socket(S, mood), cav = S.cav, back = sag && mul(pt(inv(at), add(pt(at, [0, 0, 0]), [-1, 0, 0])), sag), bent = p => { const t = -.95 - p[1]; return sag && t > 0 ? S.f0(sub(p, mul(back, t * t / (t + .3) * smooth(1.5, .8, p[0])))) : S.f0(p); }, f = p => { let d = bent(p); d = smax(d, -F.eye(p), .035); return cav ? smax(d, -cav(p), .05) : d; }, eW = pt(inv(at), eyeW), short = { chihuahua: 1, bull: 1, horse: 1 }[id];
  const m = field(f, [-2.9, -3.2, -2.1], [3.4, 1.95, 2.1], .056); tint(m, p => { if (cav) { const c = cav(p); if (c < .030) return dark(p); if (c < .105 && p[0] > .7 && id !== 'monkey' && id !== 'rabbit' && id !== 'cat') return hx(lipc); } return F.eye(p) < .05 ? hx(F.E.line || '#0C0807') : S.skin(p); }); putc(g, m, { c: '#8A5022', r: id === 'monkey' || id === 'bull' ? .5 : .8, g: id === 'monkey' ? 2 : 0, ga: .25 }, { at });
  LINES.length = 0; eyes(g, at, S, F, eyeW, mood); S.parts(g, at, F, eW); const L = p => { let l = S.len(p); l = min(l, .045 + .55 * max(0, F.eye(p) - .03)); if (LINES.length) l = min(l, .03 + .5 * max(0, nearLine(p) - .05)); return cav ? min(l, .06 + .6 * max(0, cav(p) - .10)) : l; };
  putFur(g, fur(m, { per: short ? per * 1.25 : per, flow: S.flow, len: L, col: S.col, up: short ? .20 : .28, w: short ? .020 : .025, eye: eW, skip: q => F.eye(q) < .035 || LINES.length && nearLine(q) < .045 || cav && cav(q) < .10 && q[0] > .72 || S.skip(q) }), at);
  S.ears(g, at, eyeW); helmet(g, at, S.helm, GEAR[id], helm); return S;
}
