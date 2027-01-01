// 空拍 3D 影片：鏡頭跟著自己的車飛過真的空拍圖，邊騎邊畫出黃線，最後拉遠看整圈（使用者 2027-01-01 給 Relive 的影片，說照著改，細節比較清楚）
// 順序：抓地形 → 排好每一格騎到哪、鏡頭在哪 → 把會用到的圖先抓完 → 錄影。抓不到圖就問要不要改用卡通地圖（film.js）
import { h, icon, md, weekday, hm, along, dateIn, span } from '../util.js';
import * as A from '../art.js';
import * as R from '../rider.js';
import { earth, CREDIT } from './earth.js';
import { ground } from './ground.js';
import { clockOf } from './sky.js';
import { VIEW } from './show.js';
import { dresser, flat, rest, theater } from './garage.js';
import { join, recorder } from './tape.js';
import { awake, full, style } from '../more/full.js';
import { INK, font, pop, ease, load, art, fonts, pen } from '../more/pen.js';

const { min, max, round, floor, ceil, abs, sin, cos, atan2, hypot, exp, sqrt, log, PI } = Math, rad = PI / 180;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, wrap = a => ((a + 180) % 360 + 360) % 360 - 180, num = v => round(v).toLocaleString();
const FPS = 30, OPEN = 4.2, CLOSE = 7.4, SKY = '#0B93D5';

/* ---------- 排時間：每一格騎到第幾公里 ---------- */
// holds：要停下來看照片的地方 [{ km, s: 幾秒 }]
function pace(km, secs, holds) {
  const v0 = km / secs, a = v0 / .9, out = []; let at = 0, v = 0, n = 0;
  for (let guard = 0; guard < 4e4 && (at < km - 1e-5 || n < holds.length); guard++) {
    const stop = holds[n] ? min(holds[n].km, km) : km, left = stop - at; if (left < v0 * .006) { at = stop; if (!holds[n]) break; for (let i = 0, k = ceil(holds[n].s * FPS); i < k; i++) out.push({ km: at, hold: n, t: i / FPS }); n++; v = 0; continue; }
    v = max(min(v0, sqrt(2 * a * left), v + a / FPS), v0 * .03); at = min(at + v / FPS, stop); out.push({ km: at, hold: -1, t: 0 });
  }
  out.push({ km, hold: -1, t: 0 }); return out;
}
function smooth(v, s) {   // 前後平均，越遠的越不算。s：幾格
  const r = ceil(s * 2.5), w = Array.from({ length: r + 1 }, (_, i) => exp(-i * i / 2 / s / s)), n = v.length, o = new Float64Array(n);
  for (let i = 0; i < n; i++) { let a = v[i], b = 1; for (let k = 1; k <= r; k++) { a += w[k] * (v[max(i - k, 0)] + v[min(i + k, n - 1)]); b += 2 * w[k]; } o[i] = a / b; } return o;
}

/* ---------- 排鏡頭 ---------- */
// 一次看完整條路再決定從哪一側拍：山不能擋到車、前景低後景高、斜斜地往前看、轉得慢
function fly(E, run, at, { d0, el0, holds }) {
  const N = run.length, X = run.map(f => at(f.km)), xs = smooth(X.map(p => p[0]), 13), zs = smooth(X.map(p => p[1]), 13), ys = smooth(X.map(p => p[2]), 16), d = smooth(run.map((f, i) => { let k = 1; for (const q of holds) if (abs(q.km - f.km) < d0 * .12) k = .5; return d0 * k; }), 17);
  const J = 15, M = ceil(N / J) + 1, S = 72, cost = [], from = []; let last = new Float64Array(S);
  for (let m = 0; m < M; m++) {
    const i = min(m * J, N - 1), a = X[max(i - 50, 0)], b = X[min(i + 70, N - 1)], hx = b[0] - a[0], hz = b[1] - a[1], run0 = run[min(i + 70, N - 1)].km - run[max(i - 50, 0)].km, firm = clamp(hypot(hx, hz) / max(run0, 1e-6) * 1.3 - .2, 0, 1), face = atan2(hx, hz) / rad, D = d[i], p = X[i], c = new Float64Array(S), back = new Int16Array(S);
    for (let s = 0; s < S; s++) {
      const az = s * 5, u = sin(az * rad), w = cos(az * rad), lv = D > 14 ? 2 : 1; let f = 0, r = 0; for (const k of [.15, .3, .45, .6, .75]) f += E.high(p[0] + u * k * D, p[1] + w * k * D, lv) / 5; for (const k of [.2, .5, .9]) r += E.high(p[0] - u * k * D, p[1] - w * k * D, lv) / 3;
      const e = el0 * rad, eye = [p[0] + u * D * cos(e), p[2] + D * sin(e), p[1] + w * D * cos(e)];
      let v = .9 * firm * (1 - cos((abs(wrap(az + 180 - face)) - 50) * rad)) + .8 * clamp((f - r) / max(.5, D * .05), -1, 1) + (E.hidden(p[0], p[2] + .02, p[1], eye) ? 1.2 : 0), best = 1e9; if (m) { for (let k = -4; k <= 4; k++) { const q = (s + k + S) % S, t = last[q] + .035 * k * k; if (t < best) { best = t; back[s] = q; } } v += best; } c[s] = v;
    } cost.push(c); from.push(back); last = c;
  }
  let s = last.indexOf(min(...last)); const az = [s * 5]; for (let m = M - 1; m > 0; m--) { s = from[m][s]; az.unshift(az[0] + wrap(s * 5 - az[0])); }
  const spread = (v, k) => smooth(Float64Array.from({ length: N }, (_, i) => { const q = i / J, a = floor(q); return mix(v[a], v[min(a + 1, M - 1)], q - a); }), k), azs = spread(az, 48);
  const el = az.map((_, m) => { const i = min(m * J, N - 1), p = X[i], D = d[i]; for (const k of [0, 7, 14, 22, 30]) { const e = (el0 + k) * rad, a = azs[i] * rad; if (!E.hidden(p[0], p[2] + .02, p[1], [p[0] + sin(a) * D * cos(e), p[2] + D * sin(e), p[1] + cos(a) * D * cos(e)])) return el0 + k; } return el0 + 34; }), els = spread(el.map((v, m) => max(v, (el[m - 1] ?? v) - 3, (el[m + 1] ?? v) - 3)), 26);
  return { X, cam: i => ({ x: xs[i], z: zs[i], y: ys[i], az: azs[i], el: els[i], d: d[i] }) };
}

