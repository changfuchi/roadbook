// 立體模型工具：向量、矩陣、網格（旋轉體、管子、蒙皮、擠出、圓角盒、距離場）
// 同一份模型兩邊用：電腦上的攝影棚畫貼紙圖，手機上轉著看。手機用 detail 把面數和貼圖減半
// sheet、hair 只有寫實版用：鈑件的細緻度；毛 { k 留幾成, w 加粗幾倍, seg 分幾節 }，有寫就改存「中心線加寬度」，手機才能轉著看
export const detail = { h: 1, seg: 1, ball: 1, tex: 1, sheet: 1, hair: null };
let book = null, at = 0;
export const recall = b => { book = b; at = 0; };   // 換車色時形狀一樣，照順序拿上次算好的曲面
const once = make => { if (!book) return make(); const k = at++; if (book[k]) return book[k]; const b = book, m = b[k] = make(); at = k + 1; return m; };
export const fewer = (n, k, lo) => k === 1 ? n : Math.max(Math.min(n, lo), Math.round(n * k));
export const { sin, cos, tan, PI, abs, max, min, sqrt, hypot, atan2, pow, sign, floor, ceil, round, exp } = Math;
export const rad = d => d * PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- 矩陣：三欄加位移 ---------- */
export const I = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
export const T = (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
export const SC = (x, y = x, z = x) => [x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0];
export const RX = d => { const c = cos(rad(d)), s = sin(rad(d)); return [1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]; };
export const RY = d => { const c = cos(rad(d)), s = sin(rad(d)); return [c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]; };
export const RZ = d => { const c = cos(rad(d)), s = sin(rad(d)); return [c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]; };
export const pt = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + m[9], m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + m[10], m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + m[11]];
export const mm = (...ms) => ms.reduce((a, b) => { const c = i => [a[0] * b[i] + a[3] * b[i + 1] + a[6] * b[i + 2], a[1] * b[i] + a[4] * b[i + 1] + a[7] * b[i + 2], a[2] * b[i] + a[5] * b[i + 1] + a[8] * b[i + 2]]; return [...c(0), ...c(3), ...c(6), ...pt(a, [b[9], b[10], b[11]])]; });
const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[3] * (m[1] * m[8] - m[2] * m[7]) + m[6] * (m[1] * m[5] - m[2] * m[4]);
export const inv = m => { const d = 1 / det(m), r = [(m[4] * m[8] - m[7] * m[5]) * d, (m[7] * m[2] - m[1] * m[8]) * d, (m[1] * m[5] - m[4] * m[2]) * d, (m[6] * m[5] - m[3] * m[8]) * d, (m[0] * m[8] - m[6] * m[2]) * d, (m[3] * m[2] - m[0] * m[5]) * d, (m[3] * m[7] - m[6] * m[4]) * d, (m[6] * m[1] - m[0] * m[7]) * d, (m[0] * m[4] - m[3] * m[1]) * d, 0, 0, 0]; const t = pt(r, [m[9], m[10], m[11]]); r[9] = -t[0]; r[10] = -t[1]; r[11] = -t[2]; return r; };
// Y 軸對準 dir 的座標系
export const along = (p, dir, hint = [0, 0, 1]) => { const y = norm(dir); let x = cross(y, hint); if (len(x) < 1e-4) x = cross(y, [1, 0, 0]); x = norm(x); return [...x, ...y, ...cross(x, y), ...p]; };

