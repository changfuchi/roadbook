// 騎士護照：到站自動蓋章，過了的行程可以自己補蓋。資料只在這支手機
import { h, icon, store, hm, md, now, dateIn, toast, bookKey } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import * as T from '../trips.js';
import * as P from '../riders.js';
import { style, full, give } from './full.js';

const { sin, cos, max, min, round, PI } = Math, FONT = '"Chiron GoRound TC",system-ui,sans-serif', INKS = ['#C8372D', '#1F5FA8', '#14794F', '#7A3FA0', '#B35A00'];
const read = () => store.get(bookKey(), {}), hash = s => { let x = 7; for (const c of s) x = (x * 31 + c.codePointAt(0)) >>> 0; return x; }, short = n => n.replace(/^(7-ELEVEN|台灣中油)\s*/, '').replace(/[（(].*?[）)]/g, '').trim(), wavy = n => [...Array(n)].map((_, i) => `M-10 ${i * 13}q22-9 44 0t44 0 44 0 44 0 44 0 44 0 44 0 44 0 44 0 44 0`).join('');
const spots = d => d.stops.filter(p => A.canStamp(d, p));
// 一枚章：[日期, 站名, 種類, 蓋章時間（補蓋是 0）, 氣溫, 海拔]
function add(trip, d, p, more = {}) {
  const b = read(), one = b[trip.id] ||= { t: trip.title, s: trip.days[0].date, e: trip.days.at(-1).date, tz: trip.tz, km: round(trip.days.reduce((a, d) => a + d.km, 0)), list: [] };
  if (one.list.some(x => x[0] === d.date && x[1] === p.n)) return null; const x = [d.date, p.n, A.kindOf(p), more.at || 0, more.temp ?? null, p.alt ?? null]; one.list.push(x); store.set(bookKey(), b); return x;
}

