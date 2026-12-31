// Android 版：下載和安裝的說明，還有把瀏覽器裡的行程、造型、護照章搬過去
import { h, icon, store, toast } from '../util.js';
import { sheet, close } from '../sheet.js';
import { scene } from './howto.js';
import * as N from '../native.js';
import * as R from '../rider.js';
import * as T from '../trips.js';
import * as P from '../riders.js';

const PACK = 'io.github.changfuchi.rb3275', DAY = /^\d{4}-\d\d-\d\d$/, num = v => typeof v === 'number' && Number.isFinite(v), text = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;

/* ---------- 瀏覽器這邊 ---------- */
export function open() {
  const get = h('a.btn.big.solid', { href: '3275.apk', download: '3275.apk' }, icon('down', 22), '下載 Android 版'), go = h('button.btn.big', { type: 'button', onclick: move }, '裝好了，把行程搬過去');
  sheet('Android 版', [scene(true), h('p.about', null, '跟這裡一樣的 3275，多了一顆小球：'),
    h('ul.fine.tips', null, h('li', null, '按「導航」就縮成小球浮在地圖上，看得到時速。'), h('li', null, '關掉螢幕也繼續記路線。'), h('li', null, '記路線時，車友位置和語音播報也不會停。')), get,
    h('ol.fsteps', null, h('li', null, '下載完點「開啟」。瀏覽器說檔案可能有害，選「仍要下載」。'), h('li', null, '手機問能不能裝這個來源：按「設定」，打開「允許」，再按返回。'), h('li', null, '按「安裝」。跳出 Play 安全防護，點「更多詳細資料」→「仍要安裝」。'), h('li', null, '裝好回到這裡，按下面這顆。')), go,
    h('ul.fine', null, h('li', null, '不是從 Play 商店裝的，手機才會多問幾次。'), h('li', null, '行程有改，兩邊都會自動更新。'), h('li', null, '以前騎過的路要搬：在這裡開「騎過的路 → 備份全部」，再到 Android 版首頁的「騎過的路」放進來。'), h('li', null, '都搬好以後，桌面上舊的 3275 可以刪掉，留新的就好。'))]);
}
const bag = () => {
  const trips = Object.entries(T.saved()).filter(([, t]) => !t.gone).map(([id, t]) => [id, t.code]), { pet, bike, paint, style } = R.picked(), checks = {};
  for (const [id] of trips) { const l = Object.entries(store.get(`check.${id}`, {})).filter(x => x[1]).map(x => x[0]); if (l.length) checks[id] = l; } return JSON.stringify({ v: 1, trips, look: { pet, bike, paint, style, pipes: R.allPipes(), boxes: R.allBoxes() }, name: P.myName(), checks, stamps: store.get('stamps', {}) });
};
function move() {   // 叫手機打開 3275，行程的代碼直接交給它，不經過網路。沒裝的話回到這一頁
  store.set('moved', Date.now()); const q = encodeURIComponent; location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=${PACK};S.move=${q(bag())};S.browser_fallback_url=${q(location.href)};end`;
  let left = false; const gone = () => { if (document.hidden) left = true; }; document.addEventListener('visibilitychange', gone); setTimeout(() => { document.removeEventListener('visibilitychange', gone); if (!left && !document.hidden && store.get('moved', 0)) failed(); }, 2500);
}
export function failed() { store.del('moved'); toast('還沒找到 Android 版，先下載安裝'); }

/* ---------- 安裝版這邊 ---------- */
// 別的網頁也能叫出這個畫面，所以每一項都檢查過，而且要使用者自己按
export function take(raw) {
  let x; try { x = JSON.parse(raw); } catch { return; } if (!x || typeof x !== 'object') return;
  const trips = (Array.isArray(x.trips) ? x.trips : []).filter(t => Array.isArray(t) && /^[0-9a-f]{8}$/.test(t[0]) && /^[A-Z0-9]{8}$/.test(t[1])).slice(0, 60), has = new Set(trips.map(t => t[0])), look = x.look || {}, name = text(x.name, 20) ? x.name : '';
  const stamps = Object.entries(x.stamps && typeof x.stamps === 'object' ? x.stamps : {}).filter(([id, b]) => /^[0-9a-f]{8}$/.test(id) && b && text(b.t, 80) && DAY.test(b.s) && DAY.test(b.e) && zone(b.tz) && num(b.km) && Array.isArray(b.list)).map(([id, b]) => [id, { t: b.t, s: b.s, e: b.e, tz: b.tz, km: b.km, list: b.list.filter(k => Array.isArray(k) && DAY.test(k[0]) && text(k[1], 80) && /^[a-z]{2,12}$/.test(k[2]) && num(k[3]) && (k[4] == null || num(k[4])) && (k[5] == null || num(k[5]))).slice(0, 200).map(k => k.slice(0, 6)) }]);
  const n = stamps.reduce((a, [, b]) => a + b.list.length, 0), yes = h('button.btn.big.solid', { type: 'button', onclick: put }, '搬進來');
  async function put() {
    if (yes.disabled) return; yes.disabled = true; let got = 0; yes.textContent = '搬家中…';
    for (const [id, code] of trips) try { await T.open(id, code); got++; } catch { /* 主揪刪掉的，或現在沒網路 */ }
    for (const [k, all] of [['pet', R.PETS], ['bike', R.BIKES], ['paint', R.PAINTS], ['style', R.STYLES]]) if (typeof look[k] === 'string' && Object.hasOwn(all, look[k])) store.set(k, look[k]);
    if (look.pipes && typeof look.pipes === 'object') { R.pick({ pipes: look.pipes }); store.set('pipes', R.allPipes()); }
    if (look.boxes && typeof look.boxes === 'object') { R.pick({ boxes: look.boxes }); store.set('boxes', R.allBoxes()); }
    if (name && !P.myName()) P.setName(name);
    const book = store.get('stamps', {}); for (const [id, b] of stamps) { const old = book[id]; if (!old) book[id] = b; else for (const k of b.list) if (!old.list.some(o => o[0] === k[0] && o[1] === k[1])) old.list.push(k); } store.set('stamps', book);
    for (const [id, l] of Object.entries(x.checks && typeof x.checks === 'object' ? x.checks : {})) if (has.has(id) && Array.isArray(l)) { const v = store.get(`check.${id}`, {}); for (const s of l.slice(0, 200)) if (text(s, 200)) v[s] = true; store.set(`check.${id}`, v); }
    store.set('hello', trips.length && !got ? '行程沒搬到，連上網路再搬一次' : `搬好了，${got} 個行程都在這裡`); history.replaceState(history.state, '', location.pathname + location.search); location.reload();
  }
  sheet('把行程搬進來', [h('div.ballhi', null, R.face(92, 'happy')), h('p.about', null, `要把瀏覽器裡的 ${[`${trips.length} 個行程`, name || look.pet ? '名字和造型' : null, n ? `${n} 枚護照章` : null].filter(Boolean).join('、')}搬進來嗎？`), yes, h('button.btn.big', { type: 'button', onclick: close }, '不要')]);
}
const zone = z => { try { return text(z, 40) && !!new Intl.DateTimeFormat('en', { timeZone: z }); } catch { return false; } };