/* ---------- 網格：p 座標、t 三角形、uv ---------- */
export function xf(m, M) {
  const s = m.p, p = new Array(s.length), f = det(M) < 0;
  for (let i = 0; i < s.length; i += 3) { const x = s[i], y = s[i + 1], z = s[i + 2]; p[i] = M[0] * x + M[3] * y + M[6] * z + M[9]; p[i + 1] = M[1] * x + M[4] * y + M[7] * z + M[10]; p[i + 2] = M[2] * x + M[5] * y + M[8] * z + M[11]; }
  let n = null;
  if (m.n) { n = []; const R = inv([...M.slice(0, 9), 0, 0, 0]); for (let i = 0; i < m.n.length; i += 3) { const v = [m.n[i], m.n[i + 1], m.n[i + 2]], w = norm([R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]); n.push(...w); } }
  const t = m.t.slice(); if (f) for (let i = 0; i < t.length; i += 3) { const a = t[i]; t[i] = t[i + 1]; t[i + 1] = a; }
  return { p, t, uv: m.uv, n };
}
export function join(...ms) {
  const o = { p: [], t: [], uv: [], n: ms.every(m => m.n) ? [] : null };
  for (const m of ms.flat()) { const b = o.p.length / 3; for (const x of m.p) o.p.push(x); for (const x of m.t) o.t.push(x + b); const k = m.p.length / 3; if (m.uv) for (const x of m.uv) o.uv.push(x); else for (let i = 0; i < k * 2; i++) o.uv.push(-9); if (o.n) for (const x of m.n) o.n.push(x); }
  return o;
}
export function outward(m) {
  let v = 0; const { p, t } = m;
  for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); }
  if (v < 0) for (let i = 0; i < t.length; i += 3) { const a = t[i]; t[i] = t[i + 1]; t[i + 1] = a; }
  return m;
}
// 一圈一圈的點連成面
export function skin(rings, { capA = true, capB = true, loop = false, close = true } = {}) {
  const p = [], t = [], uv = [], R = rings.length, M = rings[0].length, W = close ? M + 1 : M;
  rings.forEach((r, i) => { for (let j = 0; j < W; j++) { const q = r[j % M]; p.push(q[0], q[1], q[2]); uv.push(j / (W - 1), i / (loop ? R : R - 1)); } });
  for (let i = 0; i < (loop ? R : R - 1); i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + 1, c = ((i + 1) % R) * W + j, d = c + 1; t.push(a, c, b, b, c, d); }
  if (!loop && close) for (const [on, i] of [[capA, 0], [capB, R - 1]]) if (on) {
    const o = [0, 0, 0]; rings[i].forEach(q => { o[0] += q[0] / M; o[1] += q[1] / M; o[2] += q[2] / M; });
    const k = p.length / 3; p.push(...o); uv.push(.5, i ? 1 : 0);
    for (let j = 0; j < M; j++) i ? t.push(k, i * W + j, i * W + j + 1) : t.push(k, i * W + j + 1, i * W + j);
  }
  return outward({ p, t, uv });
}
// Catmull-Rom 平滑曲線；同一點寫兩次就是尖角
export function curve(pts, sub = 8, closed = false) {
  if (pts.length < 3 && !closed) return pts;
  const o = [], n = pts.length, at = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < sub; k++) {
    const t = k / sub, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  if (!closed) o.push(pts[n - 1].slice());
  return o;
}
export const se = (a, e) => { const c = cos(a), s = sin(a); return [sign(c) * pow(abs(c), 2 / e), sign(s) * pow(abs(s), 2 / e)]; };
// 管子：路徑加半徑，e 越大截面越方
export function tube(path, r, { seg = 16, sub: steps = 8, cap = 'round', e = 2, up = [0, 0, 1], straight = false } = {}) {
  // r：數字、{x, y} 橢圓，或每點一個（數字或 [寬, 高]）
  seg = fewer(seg, detail.seg, 8); steps = fewer(steps, detail.seg, 3);
  const n = path.length, full = path.map((q, i) => { const k = Array.isArray(r) ? r[i] : r; return Array.isArray(k) ? [...q, k[0], k[1]] : typeof k === 'object' ? [...q, k.x, k.y] : [...q, k, k]; });
  const c = straight || n < 3 ? full : curve(full, steps), N = c.length, rings = [];
  const dirs = c.map((q, i) => norm(sub(c[min(i + 1, N - 1)], c[max(i - 1, 0)])));
  let u = cross(dirs[0], up); if (len(u) < 1e-3) u = cross(dirs[0], [0, 1, 0]); if (len(u) < 1e-3) u = cross(dirs[0], [1, 0, 0]); u = norm(u);
  const ring = (q, d, rx, ry) => { const w = cross(d, u), o = []; for (let j = 0; j < seg; j++) { const [x, y] = se(j / seg * 2 * PI, e); o.push([q[0] + u[0] * x * rx + w[0] * y * ry, q[1] + u[1] * x * rx + w[1] * y * ry, q[2] + u[2] * x * rx + w[2] * y * ry]); } return o; };
  for (let i = 0; i < N; i++) {
    const d = dirs[i]; u = norm(sub(u, mul(d, dot(u, d)))); const q = c[i], rx = q[3], ry = q[4], k = min(rx, ry);
    if (i === 0 && cap === 'round') for (const a of [80, 55, 30]) rings.push(ring(sub(q, mul(d, k * sin(rad(a)))), d, rx * cos(rad(a)), ry * cos(rad(a))));
    rings.push(ring(q, d, rx, ry));
    if (i === N - 1 && cap === 'round') for (const a of [30, 55, 80]) rings.push(ring(add(q, mul(d, k * sin(rad(a)))), d, rx * cos(rad(a)), ry * cos(rad(a))));
  }
  return skin(rings, { capA: cap !== 'open', capB: cap !== 'open' });
}
// 旋轉體（繞 Y 軸）：[[半徑, 高度]…]
export const lathe = (prof, { seg = 56, loop = false, capA = true, capB = true } = {}) => skin((seg = fewer(seg, detail.seg, 10), prof).map(([r, y]) => { const o = []; for (let j = 0; j < seg; j++) { const a = j / seg * 2 * PI; o.push([r * cos(a), y, r * sin(a)]); } return o; }), { loop, capA, capB });
export const cyl = (r, h, b = min(r, h) * .18, seg = 32) => lathe([[r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2]], { seg });
export const torus = (R, r, seg = 56, s2 = 12, ry = r) => { const o = []; s2 = fewer(s2, detail.seg, 6); for (let i = 0; i < s2; i++) { const a = i / s2 * 2 * PI; o.push([R + r * cos(a), ry * sin(a)]); } return lathe(o, { seg, loop: true }); };
// 球面網格，拉成圓角盒或橢球
function ball(N = 6) {
  N = fewer(N, detail.ball, 2);
  const p = [], t = [], fc = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  for (const [n, u, v] of fc) { const b = p.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const a = tan((i / N * 2 - 1) * PI / 4), c = tan((j / N * 2 - 1) * PI / 4), q = norm([n[0] + u[0] * a + v[0] * c, n[1] + u[1] * a + v[1] * c, n[2] + u[2] * a + v[2] * c]); p.push(...q.map(x => abs(x) < 1e-9 ? 0 : x)); } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = b + i * (N + 1) + j; t.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } }
  return { p, t, uv: null };
}
export function box(w, h, d, r = min(w, h, d) * .2, N = 6) { const m = ball(N), H = [w / 2 - r, h / 2 - r, d / 2 - r]; m.p = m.p.map((x, i) => x * r + sign(x) * H[i % 3]); return outward(m); }
export function ell(rx, ry = rx, rz = rx, N = 12) { const m = ball(N), R = [rx, ry, rz]; m.p = m.p.map((x, i) => x * R[i % 3]); return outward(m); }

