// 試車台：把貼紙圖換成立體的車，手指左右滑就能轉，兩指放大
import { Stage, VIEW } from './show.js';
import { bikeUrl, petUrl } from '../rider.js';

/* ---------- 請工人算形狀 ---------- */
// 卡通版一個工人；寫實版的模型大，車和夥伴各請一個，一起算比較快
const crew = new Map();
export function ask(o) {   // 在背景算；手機不支援背景工人就直接算
  const file = o.real ? './real/maker.js' : './maker.js', key = o.real ? o.kind : '', here = () => import(file).then(m => m.make(o)); let c = crew.get(key);
  if (!c) {
    crew.set(key, c = { n: 0, wait: new Map() });
    try {
      c.W = new Worker(new URL(file, import.meta.url), { type: 'module' });
      c.W.onmessage = e => { const t = c.wait.get(e.data.n); c.wait.delete(e.data.n); if (t) e.data.err ? t.here().then(t.ok, t.no) : t.ok(e.data.p || null); };
      c.W.onerror = () => { c.W = null; for (const t of c.wait.values()) t.here().then(t.ok, t.no); c.wait.clear(); };
    } catch { c.W = null; }
  }
  return c.W ? new Promise((ok, no) => { c.wait.set(++c.n, { ok, no, here }); c.W.postMessage({ ...o, n: c.n }); }) : here();
}
export function rest() { for (const c of crew.values()) c.W?.terminate(); crew.clear(); }   // 離開頁面就讓工人下班

/* ---------- 展示台：照選的畫風挑卡通或寫實。手機畫不動寫實的，就用卡通的 ---------- */
let able = null; const can = () => able ??= (() => {   // 寫實的要有半精度的畫布，先查一次，不行就不用白算
  const g = document.createElement('canvas').getContext('webgl2'), ok = !!(g?.getExtension('EXT_color_buffer_float') || g?.getExtension('EXT_color_buffer_half_float')); g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok;
})();
export async function theater(look, o) {
  if (look.real && can()) { const cv = document.createElement('canvas'); try { return new (await import('./real/stage.js')).Real(cv, o); } catch (e) { if (!(e instanceof TypeError)) able = false;   // TypeError 是檔案沒抓到（訊號不好），下次還可以再試
    cv.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); } }
  return new Stage(document.createElement('canvas'), o);
}

// 只有平面圖的時候（真人騎士，或選寫實但手機轉不動）：跟立體的展示台同一組函式，騎一遍、影片、合照不用另外寫
// at：圖放在畫布的哪裡（左、上、寬，占邊長的比例）；turns：往左騎就翻過來
export async function flat(at, turns) {
  const L = await Promise.all([bikeUrl(), petUrl('wave')].map(async src => { const i = new Image(); i.src = src; await i.decode(); return i; })), cv = document.createElement('canvas'), g = cv.getContext('2d'), view = { az: 0 }; let n = 0, was = null;
  const me = { i: 0, roll: 0, view, cv, size(w) { cv.width = cv.height = n = w; was = null; }, frame() { const back = !!turns && Math.cos(view.az * Math.PI / 180) < 0; if (was === back) return; was = back; g.setTransform(back ? -1 : 1, 0, 0, 1, back ? n : 0, 0); g.clearRect(0, 0, n, n); for (const i of L) g.drawImage(i, n * at[0], n * at[1], n * at[2], n * at[2] / .96); }, rest() { const first = was == null; me.frame(); return first; }, end() {} };
  return me;
}

/* ---------- 車和夥伴：有變的才重算 ---------- */
export function dresser(stage, real = !!stage.real) {   // stage 可以是還在準備的（Promise），形狀先開始算
  let now = {}, turn = 0; real = real && can();
  return async function dress(look) {   // look：{ bike, pet, paint: [主色, 暗面, 亮面], color: 顏色代號, x: 換蠍子管, box: 有旅行箱 }
    const me = ++turn, c = look.color, nb = now.bike !== look.bike, nx = nb || now.x !== look.x || now.box !== look.box, np = nb || now.pet !== look.pet, { bike, pet, x, box } = look, paint = real ? c : look.paint;
    const [st, b, p] = await Promise.all([stage, nx || now.color !== c ? ask({ kind: 'bike', real, bike, paint, x, box, whole: nx }) : null, np ? ask({ kind: 'pet', real, pet, bike, paint }) : null]);
    if (me !== turn) return false;   // 又改選別台了
    if (!!st.real !== real) { real = !!st.real; now = {}; return dress(look); }
    if (b) st.put('bike', b); if (p) st.put('pet', p);
    now = { ...look }; return true;
  };
}

