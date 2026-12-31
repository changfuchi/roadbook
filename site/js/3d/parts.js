// 共用零件：輪胎、輪框、碟盤、卡鉗、前叉、引擎、燈、後照鏡。單位約 10 公分，x 往前、y 往上、z 往騎士右邊
import { sin, cos, PI, abs, max, min, sqrt, hypot, sign, rad, lerp, mix, clamp, smooth, add, sub, mul, norm, cross, len, I, T, SC, RX, RY, RZ, mm, pt, along, xf, join, skin, curve, se, tube, lathe, cyl, torus, box, ell, path, extrude, field, puff, flat, paint, sd, smin, smax } from './lib.js';

export const M = {
  black: { c: '#262C35', gloss: .8 }, dark: { c: '#343D48', gloss: .5 }, matte: { c: '#3A434E', gloss: .12 }, grey: { c: '#66727E', gloss: .45, metal: .15 },
  alu: { c: '#AEB9C3', gloss: .6, metal: .45 }, steel: { c: '#DCE3E9', gloss: .85, metal: .75 }, chrome: { c: '#F6FAFD', gloss: 1, metal: 1 }, gold: { c: '#FFC43D', gloss: .95, metal: .6 }, bronze: { c: '#D9A06C', gloss: .7, metal: .1 },
  rim: { c: '#434E5B', gloss: .8, metal: .15 }, rubber: { c: '#2C323B', gloss: .1 }, grip: { c: '#2A3038', gloss: .15 }, red: { c: '#FF4438', gloss: .9, emis: .45 }, amber: { c: '#FFAE22', gloss: .9, emis: .4 }, seat: { c: '#30363F', gloss: .28 },
  bolt: { c: '#C9D2DA', gloss: .8, metal: .6, line: .45 }, hole: { c: '#171C23', gloss: 0, line: .3 },
};
export const paintMat = p => ({ c: p[0], gloss: 1 }), dkMat = p => ({ c: p[1], gloss: .9 });
export const Z = RX(90);   // 把沿 Y 的零件轉成沿 Z
export const cz = (x, y, z, r, h, b) => xf(cyl(r, h, b), mm(T(x, y, z), Z));

/* ---------- 車身蒙皮 ---------- */
// 截面：x、最寬處高度、半寬、往上、往下、上下方圓度、前傾量
export const sec = (x, cy, w, up, dn, eu = 2.3, ed = 2.3, sl = 0, n = 44) => { const o = []; for (let j = 0; j < n; j++) { const a = j / n * 2 * PI, s = sin(a), q = se(a, s >= 0 ? eu : ed), y = q[1] * (s >= 0 ? up : dn); o.push([x + sl * y, cy + y, q[0] * w]); } return o; };
export function loft(rings, sub = 7, o = {}) { const k = curve(rings.map(r => r.flat()), sub).map(v => { const r = []; for (let i = 0; i < v.length; i += 3) r.push([v[i], v[i + 1], v[i + 2]]); return r; }); return skin(k, o); }