/* ---------- 平面圖形 ---------- */
// 看得懂 SVG 的 M L Q C Z（大寫、絕對座標）
export function path(d, n = 10) {
  const o = []; let c = [0, 0];
  for (const [, k, a] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const v = (a.match(/-?\d*\.?\d+/g) || []).map(Number), q = i => [v[i], v[i + 1]];
    if (k === 'M' || k === 'L') for (let i = 0; i < v.length; i += 2) o.push(c = q(i));
    if (k === 'Q') for (let i = 0; i < v.length; i += 4) { const a = c, b = q(i), e = q(i + 2); for (let j = 1; j <= n; j++) { const t = j / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * b[0] + t * t * e[0], s * s * a[1] + 2 * s * t * b[1] + t * t * e[1]]); } c = e; }
    if (k === 'C') for (let i = 0; i < v.length; i += 6) { const a = c, b = q(i), e = q(i + 2), f = q(i + 4); for (let j = 1; j <= n; j++) { const t = j / n, s = 1 - t; o.push([0, 1].map(m => s * s * s * a[m] + 3 * s * s * t * b[m] + 3 * s * t * t * e[m] + t * t * t * f[m])); } c = f; }
  }
  const z = o.at(-1), y = o[0]; if (o.length > 2 && hypot(z[0] - y[0], z[1] - y[1]) < 1e-6) o.pop();
  return o.filter((q, i) => !i || hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]) > 1e-6);
}
const area = P => { let a = 0; P.forEach((q, i) => { const r = P[(i + 1) % P.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a / 2; };
function inset(P, d) {   // 逆時針多邊形往內縮
  const n = P.length;
  return P.map((q, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], lu = hypot(...u) || 1, lv = hypot(...v) || 1, m = [-u[1] / lu - v[1] / lv, u[0] / lu + v[0] / lv], k = m[0] * -u[1] / lu + m[1] * u[0] / lu; const s = d / max(k, .35); return [q[0] + m[0] * s, q[1] + m[1] * s]; });
}
function ears(P) {
  const id = P.map((_, i) => i), t = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (id.length > 3 && guard++ < 9999) {
    let cut = false;
    for (let i = 0; i < id.length; i++) {
      const a = id[(i - 1 + id.length) % id.length], b = id[i], c = id[(i + 1) % id.length], A = P[a], B = P[b], C = P[c];
      if (cr(A, B, C) <= 1e-9) continue;
      if (id.some(k => k !== a && k !== b && k !== c && cr(A, B, P[k]) >= 0 && cr(B, C, P[k]) >= 0 && cr(C, A, P[k]) >= 0)) continue;
      t.push(a, b, c); id.splice(i, 1); cut = true; break;
    }
    if (!cut) id.splice(0, 1);
  }
  if (id.length === 3) t.push(...id);
  return t;
}
// 把平面圖形拉出厚度，邊緣倒圓角
export function extrude(P, z0, z1, b = .08, n = 3) {
  if (area(P) < 0) P = P.slice().reverse();
  const rings = [], M = P.length, lay = (d, z) => rings.push(inset(P, d).map(q => [q[0], q[1], z]));
  for (let k = 0; k <= n; k++) { const a = k / n * PI / 2; lay(b * (1 - sin(a)), z0 + b * (1 - cos(a))); }
  for (let k = n; k >= 0; k--) { const a = k / n * PI / 2; lay(b * (1 - sin(a)), z1 - b * (1 - cos(a))); }
  const m = skin(rings, { capA: false, capB: false }), e = ears(inset(P, b)), L = (rings.length - 1) * (M + 1);
  const up = m.p.length / 3;   // 上下蓋
  for (const [q, z, f] of [[rings[0], z0, 1], [rings.at(-1), z1, 0]]) { const s = m.p.length / 3; q.forEach(v => { m.p.push(...v); m.uv.push(0, 0); }); for (let i = 0; i < e.length; i += 3) f ? m.t.push(s + e[i], s + e[i + 2], s + e[i + 1]) : m.t.push(s + e[i], s + e[i + 1], s + e[i + 2]); }
  return outward(m);
}

/* ---------- 距離場 ---------- */
export const sd = {
  ball: (p, c, r) => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r,
  ell: (p, c, r) => { const a = (p[0] - c[0]) / r[0], b = (p[1] - c[1]) / r[1], d = (p[2] - c[2]) / r[2], k = hypot(a, b, d), g = hypot(a / r[0], b / r[1], d / r[2]); return k < 1e-6 ? -min(...r) : k * (k - 1) / g; },
  box: (p, c, h, r = 0) => { const x = abs(p[0] - c[0]) - h[0] + r, y = abs(p[1] - c[1]) - h[1] + r, z = abs(p[2] - c[2]) - h[2] + r; return hypot(max(x, 0), max(y, 0), max(z, 0)) + min(max(x, y, z), 0) - r; },
  cap: (p, a, b, r1, r2 = r1) => { const u = sub(b, a), t = clamp(dot(sub(p, a), u) / dot(u, u)); return hypot(p[0] - a[0] - u[0] * t, p[1] - a[1] - u[1] * t, p[2] - a[2] - u[2] * t) - lerp(r1, r2, t); },
  tor: (p, c, R, r) => hypot(hypot(p[0] - c[0], p[1] - c[1]) - R, p[2] - c[2]) - r,
  poly: P => { const n = P.length; return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = n - 1; i < n; j = i++) { const a = P[i], b = P[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1)), qx = wx - ex * t, qy = wy - ey * t; d = min(d, qx * qx + qy * qy); const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * sqrt(d); }; },
};
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
// 距離場轉網格（surface nets），再把點推回曲面，法線取梯度
export const field = (f, lo, hi, h = .12) => once(() => nets(f, lo, hi, h));
function nets(f, lo, hi, h) {
  h *= detail.h;
  const n = [0, 1, 2].map(i => ceil((hi[i] - lo[i]) / h) + 1), [X, Y, Z] = n, v = new Float32Array(X * Y * Z), at = (i, j, k) => i + X * (j + Y * k);
  const few = detail.h !== 1, B = few ? 4 : 1e4;
  for (let c = 0; c < Z; c += B) for (let b = 0; b < Y; b += B) for (let a = 0; a < X; a += B) {
    const i1 = min(a + B, X), j1 = min(b + B, Y), k1 = min(c + B, Z);
    if (few) { const d = f([lo[0] + (a + 1.5) * h, lo[1] + (b + 1.5) * h, lo[2] + (c + 1.5) * h]); if (abs(d) > h * 5.5) { for (let k = c; k < k1; k++) for (let j = b; j < j1; j++) for (let i = a; i < i1; i++) v[at(i, j, k)] = d; continue; } }   // 離表面很遠，整塊跳過
    for (let k = c; k < k1; k++) for (let j = b; j < j1; j++) for (let i = a; i < i1; i++) v[at(i, j, k)] = f([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  }
  const id = new Int32Array(X * Y * Z).fill(-1), p = [], nn = [], t = [], e = h * .2;
  const grad = q => [f([q[0] + e, q[1], q[2]]) - f([q[0] - e, q[1], q[2]]), f([q[0], q[1] + e, q[2]]) - f([q[0], q[1] - e, q[2]]), f([q[0], q[1], q[2] + e]) - f([q[0], q[1], q[2] - e])];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let m = 0; const c = []; for (let q = 0; q < 8; q++) { c[q] = v[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let s = [0, 0, 0], w = 0;
    for (const [a, b] of EDGE) if ((c[a] < 0) !== (c[b] < 0)) { const u = c[a] / (c[a] - c[b]); for (let d = 0; d < 3; d++) { const A = a >> d & 1, B = b >> d & 1; s[d] += A + (B - A) * u; } w++; }
    let q = [lo[0] + (i + s[0] / w) * h, lo[1] + (j + s[1] / w) * h, lo[2] + (k + s[2] / w) * h], g;
    for (let r = few ? 2 : 0; r < 3; r++) { g = grad(q); const l = dot(g, g) / (4 * e * e); if (l < 1e-6) break; const d = f(q) / l / (2 * e), st = [g[0] * d, g[1] * d, g[2] * d], L = len(st), M = h * .6; q = sub(q, L > M ? mul(st, M / L) : st); }
    g = norm(grad(q)); id[at(i, j, k)] = p.length / 3; p.push(...q); nn.push(...g);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? t.push(a, b, c, a, c, d) : t.push(a, c, b, a, d, c); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const o = v[at(i, j, k)] < 0;
    if (o !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], o);
    if (o !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], o);
    if (o !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], o);
  }
  return { p, t, n: nn, uv: null };
}
const EDGE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
// 側面輪廓鼓成立體：W 半寬（數字或 (x,y) 函式）、R 邊緣圓角範圍、cut 另外挖掉的距離場
export const puff = (...a) => once(() => blow(...a));
function blow(P, W, R = .8, { h = .12, pw = 2, cut, z0 = 0, add: more } = {}) {
  const s = sd.poly(P), xs = P.map(q => q[0]), ys = P.map(q => q[1]), lo = [min(...xs) - h * 2, min(...ys) - h * 2], hi = [max(...xs) + h * 2, max(...ys) + h * 2];
  const g = h * detail.h / 3, nx = ceil((hi[0] - lo[0]) / g) + 2, ny = ceil((hi[1] - lo[1]) / g) + 2, D = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[i + j * nx] = -s(lo[0] + i * g, lo[1] + j * g);
  const d2 = (x, y) => { const a = clamp((x - lo[0]) / g, 0, nx - 1.001), b = clamp((y - lo[1]) / g, 0, ny - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, k = i + j * nx; return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + nx] * (1 - u) + D[k + nx + 1] * u) * v; };
  const w = typeof W === 'function' ? W : () => W; let wm = 0; for (const q of P) wm = max(wm, w(...q)); for (let i = 0; i < 400; i++) wm = max(wm, w(lerp(lo[0], hi[0], (i % 20) / 19), lerp(lo[1], hi[1], floor(i / 20) / 19)));
  const f = p => { const d = d2(p[0], p[1]), z = p[2] - z0; let r; if (d <= 0) r = hypot(d, z) + .001; else { const W0 = w(p[0], p[1]), k = min(d / R, 1), q = 1 - pow(1 - k, pw), Zz = W0 * sqrt(max(q * (2 - q), 0)); r = (abs(z) - Zz) * min(1, d / (R * .5) + .25); } if (more) r = more(p, r); return cut ? smax(r, -cut(p), .16) : r; };
  const m = nets(f, [lo[0], lo[1], z0 - wm - h * 2], [hi[0], hi[1], z0 + wm + h * 2], h); m.f = f; return m;
}
// 平面投影貼圖：把 (x,y) 或任意兩軸對到 0–1
export function flat(m, x0, y0, x1, y1, M = I) { const uv = []; for (let i = 0; i < m.p.length; i += 3) { const q = pt(M, [m.p[i], m.p[i + 1], m.p[i + 2]]); uv.push((q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)); } return { ...m, uv }; }
// 左右兩側各用半張貼圖（上半張右側、下半張左側），字在兩邊都讀得正
export function sides(m, x0, y0, x1, y1) {
  const p = [], t = [], uv = [], id = new Map();
  for (let f = 0; f < m.t.length; f += 3) { const s = m.p[m.t[f] * 3 + 2] + m.p[m.t[f + 1] * 3 + 2] + m.p[m.t[f + 2] * 3 + 2] < 0 ? 1 : 0; for (let i = 0; i < 3; i++) { const v = m.t[f + i], k = v * 2 + s; let n = id.get(k); if (n === undefined) { id.set(k, n = p.length / 3); p.push(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]); uv.push((m.p[v * 3] - x0) / (x1 - x0), ((m.p[v * 3 + 1] - y0) / (y1 - y0) + 1 - s) / 2); } t.push(n); } }
  return { p, t, uv, n: null };
}
// 從正前方投影（z 對橫軸、y 對直軸）
export const nose = (m, z0, y0, z1, y1) => flat(m, z0, y0, z1, y1, [0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0]);
export const tris = m => m.t.length / 3;

