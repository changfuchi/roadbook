// 3275 主程式：首頁、行程、地圖、天氣、準備
import * as N from './native.js';
import { h, s, icon, put, store, toast, now, setClock, simulated, dateIn, hm, md, weekday, addDays, dayDiff, span, onLine, along, sun, hav, bookKey } from './util.js';
import * as T from './trips.js';
import * as W from './weather.js';
import * as C from './charts.js';
import * as K from './links.js';
import * as A from './art.js';
import * as R from './rider.js';
import * as Scene from './scene.js';
import * as P from './riders.js';
import { tilt, flip } from './tilt.js';
import * as Crew from './crew.js';
import * as Voice from './voice.js';
import * as Rec from './rec.js';
import * as Who from './who.js';
import { close, isOpen } from './sheet.js';
import * as Back from './back.js';

const app = document.getElementById('app');
const S = { trip: null, d: null, tab: 'plan', wx: {}, off: false, alerts: null, gps: null, watch: null, map: null, refs: null, who: null, run: {}, eyes: new Set(), loaded: 0, fetched: 0, chat: 0, tick: 0 };
R.pick({ pet: store.get('pet'), bike: store.get('bike'), paint: store.get('paint'), pipes: store.get('pipes', {}), boxes: store.get('boxes', {}), style: store.get('style') });
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = N.on || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ERR = { missing: '找不到這個行程，可能已經移除，請跟主揪要新的連結。', code: '連結裡的代碼不對，請重新點一次分享連結。', offline: '現在沒有網路，這支手機也還沒存過這個行程。' };
const R0 = Math.round, wxNow = p => S.wx[S.d.date]?.now?.[p.id], tz = () => S.trip.tz;

/* ---------- 時間、位置、延誤 ---------- */
const dates = (a, b, wd) => [...new Set([a, b])].map(x => md(x) + (wd ? `（${weekday(x)}）` : '')).join('–');   // 單日行程只寫一個日期
const onRoute = d => d.stops.filter(p => p.lat && !p.offroute && p.k !== 'opt' && p.km != null);
const manual = d => store.get(`delay.${S.trip.id}.${d.date}`, { m: 0, from: 0 });
function shiftOf(p) {
  if (S.run.lag != null) return (p.km ?? prevKm(p)) > S.run.km ? S.run.lag : 0;
  const x = manual(p.day); return p.i >= x.from ? x.m : 0;
}
const prevKm = p => { for (let i = p.i; i >= 0; i--) if (p.day.stops[i].km != null) return p.day.stops[i].km; return 0; };
const eta = p => p.ts + shiftOf(p) * 6e4, etd = p => p.te + shiftOf(p) * 6e4;

function plannedKm(d) {
  const t = now(), on = onRoute(d);
  if (t <= on[0].ts) return 0;
  for (let i = 1; i < on.length; i++) {
    const a = on[i - 1], b = on[i], A = etd(a), B = eta(b);
    if (t < A) return a.km;
    if (t < B) return a.km + (b.km - a.km) * (t - A) / (B - A);
  }
  return on.at(-1).km;
}
// 用 GPS 算目前里程，再跟表定時間比，得到早或晚幾分鐘
function locate(d) {
  S.run = {};
  const g = S.gps, t = now();
  if (!g || Date.now() - g.at > 18e4 || dateIn(tz(), t) !== d.date) return;
  const r = onLine(d.path, d.cum, [g.lat, g.lon], plannedKm(d));
  if (r.off > 2) return;
  const on = onRoute(d), here = on.find(p => Math.abs(p.km - r.km) < .6);
  let due;
  if (here) due = Math.max(here.ts, Math.min(here.te, t));
  else { const i = on.findIndex(p => p.km > r.km), a = on[Math.max(0, i - 1)], b = on[i] || on.at(-1); due = a.te + (b.ts - a.te) * (b.km > a.km ? (r.km - a.km) / (b.km - a.km) : 1); }
  S.run = { km: r.km, lag: R0((t - due) / 6e4), alt: d.ele && r.off < .5 ? R0(along(d.cum, d.ele, r.km)) : null };
}
const started = d => now() >= d.stops[0].ts;
const kmNow = d => (S.run.km ?? (started(d) ? plannedKm(d) : 0));

function status(d) {
  const t = now(), goals = d.stops.filter(p => p.goal && !p.offroute);
  if (t < goals[0].ts) return { kind: 'before', next: goals[0] };
  const km = S.run.km, i = km != null ? goals.findIndex(p => p.km > km + .4) : goals.findIndex(p => eta(p) > t);
  if (i < 0 || dateIn(tz(), t) > d.date) return { kind: 'done', cur: goals.at(-1) };
  const cur = goals[Math.max(0, i - 1)], stay = t < etd(cur) && (km == null || km < cur.km + .8);
  return { kind: stay ? 'stay' : 'ride', cur, next: goals[i] };
}
const GPS = { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 };
function onFix(p) {
  const c = p.coords; S.gps = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, v: c.speed, dir: Number.isFinite(c.heading) ? c.heading : null, at: Date.now() };
  S.map?.me(S.gps); P.fix(S.gps); for (const f of S.eyes) f(S.gps); talk(); stamp(); if (S.trip && isLive()) Rec.nudge(c.speed, dateIn(tz(), now()));
  if (S.tab !== 'wx' && !document.hidden && Date.now() - S.tick > 3000) { S.tick = Date.now(); update(); }
}
const isLive = () => S.trip.days.some(d => d.date === dateIn(tz(), now()));   // 今天就是行程裡的其中一天
const askGps = () => navigator.geolocation.getCurrentPosition(onFix, () => {}, GPS);
function setGps(on) {
  if (!on) {
    setGpsOff();
    if (P.sharing(S.trip)) { P.share(S.trip, false); toast('定位關了，車友看不到你了'); }
    return update();
  }
  if (S.watch != null) return;
  S.tick = 0;
  if (!navigator.geolocation) return toast('這支手機的瀏覽器不支援定位');
  S.watch = navigator.geolocation.watchPosition(onFix, e => { toast(e.code === 1 ? '沒有定位權限，請到手機設定開啟' : '暫時抓不到位置'); if (e.code === 1) { S.watch = null; if (S.trip) { P.share(S.trip, false); update(); } } }, GPS);
}

/* ---------- 天氣與海拔文字 ---------- */
const meters = v => `${v.toLocaleString()} 公尺`;
const suns = new Map();
function tone(p, ms) {   // 那個時間在當地是白天、晨昏還是晚上
  const day = dateIn(tz(), ms), k = `${p.id}.${day}`, near = 35 * 6e4;
  if (!suns.has(k)) suns.set(k, sun(day, p.lat, p.lon));
  const x = suns.get(k);
  return ms < x.rise - near || ms > x.set + near ? 'night' : ms < x.rise + near || ms > x.set - near ? 'dusk' : 'day';
}
const face = (p, code, ms, size) => A.weather(code, tone(p, ms) === 'night', size);
function wxLine(p, big) {
  if (!p.lat) return [];
  const n = wxNow(p), a = W.onArrival(S.wx[S.d.date], p, eta(p), tz()), o = [];
  if (n) o.push(h('span.now', null, face(p, n.w, Date.now(), big ? 34 : 28), '現在 ', h('b.t', null, `${R0(n.t)}°`), ` ${W.sky(n.w)}`));
  else if (!S.off && !S.wx[S.d.date]) o.push(h('span.now', null, '現在 …'));
  if (a?.kind === 'fc') o.push(h('span', null, face(p, a.w, eta(p), big ? 28 : 24), '到站 ', h('b.t', null, `${R0(a.t)}°`), ` 體感 ${R0(a.a)}°`), h('span', null, icon('rain', 16), `${a.p ?? 0}%`), h('span', null, icon('wind', 16), `${W.gale(a.g)} 級`));
  else {
    if (big && n) o.push(h('span', null, icon('wind', 16), `陣風 ${W.gale(n.g)} 級`));
    if (a) o.push(h('span', null, `往年同期 ${a.lo}–${a.hi}°`));
  }
  if (p.alt != null) o.push(h('span', null, `海拔 ${meters(p.alt)}`));
  return o;
}

