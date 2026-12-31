// 跟車合照：鏡頭畫面上放自己的立體車和夥伴，拍了就能分享。沒有鏡頭可以選相簿裡的照片
import { h, icon, toast } from '../util.js';
import { dresser, rest, theater } from './garage.js';
import { full, give, style } from '../more/full.js';
import { aim, camera } from '../more/aim.js';
import { shutter } from '../more/sound.js';
import { bikeUrl, petUrl } from '../rider.js';

const { min, max, atan2, hypot, PI, round } = Math, rad = PI / 180, clamp = (v, a, b) => max(a, min(b, v)), turn = a => ((a + 180) % 360 + 360) % 360 - 180;
// 選寫實但手機畫不動立體的：用畫好的圖（影子也在圖上），只能移動和放大
async function flat(cv) {
  const L = await Promise.all([bikeUrl(), petUrl('wave')].map(async src => { const i = new Image(); i.src = src; await i.decode(); return i; })), g = cv.getContext('2d'); let n = 0, done = false;
  return { i: 0, view: {}, size(w) { cv.width = cv.height = n = w; done = false; }, frame() { if (done) return; done = true; for (const i of L) g.drawImage(i, n * .02, 0, n * .96, n); }, rest() { const was = done; this.frame(); return !was; }, end() {}, cv };
}
export async function open({ look, tag, ok, keep }) {   // tag()：寫在照片角落的字；ok：能不能用動作感應器；keep：正在記路線，照片也放進去
  await style(); const video = h('video', { playsInline: true, muted: true, autoplay: true }), pic = h('img', { alt: '' }), hold = h('canvas'), tip = h('div.camtip', null, '組裝中…'), words = tag(), cap = h('button.camtag', { type: 'button', 'aria-pressed': 'true', 'aria-label': '照片上的字，點一下拿掉', onclick: () => { cap.setAttribute('aria-pressed', String(cap.getAttribute('aria-pressed') !== 'true')); } }, h('b', null, words[0]), h('span', null, words[1]));
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = file.files[0]; if (!f) return; camera.stop(video); pic.src = URL.createObjectURL(f); still = true; box.el.classList.add('pic'); } }), pickOne = () => file.click();
  const bar = h('div.cambar', null, h('button.fxb', { type: 'button', onclick: pickOne }, icon('file', 22), '相簿'), h('button.shot', { type: 'button', 'aria-label': '拍照', onclick: snap }), h('button.fxb', { type: 'button', onclick: () => { back = !back; lens(); } }, icon('turn', 22), '換鏡頭')), stage0 = h('div.camview', null, video, pic, hold, tip); let cv = hold;
  let back = true, still = false, off = null, raf = 0, live = false, base = null, last = null; const o = { x: 0, y: 0, s: 1 }, pts = new Map(), box = full('cam', [stage0, cap, bar, file], () => { off?.(); camera.stop(video); cancelAnimationFrame(raf); rest(); stage?.end(); });
  let stage = null, S = 300; const kick = () => { if (stage) stage.i = 0; if (!raf && live) raf = requestAnimationFrame(step); };
  const eye = lens(); try { stage = await theater(look, { rim: 0, dim: look.real ? .7 : .5 }); } catch { if (!look.real) { box.end(); return toast('這支手機開不了立體版'); } }
  let pic2 = false; if (look.real && !stage?.real) { stage?.end(); try { stage = await flat(h('canvas')); pic2 = true; } catch { stage = null; box.end(); return toast('這支手機開不了立體版'); } } if (box.over) return stage.end();
  cv = stage.cv; hold.replaceWith(cv);
  const v = stage.view; v.el = 10;
  const W = () => stage0.clientWidth, H = () => stage0.clientHeight, put = () => { cv.style.transform = `translate(${(o.x - S / 2).toFixed(1)}px,${(o.y - S * .58).toFixed(1)}px) scale(${o.s.toFixed(3)})`; };
  function size(k = min(devicePixelRatio || 1, 2) * clamp(o.s, .6, 1.6)) { const n = round(clamp(S * k, 200, stage.real ? 1200 : 1500)), u = S / (stage.real ? stage.span + 1 : 21.5); cv.style.width = cv.style.height = S + 'px'; stage.size(n, n); stage.ink = n / 21.5 * .036; v.dist = 46; v.fov = 2 * atan2(S / 2 / u, v.dist) / rad; }
  function step() { raf = 0; if (box.over) return; put(); if (pts.size) { stage.frame({ scale: .7 }); stage.i = 0; } else if (!stage.rest()) return; raf = requestAnimationFrame(step); }
  async function lens() { still = false; box.el.classList.remove('pic'); box.el.classList.toggle('self', !back); try { await camera(video, back); if (box.over) camera.stop(video); } catch { box.el.classList.add('pic'); if (live) say('沒有鏡頭，按「相簿」選一張照片'); } }
  const say = s => { tip.textContent = s; tip.classList.remove('on'); void tip.offsetWidth; tip.classList.add('on'); };
  const two = () => { const [p, q] = [...pts.values()]; return { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, l: hypot(p[0] - q[0], p[1] - q[1]), a: atan2(q[1] - p[1], q[0] - p[0]) }; };
  stage0.onpointerdown = e => { stage0.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); kick(); };
  stage0.onpointermove = e => { const p = pts.get(e.pointerId); if (!p || !live) return; const a = pts.size === 2 ? two() : null, dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (a) { const b = two(); o.s = clamp(o.s * b.l / max(a.l, 20), .35, 3); v.az -= turn((b.a - a.a) / rad) * 1.6; o.x += b.x - a.x; o.y += b.y - a.y; } else if (pts.size === 1) { o.x += dx; o.y += dy; } base = null; kick(); };
  stage0.onpointerup = stage0.onpointercancel = e => { pts.delete(e.pointerId); if (!pts.size && live) { size(); base = null; } kick(); };
  stage0.addEventListener('wheel', e => { e.preventDefault(); e.shiftKey ? v.az += e.deltaY * .2 : o.s = clamp(o.s * Math.exp(-e.deltaY * .001), .35, 3); size(); kick(); }, { passive: false });
  ok.then(y => { if (!y || box.over) return; off = aim(a => { last = a; if (!live || still || pts.size) return; if (!base) base = { az: a.az, el: a.el, x: o.x, y: o.y }; const q = H() / 64, x = base.x - turn(a.az - base.az) * q, y = base.y + (a.el - base.el) * q, el = clamp(6 - a.el, 2, 58); if (hypot(x - o.x, y - o.y) < .6 && Math.abs(el - v.el) < .7) return; o.x = x; o.y = y; if (Math.abs(el - v.el) >= .7) { v.el = el; kick(); } else put(); }); });   // 轉手機時，車留在原來的地方
  if (!pic2) { try { await dresser(stage)(look); } catch { box.end(); return toast('這支手機開不了立體版'); } rest(); } if (box.over) return;
  S = min(W(), H()) * .86; o.x = W() / 2; o.y = H() * (H() < 480 ? .56 : .53); live = true; size(); box.el.classList.add('live'); kick(); eye.then(() => { if (!box.over) say(video.srcObject || still ? pic2 ? '一指移動，兩指放大' : '一指移動，兩指放大、轉方向' : '沒有鏡頭，按「相簿」選一張照片'); });

  async function snap() {
    if (!live) return; const src = still ? pic : video, sw = still ? pic.naturalWidth : video.videoWidth, sh = still ? pic.naturalHeight : video.videoHeight; if (!sw) return say('先打開鏡頭，或選一張照片');
    shutter(); navigator.vibrate?.(30); const w = W(), q = H(), k = max(1080 / w, 2), c = h('canvas', { width: round(w * k), height: round(q * k) }), g = c.getContext('2d'), f = max(w / sw, q / sh); g.scale(k, k);
    g.save(); if (!still && !back) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(src, (w - sw * f) / 2, (q - sh * f) / 2, sw * f, sh * f); g.restore();
    live = false; cancelAnimationFrame(raf); raf = 0; size(k * o.s); stage.i = 0; if (stage.real) { say('沖洗中…'); while (!box.over && stage.rest()) await new Promise(requestAnimationFrame); if (box.over) return; } else for (let i = 0; i < 10; i++) stage.rest();
    g.drawImage(cv, o.x - S / 2 * o.s, o.y - S * .58 - S / 2 * (o.s - 1), S * o.s, S * o.s); live = true; size(); kick();
    if (cap.getAttribute('aria-pressed') === 'true') { const F = (z, n) => `${n ? 600 : 800} ${z}px ${n ? 'Fredoka,' : ''}"Chiron GoRound TC",system-ui,sans-serif`; g.font = F(17); const a = g.measureText(words[0]).width; g.font = F(13, 1); const b = max(a, g.measureText(words[1]).width) + 28, y = q - 74; for (const [d, col] of [[3.5, '#22303D'], [0, '#fff']]) { g.beginPath(); g.roundRect(14, y + d, b, 54, 16); g.fillStyle = col; g.fill(); } g.lineWidth = 2.5; g.strokeStyle = '#22303D'; g.stroke(); g.fillStyle = '#22303D'; g.textBaseline = 'middle'; g.font = F(17); g.fillText(words[0], 28, y + 20); g.fillStyle = '#4C5E6B'; g.font = F(13, 1); g.fillText(words[1], 28, y + 40); }
    c.toBlob(b => { if (!b || box.over) return; keep?.(b).then(() => toast('也放進這趟的路線記錄了'), () => {}); const f = new File([b], `3275-${Date.now()}.jpg`, { type: 'image/jpeg' }), u = URL.createObjectURL(b), show = h('div.camshot', null, h('img', { src: u, alt: '拍好的照片' }), h('div.fxacts', null, h('button.btn.big.solid', { type: 'button', onclick: () => give(f) }, icon('share', 20), '分享、存檔'), h('button.btn.big', { type: 'button', onclick: () => { show.remove(); URL.revokeObjectURL(u); } }, '再拍一張'))); box.el.append(show); }, 'image/jpeg', .92);
  }
  return { o, v, snap };
}
