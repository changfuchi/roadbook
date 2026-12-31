// 天色和雲雨：太陽照那個時間、那個地點的實際位置，雲和雨用 Open-Meteo 的預報
import { h, icon, store, hm, dateIn, dayDiff, epochOf, md, sun, addDays } from '../util.js';
import { layer } from '../back.js';

const { sin, cos, tan, asin, atan2, min, max, floor, round, PI, abs } = Math, rad = PI / 180;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- 太陽 ---------- */
export function sunAt(ms, la, lo) {   // 高度角、方位角（度，北是 0、東是 90）
  const n = ms / 864e5 - 10957.5, g = (357.529 + .98560028 * n) * rad, L = (280.459 + .98564736 * n + 1.915 * sin(g) + .02 * sin(2 * g)) * rad, e = 23.439 * rad, f = la * rad;
  const ra = atan2(cos(e) * sin(L), cos(L)), dec = asin(sin(e) * sin(L)), H = (280.46061837 + 360.98564736629 * n + lo) * rad - ra;
  return { alt: asin(sin(f) * sin(dec) + cos(f) * cos(dec) * cos(H)) / rad, az: (atan2(-sin(H), tan(dec) * cos(f) - sin(f) * cos(H)) / rad + 360) % 360 };
}
// 太陽高度、陽光、陰影、海和雲的色調、夜色、天空上下兩色
const KEY = [
  [-14, [.38, .45, .74], [.18, .23, .44], [.20, .29, .54], 1, [10, 16, 44], [30, 46, 92]],
  [-7, [.42, .46, .74], [.22, .26, .48], [.27, .34, .58], .95, [22, 30, 74], [72, 76, 132]],
  [-2, [.72, .50, .56], [.36, .33, .56], [.56, .50, .70], .45, [64, 82, 150], [238, 146, 118]],
  [3, [1.34, .86, .56], [.54, .47, .64], [.98, .80, .76], .06, [112, 154, 214], [255, 190, 128]],
  [11, [1.26, 1.00, .74], [.55, .55, .74], [1.00, .95, .90], 0, [142, 202, 240], [255, 232, 190]],
  [26, [1.12, 1.05, .93], [.55, .60, .80], [1, 1, 1], 0, [164, 221, 248], [226, 244, 250]],
];
const NOON = { dir: [-.52, .66, -.54], sun: [1.10, 1.07, .98], shade: [.55, .60, .80], sea: [1, 1, 1], night: 0, up: [169, 224, 248], down: [221, 243, 251], live: 0 };
{ const l = Math.hypot(...NOON.dir); NOON.dir = NOON.dir.map(v => v / l); }
export function lookAt(ms, la, lo) {
  const { alt, az } = sunAt(ms, la, lo); let i = KEY.findIndex(k => alt < k[0]); if (i < 0) i = KEY.length; const a = KEY[max(i - 1, 0)], b = KEY[min(i, KEY.length - 1)], t = a === b ? 0 : (alt - a[0]) / (b[0] - a[0]), m = j => (Array.isArray(a[j]) ? a[j].map((v, n) => mix(v, b[j][n], t)) : mix(a[j], b[j], t));
  const moon = alt < -4, e = moon ? 52 : max(alt, 34), z = moon ? 320 : az, low = moon ? 40 : max(alt, 9), d = (e, z) => [cos(e * rad) * sin(z * rad), sin(e * rad), -cos(e * rad) * cos(z * rad)];
  return { dir: d(e, z), cast: d(low, z), sun: m(1), shade: m(2), sea: m(3), night: m(4), up: m(5), down: m(6), live: 1, alt, az };
}
export function blend(b, k) {   // 平常的圖面光線慢慢換成那個時間的天色
  if (!b || k <= 0) return { ...NOON, cast: NOON.dir }; if (k >= 1) return b; const o = { cast: b.cast, alt: b.alt }; for (const n of ['dir', 'sun', 'shade', 'sea', 'up', 'down']) o[n] = NOON[n].map((v, i) => mix(v, b[n][i], k)); o.night = b.night * k; o.live = k; return o;
}
export const paper = o => `linear-gradient(rgb(${o.up.map(round)}),rgb(${o.down.map(round)}) 66%)`;

