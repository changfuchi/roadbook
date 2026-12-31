// 安裝版的「切去導航也繼續記」：手機自己在背景記，3275 縮成一顆顯示時速的小球。跟瀏覽器版的 float.js 提供一樣的東西
import { h, icon, store, toast } from '../util.js';
import { sheet, close } from '../sheet.js';
import { scene } from './howto.js';
import * as N from '../native.js';
import * as T from './trail.js';

let from = null, back = null; const ears = new Set(), tell = what => { for (const f of ears) f(what); };
export const can = true, ready = () => true, arm = () => {}, hear = fn => { ears.add(fn); return () => ears.delete(fn); };   // small：切出去；home：回來了；back：點小球回來
export const got = () => (back && Date.now() - back.at < 8000 ? back.km : 0);   // 剛回來：切出去那段時間記了幾公里
document.addEventListener('visibilitychange', () => {   // 回來時 trail.js 會先把背景記的補進來
  const m = T.state(); if (document.hidden) { from = m && !m.paused ? m.km : null; back = null; return tell('small'); }
  if (m && from != null) back = { km: m.km - from, at: Date.now() }; from = null; tell('home');
});
N.hear('ball', () => tell('back'));

/* ---------- 按了導航 ---------- */
const today = () => new Date().toDateString(), big = (text, fn, ic) => h('button.btn.big' + (ic ? '.solid' : ''), { type: 'button', onclick: () => { close(); fn(); } }, ic ? icon(ic, 22) : null, text);
export async function out(url, begin) {   // begin：開始記錄
  const m = T.state(); if (!N.isNav(url)) return m ? N.leave(url) : N.open(url);   // 只是看地點
  if (m?.paused) return sheet('路線記錄還在暫停', [h('p.about', null, '要上路了，接著記嗎？'), big('接著記，開始導航', () => { T.go(); gate(url); }, 'play'), big('先不記，直接導航', () => gate(url))]);
  if (m || store.get('nav.ask', '') === today()) return gate(url); store.set('nav.ask', today());   // 一天問一次
  sheet('切去導航', [scene(true), h('p.about', null, '3275 會縮成一顆球貼在旁邊，看得到時速。要順便記錄騎過的路嗎？'), big('記錄，然後導航', () => begin(true).then(() => gate(url, 1), () => gate(url, 1)), 'nav'), big('只要導航', () => gate(url))]);
}
async function gate(url, asked) {   // 小球要手機准它「顯示在其他應用程式上層」
  if (!(asked ? N.state().gps : await N.ask('gps'))) return N.open(url); if (N.state().ball || store.get('ball.no', 0)) return N.leave(url);
  sheet('讓小球浮在導航上面', [h('div.ballhi', null, N.ball(96)), h('ol.fsteps', null, h('li', null, '按下面的「去打開」，在清單裡點 ', h('b', null, '3275'), '。'), h('li', null, '打開 ', h('b', null, '「允許顯示在其他應用程式上層」'), '。'), h('li', null, '按手機的返回鍵，就會接著導航。')), big('去打開', async () => { if (!(await N.ask('ball'))) toast('小球沒打開，先直接導航'); N.leave(url); }, 'go'), big('不要小球，直接導航', () => { store.set('ball.no', 1); N.leave(url); }), N.stuck()]);
}

/* ---------- 說明 ---------- */
const steps = () => [scene(true), h('ol.fsteps', null,
  h('li', null, h('b', null, '按「導航」，'), '或是回手機主畫面，3275 會縮成一顆球。'),
  h('li', null, h('b', null, '紅圈就是還在記，'), '中間是現在時速。擋到路就拖開，放手會自己靠邊。'),
  h('li', null, h('b', null, '要拍照，點一下球，'), '回到 3275 按「拍照」。')), h('ul.fine', null,
  h('li', null, '關掉螢幕也會繼續記。'), h('li', null, '不想看到球：拖到下面的 ✕ 就收起來，路線還是會記。'),
  h('li', null, '記錄和照片只存在這支手機，不會傳出去。首頁的「騎過的路」可以備份。'))];
export const guide = () => [...steps(), N.state().ball ? null : big('打開小球', async () => { toast(await N.ask('ball') ? '小球打開了' : '小球沒打開，路線還是會記'); }, 'go')];
export const help = () => sheet('切去導航也繼續記', [...guide(), h('button.btn.big.solid', { type: 'button', onclick: close }, '知道了')]);
