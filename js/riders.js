// 車友位置：名字和位置先在手機上加密才送出，中繼站（relay.js）看不懂，有行程連結的人才解得開。
// 每封信寫的是「我知道的全隊最新位置」，拿到最後一封就看得到全隊，漏幾封也沒關係
import { store, now, simulated, dateIn, hav } from './util.js';
import * as R from './rider.js';
import { join } from './relay.js';
import * as N from './native.js';

const KEEP = 12 * 3600, MAX = 24;                    // 超過 12 小時的位置丟掉；一封信最多寫 24 個人
const MOVING = 30e3, STILL = 90e3, RETRY = 15e3;     // 有移動 30 秒送一次，停著 90 秒，失敗 15 秒後再送
const enc = new TextEncoder(), dec = new TextDecoder(), sec = () => Math.round(Date.now() / 1000);
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = u => btoa(String.fromCharCode(...u));
const abc = 'abcdefghijklmnopqrstuvwxyz0123456789', newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map(x => abc[x % 36]).join('');
const mates = new Map();   // 全隊，包含自己：{id, t 秒, name, pet, bike, paint, lat, lon, acc}；停止分享的人只剩 {id, t, gone}
// mine：我最近一次要送的變動 {pos, sent}，pos 是 null 代表「把我拿掉」；ready：封好放著的信，離開畫面時來不及加密，直接寄這封
// 隊伍快訊：信裡只寫代號，舊版 APP 看不懂的會跳過，所以只能往後加、不能改
export const SAYS = { 1: ['fuel', '要加油'], 2: ['toilet', '要上廁所'], 3: ['rest', '想停一下'], 4: ['clock', '等我一下'], 5: ['warn', '這裡要小心'], 6: ['sos', '需要幫忙'], 7: ['flag', '我到了'], 8: ['ok', '收到'] };
const lasting = x => ({ 5: 7200, 6: 7200 }[x[0]] || 900), heard = new Set();   // 小心、幫忙留兩小時，其他 15 分鐘
const words = l => (Array.isArray(l) ? l : []).filter(x => Array.isArray(x) && SAYS[x[0]] && Number.isFinite(x[1]) && x[1] < sec() + 300 && sec() - x[1] < lasting(x) && Math.abs(x[2]) <= 90 && Math.abs(x[3]) <= 180).slice(0, 2);   // [代號, 秒, 緯度, 經度]
let hear = () => {}; export const onSay = fn => { hear = fn; };
let room = null, tell = () => {}, mine = null, ready = '', link = false, busy = false, failed = false, seq = 0, sealedAt = 0, triedAt = 0, sentAt = 0, sentPos = null;

export const onChange = fn => { tell = fn; };

/* ---------- 我的名字、這趟要不要分享（只存在這支手機） ---------- */
export const clean = s => [...String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 10).join('').trim();   // 名字最多 10 個字
export const myName = () => store.get('name', '');
export function setName(s) { store.set('name', clean(s)); sealedAt = triedAt = 0; }
const pv = () => (simulated() ? '-preview' + new URLSearchParams(location.search).get('now') : ''), slot = id => `crew.${id}${simulated() ? '-preview' : ''}`, seen = id => `mates.${id}${pv()}`;   // 預覽畫面用別間，同一個預覽時間才看得到彼此，不會混進真的車隊
const today = t => dateIn(t.tz, now()), from = t => t.start ?? t.days[0].date, to = t => t.end ?? t.days.at(-1).date;
export const choice = t => store.get(slot(t.id), {});   // {who, asked, on, day}；day 是行程以外、手動打開的那一天
const note = (t, x) => store.set(slot(t.id), { ...choice(t), ...x });
export const over = t => today(t) > to(t);
export const tripDay = t => today(t) >= from(t) && !over(t);
export const sharing = t => { const c = choice(t); return !!myName() && !!c.on && (tripDay(t) || c.day === today(t)); };
export const asked = t => note(t, { asked: true });
export const later = t => { note(t, { on: true, day: null }); tell(); };   // 先加入，出發那天才開始
export function share(t, on) {
  note(t, { on, asked: true, day: on && !tripDay(t) ? today(t) : null });
  if (on) sealedAt = triedAt = 0; else bye();
  tell();
}
export function forget(id) { store.del(slot(id)); store.del(seen(id)); }