// 騎到第幾公里是幾點：照行程表的到站和離站時間
export function clockOf(stops) {
  const a = stops.filter(p => p.km != null && !p.offroute && p.k !== 'opt' && p.ts).sort((x, y) => x.ts - y.ts || x.km - y.km), k = []; for (const p of a) if (!k.length || p.km >= k.at(-1)[0]) k.push([p.km, p.ts, max(p.te || p.ts, p.ts)]);
  return (km, stay = 0) => { if (!k.length) return null; const i = k.findIndex(p => p[0] > km + 1e-6), a = k[i < 0 ? k.length - 1 : max(i - 1, 0)], b = k[i]; if (abs(km - a[0]) < .02) return mix(a[1], a[2], stay); if (!b || b === a) return a[2]; return mix(a[2], b[1], (km - a[0]) / (b[0] - a[0])); };
}

/* ---------- 雲和雨 ---------- */
// box：[南, 西, 北, 東]。回傳 at(緯度, 經度, 幾點) → [雲量 0–1, 每小時雨量]
export async function forecast(tz, date, box) {
  const today = dateIn(tz, Date.now()), n = dayDiff(today, date), own = n >= 0 && n <= 15, day = own ? date : today, [s, w, nn, e] = box;
  let gx = clamp(round((e - w) / .25) + 1, 3, 9), gy = clamp(round((nn - s) / .25) + 1, 3, 14); while (gx * gy > 100) gx > 5 ? gx-- : gy--;
  const key = `sky.${day}.${box.map(v => v.toFixed(1))}`, old = store.get('sky', null); let g = old?.key === key && Date.now() - old.at < 36e5 ? old.g : null;
  if (!g) {
    const la = [], lo = []; for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { la.push((s + (nn - s) * j / (gy - 1)).toFixed(2)); lo.push((w + (e - w) * i / (gx - 1)).toFixed(2)); }
    const q = new URLSearchParams({ latitude: la.join(), longitude: lo.join(), hourly: 'cloud_cover_low,cloud_cover_mid,precipitation', timezone: tz, start_date: day, end_date: addDays(day, 1) });
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q); if (!r.ok) throw new Error('sky');
    g = (await r.json()).map(p => [p.hourly.cloud_cover_low.map((v, i) => round(min(100, v + p.hourly.cloud_cover_mid[i] * .5))).slice(0, 25), p.hourly.precipitation.map(v => round(v * 10)).slice(0, 25)]); store.set('sky', { key, at: Date.now(), g });
  }
  return { own, day, at(la, lo, hr) {
    const x = clamp((lo - w) / (e - w) * (gx - 1), 0, gx - 1.001), y = clamp((la - s) / (nn - s) * (gy - 1), 0, gy - 1.001), t = clamp(hr, 0, 23.99), i = floor(x), j = floor(y), k = floor(t), o = [0, 0];
    for (const [a, p] of [[j * gx + i, (1 - x + i) * (1 - y + j)], [j * gx + i + 1, (x - i) * (1 - y + j)], [(j + 1) * gx + i, (1 - x + i) * (y - j)], [(j + 1) * gx + i + 1, (x - i) * (y - j)]]) for (const c of [0, 1]) o[c] += mix(g[a][c][k] ?? 0, g[a][c][k + 1] ?? g[a][c][k] ?? 0, t - k) * p;
    return [o[0] / 100, o[1] / 10];
  } };
}
export const CLOUD_VS = `layout(location=0) in vec4 a; layout(location=1) in vec2 b; uniform vec2 V; uniform float px; out vec2 p; out float z, rain, seed, big;
void main() { vec4 c = VP * vec4(a.x, b.y, a.y, 1.); vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; p = q; rain = b.x; seed = a.w; big = a.z * px / c.w; z = c.z / c.w * .5 + .5; gl_Position = vec4(c.xy / c.w + q * big / V * 2., 0., 1.); }`;
export const CLOUD_FS = `in vec2 p; in float z, rain, seed, big; uniform sampler2D D; uniform vec2 V; uniform vec3 tint; uniform float time; out vec4 o;
float blob(vec2 q, vec3 c) { return length(q - c.xy) - c.z; }
float both(float a, float b) { float h = max(.14 - abs(a - b), 0.) / .14; return min(a, b) - h * h * .035; }
void main() {
  if (texture(D, gl_FragCoord.xy / V).r < z) discard; float f = fract(seed * 7.31), e = 1.2 / big; vec2 q = vec2(p.x * (f > .5 ? -1. : 1.), p.y - .30);
  float d = blob(q, vec3(-.48, -.08, .25)); d = both(d, blob(q, vec3(-.12, .10 + .08 * f, .36))); d = both(d, blob(q, vec3(.34, .0, .30))); d = both(d, blob(q, vec3(.66, -.14, .18))); float k = -(q.y + .27); d = max(d, k) + max(.09 - abs(d - k), 0.) * .25;
  float body = smoothstep(e, -e, d), line = smoothstep(-3.2 * e, -1.6 * e, d); vec3 c = mix(vec3(.72, .81, .92), vec3(1.), smoothstep(-.26, .12, q.y + .06 * sin(q.x * 9. + seed))); c = mix(c, c * vec3(.62, .68, .80), min(rain * 1.4, 1.));
  c = mix(c * tint, vec3(.10, .16, .21), line * .9); float a = body * .95;
  if (rain > .03) { float n = 8., i = floor(p.x * n), r = fract(sin(i * 12.9 + seed * 78.2) * 43758.5), y = fract(p.y * 1.5 + time * (1.5 + r * .5) + r), s = smoothstep(.17, .10, abs(fract(p.x * n) - .5) * big / n / 11.) * step(y, .40) * step(abs(p.x), .62) * step(q.y, -.29) * smoothstep(-1.28, -.75, q.y) * step(r, .35 + rain); c = mix(vec3(.16, .46, .92) * mix(vec3(1.), tint, .5), c, step(.02, body)); a = max(a, s * .9); }
  o = vec4(c * a, a);
}`;