// el：試車台的外框；look：目前選的；onBusy(true／false)：正在組裝；onPoke：點了夥伴
export async function open(el, look, onBusy, onPoke) {   // 換畫風時，新的組好才把舊的換掉
  let at = await stand(el, look, onBusy, onPoke), turn = 0; if (!at) return null; const over = () => { at?.end(); at = null; };
  return { get real() { return at?.real; }, get able() { return can(); }, end: over, async set(o) {
    if (!at) return; const me = ++turn; if (!!o.real === at.want) return at.set(o);
    const old = at, next = await stand(el, o, onBusy, onPoke, old.view); if (me !== turn || !at) return next?.end(true); if (next) { at = next; old.end(true); onBusy(false); }
  } };
}
async function stand(el, look, onBusy, onPoke, from) {
  const want = !!look.real, still = matchMedia('(prefers-reduced-motion: reduce)').matches; onBusy(true); let stage; const ready = theater(look, { disc: 1 }), dress = dresser(ready, want), first = dress(look); first.catch(() => {});
  try { stage = await ready; } catch (e) { rest(); onBusy(false); throw e; } const cv = stage.cv; cv.className = 'cv3d'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '立體的車，左右滑可以轉'); cv.tabIndex = 0;
  const v = Object.assign(stage.view, from); let raf = 0, spin = 0, tilt = 0, intro = 0, zoom = 1, gear = 1, slow = 0, last = 0, dead = false, live = false, tap = null; const pts = new Map();
  const kick = () => { stage.i = 0; if (!raf && live && !dead) { last = 0; raf = requestAnimationFrame(tick); } };
  function fit() {
    const w = el.clientWidth, h = el.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    stage.size(Math.round(w * d), Math.round(h * d)); const unit = Math.min(h / 19.6, w / stage.span) * zoom;   // 一個模型單位占幾個點：整台轉一圈都不會出框
    v.fov = 2 * Math.atan(h / 2 / unit / v.dist) * 180 / Math.PI; v.shift = -1 + 2 * (54 + VIEW.at[1] * unit * zoom ** -.5) / h; stage.ink = unit * zoom ** -.4 * d * .0338; kick();
  }
  function tick(t) {
    raf = 0; if (dead) return; if (!cv.isConnected) return end();
    const dt = last ? Math.min(t - last, 60) : 16; let busy = pts.size > 0;
    if (intro) { const k = Math.min((t - (intro < 0 ? (intro = t) : intro)) / 2100, 1), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; v.az = VIEW.az + 360 * (1 - e); busy = k < 1; if (!busy) { intro = 0; v.az = VIEW.az; } }
    else if (!pts.size && (Math.abs(spin) > .004 || Math.abs(tilt) > .004)) { v.az += spin * dt; v.el = Math.max(2, Math.min(62, v.el + tilt * dt)); spin *= .996 ** dt * .985; tilt *= .99 ** dt; busy = true; }
    if (busy) {   // 畫得慢就畫小張一點
      if (last && gear > .5) { slow = slow * .9 + (t - last) * .1; if (slow > 27) { gear = Math.max(.5, gear * .82); slow = 16; } }
      stage.frame({ scale: gear }); stage.i = 0; last = t; raf = requestAnimationFrame(tick);
    } else { last = 0; if (stage.rest()) raf = requestAnimationFrame(tick); }
  }
  const mid = () => { const a = [...pts.values()]; return a.length < 2 ? 0 : Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY, e.timeStamp]); tap = pts.size > 1 ? null : [e.clientX, e.clientY, e.timeStamp]; intro = spin = tilt = 0; kick(); };
  cv.onpointermove = e => {
    const p = pts.get(e.pointerId); if (!p) return; const d0 = mid(), dx = e.clientX - p[0], dy = e.clientY - p[1], dt = Math.max(e.timeStamp - p[2], 1); pts.set(e.pointerId, [e.clientX, e.clientY, e.timeStamp]);
    if (pts.size === 1) { v.az -= dx * .55; v.el = Math.max(2, Math.min(62, v.el + dy * .3)); spin = spin * .5 - dx * .55 / dt * .5; tilt = tilt * .5 + dy * .3 / dt * .5; } else if (d0) { zoom = Math.max(1, Math.min(3, zoom * mid() / d0)); spin = tilt = 0; fit(); }
    kick();
  };
  cv.onpointerup = cv.onpointercancel = e => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (p && e.timeStamp - p[2] > 90) spin = tilt = 0; if (tap && e.type === 'pointerup' && e.timeStamp - tap[2] < 350 && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 8) { onPoke?.(); cv.classList.remove('hop'); void cv.offsetWidth; cv.classList.add('hop'); } tap = null; kick(); };
  cv.ondblclick = () => { zoom = 1; Object.assign(v, { az: VIEW.az, el: VIEW.el }); fit(); };
  cv.onkeydown = e => { const k = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (!k) return; e.preventDefault(); v.az += k[0]; v.el = Math.max(2, Math.min(62, v.el + k[1])); kick(); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); end(); });
  const ro = new ResizeObserver(fit);
  function end(more) { if (dead) return; dead = true; cancelAnimationFrame(raf); ro.disconnect(); stage.end(); cv.remove(); if (more === true) return; rest(); el.classList.remove('on3d'); }   // more：後面還有一台要接手
  try { await first; } catch (e) { end(); throw e; } finally { onBusy(false); }
  if (dead || !el.isConnected) { end(); return null; }
  el.append(cv); el.classList.add('on3d'); live = true; ro.observe(el); fit(); if (!still && !from) { intro = -1; kick(); }
  return { want, real: !!stage.real, view: { az: v.az, el: v.el }, async set(o) { onBusy(true); try { if (await dress(o)) fit(); } finally { onBusy(false); } }, end };
}
