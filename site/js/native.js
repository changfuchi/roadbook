// Android 安裝版：外面那層程式（window.Rb3275）管定位、小球、通知、說話、存檔，這裡把它接成瀏覽器原本的樣子。
// 一般瀏覽器打開時什麼都不做。這個檔要第一個載入，後面的程式才會用到換好的功能
import { h, icon, store, toast } from './util.js';
import { sheet, redraw, close } from './sheet.js';

const B = window.Rb3275, MAPS = 'https://www.google.com/maps/', root = document.documentElement;
export const on = !!B;
export const phone = !on && /Android/.test(navigator.userAgent);   // 用瀏覽器開的 Android 手機：可以裝安裝版
export const NEW = 3;   // 最新的安裝版是第幾版。比手機裡的新就更新
export const state = () => { try { return JSON.parse(B.state()); } catch { return {}; } };
let live = false;   // 背景服務開著：切出去也收得到定位
export let tapped = false;   // 這次是點小球打開的
export const away = () => document.hidden && !live;   // 真的離開了：畫面看不到，背景也沒在跑
const ears = new Map(), tell = (what, x) => { for (const f of ears.get(what) || []) f(x); };
export const hear = (what, fn) => { if (!ears.has(what)) ears.set(what, new Set()); ears.get(what).add(fn); return () => ears.get(what).delete(fn); };

/* ---------- 定位和記錄 ---------- */
const subs = new Map(); let ids = 0, last = null, asks = new Map(), queue = Promise.resolve();
const point = f => ({ timestamp: f[0], coords: { latitude: f[1], longitude: f[2], altitude: f[3], accuracy: f[4], altitudeAccuracy: f[5], heading: f[6], speed: f[7], lean: f[8] } });
export const rec = what => B.rec(what);   // new 新的一趟、on 接著記、hold 暫停、off 結束
export const since = t => JSON.parse(B.since(t)).map(point);   // 手機幫忙記著的點，一次最多 3000 個
export function ask(kind) {   // 要權限，一次問一個。回傳有沒有拿到。app 只是打開「應用程式資訊」
  if (kind !== 'app' && state()[kind]) return Promise.resolve(true); if (asks.has(kind)) return asks.get(kind);
  const p = queue.then(() => new Promise(ok => { const off = hear('ask', x => { if (x.kind !== kind) return; off(); asks.delete(kind); ok(x.ok); }); B.ask(kind); })); asks.set(kind, p); queue = p.catch(() => {}); return p;
}
const geo = {
  watchPosition(ok, no) {
    const i = ++ids; subs.set(i, ok); B.gps(true); ask('gps').then(y => { if (!subs.has(i)) return; if (!y) { subs.delete(i); no?.({ code: 1, message: 'denied' }); } else if (!state().loc) no?.({ code: 2, message: 'off' }); else if (last && Date.now() - last.timestamp < 5000) ok(last); }); return i;
  },
  clearWatch(i) { subs.delete(i); if (!subs.size) B.gps(false); },
  getCurrentPosition(ok, no, o = {}) {
    if (last && Date.now() - last.timestamp <= Math.max(o.maximumAge || 0, 1500)) return void setTimeout(ok, 0, last);
    let i = 0; const end = (fn, x) => { clearTimeout(late); geo.clearWatch(i); fn?.(x); }, late = setTimeout(() => end(no, { code: 3, message: 'timeout' }), o.timeout || 30000); i = geo.watchPosition(p => end(ok, p), e => end(no, e));
  },
};

