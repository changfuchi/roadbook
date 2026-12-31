// 立體展示台：即時畫出車和騎車夥伴。畫法跟貼紙圖一樣（分層、打光、描線），手機畫得動的版本：
// 轉動時每格畫一次求順；停下來再疊二十張，邊緣和陰影就跟貼紙圖一樣細，之後完全不畫，不耗電
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
const GEO_VS = HEAD + `
layout(location=0) in ivec4 a; layout(location=1) in vec4 b; layout(location=2) in ivec2 c;
uniform mat4 VP; uniform sampler2D mats; uniform vec4 axle[2]; uniform vec3 neck; uniform int row; uniform vec3 fat;
out vec3 vN, vP; out vec2 vU; flat out vec4 vC, vI; flat out int vT;
void main() {
  int k = a.w; vec4 m2 = texelFetch(mats, ivec2(k, row + 2), 0); vC = texelFetch(mats, ivec2(k, row), 0); vI = texelFetch(mats, ivec2(k, row + 3), 0); vT = int(m2.g * 255. + .5);
  vec3 p = vec3(a.xyz) / 1600., n = b.xyz; int s = int(m2.r * 255. + .5);
  if (s == 3) { mat2 r = mat2(neck.y, neck.z, -neck.z, neck.y); p.xz = r * (p.xz - vec2(neck.x, 0.)) + vec2(neck.x, 0.); n.xz = r * n.xz; }   // 頭
  else if (s > 0) { vec4 q = axle[s - 1]; mat2 r = mat2(q.z, q.w, -q.w, q.z); p.xy = r * (p.xy - q.xy) + q.xy; n.xy = r * n.xy; }   // 輪子
  vP = p; vN = n; vU = c.x < -32700 ? vec2(-9.) : vec2(c) / 8192.; gl_Position = VP * vec4(p, 1.);
  if (fat.x > 0.) { vec2 d = (VP * vec4(n, 0.)).xy * fat.yz; gl_Position.xy += normalize(d + 1e-6) * fat.x / fat.yz * gl_Position.w; }   // 往外撐，畫玻璃的邊線
}`;
const GEO_FS = HEAD + `
in vec3 vN; in vec2 vU; flat in vec4 vC, vI; flat in int vT; uniform sampler2D tex;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main() {
  vec3 N = normalize(vN), c = vC.rgb; if (!gl_FrontFacing) N = -N; float e = vC.a;
  if (vT > 0 && vU.x > -3.95) { vec4 t = texture(tex, vU); if (vT == 2) { c = t.rgb; e = t.a; } else { vec3 k = t.rgb / max(t.a, .004); c = mix(c, k, t.a); if (vT == 3) e = max(e, smoothstep(.93, .99, min(k.r, k.g)) * t.a); } }
  o0 = vec4(c, e); o1 = vec4(N * .5 + .5, 1.); o2 = vI;
}`;
const GLASS_FS = HEAD + `
in vec3 vN, vP; flat in vec4 vC; uniform vec3 eye, K; uniform float line; layout(location=0) out vec4 o;
void main() {
  if (line > 0.) { o = vec4(K, 1.); return; }
  vec3 V = normalize(eye - vP), N = normalize(vN), Rf = reflect(-V, N); float f = pow(1. - max(dot(N, V), 0.), 2.), al = clamp(vC.a + f * .35, 0., 1.);
  vec3 c = mix(vC.rgb, vec3(1.), smoothstep(.2, .9, Rf.y) * .35); float s = smoothstep(.02, .05, sin(dot(vP, vec3(.9, 1.6, .5)) * 1.15) - .80); c = mix(c, vec3(1.), s * .8); al = max(al, s * .55);
  o = vec4(c * al, al);
}`;
const NONE_FS = HEAD + `void main() {}`;
const FULL_VS = HEAD + `void main() { gl_Position = vec4(vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.))[gl_VertexID], 0., 1.); }`;
const COMMON = HEAD + `
uniform sampler2D g0, g1, g2, gz, mats; uniform vec3 eye; uniform mat3 cam; uniform vec2 tf, res, nf, off; uniform mat4 VP; uniform float seed;
float vz(ivec2 q) { return 2. * nf.x * nf.y / (nf.y + nf.x - (texelFetch(gz, q, 0).x * 2. - 1.) * (nf.y - nf.x)); }   // 離鏡頭平面多遠
vec3 rd(vec2 px) { return cam * vec3((px / res * 2. - 1. - off) * tf, -1.); }
int by(float v) { return int(v * 255. + .5); }
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
`;
const AO_FS = COMMON + `
uniform float R, zoom; uniform int NS; out vec4 o;
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy * zoom); vec4 I = texelFetch(g2, q, 0); if (by(I.x) + by(I.y) == 0) { o = vec4(1.); return; }
  float z = vz(q), s = 0.; vec3 P = eye + rd(vec2(q) + .5) * z, N = normalize(texelFetch(g1, q, 0).xyz * 2. - 1.), t = normalize(abs(N.y) < .9 ? cross(N, vec3(0., 1., 0.)) : cross(N, vec3(1., 0., 0.))), b = cross(N, t);
  ivec2 m4 = ivec2(gl_FragCoord.xy) & 3; float turn = seed < 0. ? float((m4.x * 4 + m4.y * 7 + m4.x * m4.y * 5) & 15) / 16. : 0.;   // 轉動時用固定的 4×4 花紋，打光時抹掉
  for (int i = 0; i < NS; i++) {
    float f = float(i), u, v, w; if (seed < 0.) { u = (f + .5) / float(NS); v = f * .618 + turn; w = fract(f * .377 + turn * .5 + .2); } else { f += seed * 16.; u = hash(vec3(gl_FragCoord.xy, f)); v = hash(vec3(gl_FragCoord.yx + 7., f + 3.)); w = hash(vec3(gl_FragCoord.xy + 19., f + 11.)); }
    float r = sqrt(u), an = v * 6.2832, D = (i & 1) == 1 ? R : R * .38; vec3 d = t * cos(an) * r + b * sin(an) * r + N * sqrt(1. - u);
    vec4 k = VP * vec4(P + N * .02 + d * D * (.05 + w * w * .95), 1.); vec2 e = (k.xy / k.w * .5 + .5) * res; if (e.x < 0. || e.y < 0. || e.x >= res.x || e.y >= res.y) continue;
    float y = vz(ivec2(e)); if (y < k.w - .03) s += smoothstep(D * 2.2, D * .6, k.w - y);
  }
  o = vec4(1. - clamp(s / float(NS) * 1.18, 0., 1.));
}`;
const LIT_FS = COMMON + `
uniform sampler2D gao; uniform sampler2DShadow sm; uniform mat4 LP; uniform vec3 L, K; uniform float wo, wi, wc, aoz; uniform int NP, NA; layout(location=0) out vec4 o;
vec3 env(vec3 r) {   // 鍍鉻反射：天空、深色地平線、地面，加一塊柔光板
  float y = r.y + r.x * .06; vec3 s = mix(vec3(.97, .985, 1.), vec3(.50, .66, .82), smoothstep(.04, .72, y)), g = mix(vec3(.13, .15, .20), vec3(.66, .65, .66), smoothstep(-.10, -.80, y));
  return mix(mix(g, s, smoothstep(-.07, .03, y)), vec3(1.), smoothstep(.62, .70, y) * smoothstep(.94, .86, y) * .85);
}
float shadow(vec3 P, vec3 N) {
  vec3 c = (LP * vec4(P + N * .07, 1.)).xyz * .5 + .5; float s = 0., tw = seed < 0. ? 0. : hash(vec3(gl_FragCoord.xy, seed)) * 6.28;
  for (int i = 0; i < NP; i++) { float r = sqrt((float(i) + .5) / float(NP)) * .0042, a = float(i) * 2.39996 + tw; s += texture(sm, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z - .0016)); }
  return s / float(NP);
}
vec3 lit(vec3 base, vec4 m, float emis, vec3 N, vec3 P, float ao) {
  vec3 V = normalize(eye - P), Rf = reflect(-V, N); float nl = dot(N, L), nv = max(dot(N, V), 0.), sh = shadow(P, N), soft = m.z;
  float d = nl * .5 + .5, t = smoothstep(.42 - .12 * soft, .62 + .16 * soft, d) * mix(1., smoothstep(.0, .75, sh), .70 - .15 * soft), hi0 = max(base.r, max(base.g, base.b)), sat = (hi0 - min(base.r, min(base.g, base.b))) / max(hi0, .01);
  vec3 dk = pow(base, vec3(mix(1.25, 1.42, sat))) * mix(vec3(.62, .66, .84), vec3(.78, .68, .72), sat) * mix(.92, 1.14, soft), c = mix(dk, base, t);
  c += (base * .20 + .05) * smoothstep(.72, 1., d) * t; c = mix(c, base * vec3(.80, .86, 1.08), (1. - t) * smoothstep(.1, .9, N.y * .5 + .5) * .28); c *= mix(vec3(.46, .42, .56), vec3(1.), ao);
  float fr = pow(1. - nv, 3.); vec3 e = env(Rf), mc = (e * .72 + .34) * base * mix(.70, 1.06, t) * mix(vec3(.56, .53, .64), vec3(1.), ao); mc = mix(mc, vec3(1.), smoothstep(.80, 1., e.g) * .55 * mix(.5, 1., t)); c = mix(c, mc, m.y);
  float occ = smoothstep(.25, .85, ao), g1 = m.x * (1. - m.y), sky = smoothstep(.10, .95, N.y) * g1; c = mix(c, base * .55 + .45, sky * .26 * mix(.6, 1., t));   // 車漆上緣的反光
  float strip = smoothstep(.70, .74, Rf.y) * smoothstep(.88, .84, Rf.y) * smoothstep(.70, .76, N.y); c = mix(c, base * .12 + .88, g1 * smoothstep(.5, .95, m.x) * strip * .72 * smoothstep(.45, .85, ao));
  float hi = smoothstep(.38, .60, pow(max(dot(N, normalize(L + V)), 0.), mix(22., 110., m.x))) * smoothstep(.06, .5, m.x) * mix(.6, 1., sh) * smoothstep(.1, .6, ao); c = mix(c, vec3(1.), hi * mix(.95, .8, m.y));
  c += vec3(.62, .78, 1.) * fr * (.10 + .20 * m.x) * smoothstep(-.3, .6, N.y) * occ * (1. - soft * .3); c *= mix(vec3(.80, .80, .90), vec3(1.), smoothstep(-.3, 3.2, P.y));
  return mix(c, base * 1.04, emis);
}
vec4 matOf(vec4 I) { int h = by(I.w); return texelFetch(mats, ivec2(by(I.z) + (h & 127) * 256, (h >> 7) * 4 + 1), 0); }
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy), lim = ivec2(res) - 1; vec4 I = texelFetch(g2, q, 0); int id = by(I.x) + by(I.y) * 256; bool sky = id == 0;
  float z = sky ? 1e4 : vz(q), line = 0., tw = seed < 0. ? 0. : seed * 1.7; vec3 r0 = rd(gl_FragCoord.xy), P = eye + r0 * z, N = sky ? vec3(0.) : normalize(texelFetch(g1, q, 0).xyz * 2. - 1.); vec4 m = sky ? vec4(0.) : matOf(I);
  for (int k = 0; k < 3; k++) {
    float r = sky ? wo * (seed < 0. ? float(k + 1) / 3. : fract(seed * .618 + float(k) / 3.) * .8 + .2) : k == 0 ? wc : wi * (seed < 0. ? .5 * float(k) : fract(seed * .618 + float(k) / 2.) * .7 + .3);
    for (int i = 0; i < NA; i++) {
      float a = (float(i) + float(k) * .37) * 6.28319 / float(NA) + tw; vec2 dv = vec2(cos(a), sin(a)) * r; ivec2 e = clamp(q + ivec2(round(dv)), ivec2(0), lim); vec4 J = texelFetch(g2, e, 0); int jd = by(J.x) + by(J.y) * 256; if (jd == 0) continue;
      if (jd != id) {
        float lw = matOf(J).w; if (sky) { line = max(line, step(r, wo * mix(.55, 1., lw))); continue; }
        float y = vz(e); if (y < z - .10) line = max(line, step(r, wi * lw)); else if (y < z + .10 && jd > id) line = max(line, step(r, wi * .62 * min(lw, m.w)));
      } else { vec3 Q = eye + rd(gl_FragCoord.xy + round(dv)) * vz(e); if (dot(Q - P, N) > .20 + .02 * r) line = max(line, step(r, wi * .8 * m.w)); else if (k == 0 && m.z < .3 && dot(texelFetch(g1, e, 0).xyz * 2. - 1., N) < .58) line = max(line, .8 * m.w); }
    }
    if (line > .99) break;
  }
  if (sky) { o = vec4(K * line, line); return; }
  vec4 c0 = texelFetch(g0, q, 0); float ao;
  if (seed < 0.) { vec2 u = gl_FragCoord.xy * aoz, p = 1. / vec2(textureSize(gao, 0)); ao = .25 * (texture(gao, (u + vec2(-1., -1.)) * p).x + texture(gao, (u + vec2(1., -1.)) * p).x + texture(gao, (u + vec2(-1., 1.)) * p).x + texture(gao, (u + vec2(1., 1.)) * p).x); } else ao = texelFetch(gao, q, 0).x;
  vec3 c = clamp(lit(c0.rgb, m, c0.a, N, P, ao), 0., 1.); o = vec4(mix(c, mix(K, c * .22, .30), line), 1.);
}`;
const ADD_FS = HEAD + `uniform sampler2D t; out vec4 o; void main() { o = texelFetch(t, ivec2(gl_FragCoord.xy), 0); }`;
// 疊好的圖放上畫面：外圍加貼紙白邊，地上加影子
const OUT_FS = HEAD + `
uniform sampler2D t; uniform sampler2DShadow sm; uniform mat4 LP; uniform vec3 eye; uniform mat3 cam; uniform vec2 tf, full, part, off; uniform float k, rim, dim, disc; uniform vec3 K; uniform int NP; out vec4 o;
void main() {
  vec2 u = gl_FragCoord.xy / full, p = part / vec2(textureSize(t, 0)); vec4 m = texture(t, u * p) * k; if (m.a > .996) { o = m; return; }
  float w = 0., n = 0.; if (rim > 0.) for (int i = 0; i < 36; i++) { float a = float(i) * (i < 24 ? .392699 : .523599), r = i < 16 ? rim : i < 24 ? rim * .5 : rim * 2.4; vec2 e = clamp(u + vec2(cos(a), sin(a)) * r / full, vec2(0.), vec2(1.)); float x = texture(t, e * p).a * k; if (i < 24) w = max(w, x); else n += x; }
  w = smoothstep(.1, .7, w) * (1. - smoothstep(8.6, 10.2, n));   // 四面都被車身包住的小縫不要填白
  vec3 d = cam * vec3((u * 2. - 1. - off) * tf, -1.); float s = 0.; vec4 y = vec4(0.);
  if (d.y < -.001) {
    vec3 G = eye - d * (eye.y / d.y), c = (LP * vec4(G, 1.)).xyz * .5 + .5; for (int i = 0; i < NP; i++) { float r = sqrt((float(i) + .5) / float(NP)) * .016, a = float(i) * 2.39996; s += 1. - texture(sm, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z - .002)); } float R = length(G.xz), f = max(fwidth(R), 1e-4); s *= dim / float(NP) * smoothstep(disc > 0. ? 9.3 : 13., disc > 0. ? 9.1 : 6., R);
    if (disc > 0.) {   // 圓盤：灰色路面、黃色虛線、深色邊
      float a = atan(G.z, G.x) * 24. / 6.28319, q = abs(fract(a) - .5), w = fwidth(a); w = w > .5 ? .02 : w; y = vec4(mix(vec3(.36, .42, .48), vec3(.29, .35, .40), smoothstep(2., 9., R)), 1.);
      y.rgb = mix(y.rgb, vec3(1., .84, .37), smoothstep(f, 0., abs(R - 8.1) - .13) * smoothstep(.25 + w, .25 - w, q)); y.rgb = mix(y.rgb, K, smoothstep(9.1 - f, 9.1 + f, R)); y *= smoothstep(9.45 + f, 9.45 - f, R);
    }
  }
  vec4 b = vec4(vec3(w), w); b += vec4(vec3(.04, .07, .125) * s, s) * (1. - w); b += y * (1. - b.a); o = m + b * (1. - m.a);
}`;

