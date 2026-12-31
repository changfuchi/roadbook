// 騎過的路：清單、每月里程、徽章，還有每一趟的地圖、圖表、時間軸、照片和筆記。資料都在這支手機
import { h, s, icon, hm, md, weekday, dateIn, now, toast, span, onLine, hav } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import { clean } from '../riders.js';
import { sheet, close } from '../sheet.js';
import { leaflet, fit, TILE } from '../map.js';
import { profile, months } from '../charts.js';
import { clock, kms, draw as repaint } from '../rec.js';
import { full, style, give, save } from './full.js';
import { pinOf } from './live.js';
import * as T from './trail.js';

const { round, max, min, floor, abs } = Math, num = v => round(v).toLocaleString(), kph = v => round(v * 3.6), sum = (l, k) => l.reduce((a, r) => a + (r[k] || 0), 0);
const dateOf = (tz, ms) => { const d = dateIn(tz, ms); return `${d.slice(0, 4)}/${md(d)}（${weekday(d)}）`; }, btn = (cls, kids, onclick) => h('button.btn' + cls, { type: 'button', onclick }, kids);
const hours = ms => (ms < 36e6 ? span(ms) : `${num(ms / 36e5)} 小時`);
const mini = line => { if (!line) return A.pic('trail', 46); const [w, q, d] = line; return s('svg', { viewBox: `${w / 2 - 60} ${q / 2 - 60} 120 120`, class: 'mini', 'aria-hidden': 'true' }, s('path', { d, class: 'mi' }), s('path', { d })); };
const busy = async (b, fn) => { if (b.classList.contains('busy')) return; b.classList.add('busy'); try { return await fn(); } catch (e) { toast(e.message === 'short' ? '這個檔案裡沒有路線' : navigator.onLine === false ? '第一次打開要有網路' : '沒有成功，再試一次'); } finally { b.classList.remove('busy'); } };
// 問一句話：改名字、寫筆記、加夥伴
function ask(title, value, o, ok) {
  const el = h(o.long ? 'textarea.name.long' : 'input.name', { value: value || '', maxLength: o.max || 40, placeholder: o.hint || '', enterKeyHint: 'done', rows: 4 }), done = async () => { const v = el.value.trim(); close(); await ok(v); }; if (!o.long) el.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) done(); };
  sheet(title, [el, btn('.big.solid', '好了', done), o.drop ? btn('.big', [icon('trash', 20), '刪掉'], async () => { close(); await o.drop(); }) : null]); setTimeout(() => el.focus(), 60);
}
const sure = (title, text, yes, fn) => sheet(title, [h('p.about', null, text), btn('.big.sos', yes, async () => { close(); await fn(); }), btn('.big', '不要', close)]);

/* ---------- 徽章 ---------- */
const BADGE = [
  ['trail', '總里程', '公里', [100, 500, 1000, 3000, 6000, 10000, 20000, 40075], l => sum(l, 'km')], ['peak', '最高到過', '公尺', [500, 1000, 1500, 2000, 2500, 3000, 3275], l => max(0, ...l.map(r => r.high || 0))],
  ['flag', '一趟最遠', '公里', [30, 80, 150, 250, 400, 600], l => max(0, ...l.map(r => r.km))], ['cal', '騎車的日子', '天', [1, 5, 10, 30, 50, 100, 200], l => new Set(l.map(r => dateIn(r.tz, r.s))).size],
  ['clock', '騎乘時間', '小時', [3, 10, 30, 60, 120, 250, 500], l => sum(l.filter(r => !r.plain), 'mv') / 36e5], ['climb', '總爬升', '公尺', [508, 1500, 3952, 8849, 20000, 50000, 100000], l => sum(l, 'up')],
  ['cam', '路上的照片', '張', [1, 20, 50, 100, 300, 1000], l => sum(l, 'n')], ['star', '連續幾個月都騎', '個月', [2, 3, 6, 9, 12, 24], l => { const m = [...new Set(l.map(r => { const d = dateIn(r.tz, r.s); return d.slice(0, 4) * 12 + +d.slice(5, 7); }))].sort((a, b) => a - b); let best = 0, n = 0; m.forEach((v, i) => { n = i && v === m[i - 1] + 1 ? n + 1 : 1; best = max(best, n); }); return best; }],
];
const levels = l => BADGE.map(([ic, name, unit, steps, f]) => { const v = f(l), got = steps.filter(x => v >= x).length, next = steps[got], from = got ? steps[got - 1] : 0; return { ic, name, unit, v, got, all: steps.length, next, part: next ? (v - from) / (next - from) : 1 }; });
const badge = b => h('div.medal', { class: b.got ? '' : 'none' }, h('span.mdl', { style: { '--g': String(b.got / b.all) } }, A.pic(b.ic, 34), b.got ? h('b.t', null, b.got) : null), h('div', null, h('b', null, b.name), h('span', null, `${num(floor(b.v))} ${b.unit}`), h('i.mbar', null, h('i', { style: { width: `${round(b.part * 100)}%` } })), h('small', null, b.next ? `到 ${num(b.next)} ${b.unit}` : '全部拿到了')));

