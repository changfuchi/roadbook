import { nose, sides, loftF, solid, front, side, sin, cos, PI, abs, max, min, hypot, sign, rad, lerp, mix, clamp, smooth, add, sub, mul, norm, I, T, SC, RX, RY, RZ, mm, pt, along, xf, join, skin, curve, se, tube, lathe, cyl, torus, box, ell, path, extrude, field, puff, flat, paint, sd, smin, smax } from './lib.js';
import { M, Z, cz, sec, loft, paintMat, dkMat, wheel, fender, fenderEdge, caliper, fork, yoke, bolts, engine, radiator, roundLamp, lampTex, signal, mirror, controls, pipe, around } from './parts.js';

/* ---------- 街車 ---------- */
export function naked(g, P) {
  const a = paintMat(P), b = dkMat(P), top = [3.05, 8.45], ax = [5.6, 3.0], rx = -5.3, z = .98;
  wheel(g, { x: ax[0], y: 3, w: 1.55, tape: a, dz: [.72, -.72], disc: 1.45, rot: 8 }); wheel(g, { x: rx, y: 3, w: 2.25, tape: a, dz: [.98], disc: 1.1, rot: 20 });
  // 搖臂
  g.two(tube([[-.8, 3.6, 1.32], [-2.6, 3.35, 1.5], [-5.35, 3.0, 1.5]], [[.52, .2], [.42, .2], [.32, .2]], { e: 4, seg: 20 }), M.alu); g.two(xf(box(.95, .6, .34, .12), T(-5.35, 3, 1.62)), M.dark); g.two(cz(-5.3, 3, 1.84, .24, .14, .04), M.steel);
  caliper(g, { x: rx, y: 3, r: 1.0, ang: 140, z: 1.18, mat: M.dark, s: .72 });
  fork(g, { top, axle: ax, z, up: M.gold }); yoke(g, { top, axle: ax, z });
  caliper(g, { x: ax[0], y: 3, r: 1.28, ang: 158, z: 1.0, mat: { c: '#F0473A', gloss: .9 }, s: .92 }); caliper(g, { x: ax[0], y: 3, r: 1.28, ang: 158, z: -1.0, mat: { c: '#F0473A', gloss: .9 }, s: .92 });
  g.put(fender({ x: ax[0], y: 3, R: 3.1, w: 1.72, a0: 48, a1: 142, taper: [.30, .7], crown: .2 }), a); g.two(tube([[4.25, 5.55, .92], [4.75, 5.0, .96]], .1), M.dark);
  // 車架：鋼管編織
  { const id = ++g.id, u = [[2.75, 7.5, .42], [1.1, 6.75, 1.36], [-.9, 5.35, 1.42]], l = [[2.85, 6.7, .42], [1.05, 5.75, 1.42], [-.95, 4.35, 1.42]]; for (const q of [u, l, [u[1], l[1]], [u[1], l[2]], [l[1], [2.1, 7.2, .9]], [u[2], l[2]]]) g.two(tube(q, .155), a, { id }); g.id = id; }
  engine(g, { accent: a, w: 1.16 }); radiator(g, { x: 2.42, y: 5.0, w: 2.5, h: 2.5, tilt: 9 });
  g.two(pipe([[2.3, 4.0, 1.0], [2.0, 3.6, 1.25], [1.3, 3.5, 1.3]], .13), M.matte);
  // 排氣管
  for (const zz of [-.62, .12]) g.put(pipe([[1.75, 5.85, zz], [2.35, 5.2, zz], [2.42, 3.9, zz], [2.1, 2.35, zz], [1.2, 1.55, zz * .8 + .2], [0, 1.45, zz * .5 + .4]], .235), M.bronze);
  g.put(pipe([[.2, 1.45, .35], [-1.0, 1.5, .75], [-1.9, 2.0, 1.75]], [.36, .36, .34]), M.bronze);
  { const at = along([-3.0, 2.45, 2.02], norm([-2.3, 1.0, .16])); g.put(tube([[0, -1.25, 0], [0, -.95, 0], [0, .95, 0], [0, 1.2, 0]], [.36, .56, .60, .50], { seg: 26, e: 2.8, sub: 5, cap: 'flat' }), M.dark, { at }); g.put(tube([[0, .92, 0], [0, 1.3, 0]], [.61, .50], { seg: 26, e: 2.8, cap: 'flat' }), M.steel, { at }); g.put(cyl(.33, .12, .03), M.hole, { at: mm(at, T(0, 1.32, 0)) }); g.put(tube([[0, -.95, 0], [0, -.72, 0]], [.585, .60], { seg: 26, e: 2.8, cap: 'flat' }), M.steel, { at }); }
  // 下巴
  g.put(loft([sec(2.0, 2.35, .7, .3, .45), sec(1.4, 2.0, 1.12, .5, .62, 3, 2.6), sec(0, 1.75, 1.22, .5, .55, 3, 2.8), sec(-1.3, 1.75, 1.1, .4, .45, 3, 2.6), sec(-1.95, 1.8, .7, .22, .22)]), a);
  // 油箱
  const tank = loft([sec(-1.35, 6.85, .42, .32, .28), sec(-.9, 6.95, .74, .72, .45), sec(-.1, 7.2, 1.12, 1.12, .75, 2.2, 2.4), sec(.8, 7.42, 1.52, 1.28, 1.0, 2.1, 2.5), sec(1.75, 7.45, 1.66, 1.12, 1.02, 2.1, 2.5), sec(2.5, 7.35, 1.42, .82, .82, 2.2, 2.4), sec(2.95, 7.25, .8, .42, .42)], 8);
  g.put(flat(tank, -1.5, 6, 3.1, 9), { ...a, tex: tankArt(P) }); g.put(xf(cyl(.42, .12, .04), mm(T(.75, 8.68, 0), RZ(8))), M.steel); g.put(xf(cyl(.26, .1, .03), mm(T(.75, 8.75, 0), RZ(8))), M.dark);
  // 水箱護片
  g.two(puff(path('M1.35 7.05L2.9 7.0Q3.35 6.4 2.95 5.55L2.55 4.55Q2.2 4.35 2.05 4.75L1.75 5.9Z'), .16, .3, { h: .09, z0: 1.52 }), a); g.two(xf(box(.7, .12, .12, .04), mm(T(2.45, 6.3, 1.7), RZ(-65))), M.black); g.two(xf(box(.6, .12, .12, .04), mm(T(2.25, 5.85, 1.7), RZ(-65))), M.black);
  // 坐墊、車尾
  g.put(loft([sec(-.75, 6.72, .5, .3, .3), sec(-1.4, 6.6, .92, .38, .42, 3), sec(-2.3, 6.62, 1.16, .36, .45, 3.2), sec(-3.05, 6.85, 1.08, .42, .5, 3), sec(-3.35, 7.2, .92, .42, .5, 3), sec(-4.2, 7.5, .8, .34, .4, 3), sec(-5.0, 7.72, .5, .22, .25)]), M.seat);
  g.put(loft([sec(-1.6, 6.05, .9, .4, .35), sec(-2.8, 6.42, 1.05, .48, .5, 2.4, 2.4), sec(-4.1, 7.02, .86, .5, .42), sec(-5.2, 7.52, .56, .34, .3), sec(-5.95, 7.8, .28, .16, .16)]), a);
  g.put(xf(box(.34, .22, .8, .08), mm(T(-5.75, 7.62, 0), RZ(18))), M.red);
  g.put(pipe([[-5.1, 7.1, 0], [-5.9, 6.3, 0], [-6.25, 5.5, 0]], .14), M.black); g.put(xf(box(.07, 1.05, 1.7, .03), mm(T(-6.35, 5.3, 0), RZ(18))), { c: '#E5322B', gloss: .5 }); signal(g, { p: [-5.55, 6.75, .15], l: .7, face: [-1, 0, 0] });
  g.put(fender({ x: rx, y: 3, R: 3.1, w: 2.4, a0: 70, a1: 150, taper: [.6, .6] }), M.black);
  // 燈、儀表、小風鏡
  for (const s of [-1, 1]) roundLamp(g, { p: [4.0, 7.45, s * .82], r: .82, pitch: -8, yaw: s * 7, shell: M.black });
  g.put(puff(path('M3.3 8.1L4.35 8.2Q4.1 8.95 3.35 9.3L3.1 9.2Z'), (x, y) => .92 - .22 * smooth(8.2, 9.3, y), .35, { h: .08 }), a); g.put(xf(box(.16, .55, 1.1, .06), mm(T(3.0, 9.1, 0), RZ(28))), M.black);
  signal(g, { p: [3.55, 6.75, .7], l: .75 });
  // 把手
  g.ghost = true; g.put(tube([[2.4, 9.35, -2.15], [2.75, 9.25, -1.4], [3.0, 8.95, -.6], [3.0, 8.95, .6], [2.75, 9.25, 1.4], [2.4, 9.35, 2.15]], .13), M.dark); g.two(xf(box(.5, .5, .4, .1), T(3.0, 8.85, .42)), M.dark);
  controls(g, { a: [2.42, 9.35, 2.1], b: [2.02, 9.3, 3.15] }); mirror(g, { base: [2.62, 9.45, 1.85], mid: [2.8, 9.7, 2.7], tip: [2.55, 9.72, 3.6] });
  g.two(pipe([[2.7, 9.3, 1.7], [3.6, 9.1, 1.2], [3.55, 8.0, .4]], .055, 8), M.matte); g.ghost = false;
  // 腳踏
  g.two(extrude(path('M-1.7 5.0L-.9 4.9L-1.2 3.6L-1.6 3.4L-2.1 3.9Z'), 1.5, 1.62, .04), M.alu); g.two(tube([[-1.35, 3.75, 1.6], [-1.35, 3.75, 2.35]], .13), M.dark);
  return { lamp: [4.8, 7.4, .82], hip: [-1.95, 7.0], hand: [2.2, 9.42, 2.65], foot: [-1.2, 3.95, 1.95], neck: [-1.1, 9.55], head: [-.4, 11.8] };
}
const arts = {};
function tankArt(P) {
  return arts['n' + P[0]] ||= paint(1024, 668, (g, W, H) => { g.setTransform(W / 4.6, 0, 0, -H / 3, 1.5 * W / 4.6, H * 3); const w = P[0] === '#F4F7FA' ? '#2E7FE6' : '#FFFFFF';
    g.fillStyle = w; g.beginPath(); g.moveTo(3, 7.9); g.quadraticCurveTo(1.4, 7.75, -.6, 6.95); g.lineTo(-.4, 6.75); g.quadraticCurveTo(1.4, 7.4, 3, 7.45); g.fill();
    g.fillStyle = P[1]; g.beginPath(); g.moveTo(3, 7.38); g.quadraticCurveTo(1.4, 7.33, -.2, 6.72); g.lineTo(0, 6.58); g.quadraticCurveTo(1.4, 7.1, 3, 7.12); g.fill(); });
}

