// 行程短片：自己的車沿全程騎一遍，配上天色、站名、海拔和音樂，直接錄成影片檔
import { h, icon, toast, md, weekday, hm, along, dateIn } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import { mount } from './land.js';
import { full, awake, give, save, style } from '../more/full.js';
import { INK, font, pop, ease, load, art, fonts, pen } from '../more/pen.js';
import { audio, tune } from '../more/sound.js';

const W = 360, H = 640, K = 2, COVER = 1500, OPEN = 4300, { min, max, round, sin, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), num = v => round(v).toLocaleString();
const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

function join(trip) {   // 好幾天接成一條路線
  const d = { date: trip.days[0].date, path: [], cum: [], ele: trip.days.every(x => x.ele) ? [] : null, stops: [], km: 0 };
  if (trip.days[0].when) d.when = km => { let at = 0, x = trip.days[0]; for (const y of trip.days) { x = y; if (km <= at + y.km) break; at += y.km; } return x.when(min(km - at, x.km)); };   // 騎過的路：照當時的時間
  for (const x of trip.days) { const at = d.km; x.path.forEach((p, i) => { d.path.push(p); d.cum.push(at + x.cum[i]); d.ele?.push(x.ele[i]); }); for (const p of x.stops) d.stops.push({ ...p, km: p.km == null ? null : p.km + at }); d.km += x.km; }
  return d;
}

