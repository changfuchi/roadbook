// 共用小工具：DOM、時間、地理、本機儲存

export function h(tag, props, ...kids) {
  const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(tag);
  const el = document.createElement(m[1] || 'div');
  for (const p of m[2].match(/[.#][\w-]+/g) || []) p[0] === '.' ? el.classList.add(p.slice(1)) : (el.id = p.slice(1));
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.append(k.nodeType ? k : document.createTextNode(k));
  }
}
// 內容一樣就不動，手指按到一半時按鈕才不會被換掉
export function put(el, kids) {
  const box = h('div', null, kids), html = box.innerHTML;
  if (el.drawn === html) return;
  const at = [...el.querySelectorAll('.roll')].map(x => [x.scrollLeft, x.scrollTop]);   // 正在捲的清單不要跳回開頭
  el.drawn = html; el.replaceChildren(...box.childNodes);
  el.querySelectorAll('.roll').forEach((x, i) => at[i] && x.scrollTo(...at[i]));
}
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}

// 圖示：單色線條，跟著文字顏色
const I = {
  sun: 'M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9M12 2v2.200M12 19.800V22M2 12h2.200M19.800 12H22M4.900 4.900l1.600 1.600M17.500 17.500l1.600 1.600M4.900 19.100l1.600-1.600M17.500 6.500l1.600-1.600',
  turn: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.6M20 4v4.6h-4.6M20 12a8 8 0 0 1-13.7 5.6L4 15.4M4 20v-4.6h4.6', hill: 'M2.5 19 9 7l4.3 7.8L15.600 11l5.900 8zM7.300 10.200l1.700 1.300 1.700-1.300', sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', play: 'M8 5.200v13.600L19 12z', pause: 'M8.500 5.500v13M15.500 5.500v13',
  nav: 'M3 11 21 3l-8 18-2-8z',
  map: 'M9 4 3 6.5v13L9 17l6 3 6-2.500v-13L15 7zM9 4v13M15 7v13',
  back: 'M15 5l-7 7 7 7',
  share: 'M12 15V4M8 7.500 12 3.500l4 4M5 12v7h14v-7',
  phone: 'M6 3h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L16 12.500l5 1.500v4a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3',
  pin: 'M12 21s7-6.200 7-11a7 7 0 0 0-14 0c0 4.800 7 11 7 11M12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5',
  me: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12',
  warn: 'M12 4 2.500 20h19zM12 10v4.500M12 17.300v.01',
  rain: 'M12 3s6 6.800 6 11a6 6 0 0 1-12 0c0-4.200 6-11 6-11',
  wind: 'M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9.500 14.500 12 17l2.500-2.500',
  talk: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3M6 11.500a6 6 0 0 0 12 0M12 17.500V21',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
  refresh: 'M20 11a8 8 0 1 0-2.300 6M20 5v6h-6',
  crew: 'M9 11.500a3.700 3.700 0 1 0 0-7.400 3.700 3.700 0 0 0 0 7.400M2.500 20c0-3.800 2.600-5.800 6.500-5.800s6.500 2 6.500 5.800M15.500 4.500a3.700 3.700 0 0 1 0 6.800M18 14.800c2.300.700 3.500 2.500 3.500 5.200',
  x: 'M6 6l12 12M18 6 6 18',
  go: 'M9 5l7 7-7 7',
  stop: 'M7.500 7.500h9v9h-9z', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', edit: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500', trash: 'M5 7h14M9.500 7V4h5v3M7 7l.800 13h8.400L17 7M10.500 11v5M13.500 11v5', add: 'M12 5v14M5 12h14', cam: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.700a3.400 3.400 0 1 0 0-6.800 3.400 3.400 0 0 0 0 6.800', film: 'M4 5h16v14H4zM4 9.700h16M4 14.300h16M8.500 5v4.700M15.500 5v4.700M8.500 14.300V19M15.500 14.300V19', star: 'M12 3.800l2.500 5.300 5.800.800-4.200 4 1 5.800L12 16.900l-5.100 2.800 1-5.800-4.200-4 5.800-.800z', down: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 19.500h14',
};
export function icon(name, size = 20) {
  return s('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'ic' }, s('path', { d: I[name] }));
}

// ---- 時間 ----
const fmtCache = new Map();
export function partsIn(tz, ms) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    fmtCache.set(tz, f);
  }
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return o;
}
export function epochOf(date, time, tz) {
  const guess = Date.parse(`${date}T${time}:00Z`);
  const p = partsIn(tz, guess);
  return guess - (Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) - guess);
}
export const dateIn = (tz, ms) => { const p = partsIn(tz, ms); return `${p.year}-${p.month}-${p.day}`; };
export const hm = (tz, ms) => { const p = partsIn(tz, ms); return `${p.hour}:${p.minute}`; };
export const WD = '日一二三四五六';
export const weekday = d => WD[new Date(d + 'T00:00:00Z').getUTCDay()];
export const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export function span(ms) {
  const m = Math.max(0, Math.round(ms / 6e4));
  if (m < 60) return `${m} 分鐘`;
  const hr = Math.floor(m / 60);
  if (hr < 24) return m % 60 ? `${hr} 小時 ${m % 60} 分` : `${hr} 小時`;
  return `${Math.floor(hr / 24)} 天 ${hr % 24} 小時`;
}

