// 騎車夥伴：柴犬、貓咪、兔子、吉娃娃、鬥牛、馬、猴子。頭的座標：臉朝 +x、右耳在 +z
import { dot, cross, nose, plate, onEll, sin, cos, PI, abs, max, min, sqrt, hypot, sign, rad, lerp, mix, clamp, smooth, add, sub, mul, norm, len, I, T, SC, RX, RY, RZ, mm, pt, along, xf, join, skin, curve, se, tube, lathe, cyl, torus, box, ell, path, extrude, outward, field, puff, flat, paint, sd, smin, smax } from './lib.js';
import { M, Z, cz } from './parts.js';

export const LOOK = {
  dog: { fur: '#F2A049', dark: '#CF7B2B', cream: '#FFF3E0', lid: '#2C7BE5', lid2: '#FFFFFF', wrap: '#FFC42E', gear: '#2C7BE5', eye: ['#1E120C', '#6B3A1E'] },
  cat: { fur: '#AAB8C8', dark: '#6F8197', cream: '#FFFFFF', lid: '#FFC02E', lid2: '#2B333D', wrap: '#F0473A', gear: '#F0473A', eye: ['#101820', '#2F7D6B'] },
  rabbit: { fur: '#FFFFFF', dark: '#D9E0EA', cream: '#FFF3F5', lid: '#9B87EE', lid2: '#FFFFFF', wrap: '#FF86AA', gear: '#9B87EE', eye: ['#24121C', '#8A3550'] },
  chihuahua: { fur: '#EFD2A4', dark: '#B97F48', cream: '#FFF4E2', ear: '#DDB07C', pink: '#B07E70', lid: '#FF6C9E', lid2: '#FFFFFF', wrap: '#35B6E8', gear: '#FF6C9E', eye: ['#0D0705', '#3B2013'] },
  bull: { fur: '#4A3A37', dark: '#2B2122', cream: '#D9B79C', ear: '#4A3A37', pink: '#C98C82', lid: '#DE2F25', lid2: '#FFC83A', wrap: '#E5261F', gear: '#DE2F25', eye: ['#140C0A', '#140C0A'] },
  horse: { fur: '#B06C3C', dark: '#46291E', cream: '#F0D2B2', lid: '#F6EFDF', lid2: '#E5392B', wrap: '#E5392B', gear: '#E5392B', eye: ['#1A100B', '#6B4226'] },
  monkey: { fur: '#8F5B39', dark: '#6A3F26', cream: '#FBD8B4', lid: '#17A9A0', lid2: '#FFD042', wrap: '#FFC42E', gear: '#17A9A0', eye: ['#1C110B', '#6A3E22'] },
};
const EYE = { cat: [1.02, .22, .47, .60], chihuahua: [1.06, .14, .72, .66], bull: [1.10, .36, .46, .46], horse: [1.12, .56, .43, .56], monkey: [.76, .16, .44, .57] }, SMILE = { dog: -.86, chihuahua: -1.30, bull: -1.38, horse: -1.60, monkey: -1.10 };   // 眼睛：離中間多遠、多高、寬、高；嘴巴多高
const BACK = { chihuahua: mm(T(-.30, .30, 0), RZ(15)) };   // 帽子往後戴，露出額頭
const furM = c => ({ c, gloss: .06, soft: 1 }), cloth = c => ({ c, gloss: .10, soft: .9 }), hide = c => ({ c, gloss: .42, soft: .2 });

