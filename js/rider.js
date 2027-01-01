// 騎車夥伴：動物騎機車。圖先畫好放在 art/，車一層、人一層疊起來，才能任意搭配
import { h } from './util.js';

export const PETS = { dog: '柴犬', cat: '貓咪', rabbit: '兔子', chihuahua: '吉娃娃', bull: '鬥牛', horse: '馬', monkey: '猴子' };
export const BIKES = { naked: '街車', adv: 'ADV', sport: '仿賽', cruiser: '美式', scooter: '踏板', vespa: '偉士牌', cb300r: 'CB300R', cb350: 'CB350 PRO', nt1100: 'NT1100' };
export const PIPES = { stock: '原廠管', scorpion: '蠍子管' }, BOXES = { off: '沒有旅行箱', on: '有旅行箱' }, STYLES = { toon: '卡通', real: '寫實' };
export const PAINTS = {   // 主色、暗面、亮面、名稱
  red: ['#F0473A', '#B7261F', '#FF9384', '紅色'], yellow: ['#FFC02E', '#D88A12', '#FFE490', '黃色'], blue: ['#2E7FE6', '#1B54AC', '#8FC2FF', '藍色'],
  green: ['#3DBE6E', '#1F8049', '#9CEBB8', '綠色'], white: ['#F4F7FA', '#BFCAD6', '#FFFFFF', '白色'],
};
// 大燈的位置、頭的中心、排氣管的位置，占圖寬高的比例。燈光、對話框、排氣管特寫靠這個對位
const SPOT = {
  naked: { lamp: [.730, .581], head: .48, pipe: [.311, .762] }, adv: { lamp: [.749, .567], head: .48, pipe: [.360, .826], box: [.215, .545] }, sport: { lamp: [.724, .603], head: .53, pipe: [.290, .752] },
  cruiser: { lamp: [.750, .586], head: .44, pipe: [.260, .800] }, scooter: { lamp: [.727, .613], head: .46, pipe: [.239, .739] }, vespa: { lamp: [.680, .501], head: .46, pipe: [.242, .777] }, cb300r: { lamp: [.730, .581], head: .48, pipe: [.277, .731] }, cb350: { lamp: [.740, .580], head: .46, pipe: [.245, .777] }, nt1100: { lamp: [.749, .569], head: .47, pipe: [.271, .759], box: [.215, .565] },
};
// 寫實版的鏡頭不一樣，另外一組。由 tools/studio/real/bake.py 自己寫進來，不要手改
const REAL = {
  adv: { lamp: [.787, .561], head: .487, pipe: [.365, .796], box: [.135, .541] },
  cruiser: { lamp: [.757, .556], head: .448, pipe: [.166, .752] },
  scooter: { lamp: [.840, .553], head: .475, pipe: [.156, .641] },
  nt1100: { lamp: [.830, .548], head: .481, pipe: [.238, .740], box: [.112, .557] },
  naked: { lamp: [.765, .534], head: .479, pipe: [.195, .656] },
  cb300r: { lamp: [.773, .556], head: .500, pipe: [.282, .732] },
  sport: { lamp: [.833, .552], head: .542, pipe: [.185, .665] },
  cb350: { lamp: [.768, .512], head: .461, pipe: [.224, .757] },
  vespa: { lamp: [.701, .399], head: .489, pipe: [.222, .786] },
};
const MAN = { lamp: [.800, .410], head: .487 };   // 真人騎士：使用者給的那兩張 ADV
const SEAT = { naked: .507, sport: .585, cruiser: .470, scooter: .495, vespa: .499, cb300r: .531, cb350: .482, nt1100: .503 };   // 真人騎士坐在每台車上，頭在哪裡
const CASE = { adv: { off: '', on: 'B', top: 'B' }, nt1100: { on: '', off: 'N' } };   // 哪幾台能選旅行箱，圖檔名要多加的字；寫在前面的是平常的樣子
const LIST = { pet: PETS, bike: BIKES, paint: PAINTS, style: STYLES }, BASE = { pet: 'dog', bike: 'adv', paint: 'red', style: 'toon' }, now = { ...BASE }, pipes = { vespa: 'scorpion' }, boxes = {};   // 排氣管、旅行箱每台車各記各的；偉士牌一開始就是蠍子管
export const pick = o => {
  for (const k in o) if (LIST[k]?.[o[k]]) now[k] = o[k];
  for (const [b, p] of Object.entries({ ...o.pipes, ...(o.pipe ? { [now.bike]: o.pipe } : {}) })) if (BIKES[b] && PIPES[p]) pipes[b] = p;
  for (const [b, x] of Object.entries({ ...o.boxes, ...(o.box ? { [now.bike]: o.box } : {}) })) if (CASE[b] && BOXES[x]) boxes[b] = x;
};
// 真人騎士（彩蛋，who.js 解鎖後給）：車加人是一張圖，整組造型換成它。有 free 的可以換車型、車色、排氣管、旅行箱，記在 his，跟動物的分開；
// 沒有 free 的只有給的那幾張圖，車當成紅色 ADV 加旅行箱
let man = null, want = () => {};   // {name, i, looks: [{n 名稱, pic 圖, head 頭像, f 圖檔, h 頭像檔}], free, pic 換過車的圖, files 那張圖用到的檔}
const LONE = { bike: 'adv', paint: 'red', pipe: 'stock', box: 'on' }, his = { bike: 'adv', paint: 'red', pipes: { vespa: 'scorpion' }, boxes: { adv: 'on' } }, faces = new Map(), clear = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';   // faces：車友的真人頭像，檔名 → 圖
export const setMan = m => { man = m; for (const l of m?.looks || []) if (l.head) faces.set(l.h, l.head); }, theMan = () => man, manNow = () => man && (man.free ? { ...man.looks[0], pic: man.pic } : man.looks[man.i]);
const free = () => !!man?.free, sel = () => free() ? his : { ...now, pipes, boxes };
export const worn = () => ({ bike: his.bike, paint: his.paint, pipes: { ...his.pipes }, boxes: { ...his.boxes } }), wish = () => ({ bike: his.bike, paint: his.paint, pipe: his.pipes[his.bike] || 'stock', box: CASE[his.bike] && (his.boxes[his.bike] || Object.keys(CASE[his.bike])[0]) });
export function wear(o) {   // 真人換車
  if (BIKES[o.bike]) his.bike = o.bike; if (PAINTS[o.paint]) his.paint = o.paint;
  for (const [b, p] of Object.entries({ ...o.pipes, ...(o.pipe ? { [his.bike]: o.pipe } : {}) })) if (BIKES[b] && PIPES[p]) his.pipes[b] = p;
  for (const [b, x] of Object.entries({ ...o.boxes, ...(o.box ? { [his.bike]: o.box } : {}) })) if (Object.hasOwn(CASE[b] || {}, x)) his.boxes[b] = x;
}
export const onWant = fn => { want = fn; };   // 還沒有的頭像跟 who.js 要，拿到再換上
export function gotFace(f, src) { faces.set(f, src); for (const i of document.querySelectorAll(`img[data-who="${f}"]`)) { i.src = src; i.classList.add('man'); } }
const boxOf = b => CASE[b] && (sel().boxes[b] || Object.keys(CASE[b])[0]), given = () => his.bike === 'adv';   // given：用使用者給的那張圖改的
const spot = () => man ? free() && !given() ? { ...REAL[his.bike], head: SEAT[his.bike] } : MAN : (now.style === 'real' && REAL[now.bike]) || SPOT[now.bike];
export const allBoxes = () => ({ ...boxes }), boxNames = () => !CASE[sel().bike] ? null : free() && his.bike === 'adv' ? { off: '沒有旅行箱', on: '側箱', top: '側箱＋後箱' } : BOXES;
export const allPipes = () => ({ ...pipes }), own = () => ({ ...now }), picked = () => { if (man && !man.free) return { ...now, ...LONE, who: manNow().h }; const { bike, paint, pipes: p } = sel(); return { ...now, bike, paint, pipe: p[bike] || 'stock', box: boxOf(bike), ...(man ? { who: manNow().h } : {}) }; };   // own：自己選的那一組，不管現在是不是真人
export const tuned = (o = picked()) => o.bike + (o.pipe === 'scorpion' ? 'X' : '');   // 這台車加上排氣管的代號，引擎聲用它
const carOf = o => tuned(o) + (CASE[o.bike]?.[o.box] || '');   // 圖檔名再加上旅行箱
export const look3 = () => { const { pet, bike, paint, pipe, box } = picked(); return { pet, bike, color: paint, paint: PAINTS[paint].slice(0, 3), x: pipe === 'scorpion', box: box === 'on' || box === 'top', real: now.style === 'real', man: !!man }; };   // 給立體版
export const valid = o => Object.fromEntries(Object.keys(LIST).map(k => [k, Object.hasOwn(LIST[k], o?.[k]) ? o[k] : BASE[k]]));   // 別人傳來的造型，不在清單裡就用預設
export function spots() { const { lamp, head } = spot(); return { lamp, head: [head - .15, head + .15] }; }