/* ---------- 清單 ---------- */
export async function open(trip) {
  await style(); let year = null, more = false; const body = h('div.bkin'), box = full('book', [h('h2.bktop', null, trip ? trip.title : '騎過的路'), body], repaint), pick = h('input', { type: 'file', multiple: true, hidden: true });
  const row = r => { const pic = h('span.rpic', null, mini(r.line)), b = h('button.rrow', { type: 'button', onclick: () => busy(b, () => show(r.id, { changed: draw })) }, pic, h('span.rtxt', null, h('b', null, r.t), h('small', null, `${dateOf(r.tz, r.s)}${r.plain ? '' : ` ${hm(r.tz, r.s)}`}`), h('span', null, [`${kms(r.km)} 公里`, r.plain ? null : span(r.mv || r.ms), r.high > 50 ? `最高 ${num(r.high)} 公尺` : null].filter(Boolean).join('・'))), r.n ? h('span.rn', null, icon('cam', 16), r.n) : null, icon('go', 20)); if (r.cover) T.tiny(r.cover).then(t => { if (t) { pic.style.backgroundImage = `url(${t})`; pic.classList.add('has'); } }, () => {}); return b; };
  const draw = () => {
    const all = T.list(), l = trip ? all.filter(r => r.trip?.id === trip.id) : all; if (!l.length) return trip ? box.end() : body.replaceChildren(h('div.nada', null, R.rider({ size: 150, mood: 'happy' }), h('p', null, '還沒有記錄。打開「路線記錄」騎一段，就會出現在這裡。')), foot(l));
    const ys = [...new Set(l.map(r => +dateIn(r.tz, r.s).slice(0, 4)))].sort(); if (!ys.includes(year)) year = ys.at(-1); const yi = ys.indexOf(year), mine = l.filter(r => +dateIn(r.tz, r.s).slice(0, 4) === year), by = [...Array(12)].map((_, i) => { const m = mine.filter(r => +dateIn(r.tz, r.s).slice(5, 7) === i + 1); return [sum(m, 'km'), m.length]; }), top = max(0, ...l.map(r => r.top || 0)), high = max(0, ...l.map(r => r.high || 0));
    const step = (d, name, ic) => h('button', { type: 'button', 'aria-label': name, disabled: !ys[yi + d], onclick: () => { year = ys[yi + d]; draw(); } }, icon(ic, 22)), shown = more ? l : l.slice(0, 12), at = body.scrollTop;
    body.replaceChildren(...[h('div.tiles', null, tile('總里程', num(sum(l, 'km')), '公里', `${l.length} 趟`), tile('最高到過', high ? num(high) : '–', '公尺', '海平面以上'), tile('最高時速', top || '–', '', `騎了 ${hours(sum(l.filter(r => !r.plain), 'mv'))}`)),
      trip ? (l.length > 1 ? btn('.film3', [A.pic('film', 38), h('span', null, `${l.length} 趟接成一部 3D 影片`)], e => busy(e.currentTarget, () => movie(l.map(r => r.id).reverse()))) : null) : h('section.box', null, h('div.yr', null, step(-1, '前一年', 'back'), h('h3', null, `${year} 年`), step(1, '後一年', 'go'), h('span', null, `${num(sum(mine, 'km'))} 公里・${mine.length} 趟`)), months(by, `${year} 年`)),
      trip ? null : h('section.box', null, h('h3', null, '徽章'), h('div.medals', null, levels(l).map(badge))), h('section.rlist', null, trip ? null : h('h3', null, '每一趟'), shown.map(row), l.length > shown.length ? btn('.big', `看全部 ${l.length} 趟`, () => { more = true; draw(); }) : null), trip ? null : foot(l)].filter(Boolean)); body.scrollTop = at;
  };
  const foot = l => { const size = h('p.note'); navigator.storage?.estimate?.().then(e => { if (e.usage > 5e6 && l.length) size.textContent = `記錄和照片都在這支手機，大約用了 ${num(e.usage / 1048576)} MB。清除瀏覽器資料會一起不見，重要的先備份。`; }, () => {}); return h('section.box', null, h('h3', null, '備份和搬家'), h('div.btns', null, l.length ? btn('', [icon('down', 20), '備份全部'], e => busy(e.currentTarget, () => backup(l))) : null, btn('', [icon('file', 20), '放進 GPX 或備份檔'], () => pick.click())), size, pick); };
  const backup = async l => { toast('打包中…'); const b = await T.pack(l.map(r => r.id)); save(new File([b], `3275-騎過的路-${dateIn(l[0].tz, now())}.3275`, { type: b.type })); toast('備份檔存到下載資料夾了，換手機時放進新手機就好'); };
  pick.onchange = async () => { const f = [...pick.files]; pick.value = ''; let n = 0, bad = 0; if (f.length) toast('讀檔案中…'); for (const x of f) try { const ids = await T.unpack(x); n += ids ? ids.length : (await gpx(x), 1); } catch { bad++; } if (box.over) return; draw(); if (f.length) toast(n ? `放進 ${n} 趟${bad ? `，${bad} 個檔案讀不到` : ''}` : '這個檔案裡沒有路線'); };
  draw();
}
const tile = (name, v, unit, more) => h('div.tile', null, h('span', null, name), h('b', null, v, unit ? h('i', null, unit) : null), h('small', null, more || '\u00a0')), act = (ic, name, fn) => { const b = h('button', { type: 'button', onclick: () => fn(b) }, A.pic(ic, 34), name); return b; };
async function gpx(file) {   // 別的 APP 或手錶錄的
  const x = new DOMParser().parseFromString(await file.text(), 'text/xml'), pts = []; if (x.querySelector('parsererror')) throw new Error('short'); const get = (p, t) => p.getElementsByTagName(t)[0]?.textContent;
  for (const g of x.querySelectorAll('trkseg, rte')) { let first = true; for (const p of g.querySelectorAll('trkpt, rtept')) { const t = Date.parse(get(p, 'time') || ''), e = parseFloat(get(p, 'ele')); pts.push([Number.isNaN(t) ? null : t, +p.getAttribute('lat'), +p.getAttribute('lon'), Number.isNaN(e) ? null : e, first && pts.length > 0]); first = false; } }
  return T.make(pts, (get(x.querySelector('trk, rte') || x, 'name') || file.name.replace(/\.\w+$/, '')).slice(0, 40));
}

