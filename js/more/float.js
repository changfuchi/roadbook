// 切去導航也繼續記：記錄時整頁開全螢幕，最底下墊一個一直在播的小影片（上面畫著公里數）。
// 這時候離開 3275，Android 的瀏覽器會把 APP 縮成浮動小視窗、只留那個影片。頁面還算開著，定位就不會停。iPhone 沒有這個功能
import { h, icon, store } from '../util.js';
import { faceUrl } from '../rider.js';
import { sheet, close } from '../sheet.js';
import { clock, kms } from '../rec.js';
import { load, font, fonts, INK } from './pen.js';
import * as T from './trail.js';

// 小視窗多大是 Android 照影片的形狀算的，最窄 108dp。做成直的細長條、照手機寬度算出剛好那麼窄的比例，貼在旁邊才不會蓋住導航中間的路
const W = 360, H = Math.round(W * Math.min(2.2, Math.max(1.8, (Math.min(screen.width, screen.height) - 32) * .6 / 108))), MAPS = 'https://www.google.com/maps/', root = document.documentElement;
export const can = /Android/.test(navigator.userAgent) && !!document.fullscreenEnabled && !!HTMLCanvasElement.prototype.captureStream;
let v = null, g = null, face = null, small = false, from = 0, back = null, top = 0; const ears = new Set(), tell = what => { for (const f of ears) f(what); };
export const hear = fn => { ears.add(fn); return () => ears.delete(fn); };   // small：縮小了；back：回來了；look：全螢幕開或關
export const ready = () => !!v && !v.paused && !!document.fullscreenElement?.contains(v);   // 現在離開會不會縮成小視窗
export const got = () => (back && Date.now() - back.at < 8000 ? back.km : 0);   // 剛從小視窗回來：那段時間記了幾公里

export function arm() {   // 要在手指點下去的當下叫，瀏覽器才准開全螢幕
  const m = T.state(); if (!can || !m || m.paused) return; if (!v) stage(); v.play().catch(() => {});
  if (!document.fullscreenElement) root.requestFullscreen({ navigationUI: 'show' }).catch(() => {});   // 手機下面那排按鍵要留著，才好切出去
}
function stage() {
  const c = h('canvas', { width: W, height: H }); g = c.getContext('2d'); paint(); v = h('video.floatv', { muted: true, playsInline: true, 'aria-hidden': 'true' }); v.srcObject = c.captureStream(); root.classList.add('floats'); document.body.append(v);
  fonts('記錄中收不到定位公里時速海拔').then(paint); load(faceUrl()).then(i => { face = i; paint(); });
}
function drop() {
  if (!v) return; v.srcObject.getTracks().forEach(t => t.stop()); v.remove(); v = g = face = back = null; small = false; root.classList.remove('floats'); if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
}
function paint() {   // 小視窗大約只有畫布的三成大，字要夠粗夠大
  const m = T.state(); if (!g || !m) return; const lost = T.trouble() || Date.now() - m.at > 15000, mid = W / 2, y = k => 100 + (H - 100) * k;
  const word = (s, x, y, px, ink, w = 800, side = 'center', room = W - 30) => { g.font = font(w, px, 1); const k = Math.min(1, room / g.measureText(s).width); if (k < 1) g.font = font(w, px * k, 1); g.textAlign = side; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(s, x, y); };
  g.fillStyle = '#101A33'; g.fillRect(0, 0, W, H); g.fillStyle = lost ? '#E5392B' : '#FFC93C'; g.fillRect(0, 0, W, 100);
  if (lost) word('收不到定位', mid, 53, 62, '#fff'); else { g.beginPath(); g.arc(80, 50, Math.floor(Date.now() / 1000) % 2 ? 20 : 15, 0, 7); g.fillStyle = '#E5392B'; g.fill(); word('記錄中', 112, 53, 62, INK, 800, 'left'); }
  if (face) { const h = 150 * face.naturalHeight / face.naturalWidth; g.drawImage(face, mid - 75, y(.17) - h / 2, 150, h); }
  word(kms(m.km), mid, y(.435), 146, '#fff', 600); word('公里', mid, y(.595), 50, '#fff');
  const row = (tag, n, k) => { word(tag, 26, y(k), 48, '#C6D3EE', 700, 'left'); word(n, W - 26, y(k) - 2, 74, '#fff', 600, 'right', 200); }; row('時速', m.v == null || lost ? '–' : `${Math.round(m.v * 3.6)}`, .755); row('海拔', m.alt == null ? '–' : m.alt.toLocaleString(), .905);
}

