// 寫實版的模型工人：跟電腦上畫寫實圖的是同一份模型，這裡算成手機跑得動的精簡版（面、毛、貼圖都減量）
import { Rig, detail, recall, round, T, RY, mm } from '../lib.js';
import { weld, pack3 } from '../weld.js';
import { build } from './real.js';

const BASE = { h: 1.8, seg: .42, ball: .42, tex: .5, sheet: .45, hair: { k: .2, w: 2, seg: 2 } }, set = o => Object.assign(detail, BASE, o); set();
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b8 = v => Math.max(0, Math.min(255, round(v * 255))), W = 1024;
const RAW = -32768, KIND = { flat: 0, over: 1, raw: 2, glow: 3, vert: 4, hair: 5 };

// 零件併成一包：點 16 個位元組（位置、第幾件、法線或毛的方向、貼圖位置或顏色）。材質表 4 列：顏色發光、粗糙 金屬 透明漆 不透明、輪軸 貼圖種類 細紋、編號
// 貼圖有字的：從外面看是反的那些面（左邊車身）改用字反著寫的那張，小標牌就左右對調
function readable(p) {
  const c = p.mat.tex, m = p.m; if (p.hair || !c || !(c.flip || c.label) || !m.uv) return [p]; const ok = [], no = [], U = m.uv;
  for (let i = 0; i < m.t.length; i += 3) { const [a, b, d] = [m.t[i] * 2, m.t[i + 1] * 2, m.t[i + 2] * 2]; ((U[b] - U[a]) * (U[d + 1] - U[a + 1]) - (U[d] - U[a]) * (U[b + 1] - U[a + 1]) < 0 ? no : ok).push(m.t[i], m.t[i + 1], m.t[i + 2]); }
  return [[ok, c, U], [no, c.flip || c, c.flip ? U : U.map((v, i) => i % 2 ? v : 1 - v)]].filter(q => q[0].length).map(([t, tex, uv]) => ({ ...p, m: { ...m, t, uv }, mat: { ...p.mat, tex } }));
}
function pack(parts, shape) {
  parts = parts.flatMap(readable);
  const tex = [], of = c => { if (!c) return -1; let i = tex.indexOf(c); if (i < 0) i = tex.push(c) - 1; return i; };
  const list = parts.map((p, i) => ({ ...p, i, x: of(p.mat.tex), y: of(p.mat.map), clear: (p.mat.a ?? 1) < .999 ? 1 : 0, hairy: p.hair ? 1 : 0, cut: p.mat.tex?.raw ? 1 : 0 })), mats = new Uint8Array(W * 16), axles = [];
  for (const p of list) {
    const m = p.mat, o = r => (r * W + p.i) * 4; let s = 0; if (p.turn) s = 3; if (p.spin) { s = axles.findIndex(a => a[0] === p.spin[0] && a[1] === p.spin[1]); if (s < 0) s = axles.push([...p.spin]) - 1; s++; }
    const k = p.hair ? KIND.hair : p.m.vc ? KIND.vert : !m.tex ? KIND.flat : m.tex.raw ? KIND.raw : m.glow ? KIND.glow : KIND.over;
    mats.set([...hex(m.c), b8((m.e ?? 0) / 8)], o(0)); mats.set([b8(m.r ?? .5), b8(m.m ?? 0), b8(m.k ?? 0), b8(m.a ?? 1)], o(1)); mats.set([s, k | (m.map ? 8 : 0), m.g ?? 0, b8((m.ga ?? 1) / 2)], o(2)); mats.set([p.i & 255, p.i >> 8, 0, 0], o(3));
  }
  const out = { mats, axles, tex: tex.map(c => ({ w: c.width, h: c.height, repeat: !!c.repeat, raw: !!c.raw, px: c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer })), sig: list.map(p => p.hair ? 'h' : p.m.t.length).join() };
  if (!shape) return out;
  list.sort((a, b) => a.clear - b.clear || a.hairy - b.hairy || a.cut - b.cut || a.x - b.x || a.y - b.y);
  const mesh = list.map(p => p.hair ? hairs(p.hair) : weld(p.m, p.crease)), nv = mesh.reduce((a, m) => a + m.V.length, 0), ni = mesh.reduce((a, m) => a + m.I.length, 0);
  const buf = new ArrayBuffer(nv * 16), s = new Int16Array(buf), l = new Int32Array(buf), u8 = new Uint8Array(buf), I = new Uint32Array(ni), groups = [], P0 = x => Math.max(-32767, Math.min(32767, round(x * 1600))); let v = 0, k = 0, far = 0;
  list.forEach((p, j) => {
    const { V, N, I: t } = mesh[j], h = p.hair, P = h ? h.p : p.m.p, uv = h ? null : p.m.uv, vc = h ? h.c : p.m.vc, vn = h ? 4 : 3, last = groups.at(-1);
    if (last && last.tex === p.x && last.map === p.y && last.clear === p.clear && last.hair === p.hairy && last.cut === p.cut) last.n += t.length; else groups.push({ tex: p.x, map: p.y, clear: p.clear, hair: p.hairy, cut: p.cut, at: k, n: t.length });
    for (let i = 0; i < t.length; i++) I[k++] = t[i] + v;
    for (let i = 0; i < V.length; i++, v++) {
      const q = V[i] * 3, o = v * 8; s[o] = P0(P[q]); s[o + 1] = P0(P[q + 1]); s[o + 2] = P0(P[q + 2]); s[o + 3] = p.i; l[v * 4 + 2] = N[i]; far = Math.max(far, P[q] * P[q] + P[q + 2] * P[q + 2]);
      if (vc) { const c = V[i] * vn, z = v * 16 + 12; u8[z] = b8(vc[c]); u8[z + 1] = b8(vc[c + 1]); u8[z + 2] = b8(vc[c + 2]); u8[z + 3] = h ? 128 + Math.max(-127, Math.min(127, round(h.w[V[i]] * 1500))) : 255; }
      else { const a = uv ? uv[V[i] * 2] : -9, b = uv ? uv[V[i] * 2 + 1] : -9; s[o + 6] = a < -4 ? RAW : Math.max(-32000, Math.min(32767, round(a * 8192))); s[o + 7] = Math.max(-32000, Math.min(32767, round(b * 8192))); }
    }
  });
  return { ...out, buf, I, groups, nv, tris: ni / 3, far: Math.sqrt(far) };
}
// 毛不用平滑，直接照原本的點
function hairs(h) { const n = h.p.length / 3, V = new Uint32Array(n), N = new Int32Array(n); for (let i = 0; i < n; i++) { V[i] = i; N[i] = pack3(h.t[i * 3], h.t[i * 3 + 1], h.t[i * 3 + 2]); } return { V, N, I: Uint32Array.from(h.i) }; }