const rad = Math.PI / 180, { sin, cos, tan, min, max, round } = Math, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export const mul4 = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
export const look = (e, t, u = [0, 1, 0]) => { const z = norm(sub(e, t)), x = norm(cross(u, z)), y = cross(z, x); return { m: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1], x, y, z }; };
export function program(g, v, f) {
  const p = g.createProgram(), s = [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]].map(([t, c]) => { const x = g.createShader(t); g.shaderSource(x, c); g.compileShader(x); g.attachShader(p, x); return x; }); g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(s.map(x => g.getShaderInfoLog(x)).join('\n') + g.getProgramInfoLog(p));
  const u = new Map(); return { p, u: n => { if (!u.has(n)) u.set(n, g.getUniformLocation(p, n)); return u.get(n); } };
}
export const VIEW = { az: 34, el: 8, dist: 46, fov: 24.39, at: [0, 8.45, 0], shift: 0 };   // 跟貼紙圖同一個角度
const STILL = 20, S = 1536;

export class Stage {
  constructor(cv, { rim = 1, dim = .42, disc = 0 } = {}) {
    this.cv = cv; this.rim = rim; this.dim = dim; this.disc = disc; const g = this.g = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!g) throw Error('webgl2');
    this.half = !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')); this.aniso = g.getExtension('EXT_texture_filter_anisotropic');
    this.none = g.createVertexArray(); this.packs = {}; this.roll = 0; this.view = { ...VIEW };
    this.mats = this.tx(g.RGBA8, 1024, 8, g.RGBA, g.UNSIGNED_BYTE);
    this.sm = this.tx(g.DEPTH_COMPONENT24, S, S, g.DEPTH_COMPONENT, g.UNSIGNED_INT, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
    this.sf = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.sf); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.sm, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE);
    this.blank = this.tx(g.RGBA8, 1, 1, g.RGBA, g.UNSIGNED_BYTE); this.S = S; this.P = this.shaders();
  }
  shaders() { const g = this.g; return { geo: program(g, GEO_VS, GEO_FS), glass: program(g, GEO_VS, GLASS_FS), sh: program(g, GEO_VS, NONE_FS), ao: program(g, FULL_VS, AO_FS), lit: program(g, FULL_VS, LIT_FS), add: program(g, FULL_VS, ADD_FS), out: program(g, FULL_VS, OUT_FS) }; }   // 寫實版 real/stage.js 換成自己的
  tx(i, w, h, f, t, fil = this.g.NEAREST) { const g = this.g, x = g.createTexture(); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, i, w, h, 0, f, t, null); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, fil); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); return x; }
  fb(list, ds, d) { const g = this.g, f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); list.forEach((t, i) => g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0)); if (ds) g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.TEXTURE_2D, ds, 0); if (d) g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, d, 0); g.drawBuffers(list.map((_, i) => g.COLOR_ATTACHMENT0 + i)); return f; }
  size(w, h) {   // 畫布大小有變才重配
    if (this.w === w && this.h === h) return; const g = this.g, B = this.B, U = g.UNSIGNED_BYTE; if (B) { B.t.forEach(t => g.deleteTexture(t)); B.f.forEach(f => g.deleteFramebuffer(f)); }
    this.w = this.cv.width = w; this.h = this.cv.height = h; const t = [this.tx(g.RGBA8, w, h, g.RGBA, U), this.tx(g.RGB10_A2, w, h, g.RGBA, g.UNSIGNED_INT_2_10_10_10_REV), this.tx(g.RGBA8, w, h, g.RGBA, U), this.tx(g.DEPTH24_STENCIL8, w, h, g.DEPTH_STENCIL, g.UNSIGNED_INT_24_8), this.tx(g.R8, w, h, g.RED, U, g.LINEAR), this.tx(g.RGBA8, w, h, g.RGBA, U, g.LINEAR)];
    if (this.half) t.push(this.tx(g.RGBA16F, w, h, g.RGBA, g.HALF_FLOAT, g.LINEAR));
    const f = [this.fb(t.slice(0, 3), t[3]), this.fb([t[4]]), this.fb([t[5]]), this.fb([t[5]], t[3])]; if (this.half) { f.push(this.fb([t[6]])); if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) this.half = false; }
    this.B = { t, f }; this.i = 0;
  }
  // 換一台車或換一隻夥伴；只換顏色時沒有形狀，沿用原本的
  put(kind, p) {
    const g = this.g, old = this.packs[kind], row = kind === 'pet' ? 4 : 0; g.bindTexture(g.TEXTURE_2D, this.mats); g.texSubImage2D(g.TEXTURE_2D, 0, 0, row, 1024, 4, g.RGBA, g.UNSIGNED_BYTE, p.mats);
    old?.tex.forEach(t => g.deleteTexture(t));
    const tex = p.tex.map(c => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !c.raw); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, c.w, c.h, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(c.px)); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, c.repeat ? g.REPEAT : g.CLAMP_TO_EDGE); if (this.aniso) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; });
    if (!p.buf) { this.packs[kind] = { ...old, tex }; this.i = 0; return; }
    if (old) { g.deleteVertexArray(old.v); old.b.forEach(b => g.deleteBuffer(b)); }
    const v = g.createVertexArray(), b = [g.createBuffer(), g.createBuffer()]; g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, b[0]); g.bufferData(g.ARRAY_BUFFER, p.buf, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, b[1]); g.bufferData(g.ELEMENT_ARRAY_BUFFER, p.I, g.STATIC_DRAW);
    for (const i of [0, 1, 2]) g.enableVertexAttribArray(i); g.vertexAttribIPointer(0, 4, g.SHORT, 16, 0); g.vertexAttribPointer(1, 4, g.INT_2_10_10_10_REV, true, 16, 8); g.vertexAttribIPointer(2, 2, g.SHORT, 16, 12); g.bindVertexArray(null);
    this.packs[kind] = { v, b, tex, groups: p.groups, axles: p.axles, neck: p.neck || 0, row }; this.i = 0;
  }
  drop(kind) { const o = this.packs[kind], g = this.g; if (!o) return; o.tex.forEach(t => g.deleteTexture(t)); g.deleteVertexArray(o.v); o.b.forEach(b => g.deleteBuffer(b)); delete this.packs[kind]; this.i = 0; }
  camera(j = [0, 0]) {
    const { az, el, dist, fov, at, shift } = this.view, a = az * rad, e = el * rad, eye = [at[0] + dist * sin(a) * cos(e), at[1] + dist * sin(e), at[2] + dist * cos(a) * cos(e)], v = look(eye, at), fy = tan(fov * rad / 2), fx = fy * this.w / this.h, n = max(3, dist - 24), f = dist + 26, ox = j[0], oy = shift + j[1];
    const VP = mul4([1 / fx, 0, 0, 0, 0, 1 / fy, 0, 0, -ox, -oy, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], v.m), z = v.z, x = v.x;
    const l = norm([z[0] * .62 + x[0] * .30, z[1] * .62 + x[1] * .3 + .80, z[2] * .62 + x[2] * .30]), c = [0, 7, 0], s = 13.5;   // 主光永遠在看的人右上方
    return { eye, VP, R: new Float32Array([...x, ...v.y, ...z]), tf: [fx, fy], nf: [n, f], off: [ox, oy], L: l, LP: mul4([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / 60, 0, 0, 0, -1, 1], look([c[0] + l[0] * 30, c[1] + l[1] * 30, c[2] + l[2] * 30], c, [0, 0, 1]).m) };
  }
  // 頭跟著看的人轉：正前方是 90 度，兩側最多轉到能看到臉，繞到背後就看前面
  gaze() { const f = ((this.view.az - 90 + 540) % 360 + 360) % 360 - 180, a = Math.abs(f); return ((a < 120 ? .571 * a : 1.142 * (180 - a)) * Math.sign(f) + 32) * -rad; }
  meshes(P, pick, tex) {
    const g = this.g; g.uniform1i(P.u('mats'), 7); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, this.mats); if (tex) g.uniform1i(P.u('tex'), 0); g.activeTexture(g.TEXTURE0);
    for (const o of Object.values(this.packs)) { const list = o.groups.filter(pick); if (!list.length) continue; g.uniform1i(P.u('row'), o.row); g.uniform4fv(P.u('axle'), [0, 1].flatMap(i => { const a = o.axles[i] || [0, 0]; return [...a, cos(this.roll), -sin(this.roll)]; })); const y = this.gaze(); g.uniform3f(P.u('neck'), o.neck, cos(y), sin(y)); g.bindVertexArray(o.v); for (const q of list) { if (tex) g.bindTexture(g.TEXTURE_2D, q.tex < 0 ? this.blank : o.tex[q.tex]); g.drawElements(g.TRIANGLES, q.n, g.UNSIGNED_INT, q.at * 4); } }
  }
  full(P, tex, set) { const g = this.g; g.useProgram(P.p); let i = 0; for (const k in tex) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, tex[k]); g.uniform1i(P.u(k), i++); } set(P.u); g.bindVertexArray(this.none); g.drawArrays(g.TRIANGLES, 0, 3); }
  // scale 小於 1：轉動時畫小一點求順；still：停下來時的第幾張
  frame({ scale = 1, still = -1 } = {}) {
    const g = this.g, { t, f } = this.B, fine = still >= 0 && this.half, w = fine ? this.w : round(this.w * scale), h = fine ? this.h : round(this.h * scale), hal = (n, b) => { let r = 0, q = 1 / b; for (; n; n = Math.floor(n / b), q /= b) r += n % b * q; return r; };
    const c = this.camera(fine ? [(hal(still + 1, 2) - .5) * 2 / w, (hal(still + 1, 3) - .5) * 2 / h] : undefined), k = w / this.w * (this.ink ?? this.w / 640), seed = fine ? still + 1 : -1, K = hex('#171D27');
    if (!fine || still === 0) {   // 陰影
      g.bindFramebuffer(g.FRAMEBUFFER, this.sf); g.viewport(0, 0, S, S); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(true); g.depthFunc(g.LESS); g.clearBufferfv(g.DEPTH, 0, [1]); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 3); g.useProgram(this.P.sh.p); g.uniformMatrix4fv(this.P.sh.u('VP'), false, c.LP); g.uniform3f(this.P.sh.u('fat'), 0, 0, 0); this.meshes(this.P.sh, q => !q.clear && !q.dark); g.disable(g.POLYGON_OFFSET_FILL);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, f[0]); g.viewport(0, 0, w, h); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(true); g.stencilMask(255); for (let i = 0; i < 3; i++) g.clearBufferfv(g.COLOR, i, [0, 0, 0, 0]); g.clearBufferfi(g.DEPTH_STENCIL, 0, 1, 0);
    const geo = this.P.geo; g.useProgram(geo.p); g.uniformMatrix4fv(geo.u('VP'), false, c.VP); g.uniform3f(geo.u('fat'), 0, 0, 0); this.meshes(geo, q => !q.clear, true);
    const G = { g1: t[1], g2: t[2], gz: t[3] }, common = u => { g.uniform3fv(u('eye'), c.eye); g.uniformMatrix3fv(u('cam'), false, c.R); g.uniform2fv(u('tf'), c.tf); g.uniform2f(u('res'), w, h); g.uniform2fv(u('nf'), c.nf); g.uniform2fv(u('off'), c.off); g.uniformMatrix4fv(u('VP'), false, c.VP); g.uniform1f(u('seed'), seed); };
    const zoom = fine ? 1 : 2; g.disable(g.DEPTH_TEST); g.bindFramebuffer(g.FRAMEBUFFER, f[1]); g.viewport(0, 0, Math.ceil(w / zoom), Math.ceil(h / zoom)); this.full(this.P.ao, G, u => { common(u); g.uniform1f(u('R'), 1.15); g.uniform1f(u('zoom'), zoom); g.uniform1i(u('NS'), 8); });
    g.bindFramebuffer(g.FRAMEBUFFER, f[2]); g.viewport(0, 0, w, h); this.full(this.P.lit, { g0: t[0], ...G, gao: t[4], sm: this.sm, mats: this.mats }, u => { common(u); g.uniformMatrix4fv(u('LP'), false, c.LP); g.uniform3fv(u('L'), c.L); g.uniform3fv(u('K'), K); g.uniform1f(u('wo'), 3.1 * k); g.uniform1f(u('wi'), max(1, 1.9 * k)); g.uniform1f(u('wc'), max(1, 1.05 * k)); g.uniform1f(u('aoz'), 1 / zoom); g.uniform1i(u('NP'), fine ? 6 : 5); g.uniform1i(u('NA'), 8); });
    if (Object.values(this.packs).some(o => o.groups.some(q => q.clear))) {   // 風鏡：疊在上面，再描外框
      const P = this.P.glass; g.bindFramebuffer(g.FRAMEBUFFER, f[3]); g.useProgram(P.p); g.uniformMatrix4fv(P.u('VP'), false, c.VP); g.uniform3fv(P.u('eye'), c.eye); g.uniform3fv(P.u('K'), K); g.uniform3f(P.u('fat'), 0, 0, 0); g.uniform1f(P.u('line'), 0);
      g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enable(g.STENCIL_TEST); g.stencilFunc(g.ALWAYS, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.REPLACE); g.enable(g.CULL_FACE); this.meshes(P, q => q.clear);
      g.disable(g.CULL_FACE); g.depthMask(false); g.stencilFunc(g.NOTEQUAL, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.KEEP); g.uniform3f(P.u('fat'), 1.9 * k, w / 2, h / 2); g.uniform1f(P.u('line'), 1); this.meshes(P, q => q.clear); g.depthMask(true); g.disable(g.STENCIL_TEST); g.disable(g.DEPTH_TEST); g.disable(g.BLEND);
    }
    if (fine) { g.bindFramebuffer(g.FRAMEBUFFER, f[4]); if (still === 0) g.clearBufferfv(g.COLOR, 0, [0, 0, 0, 0]); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); this.full(this.P.add, { t: t[5] }, () => {}); g.disable(g.BLEND); }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.w, this.h); const v = fine ? this.camera() : c;
    this.full(this.P.out, { t: fine ? t[6] : t[5], sm: this.sm }, u => { g.uniformMatrix4fv(u('LP'), false, v.LP); g.uniform3fv(u('eye'), v.eye); g.uniformMatrix3fv(u('cam'), false, v.R); g.uniform2fv(u('tf'), v.tf); g.uniform2fv(u('off'), v.off); g.uniform2f(u('full'), this.w, this.h); g.uniform2f(u('part'), w, h); g.uniform1f(u('k'), fine ? 1 / (still + 1) : 1); g.uniform1f(u('rim'), this.rim * 6 * (this.ink ?? this.w / 640)); g.uniform1f(u('dim'), this.dim); g.uniform1f(u('disc'), this.disc); g.uniform3fv(u('K'), K); g.uniform1i(u('NP'), fine ? 24 : 10); });
  }
  // 停著時一張一張疊，疊滿就不畫了。回傳還要不要再畫
  get span() { return 18.6; }   // 轉一圈會用到多寬（模型單位）
  rest() { if (!this.half) { if (this.i) return false; this.i = 1; this.frame(); return false; } if (this.i >= STILL) return false; this.frame({ still: this.i++ }); return this.i < STILL; }
  spot(p) { const { VP: m } = this.camera(), w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5, .5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5]; }
  end() { this.g.getExtension('WEBGL_lose_context')?.loseContext(); }
}
