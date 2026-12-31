// 路線記錄的入口：行程頁和首頁的開關、上方的記錄中標誌。本體第一次打開才載入
import { h, icon, store, toast, simulated, hm, now } from './util.js';
import * as A from './art.js';
import { sheet, close, isOpen } from './sheet.js';
import * as N from './native.js';

let T = null, F = null, env = () => ({}), act = {}, cards = [];
const K = k => (simulated() ? k + '.try' : k), { round, floor, max } = Math;
export const init = (data, actions) => { env = data; act = actions; };
export const on = () => !!T?.state();
export const rides = () => store.get(K('rides'), []);
const engine = async () => { if (!T) { const [t, f] = await Promise.all([import('./more/trail.js'), import(N.on ? './more/ball.js' : './more/float.js')]); T = t; F = f; T.hear(draw); T.hear(lost); T.hear(done); F.hear(turned); } return T; };
export const float = () => F;   // 切出去怎麼繼續記：瀏覽器版是小視窗，安裝版是小球
if (N.on) N.onLeave(url => engine().then(() => F.out(url, begin)).catch(() => N.leave(url)));
export const clock = ms => { const s = max(0, floor(ms / 1000)), p = n => String(n).padStart(2, '0'); return s < 3600 ? `${p(floor(s / 60))}:${p(s % 60)}` : `${floor(s / 3600)}:${p(floor(s / 60) % 60)}:${p(s % 60)}`; };
export const kms = km => (km < 99.95 ? km.toFixed(1) : round(km).toLocaleString());
const guard = (b, fn) => async () => { if (b.classList.contains('busy')) return; b.classList.add('busy'); try { await fn(); } catch (e) { toast(e.message === 'busy' ? '另一個視窗正在記錄，先把那個關掉' : navigator.onLine === false ? '第一次打開要有網路' : '這支手機打不開這個功能'); } finally { b.classList.remove('busy'); } };

/* ---------- 開始、結束 ---------- */
export async function begin(quiet) {   // quiet：按導航順便開的，不用再說明
  const c = env(true), t = await engine(), tip = N.on ? 'rec.tip3' : 'rec.tip2'; if (t.state()) return; await t.start(c); act.started?.(); navigator.vibrate?.(40);
  if (N.on) { if (!(await allowed())) return; await N.ask('note'); } if (quiet) return;
  if (store.get(tip, 0)) { F.arm(); return toast(F.can ? '開始記錄了，可以切去導航' : '開始記錄了，3275 要開在畫面上'); } store.set(tip, 1);
  sheet('開始記錄了', [F.can ? F.guide() : h('ul.fine.tips', null, h('li', null, h('b', null, '3275 要開在畫面上。'), '切去別的 APP 或關掉螢幕，手機就會停止定位。回來會自動接上，中間那段照行程路線補。'), h('li', null, h('b', null, '一邊導航一邊記：'), '先開導航，再切回 3275 留在前面，聽導航的聲音就好。'), h('li', null, h('b', null, '記錄和照片只存在這支手機，'), '不會傳出去。首頁的「騎過的路」可以備份。')), h('button.btn.big.solid', { type: 'button', onclick: close }, '知道了')], null, () => F.arm());   // 關掉說明的那一下，順便準備好小視窗
}
// 安裝版：沒給定位權限、手機定位沒開，就給一個按鈕直接去打開
async function allowed() {
  if (!(await N.ask('gps'))) { toast('沒有定位權限，記不到路線', { label: '去打開', ms: 20000, fn: () => N.ask('app').then(() => T.again()) }); return false; }
  if (!N.state().loc) toast('手機的定位沒開', { label: '去打開', ms: 20000, fn: () => N.ask('loc').then(() => T.again()) }); return true;
}
export function finish() {
  const m = T?.state(); if (!m) return; let going = false;
  const go = async () => { if (going) return; going = true; try { const id = await T.stop(); close(); act.ended?.(); id ? await show(id, true) : toast('還沒騎就關了，這次沒有存'); } catch { going = false; toast('存的時候出錯了，再按一次'); } }; if (m.km < .05 && !m.shots) return go();
  sheet('騎完了嗎？', [h('p.about', null, [`${kms(m.km)} 公里`, clock(T.lasted(m)), m.shots ? `${m.shots} 張照片` : null].filter(Boolean).join('・')), h('button.btn.big.solid', { type: 'button', onclick: go }, '結束，存起來'), m.paused ? null : h('button.btn.big', { type: 'button', onclick: () => { close(); T.pause(); } }, '先暫停，等一下再騎'), h('button.btn.big', { type: 'button', onclick: close }, '還沒，繼續記')]);
}
export const show = async (id, fresh) => (await import('./more/rides.js')).show(id, { fresh });
export const book = async trip => (await import('./more/rides.js')).open(trip);
export const screen = async () => { await engine(); F.arm(); await (await import('./more/live.js')).open({ finish, env }); };
export const shoot = async () => { await engine(); await (await import('./more/live.js')).shoot(); };
// 別的功能拍的照片（跟車合照）也放進這一趟
export const photo = async blob => { if (!on()) return; const { blob: b, ...p } = await T.shrink(blob); await T.shot(b, 'pic', p); };
// 做 3D 影片：這個行程有騎過的記錄就問要照哪一條路，沒有就照行程路線
export async function film(trip, plain) {
  const l = rides().filter(r => r.trip?.id === trip.id && r.km > 1); if (!l.length) return plain(); const km = round(l.reduce((a, r) => a + r.km, 0)).toLocaleString(), n = l.reduce((a, r) => a + (r.n || 0), 0);
  const pick = (pic, name, sub, fn, cls = '') => { const b = h(`button.film3${cls}`, { type: 'button' }, A.pic(pic, 36), h('span', null, name, h('small', null, sub))); b.addEventListener('click', guard(b, async () => { close(); await fn(); })); return b; };
  sheet('做 3D 影片', [h('p.about', null, '要照哪一條路做？'), pick('trail', '照 GPS 記錄', `真的騎過的路，${km} 公里${n ? `，${n} 張照片會跳出來` : ''}`, async () => (await import('./more/rides.js')).movie(l.map(r => r.id).reverse())), pick('map', '照行程路線', '從第一站飛到最後一站', plain, '.alt')]);
}
export const tie = () => { if (on()) T.tie(env()); };
export async function resume() {   // 上次記到一半 APP 被關掉：接著記
  if (on()) return; if (!store.get(K('rec'), null)) { if (N.on && !simulated() && N.state().mode) N.rec('off'); return; } try { const x = await (await engine()).wake(env()); if (x?.on) { act.started?.(); if (N.tapped) screen().catch(() => {}); toast(T.state()?.paused ? '上次的路線記錄還在暫停中' : '接著記錄剛才的路線'); } else if (x?.id) toast('上次的記錄幫你存好了', { label: '看', fn: () => show(x.id).catch(() => {}), ms: 9000 }); } catch { /* 下次打開再試 */ }
}
let asked = '';   // 行程當天騎起來了還沒開記錄：提醒一次
export function nudge(v, day) { if (on() || !(v > 6) || asked === day || store.get(K('rec.ask'), '') === day || store.get(K('rec'), null)) return; asked = day; store.set(K('rec.ask'), day); toast('出發了！要記錄今天騎的路嗎？', { label: '開始記', fn: () => begin().catch(() => {}), ms: 15000 }); }