/* ---------- 行程頁 ---------- */
const SHIELD = 'M22 1.5c5 2.600 10.500 3.200 17 2.200 2.600 5 3.500 10.500 2.600 16.200C40.300 29 33.500 36.600 22 40.500 10.500 36.600 3.700 29 2.400 19.900 1.500 14.200 2.400 8.700 5 3.700c6.500 1 12 .4 17-2.200z';
const FAST = new Set(['61', '62', '64', '65', '66', '68', '72', '74', '76', '78', '82', '84', '86', '88']);
function shield(r) {
  const n = r.replace(/^\D+/, ''), prov = /^[台臺]/.test(r), fast = prov && FAST.has(n);
  return h('span.shield.t', { role: 'img', 'aria-label': r + '線', title: r + '線' }, s('svg', { viewBox: '0 0 44 42' }, s('path', { d: SHIELD, fill: fast ? '#B5251C' : prov ? '#14539A' : '#fff', stroke: prov ? '#fff' : '#1B2530', 'stroke-width': 1.5 })), h('b', { style: prov ? null : 'color:#1B2530' }, n));
}
const ext = (href, cls, ...k) => h('a', { href, class: cls, target: '_blank', rel: 'noopener' }, ...k);
const tel = p => p.tel && h('a.btn', { href: 'tel:' + p.tel.replace(/[^\d+]/g, '') }, icon('phone', 18), p.tel);

function stopRow(p) {
  const r = { time: h('time.t'), wx: h('div.line'), late: h('div') };
  r.nav = h('a.btn', { target: '_blank', rel: 'noopener' }, icon('nav', 18), '導航');
  r.li = h('li.stop', { class: p.k || '' }, r.time, h('span.node', { onclick: e => flip(e.currentTarget, 'coin') }, A.pic(A.kindOf(p), p.k === 'pass' ? 19 : 25), R.face(34)), h('div.card', null,
    h('h4', null, p.n, p.tag ? h('span.tag', null, p.tag) : null), r.wx, r.late,
    p.d ? h('p', null, p.d) : null, p.addr && p.k !== 'pass' ? h('p.addr', null, p.addr) : null,
    p.lat && p.k !== 'warn' ? h('div.acts', null, r.nav, ext(K.placeLink(p), 'btn', icon('pin', 18), '地圖'), tel(p)) : null));
  S.refs.rows.set(p, r);
  return r.li;
}
function segment(g, d) {
  const kids = [];
  for (const p of g.stops) {
    kids.push(stopRow(p));
    for (const x of d.sun) if (x.after === p.i) kids.push(h('li.sunrow', null, h('span.t', null, hm(tz(), x.t)), h('i', null, A.weather(0, x.k !== 'rise', 28)), h('span', null, x.k === 'rise' ? '日出' : '日落，之後夜騎')));
  }
  return h('section.seg', { style: { '--c': `var(--${g.c})` } }, h('h3', null, g.name), h('p', null, g.route), h('ol.stops', null, kids));
}
const listBox = (title, items) => items?.length ? h('section.box', null, h('h3', null, title), h('ul', null, items.map(([a, b]) => h('li', null, h('b', null, a), b)))) : null;
const discord = () => S.trip.discord ? h('section.box', null, h('h3', null, '車隊語音'), h('p.note', { style: 'margin:0 0 10px' }, S.trip.discordNote), ext(S.trip.discord, 'btn big', icon('talk'), '加入 Discord 語音頻道')) : null;

function plan() {
  const d = S.d, r = S.refs = { sign: h('section.sign', { 'aria-label': '下一站' }), ctl: h('div'), crew: h('div.crew'), alert: h('div'), elev: h('div'), rows: new Map() };
  r.scene = Scene.create(() => { S.chat++; paint(); });
  const el = h('div.wrap', null, h('div.hero', null, r.scene.el, r.sign), r.crew, r.ctl, r.alert, P.over(S.trip) ? null : Rec.row(), Rec.shelf(S.trip), P.over(S.trip) ? null : Voice.row(S.trip, d.date),
    kit(d), h('section.facts', null, h('h2', null, d.title), h('p', null, d.route),
      h('div.shields', null, d.roads.map(shield), h('span.km', null, h('b.t', null, d.km), ' 公里')),
      h('p.cap', null, h('b', null, '沿路海拔'), h('span', null, '按著圖左右滑，看每一點幾公尺')), r.elev),
    d.segs.map(g => segment(g, d)), listBox('判斷點與備案', d.judge), listBox('注意事項', [...d.notes, ...S.trip.rules]), discord());
  paint();
  return el;
}

// 百寶箱：點了才下載，平常不占流量
const lookNow = R.look3;
// 儀表、語音播報要用的資料
const cab = () => ({ S, status, eta, etd, kmNow, wxNow, tone, setGps, tz: tz(), over: P.over(S.trip), locate: () => locate(S.d), live: () => dateIn(tz(), now()) === S.d.date, at: p => W.onArrival(S.wx[S.d.date], p, eta(p), tz()), alt: () => S.run.alt ?? null, sky: W.sky, gale: W.gale, nav: p => K.toStop(S.d, p, kmNow(S.d)), crew: Crew, mates: Crew.ranked, warnsAhead: Crew.warnsAhead, sharing: () => P.sharing(S.trip), look: lookNow(), rec: Rec });
let Talk = null, talked = 0;
async function talk() {   // 語音播報：開了才載入，定位有動才檢查
  if (!store.get('talk', 0) || !S.trip || !S.gps || N.away() || Date.now() - talked < 2000) return; talked = Date.now(); locate(S.d);
  try { Talk ||= await import('./more/speak.js'); if (S.trip) Talk.tick(cab()); } catch { /* 沒網路就先不說 */ }
}
if (store.get('talk', 0) && 'speechSynthesis' in window) addEventListener('click', () => { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }, { once: true, capture: true });   // iPhone 重開 APP 後，要先碰一下畫面才准出聲
function heard(name, text, rel, bad) { import('./more/sound.js').then(m => m.ding(bad ? 4 : 2), () => {}); if (store.get('talk', 0)) import('./more/speak.js').then(m => m.heard(name, text, rel), () => {}); }
// 騎士護照：在站牌 250 公尺內停下來就蓋章。沒有時速的手機，待滿 40 秒才算
let near = null, stamping = false;
const stampsOf = id => store.get(bookKey(), {})[id]?.list || [], stampSum = () => Object.values(store.get(bookKey(), {})).reduce((n, t) => n + t.list.length, 0);
async function stamp() {
  const g = S.gps, d = S.d; if (stamping || !S.trip || !g || g.acc > 150 || document.hidden || dateIn(tz(), now()) !== d.date) return;
  const got = stampsOf(S.trip.id), p = d.stops.find(p => A.canStamp(d, p) && hav([g.lat, g.lon], [p.lat, p.lon]) < .25 && !got.some(x => x[0] === d.date && x[1] === p.n)); if (!p) { near = null; return; }
  if (near?.p !== p) near = { p, at: Date.now() }; if (g.v == null ? Date.now() - near.at < 40000 : g.v > 2.500) return; stamping = true;
  try { await (await import('./more/pass.js')).arrive(S.trip, d, p, wxNow(p)); } catch { /* 沒網路，下次再蓋 */ } finally { stamping = false; }
}
const passport = async t => (await import('./more/pass.js')).open(t);
const dash = async () => { const ok = sensors(), t = S.trip.days.find(x => x.date === dateIn(tz(), now())); if (t && t !== S.d) setDay(t); await (await import('./more/dash.js')).open({ ...cab(), ok }); };
// iPhone 要用動作感應器，得在手指點下去的當下問，晚一點問就不算數
const sensors = () => { const E = window.DeviceOrientationEvent; return typeof E?.requestPermission === 'function' ? E.requestPermission().then(x => x === 'granted', () => false) : Promise.resolve(!!E); };
let opening = false;
const run = (b, fn) => async () => { if (opening) return; opening = true; b?.classList.add('busy'); try { await fn(); } catch { toast(navigator.onLine === false ? '第一次打開要有網路' : '這支手機打不開這個功能'); } finally { opening = false; b?.classList.remove('busy'); } };
function tagline() {   // 合照角落的字：現在在哪、多高
  const d = S.d, t = now(), g = S.gps, near = g && d.stops.filter(p => p.lat).map(p => [hav([g.lat, g.lon], [p.lat, p.lon]), p]).sort((a, b) => a[0] - b[0])[0], p = near && near[0] < 1 ? near[1] : null, alt = p?.alt ?? S.run.alt;
  return [p ? p.n : alt != null ? '在路上' : S.trip.title, [alt != null ? `海平面以上 ${meters(alt)}` : null, `${dateIn(tz(), t).replaceAll('-', '/')} ${hm(tz(), t)}`].filter(Boolean).join('　')];
}
function kit() {
  const tool = (pic, name, fn) => { const b = h('button', { type: 'button' }, h('i', null, A.pic(pic, 34)), name); b.addEventListener('click', run(b, fn)); return b; };
  const out = P.over(S.trip), ride = out ? [] : [tool('gauge', '騎乘儀表', dash), tool('mega', '隊伍快訊', async () => Crew.talk()), tool('cctv', '沿路影像', async () => { if (S.gps) locate(S.d); await (await import('./more/cams.js')).open(cab()); })];
  return h('section.kit', { 'aria-label': '百寶箱', class: out ? 'few' : null }, h('div', null, ride, tool('peak', '看山', async () => { const ok = sensors(); await (await import('./more/peaks.js')).open({ ...cab(), ok }); }),
    can3d && tool('cube', '立體地圖', () => { S.land = true; setTab('map'); }),
    can3d && tool('film', '3D 影片', () => Rec.film(S.trip, async () => (await import('./more/card.js')).film(null, { trip: S.trip, over: P.over(S.trip) }))),
    can3d && tool('cam', '跟車合照', async () => { const ok = sensors(); await (await import('./3d/photo.js')).open({ look: lookNow(), tag: tagline, ok, keep: Rec.on() ? Rec.photo : null }); }),
    tool('passport', '騎士護照', () => passport(S.trip))));
}