/* ---------- 畫章 ---------- */
const arts = new Map();
const mono = kind => { if (!arts.has(kind)) arts.set(kind, new Promise(ok => {   // 彩色小圖變成單色墨水：越深的地方墨越多
  const s = A.pic(kind, 128); s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); const i = new Image(), c = h('canvas', { width: 128, height: 128 }), g = c.getContext('2d', { willReadFrequently: true });
  i.onload = () => { g.drawImage(i, 0, 0, 128, 128); const d = g.getImageData(0, 0, 128, 128), p = d.data; for (let j = 0; j < p.length; j += 4) { const l = (p[j] * .3 + p[j + 1] * .59 + p[j + 2] * .11) / 255; p[j + 3] = p[j + 3] * min(1, max(0, (1 - l) * 1.25 - .08)); } g.putImageData(d, 0, 0); ok(c); }; i.onerror = () => ok(null); i.src = 'data:image/svg+xml,' + encodeURIComponent(s.outerHTML);
})); return arts.get(kind); };
export async function ink(x, px = 240, tz = 'Asia/Taipei') {
  const [date, full_, kind, at, , alt] = x, pic = await mono(kind), seed = hash(date + full_), col = INKS[seed % 5], shape = (seed >> 5) % 4, name = short(full_), c = h('canvas', { width: px, height: px }), g = c.getContext('2d'); await document.fonts?.load(`800 20px ${FONT}`, name).catch(() => {});
  const u = px / 200, day = date.replace(/-/g, '.'), clock = at ? hm(tz, at) : '', tall = alt != null ? `海平面以上 ${alt.toLocaleString()} 公尺` : '3275 騎士護照'; g.scale(u, u); g.strokeStyle = g.fillStyle = col; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (s, x, y, size, w = 150) => { g.font = `800 ${size}px ${FONT}`; const k = min(1, w / g.measureText(s).width); g.font = `800 ${size * k}px ${FONT}`; g.fillText(s, x, y); }, two = path => { g.lineWidth = 6; g.beginPath(); path(0); g.stroke(); g.lineWidth = 1.8; g.beginPath(); path(9); g.stroke(); }, icon_ = (x, y, s) => { if (!pic) return; const t = h('canvas', { width: 128, height: 128 }), q = t.getContext('2d'); q.drawImage(pic, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, 128, 128); g.drawImage(t, x - s / 2, y - s / 2, s, s); };
  const arc = (s, r, mid, size, wide, flip) => { g.font = `800 ${size}px ${FONT}`; const L = [...s], ws = L.map(q => g.measureText(q).width + 1.500), all = ws.reduce((a, b) => a + b, 0), k = min(1, wide * r / all); g.font = `800 ${size * k}px ${FONT}`; let a = mid - (flip ? -1 : 1) * all * k / r / 2; L.forEach((q, i) => { const w = ws[i] * k / r; a += (flip ? -1 : 1) * w / 2; g.save(); g.translate(100 + r * cos(a), 100 + r * sin(a)); g.rotate(a + (flip ? -PI / 2 : PI / 2)); g.fillText(q, 0, 0); g.restore(); a += (flip ? -1 : 1) * w / 2; }); };
  if (shape === 0) { two(i => g.arc(100, 100, 93 - i, 0, 7)); arc(name, 68, -PI / 2, 25, 2.7); arc(tall, 71, PI / 2, 13.5, 2.5, true); icon_(100, 89, 56); text(day, 100, 131, 19, 104); if (clock) text(clock, 100, 149, 14); }
  else if (shape === 1) { two(i => g.roundRect(7 + i, 34 + i, 186 - i * 2, 132 - i * 2, 16 - i)); text(name, 100, 67, 27, 154); g.lineWidth = 1.8; g.beginPath(); g.moveTo(26, 86); g.lineTo(174, 86); g.stroke(); icon_(52, 118, 54); text(day, 128, 104, 20, 92); text(clock || '到此一遊', 128, 123, 16, 92); text(tall, 128, 143, 11.5, 92); }
  else if (shape === 2) { two(i => { for (let j = 0; j < 8; j++) { const a = PI / 8 + j * PI / 4, r = 98 - i * 1.06; g[j ? 'lineTo' : 'moveTo'](100 + r * cos(a), 100 + r * sin(a)); } g.closePath(); }); text(name, 100, 48, 24, 104); icon_(100, 92, 58); text(day, 100, 134, 21, 132); text([clock, tall].filter(Boolean).join('　'), 100, 155, 11.5, 118); }
  else { two(i => g.ellipse(100, 100, 95 - i, 70 - i, 0, 0, 7)); text(name, 100, 62, 24, 118); for (const y of [80, 122]) { g.lineWidth = 1.8; g.beginPath(); g.moveTo(20, y); g.lineTo(180, y); g.stroke(); } icon_(48, 101, 36); text(day, 119, 101, 23, 104); text([clock, tall].filter(Boolean).join('　'), 100, 139, 11.5, 116); }
  g.globalCompositeOperation = 'destination-out'; let r = seed || 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;   // 墨沒沾滿：小白點加幾塊淡掉的地方
  for (let i = 0; i < 260; i++) { g.globalAlpha = .25 + rnd() * .6; g.beginPath(); g.arc(rnd() * 200, rnd() * 200, .4 + rnd() ** 3 * 2.1, 0, 7); g.fill(); } g.globalAlpha = 1;
  for (let i = 0; i < 4; i++) { const x = rnd() * 200, y = rnd() * 200, s = 26 + rnd() * 34, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(0,0,0,${.3 + rnd() * .35})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }
  c.lean = (seed >> 9) % 23 - 11; return c;
}
const paperBits = () => { const i = h('i.confetti'); for (let k = 0; k < 26; k++) i.append(h('span', { style: { '--x': `${round((Math.random() - .5) * 340)}px`, '--y': `${round(-90 - Math.random() * 190)}px`, '--r': `${round(Math.random() * 900 - 450)}deg`, '--c': ['#FFC93C', '#FF6B57', '#7EDCB5', '#3E9BEA', '#FF9FB2'][k % 5], '--d': `${(Math.random() * .16).toFixed(2)}s` } })); return i; };
const hit = async () => { try { (await import('./sound.js')).thud(); } catch { /* 還沒碰過畫面，不能出聲 */ } try { navigator.vibrate?.([25, 50, 40]); } catch { /* 同上 */ } };