/* ---------- 變成短片和立體地圖看得懂的行程 ---------- */
// hide：頭尾各藏幾公里，不讓人看到住哪裡
export function asTrip(list, { hide = 0, pics = true } = {}) {
  const days = list.map((r, n) => {
    const a = min(hide, r.km * .2), b = r.km - a, p0 = T.placeAt(r, a), p1 = T.placeAt(r, b), I = []; r.cum.forEach((c, i) => { if (c > a && c < b) I.push(i); }); const path = [[p0.lat, p0.lon], ...I.map(i => r.path[i]), [p1.lat, p1.lon]], cum = [0, ...I.map(i => r.cum[i] - a), b - a], ele = r.ele && [p0.alt, ...I.map(i => r.ele[i]), p1.alt], stops = [], near = km => stops.find(p => abs(p.km - km) < .3);
    for (const p of r.spots) { const km = min(max(p.km, a), b) - a; if (!near(km) && !(hide && (p.km < a || p.km > b))) stops.push({ id: `s${n}-${stops.length}`, n: p.n, ic: p.ic, lat: p.lat, lon: p.lon, km, t: hm(r.tz, p.t), alt: p.alt, goal: true }); }
    if (pics) for (const p of r.pics) if (p.use && p.lat != null) { const km = min(max(p.km, a), b) - a, at = T.placeAt(r, km + a); let q = near(km); if (!q) stops.push(q = { id: p.id, n: '', lat: at.lat, lon: at.lon, km, t: hm(r.tz, p.at), alt: p.alt, goal: true }); q.tiny ||= p.tiny; (q.photos ||= []).push(p); }
    stops.sort((x, y) => x.km - y.km); return { date: dateIn(r.tz, r.t0), title: r.title, label: r.title, path, cum, ele, stops, km: b - a, when: km => T.placeAt(r, km + a).t };
  });
  const one = list[0]; return { id: one.id, title: one.trip && list.length > 1 ? one.trip.title : one.title, tz: one.tz, region: 'tw', days, rec: true };
}
export const movie = async ids => { const l = (await Promise.all(ids.map(T.read))).filter(r => r && r.path.length > 2).sort((a, b) => a.t0 - b.t0); return (await import('./card.js')).film(l); };