/* ---------- 輪子 ---------- */
let tread = {};
function treadTex(kind) {
  if (tread[kind]) return tread[kind];
  const c = paint(4096, 512, (g, W, H) => {
    const n = kind === 'cruiser' ? 26 : 22, s = W / n; g.lineCap = 'round';
    const groove = (pts, w) => { for (const [col, lw, dx] of [['#59636F', w + 7, 5], ['#0F1318', w, 0]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y)); g.stroke(); } };
    for (let i = 0; i <= n; i++) { const x = i * s; for (const f of [-1, 1]) {
      const Y = v => H / 2 + f * v * H;
      if (kind === 'cruiser') { groove([[x, Y(.05)], [x + s * .45, Y(.12)], [x + s * .5, Y(.25)]], 15); groove([[x + s * .6, Y(.13)], [x + s * .95, Y(.24)]], 12); }
      else if (kind === 'scoot') { groove([[x, Y(.03)], [x + s * .5, Y(.10)], [x + s * .75, Y(.23)]], 13); }
      else { groove([[x, Y(.04)], [x + s * .55, Y(.13)], [x + s * .85, Y(.26)]], 14); groove([[x + s * .75, Y(.05)], [x + s * 1.1, Y(.14)]], 11); groove([[x + s * .35, Y(.18)], [x + s * .6, Y(.27)]], 9); }
    } }
    if (kind === 'cruiser') for (const y of [.5]) { g.fillStyle = '#0F1318'; g.fillRect(0, H * y - 7, W, 14); }
    // 胎壁白字
    if (kind !== 'knob') { g.fillStyle = '#D9E1E8'; g.font = '900 56px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 2; i++) for (const y of [.845, .155]) { g.save(); g.translate(W * (i + .5) / 2, H * (1 - y)); g.scale(y > .5 ? 1.6 : -1.6, y > .5 ? -1 : 1); g.fillText('3 2 7 5', 0, 0); g.restore(); } }
  });
  c.repeat = true; return tread[kind] = c;
}
let discs;
const discTex = () => discs ||= paint(1024, 1024, (g, W) => {
  g.translate(W / 2, W / 2); const k = W / 2; g.fillStyle = '#C9D2DA'; g.fillRect(-k, -k, W, W); g.strokeStyle = '#AEB9C4'; g.lineWidth = 3; for (let r = .55; r < 1; r += .022) { g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.stroke(); }
  for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) { const a = (i + j * .33) / 24 * 2 * PI, r = (.69 + j * .1) * k; g.fillStyle = '#F1F5F8'; g.beginPath(); g.arc(cos(a) * r + 3, sin(a) * r + 3, .029 * k, 0, 7); g.fill(); g.fillStyle = '#2B333D'; g.beginPath(); g.arc(cos(a) * r, sin(a) * r, .027 * k, 0, 7); g.fill(); }
});
export const discMesh = (r0, r1, t = .05, wave = 0) => { const n = 96, ring = (r, z, w) => Array.from({ length: n }, (_, j) => { const a = j / n * 2 * PI, k = r + (w ? wave * cos(a * 12) : 0); return [k * cos(a), k * sin(a), z]; }); return flat(skin([ring(r0, -t), ring(r1, -t, 1), ring(r1, t, 1), ring(r0, t)], { loop: true }), -r1, -r1, r1, r1); };

