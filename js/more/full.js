// 整頁的畫面：影片、合照、儀表共用。手機的返回鍵等於關掉
import { h, icon } from '../util.js';

let css;
export const style = () => css ||= new Promise(ok => document.head.append(h('link', { rel: 'stylesheet', href: 'more.css', onload: ok, onerror: () => { css = null; ok(); } })));
export function full(cls, kids, onEnd) {
  const app = document.getElementById('app'), shut = h('button.fx', { type: 'button', 'aria-label': '關閉', onclick: () => end() }, icon('x', 26)), el = h('section.full.' + cls, { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, kids, shut); let over = false;
  const key = e => { if (e.key === 'Escape') end(); }, pop = () => end(true);
  document.body.append(el); app.inert = true; document.body.classList.add('covered'); document.getElementById('toast').classList.remove('on'); history.pushState({ full: 1 }, ''); addEventListener('popstate', pop); addEventListener('keydown', key); el.focus({ preventScroll: true });
  function end(back) { if (over) return; over = true; removeEventListener('popstate', pop); removeEventListener('keydown', key); if (back !== true) history.back(); onEnd?.(); el.remove(); app.inert = false; document.body.classList.remove('covered'); }
  return { el, end, get over() { return over; } };
}
// 螢幕不要自己暗掉；離開就放掉
export function awake() { let lock = null, on = true; const ask = () => { if (on && !document.hidden) navigator.wakeLock?.request('screen').then(l => { on ? lock = l : l.release(); }, () => {}); }; ask(); document.addEventListener('visibilitychange', ask); return () => { on = false; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); }; }
// 分享檔案；手機不支援就存下來
export async function give(file, text) {
  if (navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file], text }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  save(file); return true;
}
export function save(file) { const u = URL.createObjectURL(file), a = h('a', { href: u, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
