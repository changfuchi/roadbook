// 空拍地球：真的空拍圖鋪在立體地形上，給 3D 影片用。鏡頭要去哪裡由 reel.js 決定，這裡只管把那一格畫出來
// 台灣：遠看用 EOX 的無雲衛星圖（一格 10 公尺），近看接內政部國土測繪中心的空拍圖；別的國家全用 EOX
import { program, mul4, look } from './show.js';

const { sin, cos, tan, abs, min, max, hypot, round, floor, log, log2, PI, sqrt, ceil } = Math, rad = PI / 180, EQ = 40075.016686;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const merc = (la, lo) => { const s = sin(la * rad); return [(lo + 180) / 360, .5 - log((1 + s) / (1 - s)) / (4 * PI)]; };

/* ---------- 圖從哪裡來 ---------- */
export const CREDIT = { e: 'EOxCloudless 2025 © EOX（含 Copernicus Sentinel 資料）', n: '內政部國土測繪中心', land: 'Mapzen／AWS' };
const URLS = { e: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/${z}/${y}/${x}.jpg`, n: (z, x, y) => `https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/${z}/${y}/${x}` };
const TW = [...merc(25.42, 119.9), ...merc(21.85, 122.1)], NEAR = 14, DEEPEST = 16;   // 這一層起換成國土測繪中心的圖
const taiwan = (z, x, y) => { const n = 2 ** z; return (x + 1) / n > TW[0] && x / n < TW[2] && (y + 1) / n > TW[1] && y / n < TW[3]; };
const KEY = (s, z, x, y) => `${s}${z}/${x}/${y}`;

/* ---------- 地形 ---------- */
const METRE = Float32Array.from({ length: 1024 }, (_, i) => (i < 256 ? -(((255 - i) / 255) ** 2) * 8000 : ((i - 256) / 767) ** 2 * 4000));
async function relief(name, m) {
  const r = await fetch(`land/${name}.webp`); if (!r.ok) throw new Error('land'); const img = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = Object.assign(document.createElement('canvas'), { width: m.w, height: m.h }), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(img, 0, 0); img.close(); const d = q.getImageData(0, 0, m.w, m.h).data, H = new Float32Array(m.w * m.h);
  for (let i = 0; i < H.length; i++) H[i] = METRE[(d[i * 4] << 8 | d[i * 4 + 1]) & 1023];
  const levels = [[H, m.w, m.h]]; for (let k = 0; k < 6; k++) { const [a, w, h] = levels[k], W = w >> 1, Q = h >> 1, b = new Float32Array(W * Q); for (let y = 0; y < Q; y++) for (let x = 0, i = y * 2 * w, o = y * W; x < W; x++, i += 2) b[o + x] = (a[i] + a[i + 1] + a[i + w] + a[i + w + 1]) / 4; levels.push([b, W, Q]); }   // 縮小版：遠的山用，才不會閃
  return { ...m, H, levels, n: 256 * 2 ** m.z };
}

/* ---------- 畫法 ---------- */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 VP; uniform sampler2D Hi, Lo; uniform vec4 Hb, Lb; uniform float Hs, Ls, up;
float metre(vec2 p, float e) {   // 這一點的高度（公尺），海是負的。e：每隔幾公里取一點
  vec2 a = (p - Hb.xy) * Hb.zw, q = min(a, 1. - a) / Hb.zw; float k = clamp(min(q.x, q.y) / 9., 0., 1.), f = k < 1. ? textureLod(Lo, (p - Lb.xy) * Lb.zw, max(log2(e / Ls), 0.)).r : 0.;
  return k > 0. ? mix(f, textureLod(Hi, a, max(log2(e / Hs), 0.)).r, k) : f;
}
`;
const LAND_VS = HEAD + `layout(location=0) in vec3 g; uniform vec4 T; out vec3 P; out vec2 uv;
void main() { vec2 p = T.xy + g.xy * T.z; uv = g.xy; P = vec3(p.x, max(metre(p, T.w), 0.) * up - g.z * T.z * .05, p.y); gl_Position = VP * vec4(P, 1.); }`;
const LAND_FS = HEAD + `uniform sampler2D A, B; uniform vec4 Ua, Ub; uniform vec3 eye, Ld, air; uniform float px, far, seam, dim; in vec3 P; in vec2 uv; out vec4 o;
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
void main() {
  float d = length(P - eye), f = d * px; vec2 ua = Ua.xy + uv * Ua.z; vec3 c = texture(A, ua).rgb, q = textureLod(A, ua, 3.).rgb;
  if (Ub.z > 0.) {   // 空拍圖每一區拍的時間不同，顏色差很多：底色換成衛星圖的，細節留著；交界慢慢換
    vec2 ub = Ub.xy + uv * Ub.z; vec3 w = texture(B, ub).rgb, m = textureLod(B, ub, max(3.6 + log2(Ub.z / Ua.z), 0.)).rgb, n = textureLod(A, ua, 3.6).rgb; q = m;
    c = clamp(m + (c - n) * clamp(lum(m) / max(lum(n), .05), .7, 1.5) * 1.15, 0., 1.); c = mix(c, w, smoothstep(.45, .78, f / seam));
  }
  float e = max(Hs * .9, f * 1.6), m = metre(P.xz, e), x = metre(P.xz + vec2(e, 0.), e) - metre(P.xz - vec2(e, 0.), e), z = metre(P.xz + vec2(0., e), e) - metre(P.xz - vec2(0., e), e);
  float wet = max(max(smoothstep(-5., -26., m), .6 * smoothstep(-1.5, -5., m)), smoothstep(90., 50., m) * smoothstep(.012, .034, q.b - q.g) * smoothstep(.04, .065, q.b - q.r) * smoothstep(.27, .19, lum(q))), l = dot(normalize(vec3(-x * up, 2. * e, -z * up)), Ld) / Ld.y, hole = clamp((metre(P.xz, e * 9.) - m) * up / (e * 9.), -.5, 1.);
  // wet：深度加上顏色（海是藍的，魚塭和樹林偏綠），地形圖的海岸線差一公里也不會露出黑邊
  c = pow(c, vec3(.69, .72, .76)) * vec3(1.19, 1.16, 1.11); c = mix(vec3(lum(c)), c, .90); c *= clamp(mix(1., l, .62), .40, 1.45) * (1. - .30 * hole); c *= mix(1., .66 / max(lum(c), .66), .58);   // 亮一點；照高低加上山的明暗
  float deep = 1. - exp(min(m, 0.) / 260.); vec3 s = mix(mix(vec3(.17, .47, .52), vec3(.07, .26, .39), smoothstep(0., .22, deep)), vec3(.030, .125, .245), smoothstep(.1, 1., deep)); s *= .80 + .24 * dot(normalize(vec3(-x * up * .6, 2. * e, -z * up * .6)), Ld) / Ld.y;   // 海：越深越藍，看得到海底高低
  c = mix(c, s, wet); c = mix(c, air, .62 * (1. - exp(-pow(max(d / far - .9, 0.) * .62, 1.5)))); o = vec4(c * dim, 1.);
}`;
const SKY_VS = `#version 300 es
out vec2 u; void main() { u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(u * 2. - 1., 1., 1.); }`;
const SKY_FS = `#version 300 es
precision highp float; in vec2 u; uniform vec3 air; uniform float hz, dim; out vec4 o; void main() { float t = clamp((u.y - hz) * 1.6, 0., 1.); o = vec4(mix(air, vec3(.24, .47, .74), sqrt(t)) * dim, 1.); }`;
const LINE_VS = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 V, nf; uniform float wide, gone; out vec2 q; flat out float L;
void main() {
  if (a.w >= gone || a.w < 0. || b.w < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 h = b.w > gone ? mix(a.xyz, b.xyz, (gone - a.w) / max(b.w - a.w, 1e-6)) : b.xyz; vec4 A = VP * vec4(a.xyz, 1.), Z = VP * vec4(h, 1.); if (min(A.w, Z.w) < .02) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 p = A.xy / A.w * V * .5, r = Z.xy / Z.w * V * .5, d = r - p; L = length(d); vec2 t = L > 1e-3 ? d / L : vec2(1., 0.); float w = wide + 1.5, y = float(gl_VertexID & 1) * 2. - 1., x = float(gl_VertexID >> 1);
  q = vec2(x * L + (x * 2. - 1.) * w, y * w); float k = x > .5 ? Z.w : A.w; k -= k * .014 + .03; gl_Position = vec4((p + t * q.x + vec2(-t.y, t.x) * q.y) / V * 2., nf.x - nf.y / k, 1.);   // 線往鏡頭靠一點，才不會被地面吃掉
}`;
const LINE_FS = `#version 300 es
precision highp float; in vec2 q; flat in float L; uniform float wide; uniform vec4 ink; out vec4 o; void main() { float k = L > 1e-3 ? clamp(q.x / L, 0., 1.) : 0., a = smoothstep(wide + .7, wide - .7, length(q - vec2(k * L, 0.))); if (a <= .01) discard; o = vec4(ink.rgb, 1.) * a * ink.a; }`;

/* ---------- 地球 ---------- */
// g：ground.js 找到的地形；path：[[緯, 經]…]；cum：每點第幾公里（中斷的地方給負數）
export async function earth(g, path, { w, h, name = 'tw', rise = 1.5, most = 260 }) {
  const box = path.reduce((b, p) => [min(b[0], p[0]), min(b[1], p[1]), max(b[2], p[0]), max(b[3], p[1])], [90, 180, -90, -180]), mid = merc((box[0] + box[2]) / 2, (box[1] + box[3]) / 2), S = EQ * cos(Math.atan(Math.sinh(PI * (1 - 2 * mid[1])))), up = rise / 1000;
  const xy = (la, lo) => { const [x, y] = merc(la, lo); return [(x - mid[0]) * S, (y - mid[1]) * S]; }, [hi, lo] = await Promise.all([relief(name + '-hi', g.hi), relief(name + '-far', g.far)]);
  const frame = r => { const k = S / r.n; return Object.assign(r, { k, X: (r.x / r.n - mid[0]) * S, Z: (r.y / r.n - mid[1]) * S }); }; frame(hi); frame(lo);
  const pick = (r, x, z, lv = 0) => { const [H, W, Q] = r.levels[lv], k = r.k * 2 ** lv, u = clamp((x - r.X) / k - .5, 0, W - 1.001), v = clamp((z - r.Z) / k - .5, 0, Q - 1.001), i = floor(u), j = floor(v), p = u - i, q = v - j, n = j * W + i; return mix(mix(H[n], H[n + 1], p), mix(H[n + W], H[n + W + 1], p), q); };
  const metre = (x, z, lv = 0) => { const e = min(x - hi.X, z - hi.Z, hi.X + hi.w * hi.k - x, hi.Z + hi.h * hi.k - z) / 9; return e <= 0 ? pick(lo, x, z) : e >= 1 ? pick(hi, x, z, lv) : mix(pick(lo, x, z), pick(hi, x, z, lv), e); }, high = (x, z, lv) => max(metre(x, z, lv), 0) * up;

  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('gl'); let dead = false, lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  const P = { land: program(gl, LAND_VS, LAND_FS), sky: program(gl, SKY_VS, SKY_FS), line: program(gl, LINE_VS, LINE_FS) }, aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const upload = (unit, r) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); r.levels.forEach(([H, W, Q], i) => gl.texImage2D(gl.TEXTURE_2D, i, gl.R16F, W, Q, 0, gl.RED, gl.FLOAT, H)); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MAX_LEVEL, r.levels.length - 1], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }; upload(0, hi); upload(1, lo);
  const buf = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; }, vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const n = f(); gl.bindVertexArray(null); return { v, n }; };
  const mesh = N => vao(() => {   // 一張圖一塊網格，四邊往下垂，補住大小塊之間的縫
    const p = [], t = [], at = (i, j) => j * (N + 1) + i; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) p.push(i / N, j / N, 0); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) t.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
    for (const f of [i => [i, 0], i => [N, i], i => [N - i, N], i => [0, N - i]]) { const n = p.length / 3; for (let i = 0; i <= N; i++) { const [a, b] = f(i); p.push(a / N, b / N, 1); if (i) t.push(at(...f(i - 1)), at(a, b), n + i - 1, n + i - 1, at(a, b), n + i); } }
    buf(gl.ARRAY_BUFFER, new Float32Array(p)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(t)); return t.length; }), meshes = [mesh(32), mesh(12)], none = vao(() => 0);
  let road = null; const track = pts => { const v = new Float32Array(pts.flat()); road = vao(() => { buf(gl.ARRAY_BUFFER, v); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 16, i * 16); gl.vertexAttribDivisor(i, 1); } return pts.length - 1; }); };   // pts：[x, 高, z, 第幾公里]

  /* 鏡頭：c = { x, z, y 看哪裡（公里）, az 從哪個方向看, el 往下看幾度, d 多遠, low 中心往上挪幾成 } */
  const FOV = 36, flat = tan(FOV * rad / 2); let view = null;
  function aim(c) {
    const e = c.el * rad, a = c.az * rad, t = [c.x, c.y ?? 0, c.z], eye = [t[0] + c.d * sin(a) * cos(e), t[1] + c.d * sin(e), t[2] + c.d * cos(a) * cos(e)], v = look(eye, t), near = max(c.d * .06, .04), far = c.d * 16 + 90, f = 1 / flat, m = min(w, h) === h ? 1 : .74;   // 直式的左右比較窄，把視角放大一點
    const F = f * m, VP = mul4(new Float32Array([F * h / w, 0, 0, 0, 0, F, 0, 0, 0, -(c.low ?? 0), -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]), v.m), M = i => [VP[i], VP[i + 4], VP[i + 8], VP[i + 12]], W = M(3), planes = [0, 1].flatMap(i => [W.map((q, k) => q + M(i)[k]), W.map((q, k) => q - M(i)[k])]);
    return view = { c, eye, VP, planes: [...planes, W.map((q, k) => q - M(2)[k])], px: 2 / F / h, d: c.d, hz: .5 + .5 * ((c.low ?? 0) + F * tan(Math.asin(clamp(v.z[1], -1, .9999)))), nf: [(far + near) / (far - near), 2 * far * near / (far - near)] };
  }
  const spot = (x, y, z, v = view) => { const m = v.VP, q = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(.5 + (m[0] * x + m[4] * y + m[8] * z + m[12]) / q * .5) * w, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / q * .5) * h, q]; };
  const hidden = (x, y, z, e = view.eye) => { const v = [e[0] - x, e[1] - y, e[2] - z], l = hypot(...v); for (let t = .25; t < min(l, 90); t *= 1.16) { const q = t / l, H = y + v[1] * q; if (H > 4.2 * rise) return false; if (high(x + v[0] * q, z + v[2] * q, 1) > H + .02 + t * .004) return true; } return false; };

  /* 要用哪些圖：越近切越細，看不到的不要 */
  const tops = new Map(), top = (z, X, Z, s) => { const k = `${z}/${X}/${Z}`; let t = tops.get(k); if (!t) { let a = -9e3; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) a = max(a, metre(X + s * i / 4, Z + s * j / 4, 2)); tops.set(k, t = a); } return t; };
  function cut(v = view, thr = 1.3) {
    const out = [], [ex, ey, ez] = v.eye, go = (z, x, y) => {
      const n = 2 ** z, s = S / n, X = (x / n - mid[0]) * S, Z = (y / n - mid[1]) * S, a = top(z, X, Z, s), T = max(a, 0) * up * 1.15 + s * .02;
      for (const [A, B, C, D] of v.planes) if (A * (A > 0 ? X + s : X) + B * (B > 0 ? T : 0) + C * (C > 0 ? Z + s : Z) + D < 0) return;
      const d = max(hypot(max(X - ex, 0, ex - X - s), max(ey - T, 0), max(Z - ez, 0, ez - Z - s)), v.d * .2), last = a < -70 ? 9 : taiwan(z, x, y) ? DEEPEST : 14;   // 外海不用細
      if (z < last && (z < 6 || s / 256 > thr * d * v.px)) for (const i of [0, 1, 2, 3]) go(z + 1, x * 2 + (i & 1), y * 2 + (i >> 1)); else out.push({ z, x, y, X, Z, s, d });
    }, c = floor(mid[0] * 32), r = floor(mid[1] * 32); for (let y = r - 2; y <= r + 2; y++) for (let x = c - 2; x <= c + 2; x++) go(5, x, y);
    return out;
  }
  const own = t => (t.z >= NEAR && taiwan(t.z, t.x, t.y) ? 'n' : 'e'), keyOf = (t, s = own(t)) => KEY(s, t.z, t.x, t.y), under = t => KEY('e', NEAR - 1, t.x >> t.z - NEAR + 1, t.y >> t.z - NEAR + 1);   // under：空拍圖底下那張衛星圖
  const need = (v, thr) => { const k = new Set(); for (const t of cut(v, thr)) { k.add(keyOf(t)); if (own(t) === 'n') k.add(under(t)); } return k; };

  /* 抓圖、上傳到顯示卡 */
  const blobs = new Map(), tex = new Map(), line = [], busy = new Set(), stand = new Map(), redo = new Set(); let bytes = 0, clock = 0, lost1 = 0, won = 0, miss1 = 0;
  const intact = async b => { if (!/jpe?g|png/.test(b.type)) return true; const t = new Uint8Array(await b.slice(max(0, b.size - 32)).arrayBuffer()); for (let i = t.length - 2; i >= 0; i--) if ((t[i] === 255 && t[i + 1] === 217) || (t[i] === 73 && t[i + 1] === 69 && t[i + 2] === 78 && t[i + 3] === 68)) return true; return false; };   // EOX 偶爾只傳半張，瀏覽器當成抓好了：看檔尾有沒有結束的記號
  const grab = async k => { const s = k[0], [z, x, y] = k.slice(1).split('/').map(Number); for (let i = 0; i < 4 && !dead && miss1 <= (won ? 250 : 100); i++) { const stop = new AbortController(), late = setTimeout(() => stop.abort(), 15000); try { const r = await fetch(URLS[s](z, x, y), { signal: stop.signal, referrerPolicy: 'origin', cache: i || redo.has(k) ? 'reload' : 'default' }); if (r.status === 404) break; if (r.ok) { const b = await r.blob(); if (await intact(b)) { bytes += b.size; won++; miss1 = 0; return b; } } } catch { /* 再試 */ } finally { clearTimeout(late); } miss1++; if (i < 3) await new Promise(ok => setTimeout(ok, 400 * 3 ** i)); } return null; };
  async function load(keys, tell, pool = 36) {   // 全部先抓下來，回傳 [幾張沒抓到, 一共幾張]
    const L = [...keys].filter(k => !blobs.has(k)); let n = 0, bad = 0; await Promise.all(Array.from({ length: pool }, async () => { while (L.length && !dead) { if (miss1 > (won ? 250 : 100)) throw new Error('tiles'); const k = L.shift(), b = await grab(k); blobs.set(k, b); if (!b) { bad++; await prop(k); } tell?.(++n, bad); } })); lost1 += bad; return [bad, n];
  }
  async function prop(k) {   // 抓不到的衛星圖：拿上一層的墊，才不會破一個洞（空拍圖底下本來就有衛星圖）
    if (k[0] !== 'e') return; let [z, x, y] = k.slice(1).split('/').map(Number); while (--z >= 5 && !dead) { x >>= 1; y >>= 1; const q = KEY('e', z, x, y); if (!blobs.get(q)) blobs.set(q, await grab(q)); if (blobs.get(q)) return stand.set(k, q); }
  }
  const up1 = (k, img) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); img.close?.(); tex.set(k, { t, used: clock }); };
  function warm(keys) { for (let k of keys) { if (!blobs.get(k) && stand.has(k)) k = stand.get(k); const t = tex.get(k); if (t) { t.used = clock; continue; } const b = blobs.get(k); if (!b || busy.has(k)) continue; busy.add(k); createImageBitmap(b).then(i => { if (dead) i.close(); else line.push([k, i]); }, () => { busy.delete(k); if (dead) return; if (redo.has(k)) return blobs.set(k, null); redo.add(k); blobs.delete(k); load([k]).catch(() => {}); }); } }   // 解不開就重抓一次
  function flush(n) { while (line.length && n-- > 0) { const [k, i] = line.shift(); busy.delete(k); if (tex.has(k)) i.close(); else up1(k, i); } if (tex.size > most) for (const [k, t] of [...tex].sort((a, b) => a[1].used - b[1].used).slice(0, tex.size - most)) { if (t.used > clock - 20) break; gl.deleteTexture(t.t); tex.delete(k); } }
  const settle = async keys => { for (let i = 0; i < 400 && !dead; i++) { warm(keys); flush(99); if ([...keys].every(k => tex.has(k) || (!blobs.get(k) && (!stand.has(k) || tex.has(stand.get(k)))))) return; await new Promise(ok => setTimeout(ok, 12)); } };
  const find = (s, t) => { for (let z = t.z, x = t.x, y = t.y; z >= 5; z--, x >>= 1, y >>= 1) { const k = tex.get(KEY(s === 'n' && z < NEAR ? 'e' : s, z, x, y)); if (k) { k.used = clock; const n = 2 ** (t.z - z); return [k.t, (t.x / n - x), (t.y / n - y), 1 / n, s === 'n' && z >= NEAR ? 1 : 0]; } } return null; };   // 還沒到的先用上一層的

  /* 畫一格 */
  const sun = (() => { const a = 138 * rad, e = 46 * rad; return [sin(a) * cos(e), sin(e), -cos(a) * cos(e)]; })(), air = [.66, .76, .85], U = (p, n, v) => { const u = p.u(n); if (u == null) return; typeof v === 'number' ? gl.uniform1f(u, v) : v.length === 16 ? gl.uniformMatrix4fv(u, false, v) : gl['uniform' + v.length + 'f'](u, ...v); };
  const base = p => { gl.useProgram(p.p); U(p, 'VP', view.VP); U(p, 'Hb', [hi.X, hi.Z, 1 / hi.w / hi.k, 1 / hi.h / hi.k]); U(p, 'Lb', [lo.X, lo.Z, 1 / lo.w / lo.k, 1 / lo.h / lo.k]); U(p, 'Hs', hi.k); U(p, 'Ls', lo.k); U(p, 'up', up); gl.uniform1i(p.u('Hi'), 0); gl.uniform1i(p.u('Lo'), 1); return p; };
  function draw(c, { gone = 1e9, wide = 2.2, ahead = null, dim = 1, loads = 6, ink = [1, .86, .10, 1], thr } = {}) {
    if (dead || lost) return null; clock++; aim(c); flush(loads); const L = cut(view, thr).sort((a, b) => a.d - b.d); warm(L.flatMap(t => (own(t) === 'n' ? [keyOf(t), under(t)] : [keyOf(t)]))); if (ahead) warm(ahead);
    gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.sky.p); U(P.sky, 'air', air); U(P.sky, 'hz', view.hz); U(P.sky, 'dim', dim); gl.bindVertexArray(none.v); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const p = base(P.land); U(p, 'eye', view.eye); U(p, 'Ld', sun); U(p, 'air', air); U(p, 'px', view.px); U(p, 'far', c.d); U(p, 'dim', dim); U(p, 'seam', S / 2 ** (NEAR - 1) / 256); gl.uniform1i(p.u('A'), 2); gl.uniform1i(p.u('B'), 3); let miss = 0, hole = 0;
    for (const t of L) { const s = own(t), a = find(s, t), b = s === 'n' && a?.[4] ? find('e', t) : null, m = meshes[t.z > NEAR ? 1 : 0]; if (!a) { hole++; continue; } if (a[3] < 1) miss++; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, a[0]); if (b) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, b[0]); } U(p, 'T', [t.X, t.Z, t.s, t.s / (t.z > NEAR ? 12 : 32)]); U(p, 'Ua', a.slice(1)); U(p, 'Ub', b ? b.slice(1) : [0, 0, 0, 0]); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
    if (road && gone > 0) { const q = base(P.line); wide *= cv.height / h; U(q, 'V', [cv.width, cv.height]); U(q, 'nf', view.nf); U(q, 'gone', gone); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(road.v); for (const [over, k, col] of [[1, wide, [...ink.slice(0, 3), .34]], [0, wide + 1.3, [.10, .10, .06, .62]], [0, wide, ink]]) { gl.depthFunc(over ? gl.GREATER : gl.LEQUAL); U(q, 'wide', k); U(q, 'ink', col); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, road.n); } gl.depthMask(true); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL); }
    gl.bindVertexArray(null); return { tiles: L.length, miss, hole, tex: tex.size };   // miss 用上一層墊的，hole 破洞
  }
  // 畫一格要幾毫秒；手機跑不動時用 thin 把畫布縮小，鏡頭和要用的圖都不變
  const cost = cams => { const px = new Uint8Array(4), t = performance.now(); for (const c of cams) { draw(c, { loads: 0 }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / cams.length; }, thin = k => { cv.width = round(w * k); cv.height = round(h * k); };
  // 整條路線都看得到要多遠；pad：上、右、下、左各留幾成
  function whole(pts, { az, el, pad = [.16, .08, .10, .08], low = 0 }) {
    const X = pts.map(t => t[0]), Z = pts.map(t => t[2]), lo = a => a.reduce((p, q) => min(p, q)), up1 = a => a.reduce((p, q) => max(p, q)); let x = (lo(X) + up1(X)) / 2, z = (lo(Z) + up1(Z)) / 2, d = hypot(up1(X) - lo(X), up1(Z) - lo(Z)) * 4 + 4;
    for (let i = 0; i < 24; i++) { const v = aim({ x, z, y: 0, az, el, d, low }); let a = 1e9, b = 1e9, p = -1e9, q = -1e9, back = false; for (const t of pts) { const [u, k, W] = spot(t[0], t[1], t[2], v); if (W < .01) { back = true; break; } a = min(a, u); p = max(p, u); b = min(b, k); q = max(q, k); } if (back) { d *= 1.5; continue; }   // 從遠處慢慢靠近，路線才不會跑到鏡頭後面
      const k = max((p - a) / w / (1 - pad[1] - pad[3]), (q - b) / h / (1 - pad[0] - pad[2])), mx = (a + p) / 2 - w * (pad[3] + 1 - pad[1]) / 2, my = (b + q) / 2 - h * (pad[0] + 1 - pad[2]) / 2, s = d * v.px, r = az * rad, e = my * s / sin(el * rad); x += mx * s * cos(r) + e * sin(r); z += -mx * s * sin(r) + e * cos(r); d = clamp(d * mix(1, k, .8), 2, 3000); }
    return { x, z, y: 0, az, el, d, low };
  }
  return { cv, xy, metre, high, hidden, spot, aim, need, cut, load, has: k => blobs.has(k), settle, warm, draw, cost, thin, track, whole, S, up, rise, get view() { return view; }, get info() { return { tex: tex.size, blobs: blobs.size, bytes, bad: lost1, gaps: [...blobs].filter(q => !q[1]).map(q => q[0]), stand: [...stand] }; }, get lost() { return lost; }, land: [hi, lo], drop() { dead = true; line.forEach(i => i[1].close()); blobs.clear(); tex.clear(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
