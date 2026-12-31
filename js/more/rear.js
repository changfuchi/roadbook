// 從後面看自己的車：儀表、看山共用
import { h } from '../util.js';
import { backUrls, bikeUrl } from '../rider.js';

const rad = Math.PI / 180;
const photo = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
export async function rear(look, host) {   // 從後面看自己的車：畫一次就好，之後只轉那張圖
  if (look.man) { const i = await photo(bikeUrl()), out = h('canvas', { width: 560, height: 640 }); out.getContext('2d').drawImage(i, 0, 57, 560, 583); host.replaceChildren(out); return; }   // 真人騎士只有側面的圖
  if (look.real) try { const L = await Promise.all(backUrls().map(photo)), out = h('canvas', { width: 560, height: 640 }), g = out.getContext('2d'); for (const i of L) g.drawImage(i, 0, 0, 560, 640); host.replaceChildren(out); return; } catch { /* 寫實圖抓不到就畫立體的 */ }
  const [{ Stage }, { dresser, rest }] = await Promise.all([import('../3d/show.js'), import('../3d/garage.js')]), cv = h('canvas'), st = new Stage(cv, { dim: .5 }), v = st.view, u = 26;
  try { await dresser(st)(look); st.size(560, 640); v.az = -90; v.el = 12; v.dist = 60; v.fov = 2 * Math.atan(320 / u / v.dist) / rad; st.ink = u * .036; st.i = 0; st.frame({ scale: 1 }); for (let i = 0; i < 12; i++) st.rest(); const out = h('canvas', { width: 560, height: 640 }); out.getContext('2d').drawImage(cv, 0, 0); host.replaceChildren(out); } finally { rest(); st.end(); }
}