// 騎車夥伴說的話：先講跟現在有關的，點一下換下一句
function chat(d, st, x, sky) {
  const t = S.trip, p = st.next, o = [], days = dayDiff(dateIn(tz(), now()), d.date), kind = A.kindOf(st.kind === 'stay' ? st.cur : p || st.cur);
  if (st.kind === 'done') return d.i === t.days.length - 1 ? ['平安到家，太棒了！', '回家記得洗鏈條'] : ['今天辛苦了，早點睡', '手機和對講機記得充電'];
  if (st.kind === 'before') {
    const beds = (t.lodging || []).filter(l => /待/.test(l.status || '')).length, todo = t.check.reduce((a, g) => a + g[1].length, 0) - Object.values(store.get(`check.${t.id}`, {})).filter(Boolean).length;
    if (days > 1) { if (beds) o.push(`還有 ${beds} 晚住宿沒訂喔`); if (todo > 0) o.push(`準備清單還有 ${todo} 項`); return [...o, '車子先保養，出發才安心', '好期待，快點出發！']; }
    if (days === 1) return ['明天出發，油加滿了嗎？', '早點睡，明天才有精神', '雨衣放在好拿的地方'];
    return [`${hm(tz(), p.ts)} ${d.i ? '出發' : '集合'}，別遲到喔`, '看一下胎壓再出發', '耳機麥克風測試了嗎？'];
  }
  if (x && (x.mm >= 1 || ['drizzle', 'rain', 'storm', 'snow'].includes(A.skyKind(x.w)))) o.push('路很滑，放慢一點');
  if (x?.w === 45 || x?.w === 48) o.push('起霧了，放慢看清楚');
  if (x?.g >= 62) o.push('風好大，握緊把手');
  if (x?.a >= 33) o.push('好熱，到站記得喝水');
  if (x?.a <= 12) o.push('好冷，外套拉好');
  if (sky === 'night') o.push('天黑了，開大燈慢慢騎');
  if (st.kind === 'stay') return [...o, { food: '吃飽再上路', fuel: '油加滿了嗎？', rest: '喝口水，動一動' }[kind] || '拍張照再出發', '上過廁所了嗎？'];
  if ((S.run.lag ?? manual(d).m) >= 15) o.push('晚到沒關係，安全第一');
  return [...o, { food: '肚子餓了，快到了', fuel: '下一站，記得加油', bed: '快到旅館了，加油' }[kind] || '保持車距，慢慢騎', '風景好美，停車再拍喔'];
}

function signBody(d, st) {
  const p = st.next, wx = p && wxNow(p), at = p && W.onArrival(S.wx[d.date], p, eta(p), tz());
  if (st.kind === 'done') {
    const nx = S.trip.days[d.i + 1];
    return [h('div.row', null, `${md(d.date)} 行程結束`), h('h2', null, nx ? `到${st.cur.n}了，早點休息` : '平安到家，辛苦了'),
      nx ? h('div.go', { style: 'grid-template-columns:1fr' }, h('a.pri', { href: '#', onclick: e => { e.preventDefault(); setDay(nx); } }, `看 ${md(nx.date)} 行程`)) : null];
  }
  const left = eta(p) - now(), days = dayDiff(dateIn(tz(), now()), d.date), km = kmNow(d), far = p.km - km;
  const head = { before: d.i ? `第 ${d.i + 1} 天出發` : '出發集合', stay: `停留中：${st.cur?.n}`, ride: '下一站' }[st.kind];
  const right = st.kind === 'stay' ? `${hm(tz(), etd(st.cur))} 出發` : st.kind === 'before' && days > 0 ? `還有 ${days} 天` : left < 0 ? '應該到了' : `還有 ${span(left)}`;
  const haz = W.hazards(at?.kind === 'fc' ? at : wx && days < 1 ? { ...wx, kind: 'now' } : null);
  return [
    h('div.row', null, h('span', null, head), h('b', null, right)),
    st.kind === 'stay' ? h('div.row', { style: 'margin-top:6px' }, '下一站') : null,
    h('h2', null, p.n),
    h('div.eta', null, h('b.t', null, hm(tz(), eta(p))), h('span', null, [st.kind === 'before' ? `${md(d.date)}（${weekday(d.date)}）` : far > .5 ? `約 ${R0(far)} 公里` : null, p.tag].filter(Boolean).join('・'))),
    h('div.wx', null, wxLine(p, true)),
    haz.length ? h('div.haz', null, A.pic('warn', 24), haz.map(x => x[1]).join('；')) : null,
    h('div.go', null, ext(K.toStop(d, p, km), 'pri', icon('nav', 22), '導航到這站'), ext(K.wholeDay(d, km), 'sec', km > 0 ? '導航後面全部' : '整天導航')),
  ];
}

function controls(d) {
  const live = dateIn(tz(), now()) === d.date, st = status(d);
  if (!live || (st.kind === 'done' && S.watch == null)) return [];
  const lag = S.run.lag, m = lag ?? manual(d).m;
  const word = m > 0 ? `晚 ${m} 分` : m < 0 ? `早 ${-m} 分` : '照表走';
  const bump = v => { const x = manual(d); store.set(`delay.${S.trip.id}.${d.date}`, { m: Math.max(-60, x.m + v), from: st.next && st.kind !== 'before' ? st.next.i : 0 }); paint(); };
  return [
    h('div.grp', null, lag == null ? h('button', { type: 'button', 'aria-label': '提早 10 分', onclick: () => bump(-10) }, '−10') : null, h('span', null, lag == null ? word : `定位：${word}`), lag == null ? h('button', { type: 'button', 'aria-label': '延後 10 分', onclick: () => bump(10) }, '+10') : null),
    h('button.btn', { type: 'button', class: S.watch != null ? 'on' : '', 'aria-pressed': String(S.watch != null), onclick: () => setGps(S.watch == null) }, icon('me', 18), S.watch == null ? '開定位' : S.gps ? '定位中' : '定位中…'),
    S.run.alt != null ? h('div.grp', null, h('span', null, `目前海拔 ${meters(S.run.alt)}`)) : null,
    st.next ? ext(K.lineLink(`${hm(tz(), now())} 回報：下一站 ${st.next.n}，預計 ${hm(tz(), eta(st.next))} 到（${word}）`), 'btn', icon('share', 18), '回報到 LINE') : null,
  ];
}

const offNote = w => (navigator.onLine === false ? '現在沒有網路，行程照常可看，' : '天氣網站暫時沒回應，會自動重試，') + (w ? `天氣先顯示 ${hm(tz(), w.at)} 的資料。` : '天氣晚點就會出現。');