/* ---------- 法線：夾角小於 crease 的面一起平滑 ---------- */
export function bake(m, crease = 38) {
  const n = m.t.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
  if (m.n) for (let i = 0; i < n; i++) { const k = m.t[i]; for (let d = 0; d < 3; d++) { P[i * 3 + d] = m.p[k * 3 + d]; N[i * 3 + d] = m.n[k * 3 + d]; } if (m.uv) { U[i * 2] = m.uv[k * 2]; U[i * 2 + 1] = m.uv[k * 2 + 1]; } }
  else {
    const key = new Map(), w = new Int32Array(m.p.length / 3), F = n / 3, fn = new Float32Array(n), fu = new Float32Array(n);
    for (let i = 0; i < w.length; i++) { const k = round(m.p[i * 3] * 2e3) + ',' + round(m.p[i * 3 + 1] * 2e3) + ',' + round(m.p[i * 3 + 2] * 2e3); let q = key.get(k); if (q === undefined) key.set(k, q = key.size); w[i] = q; }
    const by = Array.from({ length: key.size }, () => []);
    for (let f = 0; f < F; f++) { const [a, b, c] = [0, 1, 2].map(i => { const k = m.t[f * 3 + i] * 3; return [m.p[k], m.p[k + 1], m.p[k + 2]]; }), g = cross(sub(b, a), sub(c, a)), u = norm(g); fn.set(g, f * 3); fu.set(u, f * 3); if (len(g) > 1e-12) for (let i = 0; i < 3; i++) by[w[m.t[f * 3 + i]]].push(f); }
    const cc = cos(rad(crease));
    for (let f = 0; f < F; f++) for (let i = 0; i < 3; i++) {
      const k = m.t[f * 3 + i], o = (f * 3 + i), s = [0, 0, 0], ux = fu[f * 3], uy = fu[f * 3 + 1], uz = fu[f * 3 + 2];
      for (const g of by[w[k]]) if (fu[g * 3] * ux + fu[g * 3 + 1] * uy + fu[g * 3 + 2] * uz > cc) { s[0] += fn[g * 3]; s[1] += fn[g * 3 + 1]; s[2] += fn[g * 3 + 2]; }
      const q = norm(len(s) ? s : [ux, uy, uz]); for (let d = 0; d < 3; d++) { P[o * 3 + d] = m.p[k * 3 + d]; N[o * 3 + d] = q[d]; } if (m.uv) { U[o * 2] = m.uv[k * 2]; U[o * 2 + 1] = m.uv[k * 2 + 1]; }
    }
  }
  return { P, N, U, n };
}

