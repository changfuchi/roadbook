// 小劇場：騎車夥伴沿著今天的路往前騎，天色和天氣跟下一站一樣。點一下會換一句提醒
import { h } from './util.js';
import * as A from './art.js';
import * as R from './rider.js';

const HILLS = '<svg viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true"><path class="far" d="M0 60V36l30-18 28 20 40-31 42 33 36-19 38 24 46-31 34 25 32-15 34 17v19z"/><path class="near" d="M0 60V47q42-22 88-7 44 13 92-4 52-17 98 4 42 15 82-5v25z"/></svg>';
export const hills = () => { const el = h('div.hills'); el.innerHTML = HILLS; return el; };
const EDGE = 16, ORB = 60;
function ride(pet, tone) {
  const [x, y] = R.spots().lamp;
  return [R.rider(pet), tone === 'night' && pet.mood !== 'sleep' ? h('i.beam', { style: { left: x * 100 + '%', top: y * 100 + '%' } }) : null, pet.mood === 'sleep' ? h('i.zz', { 'aria-hidden': 'true', style: { left: R.spots().head[1] * 100 - 3 + '%' } }, 'Zz') : null].filter(Boolean);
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
    const [room, where, sun] = last.pet?.mood === 'sleep' ? [a - ORB, 'left', 'left'] : sides[0][0] >= 150 ? sides[0] : sides.sort((m, n) => n[0] - m[0])[0];   // 睡著時右邊留給 Zz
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

// 標題字：3275 是武嶺的海拔（公尺），台灣公路最高點。字形取自 Noto Serif TC Black，做成圖形，沒網路也一樣
const MARK = '<svg viewBox="0 0 1176 376" role="img" aria-label="3275"><path d="M120 376c-38 0-67-8-87-24-20-16-31-37-33-66 3-8 7-14 13-17 6-4 12-5 19-5 10 0 18 3 24 9 6 6 10 17 12 34l8 53-24-13c7 3 14 6 20 8 7 2 14 3 22 3 26 0 46-7 60-21 14-14 21-35 21-63 0-28-7-48-20-62-14-14-33-22-59-22l-19 0 0-19 17 0c22 0 40-7 54-19 13-14 20-34 20-62 0-24-6-42-16-54-11-13-26-19-45-19-13 0-28 3-47 11l30-12-8 51c-2 12-7 21-14 26-7 5-15 7-24 7-6 0-11-1-16-4-5-2-9-6-12-10 0-20 6-37 16-49 11-13 25-22 42-28 17-6 36-9 56-9 40 0 69 8 88 25 20 16 30 37 30 63 0 17-5 32-13 45-8 13-22 24-41 33-19 8-44 14-75 17l0-8c35 2 62 7 83 15 20 9 34 20 43 34 9 14 13 31 13 49 0 20-6 38-16 54-12 15-27 27-48 36-20 8-45 13-74 13zM310 367l0-45c14-15 27-30 41-44 14-14 28-27 40-40 19-19 34-36 45-51 12-16 21-31 26-46 6-15 8-31 8-49 0-24-5-42-16-56-11-12-26-19-46-19-7 0-14 1-21 3-7 1-15 4-23 7l25-10-10 53c-3 17-8 28-15 34-7 5-15 8-23 8-7 0-13-2-19-6-6-4-10-9-13-16 1-19 7-36 19-49 12-14 28-24 47-31 19-7 39-10 61-10 40 0 69 9 88 27 19 18 28 42 28 70 0 17-5 34-15 51-9 17-24 34-45 52-20 18-46 37-78 58-7 5-14 10-23 16-9 7-18 14-28 20-9 8-19 15-28 22l6-18 1 8 219 0 0 61zM654 367l-5-5 193-314 0 31-6-9-221 0 0-62 248 0 0 39-134 320zM1029 376c-35 0-62-8-83-24-20-16-31-38-33-66 3-7 7-13 13-16 6-4 13-6 19-6 11 0 19 3 25 9 6 6 9 17 11 32l8 55-17-13c8 4 15 7 20 9 6 1 13 2 23 2 22 0 41-8 55-24 14-16 21-38 21-66 0-30-7-52-19-66-13-15-30-22-53-22-20 0-39 3-57 8l-15-10 12-170 204 0 0 62-193 0 12-46-10 152-21-6c14-7 29-11 43-14 15-2 30-4 46-4 42 0 76 10 100 28 24 18 36 44 36 80 0 25-6 46-19 63-12 17-30 30-52 39-22 9-47 14-76 14z"/></svg>';
function mark() {
  const el = h('h1'); el.innerHTML = MARK;
  el.append(h('small', { 'aria-hidden': 'true' }, [...'ABOVE ALL'].map(c => h('i', null, c))));
  return el;
}
// 首頁橫幅
export function banner(tone) {
  return h('div.scene.banner', { class: tone }, h('div.orb', null, A.weather(0, tone === 'night', 62)), hills(), h('div.lane'),
    h('div.pet', null, h('div.pet-in', null, ride({ mood: 'happy', arm: 'wave' }, tone))), mark());
}
export const loading = text => h('div.boot', null, h('div.pet-in', null, R.rider({ size: 190 })), h('p', null, text));
// 準備頁的試車台
export const garage = () => h('div.scene.garage', null, hills(), h('div.lane'), h('div.pet', null, h('div.pet-in', null, R.rider({ mood: 'happy' }))));