function paint() {
  const r = S.refs, d = S.d;
  if (!r) return;
  locate(d);
  const st = status(d), t = now(), live = dateIn(tz(), t) >= d.date, km = S.run.km;
  put(r.sign, h('div.sign-in', null, signBody(d, st)));
  const key = `${S.trip.id}.${d.i}.${st.next?.i}`; if (S.board && S.board !== key) flip(r.sign); S.board = key;   // 換站、換天，路牌翻一面
  const p = st.next || st.cur, wx = wxNow(p), at = W.onArrival(S.wx[d.date], p, eta(p), tz()), sky = tone(p, live ? t : eta(p)), goals = d.stops.filter(x => x.goal && !x.offroute && x.km != null);
  const lines = chat(d, st, at?.kind === 'fc' ? at : wx, sky);
  r.scene.set({ tone: sky, code: at?.w ?? wx?.w ?? 1, pct: st.kind === 'done' ? 1 : live ? Math.min(1, kmNow(d) / d.km) : 0, marks: goals.map(x => x.km / d.km), say: lines[S.chat % lines.length],
    pet: { mood: st.kind === 'done' ? 'sleep' : st.kind === 'ride' ? 'open' : 'happy', arm: st.kind === 'before' ? 'wave' : 'hold' } });
  const here = live && started(d) && st.kind !== 'done' ? R0(kmNow(d)) : null;
  if (here !== r.here) { r.here = here; r.elev.replaceChildren(C.elevation(d, d.stops.filter(p => p.goal && !p.offroute), here)); }
  const c = controls(d); r.ctl.className = c.length ? 'ctl' : ''; put(r.ctl, c.filter(Boolean)); put(r.crew, Crew.row());
  const near = dayDiff(dateIn(tz(), t), d.date), al = near <= 1 && near >= 0 ? W.alertsFor(S.alerts, d) : [];
  put(r.alert, [
    al.length ? h('button.warnbar', { type: 'button', onclick: () => setTab('wx') }, icon('warn', 18), `路線上有 ${al.length} 則示警：${[...new Set(al.map(a => a.kind))].join('、')}`) : null,
    S.off ? h('p.note', null, offNote(S.wx[d.date])) : null].filter(Boolean));
  for (const [p, q] of r.rows) {
    const e = eta(p), gone = live && started(d) && (km != null && p.km != null ? p.km < km - .5 : etd(p) < t && p !== st.next);
    q.time.replaceChildren(e !== p.ts ? h('s', null, p.t) : '', hm(tz(), e), p.te > p.ts ? h('small', null, `至 ${hm(tz(), etd(p))}`) : '');
    q.li.classList.toggle('done', gone); q.li.classList.toggle('is-next', p === st.next && st.kind !== 'before');
    const sig = `${e}.${S.wx[d.date]?.at}.${S.off}`;
    if (q.sig !== sig) { q.sig = sig; q.wx.replaceChildren(...wxLine(p)); }
    q.nav.href = K.toStop(d, p, kmNow(d));
    const left = p.last ? (Date.parse(`1970-01-01T${p.last}:00Z`) - Date.parse(`1970-01-01T${hm(tz(), e)}:00Z`)) / 6e4 : null;
    q.late.className = left != null && left < 30 ? 'late' : '';
    q.late.textContent = left == null || left >= 30 ? '' : left <= 0 ? `${p.last} 打烊，趕不上了` : `${p.last} 打烊，到的時候只剩 ${R0(left)} 分鐘`;
  }
}

/* ---------- 天氣頁 ---------- */
const SITES = {
  tw: [['全國示警網站', 'https://alerts.ncdr.nat.gov.tw/'], ['氣象署雷達', 'https://www.cwa.gov.tw/V8/C/W/OBS_Radar.html'], ['公路局即時路況', 'https://168.thb.gov.tw/']],
  jp: [['氣象廳雷達', 'https://www.jma.go.jp/bosai/nowc/'], ['日本道路交通情報', 'https://www.jartic.or.jp/']],
};
function weather() {
  const d = S.d, w = S.wx[d.date], pts = d.stops.filter(p => p.lat && !p.offroute);
  const rows = pts.map(p => {
    const a = W.onArrival(w, p, eta(p), tz()), n = w?.now?.[p.id];
    return { p, at: a, code: a?.w ?? n?.w, n: p.n, ts: eta(p), hm: hm(tz(), eta(p)), now: n?.t, ng: n && W.gale(n.g), nw: n?.w, fc: a?.kind === 'fc', t: a?.t, a: a?.a, r: a?.p ?? 0, g: a ? W.gale(a.g) : 0, clo: p.clim?.lo, chi: p.clim?.hi, ct: p.clim?.t };
  });
  const fc = rows.every(r => r.fc), has = rows.every(r => r.now != null), al = W.alertsFor(S.alerts, d);
  const pick = (k, sign) => rows.reduce((a, b) => (sign * b[k] > sign * a[k] ? b : a));
  const tile = (label, r, v, unit) => h('div.tile', null, h('span', null, label), h('b', null, v, unit ? h('i', null, unit) : null), h('small', null, r.n.replace('7-ELEVEN ', '')));
  const from = addDays(d.date, -15), stamp = w ? hm(tz(), w.at) : null;
  const tiles = fc ? [tile('最低體感', pick('a', -1), `${R0(pick('a', -1).a)}°`), tile('降雨機率最高', pick('r', 1), `${pick('r', 1).r}%`), tile('陣風最強', pick('g', 1), pick('g', 1).g, '級')]
    : has ? [tile('現在最冷', pick('now', -1), `${R0(pick('now', -1).now)}°`), tile('現在最暖', pick('now', 1), `${R0(pick('now', 1).now)}°`), tile('現在陣風最強', pick('ng', 1), pick('ng', 1).ng, '級')] : null;
  const care = new Map();
  if (fc) for (const r of rows) for (const [, msg] of W.hazards(r.at)) care.set(msg, [...(care.get(msg) || []), `${r.hm} ${r.n.replace('7-ELEVEN ', '')}`]);
  return h('div.wrap', null,
    tiles ? h('div.tiles', null, tiles) : null,
    h('p.note', null, S.off ? offNote(w) : w ? `${stamp} 更新。` : '讀取天氣中。', fc ? '數字是照到站時間抓的預報。' : `當天預報 ${md(from)} 起才有，先看即時天氣和往年同期。`),
    roadBox(d, w), fc ? listBox('騎車注意', care.size ? [...care].map(([a, b]) => [a, b.join('、')]) : [['照預報看沒有特別狀況', '出發前再看一次，預報會變。']]) : null,
    has || fc ? h('section.box', null, h('h3', null, '沿路氣溫'),
      h('div.legend', null, h('span', null, h('i'), fc ? '到站氣溫' : '現在氣溫'), h('span', null, h('i.ref'), fc ? '體感' : '往年同期（灰底是常見範圍）')),
      fc ? C.temperature(rows, { key: 't', name: '到站氣溫' }, { key: 'a', name: '體感' }) : C.temperature(rows, { key: 'now', name: '現在氣溫' }, { key: 'ct', lo: 'clo', hi: 'chi', name: '往年同期' }),
      h('p.sub', null, fc ? '到站時的降雨機率' : '往年這幾天、這個時段下過雨的比例'), C.columns(rows, { key: 'r', cls: 'rainc', name: '降雨機率', min: 40, steps: [40, 60, 80, 100], unit: '%', fmt: v => `${v}%` }),
      h('p.sub', null, fc ? '到站時的陣風' : '往年這個時段的平均陣風'), C.columns(rows, { key: 'g', cls: 'gust', name: '陣風', min: 10, steps: [10, 12], unit: '級', fmt: v => `${v} 級`, ref: { v: 8, name: '8 級：強風特報標準' } })) : null,
    h('section.box', null, h('h3', null, '各站天氣'), h('table', null, h('thead', null, h('tr', null, h('th', null, '到站'), h('th.nm', null, '地點・海拔'), h('th', null, '現在'), h('th', null, fc ? '預報' : '往年'), h('th', null, '雨'), h('th', null, '陣風'))),
      h('tbody', null, rows.map(r => h('tr', null, h('td.t', null, r.hm), h('td.nm', null, r.code == null ? null : face(r.p, r.code, fc ? r.ts : Date.now(), 24), h('span', null, r.n.replace('7-ELEVEN ', '7-11 '), ' ', r.p.alt == null ? null : h('em', null, meters(r.p.alt)))), h('td.t', null, r.now == null ? '–' : `${R0(r.now)}°`), h('td.t', null, fc ? `${R0(r.t)}°` : `${r.ct}°`), h('td.t', null, `${r.r}%`), h('td.t', null, r.g))))), h('p.note', null, '陣風單位是風級。')),
    S.trip.region !== 'tw' ? null : h('section.box.alert', null, h('h3', null, '經過縣市的示警'), al.length ? h('ul', null, al.map(a => h('li', null, h('b.k', null, a.kind), a.text, h('p.note', { style: 'margin:2px 0 0' }, `${a.src}・${a.time}`)))) : null, h('p.note', { style: al.length ? null : 'margin:0' }, alertNote(al.length))),
    h('div.grid2', null, (SITES[S.trip.region] || []).map(([name, url]) => ext(url, 'btn', name)), h('button.btn', { type: 'button', onclick: e => { e.currentTarget.disabled = true; refresh(true); } }, icon('refresh', 18), '重新整理')),
    h('p.note', null, '天氣是 Open-Meteo 的模式推估，不是測站實測，山區可能差幾度。' + (S.trip.region === 'tw' ? '示警來自國家災害防救科技中心，約每 30 分鐘更新。' : '')));
}