/* ---------- 場景 ---------- */
export class Rig {
  constructor() { this.parts = []; this.id = 0; this.layer = 'bike'; this.ghost = false; this.spin = null; this.turn = 0; }   // ghost：不投影，車身才乾淨
  // mat：{c 顏色, gloss, metal, emis, soft, tex, line}
  put(m, mat, { at = null, id, crease, layer } = {}) { this.parts.push({ m: at ? xf(m, at) : m, mat, id: id ?? ++this.id, crease, ghost: this.ghost || mat.ghost, spin: this.spin, turn: this.turn, layer: layer ?? this.layer }); return this.id; }
  // 左右各一個
  two(m, mat, o = {}) { const a = o.at ? xf(m, o.at) : m; this.put(a, mat, { ...o, at: null }); this.put(xf(a, SC(1, 1, -1)), mat, { ...o, at: null }); }
}
export const canvas = (w, h) => typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
export function paint(w, h, draw) {
  const k = detail.tex, W = Math.round(w * k), H = Math.round(h * k), c = canvas(W, H);
  const g = c.getContext('2d', k === 1 ? undefined : { willReadFrequently: true }); g.lineCap = g.lineJoin = 'round';
  if (k !== 1) { const st = g.setTransform.bind(g); g.setTransform = (a, b, c, d, e, f) => st(a * k, b * k, c * k, d * k, e * k, f * k); g.scale(k, k); }   // 畫圖的程式照原尺寸寫，縮小由這裡處理
  draw(g, w, h); return c;
}