/* ---------- 說話、聽寫 ---------- */
const saying = new Map(); let uid = 0;
class Utterance { constructor(text = '') { Object.assign(this, { text, lang: 'zh-TW', volume: 1, rate: 1, pitch: 1, voice: null }); } }
const speech = {
  getVoices: () => [{ name: '3275', lang: 'zh-TW', default: true, localService: true, voiceURI: '3275' }], addEventListener() {}, removeEventListener() {}, pause() {}, resume() {}, pending: false, paused: false, get speaking() { return saying.size > 0; },
  speak(u) { if (!u.volume || !u.text.trim()) return void setTimeout(() => u.onend?.()); const k = 'u' + ++uid; saying.set(k, u); B.say(u.text, k); }, cancel() { B.hush(); },
};
let ear = null;   // 同一時間只有一個在聽
class Recognition {
  start() { if (ear) throw new DOMException('busy', 'InvalidStateError'); ear = this; this.said = ''; B.listen(this.lang || 'zh-TW'); }
  stop() { if (ear === this) B.enough(); }
  abort() { if (ear !== this) return; ear = null; B.deaf(); setTimeout(() => this.onend?.()); }
}
function listen(x) {
  const r = ear; if (!r) return; if (x.on) return r.onstart?.(); if (x.err) { ear = null; r.onerror?.({ error: x.err }); return r.onend?.(); }
  if (x.text || x.done) { r.said = x.text || r.said; if (r.said && (x.done || r.interimResults)) r.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: r.said, confidence: 1 }], { isFinal: !!x.done })] }); } if (x.done) { ear = null; r.onend?.(); }
}

/* ---------- 分享、存檔、螢幕、剪貼簿 ---------- */
const text64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function send(blob, name) { const id = B.file(name || '3275'), n = 15e5; if (!id) throw new Error('full'); for (let i = 0; i < blob.size; i += n) if (!B.add(id, await text64(blob.slice(i, i + n)))) throw new Error('full'); return id; }
const share = async ({ files = [], text = '', title = '', url = '' } = {}) => { const l = []; for (const f of files) l.push(await send(f, f.name)); B.share(l.join(), [text, url].filter(Boolean).join('\n'), title); };
const full = () => toast('存不進去，手機空間可能滿了');
class Lock extends EventTarget {   // 螢幕保持亮著；切出去就自動放掉，跟瀏覽器一樣
  static all = new Set(); type = 'screen'; released = false; onrelease = null; constructor() { super(); Lock.all.add(this); B.awake(true); }
  async release() { if (this.released) return; this.released = true; Lock.all.delete(this); if (!Lock.all.size) B.awake(false); const e = new Event('release'); this.onrelease?.(e); this.dispatchEvent(e); }
}

/* ---------- 切去導航：畫面縮成小球 ---------- */
let going = 0;
export const spot = () => { const s = state(); return [s.x ?? innerWidth - 40, s.y ?? innerHeight * .4]; };
let due = null;   // 剛從手機設定頁回來，畫面還沒亮：等亮了再縮，不然會被「回來了」那一步取消掉
const seen = () => { const go = due; due = null; if (go) setTimeout(shrink, 150, go); };
function shrink(then) {   // 整個畫面收成一個圓，收到小球要出現的地方
  if (going) return; if (document.hidden) { if (!due) setTimeout(() => { const go = due; due = null; go?.(); }, 3000); due = then; return; } const [x, y] = spot(); root.style.setProperty('--bx', `${x}px`); root.style.setProperty('--by', `${y + scrollY}px`); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (!calm) root.classList.add('toball');
  going = setTimeout(() => { then(); going = setTimeout(grow, 2500); }, calm ? 0 : 260); navigator.vibrate?.(30);
}
function grow() { clearTimeout(going); going = 0; root.classList.remove('toball'); }
export const leave = url => (state().ball ? shrink(() => B.leave(url)) : B.leave(url));
export const isNav = url => /\/maps\/(dir\/|@)/.test(url);   // 導航才跳小球，只是看地點的地圖就不用
let steer = null; export const onLeave = fn => { steer = fn; };   // 按導航時要先問的事（記不記錄、開權限）交給 rec.js

