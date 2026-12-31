// 記錄中的大畫面：地圖上畫出騎過的路，下面是數字和按鈕。拍照、錄短片、口袋模式也在這裡
import { h, icon, toast, now } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import { leaflet, fit, TILE } from '../map.js';
import { word, clock, kms, float } from '../rec.js';
import * as N from '../native.js';
import { full, style } from './full.js';
import { camera } from './aim.js';
import { shutter, ding } from './sound.js';
import * as T from './trail.js';

const { round, min, max } = Math, num = v => (v == null ? '–' : round(v).toLocaleString()), here = p => (p[0] > 21 && p[0] < 26.6 && p[1] > 117.9 && p[1] < 122.6 ? 'tw' : 'other'), CLIP = 10, MAP = 'https://www.google.com/maps/@?api=1&map_action=map';
export const pinOf = s => h('span.shotpin' + (s.kind === 'clip' ? '.clip' : ''), { style: { 'background-image': `url(${s.tiny})` } });

export async function open({ finish, env }) {
  if (!T.state()) return; await style(); const F = float(), n = {}, cell = (k, name, big) => h('div' + (big ? '.big' : ''), null, h('small', null, name), n[k] = h('b', null, '–')), flag = h('div.lgflag', { role: 'status' }, h('i.recdot'), h('span')), mapEl = h('div.lgmap'), note = h('p.lgnote'), bar = h('div.lgbar');
  const find = h('button.lgme', { type: 'button', 'aria-label': '回到我的位置', onclick: () => { follow = true; draw(true); } }, icon('me', 26)), nav = h('a.dbtn.round', { href: MAP, target: '_blank', rel: 'noopener' }, icon('nav', 28), '導航'), hide = h('button.lgpock', { type: 'button', onclick: () => pocket() }, icon('lock', 20), '放口袋'); let m = null, L = null, lines = [], dot = null, pins = null, seen = -1, follow = true, last = '', was = null;
  const box = full('logs', [h('div.lgview', null, mapEl, flag, hide, find), h('div.lgside', null, h('div.lgnums', null, cell('v', '現在時速', 1), cell('km', '公里', 1), cell('ms', '時間', 1), cell('top', '最高時速'), cell('alt', '海拔（公尺）'), cell('up', '爬升（公尺）')), note, bar)], () => { off(); m?.remove(); });
  const btn = (kids, fn, cls) => h('button.dbtn' + (cls || ''), { type: 'button', onclick: fn }, kids), off = T.hear(s => { if (!s) return box.end(); draw(); });
  function draw(jump) {
    const s = T.state(); if (!s || box.over) return; const [w, bad] = word(), fresh = Date.now() - s.at < 8000; flag.lastChild.textContent = s.paused ? `暫停了・休息 ${clock(now() - s.since)}` : w; flag.className = 'lgflag' + (s.paused ? ' held' : bad ? ' bad' : '');
    n.v.textContent = s.paused || !fresh || s.v == null ? '–' : round(s.v * 3.6); n.km.textContent = kms(s.km); n.ms.textContent = clock(T.lasted(s)); n.top.textContent = round(s.top.v * 3.6) || '–'; n.alt.textContent = num(s.alt); n.up.textContent = num(s.up);
    note.textContent = [s.move > 6e4 ? `平均 ${round(s.km / s.move * 36e5)}` : null, s.high ? `最高到 ${num(s.high.alt)} 公尺` : null, max(...s.lean) > 8 ? `傾角 左 ${round(s.lean[0])}° 右 ${round(s.lean[1])}°` : null, s.gap > .3 ? `${kms(s.gap)} 公里是補的` : null].filter(Boolean).join('・') || (N.on ? '切去導航、關螢幕都會繼續記' : F.ready() ? '切去導航也會繼續記' : ''); hide.hidden = s.paused || N.on; nav.href = env().nav?.() || MAP;
    if (was !== s.paused) { was = s.paused; box.el.classList.toggle('held', was); bar.replaceChildren(btn([A.pic('cam', 32), '拍照'], () => shoot(), '.round'), ...(was ? [btn([icon('play', 30), '繼續'], () => { navigator.vibrate?.(40); T.go(env(true).ok); F.arm(); }, '.goon'), btn([icon('stop', 30), '結束'], finish, '.over')] : [btn([icon('pause', 32), '暫停'], () => { navigator.vibrate?.(40); T.pause(); }, '.hold'), nav])); }   // 先暫停才看得到結束，不會誤按
    if (!m) return; const all = T.trace, p = s.last && [s.last.lat, s.last.lon];
    all.forEach((seg, i) => { const o = lines[i] ||= { n: 0, a: L.polyline([], { color: '#22303D', weight: 9, interactive: false }).addTo(m), b: L.polyline([], { color: '#FFC93C', weight: 5, interactive: false }).addTo(m) }; for (; o.n < seg.length; o.n++) { o.a.addLatLng(seg[o.n]); o.b.addLatLng(seg[o.n]); } });
    if (p) { if (!dot) dot = L.marker(p, { interactive: false, zIndexOffset: 900, icon: L.divIcon({ className: '', iconSize: [46, 44], html: h('span.medot', null, R.face(46)) }) }).addTo(m); const k = p.join(); if (k !== last || jump) { last = k; dot.setLatLng(p); if (follow) m.setView(p, max(m.getZoom(), 14), { animate: !jump }); } }
    if (seen !== s.shots) { seen = s.shots; T.shots(s.id).then(l => { if (!m || box.over) return; pins?.remove(); pins = L.layerGroup(l.filter(x => x.lat != null).map(x => L.marker([x.lat, x.lon], { interactive: false, icon: L.divIcon({ className: '', iconSize: [42, 42], iconAnchor: [21, 48], html: pinOf(x) }) }))).addTo(m); }, () => {}); }
  }
  function pocket() {   // 螢幕變黑、不怕誤觸，定位照跑。按滿兩秒、放開手才解鎖，不然放開的那一下會按到底下的「暫停」
    const t = h('b'), k = h('span'), tag = document.createTextNode('按住兩秒解鎖'), el = h('div.pock', { role: 'dialog', 'aria-label': '口袋模式，按住兩秒解鎖' }, h('div', null, t, k), h('p', null, h('i'), tag)); let hold = 0, free = false; const paint = s => { if (!s) return; t.textContent = clock(T.lasted(s)); k.textContent = `${kms(s.km)} 公里`; el.style.setProperty('--y', `${round(Date.now() / 6e4) % 9 * 14 - 56}px`); }, stop = T.hear(paint);
    const out = async () => { stop(); if (document.fullscreenElement === el) await document.exitFullscreen().catch(() => {}); el.remove(); F.arm(); };   // 先退一層全螢幕再拿掉，外面那層才會留著
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); el.classList.add('hold'); hold = setTimeout(() => { free = true; tag.data = '好了，放開手'; navigator.vibrate?.(60); }, 2000); };
    el.onpointerup = el.onpointercancel = () => { clearTimeout(hold); if (free) return setTimeout(out, 60); el.classList.remove('hold'); }; el.oncontextmenu = e => e.preventDefault();
    paint(T.state()); box.el.append(el); el.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  }
  draw(); try { L = await leaflet(); } catch { return; } if (box.over) return;
  const p0 = T.trace.flat().at(-1), way = T.route(); m = fit(L.map(mapEl, { zoomControl: false, zoomSnap: .5, preferCanvas: true })).setView(p0 || way?.[0] || [23.700, 120.900], p0 || way ? 15 : 7); m.attributionControl.setPrefix(false).setPosition('bottomleft'); const t = TILE[here(p0 || way?.[0] || [23.7, 120.9])]; L.tileLayer(t[0], t[1]).addTo(m); m.on('dragstart', () => { follow = false; }); m.on('resize', () => { if (follow) draw(true); });   // 手機轉方向時，自己還是在正中間
 
  if (way) L.polyline(way, { color: '#0B7A52', weight: 5, opacity: .55, dashArray: '1 9', interactive: false }).addTo(m); draw(true);
}

