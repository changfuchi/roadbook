// 小劇場：騎車夥伴沿著今天的路往前騎，天色和天氣跟下一站一樣。點一下會換一句提醒
import { h } from './util.js';
import * as A from './art.js';
import * as R from './rider.js';

const HILLS = '<svg viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true"><path class="far" d="M0 60V36l30-18 28 20 40-31 42 33 36-19 38 24 46-31 34 25 32-15 34 17v19z"/><path class="near" d="M0 60V47q42-22 88-7 44 13 92-4 52-17 98 4 42 15 82-5v25z"/></svg>';
const hills = () => { const el = h('div.hills'); el.innerHTML = HILLS; return el; };
const EDGE = 16, ORB = 60;
function ride(pet, tone) {
  const [x, y] = R.spots().lamp;
  return [tone === 'night' && pet.mood !== 'sleep' ? h('i.beam', { style: { left: x * 100 + '%', top: y * 100 + '%' } }) : null, R.rider(pet)].filter(Boolean);
}

export function create(onTap) {
  const inner = h('div.pet-in'), orb = h('div.orb'), marks = h('div.marks'), text = h('span'), say = h('div.say', { role: 'status' }, text);
  const pet = h('button.pet', { type: 'button', 'aria-label': '點一下聽提醒', onclick: () => { onTap(); inner.classList.remove('hop'); void inner.offsetWidth; inner.classList.add('hop'); } }, inner);
  const el = h('div.scene', null, orb, hills(), h('div.lane'), h('div.goal', null, A.pic('finish', 26)), pet, h('div.track', null, h('i.fill'), marks), say);
  let last = {}, pct = 0, side = '';
  const place = () => {
    const W = el.clientWidth, P = pet.offsetWidth;
    if (!W || !P) return;
    const x = Math.max(-3, Math.min(W - P - 9, EDGE + pct * (W - EDGE * 2) - P / 2)), [l, r] = R.spots().head, a = x + l * P - 11, b = x + r * P + 11;
    pet.style.left = x + 'px';
    // 對話框放在頭旁邊比較空的一側，天氣圖放不擋到的一側
    const right = W - b, sides = [[right - ORB, 'right', 'right'], a > 42 && [right - 8, 'right', 'left'], right > 42 && [a - 8, 'left', 'right'], [a - ORB, 'left', 'left']].filter(Boolean);
    const [room, where, sun] = sides[0][0] >= 150 ? sides[0] : sides.sort((m, n) => n[0] - m[0])[0];
    const parts = [...text.children].map(c => c.offsetWidth), pad = 28, all = parts.reduce((m, n) => m + n, 0) + pad;
    say.style.width = Math.ceil(all <= room ? all : Math.max(...parts) + pad) + 'px';   // 一行放不下就在逗號換行
    say.style.left = where === 'right' ? b + 'px' : 'auto'; say.style.right = where === 'left' ? W - a + 'px' : 'auto';
    if (side !== where + sun) { side = where + sun; say.classList.toggle('flip', where === 'left'); orb.classList.toggle('left', sun === 'left'); }
  };
  new ResizeObserver(place).observe(el);
  return {
    el,
    set(v) {   // 有變才重畫，動畫才不會一直重來
      const diff = k => JSON.stringify(v[k]) !== JSON.stringify(last[k]);
      if (diff('tone') || diff('code')) {
        el.className = `scene ${v.tone} ${['rain', 'drizzle', 'storm'].includes(A.skyKind(v.code)) ? 'wet' : ''}`;
        orb.replaceChildren(A.weather(v.code, v.tone === 'night', 50));
      }
      if (diff('pet') || diff('tone')) inner.replaceChildren(...ride(v.pet, v.tone));
      v.dots = v.marks.map(m => [m, m <= v.pct + .001]);
      if (diff('dots')) marks.replaceChildren(...v.dots.map(([m, past]) => h('i', { class: past ? 'past' : '', style: { '--m': m } })));
      pct = v.pct; el.style.setProperty('--p', pct);
      if (diff('say')) text.replaceChildren(...(v.say.match(/[^，]+，?/g) || []).map(t => h('b', null, t)));
      last = v; place();
    },
  };
}

// 首頁橫幅
export function banner(tone) {
  return h('div.scene.banner', { class: tone }, h('div.orb', null, A.weather(0, tone === 'night', 62)), hills(), h('div.lane'),
    h('div.pet', null, h('div.pet-in', null, ride({ mood: 'happy', arm: 'wave' }, tone))), h('h1', null, '路書'));
}
export const loading = text => h('div.boot', null, h('div.pet-in', null, R.rider({ size: 190 })), h('p', null, text));
// 準備頁的試車台
export const garage = () => h('div.scene.garage', null, hills(), h('div.lane'), h('div.pet', null, h('div.pet-in', null, R.rider({ mood: 'happy' }))));
