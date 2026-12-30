// 騎乘儀表：整個螢幕只放騎車時要看的，字大、按鈕大。後面看到的是自己的車，會跟著真的車一起傾斜
import { h, s, icon, put, store, toast, now, hm, md, hav, dateIn, dayDiff } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import { hills } from '../scene.js';
import { full, awake, style } from './full.js';
import { leaning } from './aim.js';
import * as Talk from './speak.js';

const { sin, cos, abs, min, max, round, PI } = Math, rad = PI / 180, WAY = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'], INK = '#22303D';
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition, far = km => (km < .95 ? [max(1, round(km * 10)) * 100, '公尺'] : [km < 9.95 ? +km.toFixed(1) : round(km), '公里']);
const pt = (a, r) => `${(160 + sin(a * rad) * r).toFixed(1)} ${(166 - cos(a * rad) * r).toFixed(1)}`, band = (a, b, r1, r2) => `M${pt(a, r1)}A${r1} ${r1} 0 0 ${b > a ? 1 : 0} ${pt(b, r1)}L${pt(b, r2)}A${r2} ${r2} 0 0 ${b > a ? 0 : 1} ${pt(a, r2)}Z`;

async function rear(look, host) {   // 從後面看自己的車：畫一次就好，之後只轉那張圖
  const [{ Stage }, { dresser, rest }] = await Promise.all([import('../3d/show.js'), import('../3d/garage.js')]), cv = h('canvas'), st = new Stage(cv, { dim: .5 }), v = st.view, u = 26;
  try { await dresser(st)(look); st.size(560, 640); v.az = -90; v.el = 12; v.dist = 60; v.fov = 2 * Math.atan(320 / u / v.dist) / rad; st.ink = u * .036; st.i = 0; st.frame({ scale: 1 }); for (let i = 0; i < 12; i++) st.rest(); const out = h('canvas', { width: 560, height: 640 }); out.getContext('2d').drawImage(cv, 0, 0); host.replaceChildren(out); } finally { rest(); st.end(); }
}

