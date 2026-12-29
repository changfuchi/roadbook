// 行程檔：下載、解密、整理成畫面要用的資料
import { store, epochOf, decodePoly, decodeRun, cumulate, onLine, sun } from './util.js';

const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));

// 分享連結的 # 後面是「代號.代碼」，可再加 /0227 指定日期
export function parseLink(text) {
  const m = /([0-9a-f]{8})\.([A-Za-z0-9]{8})(?:\/(\d{4}))?\s*$/.exec(text || '');
  return m ? { id: m[1], code: m[2].toUpperCase(), day: m[3] } : null;
}
export const saved = () => store.get('trips', {});
export function forget(id) {
  const t = saved(); delete t[id]; store.set('trips', t); store.del('k.' + id);
  if (window.caches) caches.open('trips').then(c => c.delete(`t/${id}.json`)).catch(() => {});
}
export function markGone(id) { const t = saved(); if (t[id]) { t[id].gone = true; store.set('trips', t); } }
// 首頁順便問一下哪幾趟被主揪刪掉了。沒網路、網站出錯都不算，下次再看
export async function sweep(ids) {
  const gone = await Promise.all(ids.map(id => fetch(`t/${id}.json`, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).then(b => !!b.gone, () => false)));
  ids.forEach((id, i) => gone[i] && markGone(id));
  return gone.includes(true);
}

async function keyFor(id, code, box) {
  const c = store.get('k.' + id);
  let raw = c && c.code === code && c.salt === box.salt ? bytes(c.raw) : null;
  if (!raw) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    raw = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(box.salt), iterations: box.iter }, base, 256));
  }
  return { raw, key: await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']) };
}

export async function open(id, code) {
  let res;
  try { res = await fetch(`t/${id}.json`, { cache: 'no-cache' }); } catch { throw new Error('offline'); }
  if (!res.ok) throw new Error(res.status === 404 ? 'missing' : 'offline');
  if (window.caches) caches.open('trips').then(c => c.put(`t/${id}.json`, res)).catch(() => {});   // 第一次打開就存起來，之後沒訊號也能看
  const box = await res.clone().json();
  if (box.gone) throw new Error('missing');   // 刪掉的行程，網站上只留一個記號
  const { raw, key } = await keyFor(id, code, box);
  let plain;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(box.iv) }, key, bytes(box.ct)); } catch { throw new Error('code'); }
  const trip = prepare(JSON.parse(new TextDecoder().decode(plain)));
  store.set('k.' + id, { code, salt: box.salt, raw: b64(raw) });
  const all = saved();
  all[id] = { code, title: trip.title, subtitle: trip.subtitle, start: trip.days[0].date, end: trip.days.at(-1).date, tz: trip.tz, km: trip.days.reduce((a, d) => a + d.km, 0), seen: Date.now() };
  store.set('trips', all);
  trip.code = code;
  return trip;
}

function prepare(trip) {
  trip.days.forEach((d, i) => {
    d.i = i;
    d.path = decodePoly(d.line);
    const c = cumulate(d.path), f = d.km / c.at(-1);
    d.cum = c.map(x => x * f);
    d.ele = d.el ? decodeRun(d.el) : null;   // 路線上每一點的海拔
    d.stops = [];
    for (const g of d.segs) for (const p of g.stops) {
      p.c = g.c; p.i = d.stops.length; p.day = d;
      p.ts = epochOf(d.date, p.t, trip.tz);
      p.te = p.e ? epochOf(d.date, p.e, trip.tz) : p.ts;
      p.goal = !!p.lat && !['opt', 'pass'].includes(p.k) && !p.noroute;   // 真的會停的點
      d.stops.push(p);
    }
    const on = d.stops.filter(p => p.lat && !p.offroute);
    for (const p of on) for (const v of p.via || []) {
      const a = on.filter(x => x.i < p.i).at(-1);
      v.km = onLine(d.path, d.cum, [v[1], v[2]], ((a ? a.km : 0) + p.km) / 2).km;
    }
    // 日出日落：用當時所在地的位置算，插進時間軸
    d.sun = [];
    let at = d.stops.find(p => p.lat);
    d.stops.forEach((p, n) => {
      if (p.lat) at = p;
      const x = sun(d.date, at.lat, at.lon), nx = d.stops[n + 1];
      for (const [k, t] of [['rise', x.rise], ['set', x.set]]) if (t >= p.ts && nx && t < nx.ts) d.sun.push({ k, t, after: p.i });
    });
    d.counties = [...new Set(d.stops.map(p => p.county).filter(Boolean))];
  });
  return trip;
}
