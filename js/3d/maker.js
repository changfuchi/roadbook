// 模型工人：在背景把車和騎車夥伴算成顯示卡要的格式，畫面才不會卡住
import { Rig, detail, recall, rad, cos, round } from './lib.js';
import { BIKES } from './bikes.js';
import { pet } from './pets.js';

Object.assign(detail, { h: 1.4, seg: .62, ball: .67, tex: .5 });
const HOLD = 1000;   // 夥伴的描線編號從這裡起跳，才不會跟車的撞號

const slot = (tab, mask, h, same) => { let k = h & mask; while (tab[k] && !same(tab[k] - 1)) k = k + 1 & mask; return k; };
const size = n => { let s = 16; while (s < n * 2) s *= 2; return s; };
const pack3 = (x, y, z) => (round(x * 511) & 1023) | (round(y * 511) & 1023) << 10 | (round(z * 511) & 1023) << 20;
// 夾角小於 crease 的面一起平滑，再把重複的點併掉。回傳：每點 [原本第幾點, 法線]、三角形
function weld(m, crease = 38) {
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

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b8 = v => Math.max(0, Math.min(255, round(v * 255)));
// 整組零件併成一包：點、三角形、材質表、貼圖。同一張貼圖排在一起，畫的次數才少
function pack(parts, layer, shape) {
  const tex = [], of = m => { if (!m.tex) return -1; let i = tex.indexOf(m.tex); if (i < 0) i = tex.push(m.tex) - 1; return i; };
  const list = parts.map((p, i) => ({ ...p, i, x: of(p.mat), clear: p.mat.glass ? 1 : 0, dark: p.ghost ? 1 : 0 })), W = 1024, mats = new Uint8Array(W * 4 * 4), axles = [];
  for (const p of list) {
    const m = p.mat, o = r => (r * W + p.i) * 4, id = p.id + layer * HOLD; let s = 0;
    if (p.turn) s = 3;   // 頭會轉過來看你
    if (p.spin) { s = axles.findIndex(a => a[0] === p.spin[0] && a[1] === p.spin[1]); if (s < 0) s = axles.push([...p.spin]) - 1; s++; }
    mats.set([...hex(m.c), b8(m.emis ?? 0)], o(0)); mats.set([b8(m.gloss ?? .3), b8(m.metal ?? 0), b8(m.soft ?? 0), b8(m.line ?? 1)], o(1));
    mats.set([s, m.tex ? (m.tex.raw ? 2 : m.glow ? 3 : 1) : 0, layer, 0], o(2)); mats.set([id & 255, id >> 8, p.i & 255, (p.i >> 8) | layer << 7], o(3));
  }
  const out = { mats, axles, tex: tex.map(c => ({ w: c.width, h: c.height, repeat: !!c.repeat, raw: !!c.raw, px: c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer })) };
  if (!shape) return out;
  list.sort((a, b) => a.clear - b.clear || a.x - b.x || a.dark - b.dark);
  const mesh = list.map(p => weld(p.m, p.crease)), nv = mesh.reduce((a, m) => a + m.V.length, 0), ni = mesh.reduce((a, m) => a + m.I.length, 0);
  const buf = new ArrayBuffer(nv * 16), s = new Int16Array(buf), l = new Int32Array(buf), I = new Uint32Array(ni), groups = []; let v = 0, k = 0;
  list.forEach((p, j) => {
    const { V, N, I: t } = mesh[j], { p: P, uv } = p.m, last = groups.at(-1);
    if (last && last.tex === p.x && last.clear === p.clear && last.dark === p.dark) last.n += t.length; else groups.push({ tex: p.x, clear: p.clear, dark: p.dark, at: k, n: t.length });
    for (let i = 0; i < t.length; i++) I[k++] = t[i] + v;
    for (let i = 0; i < V.length; i++, v++) { const q = V[i] * 3, o = v * 8; s[o] = round(P[q] * 1600); s[o + 1] = round(P[q + 1] * 1600); s[o + 2] = round(P[q + 2] * 1600); s[o + 3] = p.i; l[v * 4 + 2] = N[i]; const a = uv ? uv[V[i] * 2] : -9, b = uv ? uv[V[i] * 2 + 1] : -9; s[o + 6] = a < -8 ? -32768 : Math.max(-32000, Math.min(32000, round(a * 8192))); s[o + 7] = Math.max(-32000, Math.min(32000, round(b * 8192))); }
  });
  return { ...out, buf, I, groups, nv, tris: ni / 3 };
}

let shape = {}, pose = {};   // shape：目前這台車慢的曲面；pose：每台車的手腳位置
function bike(id, paint, whole, x, box) {   // x：換蠍子管；box：有旅行箱
  const key = id + (x ? 'X' : '') + (box ? 'B' : ''); if (shape.id !== key) shape = { id: key, book: [] };
  recall(shape.book); const g = new Rig(); pose[id] = BIKES[id](g, paint, x, box); recall(null);
  return pack(g.parts, 0, whole);
}
function rider(id, on, paint, look) {
  if (!pose[on]) bike(on, paint, false);
  const g = new Rig(), o = pose[on]; g.layer = 'pet'; pet(g, id, on, o, look); return { ...pack(g.parts, 1, true), neck: o.head[0] };
}
export const make = o => o.kind === 'bike' ? bike(o.bike, o.paint, o.whole, o.x, o.box) : rider(o.pet, o.bike, o.paint, o.look || {});
export const loads = p => [p.mats.buffer, ...p.tex.map(t => t.px), ...(p.buf ? [p.buf, p.I.buffer] : [])];

if (typeof WorkerGlobalScope !== 'undefined') {
  const todo = []; let busy = false;
  onmessage = async e => {
    todo.push(e.data); if (busy) return; busy = true;
    while (todo.length) {
      const o = todo.shift(); if (todo.some(x => x.kind === o.kind)) { postMessage({ n: o.n, skip: true }); continue; }   // 連點好幾台，只做最後一台
      try { const p = make(o); postMessage({ n: o.n, p }, loads(p)); } catch (x) { postMessage({ n: o.n, err: String(x && x.stack || x) }); }
      await new Promise(ok => setTimeout(ok));
    }
    busy = false;
  };
}