/* ---------- ADV ---------- */
const GLASS = { c: '#CDEEFB', gloss: 1, emis: .30, glass: 1 };
const sheet = (rows, n = 14, th = .05) => skin(rows.map(([x, y, w, k]) => { const o = []; for (let j = 0; j <= n; j++) { const u = j / n * 2 - 1; o.push([x - k * u * u + th, y, u * w]); } for (let j = n; j >= 0; j--) { const u = j / n * 2 - 1; o.push([x - k * u * u, y, u * w]); } return o; }));
let boxT; const boxArt = c => boxT ||= paint(512, 440, g => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(150, 120, 212, 212, 40); g.fill(); g.fillStyle = '#F0473A'; const P = (x, y, a, b, r) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }; P(256, 258, 48, 38, 0); P(196, 208, 18, 25, -.4); P(234, 176, 19, 26, -.1); P(278, 176, 19, 26, .1); P(316, 208, 18, 25, .4); });
export function adv(g, P) {
  const a = paintMat(P), b = dkMat(P), white = P[0] === '#F4F7FA', two = { c: white ? '#2E7FE6' : '#F4F7FA', gloss: 1 }, ax = [6.0, 3.25], rx = -5.35, ry = 3.05, top = [3.35, 9.25], z = .95;
  wheel(g, { x: ax[0], y: ax[1], R: 3.2, w: 1.4, kind: 'wire', rim: M.gold, tyre: 'knob', dz: [.68, -.68], disc: 1.42, gear: M.dark }); wheel(g, { x: rx, y: ry, R: 3.0, w: 2.05, kind: 'wire', rim: M.gold, tyre: 'knob', dz: [.92], disc: 1.05, gear: M.dark });
  g.two(tube([[-.8, 3.9, 1.32], [-2.6, 3.6, 1.45], [-5.4, ry, 1.45]], [[.5, .2], [.42, .2], [.32, .2]], { e: 4, seg: 20 }), M.alu); g.two(xf(box(.95, .6, .34, .12), T(-5.4, ry, 1.56)), M.dark); g.two(cz(rx, ry, 1.78, .24, .14, .04), M.steel); caliper(g, { x: rx, y: ry, r: 1.0, ang: 140, z: 1.12, mat: M.dark, s: .72 });
  fork(g, { top, axle: ax, z, up: M.gold, cut: .5 }); yoke(g, { top, axle: ax, z }); for (const s of [1, -1]) caliper(g, { x: ax[0], y: ax[1], r: 1.28, ang: 156, z: s * .96, mat: M.gold, s: .9 });
  g.put(fender({ x: ax[0], y: ax[1], R: 3.42, w: 1.6, a0: 58, a1: 142, taper: [.5, .7] }), M.black);
  engine(g, { y: .4, accent: a, w: 1.16 }); radiator(g, { x: 2.55, y: 5.7, w: 2.4, h: 2.4, tilt: 9 });
  for (const zz of [-.6, .15]) g.put(pipe([[1.75, 6.25, zz], [2.4, 5.6, zz], [2.5, 4.3, zz], [2.15, 2.75, zz], [1.2, 2.05, zz * .8 + .2], [0, 1.95, zz * .5 + .4]], .235), M.bronze);
  // 引擎護板、保桿
  g.put(extrude(path('M2.95 3.9L2.15 1.85L1.6 1.55L-1.3 1.5L-1.55 1.75L1.5 1.85L1.95 2.1L2.75 4.0Z'), -1.2, 1.2, .06), M.alu); g.two(extrude(path('M2.75 3.7L2.05 1.9L1.6 1.65L-1.2 1.6L-1.3 2.3L1.3 2.35L2.4 3.7Z'), 1.1, 1.2, .04), M.alu); bolts(g, [[-.8, 1.95], [.3, 1.98], [1.4, 2.0], [2.15, 2.9]], 1.22, .08);
  g.two(tube([[2.55, 7.0, 1.3], [3.0, 6.35, 1.95], [2.8, 4.8, 2.12], [1.7, 3.35, 2.0], [.2, 2.65, 1.45]], .13), M.steel); g.two(tube([[2.92, 5.6, 2.08], [1.4, 5.1, 1.95], [-.6, 4.7, 1.55]], .11), M.steel);
  g.put(pipe([[.2, 1.95, .35], [-1.0, 2.1, .8], [-1.9, 2.9, 1.8]], [.34, .34, .32]), M.bronze);
  { const at = along([-3.15, 3.5, 2.05], norm([-2.3, 1.05, .1])); g.put(tube([[0, -1.3, 0], [0, -1.0, 0], [0, 1.0, 0], [0, 1.25, 0]], [[.34, .34], [.44, .56], [.46, .58], [.36, .46]], { seg: 26, e: 3, sub: 5, cap: 'flat' }), M.steel, { at }); g.put(tube([[0, .92, 0], [0, 1.32, 0]], [.52, .42], { seg: 26, cap: 'flat' }), M.black, { at }); g.put(cyl(.26, .1, .03), M.hole, { at: mm(at, T(0, 1.34, 0)) }); g.put(box(.1, 1.1, .7, .04), M.dark, { at: mm(at, T(.42, 0, 0)) }); }
  // 油箱、護片
  const tank = loft([sec(-1.35, 7.45, .45, .32, .3), sec(-.8, 7.6, .85, .8, .55), sec(.1, 7.85, 1.22, 1.15, .85, 2.2, 2.5), sec(1.1, 8.05, 1.58, 1.28, 1.05, 2.2, 2.6), sec(2.1, 8.1, 1.62, 1.12, 1.05, 2.3, 2.6), sec(2.85, 8.05, 1.32, .8, .85), sec(3.25, 8.0, .8, .45, .5)], 8); g.put(flat(tank, -1.5, 6.6, 3.4, 9.6), { ...a, tex: advArt(P) }); g.put(xf(cyl(.42, .12, .04), mm(T(.95, 9.34, 0), RZ(6))), M.steel);
  g.two(puff(path('M.9 7.35L2.9 8.35Q4.1 8.45 4.15 7.7L3.5 6.35Q3.1 5.45 2.55 5.75L1.7 6.5Z'), .2, .35, { h: .09, z0: 1.62 }), a); g.two(puff(path('M1.7 7.25L3.0 7.85L3.7 7.75L3.2 6.7L2.6 6.35Z'), .1, .15, { h: .06, z0: 1.82 }), two); g.two(extrude(path('M2.3 6.95L3.35 7.4L3.2 7.05L2.4 6.7Z'), 1.88, 1.95, .02), M.black);
  // 車頭、鳥嘴、燈
  const N = loftF([[3.1, 9.15, 1.4, .8, .85, 2.6], [4.0, 9.1, 1.36, .78, .9, 2.8], [4.7, 8.95, 1.12, .62, .78, 2.8], [5.15, 8.8, .72, .36, .5, 2.6]]); g.put(nose(solid(N, .08), -1.6, 7.9, 1.6, 10.1), { ...a, tex: advFace(P), glow: 1 });
  const beak = loftF([[3.8, 8.0, 1.0, .3, .34], [5.0, 8.1, .92, .24, .24], [6.3, 7.95, .66, .17, .15], [7.3, 7.62, .26, .08, .07]]); g.put(flat(solid(beak, .075), 3.6, -1.1, 7.4, 1.1, [1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0]), { ...a, tex: beakArt(P) });
  for (const s of [-1, 1]) roundLamp(g, { p: [5.02, 8.84, s * .46], r: .42, pitch: -5, yaw: s * 12, shell: M.black, ring: M.steel, depth: .6 });
  // 風鏡、儀表
  g.ghost = true; g.put(sheet([[4.62, 9.72, 1.12, .62], [4.45, 10.1, 1.2, .66], [4.22, 10.5, 1.16, .66], [3.96, 10.88, 1.02, .58], [3.84, 11.08, .78, .38]]), GLASS); g.two(cz(4.36, 9.95, .66, .09, .5, .02), M.black); g.put(xf(box(.18, .8, 1.35, .07), mm(T(3.3, 10.05, 0), RZ(24))), M.black); g.put(xf(box(.06, .6, 1.12, .03), mm(T(3.18, 10.1, 0), RZ(24))), { c: '#58C7F2', emis: .6, gloss: .5 });
  g.put(tube([[2.5, 9.8, -2.25], [2.85, 9.75, -1.4], [3.15, 9.5, -.6], [3.15, 9.5, .6], [2.85, 9.75, 1.4], [2.5, 9.8, 2.25]], .13), M.dark); controls(g, { a: [2.52, 9.8, 2.2], b: [2.12, 9.75, 3.25], cup: false });
  g.two(tube([[2.1, 9.72, 3.5], [2.75, 9.72, 3.62], [3.3, 9.70, 3.1], [3.45, 9.72, 2.2]], [[.07, .2], [.08, .36], [.08, .42], [.07, .26]], { up: [0, 1, 0], e: 3, seg: 20 }), a); g.two(tube([[2.92, 9.72, 3.70], [3.42, 9.70, 3.20], [3.55, 9.71, 2.6]], [[.05, .10], [.05, .16], [.05, .10]], { up: [0, 1, 0], e: 3 }), two); mirror(g, { base: [2.75, 9.9, 1.95], mid: [2.95, 10.1, 2.8], tip: [2.75, 10.12, 3.85] }); g.ghost = false;
  signal(g, { p: [3.6, 7.75, 1.0], l: .95 });
  // 坐墊、後架、邊箱、行李捲
  g.put(loft([sec(-.85, 7.32, .55, .32, .3), sec(-1.5, 7.2, .98, .36, .42, 3), sec(-2.5, 7.22, 1.2, .36, .45, 3.2), sec(-3.2, 7.42, 1.12, .42, .5, 3), sec(-3.5, 7.72, 1.05, .40, .5, 3), sec(-4.6, 7.82, 1.0, .34, .4, 3), sec(-5.4, 7.85, .7, .24, .25)]), M.seat);
  g.put(loft([sec(-1.6, 6.7, .9, .4, .35), sec(-3, 6.95, 1.02, .5, .5), sec(-4.6, 7.25, .9, .42, .42), sec(-5.9, 7.5, .5, .26, .26)]), a); g.put(xf(box(.3, .3, .9, .08), T(-5.95, 7.45, 0)), M.red);
  g.two(tube([[-2.6, 7.0, 1.1], [-2.7, 7.1, 1.5], [-5.4, 7.35, 1.5], [-5.7, 7.4, .8]], .11), M.dark);
  { const c = [-4.25, 5.75, 2.2]; g.two(box(3.0, 2.55, 1.25, .16), { c: '#C5CED6', gloss: .6, metal: .3 }, { at: T(...c) }); g.two(box(3.12, .46, 1.36, .12), { c: '#3F4A56', gloss: .5 }, { at: T(c[0], c[1] + 1.12, c[2]) }); g.two(flat(extrude(path('M-1.15 -.95L1.15 -.95L1.15 .62L-1.15 .62Z'), .60, .66, .02), -1.2, -1.0, 1.2, .7), { c: '#D5DCE2', gloss: .5, metal: .2, tex: boxArt(), line: .5 }, { at: T(...c) }); const id = ++g.id; for (const [x, y] of [[-1.38, -1.12], [1.38, -1.12]]) g.two(box(.42, .42, 1.34, .1), M.dark, { id, at: T(c[0] + x, c[1] + y, c[2]) }); for (const x of [-.85, .85]) g.two(box(.22, .5, .12, .04), M.black, { id: id + 1, at: T(c[0] + x, c[1] + .85, c[2] + .7) }); g.id = id + 1; }
  { const c = [-4.35, 8.95, 0]; g.put(xf(cyl(.82, 3.3, .22, 40), mm(T(...c), Z)), { c: '#FFC02E', gloss: .3, soft: .4 }); for (const zz of [-.85, .85]) g.put(xf(torus(.83, .07, 40, 8, .16), mm(T(c[0], c[1], zz), Z)), M.dark); g.two(cz(c[0], c[1], 1.64, .5, .08, .02), { c: '#E09A18', gloss: .3, soft: .4 }); }
  g.put(fender({ x: rx, y: ry, R: 3.2, w: 2.2, a0: 75, a1: 150, taper: [.6, .6] }), M.black); g.two(extrude(path('M-1.7 5.4L-.9 5.3L-1.2 4.0L-1.6 3.8L-2.1 4.3Z'), 1.5, 1.62, .04), M.alu); g.two(tube([[-1.35, 4.15, 1.6], [-1.35, 4.15, 2.35]], .13), M.dark);
  return { lamp: [5.3, 8.8, .5], hip: [-1.85, 7.65], hand: [2.3, 9.85, 2.7], foot: [-1.2, 4.35, 1.95], neck: [-1.05, 10.1], head: [-.35, 12.3] };
}
const face2 = (g, f) => { for (const s of [1, -1]) { g.save(); g.scale(s, 1); f(g); g.restore(); } };
const beakArt = P => arts['b' + P[0]] ||= paint(1024, 592, (g, W, H) => { g.setTransform(W / 3.8, 0, 0, -H / 2.2, -3.6 * W / 3.8, H / 2); const w = P[0] === '#F4F7FA' ? '#2E7FE6' : '#F7F9FB'; g.fillStyle = w; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(4.6, s * .62); g.lineTo(7.4, s * .10); g.lineTo(7.4, s * .02); g.lineTo(4.6, s * .30); g.fill(); } });
const advFace = P => arts['f' + P[0]] ||= paint(1024, 704, (g, W, H) => { g.setTransform(W / 3.2, 0, 0, -H / 2.2, W / 2, 10.1 * H / 2.2); const F = (d, c, k) => { g.fillStyle = c; g.fill(new Path2D(d)); if (k) { g.strokeStyle = '#141A22'; g.lineWidth = k; g.stroke(new Path2D(d)); } };
  F('M0 9.34L.75 9.46Q1.28 9.5 1.30 9.12L1.16 8.70Q.84 8.24 .3 8.22L-.3 8.22Q-.84 8.24 -1.16 8.70L-1.30 9.12Q-1.28 9.5 -.75 9.46Z', '#1A212A'); face2(g, () => { F('M.94 9.34L1.2 9.36L1.22 9.10L1.08 8.72L.96 8.62Z', '#FFFFFF', .02); F('M.1 9.22L.8 9.33L.8 9.27L.1 9.16Z', '#FFFFFF'); }); });