/* ---------- 一趟 ---------- */
const SPEED = [[30, '#7A3B12'], [50, '#B4571A'], [70, '#E67F22'], [90, '#FFA63D'], [Infinity, '#FFD75E']], BLUE = ['#1E4E79', '#2D77B5', '#3E9BEA', '#86C8F7', '#D6F0FF'];
export async function show(id, { fresh, changed } = {}) {
  await style(); const r = await T.read(id); if (!r) return toast('找不到這筆記錄'); let at = null, map = null, kind = r.plain || r.top.v < 1 ? 'ele' : 'v'; const store_ = () => T.put(r).then(() => changed?.(), () => toast('手機空間滿了，沒有存到'));
  const title = h('h2.bktop'), when = h('p.bkday'), mapEl = h('div.rvmap'), key = h('div.rvkey'), here = h('div.rvhere'), line = h('ol.tl'), mates = h('div.heads.roll'), body = h('div.bkin'), pick = h('input', { type: 'file', accept: 'image/*,video/*', multiple: true, hidden: true }), box = full('book', [title, body], () => { map?.m.remove(); changed?.(); repaint(); });
  const name = () => title.replaceChildren(h('button', { type: 'button', 'aria-label': '改名字', onclick: () => ask('這趟叫什麼？', r.title, { max: 24 }, async v => { if (!v) return; r.title = v; r.named = true; name(); await store_(); }) }, h('span', null, r.title), icon('edit', 20)));
  name(); when.textContent = `${dateOf(r.tz, r.t0)}${r.plain ? '' : ` ${hm(r.tz, r.t0)}–${hm(r.tz, r.end)}`}${r.temp ? `・${r.temp[0] === r.temp[1] ? r.temp[0] : r.temp.join('–')}°` : ''}`;

  // 圖表：點多就先平均成兩百多格
  const cut = (vals, best) => { const n = min(220, r.path.length - 1), out = []; let j = 0; for (let i = 0; i <= n; i++) { const km = i / n * r.km, L = []; while (j < r.cum.length && r.cum[j] <= km + 1e-9) { if (!Number.isNaN(vals[j])) L.push(vals[j]); j++; } out.push([km, L.length ? (best ? L.reduce((a, b) => a + b, 0) / L.length : L.at(-1)) : out.at(-1)?.[1] ?? vals.find(v => !Number.isNaN(v)) ?? 0]); } return out; };
  const both = km => { for (const c of plots) km == null ? c.off() : c.at(km); if (km != null) go(km, true); }, plots = [];
  const eleC = r.ele ? profile({ rows: cut(r.ele), km: r.km, name: '海拔', unit: ' 公尺', steps: [40, 100, 200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 3500], cls: 'high', peak: r.high ? [r.high.km, r.high.alt] : null, pick: both }) : null, spdC = r.plain || r.top.v < 1 ? null : profile({ rows: cut(r.v, true).map(([k, v]) => [k, v * 3.6]), km: r.km, name: '時速', unit: ' 公里', steps: [20, 40, 60, 80, 100, 120, 160, 200, 260], cls: 'fast', peak: r.top.km != null ? [r.top.km, kph(r.top.v)] : null, pick: both }); plots.push(...[eleC, spdC].filter(Boolean));
  function go(km, soft) {   // 選到某個地方：地圖上的點、圖表、下面那排按鈕一起動
    at = { km, ...T.placeAt(r, km) }; map?.dot(at, !soft); if (!soft) for (const c of plots) c.at(km);
    here.replaceChildren(h('span', null, h('b.t', null, `第 ${kms(km)} 公里`), [r.plain ? null : hm(r.tz, at.t), at.alt != null ? `${num(at.alt)} 公尺` : null].filter(Boolean).join('・')), btn('', [icon('edit', 18), '寫筆記'], () => note(null, at)), btn('', [icon('cam', 18), '放照片'], () => { put_ = at; pick.click(); }));
  }
  let put_ = null; here.append(h('span', null, '滑圖表或點地圖選一個地方，可以加筆記和照片'));
  const note = (n, p) => ask(n ? '改筆記' : '寫筆記', n?.text, { long: true, max: 200, hint: '這裡的路況、好吃的、要記得的事', drop: n ? async () => { r.notes = r.notes.filter(x => x !== n); await store_(); draw(); } : null }, async v => { if (!v) return; if (n) n.text = v; else (r.notes ||= []).push({ id: Date.now().toString(36), t: p.t, km: p.km, text: v }); await store_(); draw(); });
  pick.onchange = async () => {
    const f = [...pick.files], p = put_; put_ = null; pick.value = ''; if (!f.length) return; toast(`放進 ${f.length} 張…`); const [ok, bad] = await T.bring(f, r); if (p) for (const [i, x] of ok.entries()) { Object.assign(x, { at: round(p.t) + i, km: p.km, lat: p.lat, lon: p.lon, alt: p.alt, lost: false }); await T.change(x); }
    r.pics.push(...ok); r.pics.sort((a, b) => a.at - b.at); r.shots = r.pics.length; r.cover ||= r.pics[0]?.id; await store_(); draw(); map?.pics(); const lost = ok.filter(x => x.lost).length; toast(bad ? `放進 ${ok.length} 張，${bad} 張打不開` : lost ? `${lost} 張沒有拍攝時間，先放在最後，點照片可以移位置` : `放進 ${ok.length} 張，照拍攝時間排好了`);
  };
  const look = x => viewer(r, r.pics.indexOf(x), () => { draw(); map?.pics(); changed?.(); });

  /* 時間軸：出發、照片、筆記、休息、最高點、最快的地方、結束 */
  function draw() {
    const time = t => (r.plain ? '' : hm(r.tz, t)), l = [{ t: r.t0, km: 0, ic: 'flag', n: '出發' }, ...r.spots.map(p => ({ t: p.t, km: p.km, ic: p.ic, n: p.n, sub: p.e - p.t > 3e5 ? `停了 ${span(p.e - p.t)}` : null })), ...T.rests(r).filter(q => !r.spots.some(p => p.t < q.e && p.e > q.t - 6e4)).map(q => ({ t: q.t, km: q.km, ic: 'rest', n: `休息 ${span(q.e - q.t)}` })), ...(r.notes || []).map(n => ({ t: n.t, km: n.km, ic: 'pen', n: n.text, note: n }))];
    if (r.high?.alt > 100) l.push({ t: r.high.t, km: r.high.km, ic: 'peak', n: `最高點，海平面以上 ${num(r.high.alt)} 公尺` }); if (r.top.km != null && r.top.v > 3 && !r.plain) l.push({ t: r.top.t, km: r.top.km, ic: 'gauge', n: `最快的地方，時速 ${kph(r.top.v)}` });
    for (const x of r.pics) l.push({ t: x.at, km: x.km, pic: x }); l.push({ t: r.end + 1, km: r.km, ic: 'ok', n: '結束' }); l.sort((a, b) => a.t - b.t || a.km - b.km); const out = [];
    for (const m of l) { const last = out.at(-1); if (m.pic && last?.pics && m.t - last.t < 12e5 && m.km - last.km < 2) last.pics.push(m.pic); else out.push(m.pic ? { t: m.t, km: m.km, ic: 'cam', pics: [m.pic] } : m); }
    line.replaceChildren(...out.map(m => h('li', { class: m.pics ? 'has' : null }, h('span.tli', null, A.pic(m.ic, 24)), h('div', null, h('button.tlt', { type: 'button', onclick: () => (m.note ? note(m.note) : (go(m.km), mapEl.scrollIntoView({ block: 'center', behavior: 'smooth' }))) }, h('b.t', null, time(m.t)), h('small', null, `第 ${kms(m.km)} 公里`), m.n ? h('span', { class: m.note ? 'mynote' : null }, m.n, m.sub ? h('small', null, `　${m.sub}`) : null, m.note ? icon('edit', 16) : null) : null),
      m.pics ? h('div.tlp', { class: `n${min(m.pics.length, 3)}` }, m.pics.map(x => h('button', { type: 'button', 'aria-label': x.note || (x.kind === 'clip' ? '看短片' : '看照片'), class: x.kind, onclick: () => look(x) }, h('i', { style: { 'background-image': `url(${x.tiny})` } }), x.note ? h('span', null, x.note) : null))) : null))));
    const who = r.mates || []; mates.replaceChildren(...who.map((m, i) => h('button', { type: 'button', 'aria-label': m.name, onclick: () => sure(`${m.name} 沒有一起騎？`, '從這一趟的名單拿掉。', '拿掉', async () => { r.mates.splice(i, 1); await store_(); draw(); }) }, h('span.head', { style: { '--p': R.PAINTS[m.paint]?.[0] || '#0B7A52', '--s': '50px' } }, R.face(42, 'happy', R.valid(m))), h('b', null, m.name))), h('button.plus', { type: 'button', onclick: () => ask('跟誰一起騎？', '', { max: 10, hint: '名字' }, async v => { if (!(v = clean(v))) return; (r.mates ||= []).push({ name: v }); await store_(); draw(); }) }, h('span.head', { style: { '--p': 'var(--line)', '--s': '50px' } }, icon('add', 26)), h('b', null, '加一個人')));
  }
  draw(); const rest = T.rests(r), bends = T.bends(r), avg = r.move > 6e4 && !r.plain ? r.km / r.move * 36e5 : null, lean = max(...(r.lean || [0]));
  const tiles = [tile('里程', kms(r.km), '公里', r.gap > .3 ? `${kms(r.gap)} 公里是補的` : bends > 3 ? `${bends} 個彎` : ''), r.plain ? null : tile('騎乘時間', clock(r.move || r.ms), '', r.ms - r.move > 6e4 ? `含休息 ${clock(r.ms).replace(/(:\d\d):\d\d$/, '$1')}` : ''), r.plain ? null : tile('最高時速', kph(r.top.v) || '–', '', avg ? `平均 ${round(avg)}` : ''), r.high ? tile('最高海拔', num(r.high.alt), '公尺', `最低 ${num(r.low ?? 0)}`) : null, r.up > 5 ? tile('總爬升', num(r.up), '公尺', r.up > 508 ? `約 ${(r.up / 508).toFixed(1)} 座 101` : `下降 ${num(r.down)}`) : null, lean > 8 ? tile('最大傾角', `${round(lean)}°`, '', `左 ${round(r.lean[0])}° 右 ${round(r.lean[1])}°`) : bends > 3 && r.gap > .3 ? tile('彎道', bends, '個', rest.length ? `休息 ${rest.length} 次` : '') : rest.length ? tile('休息', rest.length, '次', span(rest.reduce((a, q) => a + q.e - q.t, 0))) : null].filter(Boolean);
  const pin = v => { kind = v; map?.paint(v); swap.childNodes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === v))); }, swap = h('div.rvswap', { role: 'group', 'aria-label': '路線顏色' }, [spdC ? ['v', '看時速'] : null, r.ele ? ['ele', '看海拔'] : null].filter(Boolean).map(([k, n]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(k === kind), onclick: () => pin(k) }, n)));
  body.append(when, fresh ? h('div.yay', null, R.rider({ size: 118, mood: 'wave' }), h('div', null, h('b', null, '平安騎完！'), h('span', null, `${kms(r.km)} 公里${r.high?.alt > 300 ? `，最高 ${num(r.high.alt)} 公尺` : ''}`)), h('i.yays', null, [...Array(14)].map((_, i) => h('i', { style: { '--x': `${(i * 37) % 100}%`, '--d': `${(i % 5) * .12}s`, '--c': ['#FFC93C', '#FF6B57', '#7EDCB5', '#3E9BEA', '#FF9FB2'][i % 5] } })))) : '',
    btn('.film3', [A.pic('film', 38), h('span', null, '做 3D 影片', h('small', null, r.pics.length ? `照 GPS 記錄騎一遍，${r.pics.length} 張照片會跳出來` : '照 GPS 記錄在立體地圖上騎一遍'))], e => busy(e.currentTarget, async () => (await import('./card.js')).film([r]))),
    h('div.rvview', null, mapEl, swap.childNodes.length > 1 ? swap : null, key), here,
    h('div.rvacts', null, act('photo', '分享圖', b => busy(b, async () => (await import('./card.js')).open(r))), act('map', '立體騎一遍', b => busy(b, () => replay(r, look)))),
    h('div.tiles', null, tiles), h('section.box.plots', null, eleC ? [h('h3', null, '海拔（公尺）'), eleC] : null, spdC ? [h('h3', null, '時速（公里）'), spdC] : null, r.gap > .3 ? h('p.note', null, `有 ${kms(r.gap)} 公里手機沒收到定位，照路線補起來，地圖上是虛線。`) : null),
    h('section.box', null, h('h3', null, '這一趟的經過'), line, btn('.big', [icon('cam', 20), '從相簿加照片和影片'], () => { put_ = null; pick.click(); }), pick), h('section.box', null, h('h3', null, '一起騎的人'), mates),
    h('section.box', null, h('h3', null, '存檔'), h('div.btns', null, btn('', [icon('file', 20), 'GPX 檔'], () => save(new File([gpxOf(r)], `${r.title}.gpx`, { type: 'application/gpx+xml' }))), r.pics.length ? btn('', [icon('down', 20), `${r.pics.length} 張照片`], e => busy(e.currentTarget, () => give_(r))) : null, btn('.danger', [icon('trash', 20), '刪除這一趟'], () => sure('刪除這一趟？', `「${r.title}」的路線${r.pics.length ? `和 ${r.pics.length} 張照片` : ''}會從這支手機刪掉，沒辦法復原。`, '刪掉', async () => { await T.drop(r.id); box.end(); toast('刪掉了'); })))));
  if (fresh) setTimeout(() => body.querySelector('.yay')?.classList.add('on'), 60);
  try { map = await chart(mapEl, key, r, { look, go }); if (box.over) return map?.m.remove(); map?.paint(kind); } catch { mapEl.append(h('p.nomap', null, mini(r.line), '地圖要有網路才看得到')); }
}
async function give_(r) { const files = []; for (const [i, x] of r.pics.entries()) { const b = await T.file(x.id); if (b) files.push(new File([b], `3275-${dateIn(r.tz, x.at)}-${String(i + 1).padStart(2, '0')}.${x.kind === 'clip' ? (/mp4/.test(b.type) ? 'mp4' : 'webm') : 'jpg'}`, { type: b.type })); } await give(files.length > 10 ? files.slice(0, 10) : files); if (files.length > 10) files.slice(10).forEach((f, i) => setTimeout(save, i * 400, f)); }
const xml = t => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
export function gpxOf(r) {
  let seg = ''; const segs = []; r.path.forEach((p, i) => { if (r.f[i] === 3 && seg) { segs.push(seg); seg = ''; } seg += `<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}">${r.ele ? `<ele>${r.ele[i].toFixed(1)}</ele>` : ''}${r.plain ? '' : `<time>${new Date(r.t[i]).toISOString()}</time>`}</trkpt>`; }); segs.push(seg);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="3275" xmlns="http://www.topografix.com/GPX/1/1">${(r.notes || []).map(n => { const p = T.placeAt(r, n.km); return `<wpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><name>${xml(n.text)}</name></wpt>`; }).join('')}<trk><name>${xml(r.title)}</name>${segs.map(x => `<trkseg>${x}</trkseg>`).join('')}</trk></gpx>`;
}

/* ---------- 地圖 ---------- */
async function chart(el, key, r, { look, go }) {
  const L = await leaflet(); if (!el.isConnected) return null; const p0 = r.path[0], m = fit(L.map(el, { zoomControl: false, zoomSnap: .5, preferCanvas: true, scrollWheelZoom: false })), tw = p0[0] > 21 && p0[0] < 26.6 && p0[1] > 117.9 && p0[1] < 122.6, t = TILE[tw ? 'tw' : 'other']; m.attributionControl.setPrefix(false).setPosition('bottomleft'); L.tileLayer(t[0], t[1]).addTo(m);
  const all = L.latLngBounds(r.path), whole = () => m.fitBounds(all, { padding: [34, 40], maxZoom: 16 }); whole(); const ink = L.layerGroup().addTo(m), tint = L.layerGroup().addTo(m), pins = L.layerGroup().addTo(m), segs = []; let run = []; r.path.forEach((p, i) => { if (r.f[i] === 3 && run.length) { segs.push(run); run = []; } run.push(p); }); segs.push(run); for (const g of segs) L.polyline(g, { color: '#22303D', weight: 9, interactive: false }).addTo(ink);
  for (const [i, p] of [[0, r.path[0]], [1, r.path.at(-1)]]) L.marker(p, { interactive: false, zIndexOffset: -100, icon: L.divIcon({ className: '', iconSize: [20, 20], html: `<span class="endpin${i ? ' z' : ''}"></span>` }) }).addTo(m);
  let dot = null; m.on('click', e => { const q = onLine(r.path, r.cum, [e.latlng.lat, e.latlng.lng], 0); go(q.km); }); el.append(h('button.lgme', { type: 'button', 'aria-label': '看整條路線', onclick: whole }, icon('map', 24)));
  const api = { m,
    paint(k) {
      tint.clearLayers(); const top = r.high?.alt || 100, step = [20, 50, 100, 200, 300, 500, 700, 800].find(x => x * 5 >= top) || 800, bins = k === 'v' ? SPEED : BLUE.map((c, i) => [i < 4 ? step * (i + 1) : Infinity, c]), val = k === 'v' ? i => { let a = 0, n = 0; for (let j = max(0, i - 2); j <= min(r.v.length - 1, i + 2); j++) { a += r.v[j]; n++; } return a / n * 3.6; } : i => r.ele[i], tone = i => (r.f[i] === 1 || r.f[i] === 2 ? 'gap' : bins.find(b => val(i) < b[0])[1]);
      let g = [r.path[0]], c = null; const put = () => { if (c && g.length > 1) L.polyline(g, c === 'gap' ? { color: '#fff', weight: 4, dashArray: '2 9', interactive: false } : { color: c, weight: 5.500, interactive: false }).addTo(tint); }; for (let i = 1; i < r.path.length; i++) { if (r.f[i] === 3) { put(); g = [r.path[i]]; c = null; continue; } const q = tone(i); if (q !== c) { put(); g = [r.path[i - 1]]; c = q; } g.push(r.path[i]); } put();
      key.replaceChildren(h('b', null, k === 'v' ? '時速' : '海拔'), ...bins.map(([v, c], i) => h('span', null, h('i', { style: { background: c } }), i < bins.length - 1 ? num(v) : '')), h('b', null, k === 'v' ? '公里' : '公尺'));
    },
    dot(p, move) { if (!dot) dot = L.marker([p.lat, p.lon], { interactive: false, zIndexOffset: 1000, icon: L.divIcon({ className: '', iconSize: [40, 38], html: h('span.medot', null, R.face(40)) }) }).addTo(m); dot.setLatLng([p.lat, p.lon]); if (move || !m.getBounds().pad(-.08).contains([p.lat, p.lon])) m.panTo([p.lat, p.lon], { animate: !!move }); },
    pics() { pins.clearLayers(); let last = null; for (const x of r.pics) if (x.lat != null) { if (last && hav([last.lat, last.lon], [x.lat, x.lon]) < .05) continue; last = x; L.marker([x.lat, x.lon], { title: x.note || '照片', alt: '照片', riseOnHover: true, icon: L.divIcon({ className: '', iconSize: [42, 42], iconAnchor: [21, 50], html: pinOf(x) }) }).on('click', () => look(x)).addTo(pins); } },
  }; api.pics(); return api;
}

/* ---------- 立體騎一遍 ---------- */
async function replay(r, look) {
  const t = asTrip([r]), host = h('div.mapin'), wait = h('p.r3wait', { role: 'status' }, R.rider({ size: 120 }), '畫地形中…'), box = full('land3', [host, wait], () => land?.destroy()); let land = null; const { mount } = await import('../3d/land.js');
  try { land = await mount(host, t, t.days[0], { onPick: p => { if (p.photos) look(p.photos[0]); }, onLocate() {}, onTurn: () => box.end(), sticker: () => h('i') }); } catch (e) { box.end(); return toast(e.message === 'none' ? '這個地區還沒有立體地形' : '這支手機開不了立體地圖'); }
  if (box.over) return land?.destroy(); wait.remove(); setTimeout(() => { if (!box.over) land.start(); }, 1500);
}

/* ---------- 看照片 ---------- */
function viewer(r, i, changed) {
  const pics = r.pics, stage = h('div.pvpic'), cap = h('button.pvcap', { type: 'button' }), bar = h('div.pvbar'), box = full('pv', [stage, cap, bar], () => { if (u) URL.revokeObjectURL(u); }); let u = null, n = 0, x0 = null;
  const save_ = async x => { await T.change(x); changed(); }, tool = (ic, name, fn, on) => h('button', { type: 'button', 'aria-pressed': on == null ? null : String(on), onclick: fn }, icon(ic, 24), name);
  async function go(k) {
    if (!pics.length) return box.end(); i = (k + pics.length) % pics.length; const x = pics[i], my = ++n, f = await T.file(x.id).catch(() => null); if (box.over || my !== n) return; if (u) URL.revokeObjectURL(u); u = f ? URL.createObjectURL(f) : null;
    stage.replaceChildren(x.kind === 'clip' ? h('video', { src: u, controls: true, playsInline: true, loop: true, autoplay: true, muted: true }) : h('img', { src: u || x.tiny, alt: x.note || '照片', draggable: 'false' }), ...(pics.length > 1 ? [h('button.pvgo', { type: 'button', 'aria-label': '上一張', onclick: () => go(i - 1) }, icon('back', 26)), h('button.pvgo.r', { type: 'button', 'aria-label': '下一張', onclick: () => go(i + 1) }, icon('go', 26)), h('span.pvn', null, `${i + 1}／${pics.length}`)] : [])); word(x);
    bar.replaceChildren(tool('edit', '寫說明', () => ask('這張照片的說明', x.note, { max: 40, hint: '會出現在 3D 影片裡' }, async v => { x.note = v; word(x); await save_(x); })), tool('pin', '移位置', () => move(x)), x.kind === 'clip' ? tool('play', '從這裡放', async () => { const v = stage.querySelector('video'), at = min(v?.currentTime || 0, max(0, (x.dur || 3) - 1.5)); x.from = at < .4 ? 0 : round(at * 10) / 10; await save_(x); toast(x.from ? `3D 影片會從第 ${x.from} 秒開始放這一段` : '3D 影片會從頭放這一段'); }, x.from > 0) : tool('star', '當封面', async () => { r.cover = x.id; await T.put(r); changed(); go(i); }, r.cover === x.id), tool('film', '放影片', async () => { x.use = !x.use; await save_(x); go(i); }, x.use),
      tool('share', '分享', async () => { if (f) await give(new File([f], `3275-${dateIn(r.tz, x.at)}.${x.kind === 'clip' ? (/mp4/.test(f.type) ? 'mp4' : 'webm') : 'jpg'}`, { type: f.type })); }), tool('trash', '刪除', () => sure(x.kind === 'clip' ? '刪除這段短片？' : '刪除這張照片？', '會從這支手機的記錄裡刪掉，沒辦法復原。', '刪掉', async () => { await T.lose(x.id); pics.splice(pics.indexOf(x), 1); r.shots = pics.length; if (r.cover === x.id) r.cover = pics[0]?.id || null; await T.put(r); changed(); go(i); })));
  }
  const word = x => { cap.replaceChildren(x.note ? h('b', null, x.note) : '', h('span', null, [r.plain ? null : hm(r.tz, x.at), `第 ${kms(x.km)} 公里`, x.alt != null ? `海平面以上 ${num(x.alt)} 公尺` : null, x.temp != null ? `${x.temp}°` : null].filter(Boolean).join('・'))); };
  function move(x) {   // 拉到對的地方：小地圖上的點跟著走
    const map = mini(r.line), dot = s('circle', { r: 7, class: 'md' }), road = map.lastChild, say = h('p.about'), bar = h('input.slide', { type: 'range', min: 0, max: r.km, step: max(.01, r.km / 2000), value: x.km, 'aria-label': '第幾公里' }), draw = () => { const p = T.placeAt(r, +bar.value), q = road.getPointAtLength?.(road.getTotalLength() * bar.value / (r.km || 1)); if (q) { dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); } say.textContent = [`第 ${kms(+bar.value)} 公里`, r.plain ? null : hm(r.tz, p.t), p.alt != null ? `${num(p.alt)} 公尺` : null].filter(Boolean).join('・'); return p; };
    if (r.line) map.append(dot); bar.oninput = draw; sheet('在哪裡拍的？', [h('div.mvmap', null, map), say, bar, btn('.big.solid', '放在這裡', async () => { const p = draw(); close(); Object.assign(x, { at: round(p.t), km: +bar.value, lat: p.lat, lon: p.lon, alt: p.alt, lost: false }); pics.sort((a, b) => a.at - b.at); i = pics.indexOf(x); await save_(x); go(i); })]); draw();
  }
  stage.onpointerdown = e => { x0 = e.target.closest('button, video') ? null : e.clientX; }; stage.onpointerup = e => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; if (abs(d) > 46 && pics.length > 1) go(i + (d < 0 ? 1 : -1)); }; box.el.addEventListener('keydown', e => { if (e.target.closest('input, textarea')) return; if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === 'ArrowRight') go(i + 1); });
  cap.onclick = () => bar.firstChild?.click(); go(i);
}
