// 對外連結：Google 地圖導航、行事曆、GPX、分享
import { epochOf, addDays, partsIn } from './util.js';

const e = encodeURIComponent;
export const query = p => p.q || [p.n, p.addr].filter(Boolean).join(' ');
export const placeLink = p => `https://www.google.com/maps/search/?api=1&query=${e(query(p))}`;

// 官方格式：中途點用 | 隔開，avoid 的選項用逗號隔開（用 | 會被忽略，結果走上國道）
function dir({ o, d, w = [], avoid = 'tolls' }) {
  return 'https://www.google.com/maps/dir/?api=1' + (o ? `&origin=${e(o)}` : '') + `&destination=${e(d)}`
    + (w.length ? `&waypoints=${w.map(e).join('%7C')}` : '') + `&travelmode=driving${avoid ? `&avoid=${e(avoid)}` : ''}&dir_action=navigate`;
}
// 到某一站：不帶起點就會從目前位置開始；已經騎過的中途點不放，免得被帶回頭
export function toStop(d, p, km) {
  const w = (p.via || []).filter(v => v.km > km + 1).map(v => v[0].slice(1));
  return dir({ d: query(p), w: w.slice(0, 3), avoid: d.avoid });
}
export const toPoint = (lat, lon, avoid) => dir({ d: `${lat},${lon}`, avoid });   // 到某個車友的位置
// 整天導航：還沒出發給完整路線，路上則從目前位置接續
export function wholeDay(d, km) {
  const via = new Map(d.stops.flatMap(p => (p.via || []).map(v => [v[0], v.km])));
  const pts = d.nav.map(x => x[0] === '@' ? { q: x.slice(1), km: via.get(x) ?? 0 } : (p => ({ q: query(p), km: p.km ?? 0 }))(d.stops.find(p => p.id === x)));
  if (km > 0) {
    const left = pts.slice(1, -1).filter(x => x.km > km + 1);
    return dir({ d: pts.at(-1).q, w: left.map(x => x.q).slice(0, 9), avoid: d.avoid });
  }
  return dir({ o: pts[0].q, d: pts.at(-1).q, w: pts.slice(1, -1).map(x => x.q), avoid: d.avoid });
}

export const shareUrl = trip => `${location.origin}${location.pathname}?openExternalBrowser=1#${trip.id}.${trip.code}`;
export const lineLink = text => `https://line.me/R/share?text=${e(text)}`;

const compact = d => d.replace(/-/g, '');
export function googleCal(trip) {
  const a = trip.days[0].date, b = addDays(trip.days.at(-1).date, 1);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${e(trip.title)}&dates=${compact(a)}/${compact(b)}&details=${e(trip.summary + '\n' + shareUrl(trip))}`;
}
const esc = t => t.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
export function ics(trip) {
  const p = partsIn('UTC', Date.now()), a = trip.days[0].date, b = addDays(trip.days.at(-1).date, 1);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//roadbook//TW', 'BEGIN:VEVENT', `UID:${trip.id}@roadbook`,
    `DTSTAMP:${p.year}${p.month}${p.day}T${p.hour}${p.minute}${p.second}Z`, `DTSTART;VALUE=DATE:${compact(a)}`, `DTEND;VALUE=DATE:${compact(b)}`,
    `SUMMARY:${esc(trip.title)}`, `DESCRIPTION:${esc(trip.summary + '\n' + shareUrl(trip))}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc('明天出發：' + trip.title)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
const xml = t => t.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
export function gpx(trip) {
  const w = [], t = [];
  for (const d of trip.days) {
    for (const p of d.stops) if (p.lat) w.push(`<wpt lat="${p.lat}" lon="${p.lon}">${p.alt == null ? '' : `<ele>${p.alt}</ele>`}<time>${new Date(epochOf(d.date, p.t, trip.tz)).toISOString()}</time><name>${xml(p.t + ' ' + p.n)}</name></wpt>`);
    t.push(`<trk><name>${xml(`${d.date} ${d.title}`)}</name><trkseg>${d.path.map((c, i) => `<trkpt lat="${c[0]}" lon="${c[1]}">${d.ele ? `<ele>${d.ele[i]}</ele>` : ''}</trkpt>`).join('')}</trkseg></trk>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="roadbook" xmlns="http://www.topografix.com/GPX/1/1">${w.join('')}${t.join('')}</gpx>`;
}
export function download(name, text, type) {
  const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 20000);
}
