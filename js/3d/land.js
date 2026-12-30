// 立體路線地圖：真實地形加上當天的路線。一指轉、兩指放大和移動，也能沿路騎一遍。有動才畫，停著不耗電
import { h, s, icon, along, store, hm, now, dateIn, epochOf, md, addDays } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import { mul4, look, program } from './show.js';
import { lookAt, blend, paper, clockOf, forecast, clock, CLOUD_VS, CLOUD_FS } from './sky.js';

const { sin, cos, tan, abs, min, max, hypot, round, floor, exp, PI, sqrt, atan2 } = Math, rad = PI / 180;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2), wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
const num = v => round(v).toLocaleString();

/* ---------- 地形 ---------- */
let maps; const pics = new Map();
const index = () => maps ||= fetch('land/index.json').then(r => (r.ok ? r.json() : {})).catch(e => { maps = null; throw e; });
async function ground(pts) {   // 哪一張地形圖蓋得到這條路線
  for (const [name, m] of Object.entries(await index())) {
    const N = 256 * 2 ** m.z, px = (la, lo) => { const q = sin(la * rad); return [(lo + 180) / 360 * N - m.x, (.5 - Math.log((1 + q) / (1 - q)) / (4 * PI)) * N - m.y]; };
    if (!pts.every(p => { const [x, y] = px(p[0], p[1]); return x > 2 && y > 2 && x < m.w - 2 && y < m.h - 2; })) continue;
    if (!pics.has(name)) pics.set(name, fetch(`land/${name}.webp`).then(r => { if (!r.ok) throw new Error('land'); return r.blob(); }).then(b => createImageBitmap(b)).catch(e => { pics.delete(name); throw e; }));
    return { ...m, px, ll: (x, y) => [Math.atan(Math.sinh(PI * (1 - 2 * (y + m.y) / N))) / rad, (x + m.x) / N * 360 - 180], img: await pics.get(name), mpp: 40075016.7 * cos(pts[0][0] * rad) / N };
  }
  throw new Error('none');
}
function blur(a, w, hh, r) {   // 橫直各平均一次
  const b = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let y = 0; y < hh; y++) { const o = y * w; let t = a[o] * r; for (let x = 0; x < r; x++) t += a[o + min(x, w - 1)]; for (let x = 0; x < w; x++) { t += a[o + min(x + r, w - 1)]; b[o + x] = t * k; t -= a[o + max(x - r, 0)]; } }
  const t = new Float32Array(w); for (let x = 0; x < w; x++) t[x] = b[x] * r; for (let y = 0; y < r; y++) { const o = min(y, hh - 1) * w; for (let x = 0; x < w; x++) t[x] += b[o + x]; }
  for (let y = 0; y < hh; y++) { const p = min(y + r, hh - 1) * w, q = max(y - r, 0) * w, o = y * w; for (let x = 0; x < w; x++) { t[x] += b[p + x]; a[o + x] = t[x] * k; t[x] -= b[q + x]; } }
  return a;
}
function relief(g, x0, y0, w, hh) {   // 裁出要用的範圍，算好高度、海岸、明暗
  const c = Object.assign(document.createElement('canvas'), { width: w, height: hh }), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(g.img, -x0, -y0); const d = q.getImageData(0, 0, w, hh).data, n = w * hh;
  const lut = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2 * g.top), H = new Float32Array(n), M = new Float32Array(n); let high = 0;
  for (let i = 0; i < n; i++) { const v = d[i * 4]; H[i] = lut[v]; M[i] = v ? 1 : 0; if (H[i] > high) high = H[i]; }
  const unit = 2 / max(w, hh), ex = clamp(round(.23 / (high / g.mpp * unit) * 2) / 2, 1, 9), k = ex / g.mpp;   // 山高放大幾倍：最高的山大約是地圖長邊的一成
  const far = blur(M.slice(), w, hh, 7), Y = blur(H, w, hh, 1); for (let i = 0; i < n; i++) Y[i] *= k; blur(M, w, hh, 1);
  const wide = blur(Y.slice(), w, hh, 8), sh = new Float32Array(n), kx = .95, drop = hypot(kx, 1) * tan(36 * rad), tone = new Uint8Array(n * 4), geo = new Float32Array(n * 2);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = -1e3;
    if (y) { const u = x - kx, a = floor(u), f = u - a, p = (y - 1) * w; if (a >= 0) { const j = p + a, l = j + (a < w - 1 ? 1 : 0); v = max(mix(sh[j], sh[l], f), mix(Y[j], Y[l], f)) - drop; } } sh[i] = v;
    const gx = (Y[i + (x < w - 1 ? 1 : 0)] - Y[i - (x ? 1 : 0)]) / 2, gz = (Y[i + (y < hh - 1 ? w : 0)] - Y[i - (y ? w : 0)]) / 2, l = 1 / hypot(gx, 1, gz), o = i * 4;
    tone[o] = 127.5 - gx * l * 127.5; tone[o + 1] = 127.5 - gz * l * 127.5; tone[o + 2] = 255 * (M[i] > .5 ? clamp(1 - (wide[i] - Y[i]) * .16, 0, 1) : clamp(far[i] * 1.9, 0, 1)); tone[o + 3] = 255 * (1 - clamp((v - Y[i]) / 1.6, 0, 1));
    geo[i * 2] = Y[i] * unit; geo[i * 2 + 1] = M[i];
  }
  return { w, h: hh, unit, ex, geo, tone, metre: 1 / (k * unit) };
}