/* ---------- 縮小、回來 ---------- */
// 縮成小視窗時，瀏覽器會把影片疊到最上層、其他全部藏起來，看影片的層數就知道
function check() {
  const s = !!v && getComputedStyle(v).zIndex > 1e6; if (s === small) return; small = s; const km = T.state()?.km ?? 0;
  if (s) { store.set('float.ok', 1); from = km; back = null; } else { back = { km: km - from, at: Date.now() }; scrollTo(0, top); } tell(s ? 'small' : 'back');
}
if (can) {
  T.hear(m => { if (!v) return; if (!m) return drop(); if (m.paused !== v.paused) m.paused ? v.pause() : v.play().catch(() => {}); check(); if (!small) top = scrollY; paint(); });
  addEventListener('resize', check); new ResizeObserver(check).observe(document.getElementById('app')); document.addEventListener('fullscreenchange', () => tell('look'));
  // 記錄中不管點哪裡：全螢幕被關掉了就順手開回來；Google 地圖的連結換個方式開，不然瀏覽器會先關掉全螢幕，就縮不成小視窗
  addEventListener('click', e => {
    const m = T.state(), a = e.target.closest?.('a[href]'); if (!m || m.paused || e.defaultPrevented) return;
    if (a) { if (a.href.startsWith(MAPS)) { e.preventDefault(); ready() ? go(a.href) : ask(a.href); } return; }
    if (!document.fullscreenElement && !e.target.closest('input,select,textarea,label,video,.dlg,.sayit,.full:not(.logs,.dash)')) arm();
  });
}
const go = url => { location.href = `intent://${url.slice(8)}#Intent;scheme=https;package=com.google.android.apps.maps;end`; };
function ask(url) {
  arm(); sheet('切去導航', [scene(), h('p.about', null, '3275 會縮成小視窗繼續記。要拍照，點小視窗、按放大就回來。'), h('button.btn.big.solid', { type: 'button', onclick: () => { close(); go(url); } }, icon('nav', 22), '開 Google 地圖')]);
}

/* ---------- 說明 ---------- */
export const guide = () => [scene(), h('ol.fsteps', null,
  h('li', null, h('b', null, '按「導航」，'), '或是回手機主畫面，開別的導航 APP。'),
  h('li', null, h('b', null, '3275 會縮成小視窗，繼續記。'), '擋到地圖可以拖開，或往螢幕邊推進去收起來。不要按 X，按了會停。'),
  h('li', null, h('b', null, '要拍照，點小視窗、按放大，'), '回到 3275 按「拍照」。')), h('ul.fine', null,
  h('li', null, '螢幕要亮著。關掉螢幕會停，回來自動接上，中間那段照行程路線補。'),
  h('li', null, '切出去沒看到小視窗：到手機的「設定 → 應用程式 → Chrome → 子母畫面」打開。'),
  h('li', null, '記錄和照片只存在這支手機，不會傳出去。首頁的「騎過的路」可以備份。'))];
export const help = () => sheet('切去導航也繼續記', [...guide(), h('button.btn.big.solid', { type: 'button', onclick: close }, '知道了')]);
function scene() {
  const el = h('div.fscene', { role: 'img', 'aria-label': '導航的時候 3275 縮在角落繼續記，點開就回來拍照' }), dog = (x, y, s) => `<image href="${faceUrl()}" x="${x}" y="${y}" width="${s}" height="${s}"/>`, phone = x => `<rect x="${x}" y="3" width="82" height="134" rx="14" fill="#fff" stroke="#22303D" stroke-width="3"/>`;
  el.innerHTML = `<svg viewBox="0 0 300 141" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(-12)">${phone(24)}<path d="M29 32h72v90a10 10 0 0 1-10 10H39a10 10 0 0 1-10-10z" fill="#DDF0DA"/><path d="M29 74 101 56M52 132V32M84 132 78 32" stroke="#fff" stroke-width="7"/><path d="M52 126V69l28-7-2-24" stroke="#2F7DE1" stroke-width="6"/><circle cx="52" cy="112" r="7" fill="#2F7DE1" stroke="#fff" stroke-width="3"/><path d="M29 32V18A10 10 0 0 1 39 8h52a10 10 0 0 1 10 10v14z" fill="#0B7A52"/><path d="M41 25v-6q0-3 3-3h7m-3-3 3.500 3-3.500 3M62 17h28M62 24h18" stroke="#fff" stroke-width="2.600"/>
<rect x="70" y="72" width="28" height="55" rx="6" fill="#101A33" stroke="#fff" stroke-width="5"/><rect x="70" y="72" width="28" height="55" rx="6" fill="#101A33" stroke="#22303D" stroke-width="2.500"/><path d="M71.300 82v-4a5 5 0 0 1 5-5h15.400a5 5 0 0 1 5 5v4z" fill="#FFC93C"/><circle cx="84" cy="77.500" r="2.400" fill="#E5392B"/>${dog(75, 83, 18)}<text x="84" y="112" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">36.4</text><path d="M75 117h6m6 0h6M75 122h6m6 0h6" stroke="#C6D3EE" stroke-width="2"/></g>
<path d="M107 104q38 22 82-16m-14 0 14.500-1.500 0 14.500" stroke="#22303D" stroke-width="8"/><path d="M107 104q38 22 82-16m-14 0 14.500-1.500 0 14.500" stroke="#FFC93C" stroke-width="4"/><text x="146" y="86" text-anchor="middle" fill="currentColor" font-size="15" font-weight="800">點開</text>
<g transform="translate(-30)">${phone(236)}<path d="M241 76V18a10 10 0 0 1 10-10h52a10 10 0 0 1 10 10v58z" fill="#CFE6EF"/><path d="M250 70q4-24 24-24t28-28" stroke="#22303D" stroke-width="7"/><path d="M250 70q4-24 24-24t28-28" stroke="#FFC93C" stroke-width="3.500"/>${dog(262, 32, 26)}<path d="M241 76h72v46a10 10 0 0 1-10 10h-52a10 10 0 0 1-10-10z" fill="#101A33"/><circle cx="277" cy="104" r="20" fill="#FFC93C" stroke="#fff" stroke-width="3"/><path d="M266 98h5l2-3.500h8l2 3.500h5v14h-22z" fill="#fff" stroke="#22303D" stroke-width="2.400"/><circle cx="277" cy="104.500" r="3.800" stroke="#22303D" stroke-width="2.400"/></g></svg>`; return el;
}