// Tiger Sport 660 側箱前上角那塊的鋼琴烤漆（使用者 2027-01-01：「660側箱有顏色的鋼琴烤漆」）：天空和地面的倒影、邊上的亮線，蓋在車色上面，卡通和寫實共用
// 座標照側箱的外框（前上角在 x -7.7～-4.6、y 6.9～9.9）。white：白車的暗處淡一點；real：寫實版的顏色是照光線算的，同樣深淺要換成不同的透明度
export const LACQ = [-7.7, 6.9, -4.6, 9.9];
const lacq = {}; export const lacquer = (white, real) => lacq[[white, real, detail.tex]] ||= paint(1024, 992, (g, W, H) => {
  const [x0, y0, x1, y1] = LACQ, hi = a => `rgba(255,255,255,${real ? a ** 2.1 : a})`, lo = a => `rgba(${white ? '60,72,92' : '0,2,14'},${real ? 1 - (1 - a) ** 2.2 : a})`; g.setTransform(W / (x1 - x0), 0, 0, -H / (y1 - y0), -x0 * W / (x1 - x0), y1 * H / (y1 - y0));
  const poly = (d, a, b, L) => { const q = g.createLinearGradient(...a, ...b); L.forEach(([t, c]) => q.addColorStop(t, c)); g.fillStyle = q; g.fill(new Path2D(d)); };
  poly('M-8 6.5H-4V10.5H-8Z', [-6.35, 9.5], [-5.35, 7.05], [[0, lo(0)], [.32, lo(white ? .13 : .06)], [1, lo(white ? .46 : .42)]]);   // 下半照到地面，越下面越深
  poly('M-7.62 9.95L-4.4 9.95L-4.4 6.8L-5.06 6.8L-5.10 7.55C-5.08 8.02 -5.20 8.28 -5.54 8.52C-5.98 8.82 -6.50 9.05 -7.24 9.25Z', [-5.50, 9.30], [-5.95, 8.50], real ? [[0, hi(.16)], [.5, hi(.26)], [1, hi(.37)]] : [[0, hi(.08)], [.5, hi(.13)], [1, hi(.25)]]);   // 上緣和前緣照到天空，下面的邊要清楚
  poly('M-7.20 9.13L-7.04 9.08L-5.84 7.56L-5.87 7.49Z', [-7.1, 9.1], [-5.85, 7.5], [[0, hi(real ? .42 : .30)], [1, hi(.05)]]);   // 沿著斜切那邊的細長倒影
  g.lineCap = 'butt'; for (const [w, a] of [[real ? .065 : .10, .5], [real ? .028 : .05, 1]]) { const q = g.createLinearGradient(-7.1, 9.5, -4.95, 7.9); [[0, 0], [.22, a], [.72, a], [1, 0]].forEach(([t, v]) => q.addColorStop(t, hi(v))); g.lineWidth = w; g.strokeStyle = q; g.stroke(new Path2D('M-7.12 9.60C-6.80 9.60 -6.62 9.54 -6.40 9.42L-5.40 8.88C-5.20 8.76 -5.04 8.52 -4.97 8.28L-4.97 7.85')); }   // 前上角的亮邊
});