if (on) {
  const put = (o, k, value) => Object.defineProperty(o, k, { value, configurable: true, writable: true }); put(navigator, 'geolocation', geo); put(window, 'speechSynthesis', speech); put(window, 'SpeechSynthesisUtterance', Utterance); put(window, 'SpeechRecognition', Recognition); put(window, 'webkitSpeechRecognition', Recognition);
  put(navigator, 'share', share); put(navigator, 'canShare', o => !o?.files || o.files.length > 0); put(navigator, 'wakeLock', { request: async () => new Lock() }); put(navigator, 'clipboard', { writeText: async t => B.copy(String(t)) });
  root.classList.add('native'); const s0 = state(); live = !!s0.live; tapped = !!s0.tap; try { const f = B.last(); if (f) last = point(JSON.parse(f)); } catch { /* 還沒定位過 */ }
  window.__rb3275 = (what, x) => {
    if (what === 'fix') { last = point(x); for (const f of [...subs.values()]) f(last); } else if (what === 'live') live = !!x; else if (what === 'said') { const u = saying.get(x); saying.delete(x); u?.onend?.(); } else if (what === 'ear') listen(x); else if (what === 'saved' && !x) full(); else if (what === 'update' && !x) toast('安裝檔沒更新成功，下次打開再試'); else if (what === 'left') { grow(); toast('打不開地圖，手機要裝 Google 地圖或瀏覽器'); } tell(what, x);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { for (const l of [...Lock.all]) l.release(); } else { grow(); live = !!state().live; seen(); } });
  addEventListener('click', e => {   // 存檔：瀏覽器的「下載」在這裡沒有作用，改交給手機存
    const a = e.target.closest?.('a[download]'); if (!a?.href.startsWith('blob:')) return; e.preventDefault(); e.stopImmediatePropagation(); const name = a.download; fetch(a.href).then(r => r.blob()).then(b => send(b, name)).then(id => B.save(id)).catch(full);
  }, true);
  addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented || !a.href.startsWith(MAPS)) return; e.preventDefault(); steer ? steer(a.href) : isNav(a.href) ? leave(a.href) : B.open(a.href); });
}
export const open = url => B.open(url);
export const gift = () => (on ? B.gift() : '');   // 從瀏覽器搬過來的行程

