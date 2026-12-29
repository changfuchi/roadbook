// 車友位置的畫面：加入車隊、行程頁那一列、車友名單、地圖上的貼紙和卡片
import { h, icon, put, store, toast, now, dateIn, md, hav, onLine } from './util.js';
import * as K from './links.js';
import * as R from './rider.js';
import * as P from './riders.js';

let S, act, dlg = null, boxNow = null;   // S：主程式的狀態；act：主程式提供的動作
export function init(state, actions) {
  S = state; act = actions;
  P.onChange(() => act.calm(() => { act.redraw(); dlg?.draw?.(); if (boxNow?.isConnected) drawBox(); awake(); }));
  document.addEventListener('visibilitychange', awake);   // 手機一切走就會取消「螢幕保持亮著」，回來要重新開
}

/* ---------- 誰在哪裡 ---------- */
const far = km => (km < .95 ? `${Math.max(1, Math.round(km * 10)) * 100} 公尺` : `${km < 9.95 ? +km.toFixed(1) : Math.round(km)} 公里`);
const ago = at => { const s = (Date.now() - at) / 1000; return s < 100 ? '剛剛' : s < 3570 ? `${Math.round(s / 60)} 分鐘前` : `${Math.round(s / 3600)} 小時前`; };
const age = m => (m.old ? `${ago(m.at)}的位置` : ago(m.at)), short = n => n.replace('7-ELEVEN ', '7-11 ');
const dayNow = () => S.trip.days.find(x => x.date === dateIn(S.trip.tz, now()));
// rel：跟我的距離；tiny：頭像下面的短版；place：在路線上的哪裡
function where(m) {
  const d = dayNow(), gap = S.gps ? hav([S.gps.lat, S.gps.lon], [m.lat, m.lon]) : null, by = ['在你旁邊', '旁邊'];
  const [rel, tiny] = gap == null ? ['', ''] : gap < .1 ? by : [`離你 ${far(gap)}`, `離 ${far(gap)}`], r = d && onLine(d.path, d.cum, [m.lat, m.lon], act.kmNow(d));
  if (!r || r.off > 2) return { km: null, place: d ? '不在路線上' : '', rel, tiny };
  const stops = d.stops.filter(p => p.goal && !p.offroute && p.km != null), here = stops.find(p => Math.abs(p.km - r.km) < .5), next = stops.find(p => p.km > r.km);
  const place = here ? `在 ${short(here.n)}` : next ? `往 ${short(next.n)}，還有 ${far(next.km - r.km)}` : '到終點了';
  if (S.run.km == null || d !== S.d) return { km: r.km, place, rel, tiny };
  const lead = r.km - S.run.km, side = lead > 0 ? '前' : '後', near = Math.abs(lead) < .15;
  return { km: r.km, place, rel: near ? by[0] : `在你${side}面 ${far(Math.abs(lead))}`, tiny: near ? by[1] : `${side} ${far(Math.abs(lead))}` };
}
// 騎在最前面的排第一；不是行程當天就照最近更新的排
export const ranked = () => P.list().map(m => ({ ...m, ...where(m), old: Date.now() - m.at > 5 * 6e4 })).sort((a, b) => (b.km ?? -1) - (a.km ?? -1) || b.at - a.at);

const ring = paint => R.PAINTS[paint][paint === 'white' ? 1 : 0];
const head = (m, size = 36) => h('span.head', { style: { '--p': ring(m.paint), '--s': size + 8 + 'px' } }, R.face(size, m.old ? 'sleep' : 'open', m));
const nav = (m, cls, size) => h('a', { href: K.toPoint(m.lat, m.lon, (dayNow() || S.d).avoid), class: cls, target: '_blank', rel: 'noopener' }, icon('nav', size), cls === 'pri' ? `導航到${m.name}的位置` : `導航到${brief(m.name)}`);
const about = m => h('div.who', null, h('b', null, m.name, h('i', null, age(m))), h('span', null, m.rel || m.place || '位置在地圖上'), m.rel && m.place ? h('small', null, m.place) : null);
const item = (m, pick) => h('li', { class: m.old ? 'old' : null }, h('button', { type: 'button', onclick: () => pick(m) }, head(m), about(m), icon('go', 22)));
const brief = n => { const c = [...n]; return c.length > 6 ? c.slice(0, 5).join('') + '…' : n; };

/* ---------- 行程頁那一塊：一排頭像，點頭像就能導航過去 ---------- */
export function row() {
  const t = S.trip, all = ranked(), on = P.sharing(t), net = P.state().link;
  if (P.over(t) || !(on || all.length || P.tripDay(t))) return [];
  return [h('section.crewbox', null,
    h('button.crewrow', { type: 'button', onclick: open }, all.length ? null : head(R.picked(), 34),
      h('span.who', null, h('b', null, all.length ? `車友 ${all.length} 人` : '車友位置'), h('small', null, all.length ? '點頭像，導航到對方的位置' : on ? '還沒看到其他車友' : '輸入名字，就能看到彼此在哪裡')),
      h('span.chip', { class: on && net ? 'on' : null }, on ? (net ? '分享中' : navigator.onLine === false ? '沒網路' : '連線中') : P.myName() && P.choice(t).asked ? '沒分享' : '加入')),
    all.length ? h('div.heads.roll', null, all.map(m => h('button', { type: 'button', class: m.old ? 'old' : null, 'aria-label': `導航到${m.name}的位置`, onclick: () => mateSheet(m.id) }, head(m, 42), h('b', null, m.name), h('small', null, m.old ? ago(m.at) : m.tiny || '看位置')))) : null)];
}
export const open = () => (P.myName() && P.choice(S.trip).asked ? crewSheet() : joinSheet());

