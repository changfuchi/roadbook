// 寫實版的立體展示台：跟電腦上畫寫實圖同一套光（太陽、天空、反光、毛），改成手機跑得動
// 轉的時候每格算一次；停下來再一盞燈一盞燈疊上去，一兩秒後就跟寫實圖一樣，之後完全不畫，不耗電
import { Stage, program, mul4, look } from '../show.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
const GEO_VS = HEAD + `
layout(location=0) in ivec4 p; layout(location=1) in vec4 n; layout(location=2) in ivec2 u; layout(location=3) in vec4 c;
uniform mat4 VP; uniform vec4 axle[2], neck, from; uniform int row; uniform sampler2D mats;
out vec3 vP, vN, vO, vT; out vec2 vU; flat out vec4 vC, vM; flat out ivec4 vK;
vec3 rot(vec3 a) { return vec3(neck.z * a.x - neck.w * a.z, a.y, neck.w * a.x + neck.z * a.z); }
void main() {
  vC = texelFetch(mats, ivec2(p.w, row), 0); vM = texelFetch(mats, ivec2(p.w, row + 1), 0); ivec4 k = ivec4(texelFetch(mats, ivec2(p.w, row + 2), 0) * 255. + .5); vec3 P = vec3(p.xyz) / 1600., N = n.xyz; vO = P;
  if (k.x == 3) { vec3 o = vec3(neck.x, 0., neck.y); P = rot(P - o) + o; N = rot(N); }   // 頭
  else if (k.x > 0) { vec4 w = axle[k.x - 1]; mat2 r = mat2(w.z, w.w, -w.w, w.z); P.xy = r * (P.xy - w.xy) + w.xy; N.xy = r * N.xy; }   // 輪子
  int t = k.y & 7; if (t == 5) { vec3 s = cross(N, from.w > .5 ? from.xyz : from.xyz - P); P += s / max(length(s), 1e-4) * (c.a * 255. - 128.) / 1500.; }   // 毛：正對看的人展開
  vP = P; vN = N; vT = c.rgb; vU = u.x == -32768 ? vec2(-9.) : vec2(u) / 8192.; vK = ivec4(t, k.y >> 3, k.z, k.w); gl_Position = VP * vec4(P, 1.);
}`;
const NOISE = `
float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return vn(p) * .5 + vn(p * 2.03 + 7.) * .25 + vn(p * 4.1 + 13.) * .125 + vn(p * 8.3 + 29.) * .0625; }`;
// 每點：0 顏色＋發光、1 法線（毛是方向）＋種類（1 實心、2 毛）、2 粗糙 金屬 透明漆
const GEO_FS = HEAD + `
in vec3 vP, vN, vO, vT; in vec2 vU; flat in vec4 vC, vM; flat in ivec4 vK; uniform sampler2D tex, map; uniform float soft;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
${NOISE}
float grain(vec3 p, int k) {   // 1 塑膠咬花、2 皮革、3 布紋、4 拉絲金屬、5 鑄鋁
  if (k == 1) return vn(p * 34.) * .5 + vn(p * 71.) * .5;
  if (k == 2) { vec3 q = p * 15.; return smoothstep(.15, .62, abs(vn(q) - .5) * 2.) * .8 + vn(q * 3.) * .2; }
  if (k == 3) return sin(p.x * 150.) * sin((p.y + p.z) * 150.) * .10 + vn(p * 24.) * .55;
  if (k == 4) return vn(vec3(p.x * 5., p.y * 55., p.z * 55.)) * .35;
  return vn(p * 26.) * .7 + vn(p * 60.) * .3;
}
void main() {
  vec3 N = normalize(vN), c = vC.rgb, m = vM.xyz; float em = vC.a * 8.; int t = vK.x; if (!gl_FrontFacing) N = -N;
  if (t >= 4) c = vT;
  else if (t > 0 && vU.x > -4.5) { vec4 q = texture(tex, vU); vec3 k = q.rgb / max(q.a, .004); if (t == 2) { if (q.a < .5) discard; c = q.rgb; } else { c = mix(c, k, q.a); if (t == 3) em = max(em, q.a * smoothstep(.75, .98, min(k.r, k.g)) * 3.); } if (vK.y > 0) m = texture(map, vU).rgb; }
  if (vK.z > 0) {   // 細紋：縮得太小看不清楚時就收掉，才不會閃
    float f = vK.z == 1 ? 34. : vK.z == 2 ? 15. : vK.z == 3 ? 24. : vK.z == 4 ? 45. : 26., near = clamp(1.6 - length(fwidth(vO)) * f, 0., 1.);
    if (near > 0.) { float e = .012, g = grain(vO, vK.z); vec3 d = vec3(grain(vO + vec3(e, 0, 0), vK.z), grain(vO + vec3(0, e, 0), vK.z), grain(vO + vec3(0, 0, e), vK.z)) - g; d -= N * dot(d, N); N = normalize(N - d * (float(vK.w) / 127.5) * near / e * .02); }
  }
  if (soft > 0. && t != 5) { vec3 x = dFdx(vN), y = dFdy(vN); float v = min((dot(x, x) + dot(y, y)) * soft, .30); m.x = sqrt(sqrt(m.x * m.x * m.x * m.x + v * v)); }   // 轉動時：一個點裡彎得很厲害的（螺絲、邊緣）弄粗一點，才不會閃
  o0 = vec4(c, em / 8.); o1 = vec4(N, t == 5 ? 2. : 1.); o2 = vec4(m, 1.);
}`;
const NONE_FS = HEAD + `void main() {}`;
const CUT_FS = HEAD + `in vec2 vU; uniform sampler2D tex; void main() { if (vU.x > -4.5 && texture(tex, vU).a < .5) discard; }`;
const FULL_VS = HEAD + `void main() { gl_Position = vec4(vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.))[gl_VertexID], 0., 1.); }`;
// 天空：雲、地平線的樹、柏油路。算一次存成圖，後面都查圖
const SKY_FS = HEAD + `
uniform vec2 res; uniform vec3 Ls, Es; out vec4 o; ${NOISE}
vec3 sky(vec3 d) {
  float y = d.y; vec3 hz = vec3(.86, .92, 1.0) * 1.15, up = vec3(.20, .37, .70) * .95, s = mix(hz, up, pow(clamp(y, 0., 1.), .48));
  float a = atan(d.z, d.x), cl = fbm(vec3(d.x, d.y * 2.6, d.z) * 3.1 + 4.); s = mix(s, vec3(1.32, 1.30, 1.28), smoothstep(.50, .66, cl) * smoothstep(.03, .30, y) * .85);
  float g = max(dot(d, Ls), 0.); s += Es * .010 * pow(g, 24.) + Es * .0016 * pow(g, 4.);
  float hill = .055 + .05 * vn(vec3(a * 2.2, 3., 1.)) + .02 * vn(vec3(a * 9., 5., 2.)); vec3 trees = mix(vec3(.060, .085, .055), vec3(.15, .20, .19), smoothstep(0., .1, y));
  s = mix(s, trees, smoothstep(hill, hill - .012, y)); vec3 road = mix(vec3(.25, .245, .24), vec3(.175, .172, .17), smoothstep(-.02, -.7, y)); return mix(s, road, smoothstep(.004, -.012, y));
}
void main() { vec2 u = gl_FragCoord.xy / res; float a = u.x * 6.2831853, t = u.y * 3.14159265; o = vec4(sky(vec3(sin(t) * cos(a), cos(t), sin(t) * sin(a))), 1.); }`;
const COMMON = HEAD + `
uniform sampler2D g0, g1, g2, gz, env; uniform sampler2DShadow sm; uniform vec3 eye, L, E, sh[9]; uniform mat3 cam; uniform vec2 tf, res, nf, off, rt; uniform mat4 VP, LP;
const float PI = 3.14159265;
float vz(ivec2 q) { return 2. * nf.x * nf.y / (nf.y + nf.x - (texelFetch(gz, q, 0).x * 2. - 1.) * (nf.y - nf.x)); }   // 離鏡頭平面多遠
vec3 rd(vec2 px) { return cam * vec3((px / res * 2. - 1. - off) * tf, -1.); }
void basis(vec3 n, out vec3 t, out vec3 b) { t = normalize(abs(n.y) < .95 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))); b = cross(n, t); }
vec3 er(vec3 d) { return vec3(d.x * rt.x + d.z * rt.y, d.y, d.z * rt.x - d.x * rt.y); }   // 天空跟著看的人轉
vec3 skyAt(vec3 d, float lod) { d = er(d); return textureLod(env, vec2(atan(d.z, d.x) * .15915494, acos(clamp(d.y, -1., 1.)) * .31830989), lod).rgb; }
vec3 irr(vec3 n) { n = er(n); return max(sh[0] + sh[1] * n.y + sh[2] * n.z + sh[3] * n.x + sh[4] * n.x * n.y + sh[5] * n.y * n.z + sh[6] * (3. * n.z * n.z - 1.) + sh[7] * n.x * n.z + sh[8] * (n.x * n.x - n.y * n.y), vec3(0.)); }
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
float G1(float nx, float a) { float k = a * .5; return nx / (nx * (1. - k) + k); }
float low(vec3 P, vec3 R) { return R.y < 0. ? mix(.38, 1., smoothstep(0., 9., P.y / max(-R.y, .02))) : 1.; }   // 越靠近地面，反射的路面越暗
vec3 fur(vec3 T, vec3 V, vec3 base, float vis, float gl) {   // gl：毛的亮光，轉動時收一點才不會閃
  float tl = dot(T, L), sl = sqrt(max(0., 1. - tl * tl)), tv = dot(T, V), sv = sqrt(max(0., 1. - tv * tv)), cv = max(0., sl * sv - tl * tv), back = .55 + .45 * dot(normalize(L - T * tl + 1e-4), normalize(V - T * tv + 1e-4));
  return E * vis * (base / PI * sl * (.42 + .58 * back) * 1.25 + (vec3(.030) + base * .05) * pow(cv, 26.) * 2.2 * gl + base * .10 * pow(max(0., sl * sv + tl * tv * .6), 6.));
}
vec3 direct(vec3 N, vec3 V, vec3 dif, vec3 F0, float a, float coat, float cf, float sun) {   // 直接照到的光，還沒乘影子
  float nl = dot(N, L), nv = max(dot(N, V), .02); vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.), a2 = a + .035, ca = .057; vec3 Fh = F0 + (1. - F0) * pow(1. - vh, 5.);
  vec3 sp = sun * ggx(nh, a2) * G1(nl, a2) * G1(nv, a2) * Fh / (4. * nl * nv); float cs = sun * coat * ggx(nh, ca) * (.04 + .96 * pow(1. - vh, 5.)) / (4. * max(nl, nv)); return E * nl * ((dif / PI * (1. - Fh) + sp) * (1. - cf) + cs);
}`;
// 凹縫的暗處，轉動時用
const AO_FS = COMMON + `
uniform float zoom; out vec4 o;
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy * zoom); vec4 a = texelFetch(g1, q, 0); if (a.w < .5) { o = vec4(1.); return; }
  float z = vz(q), s = 0.; vec3 P = eye + rd(vec2(q) + .5) * z, N = a.w > 1.5 ? normalize(eye - P) : normalize(a.xyz), t, b; basis(N, t, b);
  ivec2 m = ivec2(gl_FragCoord.xy) & 3; float turn = float((m.x * 4 + m.y * 7 + m.x * m.y * 5) & 15) / 16.;
  for (int i = 0; i < 10; i++) {
    float f = float(i), u = (f + .5) / 10., v = (f * .618 + turn) * 6.2832, w = fract(f * .377 + turn * .5 + .2), r = sqrt(u), D = i % 3 == 0 ? 1. : i % 3 == 1 ? 2.2 : 4.5; vec4 k = VP * vec4(P + N * .03 + (t * cos(v) * r + b * sin(v) * r + N * sqrt(1. - u)) * D * (.06 + w * w * .94), 1.);
    vec2 e = (k.xy / k.w * .5 + .5) * res; if (e.x < 0. || e.y < 0. || e.x >= res.x || e.y >= res.y) continue; float y = vz(ivec2(e)); if (y < k.w - .04) s += smoothstep(D * 1.8, D * .5, k.w - y);
  }
  o = vec4(1. - s / 10.);
}`;
const FAST_FS = COMMON + `
uniform sampler2D gao; uniform float aoz; out vec4 o;
float sun(vec3 P, vec3 N) { vec3 c = (LP * vec4(P + N * .045, 1.)).xyz * .5 + .5; float s = 0.; for (int i = 0; i < 5; i++) { float r = sqrt((float(i) + .5) / 5.) * .0017, a = float(i) * 2.39996; s += texture(sm, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z - .0011)); } return s * .2; }
vec2 ab(float r, float nv) { vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float k = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return vec2(-1.04, 1.04) * k + q.zw; }
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy); vec4 a1 = texelFetch(g1, q, 0); if (a1.w < .5) { o = vec4(0.); return; }
  vec3 r0 = rd(gl_FragCoord.xy), P = eye + r0 * vz(q), V = -normalize(r0), N = a1.xyz, C; vec4 c0 = texelFetch(g0, q, 0), m = texelFetch(g2, q, 0); vec3 base = pow(c0.rgb, vec3(2.2));
  vec2 u = gl_FragCoord.xy * aoz, p = 1. / vec2(textureSize(gao, 0)); float ao = .25 * (texture(gao, (u + vec2(-1., -1.)) * p).x + texture(gao, (u + vec2(1., -1.)) * p).x + texture(gao, (u + vec2(-1., 1.)) * p).x + texture(gao, (u + vec2(1., 1.)) * p).x), near = smoothstep(0., 7., P.y); vec3 road = vec3(.21, .205, .20) * mix(.12, .85, near);
  if (a1.w > 1.5) { C = fur(N, V, base, sun(P, V * .5 + L * .8), .35); vec3 n = normalize(V * .75 + vec3(0., .45, 0.)); C += base * (irr(n) / PI * 1.05 * ao + road * .3 + (1. - ao) * .20); }
  else {
    if (dot(N, V) < 0.) N = normalize(N - V * dot(N, V) * 1.02); float nl = dot(N, L), nv = max(dot(N, V), .02), a = max(m.x * m.x, .002), cf = m.z * (.04 + .96 * pow(1. - nv, 5.)); vec3 F0 = mix(vec3(.04), base, m.y), dif = base * (1. - m.y), R = reflect(-V, N); C = nl > 0. ? direct(N, V, dif, F0, a, m.z, cf, 1.) * sun(P, N) : vec3(0.);
    C += dif * (1. - cf) * (irr(N) / PI * ao + road * (1. - N.y) * .5 * ao + (1. - ao) * .12);
    float so = clamp(pow(nv + ao, exp2(-16. * m.x - 1.)) - 1. + ao, 0., 1.), lw = low(P, R); vec2 k = ab(m.x, nv); vec3 dark = vec3(.07, .072, .078);
    C += mix(dark, skyAt(R, log2(1. + a * 130.)) * lw, so) * (F0 * k.x + k.y) * (1. - cf); if (m.z > .01) C += mix(dark, skyAt(R, .6) * lw, clamp(so * 1.1, 0., 1.)) * cf;
    C += base * c0.a * 8.;
  }
  o = vec4(min(C, vec3(30.)), 1.);
}`;
// 停下來時：一次一盞燈，反射和旁邊零件彈回來的光也慢慢疊
const FINE_FS = COMMON + `
uniform sampler2D old; uniform float day; uniform uint pass; layout(location=0) out vec4 o; layout(location=1) out vec4 s;
uvec3 st; vec3 rnd() { st = st * 1664525u + 1013904223u; st.x += st.y * st.z; st.y += st.z * st.x; st.z += st.x * st.y; st ^= st >> 16u; st.x += st.y * st.z; st.y += st.z * st.x; st.z += st.x * st.y; return vec3(st & 0xffffffu) / 16777216.; }
float lit(vec3 P, vec3 N) { vec3 c = (LP * vec4(P + N * .045, 1.)).xyz * .5 + .5; if (c.x < .003 || c.y < .003 || c.x > .997 || c.y > .997) return 1.; return texture(sm, vec3(c.xy + (rnd().xy - .5) * (day > .5 ? .0016 : .009), c.z - (day > .5 ? .0010 : .0022))); }
vec4 march(vec3 P, vec3 d, float len) {   // 沿著反射的方向在畫面裡找東西
  float k = rnd().x, last = 0.; if ((VP * vec4(P + d * len, 1.)).w < 1.) return vec4(-1.);
  for (int i = 0; i < 14; i++) { float t = (float(i) + k) / 14.; t *= t; vec4 c = VP * vec4(P + d * len * t, 1.); vec2 e = c.xy / c.w * .5 + .5; if (e.x <= 0. || e.y <= 0. || e.x >= 1. || e.y >= 1.) break; ivec2 q = ivec2(e * res); float z = vz(q), th = .06 + (t - last) * len * 1.3; last = t; if (z < c.w - .015 && z > c.w - th - .25) return vec4(min(texelFetch(old, q, 0).rgb, vec3(8.)), 1.); }
  return vec4(-1.);
}
vec3 mirror(vec3 P, vec3 N, vec3 V, float a, vec3 F0, float far) {
  vec3 t, b, u = rnd(); basis(N, t, b); float ph = 6.2832 * u.x, ct = sqrt((1. - u.y) / (1. + (a * a - 1.) * u.y)), si = sqrt(max(0., 1. - ct * ct)); vec3 H = normalize(t * cos(ph) * si + b * sin(ph) * si + N * ct), R = reflect(-V, H);
  float nl = dot(N, R), vh = max(dot(V, H), 0.), nv = max(dot(N, V), .02), nh = max(dot(N, H), .001); if (nl <= 0.) return vec3(0.); vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.), W = F * G1(nl, a) * G1(nv, a) * vh / (nh * nv);
  vec4 h = march(P + N * .03, R, far); vec3 e = h.w > 0. ? h.rgb : skyAt(R, log2(1. + a * 40.)) * low(P, R); return min(e, vec3(6.)) * min(W, vec3(1.6));
}
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy); st = uvec3(uint(q.x), uint(q.y), pass); vec4 a1 = texelFetch(g1, q, 0); vec3 r0 = rd(gl_FragCoord.xy), V0 = normalize(r0); o = vec4(0.); s = vec4(0.);
  if (a1.w < .5) { if (V0.y < -.001) { vec3 G = eye - V0 * (eye.y / V0.y); float u = dot(E, vec3(.333)) * max(L.y, 0.); s = vec4(u * lit(G, vec3(0., 1., 0.)), u, 0., 0.); } return; }   // 地面：只記影子
  vec3 P = eye + r0 * vz(q), V = -V0, N = a1.xyz, C, t, b; vec4 c0 = texelFetch(g0, q, 0), m = texelFetch(g2, q, 0); vec3 base = pow(c0.rgb, vec3(2.2));
  if (a1.w > 1.5) { C = fur(N, V, base, lit(P, V * .5 + L * .8), 1.); vec3 u = rnd(); basis(V, t, b); vec4 h = march(P + V * .05, normalize(V * .35 + t * (u.x * 2. - 1.) + b * (u.y * 2. - 1.) + vec3(0., .1, 0.)), 1.6); if (h.w > 0.) C += h.rgb * base * .45; }
  else {
    if (dot(N, V) < 0.) N = normalize(N - V * dot(N, V) * 1.02); float nv = max(dot(N, V), .02), a = max(m.x * m.x, .002), cf = m.z * (.04 + .96 * pow(1. - nv, 5.)); vec3 F0 = mix(vec3(.04), base, m.y), dif = base * (1. - m.y); C = dot(N, L) > 0. ? direct(N, V, dif, F0, a, m.z, cf, day) * lit(P, N) : vec3(0.);
    C += mirror(P, N, V, a, F0, 7.) * (1. - cf); if (m.z > .01) C += mirror(P, N, V, .018, vec3(.04), 7.) * m.z;
    vec3 u = rnd(); basis(N, t, b); float k = sqrt(u.x); vec3 d = t * cos(6.2832 * u.y) * k + b * sin(6.2832 * u.y) * k + N * sqrt(1. - u.x); vec4 h = march(P + N * .03, d, 4.); if (h.w > 0.) C += h.rgb * dif; else if (d.y < 0.) C += dif * vec3(.21, .205, .20) * mix(.12, .85, smoothstep(0., 7., P.y));
    C += base * c0.a * 8.;
  }
  o = vec4(min(C, vec3(30.)), 1.);
}`;
const GLASS_FS = COMMON + `
in vec3 vP, vN; flat in vec4 vC, vM; uniform float amb; out vec4 o;
void main() {
  vec3 V = normalize(eye - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N; vec3 R = reflect(-V, N), b = pow(vC.rgb, vec3(2.2)); float F = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.), a = clamp(vM.a, 0., 1.);
  vec3 c = skyAt(R, 0.) * low(vP, R) * F + b * a * (.25 + .55 * (E * abs(dot(N, L)) + irr(N) * amb) / PI) + b * vC.a * 8. * a + E * amb * pow(max(dot(R, L), 0.), 900.) * F * 14.; o = vec4(c, clamp(a + F, 0., 1.));
}`;
const ADD_FS = HEAD + `uniform sampler2D t, s; layout(location=0) out vec4 o; layout(location=1) out vec4 p; void main() { ivec2 q = ivec2(gl_FragCoord.xy); o = texelFetch(t, q, 0); p = texelFetch(s, q, 0); }`;
// 放上畫面：調色、鋸齒磨平、地上的影子和圓盤
const OUT_FS = COMMON + `
uniform sampler2D F, A, B; uniform vec2 full, part; uniform float k, w, dim, disc; out vec4 o;
vec4 tone(vec4 h) { if (h.a < .002) return vec4(0.); vec3 x = h.rgb / h.a * .72; x = pow(clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.), vec3(1. / 2.2)); return vec4(mix(vec3(dot(x, vec3(.3, .59, .11))), x, 1.06) * h.a, h.a); }
float lum(vec4 c) { return dot(c.rgb, vec3(.3, .59, .11)) + c.a * .35; }
vec4 quick(vec2 u) {   // 斜邊沿著邊緣的方向抹一下
  vec2 z = 1. / vec2(textureSize(F, 0)); vec4 m = tone(texture(F, u)); float a = lum(tone(texture(F, u + vec2(-.5, -.5) * z))), b = lum(tone(texture(F, u + vec2(.5, -.5) * z))), c = lum(tone(texture(F, u + vec2(-.5, .5) * z))), d = lum(tone(texture(F, u + vec2(.5, .5) * z))), M = lum(m), lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d)));
  if (hi - lo < max(.04, hi * .11)) return m; vec2 g = vec2(c + d - a - b, a + c - b - d); g /= max(min(abs(g.x), abs(g.y)) + (a + b + c + d) * .03, .008); g = clamp(g, vec2(-6.), vec2(6.)) * z;
  vec4 p = .5 * (tone(texture(F, u - g * .1667)) + tone(texture(F, u + g * .1667))), q = p * .5 + .25 * (tone(texture(F, u - g * .5)) + tone(texture(F, u + g * .5))); float l = lum(q); return l < lo || l > hi ? p : q;
}
void main() {
  vec2 u = gl_FragCoord.xy / full; vec4 m = w < 1. ? quick(u * part) : vec4(0.); if (w > 0.) m = mix(m, tone(texelFetch(A, ivec2(gl_FragCoord.xy), 0) * k), w); if (m.a > .996) { o = m; return; }
  vec3 d = cam * vec3((u * 2. - 1. - off) * tf, -1.); float s = 0.; vec4 y = vec4(0.);
  if (d.y < -.001) {
    vec3 G = eye - d * (eye.y / d.y); float R = length(G.xz), f = max(fwidth(R), 1e-4);
    if (w < 1.) { vec3 c = (LP * vec4(G, 1.)).xyz * .5 + .5; for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + .5) / 12.) * .010, a = float(i) * 2.39996; s += 1. - texture(sm, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z - .002)); } s = s / 12. * .52 + exp(-G.z * G.z / 2.2) * smoothstep(11., 6.5, abs(G.x)) * .42; }
    if (w > 0.) { vec4 b = texelFetch(B, ivec2(gl_FragCoord.xy), 0); s = mix(s, 1. - b.x / max(b.y, 1e-4), w); } s = clamp(s, 0., 1.) * dim;
    if (disc > 0.) {   // 圓盤：柏油路面、黃色虛線、深色邊
      float a = atan(G.z, G.x) * 24. / 6.28319, q = abs(fract(a) - .5), e = fwidth(a), n = fract(sin(dot(floor(G.xz * 9.), vec2(12.99, 78.23))) * 43758.5); e = e > .5 ? .02 : e; vec3 c = mix(vec3(.40, .43, .46), vec3(.30, .33, .36), smoothstep(2., disc, R)) * (.96 + .08 * n);
      c = mix(c, vec3(.96, .78, .30), smoothstep(f, 0., abs(R - disc + 1.2) - .12) * smoothstep(.25 + e, .25 - e, q)); c = mix(c, vec3(.10, .12, .15), smoothstep(disc - f, disc + f, R)); y = vec4(c, 1.) * smoothstep(disc + .35 + f, disc + .35 - f, R) * step(R, disc + 2.); s *= smoothstep(disc + .1, disc - .1, R);
    } else { vec2 b = min(u, 1. - u); s *= smoothstep(13., 6., R) * smoothstep(0., .07, min(b.x, b.y)); }   // 影子不要在圖的邊緣被切一刀
  }
  vec4 b = vec4(vec3(.03, .035, .045) * s, s); b += y * (1. - s); o = m + b * (1. - m.a);
}`;
// 太陽的方向和亮度、整片天空的柔光（球諧九個係數）、停下來時要疊的六十盞燈 [是不是太陽, 方向, 亮度]。從電腦的攝影棚算出來的
const SUN = [.529, .7919, .3049], GLOW = [4.6, 4.278, 3.772], SH = new Float32Array([.8892, 1.0501, 1.3421, .8336, 1.0092, 1.3443, -.0031, .0007, .0087, .0266, .0199, .0073, .0187, .0155, .0102, -.0112, -.0085, -.0036, .0184, .0152, .0062, -.0689, -.0606, -.0484, .0349, .0264, .0007]);
const LIGHTS = [[0, .562, .827, .019, .0623, .0892, .1409], [1, .519, .783, .343, .1917, .1782, .1572], [0, -.697, .716, -.04, .0662, .0959, .1523], [1, .538, .773, .336, .1917, .1782, .1572], [0, .312, .196, -.93, .0999, .115, .1388], [0, .39, .554, .735, .0743, .0982, .1428], [1, .531, .804, .267, .1917, .1782, .1572], [0, -.757, .507, -.412, .0777, .1026, .1486], [1, .557, .781, .281, .1917, .1782, .1572], [0, -.607, .203, .768, .1167, .1337, .1621], [0, .701, .594, .395, .1031, .1185, .1482], [1, .514, .811, .278, .1917, .1782, .1572], [0, -.003, .9, -.435, .1046, .1207, .153], [1, .558, .773, .301, .1917, .1782, .1572], [0, .658, .189, -.729, .1115, .1216, .1381], [0, -.005, .806, .592, .0642, .0904, .1407], [1, .545, .774, .322, .1917, .1782, .1572], [0, -.873, .175, -.455, .0982, .1121, .1326], [1, .503, .812, .296, .1917, .1782, .1572], [0, .381, .85, -.364, .0536, .0833, .1405], [0, -.057, .494, .868, .0918, .1107, .1462], [1, .554, .78, .29, .1917, .1782, .1572], [0, .983, .18, -.039, .0845, .0985, .1194], [0, -.221, .973, -.064, .0836, .1031, .1418], [1, .551, .776, .307, .1917, .1782, .1572], [0, -.399, .516, -.758, .0917, .1091, .1418], [1, .536, .782, .318, .1917, .1782, .1572], [0, -.203, .178, .963, .1217, .1358, .1588], [1, .536, .798, .274, .1917, .1782, .1572], [0, .867, .489, .097, .0626, .0808, .1145], [0, -.375, .867, .329, .1067, .1269, .1666], [1, .543, .789, .289, .1917, .1782, .1572], [0, .874, .244, -.421, .1207, .129, .1413], [1, .504, .797, .333, .1917, .1782, .1572], [0, -.556, .192, -.809, .102, .1173, .1404], [0, .054, .991, .123, .0857, .1099, .1576], [1, .54, .783, .309, .1917, .1782, .1572], [0, -.884, .18, .431, .117, .1333, .1601], [1, .528, .789, .313, .1917, .1782, .1572], [0, -.1, .672, -.734, .0923, .1068, .1349], [0, .659, .255, .708, .1149, .1297, .1531], [1, .522, .805, .282, .1917, .1782, .1572], [0, .271, .573, -.774, .087, .1076, .1464], [1, .519, .789, .327, .1917, .1782, .1572], [0, -.731, .574, .369, .1163, .1354, .1718], [0, .387, .835, .391, .1122, .128, .1595], [1, .527, .801, .284, .1917, .1782, .1572], [0, .897, .193, .397, .0867, .1012, .1232], [0, .598, .523, -.608, .1351, .1421, .1568], [1, .506, .799, .323, .1917, .1782, .1572], [0, -.426, .6, .677, .1363, .1504, .178], [1, .52, .801, .295, .1917, .1782, .1572], [0, -.116, .222, -.968, .1102, .1293, .1606], [1, .52, .798, .304, .1917, .1782, .1572], [0, -.967, .255, -.004, .1298, .1528, .1916], [0, .784, .555, -.278, .1114, .1236, .1475], [1, .513, .799, .314, .1917, .1782, .1572], [0, .282, .178, .943, .1158, .1316, .1573], [1, .507, .805, .308, .1917, .1782, .1572], [0, -.393, .812, -.431, .1087, .1262, .1606]];
const { sin, cos, min, max, round, hypot } = Math, rad = Math.PI / 180, dir = v => { const l = hypot(...v); return v.map(x => x / l); };