/* ---------- 臉 ---------- */
const faces = {};
export function faceTex(id, mood) {
  return faces[id + mood] ||= paint(1200, 1108, (g, W, H) => {
    const p = LOOK[id]; g.setTransform(W / 5.2, 0, 0, -H / 4.8, W / 2, H / 2);
    const E = (x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }, S = (d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); }, F = (d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
    const INK = '#2A1A16';
    if (id === 'dog') { F('M0 .28C.32 .28 .42 -.05 .72 -.12C1.25 -.22 1.55 .35 2.6 .5L2.6 -2.4L-2.6 -2.4L-2.6 .5C-1.55 .35 -1.25 -.22 -.72 -.12C-.42 -.05 -.32 .28 0 .28Z', p.cream); for (const s of [-1, 1]) E(s * .78, 1.08, .24, .17, p.cream, s * -.3); }
    if (id === 'cat') { F('M0 -.1C.5 .1 1.2 -.35 1.25 -.95C1.2 -1.7 .6 -2.2 0 -2.2C-.6 -2.2 -1.2 -1.7 -1.25 -.95C-1.2 -.35 -.5 .1 0 -.1Z', p.cream); for (const [x, l] of [[0, .62], [.42, .5], [-.42, .5]]) S(`M${x} 1.75L${x * .82} ${1.75 - l}`, p.dark, .17); for (const s of [-1, 1]) { S(`M${s * 2.45} -.25L${s * 1.95} -.3`, p.dark, .15); S(`M${s * 2.4} -.72L${s * 1.92} -.68`, p.dark, .15); } }
    if (id === 'rabbit') { F('M0 -.25C.5 0 1.15 -.4 1.15 -.95C1.1 -1.6 .5 -2 0 -2C-.5 -2 -1.1 -1.6 -1.15 -.95C-1.15 -.4 -.5 0 0 -.25Z', '#FFF7F8'); }
    const fog = (x, y, a, b, rot, c, o) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(a, b); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${c},${o})`); q.addColorStop(.55, `rgba(${c},${o * .62})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    if (id === 'chihuahua') {   // 淺褐色短毛：額頭中間深色一條到鼻梁，眉毛兩點白，嘴巴和臉頰白，眼睛下面有深色眼袋，幾根鬍鬚
      fog(0, -1.15, 1.25, .95, 0, '255,246,230', 1); fog(0, -1.15, 1.0, .7, 0, '255,248,236', 1); for (const s of [-1, 1]) fog(s * 1.55, -.95, .75, .62, 0, '255,244,226', .85);
      fog(0, 1.15, .62, 1.35, 0, '184,118,62', .95); fog(0, .35, .36, .75, 0, '176,110,58', .75);
      for (const s of [-1, 1]) { fog(s * 1.95, 1.0, .8, 1.0, 0, '196,134,80', .60); fog(s * .66, 1.02, .46, .30, s * .25, '255,246,226', 1); fog(s * .66, 1.02, .36, .22, s * .25, '255,248,232', 1); fog(s * 1.10, -.74, .80, .34, s * .08, '140,72,42', .85); fog(s * .44, -.50, .22, .44, s * .4, '120,60,36', .75); }
      for (const s of [-1, 1]) for (const [y, dy, l] of [[-.80, .10, 1.10], [-.94, -.02, 1.18], [-1.08, -.16, 1.0]]) S(`M${s * .66} ${y}Q${s * (.66 + l * .5)} ${y + dy * .2} ${s * (.66 + l)} ${y + dy}`, 'rgba(58,36,26,.8)', .034);
    }
    if (id === 'bull') { E(0, -1.16, 1.60, 1.02, p.cream); fog(0, -.72, 1.25, .55, 0, '96,66,58', .75); for (const s of [-1, 1]) { E(s * .60, -.88, .25, .21, '#3A2523', s * .45); E(s * .56, -.92, .15, .11, '#120A0A', s * .45); } }
    if (id === 'horse') { F('M0 2.4C.5 1.6 .34 .5 .4 -.3L-.4 -.3C-.34 .5 -.5 1.6 0 2.4Z', '#FFFFFF'); E(0, -1.45, 1.42, 1.12, p.cream); F('M-.4 -.2L.4 -.2C.42 -.6 .5 -.85 .3 -1.05Q0 -1.2 -.3 -1.05C-.5 -.85 -.42 -.6 -.4 -.2Z', '#FFFFFF'); for (const s of [-1, 1]) E(s * .52, -1.16, .15, .22, '#8A5A44', s * .35); }
    if (id === 'monkey') { for (const s of [-1, 1]) E(s * .74, .22, .92, 1.02, p.cream); E(0, -1.0, 1.42, .98, p.cream); F('M-.9 -.6L.9 -.6L.9 .1L-.9 .1Z', p.cream); for (const s of [-1, 1]) E(s * .15, -.52, .07, .10, '#7A4630', s * .4); }
    if (id !== 'chihuahua' && id !== 'bull') for (const s of [-1, 1]) { const b = g.createRadialGradient(s * 1.62, -.62, 0, s * 1.62, -.62, .5); b.addColorStop(0, 'rgba(255,110,130,.62)'); b.addColorStop(.6, 'rgba(255,120,140,.36)'); b.addColorStop(1, 'rgba(255,120,140,0)'); g.fillStyle = b; g.fillRect(s * 1.62 - .6, -1.2, 1.2, 1.2); }
    const [ex, ey, rx, ry] = EYE[id] || [.98, .22, .47, .60];
    const shut = id === 'bull' ? '#FFE3BD' : INK;
    for (const s of [-1, 1]) {
      const x = s * ex;
      if (mood === 'happy') S(`M${x - .44} ${ey - .12}Q${x} ${ey + .62} ${x + .44} ${ey - .12}`, shut, .17);
      else if (mood === 'sleep') { S(`M${x - .44} ${ey + .12}Q${x} ${ey - .42} ${x + .44} ${ey + .12}`, shut, .16); }
      else {
        if (id === 'bull') {   // 琥珀色的眼睛，眉毛往中間壓下來
          E(x, ey, rx + .09, ry + .09, '#150D0C'); E(x, ey, rx, ry, '#FFB52E'); E(x, ey - .12, rx * .8, ry * .7, '#FFD36B'); E(x - s * .04, ey, .25, .30, '#150D0C'); E(x + .10, ey + .16, .10, .11, '#FFFFFF');
          F(`M${x - s * .72} ${ey + .10}L${x + s * .72} ${ey + .54}L${x + s * .6} ${ey + .95}L${x - s * .8} ${ey + .8}Z`, p.fur); S(`M${x - s * .64} ${ey + .08}L${x + s * .64} ${ey + .50}`, '#150D0C', .15); continue;
        }
        if (id === 'chihuahua') {   // 又大又凸的眼睛，上眼皮半瞇、眼尾往下垂
          g.save(); g.translate(x, ey); g.scale(s, 1); const eye = 'M-.74 .14Q-.08 .50 .80 .17Q.90 -.32 .60 -.66Q.32 -.90 .03 -.90Q-.34 -.90 -.60 -.64Q-.84 -.32 -.74 .14Z';
          S('M-.72 -.62Q-.40 -1.02 .03 -1.02Q.42 -1.02 .74 -.64', '#FBE3BE', .13); F(eye, INK); g.save(); g.clip(new Path2D(eye)); E(.03, -.20, .70, .63, '#5A3019'); fog(.03, -.50, .74, .46, 0, '214,132,76', 1); E(.03, -.10, .36, .37, '#0B0605'); E(.03 + s * .20, .07, .205, .205, '#FFFFFF'); E(.03 - s * .27, -.46, .10, .09, '#FFFFFF'); g.restore();
          S('M-.82 .10Q-.08 .52 .88 .13', INK, .13); S('M-.44 -1.14Q.06 -1.26 .60 -1.04', '#7A3E24', .06); g.restore(); continue;
        }
        E(x, ey, rx + .07, ry + .06, INK);
        const q = g.createLinearGradient(0, ey + ry, 0, ey - ry); q.addColorStop(0, p.eye[0]); q.addColorStop(.45, p.eye[0]); q.addColorStop(1, p.eye[1]); g.fillStyle = q; g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, 7); g.fill();
        E(x, ey - .30, .27, .16, 'rgba(255,255,255,.22)'); E(x + .15, ey + .24, .185, .215, '#FFFFFF'); E(x - .19, ey - .28, .09, .10, '#FFFFFF');
        S(`M${x - .40} ${ey + .38}Q${x} ${ey + .80} ${x + .40} ${ey + .38}`, INK, .12); if (id === 'rabbit' || id === 'horse') S(`M${x + s * .46} ${ey + .30}L${x + s * .68} ${ey + .44}M${x + s * .52} ${ey + .12}L${x + s * .72} ${ey + .18}`, INK, .09);
      }
    }
    const my = SMILE[id] ?? -.80, wide = id === 'bull' || id === 'horse' || id === 'monkey';
    if (mood === 'happy') { F(`M-.46 ${my - .14}Q0 ${my - .05} .46 ${my - .14}Q.42 ${my - .86} 0 ${my - .88}Q-.42 ${my - .86} -.46 ${my - .14}Z`, '#8E2B33'); g.save(); g.clip(new Path2D(`M-.46 ${my - .14}Q0 ${my - .05} .46 ${my - .14}Q.42 ${my - .86} 0 ${my - .88}Q-.42 ${my - .86} -.46 ${my - .14}Z`)); E(0, my - .78, .34, .30, '#FF7F8E'); g.restore(); S(`M-.46 ${my - .14}Q-.42 ${my - .86} 0 ${my - .88}Q.42 ${my - .86} .46 ${my - .14}`, INK, .09); }
    if (wide) S(`M-.80 ${my + .10}Q-.72 ${my} -.6 ${my - .06}Q0 ${my - (mood === 'happy' ? .12 : .34)} .6 ${my - .06}Q.72 ${my} .80 ${my + .10}`, INK, .10); else if (id === 'chihuahua') {   // 又壞又有禮貌的笑：嘴角往兩邊拉高，一邊高一點，臉頰擠出一道紋
      S(`M0 ${my + .34}L0 ${my + .04}`, INK, .085); if (mood !== 'happy') S(`M-.60 ${my - .02}Q-.30 ${my - .20} 0 ${my + .04}Q.30 ${my - .20} .60 ${my - .02}`, INK, .085);
      for (const s of [-1, 1]) { const u = s > 0 ? .40 : .30; S(`M${s * .46} ${my - .09}Q${s * 1.02} ${my - .06} ${s * 1.44} ${my + u}`, INK, .10); S(`M${s * 1.32} ${my + u + .09}Q${s * 1.50} ${my + u + .05} ${s * 1.58} ${my + u - .12}`, INK, .07); }
    } else S(`M0 ${my + .2}L0 ${my}M-.62 ${my + .02}Q-.30 ${my - .30} 0 ${my}Q.30 ${my - .30} .62 ${my + .02}`, INK, .10);
    if (id === 'rabbit' && mood !== 'happy') { F(`M-.19 ${my - .1}L.19 ${my - .1}L.17 ${my - .46}L-.17 ${my - .46}Z`, '#FFFFFF'); S(`M-.19 ${my - .1}L-.17 ${my - .46}L.17 ${my - .46}L.19 ${my - .1}M0 ${my - .1}L0 ${my - .44}`, INK, .06); }
    if (id === 'cat') for (const s of [-1, 1]) for (const [y, d] of [[-.62, .08], [-.92, -.1]]) S(`M${s * .95} ${y}L${s * 1.95} ${y + d}`, '#4C5B6D', .055);
  });
}
/* ---------- 頭和安全帽 ---------- */
const HEAD = {};
function skull(id) {
  return HEAD[id] ||= field(p => {
    if (id === 'chihuahua') {   // 蘋果頭：額頭圓又往前凸，臉頰瘦，嘴巴短短尖尖的凸出來
      let d = smin(sd.ell(p, [-.10, .24, 0], [2.10, 1.90, 2.24]), sd.ell(p, [.72, .52, 0], [1.60, 1.34, 1.90]), .5);
      for (const s of [-1, 1]) d = smin(d, sd.ell(p, [.74, -.66, s * .92], [1.26, .98, 1.02]), .5);
      for (const s of [-1, 1]) d = smin(d, sd.ell(p, [1.60, .02, s * 1.08], [.84, .84, .84]), .10);   // 凸眼
      return smin(d, sd.ell(p, [2.02, -.94, 0], [1.08, .60, .80]), .26);
    }
    let d = sd.ell(p, [0, 0, 0], [2.2, 2.08, 2.3]); for (const s of [-1, 1]) d = smin(d, sd.ell(p, [.62, -.72, s * (id === 'cat' ? 1.28 : 1.18)], [1.42, 1.18, id === 'cat' ? 1.18 : 1.2]), .6);
    if (id === 'dog') d = smin(d, sd.ell(p, [2.0, -.72, 0], [1.02, .66, .92]), .42);
    else if (id === 'bull') d = smin(d, sd.ell(p, [1.98, -1.04, 0], [1.30, .94, 1.46]), .30);
    else if (id === 'horse') d = smin(d, sd.cap(p, [1.2, -.5, 0], [2.6, -1.36, 0], 1.12, 1.06), .40); else if (id === 'monkey') d = smin(d, sd.ell(p, [1.75, -.98, 0], [.98, .84, 1.26]), .30); else { for (const s of [-1, 1]) d = smin(d, sd.ell(p, [1.98, -.74, s * .30], [.52, .40, .46]), .25); }
    return smin(d, sd.ell(p, [1.35, -1.35, 0], [.8, .5, .8]), .4);
  }, [-2.5, id === 'horse' || id === 'chihuahua' ? -2.8 : -2.4, -2.7], [id === 'horse' ? 4 : 3.6, 2.4, 2.7], .13);
}
const horn = (c, t) => { const u = t * (c.length - 1), i = Math.min(c.length - 2, u | 0), f = u - i, P = k => c[max(0, Math.min(c.length - 1, k))]; return [0, 1, 2].map(a => { const [p, q, r, w] = [P(i - 1)[a], P(i)[a], P(i + 1)[a], P(i + 2)[a]]; return .5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - w) * f * f + (3 * q - p - 3 * r + w) * f * f * f); }); };   // 牛角曲線上的點
const LIDS = {};
// 安全帽：外殼、內襯、開口膠條、中間飾條
function lid(kind) {
  if (LIDS[kind]) return LIDS[kind];
  const c = [-.16, .30, 0], race = kind === 'race', half = kind === 'half', R = race ? [2.86, 2.60, 2.70] : [2.70, 2.60, 2.74], top = half ? .72 : .98, bot = half ? -.55 : -1.55;
  const out = p => { let d = sd.ell(p, c, R); if (race) d = smin(d, sd.ell(p, [-2.0, .95, 0], [1.35, .8, 1.35]), .7); return d; }, inn = p => sd.ell(p, c, R.map(r => r - .30));
  const open = p => half ? sd.box(p, [2.6, -1.35, 0], [2.9, 2.36, 3.2], .5) : sd.box(p, [2.5, -1.62, 0], [2.42 - .18 * smooth(-1.5, .8, p[1]), 2.76, 2.05], 1.15);
  const low = p => bot - p[1] - .12 * (p[0] + .2) - (half ? -.0 : .55 * smooth(.4, -2.4, p[0])) * -1;
  const lo = [-3.9, -2.4, -3.0], hi = [3.0, 3.2, 3.0];
  const shell = field(p => smax(smax(max(out(p), -inn(p)), -open(p), .12), low(p), .12), lo, hi, .095);
  const edge = field(p => { const e = hypot(out(p) + .10, smax(-open(p), low(p), .05)); return e - .13; }, lo, hi, .085);
  const band = field(p => smax(max(out(p) - .035, -inn(p)), max(abs(p[2]) - .42 + .06 * p[0], -open(p) + .05, low(p) + .05), .06), [-3.2, -1.6, -.9], [3.0, 3.2, .9], .06);
  return LIDS[kind] = { shell, edge, band, out, c, R };
}
let lidArt = {};
const numArt = (col, ink) => lidArt[col + ink] ||= paint(512, 512, g => { g.clearRect(0, 0, 512, 512); g.fillStyle = col; g.beginPath(); g.arc(256, 256, 150, 0, 7); g.fill(); g.fillStyle = ink; g.beginPath(); const P = (x, y, a, b, r) => { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, 7); g.fill(); g.restore(); }; P(256, 300, 66, 52, 0); P(176, 232, 25, 34, -.4); P(228, 188, 26, 36, -.1); P(286, 188, 26, 36, .1); P(338, 232, 25, 34, .4); });
const leaf = (d, e, w = .40, k = .8) => [puff(path(d), w, .7, { h: .1 }), puff(path(e), w * .5, .4, { h: .08 })];
function ear(id) {
  if (id === 'dog') return [puff(path('M-1.0 -.3Q-.95 1.0 -.28 1.72Q0 2.0 .28 1.72Q.95 1.0 1.05 -.3Z'), .42, .7, { h: .1 }), puff(path('M-.62 -.1Q-.55 .85 -.12 1.35Q0 1.45 .12 1.35Q.6 .85 .66 -.1Z'), .2, .4, { h: .08 })];
  if (id === 'cat') return [puff(path('M-1.12 -.3Q-1.0 1.0 -.16 2.12Q0 2.3 .16 2.12Q.98 1.1 1.15 -.3Z'), .36, .7, { h: .1 }), puff(path('M-.72 -.1Q-.6 .9 -.05 1.66Q.05 1.7 .1 1.6Q.66 .8 .74 -.1Z'), .2, .4, { h: .08 })];
  if (id === 'chihuahua') return leaf('M-1.06 -.5Q-1.46 .9 -.70 2.35Q-.26 3.12 .08 3.06Q.42 2.98 .78 2.2Q1.48 .8 1.12 -.5Z', 'M-.80 -.3Q-1.12 .95 -.52 2.08Q-.17 2.68 .06 2.62Q.32 2.54 .60 1.96Q1.12 .8 .84 -.3Z', .30);
  if (id === 'bull') return leaf('M-.42 -.3Q-1.02 .7 -.52 1.7Q-.12 2.3 .3 1.8Q.98 .8 .46 -.3Z', 'M-.2 0Q-.62 .8 -.28 1.5Q-.06 1.8 .16 1.5Q.6 .8 .24 0Z', .30);
  if (id === 'horse') return leaf('M-.62 -.3Q-.92 .8 -.32 1.9Q-.02 2.36 .24 1.9Q.86 .8 .62 -.3Z', 'M-.34 0Q-.54 .8 -.16 1.45Q.0 1.7 .12 1.45Q.5 .8 .34 0Z', .34);
  return [puff(path('M-.55 -.3Q-1.0 1.6 -.62 3.0Q-.3 3.75 .05 3.72Q.5 3.6 .68 2.9Q.95 1.5 .55 -.3Z'), .40, .6, { h: .11 }), puff(path('M-.26 0Q-.6 1.6 -.34 2.7Q-.15 3.2 .04 3.18Q.28 3.1 .38 2.6Q.58 1.4 .28 0Z'), .2, .36, { h: .08 })];
}
export function head(g, id, mood, kind, at) {
  const p = LOOK[id], bare = id === 'chihuahua' && kind !== 'sport', L = lid(bare ? 'half' : { naked: 'street', adv: 'street', sport: 'race', cruiser: 'half', scooter: 'street', vespa: 'street', cb300r: 'street', cb350: 'half', nt1100: 'street' }[kind]), put = (m, mat, o = {}) => g.put(m, mat, { ...o, at: o.at ? mm(at, o.at) : at }), hat = BACK[id] ? mm(at, BACK[id]) : at, on = (m, mat, o = {}) => g.put(m, mat, { ...o, at: o.at ? mm(hat, o.at) : hat });
  const sk = skull(id), uv = []; for (let i = 0; i < sk.p.length; i += 3) { const x = sk.p[i]; uv.push(x > -.2 ? sk.p[i + 2] / 5.2 + .5 : -9, x > -.2 ? sk.p[i + 1] / 4.8 + .5 : -9); } put({ ...sk, uv }, { ...furM(p.fur), tex: faceTex(id, mood) });
  const small = id === 'chihuahua', hound = id === 'dog' || small, plain = hound || id === 'cat' || id === 'rabbit'; if (plain) put(small ? ell(.27, .27, .42) : ell(.24, .25, id === 'dog' ? .38 : .27), { c: hound ? '#1D1514' : '#FF8FA3', gloss: .9 }, { at: T(id === 'dog' ? 2.92 : small ? 2.98 : 2.46, id === 'dog' ? -.36 : small ? -.66 : -.50, 0) });
  if (small && mood === 'open') for (const s of [-1, 1]) put(field(q => smax(smax(sd.ell(q, [1.60, .02, s * 1.08], [.93, .93, .93]), -(sd.ell(q, [1.60, .02, s * 1.08], [.80, .80, .80])), .04), .27 + .16 * (1 - ((q[2] * s - 1.10) / .8) ** 2) - q[1], .05), [1.1, .0, s * 1.08 - 1.05], [2.8, 1.2, s * 1.08 + 1.05], .055), furM('#D8AC74'));
  if (small) for (const s of [-1, 1]) put(ell(.05, .07, .09), { c: '#000000', gloss: .2, line: .01 }, { at: mm(T(3.20, -.71, s * .20), RX(s * 20)) });   // 鼻孔
  // 耳朵：從帽子上面伸出來
  if (id === 'monkey') for (const s of [-1, 1]) { const b = mm(T(-.1, .34, s * 3.0), RY(s * 56)); put(ell(.92, 1.0, .34), furM(p.fur), { at: b }); put(ell(.60, .68, .16), furM(p.cream), { at: mm(b, T(s * -.04, 0, s * .27)) }); }
  else { const [e1, e2] = ear(id); for (const s of [-1, 1]) {
    const b = id === 'dog' ? mm(T(-.25, 2.35, s * 1.45), RX(s * 26), RZ(10), RY(90 - s * 12), SC(.84, .80, 1)) : id === 'cat' ? mm(T(-.25, 2.3, s * 1.55), RX(s * 28), RZ(8), RY(90 - s * 10), SC(.9, .84, 1)) : id === 'chihuahua' ? mm(T(-.30, 1.62, s * 1.62), RX(s * 40), RZ(4), RY(90 - s * 16), SC(.80, .80, 1)) : id === 'bull' ? mm(T(-.45, .82, s * 2.45), RX(s * 101), RZ(8), RY(90 - s * 6), SC(.92, .92, 1)) : id === 'horse' ? mm(T(-.1, 2.5, s * 1.12), RX(s * 15), RZ(4), RY(90 - s * 14), SC(.94, .98, 1)) : mm(T(-.4, 2.55, s * .85), RX(s * 16), RZ(s > 0 ? 40 : 26), RY(90));
    put(e1, furM(p.ear || p.fur), { at: b }); put(e2, furM(p.pink || '#FFA9B8'), { at: mm(b, T(0, 0, id === 'chihuahua' ? .20 : .27)) });
  } }
  if (id === 'bull') {   // 往外、往前彎的大角，尖端是黑的；捲捲的瀏海、壓低的眉毛、金鼻環、厚脖子
    for (const s of [-1, 1]) { const c = [[-.35, 1.55, 1.7], [-.30, 1.98, 2.75], [.05, 2.55, 3.55], [.75, 3.35, 3.85], [1.45, 4.25, 3.45]].map(([x, y, z]) => [x, y, s * z]); put(tube(c, [.66, .60, .50, .35, .13], { seg: 24 }), { c: '#F3E6C6', gloss: .55, soft: .2 }); put(tube([.62, .74, .86, 1].map(t => horn(c, t)), [.43, .36, .27, .14], { seg: 22 }), { c: '#3B2C28', gloss: .6 }); put(xf(torus(.60, .10, 28, 10), along(mix(c[0], c[1], .86), norm(sub(c[1], c[0])))), { c: '#D9C39A', gloss: .3, line: .6 }); put(tube([[2.16, .62, s * .34], [2.02, .98, s * 1.02], [1.55, 1.16, s * 1.62]], [.15, .20, .10], { seg: 16 }), furM(p.dark)); }
    const k = ++g.id; for (const [y, z, q] of [[1.12, -.62, .25], [1.0, -.26, .28], [1.06, .12, .29], [1.02, .48, .26], [1.3, -.1, .3], [1.32, .35, .27]]) put(ell(q, q * .92, q), furM(p.dark), { id: k, at: T(2.06, y, z) }); g.id = k; put(torus(.42, .095, 36, 12), M.gold, { at: mm(T(3.16, -1.36, 0), RZ(84)) }); put(ell(1.55, 1.35, 1.62), furM(p.fur), { at: T(-1.05, -1.35, 0) });
  }
  if (id === 'horse') { const hair = furM(p.dark), k = ++g.id; for (let i = 0; i < 7; i++) { const a = rad(74 + i * 19), n = [cos(a), sin(a), 0], q = [L.c[0] + (L.R[0] - .1) * n[0], L.c[1] + (L.R[1] - .1) * n[1], 0], l = 1.0 + .25 * sin(i / 6 * PI); put(tube([q, add(q, add(mul(n, .5 * l), [-.18, .05, 0])), add(q, add(mul(n, .78 * l), [-.72, -.10, 0]))], [.40, .36, .10], { seg: 16 }), hair, { id: k }); } g.id = k; for (const [z, y, w] of [[-.42, .74, .22], [.02, .50, .27], [.44, .80, .22]]) put(tube([[1.95, 1.55, z * .55], [2.42, 1.22, z * .8], [2.36, y, z]], [w, w * 1.05, .06], { seg: 14 }), hair); put(tube([[-2.2, .1, 0], [-2.75, -1.0, 0], [-2.7, -2.1, 0], [-3.0, -2.9, 0]], [.55, .62, .48, .10], { seg: 18 }), hair); }
  on(L.shell, { c: p.lid, gloss: 1 }); on(L.edge, { c: '#2B333D', gloss: .35 }); on(L.band, { c: p.lid2, gloss: 1, line: .5 });
  for (const s of [-1, 1]) { on(xf(cyl(.36, .16, .05), mm(T(.15, .35, s * (L.R[2] - .02)), RX(90))), M.steel); }
  if (0) { const q = field(q => max(L.out(q) - .03, -(L.out(q) + .1), hypot(q[0] + 1.35, q[1] - .55) - .95), [-2.6, -.6, 1.2], [0, 1.8, 3.2], .09); for (const s of [1, -1]) { const m = s > 0 ? q : xf(q, SC(1, 1, -1)); const u = []; for (let i = 0; i < m.p.length; i += 3) u.push((m.p[i] + 1.35) / 3.2 + .5, (m.p[i + 1] - .55) / 3.2 + .5); on({ ...m, uv: u }, { c: p.lid, gloss: 1, tex: numArt('#FFFFFF', p.lid === '#FFC02E' ? '#F0473A' : p.lid), line: .01 }); } }
  // 各車型的配件
  if (kind === 'adv') { const R = []; for (let i = 0; i <= 32; i++) { const u = i / 16 - 1, B = onEll(L, rad(u * 68), 2.30 - .30 * u * u, -.06), l = 1.85 * (1 - .60 * u * u), o = [], up = []; for (let j = 0; j <= 6; j++) { const t = j / 6; up.push([B[0] + l * t, B[1] + .52 * t * (1 - .5 * u * u) - .16 * t * t + .10 * sin(t * PI), B[2] * (1 - .06 * t)]); } for (const q of up) o.push(q); for (const q of up.slice().reverse()) o.push([q[0], q[1] - .15, q[2]]); R.push(o); } on(outward(skin(R)), { c: p.lid2 === '#FFFFFF' ? '#F4F7FA' : p.lid2, gloss: .5 }); }
  if (!VISOR[kind]) goggles(on, L, kind === 'cruiser' || kind === 'vespa' || kind === 'cb350' ? { c: '#8A5633', gloss: .35 } : { c: '#2B333D', gloss: .5 }, kind === 'cruiser' || kind === 'cb350' ? 1.66 : 1.70);
  if (VISOR[kind]) { const v = plate(L, { a0: -100, a1: 100, lo: a => lerp(1.14, .18, smooth(rad(48), rad(100), a)), hi: a => lerp(2.14, .62, smooth(rad(38), rad(100), a)), d: .08, th: .15, n: 64, m: 10 }); on(nose(v, -3.4, .4, 3.4, 2.6), { c: kind === 'sport' ? '#4FC0F0' : '#46535F', gloss: .06, metal: .10, tex: shine() }); }
  if (kind === 'sport') on(puff(path('M-3.2 1.0L-1.6 2.6L-1.4 2.9L-3.5 2.55L-4.2 2.0Z'), .55, .3, { h: .08 }), { c: p.lid2, gloss: 1 });
}
let glint; const shine = () => glint ||= paint(1024, 320, (g, W, H) => { const q = (x, w, o) => { g.fillStyle = `rgba(255,255,255,${o})`; g.beginPath(); g.moveTo(x + 70, 0); g.lineTo(x + 70 + w, 0); g.lineTo(x + w - 70, H); g.lineTo(x - 70, H); g.fill(); }; for (const x of [150, 620]) { q(x, 90, .62); q(x + 130, 34, .5); } const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, 'rgba(255,255,255,.35)'); b.addColorStop(.4, 'rgba(255,255,255,0)'); b.addColorStop(1, 'rgba(10,30,60,.28)'); g.fillStyle = b; g.fillRect(0, 0, W, H); });
const lens = {}; const lensTex = c => lens[c] ||= paint(1536, 512, (g, W, H) => { g.setTransform(W / 4.8, 0, 0, -H / 1.6, W / 2, H / 2); const R = (x, a, b, r) => { g.beginPath(); g.roundRect(x - a, -b, 2 * a, 2 * b, r); }; for (const x of [-1, 1]) { g.fillStyle = 'rgba(255,255,255,.16)'; R(x, .92, .485, .40); g.fill(); g.fillStyle = '#171D27'; R(x, .84, .41, .35); g.fill(); const q = g.createLinearGradient(0, .36, 0, -.36); q.addColorStop(0, '#A6E6FB'); q.addColorStop(.55, '#4FC0F0'); q.addColorStop(1, '#2A93CF'); g.fillStyle = q; R(x, .79, .36, .31); g.fill(); g.save(); g.clip(); for (const [d, w, o] of [[-.30, .26, .75], [.06, .09, .6]]) { g.fillStyle = `rgba(255,255,255,${o})`; g.beginPath(); g.moveTo(x + d + .2, .5); g.lineTo(x + d + .2 + w, .5); g.lineTo(x + d - .2 + w, -.5); g.lineTo(x + d - .2, -.5); g.fill(); } g.restore(); } });
function goggles(put, L, frame, y) {   // 掛在額頭上的風鏡
  const m = field(q => { const o = L.out(q); return smax(max(o - .40, -(o - .02)), max(smin(sd.box([0, q[1], q[2]], [0, y, 1.0], [1, .56, 1.0], .46), sd.box([0, q[1], q[2]], [0, y, -1.0], [1, .56, 1.0], .46), .3), .3 - q[0]), .16); }, [.2, y - .9, -2.4], [3.6, y + .9, 2.4], .07);
  put(nose(m, -2.4, y - .8, 2.4, y + .8), { ...frame, tex: lensTex(frame.c) });
  put(plate(L, { a0: 58, a1: 302, lo: () => y - .21, hi: () => y + .21, d: .01, th: .11, n: 60 }), { c: '#39424D', gloss: .2 });
}