/* ---------- 準備頁那一塊 ---------- */
export function box() {
  boxNow = null;
  if (P.over(S.trip)) return null;
  boxNow = h('section.box'); drawBox();
  return boxNow;
}
function drawBox() {
  const t = S.trip, on = P.sharing(t), joined = !!P.myName() && !!P.choice(t).on, n = P.list().length;
  put(boxNow, [h('h3', null, '車友位置'), h('p.note', { style: 'margin:0 0 10px' }, on ? `你的位置分享中，目前看得到 ${n} 位車友。` : joined ? `已加入，${md(t.days[0].date)} 出發那天會自動開定位。` : '輸入名字、打開定位，就能在地圖上看到彼此。'),
    h('button.btn.big', { type: 'button', class: joined ? null : 'solid', onclick: open }, icon('crew'), joined ? '看車友' : '加入車隊')]);
}

/* ---------- 從下面滑出來的視窗 ---------- */
export function close() {
  if (!dlg) return;
  const d = dlg; dlg = null;
  d.el.remove(); document.getElementById('app').inert = false; d.shut?.();
}
function sheet(title, kids, draw, shut) {
  close();
  const el = h('div.dlg', { onclick: e => { if (e.target === el) close(); } }, h('section.dlg-in', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
    h('div.dlg-top', null, h('h2', null, title), h('button', { type: 'button', 'aria-label': '關閉', onclick: close }, icon('x', 24))), kids));
  dlg = { el, draw, shut };
  document.body.append(el); document.getElementById('app').inert = true;
  draw?.(); el.firstChild.focus({ preventScroll: true });
}
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

const nameField = () => h('input.name', { type: 'text', value: P.myName(), maxlength: '10', placeholder: '例如：阿明', 'aria-label': '車友看到的名字', autocomplete: 'nickname', enterkeyhint: 'done' });
function start() { P.share(S.trip, true); act.setGps(true); if (S.gps) P.fix(S.gps); }

function joinSheet() {
  const t = S.trip, live = P.tripDay(t), first = md(t.days[0].date), name = nameField(), pets = h('div.picks', { role: 'group', 'aria-label': '選一隻代表你' });
  const drawPets = () => pets.replaceChildren(...Object.entries(R.PETS).map(([id, n]) => { const on = R.picked().pet === id; return h('button', { type: 'button', 'aria-pressed': String(on), onclick: () => { store.set('pet', id); R.pick({ pet: id }); drawPets(); } }, R.face(50, on ? 'happy' : 'open', { pet: id }), n); }));
  const ok = then => () => {
    if (!P.clean(name.value)) { name.classList.add('miss'); name.focus(); return toast('先輸入名字，車友才知道是你'); }
    P.setName(name.value); then(); close(); act.refresh();
  };
  drawPets();
  sheet('加入車隊', [
    h('label.ask', null, '你的名字', name), pets,
    h('p.note', null, live ? '打開定位後，車友就能在地圖上看到你，你也看得到他們。' : `${first} 出發那天打開 APP，會自動開定位，大家就能在地圖上看到彼此。`),
    live ? h('button.btn.big.solid', { type: 'button', onclick: ok(start) }, icon('me'), '開定位，讓車友看到我') : h('button.btn.big.solid', { type: 'button', onclick: ok(() => { P.later(t); toast(`加入了！${first} 會自動開定位`); }) }, icon('crew'), '加入車隊'),
    live ? h('button.btn.big', { type: 'button', onclick: close }, '先不要') : h('button.btn.big', { type: 'button', onclick: ok(() => { start(); toast('開始分享，今天晚上 12 點自動停'); }) }, icon('me'), '今天先試試看'),
    h('ul.fine', null, ['拿到行程連結的人才看得到，位置會先加密再送出。', 'APP 開在畫面上才會更新。切去導航或鎖螢幕，車友看到的是你最後的位置。', '行程結束自動停，也可以隨時關掉。'].map(x => h('li', null, x)))], null, () => P.asked(t));
}

