// 路線記錄的本體：照手機定位記下騎過的路，算距離、時速、海拔。點和照片都存在這支手機，不會傳出去
import { h, store, hav, onLine, along, now, simulated, dateIn, epochOf } from '../util.js';
import * as A from '../art.js';
import { awake } from './full.js';
import { leaning } from './aim.js';
import * as N from '../native.js';

const { abs, min, max, round, atan2, cos, PI } = Math, rad = PI / 180, K = k => (simulated() ? k + '.try' : k);   // 預覽畫面錄的另外放
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), turn = a => ((a + 180) % 360 + 360) % 360 - 180;

/* ---------- 存在手機裡 ---------- */
let base;
const db = () => base ||= new Promise((ok, no) => {
  const r = indexedDB.open('rb-trail', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('rides', { keyPath: 'id' }); d.createObjectStore('dots'); d.createObjectStore('files'); d.createObjectStore('shots', { keyPath: 'id' }).createIndex('ride', 'ride'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { base = null; no(r.error); };
});
const run = async (names, mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(names, mode), q = fn(n => t.objectStore(n)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('db')); }); };
const all = id => IDBKeyRange.bound(id + '/', id + '/\uffff'), part = (id, n) => `${id}/${String(n).padStart(6, '0')}`;

export const list = () => [...store.get(K('rides'), [])].sort((a, b) => b.s - a.s);   // 清單用的摘要，不用開資料庫
function brief(r) {
  const l = store.get(K('rides'), []).filter(x => x.id !== r.id);
  l.push({ id: r.id, t: r.title, s: r.t0, e: r.end, tz: r.tz, km: +r.km.toFixed(2), ms: r.ms, mv: round(r.move), top: round(r.top.v * 3.6), high: r.high?.alt ?? null, up: round(r.up), n: r.shots, trip: r.trip, line: r.line, cover: r.cover || null, plain: !!r.plain }); store.set(K('rides'), l);
}
export async function put(r) { const { path, cum, ele, v, t, f, pics, empty, ...meta } = r; await run('rides', 'readwrite', s => s('rides').put(meta)); brief(meta); }
export async function drop(id) {
  const ids = (await shots(id).catch(() => [])).map(s => s.id);
  await run(['rides', 'dots', 'shots', 'files'], 'readwrite', s => { s('rides').delete(id); s('dots').delete(all(id)); for (const i of ids) { s('shots').delete(i); s('files').delete(i); } });
  store.set(K('rides'), store.get(K('rides'), []).filter(x => x.id !== id));
}
export const shots = id => run('shots', 'readonly', s => s('shots').index('ride').getAll(id)).then(l => l.sort((a, b) => a.at - b.at));
export async function keep(s, blob) { const buf = await blob.arrayBuffer(); await run(['shots', 'files'], 'readwrite', o => { o('shots').put(s); o('files').put({ buf, type: blob.type }, s.id); }); return s; }
export const change = s => run('shots', 'readwrite', o => o('shots').put(s));
export const lose = id => run(['shots', 'files'], 'readwrite', o => { o('shots').delete(id); o('files').delete(id); });
export const file = id => run('files', 'readonly', o => o('files').get(id)).then(f => (f ? new Blob([f.buf], { type: f.type }) : null));
export const tiny = id => run('shots', 'readonly', o => o('shots').get(id)).then(s => s?.tiny || null);