// 測試用：網址加 ?now=2027-02-27T10:00 可以預覽當天畫面
let shift = 0;
export function setClock(iso, tz) { shift = iso ? epochOf(iso.slice(0, 10), iso.slice(11, 16), tz) - Date.now() : 0; }
export const now = () => Date.now() + shift;
export const simulated = () => shift !== 0;
export const bookKey = () => (simulated() ? 'stamps.try' : 'stamps');   // 護照的章；預覽畫面蓋的另外放

// ---- 地理 ----
const R = Math.PI / 180;
export function hav(a, b) {
  const x = Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
function ints(str) {
  const out = []; let i = 0;
  while (i < str.length) { let r = 0, sh = 0, b; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); out.push(r & 1 ? ~(r >> 1) : r >> 1); }
  return out;
}
export function decodePoly(str) {
  const v = ints(str), out = []; let la = 0, lo = 0;
  for (let i = 0; i < v.length; i += 2) out.push([(la += v[i]) / 1e5, (lo += v[i + 1]) / 1e5]);
  return out;
}
export function decodeRun(str) { let x = 0; return ints(str).map(v => (x += v)); }
// 路線上某個里程的數值（例如海拔），兩點之間取比例
export function along(cum, vals, km) {
  let a = 0, b = cum.length - 1;
  if (km <= cum[0]) return vals[0];
  if (km >= cum[b]) return vals[b];
  while (b - a > 1) { const m = (a + b) >> 1; if (cum[m] <= km) a = m; else b = m; }
  return vals[a] + (vals[b] - vals[a]) * (cum[b] > cum[a] ? (km - cum[a]) / (cum[b] - cum[a]) : 0);
}
// 位置投影到路線：回傳 {km: 已走里程, off: 離路線幾公里}
// 去回走同一條路時會有兩個答案，取接近 hint（預估里程）的那個
export function onLine(line, cum, p, hint = 0) {
  const k = Math.cos(p[0] * R) * 111.32; let best = { off: Infinity, km: 0, cost: Infinity };
  for (let i = 1; i < line.length; i++) {
    const ax = (line[i - 1][1] - p[1]) * k, ay = (line[i - 1][0] - p[0]) * 110.54, bx = (line[i][1] - p[1]) * k, by = (line[i][0] - p[0]) * 110.54;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    const off = Math.hypot(ax + t * dx, ay + t * dy), km = cum[i - 1] + t * (cum[i] - cum[i - 1]);
    const cost = off + Math.abs(km - hint) * 0.01;
    if (cost < best.cost) best = { off, km, cost };
  }
  return best;
}
export function cumulate(line) { const c = [0]; for (let i = 1; i < line.length; i++) c.push(c[i - 1] + hav(line[i - 1], line[i])); return c; }

// 日出日落（NOAA 公式，誤差約 1–2 分鐘），回傳毫秒
export function sun(date, lat, lon) {
  const jd = Date.parse(date + 'T12:00:00Z') / 864e5 + 2440587.5 - lon / 360, n = Math.round(jd - 2451545.0008);
  const Js = n + 0.0008 - lon / 360, M = (357.5291 + 0.98560028 * Js) % 360;
  const C = 1.9148 * Math.sin(M * R) + 0.02 * Math.sin(2 * M * R) + 0.0003 * Math.sin(3 * M * R), L = (M + C + 282.9372) % 360;
  const Jt = 2451545 + Js + 0.0053 * Math.sin(M * R) - 0.0069 * Math.sin(2 * L * R), dec = Math.asin(Math.sin(L * R) * Math.sin(23.4397 * R));
  const w = Math.acos((Math.sin(-0.833 * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec))) / R / 360;
  const ms = j => (j - 2440587.5) * 864e5;
  return { rise: ms(Jt - w), set: ms(Jt + w) };
}

// ---- 本機儲存（無痕模式也不會壞）----
const mem = {};
export const store = {
  get(k, d) { try { const v = localStorage.getItem('rb.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('rb.' + k, JSON.stringify(v)); } catch { /* 容量滿或無痕模式 */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem('rb.' + k); } catch { /* 同上 */ } },
};

let tt;
export function toast(msg, action) {
  const t = document.getElementById('toast');
  t.replaceChildren(msg, action ? h('button', { type: 'button', onclick: () => { t.classList.remove('on'); action.fn(); } }, action.label) : '');
  t.classList.add('on'); clearTimeout(tt);
  if (!action || action.ms) tt = setTimeout(() => t.classList.remove('on'), action?.ms || 3200);
}