// 太陽、側風、天黑、彎道：用算的，放在天氣頁
function roadBox(d, w) {
  const slot = h('div'); import('./more/road.js').then(m => put(slot, m.box(m.ahead(d, { lag: S.run.lag ?? manual(d).m, wx: w, tz: tz(), gale: W.gale })) || []), () => {}); return slot;
}
// 示警資料太舊時要講清楚，不能讓人以為沒有示警
function alertNote(n) {
  const a = S.alerts;
  if (!a) return '暫時讀不到示警資料，請看下面的官方網站。';
  if (Date.now() - Date.parse(a.at) > 3 * 36e5) return `示警資料停在 ${a.updated}，之後的變化看不到，請看下面的官方網站。`;
  return n ? `示警資料 ${a.updated} 更新。` : `目前沒有影響這天路線的示警（${a.updated} 更新）。`;
}

/* ---------- 地圖頁 ---------- */
function mapView() {
  const d = S.d, el = h('div.mapbox', { style: { top: document.querySelector('.top').offsetHeight + 'px' } }), sheet = h('div.sheet');
  let pick = null, who = S.who;   // who：正在看哪幾位車友
  S.who = null;
  const mates = (ids, us) => { const ms = Crew.ranked().filter(m => ids.includes(m.id)); who = ids; pick = null; draw(); if (ms.length) S.map?.look(ms, us, sheet.offsetHeight + 50); };
  const draw = () => {
    locate(d);
    const all = Crew.ranked(), ms = who ? all.filter(m => who.includes(m.id)) : [];
    S.map?.crew(all); S.map?.warns(P.warns());
    if (ms.length) return put(sheet, Crew.card(ms, m => mates([m.id]), () => { who = null; draw(); }));
    who = null;
    const p = pick || status(d).next || d.stops.at(-1);
    put(sheet, [h('h3', null, p.n), h('div.line', null, h('span', null, h('b.t', null, hm(tz(), eta(p))), p.tag ? ` ${p.tag}` : ''), wxLine(p)), S.run.alt != null ? h('div.line', null, h('span', null, `你目前在海拔 ${meters(S.run.alt)}`)) : null, h('div.acts', null, ext(K.toStop(d, p, kmNow(d)), 'btn', icon('nav', 18), '導航到這站'), ext(K.wholeDay(d, kmNow(d)), 'btn', kmNow(d) > 0 ? '導航後面全部' : '整天導航'))].filter(Boolean));
  };
  S.refs = { sheet: draw, mates };
  const on = { sheet, onPick: p => { pick = p; who = null; S.map?.focus(p); draw(); }, onLocate: () => { S.gps ? S.map.me(S.gps) : setGps(true); }, sticker: Crew.sticker, onMates: ids => mates(ids), onWarn: Crew.onWarn,
    onCrew: P.over(S.trip) ? null : () => { const all = Crew.ranked(); all.length ? mates(all.map(m => m.id), true) : Crew.open(); } };
  let box = null, busy = false;
  const show = async land => {   // 平面或立體。新的準備好才換掉舊的
    if (busy) return; busy = true;
    const next = h('div.mapin'), turn = el.querySelector('.turnto'); el.prepend(next); if (turn) turn.textContent = '載入中';
    try {
      const m = await (await import(land ? './3d/land.js' : './map.js')).mount(next, S.trip, d, { ...on, onTurn: can3d ? () => show(!land) : null });
      if (!m || S.tab !== 'map' || S.d !== d || !el.isConnected) { m?.destroy(); return next.remove(); }
      S.map?.destroy(); box?.remove(); box = next; S.map = m; S.land = land; el.append(sheet); draw(); if (S.gps) m.me(S.gps); if (who) mates(who); else if (pick) m.focus(pick);
    } catch (e) {
      next.remove(); if (turn) turn.textContent = land ? '立體' : '平面';
      if (!land) return box ? toast('地圖需要網路，連上後再試。') : el.replaceChildren(h('p.boot', null, '地圖需要網路，連上後再打開。'));
      S.land = false; toast(e.message === 'none' ? '這個地區還沒有立體地形' : navigator.onLine ? '立體地圖打不開，先看平面的' : '第一次看立體地圖需要網路'); if (!box) { busy = false; return show(false); }
    } finally { busy = false; }
  };
  setTimeout(() => show(can3d && !!S.land));
  return el;
}

/* ---------- 準備頁 ---------- */
let installer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; document.getElementById('install')?.replaceChildren(installHint()); });
// 放到手機桌面：瀏覽器準備好就給一個按鈕，還沒好或是 iPhone 就寫清楚要點哪裡
const installHint = () => installer ? h('button.btn.big.solid', { type: 'button', style: 'margin-top:10px', onclick: () => installer.prompt() }, '安裝到手機桌面')
  : h('p.note', null, iOS ? '放到桌面：用 Safari 打開，點分享鈕（沒看到就先點「⋯」），往下找「加入主畫面」。' : '放到桌面：點瀏覽器右上角「⋮」，選「安裝並建立捷徑」再點「安裝」。舊版叫「加到主畫面」。');