/* ---------- 畫法 ---------- */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 VP; uniform vec2 B; uniform float rr, rise, base;
float box(vec2 p) { vec2 d = abs(p) - B + rr; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - rr; }
`;
const LAND_VS = HEAD + `uniform sampler2D geo; uniform ivec2 G; uniform vec4 Sd; out vec2 u; out vec3 P; out float sd;
void main() { u = vec2(gl_VertexID % G.x, gl_VertexID / G.x) / vec2(G - 1); P = vec3((u.x * 2. - 1.) * B.x, textureLod(geo, u, 0.).r * rise, (u.y * 2. - 1.) * B.y); gl_Position = VP * vec4(P, 1.); sd = 1.;
  if (Sd.w > 0.) { float t = .008; for (int i = 0; i < 20; i++) { vec3 q = P + Sd.xyz * t; if (q.y > .5 || abs(q.x) > B.x || abs(q.z) > B.y) break; sd = min(sd, 1. - smoothstep(-.1 * t, .12 * t + .002, textureLod(geo, q.xz / B * .5 + .5, 0.).r * rise - q.y)); t *= 1.24; } }   // 往太陽看，被山擋住就是陰影
}`;
const LAND_FS = HEAD + `uniform sampler2D geo, tone; uniform float metre, wave, dim, night, live; uniform vec3 Ld, Lc, La, Ls, eye; in vec2 u; in vec3 P; in float sd; out vec4 o;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
float fog(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + 1.), f.x), f.y); }
const vec3 C[8] = vec3[8](vec3(.74, .91, .60), vec3(.56, .83, .52), vec3(.36, .72, .47), vec3(.30, .62, .42), vec3(.55, .69, .40), vec3(.86, .74, .43), vec3(.85, .58, .34), vec3(.69, .41, .28));
const float M[8] = float[8](0., 250., 750., 1400., 2000., 2600., 3200., 3900.);
vec3 ramp(float m) { vec3 c = C[0]; for (int i = 1; i < 8; i++) c = mix(c, C[i], clamp((m - M[i - 1]) / (M[i] - M[i - 1]), 0., 1.)); return c; }
void main() {
  if (box(P.xz) > 0.) discard;
  vec2 g = texture(geo, u).rg; vec4 t = texture(tone, u); vec3 c; float w = fwidth(g.g) * .8 + .004, land = smoothstep(.5 - w, .5 + w, g.g);
  if (land > 0.) {
    float m = g.r * metre, q = m / 250., f = fract(q), e = fwidth(q); vec3 N = vec3(t.r * 2. - 1., 0., t.g * 2. - 1.); N.y = sqrt(max(1. - dot(N, N), 0.));
    c = ramp(mix(m, (floor(q) + smoothstep(.3, .7, f)) * 250., .55)); float l = smoothstep(.08, .82, dot(N, Ld)) * mix(.25, 1., mix(t.a, sd, live));
    c *= mix(La, Lc, l) * mix(.70, 1.03, t.b); c = mix(c, c * .74, smoothstep(1.6, .4, abs(f - .5) / max(e, 1e-5)) * smoothstep(.34, .12, e) * .55);   // 等高線，每 250 公尺一條
    c = mix(c, vec3(1., .95, .78) * Ls, smoothstep(.80, .56, g.g) * .75);   // 沙灘
    if (night > .02) {   // 平地的燈火
      vec2 p = P.xz * wave * 8., i = floor(p); float town = smoothstep(.40, .78, fog(P.xz * 7.) * .6 + fog(P.xz * 19.) * .5) * smoothstep(500., 30., m) * smoothstep(.90, .99, N.y) * smoothstep(.55, .9, g.g);
      c += night * town * vec3(.26, .17, .08); c += night * vec3(1., .74, .38) * step(1. - town * .62, rnd(i)) * smoothstep(.36, .10, length(fract(p) - .5 - .5 * (vec2(rnd(i + 7.), rnd(i + 13.)) - .5))) * (.35 + .9 * rnd(i + 3.));
    }
  }
  vec3 s = mix(vec3(.20, .60, .86), vec3(.52, .86, .93), smoothstep(.0, .75, t.b)); s = mix(s, vec3(1.), smoothstep(.10, .2, g.g) * smoothstep(.5, .36, g.g) * .85);   // 近岸淺色、白浪
  vec2 p = P.xz * wave, i = floor(p); p = fract(p) - .5; p.x += (fract(sin(dot(i, vec2(12.9, 78.2))) * 43758.5) - .5) * .4; float fw = fwidth(P.x * wave), k = step(.55, fract(sin(dot(i, vec2(39.3, 11.1))) * 24634.6));
  s = mix(s, vec3(.80, .95, 1.), k * (1. - smoothstep(.0, .3, t.b)) * smoothstep(.028 + fw, .028, abs(p.y + .05 * cos(p.x * 21.))) * smoothstep(.3, .27, abs(p.x)) * smoothstep(.12, .03, fw) * .8);
  s *= Ls; if (live > 0.) s += Lc * live * pow(max(dot(vec3(-Ld.x, Ld.y, -Ld.z), normalize(eye - P)), 0.), 7.) * (.10 + .75 * step(.64, fog(P.xz * wave * vec2(5., 15.)))) * (1. - night * .6);   // 太陽在海上的反光
  o = vec4((land < 1. ? mix(s, c, land) : c) * dim, 1.);
}`;
const SIDE_VS = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec2 b; uniform sampler2D geo; out vec3 P; out vec2 N; out float k, sea, top;
void main() { vec2 g = textureLod(geo, a.xy / B * .5 + .5, 0.).rg; top = g.r * rise; sea = g.g; P = vec3(a.x, a.z > .5 ? top : base, a.y); N = b; k = a.w; gl_Position = VP * vec4(P, 1.); }`;
const SIDE_FS = HEAD + `in vec3 P; in vec2 N; in float k, sea, top; uniform float dim; uniform vec3 Ls; out vec4 o;
void main() {
  float y = P.y / -base, l = .80 + .24 * dot(N, vec2(-.69, -.72)), j = .05 * sin(k * 17.) + .03 * sin(k * 41. + 1.); vec3 c = vec3(.76, .52, .34);
  c = mix(c, vec3(.66, .43, .28), step(y + j, -.38)); c = mix(c, vec3(.55, .35, .24), step(y - j * .8, -.70)); if (P.y > top - .012 && sea > .5) c = vec3(.42, .62, .33);   // 表層是草
  if (sea < .5 && y > -.30 + j * .4) c = mix(vec3(.30, .70, .91), vec3(.16, .48, .76), clamp(-y / .3, 0., 1.)); o = vec4(c * l * dim * Ls, 1.);
}`;
const SHADE_VS = HEAD + `out vec2 p; void main() { p = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * (B + .7); gl_Position = VP * vec4(p.x, base, p.y, 1.); }`;
const SHADE_FS = HEAD + `in vec2 p; out vec4 o; void main() { float a = .40 * pow(smoothstep(.42, -.10, box(p - vec2(.07, .09))), 1.6); o = vec4(vec3(.05, .12, .22) * a, a); }`;
const FULL_VS = HEAD + `out vec2 u; void main() { u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(u * 2. - 1., 0., 1.); }`;
const INK_FS = HEAD + `in vec2 u; uniform sampler2D C, D; uniform vec2 px; uniform vec3 cam; out vec4 o;   // 山稜和邊緣描線
void main() {
  vec4 c = texture(C, u); float d = texture(D, u).r, z = cam.x * cam.y / (cam.y - d * (cam.y - cam.x)), e = 0.;
  for (int i = 0; i < 4; i++) { float a = float(i) * .7854; vec2 q = vec2(cos(a), sin(a)) * px; e = max(e, 2. * d - texture(D, u + q).r - texture(D, u - q).r); }
  e *= z * z * (cam.y - cam.x) / (cam.x * cam.y); float t = cam.z; o = mix(c, vec4(.10, .16, .21, 1.), smoothstep(t, t * 3., e) * .86);
}`;
const ROAD_VS = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 V; uniform float wide, lift; out vec2 q, s; flat out vec4 e, f, h; flat out float L;
void main() {
  h = vec4(a.xz, b.xz); vec4 A = VP * vec4(a.x, a.y * rise + lift, a.z, 1.), Z = VP * vec4(b.x, b.y * rise + lift, b.z, 1.); if (min(A.w, Z.w) < .02) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 p = A.xy / A.w * V * .5, r = Z.xy / Z.w * V * .5, d = r - p; L = length(d); vec2 t = L > 1e-3 ? d / L : vec2(1., 0.); float w = wide + 1.5, y = float(gl_VertexID & 1) * 2. - 1., x = float(gl_VertexID >> 1);
  q = vec2(x * L + (x * 2. - 1.) * w, y * w); s = vec2(a.w, b.w); e = vec4(p, r) / V.xyxy + .5; f = vec4(A.z / A.w, Z.z / Z.w, 1. / A.w, 1. / Z.w); gl_Position = vec4((p + t * q.x + vec2(-t.y, t.x) * q.y) / V * 2., 0., 1.);
}`;
const ROAD_FS = HEAD + `in vec2 q, s; flat in vec4 e, f, h; flat in float L; uniform sampler2D D; uniform vec3 cam; uniform float wide, dash, gone, tol; uniform vec4 ink, done; uniform int kind; out vec4 o;
void main() {
  float k = L > 1e-3 ? clamp(q.x / L, 0., 1.) : 0., a = smoothstep(wide + .7, wide - .7, length(q - vec2(k * L, 0.))), km = mix(s.x, s.y, k); if (a <= 0. || box(mix(h.xy, h.zw, k)) > 0.) discard;
  float d = mix(f.x, f.y, k) * .5 + .5, z = 1. / mix(f.z, f.w, k), b = (d - texture(D, mix(e.xy, e.zw, k)).r) * z * z * (cam.y - cam.x) / (cam.x * cam.y), hid = smoothstep(tol, tol * 2., b), t = abs(fract(km / dash) - .5) * 2.;   // 被山擋住多少
  if (kind == 0) a *= hid * smoothstep(.42, .30, t) * .85; else a *= 1. - hid; if (kind == 2) a *= smoothstep(.44, .52, t);
  vec4 c = km < gone ? done : ink; o = vec4(c.rgb, 1.) * a * c.a;
}`;

/* ---------- 地圖 ---------- */
export async function mount(el, trip, day, { onPick, onLocate, onMates, onCrew, onTurn, sticker, sheet, film }) {   // film：做影片用，不放按鈕
  const g = await ground(day.path); if (!el.isConnected) return null;
  const room = [el.clientWidth || 375, max((el.clientHeight || 600) - 236, 200)], shape = clamp(room[0] / room[1] * .74, .62, 1.35);
  const at = day.path.map(p => g.px(p[0], p[1])); let a = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of at) a = [min(a[0], x), min(a[1], y), max(a[2], x), max(a[3], y)];
  { let w = a[2] - a[0], q = a[3] - a[1]; const m = max(16, max(w, q) * .09); w = max(w + 2 * m, 90); q = max(q + 2 * m, 90); w = max(w, q * shape * .9); q = max(q, w / shape * .9); const cx = (a[0] + a[2]) / 2, cy = (a[1] + a[3]) / 2; w = min(w, g.w); q = min(q, g.h); const x = clamp(cx - w / 2, 0, g.w - w), y = clamp(cy - q / 2, 0, g.h - q); a = [floor(x), floor(y), round(w), round(q)]; }
  const T = relief(g, ...a), B = [T.w * T.unit / 2, T.h * T.unit / 2], base = -.115, km1 = 1000 / g.mpp * T.unit;   // km1：地圖上一公里有多長
  const world = (la, lo) => { const [x, y] = g.px(la, lo); return [(x - a[0]) * T.unit - B[0], (y - a[1]) * T.unit - B[1]]; };
  const dens = min(1.6, sqrt(120000 / (T.w * T.h))), G = [round(T.w * dens), round(T.h * dens)], net = new Float32Array(G[0] * G[1]);   // 畫面上的網格
  for (let j = 0, k = 0; j < G[1]; j++) { const v = clamp(j / (G[1] - 1) * T.h - .5, 0, T.h - 1.001), b = floor(v), q = v - b; for (let i = 0; i < G[0]; i++) { const u = clamp(i / (G[0] - 1) * T.w - .5, 0, T.w - 1.001), a = floor(u), p = u - a, n = (b * T.w + a) * 2, r = n + T.w * 2; net[k++] = mix(mix(T.geo[n], T.geo[n + 2], p), mix(T.geo[r], T.geo[r + 2], p), q); } }
  const high = (x, z) => { const u = clamp((x / B[0] + 1) / 2 * (G[0] - 1), 0, G[0] - 1.001), v = clamp((z / B[1] + 1) / 2 * (G[1] - 1), 0, G[1] - 1.001), i = floor(u), j = floor(v), p = u - i, q = v - j, n = j * G[0] + i, r = n + G[0]; return p + q <= 1 ? net[n] + (net[n + 1] - net[n]) * p + (net[r] - net[n]) * q : net[r + 1] + (net[r] - net[r + 1]) * (1 - p) + (net[n + 1] - net[r + 1]) * (1 - q); };
  const inside = (x, z) => abs(x) < B[0] && abs(z) < B[1];
  const lane = d => { const xy = d.path.map(p => world(p[0], p[1])), xs = xy.map(p => p[0]), zs = xy.map(p => p[1]), step = max(.25, d.km / 2600), out = []; for (let k = 0; ; k += step) { k = min(k, d.km); const x = along(d.cum, xs, k), z = along(d.cum, zs, k); out.push(x, high(x, z), z, k); if (k >= d.km) break; } return { xs, zs, v: new Float32Array(out) }; };
  const mine = lane(day), others = trip.days.filter(d => d !== day).map(lane), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const where = km => { const x = along(day.cum, mine.xs, km), z = along(day.cum, mine.zs, km); return [x, high(x, z), z]; };

  /* 畫布 */
  const cv = h('canvas', { tabIndex: 0, role: 'img', 'aria-label': '立體地圖，一指轉，兩指放大和移動' }), wrap3 = h('div.land', null, cv), gl = cv.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('gl');
  const make = (v, f) => { const p = program(gl, v, f); return { ...p, use: () => gl.useProgram(p.p) }; }, P = { land: make(LAND_VS, LAND_FS), side: make(SIDE_VS, SIDE_FS), shade: make(SHADE_VS, SHADE_FS), ink: make(FULL_VS, INK_FS), road: make(ROAD_VS, ROAD_FS), cloud: make(HEAD + CLOUD_VS, HEAD + CLOUD_FS) };
  const tex = (unit, fmt, w, q, f, t, data, lin) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, q, 0, f, t, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, lin], [gl.TEXTURE_MAG_FILTER, lin], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  tex(0, gl.RG16F, T.w, T.h, gl.RG, gl.FLOAT, T.geo, gl.LINEAR); tex(1, gl.RGBA8, T.w, T.h, gl.RGBA, gl.UNSIGNED_BYTE, T.tone, gl.LINEAR);
  const tri = new Uint32Array((G[0] - 1) * (G[1] - 1) * 6); { let n = 0; for (let y = 0; y < G[1] - 1; y++) for (let x = 0; x < G[0] - 1; x++) { const i = y * G[0] + x, r = i + G[0]; tri.set([i, r, i + 1, i + 1, r, r + 1], n); n += 6; } }
  const buf = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; }, vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const none = vao(() => {}), grid = vao(() => buf(gl.ELEMENT_ARRAY_BUFFER, tri)), rr = min(B[0], B[1]) * .16;
  const rim = []; { const e = [B[0] - rr, B[1] - rr], n = 14; let L = 0, o; const line = []; for (let c = 0; c < 4; c++) { const sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1; for (let i = 0; i <= n; i++) { const t = (c * 90 + i / n * 90) * rad; line.push([sx * e[0] + rr * cos(t), sz * e[1] + rr * sin(t), cos(t), sin(t)]); } } line.push(line[0]);
    const put = p => { if (o) L += hypot(p[0] - o[0], p[1] - o[1]); o = p; rim.push(p[0], p[1], 1, L, p[2], p[3], p[0], p[1], 0, L, p[2], p[3]); }; line.forEach((p, i) => { if (i) { const q = line[i - 1], m = Math.ceil(hypot(p[0] - q[0], p[1] - q[1]) / .012); for (let j = 1; j < m; j++) put(p.map((v, n) => mix(q[n], v, j / m))); } put(p); }); }
  const side = vao(() => { buf(gl.ARRAY_BUFFER, new Float32Array(rim)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16); });
  const road = v => ({ n: v.length / 4 - 1, v: vao(() => { buf(gl.ARRAY_BUFFER, v); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 16, i * 16); gl.vertexAttribDivisor(i, 1); } }) }), main = road(mine.v), rest = others.map(o => road(o.v));
  const fb = [gl.createFramebuffer(), gl.createFramebuffer()], rb = [gl.createRenderbuffer(), gl.createRenderbuffer()]; let out = [], W = 0, H = 0, D = 1, cw = 1, ch = 1;
  function alloc(w, q) {
    if (w === W && q === H) return; W = cv.width = w; H = cv.height = q; out.forEach(t => gl.deleteTexture(t));
    out = [tex(2, gl.RGBA8, w, q, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR), tex(3, gl.DEPTH_COMPONENT24, w, q, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.NEAREST)]; const k = min(4, gl.getParameter(gl.MAX_SAMPLES));
    [gl.RGBA8, gl.DEPTH_COMPONENT24].forEach((f, i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, rb[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, k, f, w, q); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb[1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb[1]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out[0], 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, out[1], 0);
  }

  /* 天色和雲雨：平常用圖面光線；選時間、騎一遍時換成那個時間的太陽 */
  const sky = { t: null, k: 0, want: 0, b: null, bg: '' }, air = { wx: null, spots: [], n: 0, state: '' }, day0 = epochOf(day.date, '00:00', trip.tz), mid = day.path[day.path.length >> 1]; let wake = 0, hands = null;
  const setSky = (ms, p) => { sky.want = ms == null ? 0 : 1; if (ms != null) { if (film && sky.k) ms = mix(sky.t, ms, .07); sky.t = ms; sky.b = lookAt(ms, ...(p || mid)); } wake = performance.now() + 9e3; kick(); };
  async function loadAir() {
    if (air.state) return; air.state = 'load'; if (film) { air.wx = { own: true, at: () => [.46, 0] }; return flocks(); } const [n, w] = g.ll(a[0], a[1]), [s0, e] = g.ll(a[0] + a[2], a[1] + a[3]);
    try { air.wx = await forecast(trip.tz, day.date, [s0, w, n, e]); } catch { air.state = ''; air.fail = true; hands?.put(); return; }
    flocks();
  }
  function flocks() {
    const r = i => { const v = sin(i * 127.1) * 43758.5; return v - floor(v); }; let i = 0; for (let z = -B[1] + .07; z < B[1]; z += .165) for (let x = -B[0] + .07; x < B[0]; x += .165) { i++; const X = clamp(x + (r(i) - .5) * .12, -B[0] * .94, B[0] * .94), Z = clamp(z + (r(i + .5) - .5) * .12, -B[1] * .94, B[1] * .94), [la, lo] = g.ll((X + B[0]) / T.unit + a[0], (Z + B[1]) / T.unit + a[1]); air.spots.push({ x: X, z: Z, la, lo, th: .30 + .62 * r(i + .2), r: .070 + .055 * r(i + .7), s: r(i + .9) * 50, y: .150 + .05 * r(i + .4) }); }
    air.state = 'ok'; if (dead) return; hands?.put(); wake = performance.now() + 9e3; kick();
  }
  const airNote = () => (air.state === 'load' ? '雲和雨載入中…' : !air.wx ? (air.fail ? '雲和雨要有網路才看得到' : '') : air.wx.own ? '雲和雨是這天的預報' : `雲和雨是今天的，${md(addDays(day.date, -15))} 起有當天預報`);
  const sea = gl.createBuffer(), flock = new Float32Array(400 * 6), cloudy = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, sea); gl.bufferData(gl.ARRAY_BUFFER, flock.byteLength, gl.DYNAMIC_DRAW); for (const [i, n, o] of [[0, 4, 0], [1, 2, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(i, 1); } });
  function breathe(s) {   // 這個時間的雲有多大、下多少雨，遠的先畫
    air.n = 0; if (!air.wx || sky.k <= 0 || (!hands && !air.wx.own)) return; const hr = (sky.t - day0) / 36e5, L = [];
    for (const p of air.spots) { const [c, r] = air.wx.at(p.la, p.lo, hr), k = clamp((c - p.th + .2) / .4, 0, 1) * sky.k * min(rise, 1); if (k > .08) L.push([p.x + .012 * sin(s * .4 + p.s), p.z, p.r * sqrt(k), p.s, clamp(r / 2.2, 0, 1), p.y]); }
    const far = p => hypot(p[0] - eye[0], p[5] - eye[1], p[1] - eye[2]); L.sort((p, q) => far(q) - far(p)); L.slice(0, 400).forEach((p, i) => flock.set(p, i * 6)); air.n = min(L.length, 400);
    gl.bindBuffer(gl.ARRAY_BUFFER, sea); gl.bufferSubData(gl.ARRAY_BUFFER, 0, flock.subarray(0, air.n * 6));
  }

  /* 鏡頭 */
  const FOV = 30, c = { az: 0, el: 52, d: 4, x: 0, z: 0, y: 0 }; let VP, eye, near, farp, rise = still ? 1 : 0, low = 220;
  const sheetH = () => { const p = el.querySelector('.ride3') || sheet; return p?.offsetHeight ? p.offsetHeight + 12 : 190; };
  function camera() {
    const e = c.el * rad, z = c.az * rad, t = [c.x, c.y * rise, c.z]; eye = [t[0] + c.d * sin(z) * cos(e), t[1] + c.d * sin(e), t[2] + c.d * cos(z) * cos(e)]; const v = look(eye, t), f = 1 / tan(FOV * rad / 2); near = max(.03, c.d - 2.6); farp = c.d + 4.2;
    VP = mul4(new Float32Array([f * ch / cw, 0, 0, 0, 0, f, 0, 0, 0, -(low - 44) / ch, -(farp + near) / (farp - near), -1, 0, 0, -2 * farp * near / (farp - near), 0]), v.m);
  }
  const spot = (x, y, z) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [(.5 + (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * .5) * cw, (.5 - (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * .5) * ch, w]; };
  const per = (d = c.d) => 2 * d * tan(FOV * rad / 2) / ch;   // 一個點等於地圖上多長
  function shiftBy(o, dx, dy) { const k = per(o.d), z = o.az * rad, u = -dx * k, v = -dy * k / max(sin(o.el * rad), .35); o.x = clamp(o.x + u * cos(z) + v * sin(z), -B[0], B[0]); o.z = clamp(o.z - u * sin(z) + v * cos(z), -B[1], B[1]); }
  function fit(pts, pad, o = {}) {   // 找一個看得到全部的位置
    const keep = { ...c }; Object.assign(c, { x: 0, z: 0, y: 0, d: 4 }, o); const r = rise; rise = 1; const box = [pad[3], pad[0], cw - pad[1], ch - pad[2]];
    for (let i = 0; i < 16; i++) {
      camera(); let a = 1e9, b = 1e9, p = -1e9, q = -1e9; for (const t of pts) { const [x, y] = spot(...t); a = min(a, x); p = max(p, x); b = min(b, y); q = max(q, y); }
      const k = max((p - a) / (box[2] - box[0]), (q - b) / (box[3] - box[1])); shiftBy(c, (box[0] + box[2] - a - p) / 2, (box[1] + box[3] - b - q) / 2); if (!o.d) c.d = clamp(c.d * mix(1, k, .85), .5, 9);
    }
    const got = { ...c }; Object.assign(c, keep); rise = r; camera(); return got;
  }
  let fly = null; const to = (o, ms = 700) => { const from = { ...c }; o = { ...from, ...o }; o.az = from.az + wrap(o.az - from.az); if (still || !ms) { Object.assign(c, o); fly = null; } else fly = { from, o, ms, t: 0 }; spin = tilt = 0; kick(); };
  const whole = o => { const p = []; for (let i = 0; i < mine.v.length; i += 4 * max(1, floor(mine.v.length / 480))) p.push([mine.v[i], mine.v[i + 1], mine.v[i + 2]]); const m = fit(p, [66, 78, low, 34], o), n = fit([-1, 1].flatMap(x => [-1, 1].flatMap(z => [[x * B[0] * .97, 0, z * B[1] * .97], [x * B[0] * .97, base, z * B[1] * .97]])), [14, -6, low, -6], o); if (m.d > n.d) return m;
    const q = fit(p, [66, 78, low, 34], { ...o, d: n.d }), most = 44 * per(n.d); return { ...n, x: clamp(q.x, n.x - most, n.x + most), z: clamp(q.z, n.z - most, n.z + most) }; };   // 整塊地圖都看得到，路線盡量不被按鈕蓋住

  /* 站點、位置、車友：貼在地圖上的貼紙 */
  const over = h('div.over3'), marks = new Set(); let n = 0;
  const mark = (node, x, z, up = 0) => { const m = { node, x, z, up, y: high(x, z) }; node.style.left = node.style.top = '0'; over.append(node); marks.add(m); return m; };
  const pins = new Map();
  for (const p of day.stops) {
    if (!p.lat) continue; const main = p.goal || p.k === 'opt', [x, z] = world(p.lat, p.lon); if (main) n++; if (!inside(x, z)) continue;
    pins.set(p, mark(h('button.pole' + (main ? '' : '.sm'), { type: 'button', title: p.n, 'aria-label': p.n, onclick: () => onPick(p) }, h(`span.pin${main ? '' : '.sm'}${p.k ? '.' + p.k : ''}`, null, main ? [A.pic(A.kindOf(p), 23), h('b', null, String(n))] : null)), x, z, main ? 2 : 1)); Object.assign(pins.get(p), { p, num: main ? n : 0 });
  }
  for (const [name, m, la, lo] of g.peaks || []) { const [x, z] = world(la, lo); if (abs(x) < B[0] * .95 && abs(z) < B[1] * .95) Object.assign(mark(h('span.peak', null, h('span', null, h('b', null, name), num(m))), x, z), { peak: true, name, alt: m }); }
  const hidden = (x, y, z, e = eye) => { const v = [e[0] - x, e[1] - y, e[2] - z], l = hypot(...v), top = 1.2; for (let t = .035; t < top; t *= 1.17) { const q = t / l, X = x + v[0] * q, Z = z + v[2] * q; if (!inside(X, Z)) return false; if (high(X, Z) * rise > y + v[1] * q + .006) return true; } return false; };
  function place(quick) {
    const pin = [], tall = []; for (const m of marks) { const [x, y, w] = spot(m.x, m.y * rise, m.z); m.sx = x; m.sy = y; m.w = w; if (m.up) pin.push(m); }
    for (const m of marks) {
      const off = m.w < near || m.sx < -40 || m.sx > cw + 40 || m.sy < -30 || m.sy > ch + 60; let show = !off && rise > .6; if (m.peak && (show = show && !pin.some(p => abs(p.sx - m.sx) < 42 && m.sy - p.sy > -46 && m.sy - p.sy < 34) && !tall.some(p => abs(p.sx - m.sx) < 52 && abs(p.sy - m.sy) < 31))) tall.push(m);   // 山名不蓋到站點，也不互相重疊
      if (m.show !== show) { m.show = show; m.node.style.visibility = show ? '' : 'hidden'; } if (!show) continue;
      m.node.style.transform = `translate(${m.sx.toFixed(1)}px,${m.sy.toFixed(1)}px)`; const z = round(400 - m.w * 40) + (m.top || 0); if (m.zi !== z) m.node.style.zIndex = m.zi = z;
      if (!quick || (tick0 + marks.size) % 3 === 0) { const b = !m.top && hidden(m.x, m.y * rise + .004, m.z); if (m.back !== b) { m.back = b; m.node.classList.toggle('back', b); } }
    }
    needle.style.transform = `rotate(${(-c.az).toFixed(1)}deg)`;
  }
  let dot = null, follow = false, crew = [], mates = [];
  function stick() {   // 車友：畫面上太近的疊成一張
    mates.forEach(m => { marks.delete(m); m.node.remove(); }); mates = []; if (!VP) return; const gs = [];
    for (const m of crew) { const [x, z] = world(m.lat, m.lon); if (!inside(x, z)) continue; const [sx, sy] = spot(x, high(x, z) * rise, z), q = gs.find(k => hypot(k.sx - sx, k.sy - sy) < 46); q ? q.who.push(m) : gs.push({ sx, sy, x, z, who: [m] }); }
    const me = dot && spot(dot.x, dot.y * rise, dot.z);   // 跟我重疊時往右挪，兩張都看得到
    for (const q of gs) { const st = sticker(q.who), side = !!me && hypot(me[0] - q.sx, me[1] - q.sy) < 46; if (side) st.classList.add('side'); const b = h('div.mate3' + (side ? '.side' : ''), { title: q.who.map(m => m.name).join('、'), onclick: () => onMates(q.who.map(m => m.id)) }, st), m = mark(b, q.x, q.z, 1); m.top = 200; mates.push(m); }
    badge.textContent = crew.length || '';
  }

  /* 畫一格 */
  const set = (p, o) => { p.use(); gl.uniformMatrix4fv(p.u('VP'), false, VP); gl.uniform2f(p.u('B'), ...B); gl.uniform1f(p.u('rr'), rr); gl.uniform1f(p.u('rise'), rise); gl.uniform1f(p.u('base'), base); for (const k in o) { const v = o[k], u = p.u(k); if (!u) continue; typeof v === 'number' ? gl.uniform1f(u, v) : v.length === 2 ? gl.uniform2f(u, ...v) : v.length === 3 ? gl.uniform3f(u, ...v) : gl.uniform4f(u, ...v); } return p; }, unit = (p, o) => { for (const k in o) { const u = p.u(k); if (u) gl.uniform1i(u, o[k]); } };
  const dark = matchMedia('(prefers-color-scheme: dark)').matches ? .93 : 1;
  function draw(q0) {
    camera(); const li = blend(sky.b, sky.k), v = D * q0, w = round(cw * v), q = round(ch * v); alloc(w, q); const cam = [near, farp, .013]; gl.viewport(0, 0, w, q);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb[0]); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(none); set(P.shade, {}); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(side); unit(set(P.side, { dim: dark, Ls: li.sea }), { geo: 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, rim.length / 6);
    gl.bindVertexArray(grid); const p = set(P.land, { metre: T.metre, wave: 2 ** round(Math.log2(1 / (per() * 58))), dim: dark, night: li.night, live: li.live, Ld: li.dir, Lc: li.sun, La: li.shade, Ls: li.sea, eye, Sd: [...li.cast, li.live] }); unit(p, { geo: 0, tone: 1 }); gl.uniform2i(p.u('G'), ...G); gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_INT, 0); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb[0]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb[1]); gl.blitFramebuffer(0, 0, w, q, 0, 0, w, q, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(none); unit(set(P.ink, { px: [1.15 * v / w, 1.15 * v / q], cam }), { C: 2, D: 3 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); breathe(tick1); if (air.n) { gl.bindVertexArray(cloudy); unit(set(P.cloud, { V: [w, q], px: q / 2 / tan(FOV * rad / 2), tint: li.sea.map((v, i) => mix(v, li.sun[i], .25)), time: tick1 }), { D: 3 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, air.n); }
    const bg = sky.k > 0 ? paper(li) : ''; if (sky.bg !== bg) { wrap3.style.background = sky.bg = bg; wrap3.style.setProperty('--stars', li.night.toFixed(2)); }
    const big = clamp(1.15 / sqrt(c.d / home.d) , 1, 1.9) * (cw > 700 ? 1.15 : 1), dash = 2 ** round(Math.log2(15 * per() / km1));
    const pass = (r, kind, wide, ink, done = ink) => { gl.bindVertexArray(r.v); unit(set(P.road, { V: [w, q], cam, wide: wide * v * big, lift: .002, dash: kind ? dash : dash / 2, gone: r === main ? gone : -1, tol: .02, ink, done }), { D: 3, kind }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.n); };
    for (const r of rest) pass(r, 1, 1.1, [1, 1, 1, .62]);
    pass(main, 0, 1.7, [1, 1, 1, 1]); pass(main, 1, 4.7, [1, 1, 1, 1]); pass(main, 1, 3.3, [.21, .27, .33, 1], [.96, .55, .10, 1]); pass(main, 2, .62, [1, .84, .37, 1], [1, .96, .80, 1]);
  }

  /* 動畫：有事才跑 */
  let raf = 0, last = 0, spin = 0, tilt = 0, dead = false, gear = 1, best = 1, easy = 0, slow = 16, tick0 = 0, tick1 = 0, gone = -1, home = { d: 4 }, up = null, ride = null; const pts = new Map();
  function kick() { if (!raf && !dead) { last = 0; raf = requestAnimationFrame(step); } }
  function step(t) {
    raf = -1; if (dead) return; if (!cv.isConnected) return destroy(); const dt = last ? min(t - last, 70) : 16; let busy = pts.size > 0 || !!film; tick0++; tick1 += dt / 1000;
    if (last) {   // 畫得慢就先畫小張一點，跟得上再加回來；停下來一定畫最清楚的
      slow = mix(slow, min(t - last, 55), .06); if (slow > 29 && gear > .5) { if (easy < 0) best = gear * .8; gear = max(.5, gear * .8); slow = 19; easy = 0; } else if (slow < 19.5 && gear < best) { if (++easy > 80) { gear = min(best, gear / .8); easy = -240; } } else if (easy < 0) easy++;
    } last = t;
    if (up != null) { up += dt / 1150; const k = min(up, 1); rise = 1 - (1 - k) ** 3 * cos(k * 7); if (up >= 1) { rise = 1; up = null; } busy = true; }   // 山從平地長出來
    if (fly) { fly.t += dt / fly.ms; const k = ease(min(fly.t, 1)); for (const i in fly.o) if (i !== 'y') c[i] = i === 'd' ? fly.from.d * (fly.o.d / fly.from.d) ** k : mix(fly.from[i], fly.o[i], k); if (fly.t >= 1) fly = null; busy = true; }
    else if (!pts.size && (abs(spin) > .004 || abs(tilt) > .004)) { c.az += spin * dt; c.el = clamp(c.el + tilt * dt, 16, 88); spin *= .9955 ** dt; tilt *= .990 ** dt; busy = true; } else if (!pts.size) spin = tilt = 0;
    if (ride) busy = ride.step(dt) || busy; if (hands?.step(dt)) busy = true; if (sky.k !== sky.want) { sky.k = clamp(sky.k + (sky.want ? dt : -dt) / 700, 0, 1); busy = true; } if (sky.k > 0 && air.n && t < wake) busy = true;   // 雲會飄、雨會下，沒人碰就停
    const y = high(c.x, c.z); if (abs(y - c.y) > .0015) { c.y = mix(c.y, y, 1 - exp(-dt / 160)); busy = true; } if (!film?.wait) draw(busy && !film ? gear : 1); place(busy); ride?.draw(); film?.frame(dt);
    raf = 0; if (busy) raf = requestAnimationFrame(step); else { last = 0; if (crew.length) stick(), place(); }
  }

  /* 手勢 */
  const grab = () => { if (tip) { store.set('landtip', 1); tip.remove(); tip = null; } follow = false; fly = null; wake = performance.now() + 9e3; }, two = () => { const [p, q] = [...pts.values()]; return { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, l: hypot(p[0] - q[0], p[1] - q[1]), a: atan2(q[1] - p[1], q[0] - p[0]) }; };
  const zoom = k => { const o = ride?.on ? ride : c; if (o === ride) ride.far = clamp(ride.far * k, .25, 3); c.d = clamp(c.d * k, max(.16, 14 * T.unit), home.d * 1.35); }; let tap = 0;
  wrap3.onpointerdown = e => { if (e.button && e.button !== 2) return; pts.set(e.pointerId, [e.clientX, e.clientY, e.timeStamp, e.clientX, e.clientY, 0]); spin = tilt = 0; if (pts.size > 1) for (const [i, p] of pts) { p[5] = 1; try { wrap3.setPointerCapture(i); } catch { /* 已經放開 */ } } };
  wrap3.onpointermove = e => {
    const p = pts.get(e.pointerId); if (!p) return; if (!p[5]) { if (hypot(e.clientX - p[3], e.clientY - p[4]) < 6) return; p[5] = 1; p[0] = e.clientX; p[1] = e.clientY; wrap3.setPointerCapture(e.pointerId); }
    grab(); const b = pts.size === 2 ? two() : null, dx = e.clientX - p[0], dy = e.clientY - p[1], dt = max(e.timeStamp - p[2], 1); p[0] = e.clientX; p[1] = e.clientY; p[2] = e.timeStamp;
    if (b) { const q = two(); if (b.l > 20) zoom(b.l / max(q.l, 20)); c.az += wrap((q.a - b.a) / rad); shiftBy(c, q.x - b.x, q.y - b.y); }
    else if (pts.size === 1) { if (e.buttons === 2 || e.shiftKey) shiftBy(c, dx, dy); else { if (ride) { ride.off -= dx * .36; ride.free = true; } c.az -= dx * .36; c.el = clamp(c.el + dy * .26, 16, 88); spin = spin * .5 - dx * .36 / dt * .5; tilt = tilt * .5 + dy * .26 / dt * .5; } } kick();
  };
  wrap3.onpointerup = wrap3.onpointercancel = e => {
    const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!p) return; if (!p[5] && e.type === 'pointerup' && e.target === cv) { if (e.timeStamp - tap < 320) { grab(); const r = cv.getBoundingClientRect(), o = { ...c }; shiftBy(o, cw / 2 - (e.clientX - r.left), (ch - low + 44) / 2 - (e.clientY - r.top)); to({ x: o.x, z: o.z, d: max(c.d * .55, 14 * T.unit) }, 420); tap = 0; } else tap = e.timeStamp; }
    if (e.timeStamp - p[2] > 90 || pts.size) spin = tilt = 0; kick();
  };
  wrap3.oncontextmenu = e => e.preventDefault(); wrap3.addEventListener('wheel', e => { e.preventDefault(); grab(); zoom(exp(e.deltaY * .0012)); kick(); }, { passive: false });
  cv.onkeydown = e => { const k = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (k) { c.az += k[0]; c.el = clamp(c.el + k[1], 16, 88); } else if (e.key === '+' || e.key === '=') zoom(.8); else if (e.key === '-') zoom(1.25); else return; e.preventDefault(); grab(); kick(); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) onTurn(); });

  /* 按鈕 */
  const badge = h('i'), needle = h('span', null, h('i')); let tip = film || store.get('landtip') ? null : h('div.tip3', null, '一指轉，兩指放大、移動');
  const go = h('button.go3', { type: 'button', title: '沿路線騎一遍', onclick: () => { hands?.end(); ride ? ride.end() : start(); } }, icon('play', 20), '騎一遍');
    wrap3.append(over, go, h('button.north', { type: 'button', 'aria-label': '轉回北方在上', onclick: () => { if (ride) { ride.off = 0; ride.free = false; kick(); } else to({ az: 0, el: 52 }, 500); } }, needle, h('small', null, '北')), h('button.north.sky3', { type: 'button', 'aria-label': '選時間看天色和雲雨', onclick: () => (hands ? hands.end() : hour()) }, icon('sun', 24)), h('div.key3', null, h('span', null, '0', h('i'), '4,000 公尺'), h('small', null, `山高放大 ${T.ex} 倍・地形 Mapzen／AWS`)), ...(tip ? [tip] : []),
    h('div.mapbtns', null,
      h('button', { type: 'button', 'aria-label': '顯示我的位置', onclick: () => { ride?.end(); follow = true; onLocate(); if (dot) api.me(dot.g); } }, icon('me', 24)),
      h('button', { type: 'button', 'aria-label': '顯示整天路線', onclick: () => { ride?.end(); api.all(); } }, icon('map', 24)),
      onCrew ? h('button.crewbtn', { type: 'button', onclick: () => { ride?.end(); onCrew(); } }, icon('crew', 22), h('small', null, '車友'), badge) : null,
      h('button.crewbtn', { type: 'button', onclick: onTurn }, icon('map', 22), h('small.turnto', null, '平面'))));
  el.classList.add('is3d'); el.append(wrap3);

  const when = clockOf(day.stops);
  function start(movie) { loadAir(); return import('./ride.js').then(m => { if (!dead && !ride) ride = m.start({ el, wrap3, over, day, trip, where, high, spot, per, c, km1, home, pins, still, go, low, kick, when, film: movie, hidden: (p, e) => hidden(...p, e), rise: () => rise, set: (k, ms) => { gone = k; if (ms) setSky(ms, [along(day.cum, day.path.map(p => p[0]), k), along(day.cum, day.path.map(p => p[1]), k)]); }, done: () => { ride = null; gone = -1; setSky(null); api.all(); } }); return ride; }).catch(() => {}); }
  function hour() {   // 拉時間看天色和雲雨
    ride?.end(); loadAir(); const today = dateIn(trip.tz, now()) === day.date, hm0 = hm(trip.tz, now()); el.classList.add('riding');
    hands = clock({ el, tz: trip.tz, date: day.date, lat: mid[0], lon: mid[1], start: today ? now() : epochOf(day.date, hm0, trip.tz), note: airNote, kick: () => { wake = performance.now() + 9e3; kick(); }, onTime: ms => setSky(ms), onEnd: () => { hands = null; el.classList.remove('riding'); setSky(null); } }); floor3();
  }
  const floor3 = () => { low = film ? film.low : sheetH() + 12; wrap3.style.setProperty('--low', low + 'px'); };
  function resize() { const w = el.clientWidth, q = el.clientHeight; if (!w || !q) return; const first = !VP, moved = abs(w - cw) > 2 || abs(q - ch) > 2; cw = w; ch = q; D = film ? 2 : min(devicePixelRatio || 1, 2); floor3(); if (first || moved) { home = whole({ az: 0, el: 52 }); if (first) { Object.assign(c, home, still ? {} : { el: 86 }); if (!still) { up = 0; to(home, 1250); } } else if (!ride) Object.assign(c, home); } kick(); }
  const ro = new ResizeObserver(resize);
  function destroy() { if (dead) return; dead = true; hands?.box.remove(); ride?.end(true); cancelAnimationFrame(raf); ro.disconnect(); wrap3.remove(); el.classList.remove('is3d'); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  const api = {
    all() { follow = false; floor3(); home = whole({ az: 0, el: 52 }); to(home); },
    focus(p) { const [x, z] = world(p.lat, p.lon); for (const [q, m] of pins) m.node.firstChild.classList.toggle('on', q === p); if (inside(x, z)) to({ x, z, d: min(c.d, max(home.d * .42, 26 * km1)) }); },
    me(p) { const [x, z] = world(p.lat, p.lon); if (!inside(x, z)) { if (follow) { follow = false; api.all(); } return; } if (!dot) { dot = mark(h('div.me3', null, h('span.medot', null, R.face(46))), x, z, 1); dot.top = 300; } dot.g = p; Object.assign(dot, { x, z, y: high(x, z) }); if (follow) { to({ x, z, d: min(c.d, max(home.d * .42, 26 * km1)) }); follow = true; } if (crew.length) stick(); kick(); },
    follow() { follow = true; },
    crew(list) { if (list.length || crew.length) { crew = list; stick(); kick(); } },
    look(list, us, pad = 220) { follow = false; const p = list.map(m => world(m.lat, m.lon)).filter(q => inside(...q)).map(([x, z]) => [x, high(x, z), z]); if (dot && us) p.push([dot.x, dot.y, dot.z]); if (!p.length) return; const o = fit(p, [70, 104, pad, 56], { az: c.az, el: c.el }); o.d = max(o.d, 24 * km1); to(o); },
    size() { resize(); },
    sky: setSky, grow() { rise = 0; up = 0; }, start, cv, marks, c, whole, to, light: () => blend(sky.b, sky.k), size2: () => [cw, ch],
    destroy, fps: () => ({ gear, slow, G, size: [T.w, T.h], ex: T.ex, tri: tri.length / 3 }),
  };
  ro.observe(el); resize();
  return api;
}