/* ---------- 一部影片 ---------- */
// o：{ wide 橫的, secs 路線播幾秒, music, file(id) 讀照片, nums: { move, up, high, top } 真的騎過才有的數字, plain 沒有時間的路線 }
export async function open(trip, over, o = {}) {
  await style(); const wide = o.wide !== false, W = wide ? 960 : 540, H = wide ? 540 : 960, K = 4 / 3, cv = h('canvas', { width: W * K, height: H * K }), g = cv.getContext('2d', { alpha: false }), bar = h('i'), note = h('p', { role: 'status' }, '讀地形中…'), acts = h('div.fxacts'), stage = h('div.fxstage' + (wide ? '.wide' : ''), null, cv), day = join(trip), ymd = [...new Set(trip.days.map(d => d.date))], n = ymd.length, tz = trip.tz;
  let E = null, T = -1, t0 = 0, raf = 0, last = 0, tick = null, hero = null, done = false, cover = null; const got = new Map(), pics = new Map();
  const wake = awake(), box = full('film' + (wide ? '.wide' : ''), [stage, h('div.fxbar', null, bar), note, acts], () => { done = true; wake(); cancelAnimationFrame(raf); tape.end(); E?.drop(); hero?.end(); rest(); for (const b of got.values()) b?.pause?.(); got.clear(); });
  const tape = recorder({ cv, stage, bar, note, acts, box: () => box, title: trip.title, begin() { cover = null; t0 = performance.now(); T = 0; last = 0; }, ready() { wake(); cancelAnimationFrame(raf); raf = 0; E.drop(); hero?.end(); hero = null; rest(); }, lost() { T = -1; } });
  const spare = msg => { wake(); E?.drop(); hero?.end(); hero = null; rest(); note.textContent = msg; bar.style.width = 0; acts.replaceChildren(h('button.btn.big.solid', { type: 'button', onclick: () => { box.end(); open(trip, over, o).catch(() => {}); } }, '再試一次'), h('button.btn.big', { type: 'button', onclick: async () => { const m = await import('./film.js'); box.end(); m.open(trip, over, o).catch(() => {}); } }, icon('map', 20), '做卡通地圖')); };

  /* 照片 */
  const groups = o.file ? day.stops.filter(p => p.photos && p.km != null).sort((a, b) => a.km - b.km) : [], count = groups.reduce((a, p) => a + p.photos.length, 0), per = clamp(42 / max(count, 1), 1, 2.4), stay = s => (s.kind === 'clip' ? clamp((s.dur || 3) - (s.from || 0), 1.5, 6) : per), holds = groups.map(p => ({ km: p.km, s: p.photos.reduce((a, s) => a + stay(s), 0) + .25 }));
  async function prep(i) {   // 先讀好下一個地方的，用完就放掉
    for (const s of groups[i]?.photos || []) if (!got.has(s.id)) { got.set(s.id, undefined); let b = null; try {
      const f = await o.file(s.id), u = URL.createObjectURL(f); if (s.kind === 'clip') { const v = h('video', { muted: true, playsInline: true, preload: 'auto', src: u }); b = await new Promise(ok => { v.onloadeddata = () => { if (!s.from) return ok(v); v.onseeked = () => ok(v); v.currentTime = s.from; }; v.onerror = () => ok(null); setTimeout(ok, 6000, null); v.load(); }); }
      else { const m = await load(u); if (m) { const k = min(1, 1100 / max(m.width, m.height)); b = h('canvas', { width: round(m.width * k), height: round(m.height * k) }); b.getContext('2d').drawImage(m, 0, 0, b.width, b.height); } URL.revokeObjectURL(u); }
    } catch { b = null; } got.set(s.id, b); }
  }

  /* 數字 */
  const ele = day.ele, high = o.nums?.high ?? (ele ? ele.reduce((a, b) => max(a, b), 0) : 0), climb = o.nums?.up ?? (() => { if (!ele) return 0; let a = ele[0], u = 0; for (const v of ele) { if (v > a + 8) { u += v - a; a = v; } else if (v < a) a = v; } return u; })();   // 差 8 公尺以上才算爬
  const when = o.plain ? null : day.when || clockOf(day.stops), dates = `${md(ymd[0])}（${weekday(ymd[0])}）` + (n > 1 ? `～${md(ymd.at(-1))}（${weekday(ymd.at(-1))}）` : ''), secs = o.secs || 40;
  const STATS = [['way', `${num(day.km)} 公里`], o.nums?.move > 6e4 ? ['time', span(o.nums.move)] : n > 1 ? ['time', `${n} 天`] : null, climb > 20 ? ['up', `爬升 ${num(climb)} 公尺`] : null, o.nums?.top ? ['fast', `最高時速 ${round(o.nums.top)}`] : high > 20 ? ['peak', `最高 ${num(high)} 公尺`] : null].filter(Boolean);
  const say = `${trip.title}${dates}${STATS.map(s => s[1]).join('')}天公里最高尺海平面以上第爬升小時分平安騎完出發一起下趟見空拍圖地形內政部國土測繪中心含資料，、：・（）～`;

  /* 準備 */
  g.fillStyle = '#14213C'; g.fillRect(0, 0, W * K, H * K);
  const pct = (t, k) => { note.textContent = t; bar.style.width = k * 100 + '%'; };
  let run, cam, N, LEN, pts, far, slots, towns, tops, board, little;
  try {
    const [g0, w, pk] = await Promise.all([ground(day.path), fetch('land/towns.json').then(r => (r.ok ? r.json() : [])).catch(() => []), fetch('js/more/peaks.json').then(r => (r.ok ? r.json() : [])).catch(() => [])]); if (!g0.hi) throw new Error('none'); if (done) return;
    const name = g0.name || 'tw', v0 = day.km / secs, d0 = clamp(v0 * 2.9, 3.2, 60); E = await earth(g0, day.path, { w: cv.width, h: cv.height, name, rise: clamp(1.25 + d0 * .012, 1.3, 1.7) }); if (done) return E.drop();
    const xz = day.path.map(p => E.xy(p[0], p[1])), xs = xz.map(p => p[0]), zs = xz.map(p => p[1]), at = km => { const x = along(day.cum, xs, km), z = along(day.cum, zs, km); return [x, z, E.high(x, z, 1)]; }, gap = i => i && day.cum[i] - day.cum[i - 1] < hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]) * .4 - .3;   // 兩趟中間沒騎的那段不畫線
    const pen0 = []; xz.forEach(([x, z], i) => { if (gap(i)) pen0.push([x, 0, z, -1]); else if (i) { const L = hypot(x - xs[i - 1], z - zs[i - 1]), m = min(ceil(L / .25), 400); for (let k = 1; k < m; k++) { const X = mix(xs[i - 1], x, k / m), Z = mix(zs[i - 1], z, k / m); pen0.push([X, E.high(X, Z), Z, mix(day.cum[i - 1], day.cum[i], k / m)]); } } pen0.push([x, E.high(x, z), z, day.cum[i]]); }); E.track(pen0);   // 中間加點，線才會貼著山坡
    pts = xz.filter((_, i) => i % max(1, floor(xz.length / 220)) === 0).map(([x, z]) => [x, E.high(x, z), z]);
    run = pace(day.km, secs, holds); N = run.length; const el0 = wide ? 45 : 50, f = fly(E, run, at, { d0, el0, holds }); LEN = OPEN + N / FPS + CLOSE;
    const a0 = f.cam(0), a1 = f.cam(N - 1), low = wide ? .04 : .02, top = { ...a0, az: a0.az - 26, el: 76, d: max(min(d0 * .5, 16), 8) };
    far = [...Array(24).keys()].map(i => { const q = E.whole(pts, { az: i * 15, el: wide ? 52 : 58, pad: wide ? [.17, .11, .13, .11] : [.20, .11, .22, .11] }); return { ...q, az: a1.az + wrap(i * 15 - a1.az) }; }).sort((p, q) => p.d * (1 + abs(p.az - a1.az) / 600) - q.d * (1 + abs(q.az - a1.az) / 600))[0];
    cam = t => {   // 第 t 秒鏡頭在哪裡
      if (t < OPEN) { const k = ease((t - .5) / (OPEN - .7)); return { x: mix(top.x, a0.x, k), z: mix(top.z, a0.z, k), y: a0.y, az: mix(top.az, a0.az, k), el: mix(top.el, a0.el, k), d: top.d * (a0.d / top.d) ** k, low: mix(-.06, low, k) }; }
      const q = (t - OPEN) * FPS; if (q < N - 1) { const i = floor(q), A = f.cam(i), B = f.cam(i + 1), c = { low }; for (const j in A) c[j] = mix(A[j], B[j], q - i); return c; }
      const s = (q - N + 1) / FPS, k = ease((s - .25) / 3.7), d = a1.d * (far.d / a1.d) ** k, m = (d - a1.d) / (far.d - a1.d || 1); return { x: mix(a1.x, far.x, m), z: mix(a1.z, far.z, m), y: a1.y * (1 - k), az: mix(a1.az, far.az, k) + max(0, s - 1) * .7, el: mix(a1.el, far.el, k), d, low: low * (1 - k) };
    };
    at.face = i => { const a = f.X[max(i - 4, 0)], b = f.X[min(i + 9, N - 1)]; return hypot(b[0] - a[0], b[1] - a[1]) > 1e-4 ? atan2(b[0] - a[0], b[1] - a[1]) / rad : null; }; run.at = at;

    /* 會用到的圖全部先抓 */
    slots = []; const keys = new Set(); for (let i = 0; i <= LEN * FPS + 1; i++) { const s = slots[floor(i / 6)] ||= new Set(); for (const k of E.need(E.aim(cam(i / FPS)))) { s.add(k); keys.add(k); } }   // 每一格都算，6 格（0.2 秒）放一包 pct('抓空拍圖 0%', 0);
    const all = [...keys]; const say1 = i => pct(`抓空拍圖 ${round(i / all.length * 100)}%（共 ${all.length} 張）`, i / all.length), L = E.load(all, i => { if (i % 6 === 0) say1(i); }); L.catch(() => {}); let full1 = false; (async () => {   // 等圖的時候先看抓好的那一段
      for (let k = 0, j = 0; !done && !full1; await new Promise(r => setTimeout(r, 260))) { while (j < slots.length && [...slots[j]].every(E.has)) j++; if (j <= k) continue; k = j; await E.settle(slots[k - 1]); if (done || full1) return; const t = (k - 1) * .2; E.draw(cam(t), { gone: t < OPEN ? -1 : run[clamp(round((t - OPEN) * FPS), 0, N - 1)].km, wide: 2 * K, loads: 99 }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(E.cv, 0, 0); }
    })().catch(() => {});
    const mark = p => { const [x, z] = E.xy(p.lat ?? p[0], p.lon ?? p[1]); return [x, E.high(x, z), z]; }, seen = ([x, , z]) => pts.some(p => hypot(p[0] - x, p[2] - z) < d0 * .95), fixed = [], apart = (q, r) => { if (fixed.some(p => hypot(p[0] - q.at[0], p[2] - q.at[2]) < r)) return false; fixed.push(q.at); return true; };   // 牌子固定插在地上：大的先挑，靠太近的不放，才不會閃來閃去
    towns = w.map(([name, la, lo, pop]) => ({ name, at: mark([la, lo]), pop, a: 0 })).filter(p => seen(p.at) && apart(p, d0 * .36)); tops = pk.map(([name, m, la, lo, big]) => ({ name, m, at: mark([la, lo]), pop: big * 90 + m / 30, a: 0 })).filter(p => seen(p.at)).sort((a, b) => b.pop - a.pop).filter(p => apart(p, d0 * .25));
    board = day.stops.filter(p => p.lat && p.km != null && !p.offroute && !p.photos && (p.goal || p.k === 'opt') && p.n).map(p => ({ p, km: p.km, at: mark(p), a: 0 }));
    const [b, pt] = await Promise.all([load(R.bikeUrl()), load(R.petUrl()), ...[...new Set(board.map(q => A.kindOf(q.p)))].map(async k => pics.set(k, await art(A.pic(k, 96)))), (async () => pics.set('face', await load(R.faceUrl('happy'))))(), prep(0), fonts(say + board.map(q => q.p.n + (q.p.t || '')).join('') + groups.flatMap(p => p.photos.map(s => s.note || '')).join('') + towns.map(p => p.name).join('') + tops.map(p => p.name).join(''))]); pics.set('b', b); pics.set('p', pt);
    const crew = bring(); const [bad, tried] = await L.finally(() => { full1 = true; }); if (done) return; if (bad > max(4, tried * .06)) return spare(navigator.onLine === false ? '空拍圖要有網路才抓得到' : '空拍圖抓不齊，網路好一點再試');
    pct('把車準備好…', 1); await Promise.race([crew, new Promise(r => setTimeout(r, 25000))]); await E.settle(new Set([...slots[0], ...slots[1], ...slots[2]])); if (done) return; const ms = E.cost([.1, .4, .7, 1, 1.3].map(cam)); if (ms > 20) E.thin(ms > 42 ? .5 : .75); little = atlas(E, day, xz);
  } catch (e) { if (done) return; console.warn(e); return e.message === 'none' ? spare('這個地區還沒有空拍地形') : spare(navigator.onLine === false ? '第一次做影片要有網路' : '這裡做不出空拍影片'); }

  async function bring() {   // 立體的車和夥伴；組不出來就用貼紙圖
    const look = R.look3(), st = look.man ? flat([.12, .1, .76], true) : theater(look, { dim: .5, fine: 2 }); try { const ok = await (look.man ? st.then(() => true) : dresser(st, look.real)(look)), a = await st; if (!ok || done) return a.end(); const px = round(SIZE * K * 1.25), v = a.view, unit = px / (a.real ? a.span + 1 : 21.5); a.size(px, px); a.ink = unit * .036; v.dist = 60; v.fov = 2 * atan2(px / 2 / unit, v.dist) / rad; hero = a; } catch { /* 用貼紙圖 */ } finally { rest(); }
  }
  tick = frames(); tick(0, 400); if (!tape.type) return tape.fail('這支手機的瀏覽器不能錄影'); bar.style.width = 0;
  note.textContent = `長度約 ${round(LEN)} 秒，錄的時候螢幕不要關`; acts.replaceChildren(h('button.btn.big.solid', { type: 'button', onclick: () => { cover = h('canvas', { width: cv.width, height: cv.height }); cover.getContext('2d').drawImage(cv, 0, 0); tape.start(LEN, o.music, clamp(420 / LEN, 4, 7) * 1e6); loop(); } }, icon('play', 22), '開始錄'));
  function loop(now = performance.now()) { if (done) return; raf = requestAnimationFrame(loop); if (now - last < 1000 / FPS - 4) return;
    if (cover) { last = now; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; return g.drawImage(cover, 0, 0); } if (T < 0) return;   // 錄影機還沒動：同一張一直畫，不然它收不到畫面就不會開始，聲音會慢好幾秒
    const dt = last ? min(now - last, 120) : 33; last = now; T = (performance.now() - t0) / 1000; if (E.lost) { tape.stop(); return spare('顯示卡忙不過來，錄影停了'); } tick(min(T, LEN), dt); bar.style.width = clamp(T / LEN, 0, 1) * 100 + '%'; if (T >= LEN && tape.on) tape.stop(); }
  return { get E() { return E; }, LEN, run, cam, cv, slots, tick, at: (t, dt = 400) => tick(t, dt), far };   // 測試用

  /* ---------- 一格畫面 ---------- */
  function frames() {
    const { card, word, fitTo, pill, photo } = pen(g, W), S = SIZE, chips = []; let face = null, was = 0, turned = [];
    const shade = (y0, y1, a0, a1) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, `rgba(6,14,24,${a0})`); q.addColorStop(1, `rgba(6,14,24,${a1})`); g.fillStyle = q; g.fillRect(0, min(y0, y1), W, abs(y1 - y0)); };
    const glyph = (k, x, y, s, c) => { g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.lineWidth = 2.3; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = c; g.stroke(new Path2D(GLYPH[k])); g.restore(); };
    const white = (s, x, y, px, w = 700, al = 'left', c = '#fff') => { g.save(); g.shadowColor = 'rgba(4,10,18,.65)'; g.shadowBlur = 5 * K; const q = word(s, x, y, font(w, px, 1), c, al); g.restore(); return q; };
    // 立牌：插在地上的一塊板子。style：town 藍底白字、peak 白底紅字、stop 黃底黑字
    const LOOK = { town: ['#0B93D5', '#07679A', '#fff'], peak: ['#FBFBF7', '#B9BDBE', '#C9202B'], stop: ['#FFC93C', '#B98408', INK] };
    function plate(kind, text, x, y, k, sub, pic) {
      const [a, b, c] = LOOK[kind], px = kind === 'stop' ? 19 : 17; g.save(); g.translate(x, y); g.globalAlpha = min(1, k * 1.2); g.scale(.7 + .3 * k, .7 + .3 * k); g.font = font(800, px, 1); const w0 = g.measureText(text).width; let w = w0 + 18, hh = px + 11; if (sub) { g.font = font(700, 14, 1); w += g.measureText(sub).width + 7; } if (pic) w += 28; const up = kind === 'stop' ? 24 : 16;
      g.fillStyle = b; g.fillRect(-1.3, -up, 2.6, up); g.beginPath(); g.ellipse(0, 0, 3.6, 1.8, 0, 0, 7); g.fill(); g.transform(1, -.045, 0, 1, 0, -up - hh); g.beginPath(); g.roundRect(-w / 2, 2.6, w, hh, 3.5); g.fill(); g.beginPath(); g.roundRect(-w / 2, 0, w, hh, 3.5); g.fillStyle = a; g.fill(); let q = -w / 2 + 9; if (pic) { g.drawImage(pic, q - 3, hh / 2 - 13, 26, 26); q += 28; } q += word(text, q, hh / 2 + .8, font(800, px, 1), c, 'left'); if (sub) word(sub, q + 7, hh / 2 + 1.4, font(700, 14, 1), c, 'left'); g.restore(); return [w, hh + up];
    }
    const size = (kind, text, extra = 0) => { g.font = font(800, kind === 'stop' ? 19 : 17, 1); return [g.measureText(text).width + 18 + extra, kind === 'stop' ? 54 : 44]; };
    /* 哪些立牌要亮：重要的先放，會疊到的不放，慢慢出現慢慢消失 */
    function signs(c, km, dt, on, hx, hy) {
      const busy = [[hx - 50, hy - S * .8, hx + 50, hy + 8], [0, 0, wide ? 520 : W, 102], [W - 110, 0, W, 62]], k = 1 - exp(-dt / 190), L = [];
      for (const q of board) { const left = q.km - km, hot = on && left < c.d * .32 && left > -c.d * .62; if (hot || q.a > .02) L.push({ q, kind: 'stop', text: q.p.n, sub: q.p.t || '', w: 2000 - abs(left) * 10, hot, pic: pics.get(A.kindOf(q.p)) }); }
      for (const q of towns) { const r = hypot(q.at[0] - c.x, q.at[2] - c.z); if (r < c.d * .8 || q.a > .02) L.push({ q, kind: 'town', text: q.name, w: log(q.pop + 2) * 60 - r / c.d * 130 + (q.a > .3 ? 90 : 0), hot: on && r < c.d * .8 }); }
      for (const q of tops) { const r = hypot(q.at[0] - c.x, q.at[2] - c.z); if (r < c.d * 1.0 || q.a > .02) L.push({ q, kind: 'peak', text: q.name, sub: num(q.m), w: q.pop - r / c.d * 120 + (q.a > .3 ? 90 : 0), hot: on && r < c.d * 1.0 }); }
      L.sort((a, b) => b.w - a.w); let t = 0, m = 0; const show = []; for (const s of L) {
        const [x, y, w] = E.spot(...s.q.at).map((v, i) => (i < 2 ? v / K : v)); let ok = s.hot && w > 0 && x > 30 && x < W - 30 && y > 104 && y < H - 26; if (ok && s.kind !== 'stop' && (s.kind === 'town' ? t >= 5 : m >= 3)) ok = false; if (ok && E.hidden(s.q.at[0], s.q.at[1] + .03, s.q.at[2])) ok = false;
        if (ok) { const [bw, bh] = size(s.kind, s.text, s.kind === 'stop' ? 78 : s.kind === 'peak' ? 42 : 0), B = [x - bw / 2 - 5, y - bh - 4, x + bw / 2 + 5, y + 3]; ok = B[0] > 2 && B[2] < W - 2 && !busy.some(b => B[0] < b[2] && B[2] > b[0] && B[1] < b[3] && B[3] > b[1]); if (ok) { busy.push(B); s.kind === 'town' ? t++ : s.kind === 'peak' ? m++ : 0; } }
        s.q.a += ((ok ? 1 : 0) - s.q.a) * k; if (s.q.a > .03) show.push([s, x, y]);
      } show.sort((a, b) => a[2] - b[2]); for (const [s, x, y] of show) plate(s.kind, s.text, x, y, s.q.a, s.sub, s.pic);
    }
    /* 左上角：頭像、高低圖、里程、時間、海拔 */
    const prof = ele ? [...Array(161)].map((_, i) => along(day.cum, ele, i / 160 * day.km) / max(high, 120)) : [];
    function round0(i, x, y, r) { if (!i) return; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#DDF1FA'; g.fill(); g.clip(); const k = r * 2.1 / max(i.width, i.height); g.drawImage(i, x - i.width * k / 2, y - i.height * k / 2, i.width * k, i.height * k); g.restore(); g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 2.6; g.strokeStyle = '#fff'; g.stroke(); }
    function brand(x = W - 24, y = 20) { const w = 74; g.fillStyle = '#FFC93C'; g.beginPath(); g.roundRect(x - w, y, w, 34, 9); g.fill(); word('3275', x - w / 2, y + 18, font(700, 23, 1), INK); }
    function head(f, a) {
      g.globalAlpha = a; const q = f.km / day.km, x0 = 78, w = wide ? 306 : 330, b = 58, line = () => { g.beginPath(); g.moveTo(x0, b); prof.forEach((v, i) => g.lineTo(x0 + i / 160 * w, b - 3 - v * 27)); g.lineTo(x0 + w, b); g.closePath(); };
      if (prof.length) { g.fillStyle = 'rgba(255,255,255,.38)'; line(); g.fill(); g.save(); g.beginPath(); g.rect(x0, 0, w * q, 80); g.clip(); g.fillStyle = '#fff'; line(); g.fill(); g.restore(); } else { g.fillStyle = 'rgba(255,255,255,.38)'; g.fillRect(x0, b - 7, w, 6); g.fillStyle = '#fff'; g.fillRect(x0, b - 7, w * q, 6); }
      round0(pics.get('face'), 46, 42, 25); const ms = when?.(f.km), m = ele ? along(day.cum, ele, f.km) : null; let x = 80; for (const [k, s] of [['way', `${f.km < 100 ? f.km.toFixed(1) : num(f.km)} 公里`], ms ? ['time', `${n > 1 ? md(dateIn(tz, ms)) + ' ' : ''}${hm(tz, ms)}`] : null, m == null ? null : ['up', `海拔 ${num(m)} 公尺`]].filter(Boolean)) { glyph(k, x, 67, 20, '#fff'); white(s, x + 25, 78.5, 18); x += k === 'way' ? 124 : 136; } g.globalAlpha = 1;
    }
    /* 片頭 */
    function title(t) {
      const a = 1 - ease((t - OPEN + .75) / .55); if (a <= 0) return;   // 第一格就要有標題，傳出去的縮圖才看得懂
      g.globalAlpha = a; shade(0, H * .46, .6, 0); shade(H, H * .46, .6, 0); const m = wide ? 168 : 190, x = wide ? 44 : 34, y = wide ? 40 : 84;
      if (little) { g.save(); g.beginPath(); g.roundRect(x, y, m, m, 20); g.clip(); g.drawImage(little, x, y, m, m); g.restore(); g.beginPath(); g.roundRect(x, y, m, m, 20); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
      STATS.forEach(([k, s], i) => { const X = wide ? x + m + 30 + i * 158 : x + m + 26, Y = wide ? y + 48 : y + 22 + i * 46; if (wide) { glyph(k, X, Y - 15, 24, '#FFC93C'); white(s, X, Y + 28, fitTo(s, 20, 142, 1), 800); if (i) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(X - 16, Y - 12, 1.5, 52); } } else { glyph(k, X, Y - 11, 22, '#FFC93C'); white(s, X + 30, Y + 1, fitTo(s, 20, W - X - 56, 1), 800); } }); g.globalAlpha = a;
      const big = fitTo(trip.title, wide ? 62 : 54, W - 2 * x), by = H - (wide ? 124 : 210); g.save(); g.shadowColor = 'rgba(4,10,18,.55)'; g.shadowBlur = 14 * K; word(trip.title, x - 2, by, font(800, big), '#fff', 'left'); g.restore(); g.font = font(800, 20, 1); g.fillStyle = '#FFC93C'; g.fillRect(x, by + 38, g.measureText(dates).width + 28, 36); word(dates, x + 14, by + 57, font(800, 20, 1), INK, 'left'); g.globalAlpha = 1;
    }
    /* 好幾天的：每天開頭講一聲第幾天 */
    function today(t, f) { if (n < 2 || t < OPEN) return; let i = 0; while (i < day.from.length - 1 && f.km >= day.from[i + 1] - 1e-6) i++; if (i && trip.days[i].date === trip.days[i - 1].date) return; const i0 = run.findIndex(q => q.km >= day.from[i] - 1e-6), s = (t - OPEN) - i0 / FPS; if (s > 2.9) return; const a = min(ease(s / .3), 1 - ease((s - 2.5) / .4)), d = trip.days[i].date, text = `第 ${ymd.indexOf(d) + 1} 天`, sub = `${md(d)}（${weekday(d)}）`, y = H - (wide ? 74 : 150), x = 34; g.globalAlpha = a; g.font = font(800, 30, 1); const w = g.measureText(text).width; g.font = font(700, 17, 1); const w2 = g.measureText(sub).width; g.fillStyle = '#FFC93C'; g.beginPath(); g.roundRect(x, y, (w + w2 + 42) * ease(s / .35), 46, 8); g.fill(); g.save(); g.clip(); word(text, x + 15, y + 24, font(800, 30, 1), INK, 'left'); word(sub, x + w + 27, y + 26, font(700, 17, 1), INK, 'left'); g.restore(); g.globalAlpha = 1; }
    /* 照片 */
    function shots(f) {
      const p = groups[f.hold], L = p.photos; let t = f.t, i = 0; while (i < L.length - 1 && t >= stay(L[i])) t -= stay(L[i++]); const s = L[i], b = got.get(s.id), all = stay(s), lastOne = i === L.length - 1, out = lastOne ? clamp((all + .2 - t) / .22, 0, 1) : 1; g.fillStyle = `rgba(6,14,24,${.42 * min(1, f.t / .25) * out})`; g.fillRect(0, 0, W, H); if (chips[f.hold] !== i) { chips[f.hold] = i; b?.play?.().catch(() => {}); if (i) got.get(L[i - 1].id)?.pause?.(); else { for (const q of groups[f.hold - 1]?.photos || []) { got.get(q.id)?.pause?.(); got.delete(q.id); } prep(f.hold + 1); } } if (!b) return;
      const text = s.note || p.n, q = (.74 + .26 * pop(t / .34)) * (1 + .03 * t / all) * (.9 + .1 * out); g.save(); g.globalAlpha = min(1, t / .11) * out; g.translate(W / 2, H / 2 + (wide ? 16 : -10) - (text ? 12 : 0)); g.scale(q, q); const [, hh] = photo(b, 0, 0, wide ? W * .62 : W * .84, wide ? H * (text ? .68 : .74) : H * .56, (i % 2 ? 1 : -1) * .018); if (text) { const px = fitTo(text, 19, W * .6), w = g.measureText(text).width * px / 19 + 32; card(-w / 2, hh / 2 - 12, w, 40, 20, '#FFC93C'); word(text, 0, hh / 2 + 9, font(800, px)); } g.restore();
    }
    /* 片尾 */
    function finale(s) {
      const a = ease((s - .5) / .5); g.globalAlpha = a; shade(0, wide ? 130 : 240, .62, 0); shade(H, H - 190, .68, 0); round0(pics.get('face'), 46, 44, 26); const step = wide ? (W - 250) / max(STATS.length, 3) : 0; STATS.forEach(([k, v], i) => { const q = ease((s - .9 - i * .45) / .4); g.globalAlpha = q; if (wide) { const x = 96 + i * step; glyph(k, x, 32, 24, '#fff'); white(v, x + 32, 45, fitTo(v, 19, step - 52, 1), 800); if (i) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x - 15, 28, 1.5, 34); } } else { const x = 34 + (i % 2) * 240, y = 100 + floor(i / 2) * 44; glyph(k, x, y - 16, 25, '#fff'); white(v, x + 34, y - 3, fitTo(v, 21, 196, 1), 800); } });
      const words = over ? '平安騎完！' : `${md(ymd[0])} 出發！`, q = pop((s - 2.9) / .45), y = H - (wide ? 92 : 190); if (q > 0) { g.globalAlpha = min(1, q); g.save(); g.translate(44, y); g.scale(q, q); g.shadowColor = 'rgba(4,10,18,.6)'; g.shadowBlur = 14 * K; word(words, -2, 0, font(800, 46, 1), '#FFD75E', 'left'); g.restore(); const px = fitTo(trip.title, 20, W - 100); white(trip.title, 45, y + 38, px, 800); }
      g.globalAlpha = .9 * ease((s - 3.4) / .5); white(`空拍圖：${E.near ? CREDIT.n + '、' : ''}${CREDIT.e}・地形：${CREDIT.land}`, wide ? W - 24 : W / 2, H - 16, wide ? 10.5 : 10, 600, wide ? 'right' : 'center'); g.globalAlpha = 1;
    }
    return (t, dt) => {
      if (done || !E) return; t = round(t * FPS) / FPS; const i = clamp(round((t - OPEN) * FPS), 0, N - 1), f = run[i], c = cam(t), s = t - OPEN - (N - 1) / FPS, slot = floor(round(t * FPS) / 6), ahead = new Set(); for (let k = slot; k < slot + 9; k++) for (const q of slots[k] || []) ahead.add(q);
      const r = E.draw(c, { gone: t < OPEN ? -1 : f.km, wide: (wide ? 2 : 2.1) * K * (s > 0 ? 1 + .25 * ease(s / 3) : 1), ahead, loads: dt > 200 ? 99 : 7 }); E.near ||= r && [...(slots[slot] || [])].some(k => k[0] === 'n'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(E.cv, 0, 0, W * K, H * K); g.setTransform(K, 0, 0, K, 0, 0);
      const p = run.at(f.km), [sx, sy] = E.spot(p[0], p[2], p[1]), x = sx / K, y = sy / K, on = t > OPEN - .5 && s < .4; if (t > OPEN - .6 && s < .6) shade(0, 112, .55 * min(1, (t - OPEN + .6) / .4, 1 - s / .6), 0); signs(c, f.km, dt, on && f.hold < 0, x, y);
      const big = (t < OPEN ? mix(1.05, 1, ease(t / OPEN)) : 1) * (s > 0 ? 1 - .86 * ease(s / 2.6) : 1), fade = s > 1.8 ? max(0, 1 - (s - 1.8) / .6) : 1;
      if (fade > 0) { g.globalAlpha = fade; g.beginPath(); g.ellipse(x, y, 9 * big, 5.4 * big, 0, 0, 7); g.fillStyle = '#7FD3F7'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); const S0 = S * big, a = run.at.face(i); if (a != null) face = face == null ? a : face + wrap(a - face) * (1 - exp(-dt / 190)); if (hero) { const v = hero.view, F = (face ?? 0) * rad, Z = c.az * rad, fx = sin(F), fz = cos(F), cx = sin(Z), cz = cos(Z); v.az = atan2(cx * fx + cz * fz, cz * fx - cx * fz) / rad; v.el = clamp(c.el * .62, 6, 40); v.at = VIEW.at; hero.roll += min(abs(f.km - was) * 9, .8); hero.frame({ scale: 1 }); g.drawImage(hero.cv, x - S0 / 2, y - S0 * .826, S0, S0); } else for (const k of ['b', 'p']) { const q = pics.get(k); if (q) g.drawImage(q, x - S0 * .4, y - S0 * .8 * q.height / q.width, S0 * .8, S0 * .8 * q.height / q.width); } g.globalAlpha = 1; } was = f.km;
      if (on || s <= .6) head(f, t < OPEN ? ease((t - OPEN + .45) / .4) : 1 - ease(s / .5)); if (f.hold >= 0 && s < 0 && t >= OPEN) shots(f); if (t < OPEN) title(t); today(t, f); if (s > .3) finale(s); g.globalAlpha = 1; brand(); return r;
    };
  }
}
const SIZE = 114, GLYPH = {   // 小圖示：里程、時間、爬升、最高、時速
  way: 'M2.500 15.500h19v-7h-19zM6.500 8.500v3M10.200 8.500v4.200M13.800 8.500v3M17.500 8.500v4.200', time: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 9v4.200l2.800 1.800M9.500 2.500h5', up: 'M2.500 19 9 7l4.300 7.800L15.600 11l5.900 8z', peak: 'M5 21V4l12 4-12 4.500M3 21h5', fast: 'M4.500 19a9.500 9.500 0 1 1 15 0M12 14.500l4-5M12 15.500v.01',
};
/* 片頭的小地圖：陸地、海，還有整條路線 */
function atlas(E, day, xz) {
  const n = 380, c = h('canvas', { width: n, height: n }), g = c.getContext('2d'), b = xz.reduce((a, p) => [min(a[0], p[0]), min(a[1], p[1]), max(a[2], p[0]), max(a[3], p[1])], [1e9, 1e9, -1e9, -1e9]), s = max(b[2] - b[0], b[3] - b[1], 6) * 1.32, x0 = (b[0] + b[2] - s) / 2, z0 = (b[1] + b[3] - s) / 2, k = s / n, im = g.createImageData(n, n), d = im.data, lv = clamp(round(Math.log2(k / .14)), 0, 4);
  for (let j = 0, i = 0; j < n; j++) for (let u = 0; u < n; u++, i += 4) { const x = x0 + u * k, z = z0 + j * k, m = E.metre(x, z, lv), l = m > 0 ? clamp(1 + (E.metre(x + k, z + k, lv) - m) / k / 900, .72, 1.22) : 1, q = m > 0 ? [mix(206, 168, min(m / 2600, 1)), mix(228, 200, min(m / 2600, 1)), mix(176, 140, min(m / 2600, 1))] : [156, 205, 232]; d[i] = q[0] * l; d[i + 1] = q[1] * l; d[i + 2] = q[2] * l; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); g.lineJoin = g.lineCap = 'round'; g.beginPath(); xz.forEach(([x, z], i) => { const p = [(x - x0) / k, (z - z0) / k]; i ? g.lineTo(...p) : g.moveTo(...p); }); for (const [w, q] of [[13, '#fff'], [9, INK], [5.500, '#FFC93C']]) { g.lineWidth = w; g.strokeStyle = q; g.stroke(); }
  const [x, z] = xz[0]; g.beginPath(); g.arc((x - x0) / k, (z - z0) / k, 10, 0, 7); g.fillStyle = '#E5392B'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); return c;
}