async function share() {
  const t = S.trip, url = K.shareUrl(t), text = `${t.title}（${dates(t.days[0].date, t.days.at(-1).date)}）`;
  if (navigator.share) { try { await navigator.share({ title: t.title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(url);
}
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('連結已複製，貼到 LINE 就能分享'); } catch { prompt('複製這個連結', text); } }

// 選夥伴、車型、車色：存在這支手機，選了馬上換
let spin = null;   // 試車台的立體版
const turnHint = () => spin && R.picked().style === 'real' && !spin.real ? spin.able ? '訊號不好，先轉卡通版' : '這支手機只能轉卡通版' : '左右滑可以轉';
const can3d = !!window.WebGL2RenderingContext;
let keepT;   // 停在這一組才存，連續試好幾台不會一直下載
const keepArt = (wait = 0) => { clearTimeout(keepT); keepT = setTimeout(() => navigator.serviceWorker?.ready.then(r => r.active?.postMessage({ art: R.files().map(f => new URL(f, document.baseURI).href) })), wait); };
function riderBox() {
  const box = h('section.box');
  const again = () => { draw(); keepArt(2500); }, row = (key, list, art) => { const his = R.theMan()?.free && key !== 'pet' && key !== 'style', on = R.theMan() && !his ? null : R.picked()[key]; return h('div.picks', { class: 'by-' + key + (Object.keys(list).length === 3 ? ' three' : ''), role: 'group' }, Object.entries(list).map(([id, name]) => h('button', { type: 'button', 'aria-pressed': String(id === on), 'aria-label': key === 'paint' ? name[3] : null, onclick: () => { if (his) { const p = Who.wear({ [key]: id }); again(); stand.classList.add('swap'); if (key === 'pipe' && !going) Snd?.taste(R.tuned()); return p.then(ok => ok && again()); } if (R.theMan()) Who.use(false); R.pick({ [key]: id }); if (key === 'pipe') store.set('pipes', R.allPipes()); else if (key === 'box') store.set('boxes', R.allBoxes()); else store.set(key, id); again(); if (key === 'pipe' && !going) Snd?.taste(R.tuned()); } }, art(id, id === on), key === 'paint' ? null : name))); };
  let Snd = null; import('./more/sound.js').then(m => { Snd = m; }, () => {}); const poke = () => R.theMan() ? going || Snd?.taste(R.tuned()) : Snd?.pet(R.picked().pet);   // 先下載好，手指一點就能出聲
  const look = lookNow, chip = h('button.turn', { type: 'button', onclick: async () => {
    if (spin || chip.classList.contains('busy')) return;
    try { spin = await (await import('./3d/garage.js')).open(stand, look(), busy, poke); } catch { toast('這支手機開不了立體版，先看貼紙圖'); chip.remove(); }
    if (spin) chip.replaceChildren(turnHint());
  } }, icon('turn', 20), '轉著看');
  const vroom = h('button.turn.vroom', { type: 'button', 'aria-label': '按住催油門' }, icon('sound', 20), '發動'); let gas = 0, going = null;
  vroom.addEventListener('click', async () => {   // 第一下發動，之後按住催油門
    if (going) return; if (!Snd) return toast('第一次發動要有網路'); going = true;
    let kind = R.tuned(), m = Snd.engine(kind); const wait = m.start() * 1000; vroom.replaceChildren('按住催油門'); vroom.classList.add('hot'); navigator.vibrate?.([...Array(Math.round(wait / 85))].flatMap(() => [60, 25]).concat(120)); await new Promise(ok => setTimeout(ok, wait));
    let last = performance.now(), idle = 0, buzz = 0; going = m;
    const step = t => { const gap = t - last, dt = Math.min(gap, 60); last = t; idle = gas ? 0 : idle + dt; if (!vroom.isConnected || m.off || document.hidden || gap > 1500 || idle > 14000) {   // 縮小時聲音由 sound.js 停，回來在這裡把按鈕變回「發動」
        m.stop(); going = null; vroom.replaceChildren(icon('sound', 20), '發動'); vroom.classList.remove('hot'); stand.style.setProperty('--shake', 0); return; }
      if (R.tuned() !== kind) { m.stop(.1); kind = R.tuned(); m = going = Snd.engine(kind); } m.rev(gas, dt); const k = (m.rpm - m.E.idle) / (m.E.top - m.E.idle); stand.style.setProperty('--shake', (.35 + k * 1.5).toFixed(2)); vroom.style.setProperty('--rpm', k.toFixed(3)); if (gas && t - buzz > 90) { buzz = t; navigator.vibrate?.(20 + k * 45); } requestAnimationFrame(step); };
    stand.classList.add('alive'); requestAnimationFrame(step);
  });
  vroom.addEventListener('pointerdown', () => { gas = 1; }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) vroom.addEventListener(e, () => { gas = 0; }); vroom.addEventListener('contextmenu', e => e.preventDefault());
  const busy = on => { chip.classList.toggle('busy', on); if (on || spin) chip.replaceChildren(on ? '組裝中…' : turnHint()); else chip.replaceChildren(icon('turn', 20), '轉著看'); };
  let stand = null;
  const styles = () => { const r = row('style', R.STYLES, id => R.stylePic(id)), m = Who.mine(); if (m) { r.classList.add('three'); r.append(h('button', { type: 'button', 'aria-pressed': String(m.on), onclick: () => Who.use(true).then(again) }, R.face(52, 'happy', { who: m.head }), '真人')); } return r; };   // 叫出過真人騎士的，多一格可以換回來
  const stage = () => { if (R.theMan()) spin?.end(); else if (spin && stand.classList.contains('on3d')) { spin.set(look()).catch(() => {}); return stand; } spin = null; busy(false); stand = Scene.garage(); const pet = stand.querySelector('.pet'), body = pet.firstChild; pet.onclick = () => { poke(); body.classList.remove('hop'); void body.offsetWidth; body.classList.add('hop'); }; if (can3d && !R.theMan()) stand.append(chip); stand.append(vroom); if (going) stand.classList.add('alive'); return stand; };
  const draw = () => box.replaceChildren(h('h3', null, '選騎車夥伴'), h('p.note', { style: 'margin:0 0 12px' }, '挑一台最像你的車。會出現在行程、地圖和首頁，只影響這支手機。'),
    stage(), styles(), ...(R.theMan() && !R.theMan().free ? [Who.looks(again)] : [R.theMan() ? '' : row('pet', R.PETS, (id, on) => R.face(56, on ? 'happy' : 'open', { pet: id })), row('bike', R.BIKES, id => R.bike(id)), R.boxNames() ? row('box', R.boxNames(), id => R.boxPic(id)) : '', row('pipe', R.PIPES, id => R.pipePic(id)),
    row('paint', R.PAINTS, id => h('i', { style: { '--a': R.PAINTS[id][0], '--b': R.PAINTS[id][1] } }))]));
  draw();
  return box;
}

function prep() {
  const t = S.trip, key = `check.${t.id}`, done = store.get(key, {}), all = t.days.flatMap(d => d.stops), qr = h('div');
  const total = t.check.reduce((a, g) => a + g[1].length, 0), count = h('span.status'), tally = () => { const n = Object.values(store.get(key, {})).filter(Boolean).length; count.textContent = `${n}/${total}`; };
  tally();
  const showQr = () => {
    if (qr.firstChild) return qr.replaceChildren();
    const draw = () => { const q = window.qrcode(0, 'M'); q.addData(K.shareUrl(t)); q.make(); const box = h('div.qr'); box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); qr.replaceChildren(box, h('p.note', null, '車友用手機相機掃描就能打開。')); };
    window.qrcode ? draw() : document.head.append(h('script', { src: 'vendor/qrcode.js', onload: draw, onerror: () => toast('現在沒有網路，QR 碼產生不了') }));
  };
  return h('div.wrap', null,
    h('section.box', null, count, h('h3', null, '出發前確認'), t.check.map(([g, items]) => [h('h4', null, g), h('ul.check', null, items.map(x => h('li', null, h('label', null, h('input', { type: 'checkbox', checked: !!done[x], onchange: e => { const v = store.get(key, {}); v[x] = e.target.checked; store.set(key, v); tally(); } }), h('span', null, x)))))])),
    t.lodging?.length ? h('section.box', null, h('h3', null, '住宿'), h('ul', null, t.lodging.map(l => { const p = all.find(x => x.id === l.stop), d = t.days[l.day]; return h('li', null, l.status ? h('span.status', null, l.status) : null, h('b', null, `${md(d.date)} ${l.n}`), h('div.addr', null, p.addr), l.note, h('div.acts', null, ext(K.placeLink(p), 'btn', icon('pin', 18), '地圖'), tel(p))); }))) : null,
    h('section.box', null, h('h3', null, '分享給車友'), h('p.note', { style: 'margin:0' }, '拿到連結的人都能看這個行程。之後行程有改，同一個連結會自動更新。'),
      h('div.grid2', null, h('button.btn.solid', { type: 'button', onclick: share }, icon('share', 18), '分享連結'), ext(K.lineLink(`${t.title} ${dates(t.days[0].date, t.days.at(-1).date)}\n${K.shareUrl(t)}`), 'btn', '傳到 LINE'), h('button.btn', { type: 'button', onclick: showQr }, icon('qr', 18), 'QR 碼')), qr),
    h('section.box', null, h('h3', null, '存到手機'),
      h('div.grid2', null, ext(K.googleCal(t), 'btn', icon('cal', 18), 'Google 日曆'), h('button.btn', { type: 'button', onclick: () => K.download(`${t.title}.ics`, K.ics(t), 'text/calendar') }, icon('cal', 18), '手機行事曆'), h('button.btn', { type: 'button', onclick: () => K.download(`${t.title}.gpx`, K.gpx(t), 'application/gpx+xml') }, icon('file', 18), 'GPX 路線檔')),
      N.row(), standalone ? null : h('div', { id: 'install' }, installHint()),
      h('p.note', null, '打開過一次之後，沒訊號也能看行程。地圖和天氣要有網路。')),
    Crew.box(),
    riderBox(),
    discord(),
    h('section.box', null, h('h3', null, '緊急電話'), h('div.grid2', null, (t.sos || [['119 救護', '119'], ['110 報案', '110']]).map(([name, no]) => h('a.btn', { href: 'tel:' + no }, icon('phone', 18), name)))),
    h('p.note', null, `行程資料 ${hm(tz(), Date.parse(t.built))} 更新（${md(dateIn(tz(), Date.parse(t.built)))}）。天氣與海拔 Open-Meteo，車友位置由 ntfy.envs.net 和 ntfy.hostux.net 轉送（內容加密），路線 BRouter 與 OpenStreetMap${t.region === 'tw' ? '，地圖國土測繪中心' : ''}，立體地形 Mapzen Terrain Tiles（USGS、NOAA 等公開資料），3D 影片的空拍圖 EOxCloudless 2025 © EOX（含 Copernicus Sentinel 資料）${t.region === 'tw' ? '和國土測繪中心' : ''}。海拔是地形資料推估，可能差幾公尺。`));
}

/* ---------- 外框與切換 ---------- */
const TABS = [['plan', () => A.pic('plan', 30), '行程', plan], ['map', () => A.pic('map', 30), '地圖', mapView], ['wx', () => A.weather(1, false, 32), '天氣', weather], ['prep', () => A.pic('bag', 30), '準備', prep]];
function frame(keep) {
  const t = S.trip, y = scrollY; layers();
  app.replaceChildren(
    h('header.top', null, simulated() ? h('div.preview', null, `預覽畫面，時間設在 ${md(dateIn(tz(), now()))} ${hm(tz(), now())}`) : null,
      h('div.bar', null, h('button', { type: 'button', 'aria-label': P.over(t) ? '已完成的行程' : '所有行程', onclick: leave }, icon('back', 24)), h('h1', null, t.title), Rec.chip(), h('button', { type: 'button', 'aria-label': '分享行程', onclick: share }, icon('share', 22))),
      h('div.days', { role: 'tablist', 'aria-label': '日期' }, t.days.map(d => h('button', { type: 'button', role: 'tab', 'aria-selected': String(d === S.d), onclick: () => setDay(d) }, h('b.t', null, md(d.date), h('i', null, weekday(d.date))), h('small', null, d.label))))),
    h('main', { id: 'view' }),
    h('nav.tabs', { 'aria-label': '功能' }, h('div', { role: 'tablist' }, TABS.map(([id, ic, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === S.tab), onclick: () => setTab(id) }, h('span.tb', null, ic()), name)))));
  view(); if (keep) scrollTo(0, y);
}
function view(keep) {
  const y = scrollY, el = document.getElementById('view');
  S.map?.destroy(); S.map = null; S.refs = null; spin?.end(); spin = null; locate(S.d);
  el.replaceChildren(TABS.find(t => t[0] === S.tab)[3]());
  scrollTo(0, keep ? y : 0);
}
function setTab(id) { if (S.tab === 'plan') S.planY = scrollY; S.tab = id; frame(); }
function setDay(d) { S.d = d; S.planY = 0; frame(); refresh(); }
// 上一頁（從螢幕邊緣撥、返回鍵、左上角的 ‹）：分頁先回到「行程」原來看的地方，再退一次回清單
const link = (id, code) => `${location.pathname}${location.search}#${id}.${code}`, log = { at: 'past', end: () => home() }, leave = () => (P.over(S.trip) ? past() : home()), toPlan = () => { const y = S.planY; setTab('plan'); scrollTo(0, y || 0); };
function layers() { const t = S.trip; Back.trail(P.over(t) && log, { at: 'trip', end: leave, url: link(t.id, t.code) }, S.tab !== 'plan' && { at: S.tab, end: toPlan }); }
Back.again(at => { const l = at === 'trip' && T.parseLink(decodeURIComponent(location.hash)); if (l) show(l.id, l.code); else if (at === 'past') past(); else if (S.trip && TABS.some(x => x[0] === at)) setTab(at); });
let held = 0;
addEventListener('pointerdown', () => { held = Date.now(); }, { capture: true, passive: true });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { held = 0; }, { capture: true, passive: true });
function update() {
  if (!S.trip) return;
  if (held && Date.now() - held < 2000) return void setTimeout(update, 300);   // 手指還按著，放開再重畫
  if (S.tab === 'plan') paint(); else if (S.tab === 'map') S.refs?.sheet(); else if (S.tab === 'wx') view(true);
}
const calm = fn => { held && Date.now() - held < 2000 ? setTimeout(calm, 300, fn) : fn(); };   // 手指還按著就等一下
// 車友有新位置：只重畫跟車友有關的地方
function redraw() {
  if (S.tab === 'plan' && S.refs) put(S.refs.crew, Crew.row()); else if (S.tab === 'map') S.refs?.sheet();
}
Crew.init(S, { kmNow, setGps, askGps, heard, calm, redraw, refresh: () => { if (S.tab === 'plan' || S.tab === 'map') update(); }, toMap: m => { close(); if (S.tab === 'map' && S.refs) return S.refs.mates([m.id]); S.who = [m.id]; setTab('map'); } });

