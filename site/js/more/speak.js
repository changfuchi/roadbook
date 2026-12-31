// 語音播報和問答：快到站、海拔、天黑、車友快訊。瀏覽器版要開在畫面上才會說，安裝版記路線時切出去也會說
import { now, hm, dateIn, sun, span } from '../util.js';
import * as A from '../art.js';
import { ahead } from './road.js';

const { round, floor, abs, max } = Math; let voice = null, done = new Map(), high = null, crewAt = 0, road = null; export const can = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const find = () => { const v = speechSynthesis.getVoices(); voice = v.find(x => /zh[-_](Hant[-_])?TW/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null; };
export const plain = s => s.replace(/7-ELEVEN\s*|7-11\s*/g, '小七 ').replace(/[（(].*?[）)]/g, '').replace(/[・／]/g, '，').replace(/(\d),(?=\d{3})/g, '$1').replace(/°/g, ' 度');
export function say(text, first) { if (!can()) return; if (!voice) find(); if (first) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(plain(text)); u.lang = 'zh-TW'; if (voice) u.voice = voice; speechSynthesis.speak(u); }
export const hush = () => can() && speechSynthesis.cancel();
const far = km => (km < .95 ? `${max(1, round(km * 10)) * 100} 公尺` : `${km < 9.95 ? +km.toFixed(1) : round(km)} 公里`), tall = v => `${v.toLocaleString()} 公尺`;
const roads = c => { const d = c.S.d, lag = round((c.S.run.lag || 0) / 15) * 15, k = `${d.date}.${lag}.${c.S.wx[d.date]?.at}`; if (road?.k !== k) road = { k, list: ahead(d, { lag, wx: c.S.wx[d.date], tz: c.tz, gale: c.gale }) }; return road.list; };

// 每次定位都會呼叫，這裡決定要不要開口；同一句話一天只說一次
export function tick(c) {
  const d = c.S.d, km = c.S.run.km; if (km == null || !c.live()) return; const st = c.status(d), p = st.next, key = `${c.S.trip.id}.${d.date}`; if (!done.has(key)) { done.set(key, new Set()); high = null; } const past = done.get(key), once = (k, text) => { if (past.has(k)) return false; past.add(k); if (text) say(text); return true; };
  if (st.kind === 'stay' && st.cur?.km > .3 && abs(km - st.cur.km) < .5) { const w = c.wxNow(st.cur); once(`at${st.cur.i}`, `到了，${st.cur.n}。${st.cur.alt != null ? `海拔 ${tall(st.cur.alt)}。` : ''}${w ? `現在 ${round(w.t)} 度。` : ''}`); }
  if (st.kind === 'ride' && p?.km != null) { const left = p.km - km, i = [1, 2, 5, 10].find(x => left <= x); if (i && left > i * .45 && !past.has(`to${p.i}.${i}`)) { for (const x of [1, 2, 5, 10]) if (x >= i) past.add(`to${p.i}.${x}`); say(`再 ${left > i * .85 ? i + ' 公里' : far(left)}，到 ${p.n}${A.kindOf(p) === 'fuel' ? '，記得加油' : ''}`); } }
  const alt = c.S.run.alt; if (alt != null) { const n = floor(alt / 500) * 500; if (high == null) high = n; else if (n > high) { high = n; once(`up${n}`, `海平面以上 ${n} 公尺${n >= 2000 ? '，會變冷喔' : ''}`); } else if (alt < high - 150) high = floor((alt + 150) / 500) * 500; }
  for (const x of roads(c)) if (x.say && km > x.a - 1.2 && km < x.a + 1.5) once(`${x.k}${x.a}`, x.say);
  const g = c.S.gps, s = g && sun(dateIn(c.tz, now()), g.lat, g.lon), left = s ? (s.set - now()) / 6e4 : -1; if (left > 5 && left < 30) once('sunset', `再 ${round(left / 5) * 5} 分鐘太陽下山`);
  for (const w of c.warnsAhead(4)) if (w.name !== '我' && w.left > 0 && w.left < 2) once(`w${w.id}`, `前面 ${far(w.left)}，${w.name}說要小心`);
  crewAt ||= now(); if (now() - crewAt > 9e5) { const m = c.mates().filter(m => m.km != null && !m.old && km - m.km > 4).at(-1); if (m) { crewAt = now(); say(`${m.name}在你後面 ${far(km - m.km)}`); } }
}
export function heard(name, text, rel) { say(`${name}說：${text}。${rel || ''}`, true); }

/* ---------- 問夥伴 ---------- */
export function answer(q, c) {
  const d = c.S.d, st = c.status(d), p = st.next, km = c.S.run.km ?? c.kmNow(d), rest = d.stops.filter(x => x.km != null && !x.offroute && x.km > km + .3), near = (kinds, what) => { const x = rest.find(x => kinds.includes(A.kindOf(x))); return x ? `下一個${what}是 ${x.n}，還有 ${far(x.km - km)}，大概 ${hm(c.tz, c.eta(x))} 到` : `今天後面沒有安排${what}了`; }, wx = x => { const a = c.at(x), n = c.wxNow(x), y = a?.kind === 'fc' ? a : n; return y ? `${x.n} ${round(y.t)} 度，${c.sky(y.w)}${a?.kind === 'fc' && a.p >= 40 ? `，下雨機率 ${a.p}%` : ''}` : '現在抓不到天氣'; };
  if (/車友|大家|隊|誰|後面|前面有/.test(q)) { const all = c.mates(); return all.length ? all.slice(0, 4).map(m => `${m.name}${m.rel ? '，' + m.rel : ''}`).join('。') : '現在看不到其他車友'; }
  if (/廁所|尿|洗手/.test(q)) return near(['store', 'fuel', 'rest', 'food', 'cafe'], '可以上廁所的地方'); if (/加油|油/.test(q)) return near(['fuel'], '加油站'); if (/吃|餓|餐/.test(q)) return near(['food'], '吃飯的地方');
  if (/海拔|多高|高度/.test(q)) { const a = c.alt(); return a != null ? `現在大約海平面以上 ${tall(a)}` : '要先開定位才知道'; } if (/天黑|日落|太陽|下山/.test(q)) { const x = p || st.cur, s = sun(dateIn(c.tz, now()), x.lat, x.lon), m = s.set - now(); return m > 0 ? `${hm(c.tz, s.set)} 日落，還有 ${span(m)}` : `${hm(c.tz, s.set)} 就日落了，開大燈慢慢騎`; }
  if (/天氣|下雨|雨|幾度|溫度|冷|熱|風/.test(q)) return wx(p || st.cur); if (/回家|終點|還要多久到|剩|今天/.test(q)) { const z = d.stops.filter(x => x.goal && x.km != null && !x.offroute).at(-1); return `今天還有 ${far(max(0, d.km - km))}，大概 ${hm(c.tz, c.eta(z))} 到 ${z.n}`; }
  if (/哪|下一站|多遠|多久|幾點|到/.test(q)) return p ? `下一站 ${p.n}，還有 ${far(max(0, p.km - km))}，大概 ${hm(c.tz, c.eta(p))} 到` : '今天的行程騎完了'; if (/謝|讚|棒/.test(q)) return '不客氣，慢慢騎'; return '這題我不會。可以問：下一站、加油、廁所、天氣、海拔、車友';
}