const advArt = P => arts['a' + P[0]] ||= paint(1024, 627, (g, W, H) => { g.setTransform(W / 4.9, 0, 0, -H / 3, 1.5 * W / 4.9, H * 3.2); g.fillStyle = P[0] === '#F4F7FA' ? '#2E7FE6' : '#FFFFFF'; g.beginPath(); g.moveTo(3.4, 8.9); g.quadraticCurveTo(1.5, 8.65, -.9, 7.7); g.lineTo(-.7, 7.45); g.quadraticCurveTo(1.5, 8.3, 3.4, 8.45); g.fill(); });

/* ---------- 仿賽 ---------- */
export function sport(g, P) {
  const a = paintMat(P), b = dkMat(P), white = P[0] === '#F4F7FA', two = { c: white ? '#2E7FE6' : '#F7F9FB', gloss: 1 }, ax = [5.55, 3.0], rx = -5.15, top = [3.3, 8.1], z = .98;
  wheel(g, { x: ax[0], y: 3, w: 1.55, tape: a, dz: [.72, -.72], disc: 1.5, rot: 8 }); wheel(g, { x: rx, y: 3, w: 2.35, tape: a, dz: [1.0], disc: 1.05, rot: 20 });
  g.two(tube([[-.8, 3.6, 1.32], [-2.6, 3.5, 1.52], [-5.2, 3.0, 1.52]], [[.55, .2], [.5, .2], [.32, .2]], { e: 4, seg: 20 }), M.alu); g.two(xf(box(.95, .6, .34, .12), T(-5.2, 3, 1.64)), M.dark); g.two(cz(rx, 3, 1.86, .24, .14, .04), M.steel); caliper(g, { x: rx, y: 3, r: 1.0, ang: 140, z: 1.18, mat: M.dark, s: .72 });
  fork(g, { top, axle: ax, z, up: M.gold, cut: .42 }); for (const s of [1, -1]) caliper(g, { x: ax[0], y: 3, r: 1.3, ang: 158, z: s * 1.0, mat: { c: '#F0473A', gloss: .9 }, s: .95 });
  g.put(fender({ x: ax[0], y: 3, R: 3.1, w: 1.76, a0: 42, a1: 150, taper: [.28, .7], crown: .2 }), a);
  engine(g, { accent: b, w: 1.14, y: -.05 }); g.two(extrude(path('M2.6 7.3L.6 7.0L-1.1 5.3L-1.2 3.9L-.5 4.0L.9 5.9L2.7 6.5Z'), 1.1, 1.42, .1), M.alu);
  // 側整流罩：挖開看得到引擎
  const PS = path('M4.9 7.35L3.6 7.9L2.3 7.75L1.7 6.9L.5 6.35L-.6 5.3L-1.0 4.1L-1.9 3.0L-2.5 2.05Q-2.3 1.55 -1.4 1.38L1.5 1.2Q2.2 1.25 2.5 1.9L2.45 3.6L3.1 5.1L4.2 6.05L5.1 6.5Z'), V1 = sd.poly(path('M1.55 5.75L.35 5.35L-.45 4.35L-.95 3.25L-.2 2.65L1.35 2.75L1.8 4.2Z'));
  const body = puff(PS, (x, y) => 1.78 - .5 * smooth(3.4, 5.1, x) - .55 * smooth(2.6, 1.2, y) + .08 * smooth(4.6, 5.0, y - x * .25), .75, { h: .085, cut: p => max(V1(p[0], p[1]), 1.12 - abs(p[2])) });
  g.put(flat(body, -3, 1, 5.5, 8.5), { ...a, tex: sportArt(P) }); g.put(puff(path('M2.2 6.6L.4 6.0L-.6 4.6L-1.4 3.0L-1.2 1.9L1.6 1.8L2.2 4.0Z'), 1.14, .3, { h: .12 }), { c: '#1D232B', gloss: .1 }); g.two(cz(-.1, 3.7, 1.2, .78, .5, .14), M.dark); g.two(cz(-.1, 3.7, 1.46, .52, .08, .03), M.alu); g.two(cz(-.1, 3.7, 1.5, .3, .08, .03), b); bolts(g, around(-.1, 3.7, .65, 8, 22), 1.46, .07);
  // 車頭
  const N = loftF([[2.0, 7.55, 1.5, .85, .8, 2.6], [3.0, 7.5, 1.62, 1.0, .95, 2.6], [4.0, 7.25, 1.42, .92, .95, 2.6, 2.4], [4.9, 6.95, 1.02, .62, .72, 2.5], [5.5, 6.72, .62, .34, .42, 2.3], [5.85, 6.6, .26, .14, .18, 2.2]]); g.put(nose(solid(N, .075), -1.8, 5.6, 1.8, 8.8), { ...a, tex: sportFace(P), glow: 1 });
  g.two(tube([[3.95, 6.55, 1.25], [3.8, 6.42, 1.75], [3.6, 6.25, 2.15], [3.5, 6.0, 2.25]], [[.60, .055], [.56, .055], [.48, .055], [.40, .05]], { up: [0, 1, 0], e: 3, seg: 20 }), b);
  // 風鏡、後照鏡、把手
  g.ghost = true; const W = loftF([[1.9, 8.0, .92, 1.55, .3, 2.3], [2.7, 8.0, 1.08, 1.42, .3, 2.3], [3.5, 7.9, 1.05, 1.05, .3, 2.3], [4.2, 7.7, .82, .62, .3, 2.3], [4.75, 7.45, .45, .28, .2, 2.3]]); g.put(solid(W, .055, q => smax(smax(W(q), -N(q) + .05, .08), 1.95 - q[0] + (q[1] - 8) * -.35, .08)), { ...GLASS, c: '#BFE9FB', emis: .34 });
  g.two(tube([[3.75, 7.95, 1.05], [3.75, 8.4, 1.75], [3.6, 8.55, 2.1]], .085), M.black); g.two(xf(ell(.24, .30, .62), mm(T(3.5, 8.6, 2.55), RX(-12), RY(12))), M.black); g.two(xf(ell(.12, .24, .52), mm(T(3.35, 8.6, 2.52), RX(-12), RY(12))), { c: '#BFE4F6', gloss: 1, metal: .6 });
  controls(g, { a: [2.62, 8.3, 1.35], b: [2.12, 8.12, 2.4], cup: true }); g.ghost = false;
  // 油箱、坐墊、車尾
  const tank = loft([sec(-1.3, 6.95, .5, .35, .3), sec(-.8, 7.05, .85, .72, .5), sec(0, 7.2, 1.2, 1.05, .75, 2.4, 2.4), sec(.9, 7.3, 1.52, 1.12, .9, 2.5, 2.4), sec(1.8, 7.3, 1.5, .98, .9, 2.5, 2.4), sec(2.45, 7.25, 1.2, .7, .7)], 8); g.put(flat(tank, -1.5, 6.2, 2.7, 8.6), { ...a, tex: tankArt2(P) }); g.put(xf(cyl(.4, .12, .04), mm(T(.9, 8.42, 0), RZ(4))), M.steel);
  g.put(loft([sec(-.9, 6.92, .55, .28, .3), sec(-1.6, 6.9, .92, .3, .4, 3), sec(-2.5, 7.05, 1.0, .3, .4, 3), sec(-3.05, 7.3, .85, .32, .4, 3)]), M.seat);
  const tail = loftF([[-1.6, 6.5, 1.0, .4, .4, 2.6], [-2.6, 6.95, 1.12, .5, .5, 2.8], [-3.4, 7.55, 1.0, .62, .5, 2.8], [-4.4, 8.1, .78, .55, .4, 2.8], [-5.4, 8.6, .48, .32, .26, 2.6], [-5.95, 8.85, .25, .14, .12, 2.4]]); g.put(flat(solid(tail, .08), -6.2, 5.8, -1.4, 9.2), { ...a, tex: tailArt(P) }); g.put(xf(box(.28, .16, .62, .06), mm(T(-5.75, 8.62, 0), RZ(-28))), M.red);
  g.put(pipe([[-4.6, 7.8, 0], [-5.6, 6.9, 0], [-5.95, 6.1, 0]], .13), M.black); g.put(xf(box(.07, 1.05, 1.7, .03), mm(T(-6.05, 5.8, 0), RZ(18))), { c: '#E5322B', gloss: .5 }); signal(g, { p: [-5.35, 7.2, .1], l: .7, face: [-1, 0, 0] }); g.put(fender({ x: rx, y: 3, R: 3.1, w: 2.5, a0: 80, a1: 155, taper: [.6, .6] }), M.black);
  // 排氣管
  g.put(pipe([[-1.2, 1.7, .6], [-1.9, 2.0, 1.4], [-2.3, 2.5, 1.95]], .33), M.bronze); { const at = along([-3.25, 3.25, 2.15], norm([-2.1, 1.45, .12])); g.put(tube([[0, -1.25, 0], [0, -.95, 0], [0, 1.0, 0], [0, 1.25, 0]], [.36, .52, .56, .48], { seg: 26, e: 2.8, sub: 5, cap: 'flat' }), { c: '#D7DEE5', gloss: .9, metal: .5 }, { at }); g.put(tube([[0, .95, 0], [0, 1.36, 0]], [.575, .46], { seg: 26, e: 2.8, cap: 'flat' }), { c: '#5B6FB8', gloss: .9, metal: .4 }, { at }); g.put(cyl(.3, .12, .03), M.hole, { at: mm(at, T(0, 1.38, 0)) }); g.put(box(.06, .7, .5, .02), M.black, { at: mm(at, T(.53, .1, 0)) }); }
  g.two(extrude(path('M-2.3 5.6L-1.3 5.4L-1.5 4.3L-1.9 4.1L-2.5 4.6Z'), 1.5, 1.62, .04), M.alu); g.two(tube([[-1.75, 4.5, 1.6], [-1.75, 4.5, 2.35]], .13), M.dark);
  return { lamp: [5.4, 6.95, .8], hip: [-2.15, 7.45], hand: [2.38, 8.32, 1.9], foot: [-1.65, 4.72, 1.95], knee: [.45, 6.75, 1.95], neck: [-.2, 9.25], head: [.65, 11.25], tuck: true, elbow: -.55, nod: -3 };
}
const sportArt = P => arts['s' + P[0]] ||= paint(1360, 1200, (g, W, H) => { g.setTransform(W / 8.5, 0, 0, -H / 7.5, 3 * W / 8.5, H + H / 7.5); const w = P[0] === '#F4F7FA' ? '#2E7FE6' : '#F7F9FB'; g.fillStyle = w; g.beginPath(); g.moveTo(5.2, 7.1); g.lineTo(3.0, 5.6); g.lineTo(2.1, 3.0); g.lineTo(1.6, 2.35); g.lineTo(-2.6, 2.6); g.lineTo(-2.6, 1.85); g.lineTo(1.9, 1.55); g.lineTo(2.9, 2.6); g.lineTo(3.3, 4.9); g.lineTo(5.3, 6.6); g.fill(); g.fillStyle = P[1]; g.beginPath(); g.moveTo(-2.6, 1.82); g.lineTo(1.9, 1.52); g.lineTo(2.7, 2.2); g.lineTo(2.7, .9); g.lineTo(-2.6, .9); g.fill(); g.fillStyle = '#171D27'; for (const d of ['M2.05 6.86L3.1 7.12L3.22 6.90L2.15 6.60Z', 'M1.95 6.42L3.0 6.70L3.08 6.48L2.02 6.18Z']) g.fill(new Path2D(d)); });
const sportFace = P => arts['e' + P[0]] ||= paint(1152, 1024, (g, W, H) => { g.setTransform(W / 3.6, 0, 0, -H / 3.2, W / 2, 8.8 * H / 3.2); const w = P[0] === '#F4F7FA' ? '#2E7FE6' : '#F1F4F7', F = (d, c, k) => { g.fillStyle = c; g.fill(new Path2D(d)); if (k) { g.strokeStyle = '#141A22'; g.lineWidth = k; g.stroke(new Path2D(d)); } };
  F('M-.34 9L.34 9L.10 6.75L-.10 6.75Z', w); face2(g, () => { F('M.16 6.66L.60 7.16Q1.0 7.56 1.56 7.80L1.62 7.50Q1.36 7.02 .94 6.76Q.52 6.54 .16 6.52Z', '#151B23', .03); F('M.30 6.80L.64 7.16Q1.0 7.50 1.52 7.72L1.55 7.60Q1.06 7.36 .74 7.04L.42 6.72Z', '#FFFFFF'); g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(.98, 6.98, .13, .11, .5, 0, 7); g.fill(); g.beginPath(); g.ellipse(.68, 6.76, .09, .08, .5, 0, 7); g.fill(); });
  F('M-.46 6.46L.46 6.46L.32 6.20L-.32 6.20Z', '#151B23', .02); });
