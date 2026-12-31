// 模型工人：在背景把車和騎車夥伴算成顯示卡要的格式，畫面才不會卡住
import { Rig, detail, recall, round } from './lib.js';
import { weld } from './weld.js';
import { BIKES } from './bikes.js';
import { pet } from './pets.js';

Object.assign(detail, { h: 1.4, seg: .62, ball: .67, tex: .5 });
const HOLD = 1000;   // 夥伴的描線編號從這裡起跳，才不會跟車的撞號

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