export async function open(c) {   // c：主程式給的資料
  const { S } = c; await style();
  let v = null, dir = null, lean = 0, shown = 99, mostL = 0, mostR = 0, raf = 0, prev = null, tall = null, asking = false, rec = null, saying = 0, brake = 0, mine = false;
  const speed = h('b', null, '–'), clock = h('b'), temp = h('span'), orb = h('div.dorb'), lamp = h('div.dlean', null, h('b'), h('small')), bike = h('div.dbike', null, R.rider({ size: 220 })), world = h('div.dworld', null, hills(), h('div.droad', null, h('div', null, h('i')))), bubble = h('div.dsay', { role: 'status' });
  const fill = s('path', { fill: '#FFC93C', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), tips = [s('circle', { r: 5, fill: '#FF6B57', stroke: INK, 'stroke-width': 2.5 }), s('circle', { r: 5, fill: '#FF6B57', stroke: INK, 'stroke-width': 2.5 })], hand = s('path', { fill: '#FF6B57', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
  const arc = s('svg', { viewBox: '0 0 320 178', class: 'darc', 'aria-hidden': 'true' }, s('path', { d: band(-50, 50, 136, 153), fill: '#fff', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }), fill, [-40, -30, -20, -10, 0, 10, 20, 30, 40].map(a => s('path', { d: `M${pt(a, 138)}L${pt(a, a % 20 ? 143 : 150)}`, stroke: INK, 'stroke-width': a % 20 ? 1.6 : 2.6, 'stroke-linecap': 'round' })), tips, hand);
  const view = h('div.dview.scene', null, world, arc, bike, h('div.dtop', null, clock, temp), orb, h('div.dspeed', null, speed, h('small', null, '公里／時')), lamp, bubble);
  const alt = h('b'), needle = h('i', null, icon('nav', 26)), way = h('b'), nums = h('div.dnums', null, h('div', null, h('small', null, '海平面以上'), h('span', null, alt, ' 公尺')), h('div', null, h('small', null, '方向'), h('span', null, needle, way)));
  const sign = h('section.dsign'), crew = h('div.dcrew.roll'), bar = h('div.dbar'), box = full('dash', [view, h('div.dside', null, nums, sign, crew, bar)], () => { S.eyes.delete(fix); offLean?.(); clearInterval(timer); cancelAnimationFrame(raf); free(); rec?.abort(); if (mine && !c.sharing()) c.setGps(false); });
  const free = awake(); let offLean = null;

  /* 傾斜 */
  function paintLean() {
    raf = 0; const a = lean; if (abs(a - shown) < .25) return; shown = a; const n = round(abs(a)); bike.style.transform = `translateX(-50%) rotate(${(-a).toFixed(1)}deg)`; world.style.transform = `rotate(${(a * .3).toFixed(1)}deg)`;
    fill.setAttribute('d', abs(a) < .8 ? '' : band(0, -max(-48, min(48, a)), 137.5, 151.5)); hand.setAttribute('d', `M${pt(-max(-50, min(50, a)), 134)}L${pt(-a - 4, 121)}L${pt(-a + 4, 121)}Z`); lamp.firstChild.textContent = n < 2 ? '直立' : `${a > 0 ? '左' : '右'}傾 ${n}°`;
    if (v > 5 && n <= 55) { mostL = max(mostL, a); mostR = max(mostR, -a); } tips.forEach((t, i) => { const m = i ? mostR : mostL; t.style.display = m < 5 ? 'none' : ''; const [x, y] = pt(i ? m : -m, 144.500).split(' '); t.setAttribute('cx', x); t.setAttribute('cy', y); }); lamp.lastChild.textContent = max(mostL, mostR) < 5 ? '' : `這趟最多 左 ${round(mostL)}°・右 ${round(mostR)}°`;
  }
  c.ok.then(y => { if (!y) lamp.firstChild.textContent = '沒開動作感應器'; else if (!box.over) offLean = leaning(() => v, a => { lean = a; if (!raf) raf = requestAnimationFrame(paintLean); }); });

  /* 速度、海拔、下一站 */
  function fix(g) {
    const dt = prev ? (g.at - prev.at) / 1000 : 0, was = v; v = g.v != null && g.v >= 0 ? g.v : dt > .8 && dt < 20 && g.acc < 40 ? hav([prev.lat, prev.lon], [g.lat, g.lon]) * 1000 / dt : v; if (v != null && v < .7) v = 0; if (was != null && dt > 0 && (was - v) / dt > 1.4) brake = Date.now();
    if (g.dir != null && v > 1.5) dir = g.dir; prev = g; if (!tall && c.alt() == null && !asking) { asking = true; import('../3d/ground.js').then(m => m.heights([[g.lat, g.lon]])).then(f => { tall = f; draw(); }, () => {}); } draw();
  }
  c.altOf = () => c.alt() ?? (tall && prev ? round(tall(prev.lat, prev.lon) / 10) * 10 : null);
  function draw() {
    if (box.over) return; c.locate(); const g = S.gps, fresh = g && Date.now() - g.at < 2e4, d = S.d, t = now(), st = c.status(d), p = st.next, q = p || st.cur, w = c.wxNow(q), code = w?.w ?? 1, tone = c.tone(q, t), days = dayDiff(dateIn(c.tz, t), d.date), k = fresh && v != null ? round(v * 3.6) : null, high = c.altOf();
    put(speed, k == null ? '–' : String(k)); clock.textContent = hm(c.tz, t); temp.textContent = w ? `${round(w.t)}°` : ''; put(orb, A.weather(code, tone === 'night', 58)); view.className = `dview scene ${tone} ${['rain', 'storm', 'drizzle'].includes(A.skyKind(code)) ? 'wet' : ''} ${Date.now() - brake < 1200 ? 'brake' : ''}`;
    view.style.setProperty('--pace', fresh && v > 1.5 ? (10 / v).toFixed(2) + 's' : '0s'); alt.textContent = high == null ? '–' : high.toLocaleString(); way.textContent = dir == null ? '–' : WAY[round(dir / 45) % 8]; needle.style.transform = `rotate(${(dir ?? 0) - 45}deg)`; needle.style.opacity = dir == null ? .3 : 1;
    const left = p?.km != null ? p.km - c.kmNow(d) : null, [n, unit] = left > .05 ? far(left) : [];
    put(sign, p ? [h('div.dtext', null, h('small', null, st.kind === 'before' ? (days > 0 ? `${md(d.date)} 出發，還有 ${days} 天` : d.i ? '今天出發' : '出發集合') : st.kind === 'stay' ? `停留中，${hm(c.tz, c.etd(st.cur))} 出發，下一站` : '下一站'), h('h2', null, p.n), h('div', null, n != null && days <= 0 ? h('b', null, n, h('i', null, unit)) : null, h('span', null, `${hm(c.tz, c.eta(p))} 到`))), h('a.dnav', { href: c.nav(p), target: '_blank', rel: 'noopener' }, icon('nav', 30), '導航')] : [h('div.dtext', null, h('small', null, `${md(d.date)} 行程結束`), h('h2', null, `到${st.cur.n}了，辛苦了`))]);
    put(crew, c.crew.chips()); if (!g && S.watch != null) tell('等手機定位…', 0); else if (saying === 0) tell('');
  }
  function tell(text, ms = 9000) { clearTimeout(saying); saying = 0; if (bubble.textContent !== text) bubble.textContent = text; bubble.classList.toggle('on', !!text); if (text && ms) saying = setTimeout(() => { saying = 0; bubble.classList.remove('on'); bubble.textContent = ''; }, ms); }
  function buttons() {
    const on = !!store.get('talk', 0); bar.replaceChildren(...[h('button.dbtn', { type: 'button', 'aria-pressed': String(on && Talk.can()), onclick: () => { if (!Talk.can()) return tell('這支手機不能播報'); store.set('talk', on ? 0 : 1); if (on) Talk.hush(); else { Talk.say('語音播報開了'); tell('快到站、爬高、天黑、車友快訊都會說。APP 要開在畫面上'); } buttons(); } }, icon(on && Talk.can() ? 'sound' : 'mute', 26), on && Talk.can() ? '播報 開' : '播報 關'),
      c.over ? null : h('button.dbtn', { type: 'button', onclick: () => c.crew.talk() }, A.pic('mega', 28), '隊伍快訊'), h('button.dbtn', { type: 'button', onclick: ask }, icon('talk', 26), '問夥伴')].filter(Boolean));
  }
  function ask() {   // 用說的問：下一站、加油、天氣…
    if (rec) return rec.stop(); if (!Rec) return tell(Talk.answer('下一站', c)); const me = bar.lastChild, r = rec = new Rec(); r.lang = 'zh-TW'; r.maxAlternatives = 3; Talk.hush(); me.classList.add('hot'); tell('我在聽，問我下一站、加油、天氣…', 0); let got = false;
    r.onresult = e => { got = true; const text = Talk.answer([...e.results[0]].map(a => a.transcript).join(' '), { ...c, alt: c.altOf }); tell(text, 12000); Talk.say(text, true); }; r.onerror = e => { got = true; tell(e.error === 'not-allowed' ? '沒有麥克風權限，請到手機設定開啟' : e.error === 'network' ? '要有網路才聽得懂' : '沒聽清楚，再按一次'); }; r.onend = () => { rec = null; me.classList.remove('hot'); if (!got) tell('沒聽清楚，再按一次'); }; try { r.start(); } catch { rec = null; me.classList.remove('hot'); tell('麥克風打不開'); }
  }
  const timer = setInterval(() => { if (!document.hidden) draw(); }, 1000); S.eyes.add(fix); buttons(); lean = 0; paintLean(); if (S.watch == null) { mine = true; c.setGps(true); } if (S.gps) fix(S.gps); else draw(); rear(c.look, bike).catch(() => {});
  return { tell, draw };
}