const tailArt = P => arts['r' + P[0]] ||= paint(960, 680, (g, W, H) => { g.setTransform(W / 4.8, 0, 0, -H / 3.4, 6.2 * W / 4.8, 9.2 * H / 3.4); g.fillStyle = P[0] === '#F4F7FA' ? '#2E7FE6' : '#F7F9FB'; g.fill(new Path2D('M-1.5 6.55L-3.6 7.62L-5.5 8.74L-5.7 8.60L-3.9 7.30L-1.5 6.2Z')); g.fillStyle = P[1]; g.fill(new Path2D('M-1.5 6.15L-3.9 7.24L-5.6 8.5L-5.6 7.8L-3.9 6.5L-1.5 5.9Z')); });
const tankArt2 = P => arts['t' + P[0]] ||= paint(1024, 585, (g, W, H) => { g.setTransform(W / 4.2, 0, 0, -H / 2.4, 1.5 * W / 4.2, H + 6.2 * H / 2.4); g.fillStyle = P[0] === '#F4F7FA' ? '#2E7FE6' : '#F7F9FB'; g.beginPath(); g.moveTo(2.7, 7.7); g.lineTo(-.6, 7.0); g.lineTo(-.3, 6.8); g.lineTo(2.7, 7.3); g.fill(); });

