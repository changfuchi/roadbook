// 行程短片：自己的車沿全程騎一遍，配上天色、站名、海拔和音樂，直接錄成影片檔
import { h, icon, toast, md, weekday, hm, along, dateIn } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import { mount } from './land.js';
import { full, awake, give, save, style } from '../more/full.js';
import { audio, tune } from '../more/sound.js';

const W = 360, H = 640, K = 2, COVER = 1500, OPEN = 4300, INK = '#22303D', { min, max, round, sin, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), num = v => round(v).toLocaleString();
const font = (w, px, n) => `${w} ${px}px ${n ? 'Fredoka,' : ''}"Chiron GoRound TC",system-ui,"Microsoft JhengHei",sans-serif`, pop = t => { t = clamp(t, 0, 1) - 1; return max(0, 1 + 2.7 * t ** 3 + 1.7 * t ** 2); }, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }), art = el => load('data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(el)));

function join(trip) {   // 好幾天接成一條路線
  const d = { date: trip.days[0].date, path: [], cum: [], ele: trip.days.every(x => x.ele) ? [] : null, stops: [], km: 0 };
  for (const x of trip.days) { const at = d.km; x.path.forEach((p, i) => { d.path.push(p); d.cum.push(at + x.cum[i]); d.ele?.push(x.ele[i]); }); for (const p of x.stops) d.stops.push({ ...p, km: p.km == null ? null : p.km + at }); d.km += x.km; }
  return d;
}

export async function open(trip, over) {
  await style(); const cv = h('canvas', { width: W * K, height: H * K }), g = cv.getContext('2d'), host = h('div.filmhost'), bar = h('i'), note = h('p', { role: 'status' }, '畫地形中…'), acts = h('div.fxacts'), stage = h('div.fxstage', null, cv);
  let land = null, ride = null, T = -1, t0 = 0, endAt = 0, rec = null, hush = null, free = null, home = null, cover = null, url = null, quiet = false; const day = join(trip), n = trip.days.length, long = clamp(n * 10500, 15000, 33000), len = (OPEN - COVER + long + 4200) / 1000;
  const film = { low: 150, ms: long, hold: true, frame: () => frame() }, box = full('film', [stage, h('div.fxbar', null, bar), note, acts, host], () => { quiet = true; stop(); land?.destroy(); if (url) URL.revokeObjectURL(url); });
  const top = day.ele ? max(...day.ele) : 0, pics = new Map(), dates = `${md(trip.days[0].date)}（${weekday(trip.days[0].date)}）` + (n > 1 ? `～${md(trip.days.at(-1).date)}（${weekday(trip.days.at(-1).date)}）` : ''), { pet, bike, paint } = R.picked();
  const prof = []; if (day.ele) for (let i = 0; i <= 150; i++) prof.push(along(day.cum, day.ele, i / 150 * day.km) / max(top, 60));
  const fail = msg => { note.textContent = msg; acts.replaceChildren(h('button.btn.big', { type: 'button', onclick: () => box.end() }, '關閉')); };
  try {
    const words = `${trip.title}${dates}天公里最高尺海平面以上第平安騎完出發一起下站${day.stops.map(p => p.n).join('')}${trip.days.map(d => d.label).join('')}`;
    const [l, b, p, w] = await Promise.all([mount(host, { ...trip, days: [day] }, day, { onPick() {}, sticker: () => h('i'), film }), load(`art/b-${bike}-${paint}.webp`), load(`art/p-${pet}-${bike}-happy.webp`), load(`art/p-${pet}-${bike}-wave.webp`),
      ...[...new Set(day.stops.filter(p => p.lat).map(A.kindOf))].map(async k => pics.set(k, await art(A.pic(k, 96)))), Promise.race([Promise.all([document.fonts.load(font(500, 30), words), document.fonts.load(font(600, 30, 1), '0123456789')]), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {})]);
    if (!l || box.over) return l?.destroy(); land = l; pics.set('b', b); pics.set('p', p); pics.set('w', w || p); ride = await land.start(film);
  } catch (e) { return fail(e.message === 'none' ? '這個地區還沒有立體地形，做不了短片' : navigator.onLine ? '這支手機做不了短片' : '第一次做短片要有網路'); }
  home = { ...land.whole({ az: 0, el: 50 }) }; Object.assign(land.c, home, { az: -46, d: home.d * 1.14 }); const type = window.MediaRecorder && cv.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null;
  if (!type) return fail('這支手機的瀏覽器不能錄影'); note.textContent = `長度約 ${round(len)} 秒，錄的時候螢幕不要關`;
  acts.replaceChildren(h('button.btn.big.solid', { type: 'button', onclick: start }, icon('play', 22), '開始錄'));

  function start() {
    const c = audio(), dest = c.createMediaStreamDestination(), both = c.createGain(), parts = [], cut = cv.captureStream(30); both.connect(dest); both.connect(c.destination); cut.addTrack(dest.stream.getAudioTracks()[0]);
    rec = new MediaRecorder(cut, { mimeType: type, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128000 }); rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => { rec = null; if (!quiet) done(new Blob(parts, { type: type.split(';')[0] })); }; rec.onerror = () => { quiet = true; stop(); fail('錄到一半出錯了，關掉再試一次'); };
    acts.replaceChildren(); free = awake(); document.addEventListener('visibilitychange', gone); const go = () => { if (T >= 0 || box.over || !rec) return; hush = tune(both, len, bike); t0 = performance.now() - COVER; T = COVER; film.wait = false; }; rec.onstart = go; cover = h('canvas', { width: cv.width, height: cv.height }); cover.getContext('2d').drawImage(cv, 0, 0); film.wait = true; rec.start(1000); setTimeout(go, 6000); note.textContent = '錄影中，螢幕不要關';
  }
  const gone = () => { if (document.hidden && rec) { quiet = true; stop(); fail('切到別的畫面，錄影中斷了。關掉再錄一次'); } };
  function stop() { document.removeEventListener('visibilitychange', gone); free?.(); free = null; hush?.(); hush = null; if (rec?.state === 'recording') rec.stop(); T = -1; }
  function done(blob) {
    const file = new File([blob], `${trip.title}.${/mp4/.test(type) ? 'mp4' : 'webm'}`, { type: blob.type }); url = URL.createObjectURL(blob); land.destroy(); land = null;
    stage.replaceChildren(h('video', { src: url, controls: true, playsInline: true, loop: true, autoplay: true })); bar.parentNode.remove(); note.textContent = /mp4/.test(type) ? `做好了，${(blob.size / 1048576).toFixed(0)} MB` : '做好了。這支手機只能存成 WebM，傳 LINE 時要用「檔案」傳';
    acts.replaceChildren(h('button.btn.big.solid', { type: 'button', onclick: () => give(file, trip.title) }, icon('share', 20), '分享'), h('button.btn.big', { type: 'button', onclick: () => { save(file); toast('影片存到下載資料夾了'); } }, icon('file', 20), '存到手機'));
  }

  /* 一格畫面 */
  function frame() {
    if (box.over || !land || !home) return; if (film.wait) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; return g.drawImage(cover, 0, 0); } if (T >= 0) T = performance.now() - t0; const c = land.c, t = T < 0 ? COVER : T;
    if (T >= 0 && T < OPEN) { const k = ease((T - COVER) / (OPEN - COVER)); Object.assign(c, home, { az: -46 * (1 - k), d: home.d * (1.14 - .14 * k) }); } else if (T >= OPEN && !endAt && film.hold) film.hold = false;
    if (ride?.end3 && !endAt && T > OPEN) { endAt = T; film.hold = true; land.to(land.whole({ az: 18, el: 48 }), 1600); land.sky(null); }
    if (endAt && T - endAt > 4100 && rec?.state === 'recording') stop(); if (T >= 0) bar.style.width = clamp((endAt ? 1 - (4100 - T + endAt) / len / 1000 : (min(T, OPEN) - COVER + ride.km / day.km * long) / len / 1000) * 100, 0, 100) + '%';
    const li = land.light(), sky = g.createLinearGradient(0, 0, 0, H * .7); sky.addColorStop(0, `rgb(${li.up.map(round)})`); sky.addColorStop(1, `rgb(${li.down.map(round)})`); g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (li.night > .05) { g.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { g.globalAlpha = li.night * (.5 + .5 * sin(t / 400 + i * 2.4)); g.fillRect((i * 97.3) % W, (i * 61.7) % (H * .5), 1.6, 1.6); } g.globalAlpha = 1; }
    g.drawImage(land.cv, 0, 0, W, H); const r = ride, on = T >= OPEN && !endAt;
    for (const m of [...land.marks].filter(m => m.show && (m.p || m.name)).sort((a, b) => b.w - a.w)) m.name ? peak(m) : pin(m, on && r.said?.id === m.p.id && r.said?.km === m.p.km);
    if (on) { g.drawImage(r.cv, r.x - 66, r.y - 109, 132, 132); if (r.said) sign(r); panel(r); head(r); } if (T < OPEN + 300) title(t); if (endAt) finale(T - endAt);
  }
  const card = (x, y, w, q, r, fill) => { g.beginPath(); g.roundRect(x, y + 3.5, w, q, r); g.fillStyle = INK; g.fill(); g.beginPath(); g.roundRect(x, y, w, q, r); g.fillStyle = fill; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); };
  const word = (s, x, y, f, fill = INK, align = 'center', halo, wide = 4) => { g.font = f; g.textAlign = align; g.textBaseline = 'middle'; if (halo) { g.lineJoin = 'round'; g.lineWidth = wide; g.strokeStyle = halo; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); return g.measureText(s).width; };
  const fitTo = (s, px, room, n) => { g.font = font(800, px, n); return min(px, px * room / g.measureText(s).width); };
  function pin(m, hot) {
    const x = m.sx, y = m.sy, main = m.num, q = hot ? 1.3 : 1; g.save(); g.translate(x, y); g.globalAlpha = m.back && !hot ? .5 : 1; if (!main) { g.beginPath(); g.arc(0, -3, 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke(); return g.restore(); }
    g.scale(q, q); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -16); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(0, -29, 16, 0, 7); g.fillStyle = hot ? '#FFC93C' : '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0B7A52'; g.stroke();
    const i = pics.get(A.kindOf(m.p)); if (i) g.drawImage(i, -11, -40, 22, 22); g.beginPath(); g.arc(13, -42, 8, 0, 7); g.fillStyle = '#0B7A52'; g.fill(); word(String(main), 13, -41.500, font(600, 11, 1), '#fff'); g.restore();
  }
  const peak = m => { word(m.name, m.sx, m.sy - 20, font(800, 12), INK, 'center', '#fff'); word(num(m.alt), m.sx, m.sy - 7, font(600, 11, 1), INK, 'center', '#fff'); };
  function sign(r) { const p = r.said, sub = [p.t, p.alt != null ? `${num(p.alt)} 公尺` : ''].filter(Boolean).join('　'), px = fitTo(p.n, 17, 210), w = max(g.measureText(p.n).width * px / 17, 118) + 30, x = clamp(r.x, w / 2 + 8, W - w / 2 - 8), y = max(r.y - 112, 118); card(x - w / 2, y - 50, w, 48, 15, '#fff'); word(p.n, x, y - 34, font(800, px)); word(sub, x, y - 14, font(600, 14, 1), '#4C5E6B'); }
  function head(r) { const ms = r.ms, px = fitTo(trip.title, 18, 168), w = g.measureText(trip.title).width * px / 18 + 26; card(12, 26, w, 36, 18, '#0B7A52'); word(trip.title, 12 + w / 2, 44.500, font(800, px), '#fff'); if (ms) { const s = `${md(dateIn(trip.tz, ms))}  ${hm(trip.tz, ms)}`; card(W - 126, 26, 114, 36, 18, '#FFC93C'); word(s, W - 69, 44.500, font(600, 18, 1)); } }
  function panel(r) {
    const y = H - 122; card(12, y, W - 24, 104, 20, '#fff'); g.font = font(600, 40, 1); const s = num(r.alt ?? 0), w = g.measureText(s).width; word('海平面以上', 26, y + 20, font(700, 13), '#4C5E6B', 'left'); word(s, 26, y + 47, font(600, 40, 1), INK, 'left'); word('公尺', 32 + w, y + 53, font(800, 16), INK, 'left'); word(`${num(r.km)}／${num(day.km)} 公里`, W - 26, y + 21, font(600, 14, 1), '#4C5E6B', 'right'); word(`第 ${max(1, 1 + trip.days.findIndex(d => ms1(r) <= Date.parse(d.date + 'T23:59:59Z')))} 天`, W - 26, y + 46, font(800, 17), '#0B7A52', 'right');
    if (prof.length) { const x0 = 26, w = W - 52, b = y + 95, q = r.km / day.km, line = () => { g.beginPath(); g.moveTo(x0, b); prof.forEach((v, i) => g.lineTo(x0 + i / 150 * w, b - 3 - v * 21)); g.lineTo(x0 + w, b); g.closePath(); }; g.fillStyle = '#B5D8E7'; line(); g.fill(); g.save(); g.beginPath(); g.rect(x0, y, w * q, 104); g.clip(); g.fillStyle = '#12996A'; line(); g.fill(); g.restore(); g.beginPath(); g.roundRect(x0 + w * q - 3, b - 27, 6, 29, 3); g.fillStyle = '#FFC93C'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
  }
  const ms1 = r => Date.parse(dateIn(trip.tz, r.ms || 0) + 'T00:00:00Z');
  const buddy = (x, y, w, wave) => { for (const k of ['b', wave ? 'w' : 'p']) { const i = pics.get(k); if (i) g.drawImage(i, x - w / 2, y - w * i.height / i.width, w, w * i.height / i.width); } };
  const pill = (s, x, y, t, fill = '#FFC93C') => { const q = pop(t); if (q <= 0) return; g.save(); g.translate(x, y); g.scale(q, q); g.font = font(800, 16, 1); const w = g.measureText(s).width + 26; card(-w / 2, -17, w, 34, 17, fill); word(s, 0, 1, font(800, 16, 1)); g.restore(); };
  function shout(s, y, t, px) { const q = pop(t); if (q <= 0) return; g.save(); g.translate(W / 2, y); g.scale(q, q); g.rotate(-.035); const z = fitTo(s, px, W - 56); word(s, 0, 4, font(800, z), INK, 'center', INK, z * .30); word(s, 0, 0, font(800, z), '#fff', 'center', INK, z * .26); word(s, 0, 0, font(800, z), '#FFD75E'); g.restore(); }
  const hop = (t, at) => 9 * sin(PI * clamp((t - at) / 300, 0, 1));   // 輪流跳一下
  function title(t) {
    const out = ease((t - OPEN + 250) / 450); g.globalAlpha = 1 - out; shout(trip.title, 132 - hop(t, 1750), 1, 60); pill(dates, W / 2, 190 - hop(t, 2000), 1, '#fff'); const list = [n > 1 ? `${n} 天` : null, `${num(day.km)} 公里`, top > 300 ? `最高 ${num(top)} 公尺` : null].filter(Boolean), y = 234; let x = W / 2; g.font = font(800, 16, 1); const ws = list.map(s => g.measureText(s).width + 26), all = ws.reduce((a, b) => a + b + 8, -8); x -= all / 2; list.forEach((s, i) => { pill(s, x + ws[i] / 2, y - hop(t, 2150 + i * 130), 1); x += ws[i] + 8; });
    g.globalAlpha = 1; const go = ease((t - OPEN + 650) / 800); buddy(W / 2 + go * 340, H - 52 + (T < 0 ? 0 : sin(t * .09) * (t < 3500 ? 1.4 : .5)), 262, false);
  }
  function finale(t) {
    const x = W / 2 - 330 * (1 - ease(t / 700)); g.fillStyle = `rgba(20,33,60,${.34 * ease(t / 700)})`; g.fillRect(0, 0, W, H); shout(over ? '平安騎完！' : `${md(trip.days[0].date)} 出發！`, 126, (t - 350) / 420, 58); pill(`${n > 1 ? n + ' 天 ' : ''}${num(day.km)} 公里`, W / 2, 190, (t - 700) / 320); pill(over ? '下一趟見' : '一起騎', W / 2, 232, (t - 900) / 320, '#fff'); buddy(x, H - 118, 292, t > 700);
    const q = ease((t - 900) / 500); g.globalAlpha = q; word('3275', W / 2, H - 66, font(700, 50, 1), '#fff', 'center', INK, 9); word('ABOVE ALL', W / 2, H - 32, font(600, 15, 1), '#FFD75E', 'center', INK, 5); g.globalAlpha = 1;
  }
}
