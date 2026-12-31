// 整頁的畫面：影片、合照、儀表、路線記錄共用，可以一層疊一層。手機的返回鍵等於關掉最上面那層
import { h, icon } from '../util.js';
import { layer } from '../back.js';

let css;
export const style = () => css ||= new Promise(ok => document.head.append(h('link', { rel: 'stylesheet', href: 'more.css', onload: ok, onerror: () => { css = null; ok(); } })));
const pile = [];
addEventListener('keydown', e => { if (e.key === 'Escape') pile.at(-1)?.end(); });
export function full(cls, kids, onEnd) {
  const app = document.getElementById('app'), under = pile.at(-1), shut = h('button.fx', { type: 'button', 'aria-label': '關閉', onclick: () => end() }, icon('x', 26)), el = h('section.full.' + cls, { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, kids, shut); let over = false;
  const box = { el, end, get over() { return over; } };
  document.body.append(el); app.inert = true; if (under) under.el.inert = true; document.body.classList.add('covered'); document.getElementById('toast').classList.remove('on'); pile.push(box); const gone = layer(() => end()); el.focus({ preventScroll: true });
  function end() { if (over) return; over = true; gone(); onEnd?.(); el.remove(); pile.splice(pile.indexOf(box), 1); if (under) under.el.inert = false; if (!pile.length) { app.inert = false; document.body.classList.remove('covered'); } }
  return box;
}
// 螢幕不要自己暗掉；離開就放掉
export function awake() { let lock = null, on = true; const ask = () => { if (on && !document.hidden) navigator.wakeLock?.request('screen').then(l => { on ? lock = l : l.release(); }, () => {}); }; ask(); document.addEventListener('visibilitychange', ask); return () => { on = false; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); }; }
// 分享檔案；手機不支援就存下來
export async function give(file, text) {
  const files = Array.isArray(file) ? file : [file];
  if (navigator.canShare?.({ files })) try { await navigator.share(text ? { files, text } : { files }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  files.forEach(save); return true;
}
export function save(file) { const u = URL.createObjectURL(file), a = h('a', { href: u, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