/* ---------- 美式 ---------- */
const HIDE = { c: '#9A5630', gloss: .42, soft: .1 }, HIDE2 = { c: '#7B4124', gloss: .42, soft: .1 };
export function cruiser(g, P) {
  const a = paintMat(P), white = P[0] === '#F4F7FA', ax = [6.35, 2.85], rx = -5.2, ry = 2.85, top = [3.0, 7.95], z = .98;
  wheel(g, { x: ax[0], y: ry, R: 2.85, w: 1.8, kind: 'wire', rim: M.chrome, tyre: 'cruiser', white: 1, dz: [.92, -.92], disc: 1.2, gear: M.chrome, rot: 6 }); wheel(g, { x: rx, y: ry, R: 2.85, w: 2.3, kind: 'wire', rim: M.chrome, tyre: 'cruiser', white: 1, dz: [1.05], disc: 1.1, gear: M.chrome });
  fork(g, { top, axle: ax, z, usd: false, low: M.chrome, r: .33, cut: .46, boot: M.chrome }); yoke(g, { top, axle: ax, z, mat: M.chrome, t: [.98, .70] }); g.two(tube([mix([...ax, z], [...top, z], .66), mix([...ax, z], [...top, z], .97)], .40, { cap: 'flat' }), M.chrome); for (const s of [1]) caliper(g, { x: ax[0], y: ry, r: 1.15, ang: 150, z: s * 1.14, mat: M.chrome, s: .8 });
  const ff = { x: ax[0], y: ry, R: 3.04, w: 2.35, a0: 36, a1: 166, taper: [.72, .82], crown: .26, side: .72, n: 40 }, rf = { x: rx, y: ry, R: 3.04, w: 2.85, a0: 52, a1: 196, taper: [.8, .75], crown: .28, side: .72, n: 40 };
  g.put(fender(ff), a); g.put(fender(rf), a); g.two(tube(fenderEdge({ ...ff, a0: 54, a1: 150 }, 1), .06), M.chrome);
  // 車架、引擎
  g.two(tube([[2.75, 7.0, .3], [2.35, 5.0, .62], [2.1, 2.6, .72], [1.5, 1.75, .75], [-2.4, 1.7, .8], [-3.4, 2.7, .9]], .17), M.black); g.two(tube([[2.6, 6.6, .3], [.4, 6.2, .5], [-2.4, 5.0, .85], [-5.1, 3.0, 1.35]], .17), M.black); g.two(tube([[-2.2, 2.6, 1.25], [-5.2, ry, 1.42]], .22), M.chrome); g.two(cz(rx, ry, 1.62, .26, .2, .05), M.chrome);
  g.put(box(3.9, 1.9, 1.95, .62), M.grey, { at: T(-.35, 2.85, 0) }); g.two(cz(.45, 2.95, 1.0, .98, .56, .22), M.chrome); g.two(cz(.45, 2.95, 1.28, .66, .1, .04), M.alu); g.two(cz(.45, 2.95, 1.33, .42, .08, .03), a); bolts(g, around(.45, 2.95, .82, 6, 30), 1.27, .075);
  g.two(puff(path('M-.55 3.75Q-1.6 4.0 -2.4 3.55Q-2.85 3.0 -2.45 2.4Q-1.7 1.95 -.75 2.15Q-.4 2.9 -.55 3.75Z'), .32, .3, { h: .09, z0: 1.0 }), M.chrome); g.two(cz(-1.7, 2.95, 1.34, .42, .08, .03), M.black);
  for (const [t, x0] of [[-23, .42], [23, -.42]]) { const at = mm(T(x0 - .05, 3.5, 0), RZ(t)); g.put(cyl(.8, 2.5, .05), M.dark, { at: mm(at, T(0, 1.1, 0)) }); const id = ++g.id; for (let i = 0; i < 8; i++) g.put(cyl(1.1 + (i > 5 ? .04 : 0), .12, .05, 40), { ...M.alu, line: .6 }, { id, at: mm(at, T(0, .25 + i * .25, 0)) }); g.id = id;
    g.put(box(1.85, .62, 2.0, .2), M.alu, { at: mm(at, T(0, 2.42, 0)) }); g.put(box(1.7, .62, 1.7, .27), M.chrome, { at: mm(at, T(0, 2.95, 0)) }); const q = ++g.id; for (const [x, zz] of [[-.55, .55], [.55, .55], [-.55, -.55], [.55, -.55]]) g.put(cyl(.1, .1, .03), M.bolt, { id: q, at: mm(at, T(x, 3.28, zz)) });
    g.two(tube([[.45 + (t < 0 ? .18 : -.3), 3.7, 1.02], pt(at, [t < 0 ? -.05 : .1, 2.3, 1.08])], .1, { cap: 'flat' }), M.chrome); g.two(tube([[.45 + (t < 0 ? .5 : -.62), 3.6, 1.02], pt(at, [t < 0 ? .3 : -.25, 2.3, 1.08])], .1, { cap: 'flat' }), M.chrome); }
  g.put(cz(-.05, 5.0, 1.0, .5, .9, .05), M.dark); g.put(xf(lathe([[0, .34], [.55, .30], [.9, .18], [1.02, 0], [1.02, -.22], [0, -.22]], { seg: 52 }), mm(T(-.05, 5.0, 1.62), Z)), M.chrome); g.put(flat(discMesh2(.72), -.72, -.72, .72, .72), { c: '#20262E', gloss: .8, tex: badge(P) }, { at: T(-.05, 5.0, 1.93) });
  // 排氣管：兩支直通
  const C = M.chrome; g.put(pipe([[1.45, 5.35, .55], [2.1, 5.0, 1.15], [2.2, 3.8, 1.52], [1.6, 2.4, 1.68], [.2, 1.75, 1.78], [-1.8, 1.55, 1.85]], .27, 22), C); g.put(pipe([[-1.2, 5.45, .8], [-1.75, 5.0, 1.38], [-1.75, 4.0, 1.62], [-2.05, 3.0, 1.78], [-2.9, 2.5, 1.85]], .27, 22), C);
  for (const [p, q] of [[[-1.6, 1.56, 1.85], [-6.2, 1.62, 2.0]], [[-2.7, 2.56, 1.85], [-6.7, 2.72, 2.0]]]) { const L = hypot(q[0] - p[0], q[1] - p[1]), at = along(p, norm(sub(q, p))); g.put(tube([[0, 0, 0], [0, .5, 0], [0, L - .3, 0], [0, L, 0]], [.28, .42, .47, .5], { seg: 28, sub: 6, cap: 'flat' }), C, { at }); g.put(cyl(.38, .1, .03), M.hole, { at: mm(at, T(0, L, 0)) }); const id = ++g.id; for (let i = 0; i < 5; i++) g.put(xf(tube([[-.1, -.26, 0], [.1, .26, 0]], .055, { seg: 8 }), mm(at, T(0, .95 + i * .5, 0), RY(90), T(0, 0, 0))), M.hole, { id, at: T(0, 0, .43) }); }
  // 油箱、儀表
  const tank = loft([sec(-1.65, 6.25, .32, .24, .2), sec(-1.0, 6.45, .74, .55, .42), sec(0, 6.8, 1.18, .88, .72, 2.1, 2.3), sec(1.1, 7.08, 1.46, 1.05, .9, 2.1, 2.3), sec(2.0, 7.15, 1.46, 1.0, .88, 2.1, 2.3), sec(2.65, 7.1, 1.14, .74, .66, 2.1, 2.3), sec(3.0, 7.05, .6, .36, .32)], 9); g.put(sides(tank, -1.8, 5.8, 3.2, 8.4), { ...a, tex: cruiserArt(P) });
  g.put(loft([sec(-.6, 7.35, .2, .1, .1), sec(.2, 7.78, .34, .14, .1), sec(1.2, 8.12, .42, .16, .1), sec(2.1, 8.12, .34, .14, .1), sec(2.6, 7.9, .2, .1, .1)]), M.chrome); g.put(xf(cyl(.46, .2, .06), mm(T(1.25, 8.3, 0), RZ(8))), M.chrome); g.put(xf(cyl(.36, .06, .02), mm(T(1.24, 8.41, 0), RZ(8))), { c: '#FFF6DE', gloss: .5 });
  // 大圓燈、輔助燈
  roundLamp(g, { p: [4.35, 7.1, 0], r: 1.06, pitch: -3, shell: M.chrome, ring: M.chrome, depth: 1.05 }); g.put(tube([[3.7, 6.0, -1.6], [3.75, 6.0, 0], [3.7, 6.0, 1.6]], .1), M.chrome); for (const s of [-1, 1]) roundLamp(g, { p: [4.05, 6.0, s * 1.55], r: .54, pitch: -3, yaw: s * 4, shell: M.chrome, ring: M.chrome, depth: 1.0 }); g.two(xf(ell(.26, .26, .26), T(3.75, 5.2, 1.5)), M.amber); g.two(tube([[3.7, 5.95, 1.45], [3.72, 5.35, 1.5]], .07), M.chrome);
  // 坐墊、靠背、馬鞍袋
  const seat = loft([sec(-1.15, 5.98, .55, .28, .3), sec(-1.75, 5.72, 1.02, .34, .4, 3), sec(-2.6, 5.62, 1.34, .4, .48, 3), sec(-3.3, 5.9, 1.3, .58, .55, 3), sec(-3.65, 6.42, 1.0, .42, .5, 3), sec(-4.5, 6.58, .95, .34, .45, 3), sec(-5.3, 6.5, .6, .22, .3)]); g.put(flat(seat, -5.8, 5, -1, 7.2), { ...HIDE, tex: seatArt() });
  { const id = ++g.id; for (let i = 0; i < 12; i++) { const x = -1.7 - i * .3, t = i / 11, w = x > -3.3 ? lerp(1.02, 1.34, smooth(-1.7, -2.6, x)) : lerp(1.28, .8, smooth(-3.3, -5, x)), y = x > -3.3 ? 5.62 + .1 * smooth(-2.2, -1.6, x) + .26 * smooth(-2.8, -3.3, x) : lerp(5.95, 6.5, smooth(-3.3, -3.9, x)); g.two(ell(.085, .085, .06), M.chrome, { id, at: T(x, y - .2, w * .985) }); } g.id = id; }
  g.two(tube([[-4.3, 5.6, 1.3], [-4.9, 7.0, 1.1], [-5.3, 8.5, .82], [-5.36, 8.75, .5]], .12), M.chrome); g.put(tube([[-5.36, 8.75, -.5], [-5.38, 8.8, 0], [-5.36, 8.75, .5]], .12), M.chrome); g.put(xf(box(.42, 1.5, 1.5, .2), mm(T(-5.0, 7.75, 0), RZ(14))), HIDE);
  { const c = [-4.45, 4.35, 2.0]; g.two(box(2.75, 1.95, 1.05, .34), HIDE2, { at: T(...c) }); g.two(xf(puff(path('M-1.45 .05Q-1.5 .95 -1.1 1.05L1.1 1.05Q1.5 .95 1.45 .05Q.7 -.42 0 -.42Q-.7 -.42 -1.45 .05Z'), .62, .3, { h: .09 }), T(...c)), HIDE); const id = ++g.id; for (const x of [-.72, .72]) { g.two(box(.3, 1.75, 1.24, .08), HIDE2, { id, at: T(c[0] + x, c[1] + .1, c[2]) }); g.two(box(.42, .34, .1, .05), M.chrome, { id: id + 1, at: T(c[0] + x, c[1] - .32, c[2] + .62) }); } for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1; g.two(ell(.07, .07, .05), M.chrome, { id: id + 2, at: T(c[0] + u * 1.2, c[1] - .22 + .35 * u * u, c[2] + .60) }); } g.id = id + 2; }
  g.put(xf(box(.3, .7, .9, .12), mm(T(rx + 3.15 * cos(rad(158)), ry + 3.35 * sin(rad(158)), 0), RZ(-22))), M.red); g.put(xf(box(.07, 1.0, 1.7, .03), mm(T(rx - 3.3, ry + .1, 0), RZ(6))), { c: '#E5322B', gloss: .5 });
  // 把手
  g.ghost = true; g.put(tube([[1.5, 8.65, -2.5], [2.2, 8.9, -1.8], [2.75, 8.8, -1.0], [2.85, 8.42, -.5], [2.85, 8.3, 0], [2.85, 8.42, .5], [2.75, 8.8, 1.0], [2.2, 8.9, 1.8], [1.5, 8.65, 2.5]], .135), M.chrome); g.two(xf(cyl(.2, .8, .05), T(2.88, 8.3, .42)), M.chrome); controls(g, { a: [1.6, 8.69, 2.4], b: [1.0, 8.45, 3.35], end: M.chrome, lever: [.36, -.02] });
  g.two(tube([[1.85, 8.85, 2.05], [2.1, 9.25, 2.9], [1.95, 9.25, 3.5]], .075), M.chrome); { const m = mm(T(1.9, 9.2, 4.0), RY(0), RZ(-90)); g.two(lathe([[0, .22], [.3, .19], [.52, .08], [.56, -.04], [.5, -.09], [0, -.09]], { seg: 36 }), M.chrome, { at: m }); } g.ghost = false;
  g.two(box(1.7, .16, .85, .07), M.black, { at: mm(T(2.35, 2.35, 1.95), RZ(8)) }); g.two(box(1.75, .1, .92, .04), M.chrome, { at: mm(T(2.35, 2.25, 1.95), RZ(8)) });
  return { lamp: [5.3, 7.1, 0], hip: [-2.35, 6.2], hand: [1.3, 8.67, 2.9], foot: [2.15, 2.88, 1.92], knee: [.95, 5.5, 2.2], neck: [-1.95, 8.8], head: [-1.4, 11.1], elbow: -.55 };
}
const discMesh2 = r => { const n = 48, o = Array.from({ length: n }, (_, i) => [r * cos(i / n * 2 * PI), r * sin(i / n * 2 * PI)]); return extrude(o, -.04, .04, .02, 1); };
let badges = {}; const badge = P => badges[P[0]] ||= paint(256, 256, g => { g.fillStyle = P[0] === '#F4F7FA' ? '#2E7FE6' : P[0]; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 98, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.font = '900 62px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3275', 128, 134); });
const cruiserArt = P => arts['c' + P[0]] ||= paint(1200, 1248, (g, W, H2) => { const H = H2 / 2; for (const s of [1, -1]) { g.setTransform(W / 5, 0, 0, -H / 2.6, 1.8 * W / 5, 8.4 * H / 2.6 + (s < 0 ? H : 0)); const w = P[0] === '#F4F7FA' ? '#2E7FE6' : '#FFF4DE', d = new Path2D('M3.2 7.15Q2.0 7.45 1.0 7.05Q0 6.65 -1.8 6.2L-1.8 5.6L3.2 5.6Z'); g.fillStyle = w; g.fill(d); g.strokeStyle = '#E0A52E'; g.lineWidth = .07; g.stroke(d); g.lineWidth = .035; g.stroke(new Path2D('M3.2 7.32Q2.0 7.62 .95 7.22Q0 6.84 -1.8 6.38'));
  g.save(); g.translate(1.3, 6.88); g.scale(s, -1); g.fillStyle = P[0] === '#F4F7FA' ? '#FFFFFF' : P[1]; g.font = 'italic 900 .56px Georgia, serif'; g.textAlign = 'center'; g.fillText('3275', 0, .22); g.restore(); } });