/* ---------- 照片和影片 ---------- */
// 縮成手機放得下的大小，順便做一張小圖。src：檔案、鏡頭畫面或畫布
export async function shrink(src, flip) {
  let b = src, u = null; if (src instanceof Blob) { u = URL.createObjectURL(src); b = new Image(); b.src = u; try { await b.decode(); } catch (e) { URL.revokeObjectURL(u); throw e; } }
  const w = b.videoWidth || b.naturalWidth || b.width, q = b.videoHeight || b.naturalHeight || b.height, make = s => { const k = min(1, s / max(w, q)), c = h('canvas', { width: round(w * k), height: round(q * k) }), g = c.getContext('2d'); if (flip) { g.translate(c.width, 0); g.scale(-1, 1); } g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); return c; };
  const big = make(2048), small = make(360); if (u) URL.revokeObjectURL(u); return { blob: await new Promise((ok, no) => big.toBlob(x => (x ? ok(x) : no(new Error('jpg'))), 'image/jpeg', .87)), tiny: small.toDataURL('image/jpeg', .74), w: big.width, h: big.height };
}
// 影片檔的第一個畫面和長度
export function first(blob) {
  return new Promise((ok, no) => {
    const v = h('video', { muted: true, playsInline: true, preload: 'auto' }), u = URL.createObjectURL(blob), end = (fn, x) => { clearTimeout(late); URL.revokeObjectURL(u); v.removeAttribute('src'); fn(x); }, late = setTimeout(() => end(no, new Error('video')), 9000);
    v.onerror = () => end(no, new Error('video')); v.onloadeddata = () => { v.onseeked = async () => { try { const p = await shrink(v); end(ok, { tiny: p.tiny, w: p.w, h: p.h, dur: Number.isFinite(v.duration) ? v.duration : null }); } catch (e) { end(no, e); } }; v.currentTime = Math.min(.6, (Number.isFinite(v.duration) ? v.duration : 1.5) / 3); }; v.src = u; v.load();
  });
}
// 照片裡寫的拍攝時間和位置；沒寫就用檔案時間
export async function tags(file, tz) {
  const o = { t: file.lastModified || null, lat: null, lon: null };
  try {
    const d = new DataView(await file.slice(0, 262144).arrayBuffer()); if (d.getUint16(0) !== 0xFFD8) return o;
    for (let i = 2; i < d.byteLength - 12 && d.getUint8(i) === 0xFF; i += 2 + d.getUint16(i + 2)) {
      if (d.getUint16(i) !== 0xFFE1 || d.getUint32(i + 4) !== 0x45786966) continue;
      const b = i + 10, le = d.getUint16(b) === 0x4949, u16 = x => d.getUint16(b + x, le), u32 = x => d.getUint32(b + x, le), dir = at => { const m = new Map(), n = u16(at); for (let k = 0; k < n; k++) { const e = at + 2 + k * 12; m.set(u16(e), { n: u32(e + 4), at: e + 8 }); } return m; };
      const text = x => { let s = ''; const p = x.n > 4 ? u32(x.at) : x.at; for (let k = 0; k < x.n - 1; k++) s += String.fromCharCode(d.getUint8(b + p + k)); return s; }, deg = x => { const p = u32(x.at), q = k => u32(p + k * 8) / (u32(p + k * 8 + 4) || 1); return q(0) + q(1) / 60 + q(2) / 3600; };
      const top = dir(u32(4)), ex = top.has(0x8769) ? dir(u32(top.get(0x8769).at)) : new Map(), gp = top.has(0x8825) ? dir(u32(top.get(0x8825).at)) : new Map(), when = ex.get(0x9003) || top.get(0x132), zone = ex.get(0x9011);
      if (when) { const m = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d):(\d\d)/.exec(text(when)); if (m) { const z = zone && /^[+-]\d\d:\d\d/.exec(text(zone)); o.t = z ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}${z[0]}`) : epochOf(`${m[1]}-${m[2]}-${m[3]}`, m[4], tz) + m[5] * 1000; } }
      if (gp.has(2) && gp.has(4)) { const la = deg(gp.get(2)) * (text(gp.get(1)) === 'S' ? -1 : 1), lo = deg(gp.get(4)) * (text(gp.get(3)) === 'W' ? -1 : 1); if (la || lo) Object.assign(o, { lat: la, lon: lo }); } break;
    }
  } catch { /* 讀不到就用檔案時間 */ }
  return o;
}
// 從相簿挑的檔案變成一張張照片；r 是已經存好的記錄，沒給就是正在記的這一趟。回傳 [加進去的, 打不開的張數]
export async function bring(files, r) {
  const out = [], id = r?.id || me?.id, tz = r?.tz || me?.tz; let bad = 0; if (!id) return [out, 0];
  for (const f of files) try {
    const clip = /^video\//.test(f.type); if (clip && f.size > 15e7) throw new Error('big'); const [g, p] = await Promise.all([tags(f, tz), clip ? first(f) : shrink(f)]), { blob, ...pic } = p, a = r?.t0 ?? me?.t0, z = r ? r.end : now(), inside = g.t && g.t > a - 9e5 && g.t < z + 9e5;
    const s = { id: `${id}-${Date.now().toString(36)}${out.length}`, ride: id, kind: clip ? 'clip' : 'pic', at: inside ? min(max(g.t, a), z) : null, km: null, lat: g.lat, lon: g.lon, alt: null, temp: null, note: '', use: true, ...pic };
    if (s.at == null && r && g.lat != null) { const q = onLine(r.path, r.cum, [g.lat, g.lon], 0); if (q.off < 1) s.at = round(along(r.cum, r.t, q.km)); } if (s.at == null) { s.at = z; s.lost = true; } if (r) Object.assign(s, fix(r, s)); await keep(s, clip ? f : blob); out.push(s); if (!r && me) me.shots++;
  } catch { bad++; }
  flush(); tell(); return [out, bad];
}

/* ---------- 記錄中 ---------- */
let me = null, ctx = {}, plan = null, watch = null, free = null, offLean = null, timer = 0, buf = [], saved = 0, raw = null, odd = 0, tall = null, bias = null, soft = null, tip = 0, metAt = 0, bad = null, unlock = null;
export let trace = [[]];   // 地圖上要畫的線，暫停過就分成好幾條
let mute = false;   // 正在補一大串點，補完再一起重畫
const ears = new Set(), tell = () => { if (mute || (N.on && document.hidden)) return; for (const f of ears) f(me); };
export const hear = fn => { ears.add(fn); return () => ears.delete(fn); };
export const state = () => me, trouble = () => bad, route = () => plan?.path || null;
export const lasted = m => (m.end ?? (m.paused ? m.since : now())) - m.t0 - m.held;   // 暫停的時間不算
const save = () => { if (me) store.set(K('rec'), me); };
// 同一支手機開了兩個視窗時，只讓一個記
const hold = () => (!navigator.locks ? Promise.resolve(true) : new Promise(ok => navigator.locks.request('rb-rec', { ifAvailable: true }, l => { if (!l) return ok(false); ok(true); return new Promise(r => { unlock = r; }); }).catch(() => ok(true))));
async function flush() {
  const m = me, d = buf; if (!m) return; saved = Date.now(); if (!d.length) return save(); buf = []; const key = part(m.id, m.seq++); save();
  try { await run('dots', 'readwrite', s => s('dots').put(Float64Array.from(d.flat()), key)); if (bad === 'full') bad = null; } catch { buf = d.concat(buf); bad = 'full'; tell(); }   // 沒存進去就留著，下次再試
}
// 接上今天的行程：海拔用路線的（比手機準），斷掉的那段也能照路線補
export function tie(c) {
  ctx = c; const t = c.trip, d = me && t && (!me.trip || me.trip.id === t.id) ? t.days.find(d => d.date === dateIn(t.tz, now())) : null; if (!d || plan?.d === d) return;
  plan = { d, path: d.path, cum: d.cum, ele: d.ele, at: null, stops: d.stops.filter(p => p.lat && !p.offroute && p.k !== 'pass' && !p.noroute).map(p => ({ n: p.n, ic: A.kindOf(p), lat: p.lat, lon: p.lon, alt: p.alt ?? null })) };
  me.trip ||= { id: t.id, date: d.date, title: t.title }; if (!me.named) me.title = d.title || t.title; flush();
}
const partOf = hr => (hr < 5 ? '半夜' : hr < 8 ? '清晨' : hr < 11 ? '早上' : hr < 14 ? '中午' : hr < 17 ? '下午' : hr < 19 ? '傍晚' : '晚上');
export async function start(c) {
  if (me) return me; if (!(await hold())) throw new Error('busy'); const t = now(), tz = c.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei', hr = +new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(t);
  me = { id: 't' + t.toString(36), t0: t, tz, title: `${partOf(hr)}騎車`, trip: null, paused: false, held: 0, since: null, km: 0, move: 0, top: { v: 0 }, high: null, low: null, up: 0, down: 0, ref: null, lean: [0, 0], last: null, n: 0, seq: 0, shots: 0, gap: 0, spots: [], mates: {}, temp: null, v: null, alt: null, acc: null, seen: t, at: 0, go: t, fix: Date.now() };
  plan = null; trace = [[]]; raw = soft = bias = bad = null; buf = []; metAt = 0; tie(c); begin(c.ok, 'new'); save(); tell(); return me;
}
function begin(ok, how = 'on') {
  if (watch != null) return; bad = null; clearInterval(timer); timer = setInterval(() => { if (tired()) return void stop(me.go).then(id => { if (id) { store.set('rec.done', id); tell(); } }); if (Date.now() - saved > 9000 && !me?.paused) flush(); if (!document.hidden) tell(); }, 1000); if (N.on) return behind(how); if (!navigator.geolocation) { bad = 'none'; return; }
  watch = navigator.geolocation.watchPosition(p => { if (bad !== 'full') bad = null; take(p.coords); }, e => { bad = e.code === 1 ? 'denied' : 'weak'; tell(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  free ||= awake(); ok?.then(y => { if (y && me && !offLean) offLean = leaning(() => me?.v || 0, a => { tip += (a - tip) * .18; if (me && !me.paused && me.v > 5 && abs(tip) <= 55) { if (tip > me.lean[0]) me.lean[0] = tip; if (-tip > me.lean[1]) me.lean[1] = -tip; } }); });
  navigator.storage?.persist?.().catch(() => {}); if (!tall) import('../3d/ground.js').then(m => m.heights([[23.700, 120.900]])).then(f => { tall = f; }, () => {});
}
// 安裝版：手機在背景一直記，切出去、關螢幕都不會停。網頁照順序拿來算，中間被系統關掉過也補得回來
function behind(how) {
  const off = N.hear('fix', drain), mine = watch = { off }; free ||= awake(); N.ask('gps').then(y => { if (watch !== mine) return; if (!y) bad = 'denied'; else { if (!N.state().loc) bad = 'off'; N.rec(how); drain(); } tell(); });
  if (!tall) import('../3d/ground.js').then(m => m.heights([[23.700, 120.900]])).then(f => { tall = f; }, () => {});
}
function drain() {
  if (!me || me.paused) return; const gap = now() - Date.now(); let l, n = 0; me.fix ??= me.seen - gap; mute = true;
  try { while (me && (l = N.since(me.fix)).length) for (const p of l) { me.fix = p.timestamp; n++; if (bad !== 'full') bad = null; take(p.coords, p.timestamp + gap, p.timestamp); } } finally { mute = false; } if (n) { if (buf.length >= 20) flush(); tell(); }
}
const idle = () => N.on && me && !me.paused && now() - me.go > 6 * 36e5, tired = () => idle() && (drain(), idle());   // 六小時沒動：忘了關，算到最後一次在動的時候
document.addEventListener('visibilitychange', () => { if (!N.on || document.hidden || !me) return; drain(); if (!me.paused && !tired() && watch && !bad && N.state().mode !== 1) N.rec('on'); tell(); });
const deaf = () => { if (N.on) watch?.off(); else if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; free?.(); free = null; };
export const again = () => { if (me && !me.paused) { deaf(); begin(); tell(); } };   // 權限打開之後再試一次
export function pause() { if (!me || me.paused) return; if (N.on) { drain(); N.rec('hold'); } me.paused = true; me.since = now(); me.v = 0; flush(); deaf(); tell(); }
export function go(ok) { if (!me?.paused) return; me.held += now() - me.since; me.paused = false; me.since = null; me.brk = true; me.go = now(); me.fix = Date.now(); raw = soft = null; begin(ok); save(); tell(); }

// 打開 APP 時接著記。隔太久（超過 6 小時）就當作那時候已經結束
export async function wake(c) {
  if (me || !store.get(K('rec'), null)) return null; if (!(await hold())) { await new Promise(ok => setTimeout(ok, 1500)); if (!(await hold())) return { busy: true }; } const m = store.get(K('rec'), null); if (me || !m) return null;
  me = m; raw = m.last && !m.paused ? { ...m.last, t: m.seen } : null; soft = m.alt; buf = []; bad = null; const d = await run('dots', 'readonly', s => s('dots').getAll(all(m.id))).catch(() => []); trace = [[]]; m.seq = max(m.seq, d.length); for (const a of d) for (let i = 0; i < a.length; i += 6) line(a[i + 1], a[i + 2], a[i + 5]);
  if (N.on && !m.paused) { tie(c); drain(); if (tired()) return { id: await stop(m.go) }; } else if (!m.paused && now() - m.seen > 6 * 36e5) return { id: await stop(m.seen) }; if (m.paused && now() - m.since > 20 * 36e5) return { id: await stop() };
  tie(c); if (!m.paused) begin(c.ok); tell(); return { on: true };
}
function line(la, lo, f) { if (f === 3 && trace.at(-1).length) trace.push([]); trace.at(-1).push([la, lo]); }
const add = (t, la, lo, alt, v, f) => { buf.push([t, la, lo, alt ?? NaN, v, f]); line(la, lo, f); me.n++; };

function climb(a, t, la, lo) {   // 最高、最低、總爬升。差 8 公尺以上才算，手機的海拔會飄
  const m = me; if (a == null) return; if (!m.high || a > m.high.alt) m.high = { alt: round(a), t, lat: la, lon: lo, km: m.km }; if (m.low == null || a < m.low) m.low = round(a);
  if (m.ref == null) m.ref = a; if (a - m.ref > 8) { m.up += a - m.ref; m.ref = a; } else if (m.ref - a > 8) { m.down += m.ref - a; m.ref = a; }
}
function height(c, g) {   // 海平面以上幾公尺：在原定路線上用路線的，不在就用手機的
  const p = plan ? plan.at = onLine(plan.path, plan.cum, [g.lat, g.lon], plan.at?.km ?? 0) : null, land = tall?.(g.lat, g.lon) || null; let a = null;
  if (p && p.off < .08 && plan.ele) { a = along(plan.cum, plan.ele, p.km); if (c.altitude != null && (c.altitudeAccuracy ?? 99) < 25) { const d = c.altitude - a; if (abs(d) < 90) bias = bias == null ? d : bias + (d - bias) * .05; } }
  else if (c.altitude != null) { a = c.altitude - (bias ?? (iOS ? 0 : g.lon > 123 ? 37 : 20 + max(0, c.altitude) / 430)); if (land != null && abs(a - land) > 260) a = land; }   // Android 給的是橢球高，台灣比海平面多二十幾公尺，日本多三十幾
  else a = land; if (a == null) return null; soft = soft == null || abs(a - soft) > 120 ? a : soft + (a - soft) * .4; return max(soft, -5);
}
// 有一段沒收到定位（切去導航、進隧道）：兩頭都在原定路線上就照路線補，不然用直線連起來
function bridge(l, g, crow, dt) {
  const m = me; let km = crow, f = 1;
  if (plan) {
    const a = onLine(plan.path, plan.cum, [l.lat, l.lon], plan.at?.km ?? 0), b = onLine(plan.path, plan.cum, [g.lat, g.lon], a.km + crow), way = b.km - a.km;
    if (a.off < .5 && b.off < .5 && way >= crow * .85 && way < crow * 8 + 2 && way / dt < .047) { f = 2; let at = a.km; const k0 = m.km; km = way; plan.cum.forEach((c, i) => { if (c > a.km + .03 && c < b.km - .03 && c - at >= .05) { at = c; const t = l.t + (c - a.km) / way * dt * 1000, [la, lo] = plan.path[i], e = plan.ele?.[i] ?? null; m.km = k0 + c - a.km; add(t, la, lo, e, way / dt * 1000, 2); climb(e, t, la, lo); } }); m.km = k0; plan.at = b; }
  }
  m.km += km; m.gap += km; m.move += min(dt, km / .011) * 1000; m.lost = { km, f, t: g.t }; return f;
}
function take(c, t = now(), at = Date.now()) {   // at：手機真正的時間，預覽畫面的 t 是假的
  const m = me; if (!m || m.paused) return; const g = { t, lat: c.latitude, lon: c.longitude }, acc = c.accuracy ?? 99, l = m.last, real = c.speed != null && c.speed >= 0; m.acc = acc; m.at = at; if (acc > (l ? 80 : 60)) return tell();   // 太不準的不算，一開始要等定位穩下來
  const rt = raw ? (t - raw.t) / 1000 : 0, step = raw ? hav([raw.lat, raw.lon], [g.lat, g.lon]) : 0; if (raw && step > .12 && step / max(rt, 1) > .09 && ++odd < 4) return tell(); odd = 0; m.seen = t;   // 定位亂跳
  const far = l ? hav([l.lat, l.lon], [g.lat, g.lon]) * 1000 : 0, lt = l ? (t - l.t) / 1000 : 0, hole = raw && rt > 25 && step > .25; let v = real ? c.speed : lt > 0 && lt < 20 ? far / max(lt, 1) : 0, f = 0;
  if (hole) f = bridge(raw, g, step, rt); else if (rt && rt < 25 && v >= .9) m.move += rt * 1000;
  if (rt > .3 && rt < 6 && acc <= 35 && v < 90 && (real || far > 30)) { const s = min(v, m.pv ?? 0); if (s > m.top.v) m.top = { v: s, t, lat: g.lat, lon: g.lon, km: m.km }; } m.pv = v; m.v = v < .7 ? 0 : v; if (m.v) m.go = t; raw = g;   // 連續兩次都這麼快才算，不會被跳點騙
  if (c.lean != null) { const a = c.lean, b = m.tilt ?? 0, s = v > 5 && abs(a) <= 55 && a * b > 0 ? (abs(a) < abs(b) ? a : b) : 0; if (s > m.lean[0]) m.lean[0] = s; if (-s > m.lean[1]) m.lean[1] = -s; m.tilt = a; }   // 傾角也要連續兩秒才算
  const a = height(c, g); m.alt = a == null ? null : round(a); if (m.brk) { f = 3; m.brk = false; m.ref = null; }
  if (!l || hole || f === 3 || (far >= max(8, min(25, v * .9)) && !((v < .9 || !real) && far < max(20, acc * 1.2)))) { if (l && !hole && f !== 3) m.km += far / 1000; climb(a, t, g.lat, g.lon); add(t, g.lat, g.lon, a, v, f); m.last = g; }
  for (const p of plan?.stops || []) if (hav([g.lat, g.lon], [p.lat, p.lon]) < .22) { const s = m.spots.find(x => x.n === p.n && t - x.e < 36e5); s ? s.e = t : m.spots.push({ ...p, t, e: t, km: m.km }); }
  if (t - metAt > 6e4) { metAt = t; try { for (const p of ctx.mates?.() || []) if (!p.old && hav([g.lat, g.lon], [p.lat, p.lon]) < 3) m.mates[p.id] = { name: p.name, pet: p.pet, bike: p.bike, paint: p.paint }; const w = ctx.temp?.(g); if (w != null) { m.now = round(w); m.temp = m.temp ? [min(m.temp[0], m.now), max(m.temp[1], m.now)] : [m.now, m.now]; } } catch { /* 沒有就不記 */ } }
  if (buf.length >= 20) flush(); tell();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); addEventListener('pagehide', () => flush());

// 路上拍的：記下在哪裡、多高、幾度
export async function shot(blob, kind, more) {
  const m = me; if (!m) return null; const p = raw || m.last, t = now(), s = { id: `${m.id}-${t.toString(36)}`, ride: m.id, kind, at: t, km: m.km, lat: p?.lat ?? null, lon: p?.lon ?? null, alt: m.alt, temp: m.now ?? null, note: '', use: true, ...more };
  await keep(s, blob); m.shots++; flush(); tell(); return s;
}
export async function stop(at) {
  if (N.on) drain(); const m = me; if (!m) return null; if (N.on) N.rec('off'); m.end = at ?? (m.paused ? m.since : now()); deaf(); offLean?.(); offLean = null; clearInterval(timer); await flush(); me = plan = null; store.del(K('rec')); unlock?.(); unlock = null; if (m.km < .05 && !m.shots) { await drop(m.id).catch(() => {}); tell(); return null; }
  const { last, ref, seq, brk, pv, lost, seen, v, alt, acc, since, paused, now: _, at: _a, go: _g, fix: _f, tilt: _t, ...r } = m; r.ms = lasted(m); r.mates = Object.values(m.mates); r.line = spark(trace); await put(r); tell(); return r.id;
}

/* ---------- 騎完之後 ---------- */
export function spark(lines) {   // 清單上的小路線圖：[寬, 高, 'M…']，座標 0–100
  const p = lines.flat(); if (p.length < 2) return null; const la = p.map(x => x[0]), k = cos(la[0] * rad), lo = p.map(x => x[1] * k); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; la.forEach((y, i) => { a = min(a, lo[i]); c = max(c, lo[i]); b = min(b, y); d = max(d, y); });
  const s = 100 / max(c - a, d - b, 1e-6), step = max(1, p.length / 90), out = []; for (const l of lines) { let first = true, due = 0; l.forEach(([y, x], j) => { if (j >= due || j === l.length - 1) { due = j + step; out.push(`${first ? 'M' : 'L'}${round((x * k - a) * s)} ${round((d - y) * s)}`); first = false; } }); } return [round((c - a) * s), round((d - b) * s), out.join('')];
}
const calm = (a, n) => { const o = []; let s = 0, l = 0, r = -1; for (let i = 0; i < a.length; i++) { while (r < min(a.length - 1, i + n)) s += a[++r]; while (l < i - n) s -= a[l++]; o.push(s / (r - l + 1)); } return o; };
// 讀一筆：摘要、每一點、照片
export async function read(id) {
  const [r, parts, pics] = await Promise.all([run('rides', 'readonly', s => s('rides').get(id)), run('dots', 'readonly', s => s('dots').getAll(all(id))), shots(id)]); if (!r) return null; return shape(r, parts, pics);
}
export function shape(r, parts, pics = []) {
  const o = { ...r, pics, path: [], cum: [], ele: [], v: [], t: [], f: [] }; let km = 0; for (const a of parts) for (let i = 0; i < a.length; i += 6) { const p = [a[i + 1], a[i + 2]], q = o.path.at(-1), f = a[i + 5]; if (q && f !== 3) km += hav(q, p); o.path.push(p); o.cum.push(km); o.t.push(a[i]); o.ele.push(a[i + 3]); o.v.push(a[i + 4]); o.f.push(f); }
  if (!o.path.length) { const p = pics.find(s => s.lat != null); o.path.push(p ? [p.lat, p.lon] : [23.700, 120.900]); o.cum.push(0); o.t.push(r.t0); o.ele.push(NaN); o.v.push(0); o.f.push(0); o.empty = !p; } if (o.path.length === 1) for (const k of ['path', 'ele', 'v', 't', 'f', 'cum']) o[k].push(o[k][0]);
  const first = o.ele.find(x => !Number.isNaN(x)); if (first == null) o.ele = null; else { let last = first; o.ele = calm(o.ele.map(x => (Number.isNaN(x) ? last : (last = x))), 2); }
  if (km > 0 && r.km > 0) o.cum = o.cum.map(x => x * r.km / km); for (const s of pics) if (s.km == null || s.lat == null) Object.assign(s, fix(o, s)); return o;
}
// 照時間找在哪裡：第幾公里、緯度、經度、海拔
export function whereAt(r, t) { const n = r.t.length; let a = 0, b = n - 1; if (t <= r.t[0]) b = 0; else if (t >= r.t[n - 1]) a = b; else while (b - a > 1) { const m = (a + b) >> 1; if (r.t[m] <= t) a = m; else b = m; } const k = r.t[b] > r.t[a] ? (t - r.t[a]) / (r.t[b] - r.t[a]) : 0, m = (x, y) => x + (y - x) * k; return [m(r.cum[a], r.cum[b]), m(r.path[a][0], r.path[b][0]), m(r.path[a][1], r.path[b][1]), r.ele ? round(m(r.ele[a], r.ele[b])) : null]; }
export const placeAt = (r, km) => { let a = 0, b = r.cum.length - 1; if (km <= 0) b = 0; else if (km >= r.cum[b]) a = b; else while (b - a > 1) { const m = (a + b) >> 1; if (r.cum[m] <= km) a = m; else b = m; } const k = r.cum[b] > r.cum[a] ? (km - r.cum[a]) / (r.cum[b] - r.cum[a]) : 0, m = (x, y) => x + (y - x) * k; return { lat: m(r.path[a][0], r.path[b][0]), lon: m(r.path[a][1], r.path[b][1]), alt: r.ele ? round(m(r.ele[a], r.ele[b])) : null, t: round(m(r.t[a], r.t[b])), v: r.v[b] }; };
const fix = (r, s) => { const [km, lat, lon, alt] = whereAt(r, s.at); return { km, lat: s.lat ?? lat, lon: s.lon ?? lon, alt: s.alt ?? alt }; };
// 休息：停在同一個地方 5 分鐘以上
export function rests(r) { const o = []; if (!r.plain) for (let i = 1; i < r.t.length; i++) if ((!r.f[i] || r.f[i] === 3) && r.t[i] - r.t[i - 1] > 3e5 && hav(r.path[i - 1], r.path[i]) < .35) o.push({ t: r.t[i - 1], e: r.t[i], km: r.cum[i - 1], lat: r.path[i - 1][0], lon: r.path[i - 1][1] }); return o; }
export function bends(r) {   // 彎道：往同一邊連續轉 45 度以上算一個
  let n = 0, sum = 0, flat = 0, last = null, j = 0; const end = () => { if (abs(sum) >= 45) n++; sum = flat = 0; };
  for (let i = 1; i < r.path.length; i++) { if (r.f[i]) { end(); last = null; j = i; continue; } if (r.cum[i] - r.cum[j] < .02) continue; const a = r.path[j], b = r.path[i], d = atan2((b[1] - a[1]) * cos(a[0] * rad), b[0] - a[0]) / rad; j = i; if (last != null) { const x = turn(d - last); if (abs(x) > 140) end(); else if (abs(x) < 3) { if (++flat > 2) end(); } else { flat = 0; if (sum && (x > 0) !== (sum > 0)) end(); sum += x; } } last = d; } end(); return n;
}
// 從一串點做成一筆記錄（匯入 GPX 用）。pts：[[毫秒或 null, 緯度, 經度, 海拔, 新的一段]]
export async function make(pts, title, tz = 'Asia/Taipei') {
  const timed = pts.every(p => p[0]) && pts.at(-1)[0] > pts[0][0], t0 = timed ? pts[0][0] : now(), id = 't' + Date.now().toString(36), d = []; let km = 0, move = 0, l = null, ref = null, pv = 0; const r = { id, t0, tz, title, trip: null, held: 0, top: { v: 0 }, high: null, low: null, up: 0, down: 0, lean: [0, 0], n: 0, shots: 0, gap: 0, spots: [], mates: [], temp: null, got: true };
  for (const [t, la, lo, a, brk] of pts) {
    const s = l && !brk ? hav([l[1], l[2]], [la, lo]) : 0; if (l && !brk && s < .006) continue; const at = timed ? t : t0 + (km + s) / 45 * 36e5, dt = l ? (at - l[0]) / 1000 : 0, v = dt > 0 ? s * 1000 / dt : 0; km += s; if (v > .9 && dt < 120) move += dt * 1000; const w = min(v, pv); if (timed && dt < 20 && w > r.top.v && w < 90) r.top = { v: w, t: at, lat: la, lon: lo, km }; pv = v;
    if (a != null) { if (!r.high || a > r.high.alt) r.high = { alt: round(a), t: at, lat: la, lon: lo, km }; if (r.low == null || a < r.low) r.low = round(a); if (ref == null) ref = a; if (a - ref > 8) { r.up += a - ref; ref = a; } else if (ref - a > 8) { r.down += ref - a; ref = a; } }
    d.push([at, la, lo, a ?? NaN, v, brk && l ? 3 : 0]); l = [at, la, lo];
  }
  if (d.length < 2) throw new Error('short'); r.km = km; r.move = move; r.end = d.at(-1)[0]; r.ms = r.end - r.t0; r.n = d.length; r.line = spark([d.map(x => [x[1], x[2]])]); r.plain = !timed;
  for (let i = 0; i < d.length; i += 2000) await run('dots', 'readwrite', s => s('dots').put(Float64Array.from(d.slice(i, i + 2000).flat()), part(id, i / 2000))); await put(r); return id;
}

/* ---------- 備份 ---------- */
// 一個檔案裝好幾趟：'3275' + 說明多長 + 說明 + 每一塊資料接在後面。換手機、怕不見時用
export async function pack(ids) {
  const rides = [], bits = []; let at = 0; const put = b => { const n = b.byteLength; bits.push(new Blob([b])); at += n; return [at - n, n]; };
  for (const id of ids) { const [r, dots, pics] = await Promise.all([run('rides', 'readonly', s => s('rides').get(id)), run('dots', 'readonly', s => s('dots').getAll(all(id))), shots(id)]), one = { r, dots: dots.map(d => put(d.buffer)), pics: [] }; for (const s of pics) { const f = await run('files', 'readonly', o => o('files').get(s.id)); if (f) one.pics.push({ s, f: put(f.buf), type: f.type }); } if (r) rides.push(one); }
  const enc = new TextEncoder(), head = enc.encode(JSON.stringify({ v: 1, rides })); return new Blob([enc.encode('3275'), Uint32Array.of(head.length), head, ...bits], { type: 'application/octet-stream' });
}
export async function unpack(file) {
  const a = await file.slice(0, 8).arrayBuffer(); if (new TextDecoder().decode(a.slice(0, 4)) !== '3275') return null; const n = new Uint32Array(a.slice(4))[0], { rides } = JSON.parse(await file.slice(8, 8 + n).text()), bit = ([o, l]) => file.slice(8 + n + o, 8 + n + o + l).arrayBuffer(), ids = [];
  for (const { r, dots, pics } of rides) { for (const [i, d] of dots.entries()) { const b = new Float64Array(await bit(d)); await run('dots', 'readwrite', s => s('dots').put(b, part(r.id, i))); } for (const p of pics) { const buf = await bit(p.f); await run(['shots', 'files'], 'readwrite', o => { o('shots').put(p.s); o('files').put({ buf, type: p.type }, p.s.id); }); } await put(r); ids.push(r.id); }
  return ids;
}