export function wheel(g, { x, y, R = 3, w = 1.5, rr = R * .665, kind = 'cast', rim = M.rim, tape, disc = 1.35, dz = [], n = 5, rot = 0, tyre = 'road', white, hub = .46, gear }) {
  g.spin = [x, y]; const at = mm(T(x, y, 0), RZ(rot)), rm = (R + rr) / 2, ra = (R - rr) / 2, prof = [], K = 30;
  for (let k = 0; k <= K; k++) { const [c, s] = se(lerp(-2.52, 2.52, k / K), 2.35); prof.push([rm + ra * c, w / 2 * s]); }
  const ty = xf(lathe(prof, { seg: 96, loop: true }), mm(at, Z)); g.put(ty, { ...M.rubber, tex: treadTex(tyre) }, { crease: 60 });
  if (tyre === 'knob') { const nb = 24, id = g.id + 1; for (let i = 0; i < nb; i++) for (const [zz, a, h, d, lean] of [[-.29, 0, .30, .46, 6], [.29, .5, .30, .46, -6], [-.62, .45, .30, .30, 34], [.62, .95, .30, .30, -34]]) g.put(box(.44, .24, d * w * .62, .05, 4), { ...M.rubber, c: '#343B45' }, { id, at: mm(at, RZ((i + a) / nb * 360), T(0, R - (abs(zz) > .5 ? .22 : .03), zz * w * .62), RX(lean)) }); g.id = id; }
  if (white) for (const s of [-1, 1]) g.put(xf(torus(rr + .34, .16, 80, 10, .07), mm(at, T(0, 0, s * w * .485), Z)), { c: '#F3F5F6', gloss: .3, line: .6 });
  // 輪框
  const hw = w * .40, lip = [[rr + .03, -hw], [rr + .03, -hw + .1], [rr - .10, -hw + .16], [rr - .2, -hw * .4], [rr - .2, hw * .4], [rr - .10, hw - .16], [rr + .03, hw - .1], [rr + .03, hw], [rr - .12, hw], [rr - .19, hw - .14], [rr - .32, hw * .35], [rr - .32, -hw * .35], [rr - .19, -hw + .14], [rr - .12, -hw]];
  g.put(xf(lathe(lip, { seg: 80, loop: true }), mm(at, Z)), rim);
  if (tape) for (const s of [-1, 1]) g.put(xf(torus(rr - .06, .075, 80, 8, .03), mm(at, T(0, 0, s * (hw + .01)), Z)), { ...tape, line: .35 });
  if (kind === 'wire') {
    const id = ++g.id; for (let i = 0; i < 28; i++) { const s = i % 2 ? 1 : -1, a = rad(i * 360 / 28), b = a + rad((i % 4 < 2 ? 1 : -1) * 31); g.put(tube([[hub * .8 * cos(b), hub * .8 * sin(b), s * w * .3], [(rr - .24) * cos(a), (rr - .24) * sin(a), s * w * .07]], .042, { seg: 6, cap: 'flat' }), { ...M.steel, c: '#EEF3F7', line: .7 }, { at, id }); g.put(cz(0, 0, 0, .075, .22, .02), M.gold, { id, at: mm(at, T((rr - .3) * cos(a), (rr - .3) * sin(a), s * w * .07), along([0, 0, 0], [cos(a), sin(a), 0]), RX(90)) }); } g.id = id;
  } else {
    const id = ++g.id; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = 90 + i * 360 / n, q = (r, d, z) => [r * cos(rad(a + s * d)), r * sin(rad(a + s * d)), z], sp = kind === 'mag' ? [q(.32, 16, 0), q(1.0, 7, .04), q(rr - .22, 5.5, .02)] : [q(.34, 24, 0), q(.95, 10, .05), q(rr - .2, 14.5, .02)]; g.put(tube(sp, [[.17, .30], [.115, .22], [.15, .26]], { seg: 14, e: 3.6, cap: 'flat' }), rim, { at, id }); } g.id = id;
  }
  g.put(xf(lathe([[0, -w * .36], [hub * .72, -w * .36], [hub, -w * .28], [hub * .82, -w * .1], [hub * .82, w * .1], [hub, w * .28], [hub * .72, w * .36], [0, w * .36]], { seg: 40 }), mm(at, Z)), kind === 'wire' ? M.alu : rim);
  for (const z of dz) {
    g.put(discMesh(disc * .62, disc, .045, .028), { ...M.steel, tex: discTex(), metal: .35, gloss: .7 }, { at: mm(at, T(0, 0, z)) });
    const star = []; for (let i = 0; i < 6; i++) { const a = i * 60; for (const [d, r] of [[-15, disc * .70], [15, disc * .70], [22, disc * .42], [38, disc * .42]]) star.push([r * cos(rad(a + d)), r * sin(rad(a + d))]); }
    g.put(extrude(star, -.05, .05, .02), { ...(gear || M.gold), line: .7 }, { at: mm(at, T(0, 0, z + sign(z) * .03)) });
    const id = ++g.id; for (let i = 0; i < 6; i++) g.put(cz(disc * .66 * cos(rad(i * 60)), disc * .66 * sin(rad(i * 60)), z + sign(z) * .08, .085, .1, .02), M.bolt, { at, id });
  }
  g.spin = null; g.put(cz(x, y, 0, .17, w * 1.36, .04), M.steel);
}
// 前土除、後土除：沿著輪胎的弧形薄殼
export const fenderEdge = ({ x, y, R, w, a0, a1, side = .3 }, s) => Array.from({ length: 15 }, (_, i) => { const a = rad(lerp(a0, a1, i / 14)), r = R - side + .02; return [x + r * cos(a), y + r * sin(a), s * w / 2 * .985]; });
export function fender({ x, y, R, w, a0, a1, th = .07, crown = .24, taper = [.55, .8], n = 26, side = .3 }) {
  const rings = []; for (let i = 0; i <= n; i++) {
    const t = i / n, a = rad(lerp(a0, a1, t)), k = min(1, lerp(taper[0], 1, smooth(0, .22, t))) * min(1, lerp(taper[1], 1, smooth(1, .78, t))), hw = w / 2 * k, out = [], N = 9;
    const p = (u, d) => { const z = u * hw, r = R + crown * (1 - u * u) - side * smooth(.7, 1, abs(u)) + d; return [x + r * cos(a), y + r * sin(a), z]; };
    for (let j = 0; j <= N; j++) out.push(p(j / N * 2 - 1, th)); for (let j = N; j >= 0; j--) out.push(p(j / N * 2 - 1, 0)); rings.push(out);
  } return skin(rings);
}
// 卡鉗：gx, gy 輪心，ang 位置角度
export function caliper(g, { x, y, r = 1.2, ang, z, mat, s = 1 }) {
  const at = mm(T(x, y, z), RZ(ang), T(r, 0, 0), SC(s)), o = sign(z);
  g.put(extrude(curve([[-.34, -.62], [.30, -.66], [.42, -.4], [.42, .4], [.30, .66], [-.34, .62], [-.42, .3], [-.42, -.3]], 5, true), -.30, .30, .09), mat, { at });
  const id = ++g.id; for (const yy of [-.31, .31]) { g.put(cz(0, yy, o * .3, .24, .12, .04), mat, { at, id }); g.put(cz(0, yy, o * .37, .12, .05, .02), M.bolt, { at, id: id + 1 }); } g.id = id + 1;
  g.put(box(.1, .5, .05, .02), { c: '#FFFFFF', gloss: .4, line: .3 }, { at: mm(at, T(.3, 0, o * .3)) });
}
// 前叉：usd 倒叉（上粗下細）或正叉
export function fork(g, { top, axle, z, usd = true, up = M.gold, low = M.steel, r = .3, cut = .46, boot }) {
  const A = [...axle, z], B = [...top, z], C = mix(A, B, cut), d = norm(sub(B, A));
  if (usd) {
    g.two(tube([A, mix(A, B, cut + .06)], r * .74, { cap: 'flat' }), low); g.two(tube([C, B], r, { cap: 'flat' }), up);
    g.two(xf(cyl(r * 1.22, .24, .05), along(C, d)), M.black); g.two(xf(cyl(r * 1.08, .16, .04), along(add(C, mul(d, .32)), d)), { ...up, line: .5 });
  } else {
    g.two(tube([C, B], r * .78, { cap: 'flat' }), M.chrome); g.two(tube([add(A, mul(d, -.1)), mix(A, B, cut)], [r * 1.18, r * 1.05], { cap: 'flat' }), low); g.two(xf(cyl(r * 1.2, .2, .05), along(C, d)), boot || M.black);
  }
  g.two(xf(box(.62, .82, .42, .15), along(add(A, mul(d, .12)), d)), usd ? M.dark : low); g.two(cz(A[0], A[1], z * 1.0 + sign(z) * .24, .2, .12, .03), M.bolt);
}
// 三角台
export function yoke(g, { top, axle, z, mat = M.dark, t = [.98, .74] }) { for (const k of t) { const c = mix([...axle, 0], [...top, 0], k), d = norm([top[0] - axle[0], top[1] - axle[1], 0]); g.put(xf(box(.85, .3, z * 2 + .85, .13), along(c, d)), mat); g.two(xf(cyl(.2, .36, .04), along([c[0], c[1], z], d)), M.bolt); } }
export function bolts(g, list, z, r = .075, mat = M.bolt) { const id = ++g.id; for (const [x, y] of list) g.put(cz(x, y, z, r, .1, .02), mat, { id }); }
const around = (x, y, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(rad(a0 + i * 360 / n)), y + r * sin(rad(a0 + i * 360 / n))]);