function crewSheet() {
  const t = S.trip, first = md(t.days[0].date), me = h('div'), all = h('ul.mates'), name = nameField();
  name.addEventListener('change', () => { if (P.clean(name.value)) { P.setName(name.value); toast('名字改好了'); } name.value = P.myName(); });
  const draw = () => {
    const on = P.sharing(t), st = P.state(), list = ranked();
    put(me, [h('p', null, on ? (navigator.onLine === false ? '沒有網路，連上會自動送出' : !S.gps ? '等手機定位…' : !st.link ? '連線中…' : st.sentAt ? `分享中，${ago(st.sentAt)}送出` : '送出中…') : P.choice(t).on ? `${first} 出發那天會自動開始` : '車友現在看不到你'),
      h('button.btn', { type: 'button', class: on ? null : 'solid', onclick: () => { if (on) { P.share(t, false); if (!P.tripDay(t)) act.setGps(false); } else start(); act.refresh(); } }, on ? '停止分享' : P.tripDay(t) ? '開始分享' : '今天先試試看')]);
    put(all, list.length ? list.map(m => item(m, () => mateSheet(m.id))) : [h('li.none', null, '還沒看到其他車友。把行程連結傳給他們，打開就能加入。')]);
  };
  sheet('車友位置', [h('div.mine', null, head(R.picked(), 44), h('div', null, name, me)), all,
    'wakeLock' in navigator ? h('div.check.awake', null, h('label', null, h('input', { type: 'checkbox', checked: store.get('awake', false), onchange: e => { store.set('awake', e.target.checked); awake(); } }), h('span', null, h('b', null, '螢幕保持亮著'), '手機架在車上時打開，位置才會一直更新'))) : null,
    h('ul.fine', null, ['APP 開在畫面上才會更新。切去導航或鎖螢幕，車友看到的是你最後的位置。', '想邊導航邊更新：Google 地圖按「開始」後切回 3275，語音照樣會報路。', '外圈是車色，造型在「準備」頁換。'].map(x => h('li', null, x)))], draw);
}

function mateSheet(id) {   // 點了某個車友
  const box = h('div'), m0 = ranked().find(m => m.id === id);
  if (!m0) return;
  sheet(m0.name, [box, h('ul.fine', null, ['導航到的是現在這個位置，對方騎走了就再按一次。', '路線是 Google 當場算的。重機不能走國道，上路前看一眼。'].map(x => h('li', null, x)))], () => {
    const m = ranked().find(x => x.id === id);
    put(box, m ? [h('div.mine', { class: m.old ? 'old' : null }, head(m, 52), about(m)), m.old ? h('p.note', null, `這是 ${ago(m.at)}的位置，對方可能切去導航了，或沒有訊號。`) : null,
      h('div.go', { style: 'grid-template-columns:1fr' }, nav(m, 'pri', 22)), h('button.btn.big', { type: 'button', onclick: () => act.toMap(m) }, icon('map'), '在地圖上看')] : [h('p.note', null, '這位車友停止分享了。')]);
  });
}

/* ---------- 地圖 ---------- */
export const sticker = ms => h('span.mate', { class: ms.every(m => m.old) ? 'old' : null }, head(ms[0], 36), ms.length > 1 ? h('i', null, ms.length) : null, h('b', null, brief(ms[0].name) + (ms.length > 1 ? ` 等 ${ms.length} 人` : ms[0].old ? ` ${ago(ms[0].at)}` : '')));
export function card(ms, pick, back) {   // 地圖下方：點到的車友
  const m = ms[0], out = h('button.btn', { type: 'button', onclick: back }, '看下一站');
  return ms.length > 1 ? [h('h3', null, `車友 ${ms.length} 人`), h('ul.mates.roll', null, ms.map(x => item(x, pick))), h('div.acts', null, h('button.btn', { type: 'button', onclick: open }, icon('crew', 18), '分享設定'), out)]
    : [h('div.mine', { class: m.old ? 'old' : null }, head(m, 44), about(m)), h('div.acts', null, nav(m, 'btn', 18), out)];
}

/* ---------- 跟著行程開始、結束 ---------- */
let was = false;   // 上一次檢查時有沒有在分享
export function begin(t) {
  close(); was = false;
  P.enter(t).then(() => { if (S.trip === t && S.gps) P.fix(S.gps); });
  if (P.over(t)) return;
  if (P.sharing(t)) act.setGps(true);
  else if (!P.choice(t).asked) setTimeout(() => { if (S.trip === t && !dlg) joinSheet(); }, 900);
}
export function end() { close(); P.leave(); awake(); }
export function tick() {   // 每 30 秒一次
  P.tidy(); P.flush(); awake(); dlg?.draw?.();
  const on = P.sharing(S.trip), stopped = was && !on;
  was = on;
  if (stopped && !P.tripDay(S.trip)) act.setGps(false);   // 試用的那天過了，定位也關掉，省電
  if (!on) return;
  if (S.watch == null) act.setGps(true);
  else if (S.gps && Date.now() - S.gps.at < 4e4) P.fix(S.gps);
  else act.askGps();   // 停著不動時手機不會主動回報，問一次，車友才不會以為你斷線
}
let lock = null, asking = false;
export async function awake() {
  const want = store.get('awake', false) && !document.hidden && !!S.trip && P.sharing(S.trip);
  if (!want) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock || asking || !navigator.wakeLock) return;
  asking = true;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* 省電模式會拒絕 */ }
  asking = false;
}
