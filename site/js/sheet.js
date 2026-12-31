// 從下面滑出來的視窗：車友、語音改行程共用，一次只開一個
import { h, icon } from './util.js';
import { layer } from './back.js';

let dlg = null;
export const isOpen = () => !!dlg;
export const redraw = () => dlg?.draw?.();
export function close() {
  if (!dlg) return;
  const d = dlg; dlg = null; d.gone();
  d.el.remove(); document.getElementById('app').inert = document.body.classList.contains('covered'); d.shut?.();
}
// draw：內容要跟著變時重畫；shut：關掉時要做的事
export function sheet(title, kids, draw, shut) {
  close();
  const el = h('div.dlg', { onclick: e => { if (e.target === el) close(); } }, h('section.dlg-in', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
    h('div.dlg-top', null, h('h2', null, title), h('button', { type: 'button', 'aria-label': '關閉', onclick: close }, icon('x', 24))), kids));
  dlg = { el, draw, shut, gone: layer(close) };   // 手機的上一頁等於關掉它
  document.getElementById('toast').classList.remove('on');   // 通知不要蓋到視窗的按鈕
  document.body.append(el); document.getElementById('app').inert = true;
  draw?.(); el.firstChild.focus({ preventScroll: true });
}
addEventListener('keydown', e => { if (dlg && e.key === 'Escape') { e.stopImmediatePropagation(); close(); } });   // 下面還有整頁畫面時，只關這個視窗
