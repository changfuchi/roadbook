// 騎車夥伴：動物騎機車。圖先畫好放在 art/，車一層、人一層疊起來，才能任意搭配
import { h } from './util.js';

export const PETS = { dog: '柴犬', cat: '貓咪', rabbit: '兔子', chihuahua: '吉娃娃', bull: '鬥牛', horse: '馬', monkey: '猴子' };
export const BIKES = { naked: '街車', adv: 'ADV', sport: '仿賽', cruiser: '美式', scooter: '踏板', vespa: '偉士牌', cb300r: 'CB300R', cb350: 'CB350 PRO', nt1100: 'NT1100' };
export const PAINTS = {   // 主色、暗面、亮面、名稱
  red: ['#F0473A', '#B7261F', '#FF9384', '紅色'], yellow: ['#FFC02E', '#D88A12', '#FFE490', '黃色'], blue: ['#2E7FE6', '#1B54AC', '#8FC2FF', '藍色'],
  green: ['#3DBE6E', '#1F8049', '#9CEBB8', '綠色'], white: ['#F4F7FA', '#BFCAD6', '#FFFFFF', '白色'],
};
// 大燈的位置、頭的中心，占圖寬高的比例。燈光和對話框靠這個對位
const SPOT = {
  naked: { lamp: [.730, .581], head: .48 }, adv: { lamp: [.749, .567], head: .48 }, sport: { lamp: [.724, .603], head: .53 },
  cruiser: { lamp: [.750, .586], head: .44 }, scooter: { lamp: [.727, .613], head: .46 }, vespa: { lamp: [.680, .501], head: .46 }, cb300r: { lamp: [.730, .581], head: .48 }, cb350: { lamp: [.740, .580], head: .46 }, nt1100: { lamp: [.749, .569], head: .47 },
};
const LIST = { pet: PETS, bike: BIKES, paint: PAINTS }, BASE = { pet: 'dog', bike: 'adv', paint: 'red' }, now = { ...BASE };
export const pick = o => { for (const k in o) if (LIST[k]?.[o[k]]) now[k] = o[k]; };
export const picked = () => ({ ...now });
export const valid = o => Object.fromEntries(Object.keys(LIST).map(k => [k, Object.hasOwn(LIST[k], o?.[k]) ? o[k] : BASE[k]]));   // 別人傳來的造型，不在清單裡就用預設
export function spots() { const { lamp, head } = SPOT[now.bike]; return { lamp, head: [head - .15, head + .15] }; }

const url = n => `art/${n}.webp`, img = (n, cls) => h('img', { src: url(n), class: cls, alt: '', draggable: 'false' });
const REEL = [0, 1, 2];   // 輪子轉動的三格

// 不給 size 就跟著 CSS 的 --pet。圖抓不到（沒網路又沒存過）就換成一定有存的柴犬騎 ADV
export function rider({ size, mood = 'open', arm = 'hold', ...as } = {}) {
  const pose = arm === 'wave' ? 'wave' : mood, el = h('div.rider', { class: { open: 'ride', sleep: 'nap' }[pose] || pose, 'aria-hidden': 'true', style: size ? { '--pet': size + 'px' } : null });
  const draw = (o, p, spare) => {
    const who = `p-${o.pet}-${o.bike}-`, main = [img(`b-${o.bike}-${o.paint}`), img(who + p)];
    const more = p === 'open' ? REEL.map(i => img(`w-${o.bike}-${i}`, 'w')) : p === 'wave' && !spare ? [img(who + 'wave2', 'v')] : [];
    for (const i of more) i.onerror = () => i.remove();
    if (!spare) for (const i of main) i.onerror = () => { if (el.contains(i)) draw(BASE, p === 'open' ? 'open' : 'happy', true); };
    el.replaceChildren(main[0], ...more.filter(i => i.className === 'w'), main[1], ...more.filter(i => i.className === 'v'));
    // 車和人一起出現；動畫要用的圖都到齊才開始動，不然會閃
    el.classList.add('wait'); el.classList.remove('moving');
    el.ready = Promise.all(main.map(i => i.decode())).catch(() => {}).then(() => el.classList.remove('wait'));
    if (more.length) Promise.all([...main, ...more].map(i => i.decode())).then(() => el.classList.add('moving'), () => {});
  };
  draw({ ...now, ...as }, pose);
  return el;
}
export const bike = id => img(`b-${id}-${now.paint}`);
const head = (mood, as) => { const o = { ...now, ...as }; return `h-${o.pet}-${o.bike}-${mood}`; };
export const faceUrl = (mood = 'open', as) => url(head(mood, as));
export const face = (size = 34, mood = 'open', as) => h('img.face', { src: faceUrl(mood, as), width: size, height: size, alt: '', draggable: 'false', onerror: e => { const i = e.currentTarget; if (!i.dataset.spare) { i.dataset.spare = 1; i.src = url('h-dog-adv-open'); } } });
// 目前這組會用到的圖，先存進手機，沒訊號時也看得到
export const files = () => { const { pet, bike: b, paint } = now; return [`b-${b}-${paint}`, ...REEL.map(i => `w-${b}-${i}`), ...['open', 'happy', 'sleep', 'wave', 'wave2'].map(p => `p-${pet}-${b}-${p}`), ...['open', 'happy', 'sleep'].map(m => `h-${pet}-${b}-${m}`)].map(url); };