let shape = {};
// paint：顏色的名字。只換顏色時形狀一樣，只送材質；零件對不起來（例如白色仿賽多了貼線）就整包重送
async function bike({ bike: id, paint, x, box, whole }) {
  const key = [id, +!!x, +!!box].join(); if (shape.id !== key) shape = { id: key, book: [] }; set(); recall(shape.book); const g = new Rig();
  try { await build(g, { bike: id, paint, x, box: box ? 1 : 0 }); } finally { recall(null); }
  let p = whole ? null : pack(g.parts, false); if (!p || p.sig !== shape.sig) p = pack(g.parts, true); shape.sig = p.sig; return p;
}
async function pet({ pet: id, bike: on }) {
  const [R, H] = await Promise.all([import('./rider.js'), import('./heads.js')]), K = R.POSE[on], O = R.OUT[on], g = new Rig(), eye = [27, 17, 40]; g.layer = 'pet';
  set({ h: 2 }); R.body(g, K, O, {}); set(); R.scarf(g, K, R.WRAP[id]); R.tail(g, id, K, eye);
  const h = new Rig(); h.layer = 'pet'; h.turn = 1; set({ h: 1.45 }); H.head(h, id, 'open', R.headAt(K, 'open', 0), { eyeW: eye, helm: O.helm || 'gog', sag: R.sagOf(K) }); set();
  const n = K.neck, d = [n[0] - K.hip[0], n[1] - K.hip[1]], q = Math.hypot(...d); return { ...pack([...g.parts, ...neck(h.parts, n, [d[0] / q, d[1] / q, 0], .22)], true), neck: [n[0], n[2]] };
}
// 圍巾遮住的脖子切掉，頭轉的時候才不會從圍巾前面跑出來
const neck = (parts, o, up, h) => { const low = (P, i) => (P[i * 3] - o[0]) * up[0] + (P[i * 3 + 1] - o[1]) * up[1] + (P[i * 3 + 2] - o[2]) * up[2] < h, keep = (P, I) => { const t = []; for (let i = 0; i < I.length; i += 3) if (!(low(P, I[i]) && low(P, I[i + 1]) && low(P, I[i + 2]))) t.push(I[i], I[i + 1], I[i + 2]); return t; }; return parts.map(p => p.hair ? { ...p, hair: { ...p.hair, i: keep(p.hair.p, p.hair.i) } } : { ...p, m: { ...p.m, t: keep(p.m.p, p.m.t) } }).filter(p => (p.hair ? p.hair.i : p.m.t).length); };

export const make = o => o.kind === 'bike' ? bike(o) : pet(o);
export const loads = p => [p.mats.buffer, ...p.tex.map(t => t.px), ...(p.buf ? [p.buf, p.I.buffer] : [])];

if (typeof WorkerGlobalScope !== 'undefined') {
  const todo = []; let busy = false;
  onmessage = async e => {
    todo.push(e.data); if (busy) return; busy = true;
    while (todo.length) {
      const o = todo.shift(); if (todo.some(x => x.kind === o.kind)) { postMessage({ n: o.n, skip: true }); continue; }   // 連點好幾台，只做最後一台
      try { const p = await make(o); postMessage({ n: o.n, p }, loads(p)); } catch (x) { postMessage({ n: o.n, err: String(x && x.stack || x) }); }
      await new Promise(ok => setTimeout(ok));
    }
    busy = false;
  };
}
