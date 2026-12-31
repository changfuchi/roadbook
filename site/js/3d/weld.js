// 把零件的面縫成一張：該平滑的平滑、重複的點併掉。卡通版 maker.js、寫實版 real/maker.js 共用
import { rad, cos, round } from './lib.js';

const slot = (tab, mask, h, same) => { let k = h & mask; while (tab[k] && !same(tab[k] - 1)) k = k + 1 & mask; return k; };
const size = n => { let s = 16; while (s < n * 2) s *= 2; return s; };
export const pack3 = (x, y, z) => (round(x * 511) & 1023) | (round(y * 511) & 1023) << 10 | (round(z * 511) & 1023) << 20;
// 夾角小於 crease 的面一起平滑，再把重複的點併掉。回傳：每點 [原本第幾點, 法線]、三角形
export function weld(m, crease = 38) {
  const S = m.p, t = m.t, C = t.length;
  if (m.n) { const n = S.length / 3, N = new Int32Array(n), V = new Uint32Array(n); for (let i = 0; i < n; i++) { V[i] = i; N[i] = pack3(m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]); } return { V, N, I: t }; }
  const nv = S.length / 3, q = new Int32Array(nv * 3), w = new Uint32Array(nv), s1 = size(nv), t1 = new Uint32Array(s1); let g = 0;
  for (let i = 0; i < nv * 3; i++) q[i] = round(S[i] * 2e3);
  for (let i = 0; i < nv; i++) { const x = q[i * 3], y = q[i * 3 + 1], z = q[i * 3 + 2], k = slot(t1, s1 - 1, Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791), j => q[j * 3] === x && q[j * 3 + 1] === y && q[j * 3 + 2] === z); if (t1[k]) w[i] = w[t1[k] - 1]; else { t1[k] = i + 1; w[i] = g++; } }
  const F = C / 3, a = new Float64Array(C), u = new Float64Array(C), cut = new Uint32Array(g + 1);
  for (let f = 0; f < F; f++) {
    const A = t[f * 3] * 3, B = t[f * 3 + 1] * 3, D = t[f * 3 + 2] * 3, x1 = S[B] - S[A], y1 = S[B + 1] - S[A + 1], z1 = S[B + 2] - S[A + 2], x2 = S[D] - S[A], y2 = S[D + 1] - S[A + 1], z2 = S[D + 2] - S[A + 2];
    const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = Math.sqrt(x * x + y * y + z * z);
    a[f * 3] = x; a[f * 3 + 1] = y; a[f * 3 + 2] = z; if (l > 1e-12) { u[f * 3] = x / l; u[f * 3 + 1] = y / l; u[f * 3 + 2] = z / l; for (let i = 0; i < 3; i++) cut[w[t[f * 3 + i]] + 1]++; }
  }
  for (let i = 0; i < g; i++) cut[i + 1] += cut[i];
  const by = new Uint32Array(cut[g]), at = cut.slice(); for (let f = 0; f < F; f++) if (u[f * 3] || u[f * 3 + 1] || u[f * 3 + 2]) for (let i = 0; i < 3; i++) by[at[w[t[f * 3 + i]]]++] = f;
  const cc = cos(rad(crease)), I = new Uint32Array(C), V = new Uint32Array(C), N = new Int32Array(C), s2 = size(C), t2 = new Uint32Array(s2), uv = m.uv; let n = 0, o = 0;
  for (let f = 0; f < F; f++) {
    const X = u[f * 3], Y = u[f * 3 + 1], Z = u[f * 3 + 2]; if (!X && !Y && !Z) continue;   // 面積是零的不要
    for (let i = 0; i < 3; i++) {
      const v = t[f * 3 + i], k = w[v]; let x = 0, y = 0, z = 0;
      for (let j = cut[k]; j < cut[k + 1]; j++) { const h = by[j] * 3; if (u[h] * X + u[h + 1] * Y + u[h + 2] * Z > cc) { x += a[h]; y += a[h + 1]; z += a[h + 2]; } }
      const l = Math.sqrt(x * x + y * y + z * z) || 1, nn = pack3(x / l, y / l, z / l), p = uv ? round(uv[v * 2] * 8192) : 0, r = uv ? round(uv[v * 2 + 1] * 8192) : 0;
      const e = slot(t2, s2 - 1, Math.imul(k, 73856093) ^ Math.imul(nn, 19349663) ^ Math.imul(p, 83492791) ^ Math.imul(r, 49979687), j => w[V[j]] === k && N[j] === nn && (!uv || (round(uv[V[j] * 2] * 8192) === p && round(uv[V[j] * 2 + 1] * 8192) === r)));
      if (!t2[e]) { V[n] = v; N[n] = nn; t2[e] = ++n; }
      I[o++] = t2[e] - 1;
    }
  }
  return { V: V.subarray(0, n), N: N.subarray(0, n), I: I.subarray(0, o) };
}