export class Real extends Stage {
  constructor(cv, { dim = .8, disc = 0, fine = 1 } = {}) { super(cv, { rim: 0, dim, disc }); this.over = fine; }   // fine 2：小圖畫兩倍大再縮，邊緣才細
  get still() { return LIGHTS.length; }
  get real() { return true; }
  shaders() {
    const g = this.g; if (!this.half) throw Error('half float');
    const P = { geo: program(g, GEO_VS, GEO_FS), glass: program(g, GEO_VS, GLASS_FS), sh: program(g, GEO_VS, NONE_FS), cut: program(g, GEO_VS, CUT_FS), ao: program(g, FULL_VS, AO_FS), fast: program(g, FULL_VS, FAST_FS), fine: program(g, FULL_VS, FINE_FS), add: program(g, FULL_VS, ADD_FS), out: program(g, FULL_VS, OUT_FS), sky: program(g, FULL_VS, SKY_FS) };
    const w = 512, h = 256, t = this.env = this.tx(g.RGBA16F, w, h, g.RGBA, g.HALF_FLOAT, g.LINEAR), f = this.fb([t]); if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw Error('half float');
    g.viewport(0, 0, w, h); this.full(P.sky, {}, u => { g.uniform2f(u('res'), w, h); g.uniform3fv(u('Ls'), SUN); g.uniform3fv(u('Es'), GLOW); }); g.deleteFramebuffer(f); g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT);
    return P;
  }
  size(w, h) {
    if (this.cw === w && this.ch === h) return; const g = this.g, B = this.B, H = g.HALF_FLOAT, U = g.UNSIGNED_BYTE; if (B) { B.t.forEach(t => g.deleteTexture(t)); B.f.forEach(f => g.deleteFramebuffer(f)); } this.free();
    this.cw = this.cv.width = w; this.ch = this.cv.height = h; w = this.w = w * this.over; h = this.h = h * this.over;
    const t = [this.tx(g.RGBA8, w, h, g.RGBA, U), this.tx(g.RGBA16F, w, h, g.RGBA, H), this.tx(g.RGBA8, w, h, g.RGBA, U), this.tx(g.DEPTH_COMPONENT24, w, h, g.DEPTH_COMPONENT, g.UNSIGNED_INT), this.tx(g.R8, w, h, g.RED, U, g.LINEAR), this.tx(g.RGBA16F, w, h, g.RGBA, H, g.LINEAR)];
    this.B = { t, f: [this.fb(t.slice(0, 3), 0, t[3]), this.fb([t[4]]), this.fb([t[5]]), this.fb([t[5]], 0, t[3])] }; this.i = 0;
  }
  free() { const g = this.g; if (this.A) { this.A.t.forEach(t => g.deleteTexture(t)); this.A.f.forEach(f => g.deleteFramebuffer(f)); this.A = null; } }
  sums() {   // 疊圖用的，停下來才配
    if (this.A) return this.A; const g = this.g, { w, h } = this, H = g.HALF_FLOAT, F = () => this.tx(g.RGBA16F, w, h, g.RGBA, H), R = () => this.tx(g.RG16F, w, h, g.RG, H), t = [F(), R(), F(), R()]; return this.A = { t, f: [this.fb([t[0], t[1]]), this.fb([t[0]], 0, this.B.t[3]), this.fb([t[2], t[3]])] };
  }
  put(kind, p) {
    super.put(kind, p); const o = this.packs[kind], g = this.g; if (!p.buf) return; g.bindVertexArray(o.v); g.bindBuffer(g.ARRAY_BUFFER, o.b[0]); g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 4, g.UNSIGNED_BYTE, true, 16, 12); g.bindVertexArray(null); o.far = p.far;
  }
  get span() { return 2 * max(9.3, this.packs.bike?.far || 0) + .5; }   // 轉一圈會用到多寬
  sunlight(l) {   // 燈的方向是照「從右前方看」算的，跟著看的人轉
    const a = (34 - this.view.az) * rad, c = cos(a), s = sin(a), L = [l[0] * c - l[2] * s, l[1], l[0] * s + l[2] * c], o = [0, 6.5, 0], k = 14.5; return { L, LP: mul4([1 / k, 0, 0, 0, 0, 1 / k, 0, 0, 0, 0, -2 / 80, 0, 0, 0, -1, 1], look(o.map((v, i) => v + L[i] * 40), o, Math.abs(L[1]) > .9 ? [0, 0, 1] : undefined).m), rt: [c, s] };
  }
  gaze() { return super.gaze() - rad; }
  meshes(P, pick, from, tex) {
    const g = this.g; g.uniform1i(P.u('mats'), 7); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, this.mats); g.uniform4fv(P.u('from'), from); if (tex) { g.uniform1i(P.u('tex'), 0); g.uniform1i(P.u('map'), 1); } const y = this.gaze();
    for (const o of Object.values(this.packs)) { const list = o.groups.filter(pick); if (!list.length) continue; g.uniform1i(P.u('row'), o.row); g.uniform4fv(P.u('axle'), [0, 1].flatMap(i => [...(o.axles[i] || [0, 0]), cos(this.roll), -sin(this.roll)])); g.uniform4f(P.u('neck'), o.neck[0] || 0, o.neck[1] || 0, cos(y), sin(y)); g.bindVertexArray(o.v);
      for (const q of list) { if (tex) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, q.map < 0 ? this.blank : o.tex[q.map]); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, q.tex < 0 ? this.blank : o.tex[q.tex]); } g.drawElements(g.TRIANGLES, q.n, g.UNSIGNED_INT, q.at * 4); } }
  }
  shade(l, hair) {   // 陰影圖。hair：毛也擋光，停下來才算，轉的時候會變成雜點
    const g = this.g, S = this.S, from = [...l.L, 1]; g.bindFramebuffer(g.FRAMEBUFFER, this.sf); g.viewport(0, 0, S, S); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.disable(g.CULL_FACE); g.depthMask(true); g.depthFunc(g.LESS); g.clearBufferfv(g.DEPTH, 0, [1]);
    for (const [P, pick] of [[this.P.sh, q => !q.clear && !q.cut && (hair || !q.hair)], [this.P.cut, q => !q.clear && q.cut]]) { g.useProgram(P.p); g.uniformMatrix4fv(P.u('VP'), false, l.LP); this.meshes(P, pick, from, P === this.P.cut); }
  }
  solid(c, w, h, soft) { const g = this.g, P = this.P.geo; g.bindFramebuffer(g.FRAMEBUFFER, this.B.f[0]); g.viewport(0, 0, w, h); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(true); for (let i = 0; i < 3; i++) g.clearBufferfv(g.COLOR, i, [0, 0, 0, 0]); g.clearBufferfv(g.DEPTH, 0, [1]); g.useProgram(P.p); g.uniformMatrix4fv(P.u('VP'), false, c.VP); g.uniform1f(P.u('soft'), soft); this.meshes(P, q => !q.clear, [...c.eye, 0], true); g.disable(g.DEPTH_TEST); }
  set(u, c, l, w, h, E) {
    const g = this.g; g.uniform3fv(u('eye'), c.eye); g.uniformMatrix3fv(u('cam'), false, c.R); g.uniform2fv(u('tf'), c.tf); g.uniform2f(u('res'), w, h); g.uniform2fv(u('nf'), c.nf); g.uniform2fv(u('off'), c.off); g.uniformMatrix4fv(u('VP'), false, c.VP); g.uniformMatrix4fv(u('LP'), false, l.LP); g.uniform3fv(u('L'), l.L); g.uniform3fv(u('E'), E); g.uniform2fv(u('rt'), l.rt); g.uniform3fv(u('sh'), SH);
  }
  glass(c, l, w, h, E, f, amb) {
    if (!Object.values(this.packs).some(o => o.groups.some(q => q.clear))) return; const g = this.g, P = this.P.glass; g.bindFramebuffer(g.FRAMEBUFFER, f); g.viewport(0, 0, w, h); g.useProgram(P.p); this.set(P.u, c, l, w, h, E); g.uniform1f(P.u('amb'), amb); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, this.env); g.uniform1i(P.u('env'), 2);
    g.enable(g.DEPTH_TEST); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enable(g.CULL_FACE); this.meshes(P, q => q.clear, [...c.eye, 0]); g.disable(g.CULL_FACE); g.depthMask(true); g.disable(g.DEPTH_TEST); g.disable(g.BLEND);
  }
  frame({ scale = 1 } = {}) {
    const g = this.g, { t, f } = this.B, w = round(this.w * scale), h = round(this.h * scale), c = this.camera(), l = this.sunlight(SUN), G = { g0: t[0], g1: t[1], g2: t[2], gz: t[3], sm: this.sm, env: this.env }, all = u => this.set(u, c, l, w, h, GLOW); this.shade(l); this.solid(c, w, h, .5);
    g.bindFramebuffer(g.FRAMEBUFFER, f[1]); g.viewport(0, 0, Math.ceil(w / 2), Math.ceil(h / 2)); this.full(this.P.ao, { g1: t[1], gz: t[3] }, u => { all(u); g.uniform1f(u('zoom'), 2); });
    g.bindFramebuffer(g.FRAMEBUFFER, f[2]); g.viewport(0, 0, w, h); this.full(this.P.fast, { ...G, gao: t[4] }, u => { all(u); g.uniform1f(u('aoz'), .5); }); this.glass(c, l, w, h, GLOW, f[3], 1); this.part = [w / this.w, h / this.h]; this.show(0);
  }
  // 停著時的第 i 盞燈
  more(i) {
    const g = this.g, { t } = this.B, A = this.sums(), { w, h } = this, n = LIGHTS.length, [day, x, y, z, ...e] = LIGHTS[i], hal = (k, b) => { let r = 0, q = 1 / b; for (; k; k = Math.floor(k / b), q /= b) r += k % b * q; return r; }, c = this.camera([(hal(i + 1, 2) - .5) * 2 / w, (hal(i + 1, 3) - .5) * 2 / h]), l = this.sunlight([x, y, z]), E = e.map(v => v * n);
    this.shade(l, true); this.solid(c, w, h, 0); g.bindFramebuffer(g.FRAMEBUFFER, A.f[0]); g.viewport(0, 0, w, h);
    this.full(this.P.fine, { g0: t[0], g1: t[1], g2: t[2], gz: t[3], sm: this.sm, env: this.env, old: t[5] }, u => { this.set(u, c, l, w, h, E); g.uniform1f(u('day'), day); g.uniform1ui(u('pass'), i); }); this.glass(c, l, w, h, E, A.f[1], 0);
    g.bindFramebuffer(g.FRAMEBUFFER, A.f[2]); if (!i) for (const k of [0, 1]) g.clearBufferfv(g.COLOR, k, [0, 0, 0, 0]); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); this.full(this.P.add, { t: A.t[0], s: A.t[1] }, () => {}); g.disable(g.BLEND); this.show(i + 1);
  }
  show(n) {
    const g = this.g, c = this.camera(), l = this.sunlight(SUN), A = this.A, e = min(1, max(0, (n - 5) / 22)); if (n && e < 1) this.shade(l); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.cw, this.ch);
    this.full(this.P.out, { F: this.B.t[5], sm: this.sm, ...(n ? { A: A.t[2], B: A.t[3] } : {}) }, u => { this.set(u, c, l, this.cw, this.ch, GLOW); if (!n) { g.uniform1i(u('A'), 0); g.uniform1i(u('B'), 0); } g.uniform2f(u('full'), this.cw, this.ch); g.uniform2fv(u('part'), this.part); g.uniform1f(u('k'), n ? 1 / n : 1); g.uniform1f(u('w'), n && this.over === 1 ? e * e * (3 - 2 * e) : 0); g.uniform1f(u('dim'), this.dim); g.uniform1f(u('disc'), this.disc ? max(9.1, this.span / 2 - .2) : 0); });
  }
  rest() { if (!this.i) { this.i = 1; this.frame(); return this.over === 1; } if (this.over > 1 || this.i > this.still) return false; this.more(this.i++ - 1); return this.i <= this.still; }
}