/* ---------- 身體 ---------- */
const GEAR = {
  naked: { top: '#3A4658', hem: '#2B3442', leg: '#4F82BC', boot: '#8A5633', hide: .22 }, adv: { top: '#EFE6D2', hem: '#B9AC90', leg: '#66757F', boot: '#3B4653', hide: .1 }, sport: { top: '#F6F8FB', hem: '#39434F', leg: '#414D5C', boot: '#F1F4F7', hide: .35 },
  cruiser: { top: '#7A4A2C', hem: '#5B351E', leg: '#456FA3', boot: '#5A3A26', hide: .24 }, scooter: { top: '#F5F7FA', hem: '#C9D3DE', leg: '#4A5A70', boot: '#F4F6F8', hide: .12 }, vespa: { top: '#4377B4', hem: '#33608F', leg: '#E8DCC0', boot: '#F4F6F8', hide: .12 },
  cb300r: { top: '#D9DEE4', hem: '#39434F', leg: '#39434F', boot: '#F1F4F7', hide: .22 }, cb350: { top: '#6F7F50', hem: '#4E5B37', leg: '#4F82BC', boot: '#7A4A2C', hide: .18 }, nt1100: { top: '#37424F', hem: '#28313B', leg: '#5C6874', boot: '#2B323C', hide: .1 },
};
const VISOR = { naked: 1, sport: 1, cb300r: 1, nt1100: 1 };   // 戴鏡片的安全帽，其他戴風鏡
const CUFF = { naked: '#7FA9D6', cruiser: '#7D9FC6', vespa: '#FFF6E2', cb350: '#7FA9D6' };   // 牛仔褲、卡其褲反折的褲腳；其他車型戴護膝
const light = (c, t) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(c.slice(i, i + 2), 16), 255, t)).toString(16).padStart(2, '0')).join('');
// 張開的手掌，掌心朝觀眾、大拇指靠頭那側
function openHand(g, H, d, mat, col, roll = 0) {
  const zc = norm([.54, .14, .83]), yc = norm(sub(d, mul(zc, dot(d, zc)))), xc = cross(yc, zc), at = mm([...xc, ...yc, ...zc, ...add(H, mul(d, .50))], RZ(5 + roll), SC(1.18));
  g.put(field(q => smin(sd.box(q, [0, -.02, 0], [.50, .46, .23], .21), sd.cap(q, [.26, -.22, .06], [.84, .20, .10], .21, .165), .16), [-.8, -.8, -.5], [1.3, .8, .6], .055), mat, { at });
  const id = g.id; [[-.37, .60, -17, .145], [-.125, .78, -6, .155], [.13, .82, 4, .16], [.375, .70, 14, .155]].forEach(([x, l, a, r], i) => { const f = t => [x + sin(rad(a)) * l * t, .30 + cos(rad(a)) * l * t, .02 + .05 * t]; g.put(tube([f(0), f(.5), f(1)], [r * .98, r, r * .95], { seg: 16 }), mat, { id: id + 1 + i, at }); }); g.id = id + 5;
  g.put(ell(.34, .27, .07), { c: light(col, .42), gloss: .15, line: .5 }, { at: mm(at, T(-.05, -.10, .20)) });
}
export function pet(g, id, kind, o, { mood = 'open', wave = false } = {}) {
  const p = LOOK[id], w = GEAR[kind], [hx, hy] = o.hip, [nx, ny] = o.neck, topM = { c: w.top, gloss: w.hide, soft: .45 }, legM = { c: w.leg, gloss: w.hide * .6, soft: .5 }, bootM = { c: w.boot, gloss: .5, soft: .1 }, glove = { c: p.gear, gloss: .3, soft: .3 };
  const dir = norm([nx - hx, ny - hy, 0]), M1 = mix([hx, hy, 0], [nx, ny, 0], .55);
  // 身體
  const torso = field(q => { let d = sd.ell(q, [hx + .05, hy + .35, 0], [1.22, 1.0, 1.28]); d = smin(d, sd.ell(q, [M1[0] - .05, M1[1], 0], [1.16, 1.15, 1.3]), .5); return smin(d, sd.ell(q, [nx - .12, ny - .55, 0], [.98, .78, 1.42]), .5); }, [hx - 1.6, hy - .9, -1.7], [max(hx, nx) + 1.6, ny + .5, 1.7], .13);
  g.put(torso, topM);
  { const at = along(mix([hx + .02, hy + .3, 0], [nx - .1, ny - .55, 0], .10), dir); g.put(xf(torus(1.12, .17, 48, 12, .20), SC(1.03, 1, 1.09)), { ...topM, c: w.hem }, { at }); }
  if (id === 'chihuahua') g.put(tube([[nx - .1, ny - .3, 0], [(nx + o.head[0]) / 2 - .15, (ny + o.head[1]) / 2 - .4, 0], [o.head[0] - .35, o.head[1] - .7, 0]], .92, { seg: 28 }), furM(p.fur));   // 細細的脖子
  // 尾巴
  const tb = [hx - 1.05, hy + .15, 0];
  if (id === 'dog') { const c = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = rad(-70 - t * 330), r = lerp(1.05, .42, t); c.push([tb[0] - .95 + r * -cos(a) * .9, tb[1] + 1.0 + r * sin(a), .15 + t * .35]); } g.put(tube(c, c.map((_, i) => lerp(.40, .30, i / 14) + .10 * sin(i / 14 * PI)), { sub: 4 }), furM(p.fur)); }
  if (id === 'cat') { const c = [[tb[0] + .4, tb[1], 0], [tb[0] - .7, tb[1] - .1, .15], [tb[0] - 1.65, tb[1] + .45, .3], [tb[0] - 2.0, tb[1] + 1.5, .4], [tb[0] - 1.75, tb[1] + 2.6, .45], [tb[0] - 2.05, tb[1] + 3.6, .5]]; g.put(tube(c, [.36, .37, .37, .36, .34, .28], { seg: 22 }), { ...furM(p.fur), tex: tailTex(p.dark) }); }
  const way = (l, r, o) => tube(l.map(([x, y, z]) => [tb[0] + x, tb[1] + y, z]), r, o);
  if (id === 'chihuahua') g.put(way([[.4, 0, 0], [-.55, .15, .08], [-1.25, .85, .16], [-1.45, 1.8, .24], [-1.0, 2.5, .3], [-.4, 2.55, .34]], [.30, .29, .27, .25, .22, .14], { seg: 20 }), furM(p.fur));
  if (id === 'bull') { g.put(way([[.4, 0, 0], [-.6, .1, .1], [-1.5, .7, .25], [-1.95, 1.7, .4], [-1.8, 2.6, .5]], .17, { seg: 14 }), furM(p.fur)); g.put(way([[-1.86, 2.4, .48], [-1.72, 2.95, .54], [-1.86, 3.5, .58], [-2.2, 3.95, .6]], [.18, .46, .42, .08], { seg: 18 }), furM(p.dark)); }
  if (id === 'horse') { const k = ++g.id; for (const [dy, dz, l] of [[0, .1, 1], [.34, .42, .84], [-.3, -.3, .88]]) g.put(way([[.5, .1, 0], [-.5, .5 + dy * .5, dz * .5], [-1.6 * l, .95 + dy, dz], [-2.8 * l, .72 + dy, dz * 1.3], [-3.9 * l, 1.15 + dy, dz * 1.5]], [.24, .42, .58, .46, .06], { seg: 18 }), furM(p.dark), { id: k }); g.id = k; }
  if (id === 'monkey') g.put(way([[.4, 0, 0], [-.6, 0, .1], [-1.55, .4, .2], [-2.05, 1.3, .3], [-1.75, 2.3, .36], [-1.75, 3.2, .4], [-2.4, 3.8, .44], [-3.1, 3.4, .46], [-2.95, 2.75, .48], [-2.45, 2.85, .5]], [.27, .27, .26, .25, .24, .23, .22, .21, .19, .15], { seg: 18, sub: 5 }), furM(p.fur));
  if (id === 'rabbit') g.put(field(q => sd.ball(q, [tb[0] - .35, tb[1] + .25, 0], .78) + .06 * sin(q[0] * 7) * sin(q[1] * 7) * sin(q[2] * 7), [tb[0] - 1.4, tb[1] - .8, -1.1], [tb[0] + .7, tb[1] + 1.3, 1.1], .09), furM(p.fur));
  // 腿、靴子
  for (const s of [-1, 1]) {
    const A = [hx + .35, hy + .05, s * .72], F = [o.foot[0], o.foot[1], s * o.foot[2]], K = o.knee ? [o.knee[0], o.knee[1], s * o.knee[2]] : add(mix(A, F, .45), [1.55, .75, s * .55]);
    g.put(tube([A, mix(A, K, .55), K, mix(K, F, .5), add(F, [-.12, .75, 0])], [.92, .86, .72, .60, .50], { seg: 24 }), legM);
    if (!CUFF[kind]) g.put(xf(ell(.34, .56, .5), along(add(K, [.42, .02, s * .1]), norm([.35, 1, 0]))), { c: kind === 'sport' ? p.gear : '#3B4653', gloss: .7 });
    else g.put(tube([add(F, [-.12, .98, 0]), add(F, [-.12, .72, 0])], .60, { cap: 'flat', seg: 24 }), { ...legM, c: CUFF[kind], line: .7 });
    const boot = field(q => { let d = sd.cap(q, add(F, [-.15, .72, 0]), add(F, [-.12, .05, 0]), .50, .50); d = smin(d, sd.cap(q, add(F, [-.2, .02, 0]), add(F, [.95, -.10, s * .06]), .48, .42), .3); return smax(d, F[1] - .42 - q[1], .12); }, add(F, [-1, -.8, -.9]), add(F, [1.8, 1.5, .9]), .10);
    g.put(boot, bootM); g.put(field(q => max(sd.cap([q[0], F[1], q[2]], [F[0] - .22, F[1], F[2]], [F[0] + .98, F[1], F[2] + s * .06], .54, .47), abs(q[1] - F[1] + .43) - .11), add(F, [-1, -.7, -.9]), add(F, [1.8, 0, .9]), .08), { c: kind === 'scooter' || kind === 'vespa' || kind === 'cb300r' ? '#E9EDF1' : '#20262E', gloss: .2 });
    g.put(tube([add(F, [.28, .34, -.42]), add(F, [.42, .42, 0]), add(F, [.28, .34, .42])], .075), { c: kind === 'naked' || kind === 'cruiser' || kind === 'cb350' ? '#F0C58E' : p.gear, gloss: .4, line: .5 });
  }
  // 手臂、手套
  for (const s of [-1, 1]) {
    const up = wave && s > 0, A = [nx - .15, ny - .72, s * 1.18], H = up ? add([nx - .15, ny - .72, s * 1.18], wave === 2 ? [-1.34, 1.50, 2.06] : [-1.02, 1.62, 1.62]) : [o.hand[0], o.hand[1], s * o.hand[2]], E = up ? add(A, [-.62, .02, 1.12]) : add(mix(A, H, .5), [-.35, o.elbow ?? -.72, s * .55]), d = norm(sub(H, E)), W = sub(H, mul(d, up ? .30 : .42));
    g.put(tube([A, mix(add(A, [0, .05, s * .12]), E, .5), E, mix(E, W, .55), W], up ? [.60, .57, .53, .46, .40] : [.68, .66, .60, .54, .47], { seg: 24 }), topM);
    if (!up) g.put(xf(ell(.52, .60, .5), along(add(A, [.02, .12, s * .28]), norm([.2, 1, s * -.5]))), { c: p.gear, gloss: .4, soft: .3 });
    g.put(tube(up ? [sub(H, mul(d, .52)), sub(H, mul(d, .02))] : [sub(H, mul(d, .72)), sub(H, mul(d, .30))], up ? [.52, .46] : [.56, .52], { cap: 'flat', seg: 24 }), { c: '#2B333D', gloss: .4 });
    if (up) { openHand(g, H, d, glove, p.gear, wave === 2 ? 12 : -4); continue; }
    g.put(field(q => smin(sd.ell(q, [H[0] - .12, H[1] + .06, H[2]], [.50, .44, .52]), sd.cap(q, add(H, [-.1, -.1, -s * .42]), add(H, [.28, -.34, -s * .5]), .19), .2), add(H, [-.9, -.9, -1.1]), add(H, [.9, .9, 1.1]), .08), glove);
    const f = ++g.id; for (let i = 0; i < 4; i++) { const z = H[2] + (i - 1.5) * .25, a = []; for (const an of [120, 70, 20, -30, -70]) a.push([H[0] + .12 + .36 * cos(rad(an)), H[1] - .06 + .40 * sin(rad(an)), z]); g.put(tube(a, .142, { sub: 4, seg: 12 }), glove, { id: f + i }); } g.id = f + 4;
  }
  // 圍巾
  const N = [nx + .05, ny + .05, 0], R1 = mm(T(...N), RZ(-8)); g.put(torus(1.02, .40, 48, 16, .36), cloth(p.wrap), { at: R1 }); g.put(torus(.90, .34, 48, 16, .30), cloth(p.wrap), { at: mm(R1, T(.02, .42, 0), RZ(-6)) });
  const fl = (y0, z0, ph, l, up, w1) => { const r = []; for (let i = 0; i <= 24; i++) { const t = i / 24, x = N[0] - .75 - t * l, y = N[1] + y0 + up * t + .30 * sin(t * 6.6 + ph) * (.25 + t), hw = lerp(.36, w1, smooth(0, .8, t)), a = .25 + .35 * cos(t * 6.6 + ph), q = []; for (const [u, v] of [[-1, .06], [-.5, .10], [0, .11], [.5, .10], [1, .06], [1, -.06], [.5, -.10], [0, -.11], [-.5, -.10], [-1, -.06]]) q.push([x, y + u * hw * cos(a) - v * sin(a), z0 + u * hw * sin(a) + v * cos(a)]); r.push(q); } const m = skin(r); return m; };
  if (!o.tuck) { const st = scarfTex(p.wrap); g.put(fl(.02, .75, .2, 3.3, .75, .62), { ...cloth(p.wrap), tex: st }); g.put(fl(-.25, .45, 1.9, 2.5, .1, .55), { ...cloth(p.wrap), tex: st }); }
  else g.put(puff(path('M-1.6 -.75Q-1.3 .55 .1 .62Q.9 .5 1.15 -.1L.9 -.8Z'), .78, .6, { h: .1 }), { c: p.gear, gloss: .5 }, { at: mm(T(nx - 1.05, ny - .12, 0), RZ(32)) });
  g.ghost = true; g.turn = 1; head(g, id, mood, kind, mm(T(o.head[0], o.head[1], 0), SC(o.hs ?? .94), RY(-(o.yaw ?? 32) - (up2(wave) ? 8 : 0)), RZ((o.nod ?? 0) + (mood === 'sleep' ? -9 : 0)), RX(mood === 'sleep' ? 6 : 0))); g.ghost = false; g.turn = 0;
}
let tailT; const tailTex = c => tailT ||= paint(32, 512, g => { g.fillStyle = c; for (const [a, b] of [[0, 78], [128, 172], [222, 262], [312, 350]]) g.fillRect(0, a, 32, b - a); });
const up2 = v => !!v, scarves = {};
const scarfTex = c => scarves[c] ||= paint(64, 256, g => { g.fillStyle = '#fff'; g.fillRect(0, 22, 64, 14); g.fillRect(0, 46, 64, 7); });
