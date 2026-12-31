// 路況提醒：太陽正前方、側風、天黑、彎道。照行程時間、路線方向和預報算，不用連網
import { along, hm, sun, dateIn, h } from '../util.js';
import * as A from '../art.js';
import { sunAt, clockOf } from '../3d/sky.js';

const { abs, atan2, cos, sin, min, max, round, floor, PI } = Math, rad = PI / 180, turn = a => ((a + 180) % 360 + 360) % 360 - 180;
const bear = (a, b) => (atan2((b[1] - a[1]) * cos(a[0] * rad), b[0] - a[0]) / rad + 360) % 360, short = n => n.replace('7-ELEVEN ', '7-11 ').replace(/[（(].*?[）)]/g, '');
// lag：晚幾分鐘；wx：當天天氣。回傳 [{ k, pic, a, b, t0, t1, head, text, say }]，a、b 是第幾公里
export function ahead(d, { lag = 0, wx = null, tz, gale }) {
  const clock = clockOf(d.stops); if (clock(0) == null) return [];
  const la = d.path.map(p => p[0]), lo = d.path.map(p => p[1]), at = k => [along(d.cum, la, k), along(d.cum, lo, k)], n = floor(d.km), rows = [], hrs = d.stops.filter(p => p.lat && !p.offroute && p.km != null && wx?.hr?.[p.id]), out = [], sets = new Map();
  const suns = (ms, p) => { const k = dateIn(tz, ms); if (!sets.has(k)) sets.set(k, sun(k, p[0], p[1])); return sets.get(k); };
  for (let k = 0; k <= n; k++) {
    const p = at(k), dir = bear(at(max(k - .4, 0)), at(min(k + 1.4, d.km))), ms = clock(k) + lag * 6e4, s = sunAt(ms, ...p), day = suns(ms, p), q = hrs.length ? hrs.reduce((a, b) => (abs(b.km - k) < abs(a.km - k) ? b : a)) : null, H = q && wx.hr[q.id], i = +hm(tz, ms).slice(0, 2);
    const w = H?.w?.[i], g = H?.g?.[i], wd = H?.d?.[i], side = wd == null ? 0 : turn(wd - dir);
    rows.push({ k, ms, glare: s.alt > .5 && s.alt < 17 && abs(turn(s.az - dir)) < 24 && (w == null || w < 3), dark: ms > day.set + 9e5 || ms < day.rise - 9e5, late: ms > day.set, wind: g >= 39 && abs(sin(side * rad)) * g >= 34 ? g : 0, side, bend: 0 });
  }
  for (let i = 1; i < d.path.length - 1; i++) { const r = rows[min(n, floor(d.cum[i]))]; r.bend += min(abs(turn(bear(d.path[i], d.path[i + 1]) - bear(d.path[i - 1], d.path[i]))), 100); }
  const runs = (ok, gap, least) => { const o = []; let a = null, z = null; const end = () => { if (a && z.k - a.k >= least) o.push([a, z]); }; for (const r of rows) if (ok(r)) { if (a && r.k - z.k <= gap) z = r; else { end(); a = z = r; } } end(); return o; };
  const goals = d.stops.filter(p => p.goal && !p.offroute && p.km != null), to = k => { const p = goals.find(p => p.km > k + 1) || goals.at(-1); return `往 ${short(p.n)}`; }, when = (a, b) => `${hm(tz, a.ms)}–${hm(tz, b.ms)}`, add = (k, pic, a, b, head, more, say) => out.push({ k, pic, a: a.k, b: b.k, t0: a.ms, t1: b.ms, head, text: `${when(a, b)} ${to(a.k)}，${b.k - a.k} 公里${more || ''}`, say });
  for (const [a, b] of runs(r => r.glare, 2, 4).sort((x, y) => (y[1].k - y[0].k) - (x[1].k - x[0].k)).slice(0, 3)) add('glare', 'eye', a, b, '太陽在正前方', '，戴墨鏡、鏡片擦乾淨', '前面這段太陽在正前方，放慢一點');
  for (const [a, b] of runs(r => r.wind, 3, 4).sort((x, y) => (y[1].k - y[0].k) - (x[1].k - x[0].k)).slice(0, 3)) { const seg = rows.slice(a.k, b.k + 1).filter(r => r.wind), g = max(...seg.map(r => r.wind)), left = seg.filter(r => r.side < 0).length * 2 > seg.length; add('wind', 'gust', a, b, `${left ? '左' : '右'}邊來的側風 ${gale(g)} 級`, '，過橋、超大車時握穩', `前面這段${left ? '左' : '右'}邊有側風，握穩把手`); }
  const night = rows.filter(r => r.dark); if (night.length >= n * .95) add('dark', 'eye', rows[0], rows[n], '整段都是夜騎', '，穿亮一點、開大燈'); else {
    const eve = rows.find(r => r.late && r.k), dawn = rows[0].dark && !rows[0].late ? rows.filter(r => r.dark && !r.late).at(-1) : null; if (dawn?.k >= 4) add('dark', 'eye', rows[0], dawn, '出發時天還沒亮', '，開大燈'); if (eve && n - eve.k >= 4) add('dark', 'eye', eve, rows[n], '天黑後還要騎', '，留點體力', '太陽下山了，開大燈，慢慢騎'); }
  const bendy = runs(r => rows.slice(max(r.k - 1, 0), r.k + 2).reduce((a, x) => a + x.bend, 0) / 3 > 260, 3, 6).sort((x, y) => (y[1].k - y[0].k) - (x[1].k - x[0].k)).slice(0, 2); for (const [a, b] of bendy) add('bend', 'bend', a, b, '彎道最多的一段', '，入彎前先減速', '前面開始彎道很多，入彎前先減速');
  return out.sort((x, y) => x.a - y.a);
}
export const box = list => (list.length ? h('section.box', null, h('h3', null, '路上要注意'), h('ul.ahead', null, list.map(x => h('li', null, x.k === 'dark' ? A.weather(0, true, 32) : A.pic(x.pic, 32), h('div', null, h('b', null, x.head), h('span', null, x.text)))))) : null);