// 直列引擎（街車、ADV、仿賽共用）
export function engine(g, { x = 0, y = 0, tilt = -16, accent, fins = 6, w = 1.18, cover = M.dark, block = M.grey, head = M.dark }) {
  const at = T(x, y, 0);
  g.put(box(3.5, 1.9, w * 2, .42), block, { at: mm(at, T(-.15, 3.25, 0)) }); g.put(box(2.7, .95, w * 1.5, .3), M.dark, { at: mm(at, T(-.1, 2.15, 0)) });
  { const id = ++g.id; for (let i = 0; i < 5; i++) g.put(box(.09, .5, w * 1.58, .03), M.dark, { id, at: mm(at, T(-1.1 + i * .5, 1.9, 0)) }); }
  const cy = mm(at, T(.55, 4.05, 0), RZ(tilt)); g.put(box(1.75, 1.8, w * 1.86, .16), block, { at: mm(cy, T(0, .85, 0)) });
  { const id = ++g.id; for (let i = 0; i < fins; i++) g.put(box(2.1, .1, w * 2.16, .04), { ...M.alu, line: .55 }, { id, at: mm(cy, T(0, .28 + i * .245, 0)) }); }
  g.put(box(2.0, .78, w * 2.02, .16), head, { at: mm(cy, T(.02, 2.12, 0)) }); g.put(box(1.72, .46, w * 1.8, .18), accent, { at: mm(cy, T(.02, 2.66, 0)) });
  { const id = ++g.id; for (const xx of [-.62, .66]) g.put(cz(xx, 2.66, w * .92, .1, .1, .02), M.bolt, { id, at: cy }); for (const zz of [-.55, .55]) g.put(cyl(.16, .3, .05), M.black, { id: id + 1, at: mm(cy, T(0, 2.95, zz)) }); g.id = id + 1; }
  // 右側：離合器蓋、水泵、機油蓋
  const sz = w + .02; g.two(cz(-.62, 3.3, sz, 1.02, .5, .16), cover, { at }); g.two(cz(-.62, 3.3, sz + .27, .72, .1, .04), M.alu, { at }); g.two(cz(-.62, 3.3, sz + .31, .56, .1, .04), cover, { at }); g.two(cz(-.62, 3.3, sz + .36, .3, .08, .03), accent, { at });
  bolts(g, around(x - .62, y + 3.3, .87, 8, 22), sz + .27, .08);
  g.two(cz(1.02, 2.95, sz, .66, .46, .14), cover, { at }); g.two(cz(1.02, 2.95, sz + .24, .42, .1, .04), M.alu, { at }); bolts(g, around(x + 1.02, y + 2.95, .54, 6, 0), sz + .24, .065);
  g.two(cz(.42, 3.95, sz - .02, .26, .3, .08), { c: '#F2C230', gloss: .6 }, { at });
}
// 水箱：格網
let gridT; const gridTex = () => gridT ||= paint(256, 256, g => { g.fillStyle = '#1B2129'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#5D6976'; g.lineWidth = 5; for (let i = 8; i < 256; i += 20) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } });
export function radiator(g, { x, y, w, h, tilt = -10, mat = M.dark }) { const at = mm(T(x, y, 0), RZ(tilt)); g.put(box(.36, h, w, .1), mat, { at }); const q = box(.06, h * .8, w * .84, .02), uv = []; for (let i = 0; i < q.p.length; i += 3) uv.push((q.p[i + 2] / (w * .84) + .5) * 1, (q.p[i + 1] / (h * .8) + .5) * 1); g.put({ ...q, uv }, { ...M.black, tex: gridTex(), gloss: .2, line: .6 }, { at: mm(at, T(.18, 0, 0)) }); }

/* ---------- 燈 ---------- */
const lamps = {};
export const lampTex = (kind = 'round') => lamps[kind] ||= Object.assign(paint(512, 512, g => {
  const W = g.canvas.width;
  // alpha 當作發光程度：不預乘
  const im = g.createImageData(W, W), d = im.data; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i / W * 2 - 1, y = 1 - j / W * 2, r = hypot(x, y); let c = [214, 230, 240], e = .35;
    const put = (k, cc, ee) => { c = c.map((v, q) => lerp(v, cc[q], k)); e = lerp(e, ee, k); };
    put(smooth(1, .2, r), [255, 250, 226], .95);
    for (let k = 0; k < 9; k++) put(smooth(.05, .02, abs(x - (k / 8 * 2 - 1) * .9)) * .35 * smooth(.2, .7, r), [176, 197, 210], .5);
    if (kind === 'round') { put(smooth(.055, .02, abs(r - .80)), [255, 255, 255], 1); put(smooth(.05, .02, abs(r - .52)) * .8, [120, 142, 158], .3); put(smooth(.46, .40, r), [255, 246, 196], 1); put(smooth(.2, 0, r), [255, 255, 255], 1); }
    if (kind === 'led') { c = [38, 46, 56]; e = 0; put(smooth(.08, .03, abs(r - .84)), [255, 255, 255], 1); put(smooth(.70, .66, r) * smooth(.05, .09, abs(x)) * smooth(.07, .11, abs(y + .04)), [255, 249, 222], .95); put(smooth(.70, .66, r) * smooth(.03, .015, abs(abs(x) - .36)) * .5, [150, 172, 188], .3); }
    const o = (j * W + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = e * 255;
  } g.putImageData(im, 0, 0);
}), { raw: true });
// 圓燈：朝 +X，pitch 往下
export function roundLamp(g, { p, r, pitch = -6, yaw = 0, shell = M.black, ring = M.chrome, depth = 1.2 }) {
  const at = mm(T(...p), RY(-yaw), RZ(pitch), RZ(-90));   // 局部 +Y 是燈的朝向
  const prof = [[0, -r * depth]]; for (let i = 1; i <= 8; i++) { const a = i / 8 * PI / 2; prof.push([r * sin(a), -r * depth * cos(a)]); } prof.push([r, r * .12]); g.put(lathe(prof, { seg: 48 }), shell, { at });
  g.put(torus(r * .97, r * .13, 56, 14), ring, { at: mm(at, T(0, r * .14, 0)) });
  const lens = lathe([[0, r * .30], [r * .3, r * .285], [r * .6, r * .24], [r * .88, r * .14], [r * .9, r * .02]].reverse(), { seg: 48 }), uv = []; for (let i = 0; i < lens.p.length; i += 3) uv.push(-lens.p[i + 2] / (r * 1.8) + .5, lens.p[i] / (r * 1.8) * -1 + .5); g.put({ ...lens, uv }, { c: '#FFF6D8', gloss: .9, emis: .8, tex: lampTex('round'), line: .6 }, { at });
}
export function signal(g, { p, dir = [0, 0, 1], l = .7, face = [1, 0, 0] }) { const e = add(p, mul(dir, l)); g.two(tube([p, e], .07), M.black); g.two(xf(ell(.30, .20, .34), T(e[0] - .04, e[1], e[2] + .12)), M.black); g.two(xf(ell(.22, .16, .28), T(e[0] + .13 * face[0], e[1], e[2] + .12)), M.amber); }
// 後照鏡：外殼朝前
export function mirror(g, { base, mid, tip, rx = .17, ry = .29, rz = .74, mat = M.black, tilt = 0, rnd = false }) { g.two(tube([base, mid, tip], .075), { ...(rnd ? M.chrome : M.black), ghost: 1 }); const at = mm(T(tip[0], tip[1] + ry * .4, tip[2] + rz * .35), RX(tilt)); g.two(rnd ? xf(lathe([[0, .3], [.3, .26], [.52, .12], [.58, -.02], [.55, -.08], [0, -.08]], { seg: 36 }), RZ(-90)) : ell(rx, ry, rz), { ...mat, ghost: 1 }, { at }); g.two(rnd ? xf(cyl(.5, .06, .02), RZ(-90)) : ell(rx * .5, ry * .82, rz * .86), { c: '#BFE4F6', gloss: 1, metal: .6, ghost: 1 }, { at: mm(at, T(-rx * (rnd ? .5 : .62), 0, 0)) }); }
// 把手：握把、拉桿、油杯
export function controls(g, o) { const gh = g.ghost; g.ghost = true; bar(g, o); g.ghost = gh; }
function bar(g, { a, b, r = .19, lever = [.34, -.02], cup = true, end = M.steel, grip = M.grip }) {
  const d = norm(sub(b, a)), L = len(sub(b, a)); g.two(tube([a, b], r, { cap: 'flat' }), grip); { const id = ++g.id; for (let i = 0; i < 6; i++) g.two(xf(torus(r, .035, 24, 6), along(add(a, mul(d, L * (.16 + i * .15))), d)), { ...grip, line: .4 }, { id }); }
  g.two(xf(cyl(r * 1.15, .16, .04), along(add(b, mul(d, .06)), d)), end); g.two(xf(box(.5, .42, .46, .12), along(add(a, mul(d, -.28)), d)), M.dark);
  const f = [lever[0], lever[1], 0]; g.two(tube([add(add(a, mul(d, -.25)), mul(f, .8)), add(add(a, mul(d, .3)), f), add(add(a, mul(d, L * .98)), mul(f, 1.05))], [.10, .075, .07]), M.alu);
  if (cup) { g.two(xf(cyl(.21, .30, .05), T(a[0] + .22, a[1] + .38, a[2] - .3)), M.dark); g.two(xf(cyl(.19, .06, .02), T(a[0] + .22, a[1] + .56, a[2] - .3)), M.alu); }
}
// 排氣管頭段
export const pipe = (pts, r = .2, seg = 18) => tube(pts, r, { seg, sub: 9 });
export { around };