// 到站：跳一張小卡片，蓋章，幾秒後自己收掉
export async function arrive(trip, d, p, w) {
  const x = add(trip, d, p, { at: now(), temp: w?.t != null ? round(w.t) : null }); if (!x) return; await style(); const cv = await ink(x, 380, trip.tz), n = Object.values(read()).reduce((a, t) => a + t.list.length, 0);
  const el = h('button.slam', { type: 'button', onclick: () => { el.remove(); if (!document.body.classList.contains('covered')) open(trip); } }, paperBits(), h('span', { style: { '--lean': `${cv.lean}deg` } }, cv), h('b', null, `到了！${short(p.n)}`), h('small', null, `騎士護照第 ${n} 枚章`)); document.body.append(el); setTimeout(hit, 330); setTimeout(() => el.classList.add('bye'), 4600); setTimeout(() => el.remove(), 5100);
}

/* ---------- 徽章 ---------- */
const early = x => x[3] && hm(x.tz, x[3]) < '06:30', late = x => x[3] && hm(x.tz, x[3]) >= '19:30', kinds = (l, k) => new Set(l.filter(x => x[2] === k).map(x => x[1])).size;
const PINS = [['star', '第一枚章', '蓋到 1 枚', s => s.l.length > 0], ['stamp', '集滿十枚', '蓋滿 10 枚', s => s.l.length >= 10], ['finish', '集滿五十枚', '蓋滿 50 枚', s => s.l.length >= 50], ['lighthouse', '燈塔獵人', '4 座不同的燈塔', s => kinds(s.l, 'lighthouse') >= 4], ['food', '吃遍沿路', '5 家不同的店', s => kinds(s.l, 'food') >= 5], ['bridge', '過橋', '蓋到 1 座橋', s => kinds(s.l, 'bridge') > 0],
  ['peak', '兩千公尺', '在海拔 2,000 公尺以上蓋章', s => s.l.some(x => x[5] >= 2000)], ['flag', '武嶺 3,275', '在武嶺蓋章', s => s.l.some(x => /武嶺/.test(x[1]))], ['clock', '早鳥', '06:30 前到站', s => s.l.some(early)], ['moon', '夜騎', '19:30 後到站', s => s.l.some(late)], ['snow', '不怕冷', '10 度以下到站', s => s.l.some(x => x[4] != null && x[4] <= 10)], ['road', '千里馬', '騎完 1,000 公里', s => s.km >= 1000]];
const pin = k => (k === 'moon' ? A.weather(0, true, 40) : k === 'snow' ? A.weather(73, false, 40) : A.pic(k, 38));