// o：騎過的路做短片時才有。{ file(id) 讀照片, long 路線要播幾毫秒, music 配樂, facts 片尾多寫的數字 }
export async function open(trip, over, o = {}) {
  await style(); const cv = h('canvas', { width: W * K, height: H * K }), g = cv.getContext('2d'), host = h('div.filmhost'), bar = h('i'), note = h('p', { role: 'status' }, '畫地形中…'), acts = h('div.fxacts'), stage = h('div.fxstage', null, cv);
  let land = null, ride = null, T = -1, t0 = 0, endAt = 0, rec = null, hush = null, free = null, home = null, cover = null, url = null, quiet = false; const day = join(trip), ymd = [...new Set(trip.days.map(d => d.date))], n = ymd.length, long = o.long || clamp(n * 10500, 15000, 33000), groups = o.file ? day.stops.filter(p => p.photos) : [], count = groups.reduce((a, p) => a + p.photos.length, 0), per = clamp(42000 / max(count, 1), 950, 2300), hold = s => (s.kind === 'clip' ? clamp(((s.dur || 3) - (s.from || 0)) * 1000, 1500, 6000) : per), extra = groups.reduce((a, p) => a + p.photos.reduce((b, s) => b + hold(s), 0), 0), len = (OPEN - COVER + long + extra + 4200) / 1000;
  const film = { low: 150, ms: long, hold: true, frame: dt => frame(dt), meet }, box = full('film', [stage, h('div.fxbar', null, bar), note, acts, host], () => { quiet = true; stop(); land?.destroy(); if (url) URL.revokeObjectURL(url); for (const b of got.values()) b?.pause?.(); got.clear(); });
  const got = new Map(); let show = null, used = 0;   // 路上的照片：先讀好下一個地方的，用完就放掉
  const top = day.ele ? max(...day.ele) : 0, pics = new Map(), dates = `${md(trip.days[0].date)}（${weekday(trip.days[0].date)}）` + (n > 1 ? `～${md(trip.days.at(-1).date)}（${weekday(trip.days.at(-1).date)}）` : '');
  const prof = []; if (day.ele) for (let i = 0; i <= 150; i++) prof.push(along(day.cum, day.ele, i / 150 * day.km) / max(top, 60));
  const fail = msg => { note.textContent = msg; acts.replaceChildren(h('button.btn.big', { type: 'button', onclick: () => box.end() }, '關閉')); };
  try {
    const words = `${trip.title}${dates}天公里最高尺海平面以上第平安騎完出發一起下站${day.stops.map(p => p.n + (p.photos || []).map(s => s.note).join('')).join('')}${trip.days.map(d => d.label).join('')}${(o.facts || []).join('')}`;
    const [l, b, p, w] = await Promise.all([mount(host, { ...trip, days: [day] }, day, { onPick() {}, sticker: () => h('i'), film }), load(R.bikeUrl()), load(R.petUrl()), load(R.petUrl('wave')),
      ...[...new Set(day.stops.filter(p => p.lat).map(A.kindOf))].map(async k => pics.set(k, await art(A.pic(k, 96)))), ...groups.map(async p => pics.set(p.id, await load(p.tiny))), prep(0), fonts(words)]);
    if (!l || box.over) return l?.destroy(); land = l; pics.set('b', b); pics.set('p', p); pics.set('w', w || p); ride = await land.start(film);
    note.textContent = '把車準備好…'; await Promise.race([ride.up, new Promise(r => setTimeout(r, 25000))]); if (box.over) return;
  } catch (e) { return fail(e.message === 'none' ? '這個地區還沒有立體地形，做不了短片' : navigator.onLine ? '這支手機做不了短片' : '第一次做短片要有網路'); }
  home = { ...land.whole({ az: 0, el: 50 }) }; Object.assign(land.c, home, { az: -46, d: home.d * 1.14 }); const type = window.MediaRecorder && cv.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null;
  if (!type) return fail('這支手機的瀏覽器不能錄影'); note.textContent = `長度約 ${round(len)} 秒，錄的時候螢幕不要關`;
  acts.replaceChildren(h('button.btn.big.solid', { type: 'button', onclick: start }, icon('play', 22), '開始錄'));

  function start() {
    const c = audio(), dest = c.createMediaStreamDestination(), both = c.createGain(), parts = [], cut = cv.captureStream(30); both.connect(dest); both.connect(c.destination); cut.addTrack(dest.stream.getAudioTracks()[0]);
    rec = new MediaRecorder(cut, { mimeType: type, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128000 }); rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => { rec = null; if (!quiet) done(new Blob(parts, { type: type.split(';')[0] })); }; rec.onerror = () => { quiet = true; stop(); fail('錄到一半出錯了，關掉再試一次'); };
    acts.replaceChildren(); free = awake(); document.addEventListener('visibilitychange', gone); const go = () => { if (T >= 0 || box.over || !rec) return; hush = tune(both, len, R.tuned(), o.music); t0 = performance.now() - COVER; T = COVER; film.wait = false; }; rec.onstart = go; cover = h('canvas', { width: cv.width, height: cv.height }); cover.getContext('2d').drawImage(cv, 0, 0); film.wait = true; rec.start(1000); setTimeout(go, 6000); note.textContent = '錄影中，螢幕不要關';
  }
  const gone = () => { if (document.hidden && rec) { quiet = true; stop(); fail('切到別的畫面，錄影中斷了。關掉再錄一次'); } };
  function stop() { document.removeEventListener('visibilitychange', gone); free?.(); free = null; hush?.(); hush = null; if (rec?.state === 'recording') rec.stop(); T = -1; }
  function done(blob) {
    const file = new File([blob], `${trip.title}.${/mp4/.test(type) ? 'mp4' : 'webm'}`, { type: blob.type }); url = URL.createObjectURL(blob); land.destroy(); land = null;
    stage.replaceChildren(h('video', { src: url, controls: true, playsInline: true, loop: true, autoplay: true })); bar.parentNode.remove(); note.textContent = /mp4/.test(type) ? `做好了，${(blob.size / 1048576).toFixed(0)} MB` : '做好了。這支手機只能存成 WebM，傳 LINE 時要用「檔案」傳';
    acts.replaceChildren(h('button.btn.big.solid', { type: 'button', onclick: () => give(file, trip.title) }, icon('share', 20), '分享'), h('button.btn.big', { type: 'button', onclick: () => { save(file); toast('影片存到下載資料夾了'); } }, icon('file', 20), '存到手機'));
  }

  /* 一格畫面 */
  function frame(dt = 16) {
    if (box.over || !land || !home) return; if (film.wait) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; return g.drawImage(cover, 0, 0); } if (T >= 0) T = performance.now() - t0; const c = land.c, t = T < 0 ? COVER : T;
    if (T >= 0 && T < OPEN) { const k = ease((T - COVER) / (OPEN - COVER)); Object.assign(c, home, { az: -46 * (1 - k), d: home.d * (1.14 - .14 * k) }); } else if (T >= OPEN && !endAt && film.hold) film.hold = false;
    if (ride?.end3 && !endAt && T > OPEN && !show) { endAt = T; film.hold = true; land.to(land.whole({ az: 18, el: 48 }), 1600); land.sky(null); }
    if (endAt && T - endAt > 4100 && rec?.state === 'recording') stop(); if (T >= 0) bar.style.width = clamp((endAt ? 1 - (4100 - T + endAt) / len / 1000 : (min(T, OPEN) - COVER + ride.km / day.km * long + used + (show ? min(show.t, per) : 0)) / len / 1000) * 100, 0, 100) + '%';
    const li = land.light(), sky = g.createLinearGradient(0, 0, 0, H * .7); sky.addColorStop(0, `rgb(${li.up.map(round)})`); sky.addColorStop(1, `rgb(${li.down.map(round)})`); g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (li.night > .05) { g.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { g.globalAlpha = li.night * (.5 + .5 * sin(t / 400 + i * 2.4)); g.fillRect((i * 97.3) % W, (i * 61.7) % (H * .5), 1.6, 1.6); } g.globalAlpha = 1; }
    g.drawImage(land.cv, 0, 0, W, H); const r = ride, on = T >= OPEN && !endAt;
    for (const m of [...land.marks].filter(m => m.show && (m.p || m.name)).sort((a, b) => b.w - a.w)) m.name ? peak(m) : pin(m, on && r.said?.id === m.p.id && r.said?.km === m.p.km);
    if (on) { g.drawImage(r.cv, r.x - 66, r.y - 109, 132, 132); if (r.said?.n && !show) sign(r); if (show) picture(dt); panel(r); head(r); } if (T < OPEN + 300) title(t); if (endAt) finale(T - endAt);
  }
  const { card, word, fitTo, pill, shout, photo } = pen(g, W);
  function pin(m, hot) {
    if (m.p.tiny && groups.length) { const i = pics.get(m.p.id), past = ride && T >= OPEN && ride.km >= m.p.km - .01; if (!i) return; g.save(); g.translate(m.sx, m.sy); g.globalAlpha = m.back ? .55 : 1; g.beginPath(); g.moveTo(-7, -9); g.lineTo(0, 0); g.lineTo(7, -9); g.fillStyle = INK; g.fill(); g.beginPath(); g.roundRect(-18, -45, 36, 36, 10); g.fillStyle = past ? '#FFC93C' : '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.roundRect(-14, -41, 28, 28, 7); g.clip(); const k = 28 / min(i.width, i.height); g.drawImage(i, -i.width * k / 2, -27 - i.height * k / 2, i.width * k, i.height * k); g.restore(); return; }
    const x = m.sx, y = m.sy, main = m.num, q = hot ? 1.3 : 1; g.save(); g.translate(x, y); g.globalAlpha = m.back && !hot ? .5 : 1; if (!main) { g.beginPath(); g.arc(0, -3, 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke(); return g.restore(); }
    g.scale(q, q); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -16); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(0, -29, 16, 0, 7); g.fillStyle = hot ? '#FFC93C' : '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0B7A52'; g.stroke();
    const i = pics.get(A.kindOf(m.p)); if (i) g.drawImage(i, -11, -40, 22, 22); g.beginPath(); g.arc(13, -42, 8, 0, 7); g.fillStyle = '#0B7A52'; g.fill(); word(String(main), 13, -41.500, font(600, 11, 1), '#fff'); g.restore();
  }
  const peak = m => { word(m.name, m.sx, m.sy - 20, font(800, 12), INK, 'center', '#fff'); word(num(m.alt), m.sx, m.sy - 7, font(600, 11, 1), INK, 'center', '#fff'); };
  function sign(r) { const p = r.said, sub = [p.t, p.alt != null ? `${num(p.alt)} 公尺` : ''].filter(Boolean).join('　'), px = fitTo(p.n, 17, 210), w = max(g.measureText(p.n).width * px / 17, 118) + 30, x = clamp(r.x, w / 2 + 8, W - w / 2 - 8), y = max(r.y - 112, 118); card(x - w / 2, y - 50, w, 48, 15, '#fff'); word(p.n, x, y - 34, font(800, px)); word(sub, x, y - 14, font(600, 14, 1), '#4C5E6B'); }
  function head(r) { const ms = r.ms, px = fitTo(trip.title, 18, 168), w = g.measureText(trip.title).width * px / 18 + 26; card(12, 26, w, 36, 18, '#0B7A52'); word(trip.title, 12 + w / 2, 44.500, font(800, px), '#fff'); if (ms) { const s = `${md(dateIn(trip.tz, ms))}  ${hm(trip.tz, ms)}`; card(W - 126, 26, 114, 36, 18, '#FFC93C'); word(s, W - 69, 44.500, font(600, 18, 1)); } }
  function panel(r) {
    const y = H - 122; card(12, y, W - 24, 104, 20, '#fff'); g.font = font(600, 40, 1); const s = num(r.alt ?? 0), w = g.measureText(s).width; word('海平面以上', 26, y + 20, font(700, 13), '#4C5E6B', 'left'); word(s, 26, y + 47, font(600, 40, 1), INK, 'left'); word('公尺', 32 + w, y + 53, font(800, 16), INK, 'left'); word(`${num(r.km)}／${num(day.km)} 公里`, W - 26, y + 21, font(600, 14, 1), '#4C5E6B', 'right'); if (n > 1) word(`第 ${max(1, 1 + ymd.findIndex(d => ms1(r) <= Date.parse(d + 'T23:59:59Z')))} 天`, W - 26, y + 46, font(800, 17), '#0B7A52', 'right');
    if (prof.length) { const x0 = 26, w = W - 52, b = y + 95, q = r.km / day.km, line = () => { g.beginPath(); g.moveTo(x0, b); prof.forEach((v, i) => g.lineTo(x0 + i / 150 * w, b - 3 - v * 21)); g.lineTo(x0 + w, b); g.closePath(); }; g.fillStyle = '#B5D8E7'; line(); g.fill(); g.save(); g.beginPath(); g.rect(x0, y, w * q, 104); g.clip(); g.fillStyle = '#12996A'; line(); g.fill(); g.restore(); g.beginPath(); g.roundRect(x0 + w * q - 3, b - 27, 6, 29, 3); g.fillStyle = '#FFC93C'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
  }
  const ms1 = r => Date.parse(dateIn(trip.tz, r.ms || 0) + 'T00:00:00Z');
  const buddy = (x, y, w, wave) => { for (const k of ['b', wave ? 'w' : 'p']) { const i = pics.get(k); if (i) g.drawImage(i, x - w / 2, y - w * i.height / i.width, w, w * i.height / i.width); } };
  /* 路上的照片：騎到拍照的地方停下來，一張一張跳出來 */
  async function prep(i) {
    for (const s of groups[i]?.photos || []) if (!got.has(s.id)) { got.set(s.id, undefined); let b = null; try {
      const f = await o.file(s.id), u = URL.createObjectURL(f); if (s.kind === 'clip') { const v = h('video', { muted: true, playsInline: true, preload: 'auto', src: u }); b = await new Promise(ok => { v.onloadeddata = () => { if (!s.from) return ok(v); v.onseeked = () => ok(v); v.currentTime = s.from; }; v.onerror = () => ok(null); setTimeout(ok, 6000, null); v.load(); }); }
      else { const m = await load(u); if (m) { const k = min(1, 1100 / max(m.width, m.height)); b = h('canvas', { width: round(m.width * k), height: round(m.height * k) }); b.getContext('2d').drawImage(m, 0, 0, b.width, b.height); } URL.revokeObjectURL(u); }
    } catch { b = null; } got.set(s.id, b); }
  }
  function meet(p) { const i = groups.indexOf(p); if (i < 0) return false; prep(i).then(() => prep(i + 1)); show = { p, i: 0, t: 0, wait: 0, all: 0 }; film.stay = true; return true; }
  function picture(dt) {
    const L = show.p.photos, s = L[show.i], b = got.get(s.id), last = show.i === L.length - 1; show.all += dt; const veil = a => { g.fillStyle = `rgba(16,26,51,${.46 * a * ease(show.all / 260)})`; g.fillRect(0, 0, W, H); }; if (b === undefined && (show.wait += dt) < 3000) return veil(1);
    if (b?.play && !show.t) { const from = s.from || 0; if (Math.abs(b.currentTime - from) > .05) b.currentTime = from; b.play().catch(() => {}); } show.t += dt; const t = show.t, all = b ? hold(s) : 0, out = last ? clamp((all - t) / 200, 0, 1) : 1; veil(out);
    if (b) { const q = (.72 + .28 * pop(t / 340)) * (1 + .035 * t / all) * (.9 + .1 * out), text = s.note || show.p.n; g.save(); g.globalAlpha = min(1, t / 110) * out; g.translate(W / 2, text ? 280 : 292); g.scale(q, q); const [, hh] = photo(b, 0, 0, 312, text ? 372 : 398, (show.i % 2 ? 1 : -1) * .024); if (text) { const px = fitTo(text, 18, 270), w = g.measureText(text).width * px / 18 + 30; card(-w / 2, hh / 2 - 12, w, 38, 19, '#FFC93C'); word(text, 0, hh / 2 + 8, font(800, px)); } g.restore(); }
    if (t >= all) { used += all; b?.pause?.(); got.delete(s.id); show.t = show.wait = 0; if (++show.i >= L.length) { show = null; film.stay = false; } }
  }
  const hop = (t, at) => 9 * sin(PI * clamp((t - at) / 300, 0, 1));   // 輪流跳一下
  function title(t) {
    const out = ease((t - OPEN + 250) / 450); g.globalAlpha = 1 - out; shout(trip.title, 132 - hop(t, 1750), 1, 60); pill(dates, W / 2, 190 - hop(t, 2000), 1, '#fff'); const list = [n > 1 ? `${n} 天` : null, `${num(day.km)} 公里`, top > 300 ? `最高 ${num(top)} 公尺` : null].filter(Boolean), y = 234; let x = W / 2; g.font = font(800, 16, 1); const ws = list.map(s => g.measureText(s).width + 26), all = ws.reduce((a, b) => a + b + 8, -8); x -= all / 2; list.forEach((s, i) => { pill(s, x + ws[i] / 2, y - hop(t, 2150 + i * 130), 1); x += ws[i] + 8; });
    g.globalAlpha = 1; const go = ease((t - OPEN + 650) / 800); buddy(W / 2 + go * 340, H - 52 + (T < 0 ? 0 : sin(t * .09) * (t < 3500 ? 1.4 : .5)), 262, false);
  }
  function finale(t) {
    const x = W / 2 - 330 * (1 - ease(t / 700)); g.fillStyle = `rgba(20,33,60,${.34 * ease(t / 700)})`; g.fillRect(0, 0, W, H); shout(over ? '平安騎完！' : `${md(trip.days[0].date)} 出發！`, 126, (t - 350) / 420, 58); const L = [`${n > 1 ? n + ' 天 ' : ''}${num(day.km)} 公里`, ...(o.facts || []), over ? '下一趟見' : '一起騎'], two = L.length > 2; g.font = font(800, 16, 1); const ws = L.map(s => g.measureText(s).width + 26); L.forEach((s, i) => { const a = i & ~1, pair = two && a + 1 < L.length, x = pair ? W / 2 + (i & 1 ? 1 : -1) * ((i & 1 ? ws[a] : ws[a + 1]) / 2 + 4) : W / 2; pill(s, x, 190 + (two ? a / 2 : i) * 42, (t - 700 - i * 170) / 320, i === L.length - 1 ? '#fff' : undefined); }); buddy(x, H - 118, 292, t > 700);
    const q = ease((t - 900) / 500); g.globalAlpha = q; word('3275', W / 2, H - 66, font(700, 50, 1), '#fff', 'center', INK, 9); word('ABOVE ALL', W / 2, H - 32, font(600, 15, 1), '#FFD75E', 'center', INK, 5); g.globalAlpha = 1;
  }
}
