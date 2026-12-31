// 沿路騎一遍：自己選的車和夥伴在立體地圖上照路線騎，看得到騎到哪裡、那裡多高
import { h, s, icon, along, hm, store } from '../util.js';
import * as R from '../rider.js';
import { layer } from '../back.js';
import { VIEW } from './show.js';
import { dresser, flat, rest, theater } from './garage.js';

const { sin, cos, tan, abs, min, max, hypot, round, exp, PI, atan2 } = Math, rad = PI / 180, SIZE = 132;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, wrap = a => ((a + 180) % 360 + 360) % 360 - 180, num = v => round(v).toLocaleString();

export function start(o) {
  const { el, wrap3, over, day, c, where, high, spot, per, km1, home, pins, go, film } = o, end = day.km, pace = end / (film ? film.ms : clamp(end * .19, 24, 64) * 1000);   // 整天大約騎一分鐘
  const tall = km => (day.ele ? along(day.cum, day.ele, km) : null), stops = day.stops.filter(p => p.lat && p.km != null && !p.offroute && (p.goal || p.k === 'opt')).sort((a, b) => a.km - b.km);
  let km = 0, on = true, wait = 700, gone = false, face = null, said = null, seen = 0;

  /* 下方面板 */
  const big = h('b'), sub = h('span'), then = h('span'), play = h('button.play3', { type: 'button', onclick: () => { if (km >= end) jump(0); on = !on || km === 0; show(); o.kick(); } });
  const pts = []; if (day.ele) { const top = max(...day.ele, 60), n = 150; for (let i = 0; i <= n; i++) pts.push(`${(i / n * 300).toFixed(1)} ${(46 - tall(i / n * end) / top * 40).toFixed(1)}`); }
  const hill = pts.length ? `M0 50L${pts.join('L')}L300 50Z` : 'M0 30H300V50H0Z', clip = s('rect', { x: 0, y: 0, width: 0, height: 50 });
  const bar = h('input', { type: 'range', min: 0, max: end, step: .1, value: 0, 'aria-label': '騎到第幾公里' }); bar.oninput = () => { jump(+bar.value); on = false; show(); };
  let snd = null, kit = null, calm = 0; const ear = h('button.ear3', { type: 'button', 'aria-label': '引擎聲', onclick: () => hear(!snd) }), hear = async yes => {   // 引擎聲：平常不出聲，按了才有
    store.set('ear', yes ? 1 : 0); if (yes) try { kit = await import('../more/sound.js'); if (!gone && !snd) snd = kit.engine(R.tuned()); } catch { yes = false; } else { snd?.stop(); snd = null; } ear.replaceChildren(icon(yes ? 'sound' : 'mute', 22)); ear.setAttribute('aria-pressed', String(!!yes)); };
  const panel = h('div.ride3', null, h('div.row3', null, play, h('div', null, h('div.big3', null, '海平面以上 ', big, ' 公尺'), sub, then), ear),
    h('div.hill3', null, s('svg', { viewBox: '0 0 300 50', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d: hill, class: 'all' }), s('clipPath', { id: 'ridden' }, clip), s('path', { d: hill, class: 'done', 'clip-path': 'url(#ridden)' })), bar));
  if (!film) { el.append(panel); hear(!!store.get('ear', 0)); } el.classList.add('riding'); go.replaceChildren(icon('x', 20), '結束');
  const show = () => { play.replaceChildren(icon(on ? 'pause' : 'play', 26)); play.setAttribute('aria-label', on ? '暫停' : '播放'); };

  /* 騎車的夥伴：先放貼紙圖，立體的組好再換上 */
  const node = h('div.bud3', null, face = h('div.flat3', null, R.rider({ size: 96, mood: 'happy' }))), sign = h('div.say3'); over.append(node, sign);
  let stage = null, cv = document.createElement('canvas'), set3; cv.width = cv.height = SIZE; const up = new Promise(r => set3 = r);   // up：立體的車組好了（或確定組不出來），影片等它才開始錄
  { const look = R.look3(), st = look.man ? flat([.12, .1, .76], true) : theater(look, { dim: .5, fine: 2 }); (look.man ? st.then(() => true) : dresser(st, look.real)(look)).then(async ok => {
    const a = await st; if (!ok || gone) return a.end(); const d = min(devicePixelRatio || 1, 2), v = a.view, unit = SIZE / (a.real ? a.span + 1 : 21.5); a.size(round(SIZE * d), round(SIZE * d)); a.ink = unit * d * .036; v.dist = 60; v.fov = 2 * atan2(SIZE / 2 / unit, v.dist) / rad;
    stage = a; cv = a.cv; face.remove(); face = null; node.append(cv); self.ready = true; o.kick();
  }).catch(() => {}).finally(() => { rest(); set3(); }); }   // 立體的畫不出來就繼續用貼紙圖

  /* 往前騎 */
  const ahead = (k, r) => { const a = where(clamp(k - r, 0, end)), b = where(clamp(k + r, 0, end)); return [b[0] - a[0], b[2] - a[2]]; }, near = clamp(end * .012, .5, 3), wide = clamp(end * .07, 4, 26);
  const angle = (k, r) => { const [x, z] = ahead(k, r); return hypot(x, z) > 1e-5 ? atan2(x, z) / rad : null; };
  let face3 = angle(0, near) ?? 0, view = angle(0, wide) ?? 0; const self = { up, far: clamp(home.d * .34, 46 * km1, home.d), off: 0, free: false, get on() { return on; } };   // off：手指多轉了幾度；free：手指在控制角度
  let part = 1, lost = 0, hold = 0;   // part：從哪一側看；hold：做影片時站名牌再留多久
  const time = () => o.when(km, said && wait > 0 && Math.abs(said.km - km) < .1 ? 1 - wait / 1500 : 1);
  function jump(k) { km = clamp(k, 0, end); wait = 0; said = null; self.free = false; self.off = 0; sign.classList.remove('on'); o.kick(); }
  const off = film ? null : layer(() => out());   // 手機的上一頁：先結束騎一遍，還留在地圖
  function out(quiet) { if (gone) return; gone = true; off?.(); snd?.stop(); snd = null; panel.remove(); node.remove(); sign.remove(); el.classList.remove('riding'); go.replaceChildren(icon('play', 20), '騎一遍'); stage?.end(); rest(); for (const m of pins.values()) m.node.firstChild.classList.remove('on'); if (!quiet) o.done(); }
  function call(p, text) { said = p; for (const [q, m] of pins) m.node.firstChild.classList.toggle('on', q === p); sign.replaceChildren(h('div', null, p.n ? h('b', null, p.n) : null, h('span', null, text))); sign.classList.add('on'); }
  const meet = p => { call(p, [p.t, p.alt != null ? `${num(p.alt)} 公尺` : ''].filter(Boolean).join('　')); if (p.tiny && !film) sign.firstChild.prepend(h('img.pic3', { src: p.tiny, alt: '' })); };
  Object.assign(self, {
    end: out,
    step(dt) {
      if (film?.hold || film?.stay) return true; if (document.hidden) return false; const old = km; if (snd?.off && !kit.muffled()) snd = kit.engine(R.tuned());   // 縮小時被停掉的，回來再接上
      if (on && wait > 0) { wait -= dt; if (wait <= 0) { sign.classList.remove('on'); } }
      else if (on) { km = min(end, km + pace * dt); const p = stops.find(x => x.km > old && x.km <= km && x !== said) || (old === 0 && stops[0]?.km < .3 && !seen++ ? stops[0] : null); if (p) { if (film) { km = max(old, min(km, p.km + 1e-3)); film.meet?.(p); hold = 1000; } else { km = max(old, min(km, p.km + 1e-3)); wait = 1500; } meet(p); } if (km >= end) { on = false; show(); } }
      if (hold > 0 && (hold -= dt) <= 0) { sign.classList.remove('on'); said = null; }
      calm = on ? 0 : calm + dt;   // 暫停一下子就讓引擎安靜
      if (snd && calm < 1800) { const up = ((tall(min(km + .6, end)) || 0) - (tall(max(km - .6, 0)) || 0)) / 90; km > old ? snd.ride(.52 + .22 * sin(km * .55) + .1 * sin(km * 1.7), up, dt) : snd.rev(0, dt); }
      if (stage) stage.roll += (km - old) * 9; const p = where(km), a = angle(min(km, end - near / 2), near), b = angle(km, wide), k = 1 - exp(-dt / 210), q = 1 - exp(-dt / 1500);
      if (a != null) face3 += wrap(a - face3) * k; if (b != null) view += wrap(b - view) * q;
      // 鏡頭：從斜後方跟著。被山擋住就換另一側，兩側都擋住才往上抬
      const from = (side, el) => { const z = (view + 180 + 56 * side + self.off) * rad, e = el * rad; return [p[0] + self.far * sin(z) * cos(e), p[1] + self.far * sin(e), p[2] + self.far * cos(z) * cos(e)]; }, at = [p[0], p[1] + .008, p[2]];
      if (!self.free) { lost = o.hidden(at, from(part, 46)) ? lost + dt : 0; if (lost > 260 && !o.hidden(at, from(-part, 46))) { part = -part; lost = 0; } }
      const az = view + 180 + 56 * part + self.off, el = self.free ? c.el : [46, 58, 72].find(e => !o.hidden(at, from(part, e))) || 80, t = 1 - exp(-dt / 260);
      c.x = mix(c.x, p[0], t); c.z = mix(c.z, p[2], t); c.az += wrap(az - c.az) * (1 - exp(-dt / 700)); c.el = mix(c.el, el, 1 - exp(-dt / (el > c.el ? 420 : 1500))); c.d *= (self.far / c.d) ** (1 - exp(-dt / 520));
      o.set(km, time()); return on || abs(wrap(az - c.az)) > .3 || abs(el - c.el) > .3 || abs(Math.log(self.far / c.d)) > .01 || hypot(c.x - p[0], c.z - p[2]) > .002;
    },
    draw() {
      const p = where(km), [x, y] = spot(p[0], p[1] * o.rise(), p[2]), t = said?.alt != null && wait > 0 ? said.alt : tall(km), next = stops.find(q => q.km > km + .05); node.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; node.classList.toggle('back', o.hidden([p[0], p[1] + .012, p[2]]));
      if (stage && !face) { const f = face3 * rad, a = c.az * rad, fx = sin(f), fz = cos(f), cx = sin(a), cz = cos(a), v = stage.view; v.az = atan2(cx * fx + cz * fz, cz * fx - cx * fz) / rad; v.el = clamp(c.el, 6, 60); v.at = VIEW.at; stage.frame({ scale: 1 }); } else if (face) face.style.transform = `scaleX(${sin((face3 - c.az) * rad) < 0 ? -1 : 1})`;
      big.textContent = t == null ? '—' : num(t); const ms = time(); Object.assign(self, { x, y, km, ms, alt: t, said, cv, end3: km >= end }); if (film) return; sub.textContent = `第 ${round(km)}／${round(end)} 公里` + (ms ? `・${hm(o.trip.tz, ms)}` : ''); then.textContent = next ? (next.n ? `下一站 ${next.n}` : '前面有照片') : '到終點了！'; bar.value = km; clip.setAttribute('width', km / end * 300);
      if (said) sign.style.transform = `translate(${clamp(x, 112, el.clientWidth - 112).toFixed(1)}px,${max(y - 112, 70).toFixed(1)}px)`;   // 站名牌在牠頭上
    },
  });
  show(); o.kick(); return self;
}