/* ---------- 選時間 ---------- */
// o：{ el, tz, date, lat, lon, start, onTime(ms), onEnd, note() }
export function clock(o) {
  const t0 = epochOf(o.date, '00:00', o.tz), s = sun(o.date, o.lat, o.lon), pct = ms => clamp((ms - t0) / 864e3, 0, 100).toFixed(1) + '%', a = 27e5; let t = o.start, on = false;
  const big = h('b'), sub = h('span', null, `日出 ${hm(o.tz, s.rise)}　日落 ${hm(o.tz, s.set)}`), then = h('span'), play = h('button.play3', { type: 'button', onclick: () => { on = !on; show(); o.kick(); } }), show = () => { play.replaceChildren(icon(on ? 'pause' : 'play', 26)); play.setAttribute('aria-label', on ? '暫停' : '播放一整天'); };
  const bar = h('input', { type: 'range', min: 0, max: 1439, step: 5, 'aria-label': '幾點' }); bar.oninput = () => { t = t0 + bar.value * 6e4; on = false; show(); put(); o.kick(); };
  const box = h('div.ride3.time3', null, h('div.row3', null, play, h('div', null, h('div.big3', null, `${md(o.date)} `, big), sub, then), h('button.shut3', { type: 'button', 'aria-label': '結束', onclick: () => end() }, icon('x', 24))),
    h('div.hill3', { style: { '--day': `linear-gradient(90deg,#141D45,#2A3A78 ${pct(s.rise - a)},#F6A777 ${pct(s.rise)},#9ED8F5 ${pct(s.rise + a)},#BFE8FA 50%,#9ED8F5 ${pct(s.set - a)},#F39A6B ${pct(s.set)},#2A3A78 ${pct(s.set + a)},#141D45)` } }, bar));
  const put = () => { big.textContent = hm(o.tz, t); bar.value = round((t - t0) / 6e4); then.textContent = o.note(); o.onTime(t); }, off = layer(() => end()), drop = () => { off(); box.remove(); }, end = () => { drop(); o.onEnd(); };
  o.el.append(box); show(); put();
  return { drop, put, end, step(dt) { if (!on) return false; t += dt * 5400; if (t > t0 + 864e5 - 3e5) t = t0; put(); return true; } };   // 16 秒過完一天
}