/* ---------- 有截面的距離場：可以再貼燈、挖洞 ---------- */
// S：[x, 最寬處高度, 半寬, 往上, 往下, 上方圓度, 下方圓度]
export function loftF(S) {
  if (S[0][0] > S.at(-1)[0]) S = S.slice().reverse(); S = S.map(s => [s[0], s[1], s[2], s[3], s[4], s[5] ?? 2.4, s[6] ?? s[5] ?? 2.4]);
  const n = S.length, m = S.map((s, i) => s.map((v, k) => { if (!k) return 1; const a = S[max(i - 1, 0)], b = S[min(i + 1, n - 1)]; if (i === 0 || i === n - 1) return (b[k] - a[k]) / (b[0] - a[0]); const l = (v - a[k]) / (s[0] - a[0]), r = (b[k] - v) / (b[0] - s[0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); }));
  const N = 600, X0 = S[0][0], X1 = S[n - 1][0], tab = []; let j = 0;
  for (let q = 0; q <= N; q++) { const x = lerp(X0, X1, q / N); while (j < n - 2 && x > S[j + 1][0]) j++; const A = S[j], B = S[j + 1], h = B[0] - A[0], t = (x - A[0]) / h, t2 = t * t, t3 = t2 * t; tab.push(A.map((v, k) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * m[j][k] + (3 * t2 - 2 * t3) * B[k] + (t3 - t2) * h * m[j + 1][k])); }
  const f = p => { const xc = clamp(p[0], X0, X1), k = (xc - X0) / (X1 - X0) * N, i = min(floor(k), N - 1), u = k - i, A = tab[i], B = tab[i + 1], g = q => A[q] + (B[q] - A[q]) * u, y = p[1] - g(1), w = max(g(2), .02), h = max(y > 0 ? g(3) : g(4), .02), e = y > 0 ? g(5) : g(6), r = pow(pow(abs(p[2]) / w, e) + pow(abs(y) / h, e), 1 / e), d = (r - 1) * min(w, h) * .85; return p[0] < X0 || p[0] > X1 ? hypot(max(d, 0), p[0] - xc) : max(d, X0 - p[0], p[0] - X1); };
  f.lo = [X0 - .3, min(...S.map(s => s[1] - s[4])) - .3, -max(...S.map(s => s[2])) - .3]; f.hi = [X1 + .3, max(...S.map(s => s[1] + s[3])) + .3, max(...S.map(s => s[2])) + .3]; return f;
}
export const solid = (f, h = .11, g = f) => field(g, f.lo, f.hi, h);
const bb = P => [min(...P.map(q => q[0])), min(...P.map(q => q[1])), max(...P.map(q => q[0])), max(...P.map(q => q[1]))];
// 貼在曲面上的一層：front 從前面看的圖形 (z,y)，side 從側面看的圖形 (x,y)
export const front = (f, P, x0, x1, { d = .045, t = .14, h = .06, mir = false } = {}) => { const s = sd.poly(P), [a, b, c, e] = bb(P), m = field(q => smax(max(f(q) - d, -(f(q) + t)), s(q[2], q[1]), .07), [x0, b - .2, a - .2], [x1, e + .2, c + .2], h); return mir ? join(m, xf(m, SC(1, 1, -1))) : m; };
export const side = (f, P, z0, z1, { d = .045, t = .14, h = .07 } = {}) => { const s = sd.poly(P), [a, b, c, e] = bb(P); return field(q => smax(max(f(q) - d, -(f(q) + t)), s(q[0], q[1]), .07), [a - .2, b - .2, z0], [c + .2, e + .2, z1], h); };

// 沿著橢球（安全帽）表面包一段的薄片：綁帶、鏡片。角度從正前方算起，lo／hi 是下緣和上緣的高度
export const onEll = (L, a, y, e = 0) => { const R = L.R.map(r => r + e), v = clamp((y - L.c[1]) / R[1], -.999, .999), k = sqrt(1 - v * v); return [L.c[0] + R[0] * k * cos(a), y, L.c[2] + R[2] * k * sin(a)]; };
export function plate(L, { a0, a1, lo, hi, d = .05, th = .1, n = 44, m = 6 }) {
  const rings = []; for (let i = 0; i <= n; i++) { const a = rad(lerp(a0, a1, i / n)), A = lo(abs(a)), B = hi(abs(a)), o = []; for (let j = 0; j <= m; j++) o.push(onEll(L, a, lerp(A, B, j / m), d + th * (j === 0 || j === m ? .55 : 1))); for (let j = m; j >= 0; j--) o.push(onEll(L, a, lerp(A, B, j / m), d)); rings.push(o); }
  return outward(skin(rings));
}