/* ---------- 小球的樣子、權限 ---------- */
// 跟手機上畫的一樣（Ball.java）。kind：1 記錄中、2 暫停、0 只看時速
export function ball(size = 78, kind = 1, num = '62') {
  const el = h('i.ball', { style: { width: size + 'px', height: size + 'px' }, 'aria-hidden': 'true' }), t = (s, y, px, fill, w = 600, x = 42) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${px}" font-weight="${w}" fill="${fill}">${s}</text>`;
  el.innerHTML = `<svg viewBox="0 0 84 84"><circle cx="42" cy="45.6" r="38.800" fill="#000" opacity=".19"/>${kind === 1 ? '<circle class="bglow" cx="42" cy="42" r="41" fill="#F0281C" opacity=".33"/>' : ''}<circle cx="42" cy="42" r="37" fill="${['#fff', '#F0281C', '#FFC93C'][kind]}"/><circle cx="42" cy="42" r="30.800" fill="${kind ? '#fff' : '#22303D'}"/><circle cx="42" cy="42" r="29.200" fill="#101A33"/>${kind === 2 ? `<path d="M36 30v13M48 30v13" stroke="#FFC93C" stroke-width="6.400" stroke-linecap="round"/>${t('暫停中', 60.5, 11.5, '#fff', 800)}` : `${kind ? `<circle class="bdot" cx="31" cy="23.800" r="3.300" fill="#F0281C"/>${t('REC', 27.4, 10, '#FF7A70', 600, 45.5)}` : ''}${t(num, kind ? 53.500 : 50.5, 32, '#fff')}${t('km/h', 64, 11, '#C6D3EE')}`}</svg>`; return el;
}
const SIZES = [[.75, '小'], [1, '中'], [1.3, '大']];
const ROWS = [['gps', '定位', '沒開就不能記錄，也沒有時速'], ['ball', '顯示在其他應用程式上層', '沒開就沒有小球，路線還是會記'], ['note', '通知', '記錄時通知欄會顯示，點一下就回來'], ['power', '電池用量「不受限制」', '有些手機會關掉背景的 APP，設了才不會斷'], ['link', '點行程連結直接開 3275', '進去按「新增連結」，勾 changfuchi.github.io'], ['inst', '安裝檔自動更新', '小球有新版時，等你沒在用就自己換好']];
export function settings() {   // 小球大小、權限開了沒
  const box = h('div');
  const draw = () => {
    const s = state(), now = SIZES.reduce((a, b) => (Math.abs(b[0] - s.size) < Math.abs(a[0] - s.size) ? b : a))[0];
    box.replaceChildren(h('div.balls', { role: 'group', 'aria-label': '小球大小' }, SIZES.map(([k, name]) => h('button', { type: 'button', 'aria-pressed': String(k === now), onclick: () => { B.size(k); draw(); } }, ball(78 * k), h('b', null, name)))),
      h('ul.perms', null, ROWS.filter(r => (r[0] !== 'link' || s.sdk >= 31) && s[r[0]] != null).map(([k, name, why]) => h('li', null, h('div', null, h('b', null, name), h('small', null, why)), s[k] ? h('span', null, '✓ 開了') : h('button.btn', { type: 'button', onclick: () => ask(k).then(() => { draw(); if (k === 'inst') fresh(); }) }, k === 'power' || k === 'link' ? '去設定' : '打開')))), s.ball ? '' : stuck());
  };
  sheet('小球和權限', [box, h('p.note', null, `安裝版第 ${B.v()} 版。行程和畫面會自己更新，不用重裝。`)], draw);
}
// Android 13 起，不是從商店裝的 APP 要多按一步，「顯示在其他應用程式上層」才打得開
export const stuck = () => h('p.note', null, '開關是灰的，或跳出「受限制的設定」：到', h('button.lnk', { type: 'button', onclick: () => ask('app').then(redraw) }, '應用程式資訊'), '，點右上角「⋮」→「允許受限制的設定」，再回來打開。');
// 首頁、準備頁的那一列：安裝版是小球設定，用瀏覽器開的 Android 手機是下載
export const row = () => (on || phone ? h('button.tolog', { type: 'button', onclick: () => (on ? settings() : import('./more/apk.js').then(m => m.open(), () => toast('第一次打開要有網路'))) }, ball(38), h('b', null, on ? '小球和權限' : 'Android 版'), h('span', null, on ? null : '關螢幕也能記'), icon('go', 22)) : null);
/* ---------- 安裝檔更新 ---------- */
// 第 2 版起會自己更新：先抓好，等沒人在用、也沒在記錄時才換上去，要使用者先准許一次。還沒准許、或這支手機每次都要按，才跳出來提醒
export function fresh() {
  if (!on) return; const v = B.v(), was = store.get('apk', v), s = state(); store.set('apk', v); if (was < v) toast(`3275 更新到第 ${v} 版了`);
  if (v >= NEW) { store.del('apkwait'); if (B.update && !s.inst && !store.get('apkask', 0)) { store.set('apkask', 1); toast('安裝檔可以自動更新了', { label: '打開', fn: allow, ms: 15000 }); } return; }
  if (s.inst && !s.upask && s.sdk >= 31) { B.update(NEW, false); const t = store.get('apkwait', 0) || Date.now(); store.set('apkwait', t); if (Date.now() - t < 2 * 864e5) return; }   // 兩天了還沒換好，才請他按
  toast('3275 安裝版有新的', { label: '更新', fn: update, ms: 15000 });
}
function update() {
  if (!B.update) return B.open(new URL('3275.apk', document.baseURI).href);   // 第 1 版還不會自己裝，用瀏覽器下載
  const s = state(); if (s.mode) return toast('先結束記錄，再按更新'); if (!s.inst) return allow(); toast(s.ball ? '更新中，幾秒後會自己重開' : '更新中，裝好再打開 3275'); B.update(NEW, true);
}
const allow = () => sheet('安裝檔自動更新', [h('p.about', null, '小球有新版時，3275 會等你沒在用的時候自己換好，記錄和照片都會留著。'), h('p.note', null, '手機要你先准許一次：把 3275 的「允許這個來源」打開，再按返回。'),
  h('button.btn.big.solid', { type: 'button', onclick: () => ask('inst').then(y => { close(); if (y) B.v() < NEW ? update() : toast('好了，以後會自己更新'); }) }, '去打開')]);
