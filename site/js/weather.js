// 天氣與示警：開頁面時在手機上直接抓
import { store, dateIn, dayDiff, partsIn } from './util.js';

const API = 'https://api.open-meteo.com/v1/forecast';
const CUR = 'temperature_2m,apparent_temperature,weather_code,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m';
const HR = 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_gusts_10m,wind_direction_10m';
const ALERTS = 'https://raw.githubusercontent.com/changfuchi/roadbook/data/alerts.json';
const FRESH = 10 * 6e4;

const limit = ms => (AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
// 天氣網站偶爾會卡住：等太久就重問，最多三次
async function ask(url, opt = {}) {
  for (const ms of [5000, 8000, 15000]) {
    try {
      const r = await fetch(url, { ...opt, signal: limit(ms) });
      if (r.ok) return r.json();
      if (r.status === 400 || r.status === 404) throw Object.assign(new Error('http ' + r.status), { final: true });
    } catch (e) { if (e.final || navigator.onLine === false) throw e; }
  }
  throw new Error('timeout');
}
export const cachedDay = (trip, d) => store.get(`wx.${trip.id}.${d.date}`, null);

export async function loadDay(trip, d, force) {
  const key = `wx.${trip.id}.${d.date}`, old = store.get(key, null);
  if (old && old.built === trip.built && !force && Date.now() - old.at < FRESH) return old;
  const pts = d.stops.filter(p => p.lat), ahead = dayDiff(dateIn(trip.tz, Date.now()), d.date);
  const q = new URLSearchParams({ latitude: pts.map(p => p.lat.toFixed(4)).join(), longitude: pts.map(p => p.lon.toFixed(4)).join(), current: CUR, timezone: trip.tz });
  if (ahead >= 0 && ahead <= 15) { q.set('hourly', HR); q.set('start_date', d.date); q.set('end_date', d.date); }
  let list = await ask(`${API}?${q}`);
  if (!Array.isArray(list)) list = [list];
  const out = { at: Date.now(), built: trip.built, now: {}, hr: null };
  if (list[0].hourly) out.hr = {};
  pts.forEach((p, i) => {
    const c = list[i].current, H = list[i].hourly;
    out.now[p.id] = { t: c.temperature_2m, a: c.apparent_temperature, w: c.weather_code, mm: c.precipitation, s: c.wind_speed_10m, g: c.wind_gusts_10m };
    if (H) out.hr[p.id] = { t: H.temperature_2m, a: H.apparent_temperature, p: H.precipitation_probability, mm: H.precipitation, w: H.weather_code, g: H.wind_gusts_10m, d: H.wind_direction_10m };
  });
  store.set(key, out);
  return out;
}

// 某站在到達時間的天氣：16 天內用預報，再遠用往年同期
export function onArrival(wx, p, ts, tz) {
  const H = wx && wx.hr && wx.hr[p.id];
  if (H) {
    const i = dateIn(tz, ts) > p.day.date ? 23 : +partsIn(tz, ts).hour;
    if (H.t[i] != null) return { kind: 'fc', t: H.t[i], a: H.a[i], p: H.p[i], mm: H.mm[i], w: H.w[i], g: H.g[i], d: H.d?.[i] };
  }
  return p.clim ? { kind: 'clim', t: p.clim.t, lo: p.clim.lo, hi: p.clim.hi, p: p.clim.r, g: p.clim.g } : null;
}

const WMO = { 0: '晴', 1: '晴時多雲', 2: '多雲', 3: '陰', 45: '有霧', 48: '有霧', 51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 56: '凍雨', 57: '凍雨', 61: '小雨', 63: '下雨', 65: '大雨', 66: '凍雨', 67: '凍雨', 71: '小雪', 73: '下雪', 75: '大雪', 77: '下雪', 80: '陣雨', 81: '陣雨', 82: '強陣雨', 85: '陣雪', 86: '陣雪', 95: '雷雨', 96: '雷雨', 99: '雷雨' };
export const sky = c => WMO[c] || '';
const BF = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
export const gale = kmh => { const i = BF.findIndex(x => kmh < x); return i < 0 ? 12 : i; };   // 時速換算風級

// 對騎車有影響的狀況
export function hazards(x) {
  if (!x) return [];
  const o = [];
  if (x.a != null && x.a <= 5) o.push(['cold', '很冷，手套和保暖層要穿']);
  if (x.t <= 3 && (x.mm > 0 || x.p >= 50)) o.push(['ice', '路面可能結冰']);
  if (x.kind === 'fc' || x.kind === 'now') {
    if (x.g >= 62) o.push(['wind', `陣風 ${gale(x.g)} 級，橋上和隧道口小心`]);
    if (x.mm >= 10) o.push(['rain', '大雨，考慮延後']); else if (x.mm >= 1 || x.p >= 60) o.push(['rain', '先穿雨衣']);
    if (x.w === 45 || x.w === 48) o.push(['fog', '有霧，開霧燈放慢']);
  }
  return o;
}

export async function loadAlerts(force) {
  const old = store.get('alerts', null);
  if (old && !force && Date.now() - old.got < FRESH) return old;
  const out = Object.assign(await ask(ALERTS, { cache: 'no-store' }), { got: Date.now() });
  store.set('alerts', out);
  return out;
}
const norm = t => t.replace(/台/g, '臺');
// 只留跟當天有關的：縣市有經過；道路封閉再看是不是這天的路線
export function alertsFor(all, d) {
  if (!all || !all.items) return [];
  const t = Date.now(), roads = d.roads.map(norm);
  return all.items.filter(a => {
    if (a.exp && Date.parse(a.exp) < t) return false;
    const txt = norm(a.text);
    if (a.kind === '道路封閉') return roads.some(r => new RegExp(r + '(?![0-9甲乙丙丁])').test(txt));
    return d.counties.some(c => txt.includes(norm(c).slice(0, 2)));
  });
}