/* ---------- 護照 ---------- */
export async function open(trip) {
  await style(); const saved = Object.entries(T.saved()).filter(([, t]) => !t.gone), look = R.picked(), today = t => dateIn(t.tz || 'Asia/Taipei', now()), pages = h('div.pppages'), dots = h('div.ppdots'), share = h('button.btn.solid', { type: 'button', onclick: () => picture(list[at]) }, icon('share', 20), '分享這一頁'); let at = 0;
  const cover = h('div.ppcover', { 'aria-hidden': 'true' }), book = h('div.ppbook', null, pages, cover), box = full('pass', [book, dots, h('div.fxacts', null, share)], () => io.disconnect()); cover.innerHTML = `<svg viewBox="0 0 200 270"><g fill="none" stroke="#F3D27A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="12" width="176" height="246" rx="14" stroke-width="1.600"/><circle cx="100" cy="124" r="46"/><circle cx="100" cy="124" r="38" stroke-width="1.600"/><path d="M66 140l22-32 12 17 9-12 25 27z"/><path d="M88 108l-5 11 6 4 6-6"/></g><g fill="#F3D27A" text-anchor="middle" font-weight="800"><text x="100" y="50" font-size="25" letter-spacing="3">騎士護照</text><text x="100" y="66" font-size="9" letter-spacing="2.500">RIDER PASSPORT</text><text x="100" y="205" font-size="27" letter-spacing="2">3275</text><text x="100" y="221" font-size="8" letter-spacing="3">ABOVE ALL</text></g></svg>`;
  const stats = () => { const b = read(), l = Object.values(b).flatMap(t => t.list.map(x => Object.assign([...x], { tz: t.tz }))), done = saved.filter(([, t]) => t.end < today(t)); return { l, trips: done.length, km: done.reduce((a, [, t]) => a + t.km, 0), top: max(-1, ...l.map(x => x[5] ?? -1)) }; };
  const who = h('section.pp'), badge = h('section.pp'), list = [];
  function me() {
    const s = stats(), num = (n, t) => h('div', null, h('b', null, n), h('small', null, t)), name = P.myName() || '騎士', code = String(s.l.length).padStart(4, '0');
    who.replaceChildren(h('h2', null, '騎士護照', h('small', null, 'RIDER PASSPORT')), h('div.ppid', null, h('div.ppface', null, R.face(104, 'happy')), h('dl', null, h('dt', null, '姓名'), h('dd', null, name), h('dt', null, '座騎'), h('dd', null, `${R.BIKES[look.bike]}・${R.PAINTS[look.paint][3]}`), h('dt', null, '夥伴'), h('dd', null, look.who ? '真人騎士' : R.PETS[look.pet]), h('dt', null, '發照'), h('dd', null, '武嶺，海平面以上 3,275 公尺'))),
      h('div.ppnums', null, num(s.l.length, '枚章'), num(s.trips, '趟騎完'), num(round(s.km).toLocaleString(), '公里'), num(s.top >= 0 ? s.top.toLocaleString() : '–', '最高公尺')), h('p.ppnote', null, '到站停下來，APP 開著就會自動蓋章。已經騎完的行程，點空格可以自己補蓋。章只存在這支手機。'), h('p.ppmrz', { 'aria-hidden': 'true' }, 'P<TWN3275<<RIDER<<<<<<<<<<<<<<<<<', h('br'), `${code}<<STAMPS<<ABOVE<ALL<<<<<<<<<<`));
    badge.replaceChildren(h('h2', null, '徽章', h('small', null, `${PINS.filter(p => p[3](s)).length}／${PINS.length}`)), h('div.pppins', null, PINS.map(([k, n, t, ok]) => { const y = ok(s); return h('div', { class: y ? 'on' : null }, h('i', null, pin(k)), h('b', null, n), h('small', null, y ? '拿到了' : t)); })));
  }
  async function slots(p) {   // 一趟一頁：蓋過的是章，還沒蓋的是空格
    const b = read()[p.id], got = b?.list || [], want = p.trip ? p.trip.days.flatMap(d => spots(d).map(s => ({ d, s }))) : [], grid = p.grid, cells = [];
    for (const { d, s } of want) { const x = got.find(x => x[0] === d.date && x[1] === s.n); cells.push(x ? await done(x, p) : todo(d, s, p)); } for (const x of got) if (!want.some(({ d, s }) => x[0] === d.date && x[1] === s.n)) cells.push(await done(x, p));
    grid.replaceChildren(...cells); p.note.textContent = got.length ? `蓋了 ${got.length} 枚${want.length > got.length ? `，還有 ${want.length - got.length} 個空格` : '，集滿了！'}` : p.s > today(p) ? '到站停下來就會自動蓋章' : '點空格就能補蓋'; p.got = got.length;
  }
  async function done(x, p) { const c = await ink(x, 260, p.tz); return h('button.ppslot.got', { type: 'button', style: { '--lean': `${c.lean}deg` }, 'aria-label': `${x[1]}，已蓋章`, onclick: () => toast([`${md(x[0])} ${x[3] ? hm(p.tz, x[3]) : '補蓋'}`, short(x[1]), x[4] != null ? `${x[4]} 度` : null].filter(Boolean).join('・')) }, c); }
  function todo(d, s, p) { const b = h('button.ppslot', { type: 'button', 'aria-label': `${s.n}，還沒蓋章` , onclick: async () => { if (d.date > today(p)) return toast('到了才會蓋章'); const x = add(p.trip, d, s, { at: d.date === today(p) ? now() : 0 }); if (!x) return; const c = await done(x, p); c.classList.add('new'); b.replaceWith(c); setTimeout(hit, 210); p.el.classList.remove('bump'); void p.el.offsetWidth; p.el.classList.add('bump'); me(); const n = p.grid.querySelectorAll('.ppslot:not(.got)').length; p.got = p.grid.childElementCount - n; p.note.textContent = n ? `蓋了 ${p.got} 枚，還有 ${n} 個空格` : '集滿了！'; if (!n) c.append(paperBits()); mark(); } }, A.pic(A.kindOf(s), 26), h('b', null, short(s.n)), h('small', null, md(d.date))); return b; }
  const known = new Map(saved.map(([id, t]) => [id, { id, code: t.code, title: t.title, s: t.start, e: t.end, tz: t.tz, km: t.km }])); for (const [id, t] of Object.entries(read())) if (!known.has(id)) known.set(id, { id, title: t.t, s: t.s, e: t.e, tz: t.tz, km: t.km });
  for (const p of [...known.values()].sort((a, b) => (a.s < b.s ? 1 : -1))) { p.grid = h('div.ppgrid'); p.note = h('p.ppnote'); p.trip = trip?.id === p.id ? trip : null; p.el = h('section.pp', null, h('h2', null, p.title), h('p.ppwhen', null, `${p.s.slice(0, 4)}/${md(p.s)}${p.e > p.s ? `～${md(p.e)}` : ''}・${round(p.km).toLocaleString()}\u00a0公里`), p.note, p.grid); list.push(p); }
  const order = [{ el: who }, ...list, { el: badge }]; me(); pages.append(...order.map(o => o.el)); list.unshift(null); dots.replaceChildren(...order.map((_, i) => h('i')));
  const mark = () => { [...dots.children].forEach((x, i) => x.classList.toggle('on', i === at)); share.style.visibility = list[at]?.got ? '' : 'hidden'; };
  const load = async p => { if (!p || p.ready) return; p.ready = true; if (!p.trip && p.code) try { p.trip = await T.open(p.id, p.code); } catch { /* 沒網路：只看蓋過的 */ } if (!box.over) { await slots(p); mark(); } };
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { at = order.findIndex(o => o.el === e.target); mark(); load(list[at]); } }, { root: pages, threshold: .55 }); order.forEach(o => io.observe(o.el));
  const first = trip ? max(1, list.findIndex(p => p?.id === trip.id)) : 0; if (first) { load(list[first]); pages.scrollLeft = order[first].el.offsetLeft; } else load(list[1]);
  const lift = () => { cover.classList.add('open'); setTimeout(() => cover.remove(), 1100); }; matchMedia('(prefers-reduced-motion:reduce)').matches ? cover.remove() : setTimeout(lift, 650); cover.onclick = lift;

  async function picture(p) {   // 這一頁做成圖
    if (!p) return; const l = read()[p.id]?.list || []; if (!l.length) return toast('這一頁還沒有章'); const W = 1080, col = l.length > 9 ? 4 : l.length > 4 ? 3 : 2, s = (W - 120) / col, H = max(1080, 330 + Math.ceil(l.length / col) * s + 120), c = h('canvas', { width: W, height: H }), g = c.getContext('2d'); g.fillStyle = '#FFFDF4'; g.fillRect(0, 0, W, H); g.save(); g.scale(2.7, 2.7); g.strokeStyle = 'rgba(20,121,79,.13)'; g.lineWidth = 1; g.stroke(new Path2D(wavy(Math.ceil(H / 30)))); g.restore();
    g.fillStyle = '#22303D'; g.font = `800 74px ${FONT}`; g.fillText(p.title, 60, 130, W - 120); g.font = `700 36px ${FONT}`; g.fillStyle = '#5B6B78'; g.fillText(`${p.s.replace(/-/g, '/')}${p.e > p.s ? `～${md(p.e)}` : ''}・${round(p.km).toLocaleString()}\u00a0公里・${l.length} 枚章`, 62, 196, W - 120);
    const cs = await Promise.all(l.map(x => ink(x, round(s), p.tz))); g.globalCompositeOperation = 'multiply'; cs.forEach((k, i) => { g.save(); g.translate(60 + s * (i % col + .5), 260 + s * (Math.floor(i / col) + .5)); g.rotate(k.lean * PI / 180); g.drawImage(k, -s * .48, -s * .48, s * .96, s * .96); g.restore(); }); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0C7A52'; g.font = `800 52px ${FONT}`; g.fillText('3275', 60, H - 54); g.font = `700 32px ${FONT}`; g.fillStyle = '#5B6B78'; g.fillText('騎士護照', 210, H - 57); c.toBlob(b => b && give(new File([b], '3275-騎士護照.jpg', { type: 'image/jpeg' }), `${p.title}：${l.length} 枚章`), 'image/jpeg', .92);
  }
}