async function refresh(force) {
  const { trip, d } = S, k = d.date;
  S.fetched = Date.now();
  if (!S.wx[k]) { S.wx[k] = W.cachedDay(trip, d); if (S.wx[k]) update(); }
  if (trip.region === 'tw') W.loadAlerts(force).then(a => { S.alerts = a; }, () => { S.alerts ||= store.get('alerts', null); }).then(() => { if (S.trip === trip && S.tab !== 'map') update(); });
  try { S.wx[k] = await W.loadDay(trip, d, force); S.off = false; } catch { S.off = true; S.fetched = 0; }   // 失敗就讓下一次計時器再試
  if (S.trip === trip && S.d === d) update();
}
// 行程檔有更新時，開著的頁面也會換成新版
async function recheck() {
  if (!S.trip || Date.now() - S.loaded < 15 * 6e4) return;
  S.loaded = Date.now();
  const old = S.trip;
  try { const t = await T.open(old.id, old.code); if (S.trip === old && t.built !== old.built) swap(t); } catch { /* 離線時沿用手上的版本 */ }
}
function swap(t) { S.trip = t; S.d = t.days[Math.min(S.d.i, t.days.length - 1)]; S.wx = {}; S.loaded = Date.now(); P.enter(t); frame(true); refresh(); real(t); if (!isOpen()) toast('行程已更新'); }
const real = t => Who.enter(t, () => { if (S.trip === t) frame(true); });   // 真人騎士：記下行程帶來的鑰匙，圖有換新就重畫
// 電腦說改好了：馬上換成新的。網站各地換新有先後，抓到舊的就等一下再試
async function renew(id, code, built, left = 12) {
  let t = null;
  try { t = await T.open(id, code); } catch { /* 沒網路，等一下 */ }
  if (!t || t.built < built) return void (left && setTimeout(renew, 1e4, id, code, built, left - 1));
  if (S.trip?.id === id) { if (S.trip.built !== t.built) swap(t); } else if (!S.trip && document.querySelector('.home')) home();
}
Voice.init({ calm, renew, show });
// 路線記錄要用的資料：ask 是真的，表示手指剛點下去，可以順便問動作感應器
Rec.init(ask => ({ trip: S.trip, tz: S.trip?.tz, mates: () => (S.trip ? Crew.ranked() : []), ok: ask ? sensors() : null, temp: g => { const w = S.trip && S.wx[S.d.date]?.now, p = w && S.d.stops.filter(p => w[p.id]).map(p => [hav([g.lat, g.lon], [p.lat, p.lon]), p]).sort((a, b) => a[0] - b[0])[0]; return p && p[0] < 30 ? w[p[1].id].t : null; },
  nav: () => { const p = S.trip && dateIn(tz(), now()) === S.d.date && status(S.d).next; return p ? K.toStop(S.d, p, kmNow(S.d)) : null; } }), {
  started: () => { if (S.trip && isLive() && S.watch == null) { recGps = true; setGps(true); } }, ended: () => { if (recGps && S.trip && !P.sharing(S.trip)) setGps(false); recGps = false; } });
let recGps = false;   // 定位是路線記錄幫忙開的，記完再關掉

