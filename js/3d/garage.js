// 試車台：把貼紙圖換成立體的車，手指左右滑就能轉，兩指放大
import { Stage, VIEW } from './show.js';

/* ---------- 請工人算形狀 ---------- */
let W, n = 0; const wait = new Map();
export function ask(o) {   // 在背景算；手機不支援背景工人就直接算
  const here = () => import('./maker.js').then(m => m.make(o));
  if (W === undefined) try {
    W = new Worker(new URL('./maker.js', import.meta.url), { type: 'module' });
    W.onmessage = e => { const t = wait.get(e.data.n); wait.delete(e.data.n); if (t) e.data.err ? t.here().then(t.ok, t.no) : t.ok(e.data.p || null); };
    W.onerror = () => { W = null; for (const t of wait.values()) t.here().then(t.ok, t.no); wait.clear(); };
  } catch { W = null; }
  return W ? new Promise((ok, no) => { wait.set(++n, { ok, no, here }); W.postMessage({ ...o, n }); }) : here();
}
export function rest() { W?.terminate(); W = undefined; wait.clear(); }   // 離開頁面就讓工人下班

/* ---------- 車和夥伴：有變的才重算 ---------- */
export function dresser(stage, onDone) {
  let now = {}, turn = 0;
  return async look => {   // look：{ bike, pet, paint: [主色, 暗面, 亮面], x: 換蠍子管, box: 有旅行箱 }
    const me = ++turn, c = String(look.paint), nb = now.bike !== look.bike, nx = nb || now.x !== look.x || now.box !== look.box, np = nb || now.pet !== look.pet;
    const [b, p] = await Promise.all([nx || now.paint !== c ? ask({ kind: 'bike', bike: look.bike, paint: look.paint, x: look.x, box: look.box, whole: nx }) : null, np ? ask({ kind: 'pet', pet: look.pet, bike: look.bike, paint: look.paint }) : null]);
    if (me !== turn) return false;   // 又改選別台了
    if (b) stage.put('bike', b); if (p) stage.put('pet', p);
    now = { ...look, paint: c }; onDone?.(); return true;
  };
}

// el：試車台的外框；look：目前選的；onBusy(true／false)：正在組裝；onPoke：點了夥伴
export async function open(el, look, onBusy, onPoke) {
  const cv = document.createElement('canvas'), still = matchMedia('(prefers-reduced-motion: reduce)').matches; cv.className = 'cv3d'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '立體的車，左右滑可以轉'); cv.tabIndex = 0;
  const stage = new Stage(cv, { disc: 1 }), v = stage.view; let raf = 0, spin = 0, tilt = 0, intro = 0, zoom = 1, gear = 1, slow = 0, last = 0, dead = false, live = false, tap = null; const pts = new Map();
  const dress = dresser(stage), kick = () => { stage.i = 0; if (!raf && live && !dead) { last = 0; raf = requestAnimationFrame(tick); } };
  function fit() {
    const w = el.clientWidth, h = el.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    stage.size(Math.round(w * d), Math.round(h * d)); const unit = Math.min(h / 19.6, w / 18.6) * zoom;   // 一個模型單位占幾個點：整台轉一圈都不會出框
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
  function end() { if (dead) return; dead = true; cancelAnimationFrame(raf); ro.disconnect(); rest(); stage.end(); cv.remove(); el.classList.remove('on3d'); }
  onBusy(true);
  try { await dress(look); } catch (e) { end(); throw e; } finally { onBusy(false); }
  if (dead || !el.isConnected) { end(); return null; }
  el.append(cv); el.classList.add('on3d'); live = true; ro.observe(el); fit(); if (!still) { intro = -1; kick(); }
  return { async set(o) { onBusy(true); try { if (await dress(o)) kick(); } finally { onBusy(false); } }, end };
}