let seats; const seatArt = () => seats ||= paint(960, 440, (g, W, H) => { g.setTransform(W / 4.8, 0, 0, -H / 2.2, 5.8 * W / 4.8, 7.2 * H / 2.2); for (let i = 0; i < 14; i++) { const x = -1.55 - i * .27; g.strokeStyle = 'rgba(70,30,12,.75)'; g.lineWidth = .05; g.beginPath(); g.moveTo(x, 5.62); g.lineTo(x - .08, 7.4); g.stroke(); g.strokeStyle = 'rgba(255,200,150,.35)'; g.lineWidth = .03; g.beginPath(); g.moveTo(x + .05, 5.62); g.lineTo(x - .03, 7.4); g.stroke(); } });

/* ---------- 踏板（大型速克達） ---------- */
export function scooter(g, P) {
  const a = paintMat(P), b = dkMat(P), white = P[0] === '#F4F7FA', two = { c: white ? '#2E7FE6' : '#F4F7FA', gloss: 1 }, ax = [5.4, 2.6], rx = -4.95, ry = 2.6, top = [3.75, 7.0], z = .95, DK = { c: '#343D48', gloss: .55 };
  wheel(g, { x: ax[0], y: 2.6, R: 2.6, w: 1.6, kind: 'cast', tyre: 'scoot', tape: a, dz: [.74, -.74], disc: 1.25, rot: 10 }); wheel(g, { x: rx, y: ry, R: 2.6, w: 2.05, kind: 'cast', tyre: 'scoot', tape: a, dz: [.95], disc: .95, rot: 25 });
  fork(g, { top, axle: ax, z, usd: false, low: M.dark, r: .27, cut: .44 }); for (const s of [1, -1]) caliper(g, { x: ax[0], y: 2.6, r: 1.1, ang: 158, z: s * 1.0, mat: M.gold, s: .85 });
  g.put(fender({ x: ax[0], y: 2.6, R: 2.72, w: 1.95, a0: 46, a1: 150, taper: [.45, .7], side: .4, crown: .24 }), a);
  // 前車頭
  const N = loftF([[1.7, 6.7, 1.42, 1.25, 1.9, 2.8, 2.6], [2.6, 6.8, 1.68, 1.35, 2.1, 2.8, 2.6], [3.6, 6.8, 1.64, 1.22, 1.75, 2.7, 2.5], [4.5, 6.72, 1.5, 1.0, 1.42, 2.7, 2.5], [5.15, 6.6, 1.18, .74, 1.0, 2.6, 2.4], [5.55, 6.5, .78, .46, .62, 2.4], [5.75, 6.45, .4, .22, .32, 2.2]]); g.put(nose(solid(N, .085), -1.9, 4.4, 1.9, 8.4), { ...a, tex: scootFace(P), glow: 1 });
  g.put(puff(path('M1.5 7.0L2.9 6.6L3.35 5.3L3.0 3.6L2.4 2.5L1.7 2.35L1.25 2.9L1.45 4.6Z'), 1.52, .7, { h: .1 }), a); g.put(puff(path('M1.0 6.9L1.75 7.1L1.65 4.4L1.35 3.0L.85 3.2L1.1 4.8Z'), 1.36, .5, { h: .1 }), DK);
  g.two(puff(path('M2.35 6.1L3.6 6.5L3.5 6.15L2.4 5.7Z'), .06, .12, { h: .05, z0: 1.72 }), M.black); g.two(puff(path('M2.3 5.4L3.3 5.75L3.2 5.45L2.3 5.05Z'), .06, .12, { h: .05, z0: 1.64 }), M.black);
  // 踏板、中柱
  g.put(puff(path('M2.1 2.6L1.9 3.2L-1.5 3.3L-2.0 2.9L-1.6 2.2L1.7 2.1Z'), 1.88, .5, { h: .1 }), DK); g.put(puff(path('M2.72 2.5L-1.7 2.5L-2.35 2.9L-1.6 1.72L1.7 1.6Q2.5 1.72 2.72 2.5Z'), 2.04, .4, { h: .08 }), { ...a, soft: .3 }, { crease: 85 }); g.put(puff(path('M2.0 3.1L1.7 5.6Q.9 4.7 .1 4.55Q-.8 4.6 -1.3 5.6L-1.7 3.1Z'), .74, .5, { h: .1 }), DK); g.put(puff(path('M1.6 4.9Q.8 4.35 .1 4.3Q-.6 4.35 -1.1 4.9L-1.0 5.15Q-.6 4.75 .1 4.7Q.8 4.75 1.4 5.4Z'), .80, .2, { h: .08 }), a);
  g.two(box(2.5, .1, .78, .04), M.grip, { at: T(.45, 3.32, 1.36) }); { const id = ++g.id; for (let i = 0; i < 7; i++) g.two(box(.1, .08, .7, .03), M.alu, { id, at: T(-.55 + i * .33, 3.4, 1.36) }); }
  // 坐墊、車身
  const RB = puff(path('M-.75 3.4L-1.0 5.4L-1.7 5.75L-3.0 5.95L-4.3 6.45L-6.0 7.35L-6.7 7.3L-6.0 6.2L-4.6 5.3L-3.3 4.65L-2.3 3.4Z'), (x, y) => lerp(1.5, .62, smooth(-3.2, -6.5, x)) + .12 * smooth(4.4, 5.2, y + x * .2), .7, { h: .09 }); g.put(flat(RB, -6.9, 3, -.5, 7.8), { ...a, tex: scootSide(P) });
  g.put(puff(path('M-1.4 3.2L-2.2 4.4L-3.8 5.1L-5.0 5.4L-5.4 4.9L-4.2 4.3L-3.0 3.4Z'), 1.18, .4, { h: .1 }), DK);
  g.put(loft([sec(-.62, 5.62, .25, .12, .14), sec(-.8, 5.68, .62, .24, .3), sec(-1.5, 5.92, 1.14, .36, .5, 3), sec(-2.5, 6.0, 1.38, .4, .5, 3), sec(-3.2, 6.3, 1.34, .62, .55, 3), sec(-3.55, 6.86, 1.14, .42, .5, 3), sec(-4.6, 7.12, 1.06, .36, .45, 3), sec(-5.5, 7.28, .7, .26, .3)]), M.seat); g.two(tube([[-.95, 5.75, .72], [-1.6, 5.86, 1.18], [-2.5, 5.9, 1.41], [-3.2, 6.15, 1.38], [-3.6, 6.7, 1.18], [-4.6, 7.0, 1.09], [-5.4, 7.2, .76]], .045), { ...a, line: .3 });
  g.two(tube([[-3.9, 7.0, 1.22], [-4.4, 7.5, 1.32], [-5.7, 7.85, 1.0], [-6.2, 7.75, .5]], .13), M.alu); g.put(tube([[-6.2, 7.75, -.5], [-6.3, 7.74, 0], [-6.2, 7.75, .5]], .13), M.alu); g.put(xf(box(.36, .3, 1.0, .1), mm(T(-6.55, 7.18, 0), RZ(-20))), M.red);
  g.put(pipe([[-5.6, 6.2, 0], [-6.4, 5.4, 0], [-6.75, 4.7, 0]], .13), M.black); g.put(xf(box(.07, 1.0, 1.7, .03), mm(T(-6.85, 4.4, 0), RZ(18))), { c: '#E5322B', gloss: .5 }); signal(g, { p: [-5.9, 5.85, .1], l: .7, face: [-1, 0, 0] }); g.put(fender({ x: rx, y: ry, R: 2.74, w: 2.2, a0: 65, a1: 160, taper: [.6, .6] }), M.black);
  // 引擎、排氣管
  g.put(box(3.4, 1.3, 1.9, .3), M.grey, { at: mm(T(-2.9, 2.55, 0), RZ(-3)) }); g.two(cz(-1.8, 2.7, 1.0, .72, .5, .14), M.dark); g.two(cz(-1.8, 2.7, 1.27, .44, .08, .03), M.alu); bolts(g, around(-1.8, 2.7, .58, 7, 10), 1.26, .065); g.two(cz(rx, ry, 1.45, .26, .5, .05), M.steel);
  g.put(pipe([[-.8, 1.75, .5], [-1.4, 1.65, 1.1], [-2.0, 1.85, 1.65]], .26), M.bronze); { const at = along([-3.75, 2.55, 2.02], norm([-2.9, .62, .1])); g.put(tube([[0, -1.8, 0], [0, -1.3, 0], [0, 1.3, 0], [0, 1.65, 0]], [[.3, .34], [.46, .66], [.48, .70], [.34, .52]], { seg: 28, e: 2.8, sub: 6, cap: 'flat' }), M.black, { at }); g.put(tube([[0, -.95, .06], [0, .85, .06]], [[.47, .5], [.48, .52]], { seg: 26, e: 3.2, cap: 'flat' }), M.steel, { at }); g.put(cyl(.24, .3, .04), M.steel, { at: mm(at, T(0, 1.75, .1)) }); g.put(cyl(.17, .06, .02), M.hole, { at: mm(at, T(0, 1.91, .1)) }); }
  // 風鏡、把手、後照鏡
  g.ghost = true; g.put(sheet([[4.55, 7.62, .92, .55], [4.45, 8.1, 1.12, .62], [4.18, 8.7, 1.14, .62], [3.85, 9.2, .96, .5], [3.68, 9.42, .7, .3]]), GLASS);
  g.put(loft([sec(1.9, 8.35, .5, .22, .3), sec(2.4, 8.45, .85, .32, .4, 3), sec(3.0, 8.4, .8, .3, .45, 3), sec(3.4, 8.25, .5, .2, .3)]), DK); g.put(xf(box(.1, .52, 1.0, .05), mm(T(2.05, 8.72, 0), RZ(35))), { c: '#58C7F2', emis: .5, gloss: .5 }); g.two(tube([[2.5, 8.45, .7], [2.35, 8.55, 1.3]], .14), M.dark); controls(g, { a: [2.32, 8.56, 1.35], b: [1.98, 8.46, 2.42], cup: false });
  g.two(tube([[3.75, 7.75, 1.25], [3.85, 8.1, 1.7], [3.75, 8.25, 2.0]], .085), M.black); g.two(xf(ell(.24, .30, .74), mm(T(3.7, 8.42, 2.55), RX(-12), RY(10))), a); g.two(xf(ell(.12, .24, .62), mm(T(3.54, 8.42, 2.52), RX(-12), RY(10))), { c: '#BFE4F6', gloss: 1, metal: .6 }); g.ghost = false;
  return { lamp: [5.35, 6.85, .8], hip: [-2.25, 6.75], hand: [2.15, 8.6, 1.88], foot: [1.0, 3.86, 1.36], knee: [.55, 6.05, 1.62], neck: [-1.55, 9.35], head: [-.9, 11.55], elbow: -.55 };
}
const scootFace = P => arts['m' + P[0]] ||= paint(1216, 1280, (g, W, H) => { g.setTransform(W / 3.8, 0, 0, -H / 4, W / 2, 8.4 * H / 4); const w = P[0] === '#F4F7FA' ? '#2E7FE6' : '#F1F4F7', F = (d, c, k) => { g.fillStyle = c; g.fill(new Path2D(d)); if (k) { g.strokeStyle = '#141A22'; g.lineWidth = k; g.stroke(new Path2D(d)); } };
  F('M0 6.95L.5 7.25L.62 8.5L-.62 8.5L-.5 7.25Z', '#222A34'); face2(g, () => { F('M.14 6.40L.50 7.02Q.94 7.50 1.66 7.62L1.80 7.24Q1.70 6.72 1.24 6.42Q.74 6.12 .16 6.14Z', '#151B23', .03); F('M.26 6.52L.58 7.02Q.98 7.42 1.64 7.53L1.70 7.34Q1.10 7.22 .76 6.86L.48 6.42Z', '#FFFFFF'); for (const [x, y, r] of [[.86, 6.58, .17], [1.28, 6.86, .17]]) { g.fillStyle = '#9ADCF7'; g.beginPath(); g.ellipse(x, y, r + .05, r + .05, 0, 0, 7); g.fill(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(x, y, r, r, 0, 0, 7); g.fill(); } F('M.55 5.86L1.35 6.14L1.42 5.74L.75 5.36Z', '#222A34', .02); });
  F('M-.44 6.02L.44 6.02L.3 5.55L-.3 5.55Z', '#151B23', .02); F('M-.09 6.92L.09 6.92L.05 6.12L-.05 6.12Z', w); });
const scootSide = P => arts['o' + P[0]] ||= paint(1280, 960, (g, W, H) => { g.setTransform(W / 6.4, 0, 0, -H / 4.8, 6.9 * W / 6.4, 7.8 * H / 4.8); const w = P[0] === '#F4F7FA' ? '#2E7FE6' : '#F7F9FB'; g.fillStyle = w; g.fill(new Path2D('M-.9 4.7L-3.4 5.35L-6.4 7.15L-6.3 6.85L-3.4 4.95L-1.0 4.25Z')); g.fillStyle = P[1]; g.fill(new Path2D('M-1.0 4.18L-3.4 4.86L-6.2 6.7L-5.6 5.6L-3.2 4.2L-1.4 3.2Z')); });
export const BIKES = { naked, adv, sport, cruiser, scooter };