/* ---------- 全隊的位置 ---------- */
const pack = m => (m.gone ? [m.id, m.t] : [m.id, m.t, m.name, m.pet, m.bike, m.paint, m.lat, m.lon, m.acc, ...(m.who || words(m.say).length ? [words(m.say)] : []), ...(m.who ? [m.who] : [])]);   // 只能往後加，舊版 APP 才讀得懂。最後的 who 是真人騎士的頭像檔
function rows() {   // 一封信最多 4096 個字，太長就先拿掉最舊那幾位的快訊
  const all = [...mates.values()].filter(m => sec() - m.t < KEEP).sort((a, b) => b.t - a.t).slice(0, MAX).map(pack);
  for (let i = all.length - 1; i >= 0 && enc.encode(JSON.stringify(all)).length > 2900; i--) if (all[i][9]?.length) all[i][10] ? all[i][9] = [] : all[i].length = 9;
  return all;
}
function merge(list, loud) {   // 同一個人只留時間最新的。loud：剛收到的，新的快訊要跳出來
  let news = false; const fresh = [];
  for (const x of Array.isArray(list) ? list : []) {
    const [id, t, name, pet, bike, paint, lat, lon, acc, say, who] = Array.isArray(x) ? x : [];
    if (typeof id !== 'string' || !/^[a-z0-9]{10}$/.test(id) || !Number.isFinite(t) || sec() - t > KEEP || mates.get(id)?.t >= t) continue;
    if (name == null) mates.set(id, { id, t, gone: true });
    else if (clean(name) && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) mates.set(id, { id, t, name: clean(name), ...R.valid({ pet, bike, paint }), lat, lon, acc: Number(acc) || 0, say: words(say), who: /^[0-9a-f]{16}$/.test(who) ? who : null });
    else continue;
    news = true;
    for (const w of mates.get(id).say || []) { const k = `${id}.${w[0]}.${w[1]}`; if (heard.has(k)) continue; heard.add(k); if (loud && id !== room?.who) fresh.push([id, w]); }
  }
  if (news && room) store.set(seen(room.t.id), rows());
  for (const [id, w] of fresh.slice(-3)) hear(mates.get(id), w);
  return news;
}
export function list() {
  const all = [...mates.values()].filter(m => !m.gone && sec() - m.t < KEEP);
  // 同一個人從 Safari 換到桌面 APP，會變成另一個人：同名又超過 5 分鐘沒動的舊位置就不顯示
  return all.filter(m => m.id !== room?.who && !(sec() - m.t > 300 && all.some(o => o.name === m.name && o.t > m.t))).map(m => ({ ...m, at: Math.min(m.t * 1000, Date.now()) }));
}
export const state = () => ({ link: link && navigator.onLine !== false, sentAt });

/* ---------- 進出車隊 ---------- */
export async function enter(t) {
  if (room?.t.id === t.id && room.pv === pv()) { room.t = t; return; }
  leave();
  if (over(t)) return store.del(seen(t.id));
  const raw = store.get('k.' + t.id, null)?.raw;
  if (!raw) return;
  const at = room = { t, pv: pv(), who: choice(t).who || newId() };
  note(t, { who: at.who });
  const base = await crypto.subtle.importKey('raw', unb64(raw), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const how = use => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(16), info: enc.encode(use + at.pv) });
  const box = [...new Uint8Array(await crypto.subtle.deriveBits(how('riders-box'), base, 128))].map(x => x.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.deriveKey(how('riders-key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  if (room !== at) return;
  Object.assign(at, { box: 'r' + box, key });
  merge(store.get(seen(t.id), []));   // 沒訊號時先看上次存的
  connect(); tell();
}
export function leave() { hang(); room = null; mates.clear(); mine = sentPos = null; ready = ''; failed = false; sealedAt = triedAt = sentAt = 0; }
function connect() {
  const at = room;
  if (!at?.key || at.relay || N.away()) return;
  at.synced = false;
  at.relay = join(at.box, {
    async got(text) {
      let x;
      try { const b = unb64(text); x = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, at.key, b.slice(12)))); } catch { return; }   // 不是這趟行程的人寫的，解不開就不理
      if (room !== at || !Array.isArray(x)) return;
      const news = merge(x, true);
      if (news) prep();
      if (!at.synced) setTimeout(synced, 300, at);   // 等一下另一個中繼站，兩邊都收齊再寄
      tidy(); mend(at, x);
      if (news) tell();
    },
    state(ok) { if (room !== at) return; link = ok; if (ok) { setTimeout(synced, 900, at); flush(); } tell(); },
  });
}
// 先收到最後一封再寄，才不會把別人的位置蓋掉。信箱是空的就等 0.9 秒
function synced(at) { if (room !== at || at.synced || !at.relay) return; at.synced = true; push(); }
// 離開畫面：把最後的位置送出去再掛斷
function hang() {
  if (!room?.relay) return;
  if (mine && !mine.sent && room.synced && ready) { room.relay.last(ready); mine.sent = true; sentAt = triedAt = Date.now(); }
  clearTimeout(room.mend); room.relay.close(); room.relay = null; link = false;
}
// 兩個人同時寄，後到的那封會漏掉對方，或把剛停止分享的人寫回去：等幾秒，沒人補就補寄一封完整的
function mend(at, x) {
  clearTimeout(at.mend);
  const has = new Map(x.map(r => [r?.[0], r])), all = rows();
  const lost = r => { const o = has.get(r[0]); return sec() - r[1] < KEEP - 600 && (!o || (o[1] < r[1] && (o.length > 2) !== (r.length > 2))); };
  if (all.length < MAX && all.some(lost)) at.mend = setTimeout(() => { if (room === at) push(true); }, 2000 + Math.random() * 4000);
}
for (const e of ['online', 'offline']) addEventListener(e, () => tell());
const turn = () => { if (N.away()) hang(); else { if (!document.hidden) sealedAt = 0; connect(); } };   // 安裝版在記路線的時候，切出去也繼續連著
document.addEventListener('visibilitychange', turn); N.hear('live', turn);