const DIR = { real: 'r/', ink: 'm/' }, url = (n, style = now.style) => `art/${DIR[style] || ''}${n}.webp`, inkOr = () => free() ? 'ink' : now.style,   // m：漫畫線條的車，給真人騎士騎
  img = (n, cls, style) => h('img', { src: url(n, style), class: cls, alt: '', draggable: 'false' });
const REEL = [0, 1, 2];   // 輪子轉動的三格

// 不給 size 就跟著 CSS 的 --pet。圖抓不到（沒網路又沒存過）就換成一定有存的柴犬騎 ADV
export function rider({ size, mood = 'open', arm = 'hold', ...as } = {}) {
  const pose = arm === 'wave' ? 'wave' : mood, lone = manNow(), el = h('div.rider', { class: { open: 'ride', sleep: 'nap' }[pose] || pose, 'aria-hidden': 'true', style: size ? { '--pet': size + 'px' } : null });
  const draw = (o, p, spare) => {
    const who = `p-${o.pet}-${o.bike}-`, car = carOf(o), main = [img(`b-${car}-${o.paint}`, null, o.style), img(who + p, null, o.style)];
    const more = p === 'open' ? REEL.map(i => img(`w-${car}-${i}`, 'w', o.style)) : p === 'wave' && !spare ? [img(who + 'wave2', 'v', o.style)] : [];
    for (const i of more) i.onerror = () => i.remove();
    if (!spare) for (const i of main) i.onerror = () => { if (el.contains(i)) draw(BASE, p === 'open' ? 'open' : 'happy', true); };
    el.replaceChildren(main[0], ...more.filter(i => i.className === 'w'), main[1], ...more.filter(i => i.className === 'v'));
    el.classList.toggle('real', o.style === 'real');
    // 車和人一起出現；動畫要用的圖都到齊才開始動，不然會閃
    el.classList.add('wait'); el.classList.remove('moving');
    el.ready = Promise.all(main.map(i => i.decode())).catch(() => {}).then(() => el.classList.remove('wait'));
    if (more.length) Promise.all([...main, ...more].map(i => i.decode())).then(() => el.classList.add('moving'), () => {});
  };
  if (lone && !as.pet && !as.bike) { const i = h('img', { src: lone.pic, alt: '', draggable: 'false' }); el.classList.add('man', 'real'); el.append(i); el.ready = i.decode().catch(() => {}); return el; }
  draw({ ...now, pipe: as.bike ? null : pipes[now.bike], box: as.bike ? null : boxOf(now.bike), ...as }, pose);   // 別人的車不知道換了什麼管、有沒有箱子，畫原廠的
  return el;
}
export const bikeUrl = o => man && !o ? manNow().pic : url(`b-${carOf({ ...picked(), ...o })}-${picked().paint}`, inkOr()), petUrl = (mood = 'happy') => man ? clear : url(`p-${now.pet}-${now.bike}-${mood}`), backUrls = () => [`r-${carOf(picked())}-${now.paint}`, `q-${now.pet}-${now.bike}`].map(n => url(n)), bike = id => img(`b-${carOf({ bike: id, pipe: sel().pipes[id], box: boxOf(id) })}-${sel().paint}`, null, inkOr());
export const inkUrl = () => { const o = wish(); return url(`b-${carOf(o)}-${o.paint}`, 'ink'); };   // 真人現在騎的車，還沒坐人
// 排氣管、旅行箱的特寫：從車子的圖裡放大那一塊
const near = (src, [x, y], k) => { const pos = (p, k) => `${Math.max(0, Math.min(100, (p * k - .5) / (k - 1) * 100)).toFixed(1)}%`; return h('span.tube', { style: { '--pic': `url(${src})`, '--x': pos(x, k), '--y': pos(y, k * 750 / 720 * 2.3), '--z': k * 100 + '%' } }); };
// 真人 ADV 的箱子：手上有的是紅色，其他車色要另外解開。還沒好先空著，真的拿不到才放紅色
let peek = async () => null; export const onPeek = f => { peek = f; };
function boxed(id) {
  const red = man.looks[id === 'top' ? man.looks.length - 1 : 0].pic, el = near(red, [.16, id === 'top' ? .43 : .52], 1.9); if (his.paint === 'red') return el;
  const put = s => el.style.setProperty('--pic', s ? `url(${s})` : 'none'); put(); peek(id).then(s => put(s || red), () => put(red)); return el;
}
const part = k => (free() ? REAL[his.bike] : spot())[k];
export const pipePic = id => near(bikeUrl({ pipe: id }), part('pipe'), 2.7), boxPic = id => free() && given() && id !== 'off' ? boxed(id) : near(bikeUrl({ box: id }), part('box'), 1.9), stylePic = id => h('img.face', { src: url(head('happy'), id), alt: '', draggable: 'false' });
const head = (mood, as) => { const o = { ...now, ...as }; return `h-${o.pet}-${o.bike}-${mood}`; };
const real1 = as => as ? as.who : manNow()?.h;   // 這個人用真人頭像的話，是哪個檔
export const faceUrl = (mood = 'open', as) => faces.get(real1(as)) || url(head(mood, as));
export const face = (size = 34, mood = 'open', as) => { const f = real1(as) || null; if (f && !faces.has(f)) want(f); return h('img.face', { src: faceUrl(mood, as), class: f && faces.has(f) ? 'man' : null, 'data-who': f, width: size, height: size, alt: '', draggable: 'false', onerror: e => { const i = e.currentTarget; if (!i.dataset.spare) { i.dataset.spare = 1; i.src = url('h-dog-adv-open', 'toon'); } } }); };
// 目前這組會用到的圖，先存進手機，沒訊號時也看得到
export const files = () => { if (man) return [...man.looks.flatMap(l => [`who/${l.f}.bin`, `who/${l.h}.bin`]), ...(man.files || [])]; const { pet, bike: b, paint } = now, car = carOf(picked()); return [`b-${car}-${paint}`, ...REEL.map(i => `w-${car}-${i}`), ...['open', 'happy', 'sleep', 'wave', 'wave2'].map(p => `p-${pet}-${b}-${p}`), ...['open', 'happy', 'sleep'].map(m => `h-${pet}-${b}-${m}`)].map(n => url(n)).concat(now.style === 'real' ? backUrls() : []); };