document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (on() && !N.on) away = now(); const b = T?.trouble(); if (N.on ? (b === 'denied' && N.state().gps) || (b === 'off' && N.state().loc) : b === 'denied') T.again(); done(); });   // 去設定打開權限回來，自動再試一次
// 從小視窗回來就打開大畫面，拍照鈕在手邊
const turned = what => { if (what === 'back' && on() && !isOpen() && !document.body.classList.contains('covered')) screen().catch(() => {}); draw(); };
const done = () => { const id = store.get('rec.done', ''); if (!id || document.hidden) return; store.del('rec.done'); toast('六小時沒動，幫你把這趟存好了', { label: '看', fn: () => show(id).catch(() => {}), ms: 15000 }); };
let away = 0;   // 切出去又回來的時間：等第一次定位，中間有漏掉就講一聲
const lost = m => { if (!away || !m || m.seen < away) return; away = 0; const x = m.lost; if (x?.t === m.seen && x.km > .3) toast(`剛才切出去，${kms(x.km)} 公里沒記到，${x.f === 2 ? '已經照路線補上' : '先用直線接起來'}`, F.can ? { label: '怎麼不會停', fn: F.help, ms: 12000 } : null); };

/* ---------- 現在的狀況 ---------- */
export function word() {   // [字, 要不要提醒]
  const m = T.state(), b = T.trouble(), still = now() - m.go;
  if (b === 'denied') return ['沒有定位權限，請到手機設定打開', 1]; if (b === 'off') return ['手機的定位沒開，打開才會記', 1]; if (b === 'none') return ['這支手機的瀏覽器不支援定位', 1]; if (b === 'full') return ['手機空間滿了，存不進去', 1]; if (m.paused) return ['暫停中', 0];
  if (!m.n) return [m.acc ? `訊號還不準（差 ${round(m.acc)} 公尺），到空曠處就會開始` : '等手機定位…', 0]; if (Date.now() - m.at > 15000) return ['收不到定位，訊號回來會接上', 1];
  if (F?.got() > .1) return [`${N.on ? '切出去' : '小視窗'}時記了 ${kms(F.got())} 公里`, 0]; if (F?.can && !F.ready()) return ['點一下畫面，切出去才會繼續記', 0];
  return [still > 12e5 ? `停了 ${round(still / 6e4)} 分鐘，休息可以先暫停` : `${hm(m.tz, m.t0)} 開始記${m.shots ? `・${m.shots} 張照片` : ''}`, 0];
}
export function draw() { cards = cards.filter(c => c.el.isConnected || Date.now() - c.at < 5000); for (const c of cards) c.paint(); }
export function row() {   // 開關；開著就顯示騎了多少
  const n = {}, cell = (k, name) => h('div', null, n[k] = h('b.t', null, '–'), h('small', null, name)), title = h('b'), sub = h('small'), sw = h('button.recsw', { type: 'button', role: 'switch' }, h('span.recpic', null, A.pic('trail', 38)), h('span', null, title, sub), h('i.sw'));
  const cam = h('button', { type: 'button' }, A.pic('cam', 28), '拍照'), hold = h('button', { type: 'button' }), big = h('button', { type: 'button' }), more = h('div.recmore', null, h('div.recnums', { onclick: () => big.dataset.end || big.click() }, cell('km', '公里'), cell('ms', '時間'), cell('top', '最高時速'), cell('alt', '海拔（公尺）')), h('div.recacts', null, cam, hold, big)), el = h('section.rec', { 'aria-label': '路線記錄' }, sw, more); let was = null;
  sw.addEventListener('click', guard(sw, async () => { on() ? finish() : await begin(); })); cam.addEventListener('click', guard(cam, shoot)); big.addEventListener('click', guard(big, () => (big.dataset.end ? finish() : screen()))); hold.addEventListener('click', () => { const m = T?.state(); if (m) if (!m.paused) return T.pause(); T.go(env(true).ok); F.arm(); });
  const paint = () => {
    const m = T?.state(), live = !!m; el.classList.toggle('on', live); el.classList.toggle('held', !!m?.paused); sw.setAttribute('aria-checked', String(live)); more.hidden = !live;
    if (!live) { title.textContent = '路線記錄'; sub.textContent = '打開就照 GPS 記下騎過的路，也能拍照'; sub.className = ''; was = null; return; }
    const [w, bad] = word(); title.replaceChildren(h('i.recdot'), m.paused ? '暫停了' : '記錄中'); sub.textContent = m.paused ? `${hm(m.tz, m.since)} 開始休息，時間和路線都先不算` : w; sub.className = bad ? 'bad' : ''; n.km.textContent = kms(m.km); n.ms.textContent = clock(T.lasted(m)); n.top.textContent = round(m.top.v * 3.6) || '–'; n.alt.textContent = m.alt == null ? '–' : m.alt.toLocaleString();
    if (was !== m.paused) { was = m.paused; hold.replaceChildren(icon(was ? 'play' : 'pause', 28), was ? '繼續' : '暫停'); big.dataset.end = was ? '1' : ''; big.replaceChildren(was ? icon('stop', 28) : A.pic('map', 28), was ? '結束' : '大畫面'); }
  };
  cards.push({ el, paint, at: Date.now() }); paint(); return el;
}
export function chip() {   // 上方標題列：在哪一頁都看得到還在記
  const km = h('b.t'), el = h('button.recchip', { type: 'button', 'aria-label': '路線記錄中，打開大畫面' }, h('i.recdot'), km); el.addEventListener('click', guard(el, screen)); const paint = () => { const m = T?.state(); el.hidden = !m; if (m) { km.textContent = kms(m.km); el.classList.toggle('held', m.paused); } }; cards.push({ el, paint, at: Date.now() }); paint(); return el;
}
export function shelf(trip) {   // 「騎過的路」那一列；trip：只看這一趟的
  const mine = () => rides().filter(r => !trip || r.trip?.id === trip.id), n = h('span'), b = h('button.tolog', { type: 'button' }, A.pic('trail', 32), h('b', null, trip ? '這趟騎的記錄' : '騎過的路'), n, icon('go', 22)), paint = () => { const l = mine(); b.hidden = !l.length && (!!trip || !N.on); n.textContent = !l.length ? '放進備份' : `${trip && l.length < 2 ? '' : `${l.length} 趟・`}${round(l.reduce((a, r) => a + r.km, 0)).toLocaleString()} 公里`; };
  b.addEventListener('click', guard(b, () => { const l = mine(); return trip && l.length === 1 ? show(l[0].id) : book(trip); })); cards.push({ el: b, paint, at: Date.now() }); paint(); return b;
}