/* ---------- 拍照、錄短片 ---------- */
export async function shoot() {
  if (!T.state()) return toast('先打開路線記錄'); await style(); const F = float(), video = h('video', { playsInline: true, muted: true, autoplay: true }), tip = h('div.camtip'), pick = h('input', { type: 'file', accept: 'image/*,video/*', multiple: true, hidden: true }), shot = h('button.shot', { type: 'button', 'aria-label': '拍照', onclick: () => fire() }), last = h('button.camlast', { type: 'button', 'aria-label': '剛才拍的', hidden: true }), tag = h('div.camtag.small', null, h('b'), h('span'));
  let back = true, clip = false, busy = false, rec = null, mine = 0; const mode = h('div.cammode', { role: 'group' }, ['拍照', `錄 ${CLIP} 秒`].map((s, i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: () => { if (rec) return; clip = !!i; mode.childNodes.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); shot.classList.toggle('film', clip); shot.setAttribute('aria-label', clip ? '開始錄影' : '拍照'); } }, s)));
  const box = full('cam', [h('div.camview', null, video, tip), tag, last, mode, h('div.cambar', null, h('button.fxb', { type: 'button', onclick: () => pick.click() }, icon('file', 22), '相簿'), shot, h('button.fxb', { type: 'button', onclick: () => { if (rec) return; back = !back; lens(); } }, icon('turn', 22), '換鏡頭')), pick], () => { off(); deaf(); clearInterval(tick); quiet = true; if (rec?.state === 'recording') rec.stop(); camera.stop(video); }); let quiet = false;
  const say = s => { tip.textContent = s; tip.classList.remove('on'); void tip.offsetWidth; tip.classList.add('on'); }, label = () => { const s = T.state(); if (!s) return box.end(); tag.firstChild.textContent = s.alt != null ? `海平面以上 ${num(s.alt)} 公尺` : '照片會釘在現在的位置'; tag.lastChild.textContent = `第 ${kms(s.km)} 公里${s.now != null ? `・${s.now}°` : ''}`; }, off = T.hear(label), deaf = F.hear(w => { if (!N.on) return w === 'small' && box.end(); if (w === 'small' && !rec) camera.stop(video); else if (w === 'home' && !video.srcObject) lens(); }), tick = setInterval(label, 2000); label();
  const got = s => { mine++; last.hidden = false; last.style.backgroundImage = `url(${s.tiny})`; last.replaceChildren(h('i', null, String(mine))); last.classList.remove('pop'); void last.offsetWidth; last.classList.add('pop'); };
  async function lens() { box.el.classList.toggle('self', !back); box.el.classList.remove('pic'); try { await camera(video, back); if (box.over) camera.stop(video); } catch { box.el.classList.add('pic'); say('打不開鏡頭，可以按「相簿」選照片'); } }
  async function fire() {
    if (rec) return rec.stop(); if (busy) return; if (!video.videoWidth) return say('鏡頭還沒準備好'); if (clip) return roll(); busy = true; shutter(); navigator.vibrate?.(30); box.el.classList.remove('flash'); void box.el.offsetWidth; box.el.classList.add('flash');
    try { const { blob, ...p } = await T.shrink(video, !back), s = await T.shot(blob, 'pic', p); if (s) { got(s); say('拍好了，釘在這裡'); } } catch { say('這張沒存成功，手機空間可能滿了'); } finally { busy = false; }
  }
  async function roll() {
    const type = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type) return say('這支手機不能錄影片'); const { blob: _, ...p } = await T.shrink(video, false), parts = [], t0 = performance.now(), r = rec = new MediaRecorder(video.srcObject, { mimeType: type, videoBitsPerSecond: 5e6 });
    const stop = setTimeout(() => r.state === 'recording' && r.stop(), CLIP * 1000); r.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; r.onstop = async () => { clearTimeout(stop); rec = null; shot.classList.remove('going'); const dur = (performance.now() - t0) / 1000; if (dur < .8) return quiet || say('太短了，再錄一次'); try { const s = await T.shot(new Blob(parts, { type: type.split(';')[0] }), 'clip', { ...p, dur: min(dur, CLIP) }); if (s && !quiet) { got(s); say('錄好了，釘在這裡'); } } catch { quiet || say('沒存成功，手機空間可能滿了'); } };
    ding(1); r.start(500); shot.style.setProperty('--long', CLIP + 's'); shot.classList.add('going'); say('錄影中，再按一次停');
  }
  pick.onchange = async () => { const f = [...pick.files]; pick.value = ''; if (!f.length) return; say(`放進 ${f.length} 張…`); const [ok, bad] = await T.bring(f); ok.forEach(got); say(bad ? `放進 ${ok.length} 張，${bad} 張打不開` : `放進 ${ok.length} 張，照拍攝時間排好了`); };
  last.onclick = () => box.end(); await lens();
}