/* ---------- 送出 ---------- */
async function write(at) {   // 把現在知道的全隊位置加密成一封信
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, at.key, enc.encode(JSON.stringify(rows())));
  return b64(new Uint8Array([...iv, ...new Uint8Array(ct)]));
}
async function prep() { const at = room, n = ++seq, x = await write(at); if (room === at && n === seq) ready = x; }
export function fix(g) {   // 手機每次定位都會呼叫，這裡決定要不要送
  if (!room?.key || !sharing(room.t) || Date.now() - sealedAt < 5000) return;
  sealedAt = Date.now();
  const me = R.picked(), old = mates.get(room.who);
  if (old?.gone) triedAt = 0;   // 停了又重新開始，馬上送，不用等
  merge([[room.who, Math.max(Math.round(g.at / 1000), old ? old.t + 1 : 0), myName(), me.pet, me.bike, me.paint, +g.lat.toFixed(5), +g.lon.toFixed(5), Math.round(g.acc || 0), old?.say, me.who]]);
  mine = { pos: [g.lat, g.lon], sent: false };
  prep();
  const wait = failed ? RETRY : sentPos && hav(sentPos, mine.pos) < .05 ? STILL : MOVING;
  if (Date.now() - triedAt > wait) push();
}
// 傳一句快訊給全隊：不等下一次定時，馬上送
export function say(code, g) {
  if (!room?.key || !sharing(room.t) || !g) return false;
  const me = R.picked(), old = mates.get(room.who), t = Math.max(sec(), old ? old.t + 1 : 0), at = [+g.lat.toFixed(5), +g.lon.toFixed(5)];
  sealedAt = Date.now(); merge([[room.who, t, myName(), me.pet, me.bike, me.paint, ...at, Math.round(g.acc || 0), [[code, t, ...at], ...(old?.say || []).filter(x => x[0] !== code)], me.who]]);
  mine = { pos: [g.lat, g.lon], sent: false, now: true }; prep(); push(); tell(); return true;
}
// 大家回報「這裡要小心」的地方
export const warns = () => [...mates.values()].filter(m => !m.gone).flatMap(m => words(m.say).filter(x => x[0] === 5).map(x => ({ id: `${m.id}.${x[1]}`, name: m.id === room?.who ? '我' : m.name, at: x[1] * 1000, lat: x[2], lon: x[3] })));
async function push(again) {   // again：沒有新位置也要寄
  const at = room, m = mine;
  if (busy || !at?.relay || !at.synced || !(again || (m && !m.sent))) return;   // 還沒連好就先放著，連好會補送
  busy = true; triedAt = Date.now();
  const both = again || !sentPos || !m.pos, text = await write(at), ok = !!at.relay && await at.relay.send(text, both);   // 要寄的當下才寫，剛收到的車友也會在裡面
  busy = false;
  if (room !== at) return;
  failed = !ok;
  if (ok && m) { m.sent = true; sentAt = Date.now(); sentPos = m.pos; }
  if (mine !== m && (mine.now || !mine.pos !== !m?.pos)) push();   // 送到一半按了停止（或重新開始），馬上接著送
  tell();
}
function bye() {   // 告訴大家把我拿掉
  const old = room?.key && mates.get(room.who);
  if (!old || old.gone) return;
  sealedAt = 0;
  merge([[room.who, Math.max(sec(), old.t + 1)]]);
  mine = { pos: null, sent: false };
  prep(); push();
}
export function flush() { if (mine && !mine.sent && (failed || !mine.pos) && Date.now() - triedAt > RETRY) push(); }   // 剛才沒網路，補送
// 沒在分享，名單裡卻還有我（上次沒網路，或試用的那天過了）：補一次
export function tidy() { const me = room && mates.get(room.who); if (me && !me.gone && !sharing(room.t)) bye(); }