function pickDay(t, key) {
  const today = dateIn(t.tz, now());
  return t.days.find(d => key && d.date.slice(5).replace('-', '') === key) || t.days.find(d => d.date === today) || (today > t.days.at(-1).date ? t.days.at(-1) : t.days[0]);
}
let turn = 0;   // 還在讀就退回去了，讀完不要再跳出來
async function show(id, code, key) {
  const my = ++turn, old = !!app.querySelector('.tally'); seat();
  Back.trail(old && log, { at: 'trip', end: () => (old ? past() : home()), url: link(id, code) });
  app.replaceChildren(Scene.loading('讀取行程中'));
  let t;
  try { t = await T.open(id, code); } catch (e) { if (e.message === 'missing') T.markGone(id); if (my === turn) home(ERR[e.message] || ERR.offline); return; }
  if (my !== turn) return;
  setClock(new URLSearchParams(location.search).get('now'), t.tz);
  const back = store.get('back', null); store.del('back');   // 按「更新」重開時，回到剛才看的那一天
  const same = back?.id === id && t.days.find(x => x.date === back.date);
  Object.assign(S, { trip: t, d: same || pickDay(t, key), tab: same ? back.tab : 'plan', wx: {}, loaded: Date.now() });
  document.title = `${t.title}・3275`;
  frame(); refresh(); Crew.begin(t); real(t); setTimeout(keepFonts, 4000, t); if (Rec.on()) { Rec.tie(); if (isLive()) setGps(true); }
}
// 這個行程會用到的圓體字一次存進手機，沒訊號時字也一樣（只在第一次下載）
async function keepFonts(t) {
  if (!window.caches || !document.fonts || navigator.connection?.saveData || store.get('fonts', null) === `${t.built}.ball`) return;
  const seen = new Set(), text = new Set();
  const walk = x => { if (typeof x === 'string') { if (x.length < 600) for (const c of x) text.add(c); } else if (x && typeof x === 'object' && !seen.has(x)) { seen.add(x); Object.values(x).forEach(walk); } };
  walk(t);
  try {
    for (const f of ['main', 'crew', 'voice', 'desk', 'scene', 'rider', 'weather', 'charts', 'rec', 'native', 'more/live', 'more/rides', 'more/card', 'more/ball', 'more/apk']) for (const c of await (await fetch(`js/${f}.js`)).text()) text.add(c);
    if (!(await document.fonts.load('500 16px "Chiron GoRound TC"', [...text].join(''))).length) return;
    const box = await caches.open('fonts'), urls = new Set(performance.getEntriesByType('resource').map(r => r.name).filter(u => /^https:\/\/fonts\.(gstatic|googleapis)\.com\//.test(u)));
    for (const u of urls) if (!(await box.match(u, { ignoreVary: true }))) await box.add(u);
    store.set('fonts', `${t.built}.ball`);
  } catch { /* 沒網路就下次再存 */ }
}

/* ---------- 首頁、已完成的行程 ---------- */
const ended = t => dateIn(t.tz, now()) > t.end;
const at = { home: 0, past: 0 }, seat = () => { const k = app.querySelector('.home') ? 'home' : app.querySelector('.tally') ? 'past' : null; if (k) at[k] = scrollY; };   // 清單捲到哪裡，回來時放回原處
function quit(title) {
  turn++; seat(); setGpsOff(); Crew.end(); S.trip = null; S.land = false; S.map?.destroy(); S.map = null; S.refs = null; spin?.end(); spin = null;
  document.title = title;
}
function tripCard([id, t]) {
  const n = dayDiff(dateIn(t.tz, now()), t.start), over = ended(t), days = dayDiff(t.start, t.end) + 1;
  const rm = e => { const b = e.currentTarget; if (!b.sure) { b.sure = true; b.textContent = '再點一次就移除'; return; } T.forget(id); P.forget(id); over ? past() : home(); };
  return [tilt(h('button.trip', { type: 'button', class: over ? 'past' : 'sign', onclick: () => show(id, t.code) }, h('div.sign-in', null,
    h('div.row', null, h('span', null, dates(t.start, t.end, true)), h('b', null, over ? '✓ 完成' : t.gone ? '已移除' : n > 0 ? `還有 ${n} 天` : '進行中')), h('h2', null, t.title),
    h('div.row', null, h('span', null, [over ? `${days} 天` : null, t.subtitle].filter(Boolean).map(x => x + '・'), h('span.nb', null, `${t.km.toLocaleString()} 公里`)))))),
    t.gone || over ? h('button.rm', { type: 'button', onclick: rm }, '從這支手機移除') : null];
}
function home(msg) {
  quit('3275'); Back.trail();
  const all = Object.entries(T.saved()), list = all.filter(([, t]) => !ended(t)).sort(([, a], [, b]) => (a.start < b.start ? -1 : 1)), done = all.length - list.length;
  for (const [id, t] of all) if (ended(t)) P.forget(id);   // 行程結束，車友的位置不留在手機裡
  const input = h('input', { type: 'text', placeholder: '貼上分享連結', 'aria-label': '分享連結', autocomplete: 'off', autocapitalize: 'off' });
  const go = () => { const l = T.parseLink(input.value); l ? show(l.id, l.code, l.day) : toast('這不是行程連結，請貼上完整網址'); };
  app.replaceChildren(h('div.wrap.home', null, Scene.banner(new Date().getHours() >= 18 || new Date().getHours() < 6 ? 'night' : 'day'), h('p', null, list.length ? '下一趟，準備好了嗎？' : done ? '目前沒有新行程，用分享連結加入下一趟。' : '用車友給的分享連結打開行程。'),
    typeof msg === 'string' ? h('div.warnbar', { role: 'alert' }, icon('warn', 18), msg) : null,
    list.map(tripCard), Voice.row(), Rec.row(), Rec.shelf(), N.row(),
    done ? h('button.tolog', { type: 'button', onclick: () => { at.past = 0; past(); } }, A.pic('finish', 32), h('b', null, '已完成的行程'), h('span', null, `${done} 趟`), icon('go', 22)) : null,
    all.length ? passRow() : null,
    h('section.box', null, h('h3', null, '加入行程'), h('div.join', null, input, h('button.btn.solid', { type: 'button', onclick: go }, '打開'))),
    h('p.note.about', null, '3275 公尺，武嶺的海拔，台灣公路最高點。'), h('button.boss', { type: 'button', onclick: () => Voice.settings(home) }, '行程管理者')));
  scrollTo(0, at.home);
  T.sweep(list.filter(([, t]) => !t.gone).map(([id]) => id)).then(x => { if (x && input.isConnected && !input.value && !isOpen()) home(msg); });
}
const passRow = () => { const n = stampSum(), b = h('button.tolog', { type: 'button' }, A.pic('passport', 32), h('b', null, '騎士護照'), h('span', null, n ? `${n} 枚章` : '到站蓋章'), icon('go', 22)); b.addEventListener('click', run(b, () => passport())); return b; };
function past() {
  const list = Object.entries(T.saved()).filter(([, t]) => ended(t)).sort(([, a], [, b]) => (a.start < b.start ? 1 : -1));
  if (!list.length) return home();
  quit('已完成的行程・3275'); Back.trail(log);
  const years = [...new Set(list.map(([, t]) => t.start.slice(0, 4)))], num = v => h('b.t', null, v.toLocaleString());
  app.replaceChildren(h('header.top', null, h('div.bar', null, h('button', { type: 'button', 'aria-label': '回首頁', onclick: () => home() }, icon('back', 24)), h('h1', null, '已完成的行程'))),
    h('main', null, h('div.wrap', null, h('section.tally', null, R.face(66, 'happy'), h('p', null, '已經騎完 ', num(list.length), ' 趟，共 ', num(list.reduce((a, [, t]) => a + t.km, 0)), ' 公里')),
      years.map(y => [h('h2.year', null, `${y} 年`), list.filter(([, t]) => t.start.startsWith(y)).map(tripCard)]),
      h('p.note', null, '行程結束的隔天會自動移到這裡，點開還是能看路線和每一站。'))));
  scrollTo(0, at.past);
}
function setGpsOff() { if (S.watch != null) navigator.geolocation.clearWatch(S.watch); S.watch = null; S.gps = null; S.run = {}; }

async function boot() {
  const l = T.parseLink(decodeURIComponent(location.hash));
  if (l) return show(l.id, l.code, l.day);
  const live = Object.entries(T.saved()).find(([, t]) => { const d = dateIn(t.tz, now()); return !t.gone && d >= addDays(t.start, -1) && d <= t.end; });
  live ? show(live[0], live[1].code) : home();
}
addEventListener('hashchange', () => { if (Back.landed()) boot().then(Rec.resume); });   // 自己前進後退時網址也會變，那不是點了新連結
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.trip) { update(); recheck(); if (Date.now() - S.fetched > 5 * 6e4) refresh(); } });
addEventListener('online', () => S.trip && refresh(true));
setInterval(() => { if (N.away() || !S.trip) return; Crew.tick(); if (document.hidden) return; if (S.tab !== 'wx') update(); if (Date.now() - S.fetched > 10 * 6e4) refresh(); }, 30000);

if (!iOS) document.head.append(h('link', { rel: 'manifest', href: 'manifest.webmanifest' }));   // iPhone 不掛，加入主畫面時才會記住這個行程的連結
if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search.includes('sw=1'))) {   // 本機開發時不用離線快取
  const had = !!navigator.serviceWorker.controller;
  let reg = null, asked = Date.now();
  navigator.serviceWorker.register('sw.js').then(r => { reg = r; keepArt(); }).catch(() => {});
  // 裝在桌面的 APP 常常只是從背景叫回來，沒有重新載入，這時也問一次有沒有新版
  document.addEventListener('visibilitychange', () => { if (document.hidden || !reg || Date.now() - asked < 10 * 6e4) return; asked = Date.now(); reg.update().catch(() => {}); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('有新版本', { label: '更新', fn: () => { if (S.trip) store.set('back', { id: S.trip.id, date: S.d.date, tab: S.tab }); location.reload(); } }); });
}
let up = false; const man = Who.wake().then(() => { if (up && R.theMan()) S.trip ? frame(true) : document.querySelector('.home') && home(); });   // 上次是真人騎士的先換好再畫；太慢就先開，好了再換
Promise.race([man, new Promise(ok => setTimeout(ok, 900))]).then(() => { up = true; return boot(); }).then(Rec.resume).then(gift); N.hear('gift', gift);
function gift() {   // 安裝版第一次打開：把瀏覽器裡的行程搬過來
  const g = N.gift(), hi = store.get('hello', ''); if (g) import('./more/apk.js').then(m => m.take(g), () => {}); else if (hi) { store.del('hello'); toast(hi); } else if (N.phone && Date.now() - store.get('moved', 0) < 20000) import('./more/apk.js').then(m => m.failed(), () => {}); else N.fresh();
}
