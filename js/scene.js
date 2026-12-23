// 小劇場：騎車夥伴沿著今天的路往前騎，天色和天氣跟下一站一樣。點一下會換一句提醒
import { h } from './util.js';
import * as A from './art.js';

const HILLS = '<svg viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true"><path class="far" d="M0 60V36l30-18 28 20 40-31 42 33 36-19 38 24 46-31 34 25 32-15 34 17v19z"/><path class="near" d="M0 60V47q42-22 88-7 44 13 92-4 52-17 98 4 42 15 82-5v25z"/></svg>';
const hills = () => { const el = h('div.hills'); el.innerHTML = HILLS; return el; };
const PET = 84, FLAG = 26;

export function create(onTap) {
  const inner = h('div.pet-in'), orb = h('div.orb'), marks = h('div.marks'), text = h('span'), say = h('div.say', { role: 'status' }, text);
  const rider = h('button.pet', { type: 'button', 'aria-label': '點一下聽提醒', onclick: () => { onTap(); inner.classList.remove('hop'); void inner.offsetWidth; inner.classList.add('hop'); } }, inner);
  const el = h('div.scene', null, orb, hills(), h('div.lane', null, marks), h('div.goal', null, A.pic('finish', FLAG)), rider, say);
  let last = {}, pct = 0;
  const place = () => {
    const W = el.clientWidth, w = say.offsetWidth, x = PET / 2 + pct * (W - PET - FLAG);
    if (!W) return;
    const left = Math.max(8, Math.min(x - w * .3, W - w - (pct > .74 ? 10 : 62)));
    say.style.left = left + 'px';
    say.style.setProperty('--tail', Math.max(18, Math.min(w - 18, x + 4 - left)) + 'px');
  };
  new ResizeObserver(place).observe(el);
  return {
    el,
    set(v) {   // 有變才重畫，動畫才不會一直重來
      const diff = k => JSON.stringify(v[k]) !== JSON.stringify(last[k]);
      if (diff('tone') || diff('code')) {
        el.className = `scene ${v.tone} ${['rain', 'drizzle', 'storm'].includes(A.skyKind(v.code)) ? 'wet' : ''}`;
        orb.replaceChildren(A.weather(v.code, v.tone === 'night', 48));
      }
      if (diff('pet') || diff('tone')) inner.replaceChildren(A.rider({ ...v.pet, size: PET, night: v.tone === 'night' }));
      v.dots = v.marks.map(m => [m, m <= v.pct + .001]);
      if (diff('dots')) marks.replaceChildren(...v.dots.map(([m, past]) => h('i', { class: past ? 'past' : '', style: { '--m': m } })));
      pct = v.pct; el.style.setProperty('--p', pct); el.classList.toggle('end', pct > .74);   // 快到終點時，天氣圖換到左邊
      if (diff('say')) text.textContent = v.say;
      last = v; place();
    },
  };
}

// 首頁橫幅
export function banner(tone) {
  return h('div.scene.banner', { class: tone }, h('div.orb', null, A.weather(0, tone === 'night', 62)), hills(), h('div.lane'),
    h('div.pet', null, h('div.pet-in', null, A.rider({ size: 168, mood: 'happy', arm: 'wave', night: tone === 'night' }))), h('h1', null, '路書'));
}
export const loading = text => h('div.boot', null, h('div.pet-in', null, A.rider({ size: 150 })), h('p', null, text));
