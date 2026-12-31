// 聲音：全部在手機上現場合成，不下載音檔。引擎（本體在 motor.js）、夥伴的叫聲、快門、短片配樂
import { BIKE, Motor } from './motor.js';
let ctx;
export function audio() { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ready(ctx); if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (document.hidden) doze(); return ctx; }
// 縮小、切走、鎖螢幕、變成浮動小視窗：引擎馬上停。手機一縮小就不再叫畫面更新，靠畫面那邊的迴圈來停是停不掉的（2026-12-31 使用者：縮小後一直響）
const live = new Set(), hush = () => { tasting?.(); for (const m of [...live]) m.stop(.12); }; let nap, tiny = false;
const doze = () => { clearTimeout(nap); nap = setTimeout(() => { if (document.hidden && ctx?.state === 'running') ctx.suspend().catch(() => {}); }, 4000); };   // 在背景沒有聲音要放，就讓喇叭休息，省電
export const muffled = () => document.hidden || tiny;
document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); doze(); } }); addEventListener('pagehide', hush); addEventListener('rb-small', e => { tiny = e.detail !== false; if (tiny) hush(); });
const { sin, cos, exp, log2, LN10, PI, random, min, max, tanh, floor, round } = Math;

/* ---------- 引擎 ---------- */
let motor; const BAND = 31.5, books = {};   // motor：引擎的程式載好了沒
const ready = c => motor ||= c.audioWorklet ? c.audioWorklet.addModule(new URL('./motor.js', import.meta.url).href).then(() => true, () => false) : Promise.resolve(false);
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const h = l >> 1, a = -2 * PI / l; for (let k = 0; k < h; k++) { const c = cos(a * k), d = sin(a * k); for (let i = k; i < n; i += l) { const x = re[i + h] * c - im[i + h] * d, y = re[i + h] * d + im[i + h] * c; re[i + h] = re[i] - x; im[i + h] = im[i] - y; re[i] += x; im[i] += y; } } } }
// 音色表變成一小段殘響：最小相位（聲音不會糊掉），再加上地面和牆壁的回音，左右耳不一樣
function room(c, id, k) {
  if (books[id + k]) return books[id + k]; const n = 4096, sr = c.sampleRate, dB = BIKE[id].tone[k].split(' ').map(Number), re = new Float64Array(n), im = new Float64Array(n), top = dB.length - 1;
  for (let i = 0; i <= n / 2; i++) { const p = log2(max(i * sr / n, 4) / BAND) * 3, j = min(top - 1, max(0, floor(p))), v = p < 0 ? dB[0] + p * 5 : p > top ? dB[top] - (p - top) * 6 : dB[j] + (dB[j + 1] - dB[j]) * (p - j); re[i] = re[(n - i) % n] = v / 20 * LN10; }
  fft(re, im); for (let i = 0; i < n; i++) { const g = (i === 0 || i === n / 2 ? 1 : i < n / 2 ? 2 : 0) / n; re[i] *= g; im[i] = 0; } fft(re, im); for (let i = 0; i < n; i++) { const m = exp(re[i]), a = im[i]; re[i] = m * cos(a); im[i] = -m * sin(a); } fft(re, im);
  const len = round(sr * .26), b = c.createBuffer(2, len, sr), h = 1400; for (const ch of [0, 1]) { const d = b.getChannelData(ch), add = (t, g) => { const at = round(t * sr); for (let i = 0; i < h && at + i < len; i++) d[at + i] += re[i] / n * g * (i > h - 200 ? (h - i) / 200 : 1); }; add(0, 1); for (const [t, g] of ch ? [[.0083, .26], [.0141, -.15], [.0229, .13]] : [[.0071, .28], [.0163, .16], [.0257, -.11]]) add(t, g); for (let i = 0; i < 26; i++) { const t = .03 + (i + random()) * .0078; add(t, (random() < .5 ? -1 : 1) * .10 * exp(-t / .07)); } }
  return books[id + k] = b;
}
const plain = (c, id) => { const m = new Motor(id, c.sampleRate), n = c.createScriptProcessor(1024, 0, 2), p = n.now = { rpm: 0, gas: 0, start: 0 }; n.onaudioprocess = ({ outputBuffer: b }) => m.run(b.getChannelData(0), b.getChannelData(1), p.rpm || m.B.idle, p.gas, p.start); return n; };
// 接線：引擎 → 怠速和催油門兩種音色（混著用）＋機械聲 → 壓一點 → 音量
export function wire(c, id, out, ok) {
  const node = ok ? new AudioWorkletNode(c, 'motor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { kind: id } }) : plain(c, id), cut = c.createChannelSplitter(2), g = c.createGain(), sh = c.createWaveShaper(), mech = c.createGain(), mix = [0, 1].map(k => { const v = c.createGain(), r = c.createConvolver(); r.normalize = false; r.buffer = room(c, id, k); cut.connect(v, 0).connect(r).connect(sh); return v; });
  sh.curve = Float32Array.from({ length: 1025 }, (_, i) => tanh((i / 512 - 1) * 1.8)); node.connect(cut); cut.connect(mech, 1).connect(sh); sh.connect(g).connect(out);
  return { node, g, mix, mech, set(k, v, t) { const p = node.parameters?.get(k); if (p) p.setValueAtTime(v, t); else node.now[k] = v; } };
}
export const levels = (E, rpm, gas) => { const k = max(0, (rpm - E.idle) / (E.top - E.idle)), x = min(1, .7 * gas + .55 * k), d = E.drive || 1; return [(1 - x) * d, x * d, .55 + .25 * k + .2 * gas]; };   // 怠速音色、催油門音色、音量。drive 大：聲音擠一點、更有力
export function engine(kind, out) {
  const c = audio(), id = kind in BIKE ? kind : 'adv', E = BIKE[id]; let rpm = E.idle, gas = 0, start = 0, cut = 0, gear = 0, W = null, over = false;
  const put = () => { if (!W) return; const t = c.currentTime, on = cut > 0 ? 0 : gas, [a, b, v] = levels(E, rpm, on); W.set('rpm', rpm, t); W.set('gas', on, t); W.set('start', start, t); W.mix[0].gain.setTargetAtTime(a, t, .035); W.mix[1].gain.setTargetAtTime(b, t, .035); W.g.gain.cancelScheduledValues(t + .001); W.g.gain.setTargetAtTime(v * E.vol * me.vol, t, .04); W.g.gain.setTargetAtTime(0, t + 2, .15); };   // 最後一句是保險：兩秒沒人來更新就自己安靜
  const me = { vol: 1, get rpm() { return rpm; }, get off() { return over; }, E,   // off：已經停了（自己停或縮小時被停），要再響得重新 engine()
    // 啟動馬達轉起來，點著後先衝一下再回怠速。回傳幾秒後點著
    start() { start = 1; rpm = 260; put(); setTimeout(() => { start = 0; rpm = E.idle * 1.9; put(); }, E.crank * 1000); return E.crank; },
    // 催油門：want 0–1；dt 毫秒。到紅線會斷油，轉速上下跳
    rev(want, dt) { if (start) return; gas += (want - gas) * (1 - exp(-dt / 40)); cut -= dt; if (cut > 0) rpm -= E.top * .0011 * dt; else { const to = E.idle + (E.top * 1.1 - E.idle) * gas ** .8; rpm += (to - rpm) * (1 - exp(-dt / (to > rpm ? E.up : E.down))); if (rpm > E.top * .985) { rpm = E.top * .985; cut = 60; } } if (gas < .1) rpm += (random() - .5) * E.idle * .012; put(); },
    // 騎車：v 是 0–1 的快慢，up 是上坡。會自己換檔；踏板是無段變速，轉速幾乎不動
    ride(v, up, dt) { cut -= dt; let to; if (E.cvt) to = E.idle * 2.6 + (E.top * .68 - E.idle * 2.6) * min(1, .35 + .4 * v + .5 * max(0, up)); else { const q = v * 5.9, n = floor(q); if (n !== gear) { gear = n; cut = 90; } to = E.idle * 1.5 + (E.top * .62 - E.idle) * (.35 + .65 * (q - n)) * (.55 + .45 * min(1, v * 2)); } gas += (min(1, .35 + v * .3 + max(0, up) * .5) - gas) * (1 - exp(-dt / 200)); rpm += (to - rpm) * (1 - exp(-dt / 160)); put(); },
    stop(s = .25) { over = true; live.delete(me); if (!W) return; const t = c.currentTime, w = W; w.g.gain.cancelScheduledValues(t); w.g.gain.setTargetAtTime(0, t, s / 3); setTimeout(() => { w.node.port?.postMessage('end'); w.node.disconnect(); w.g.disconnect(); }, s * 1000 + 200); W = null; } };
  live.add(me); ready(c).then(ok => { if (over) return; W = wire(c, id, out || c.destination, ok); W.g.gain.value = 0; put(); }); return me;
}
let tasting = null;
export function taste(kind) {   // 換排氣管時聽一下：怠速、催一把、收油
  tasting?.(); const m = engine(kind); let n = 0; m.vol = .9; const id = setInterval(() => { n += 40; m.rev(n < 360 ? 0 : n < 1000 ? .85 : 0, 40); if (n > 2300) tasting?.(.5); }, 40); tasting = (s = .08) => { clearInterval(id); m.stop(s); tasting = null; };
}
const noise = (c, len) => { const b = c.createBuffer(1, round(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; };
function puff(c, out, t, { f = 1000, q = 1, type = 'bandpass', len = .1, g = .3, to } = {}) { const s = noise(c, len + .02), b = c.createBiquadFilter(), v = c.createGain(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b).connect(v).connect(out); s.start(t); s.stop(t + len + .02); }
function tone(c, out, t, { f = 440, to, len = .2, g = .2, type = 'sine', a = .005, cut, q = 1 } = {}) { const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0008, t + len); let n = o; if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; b.Q.value = q; n = n.connect(b); } n.connect(v).connect(out); o.start(t); o.stop(t + len + .03); }

/* ---------- 小聲音 ---------- */
// 一聲叫聲：f 音高、F 嘴型（濾波）怎麼變，[秒, 赫茲]；vib 抖音 [每秒幾次, 幾音分]
function cry(c, out, t, { f, F, Q = 3, len, g = .4, type = 'sawtooth', a = .07, hold = .54, vib }) {
  const s = c.createOscillator(), b = c.createBiquadFilter(), v = c.createGain(), path = (p, l) => l.forEach(([at, x], i) => (i ? p.linearRampToValueAtTime(x, t + at) : p.setValueAtTime(x, t + at)));
  s.type = type; b.type = 'bandpass'; b.Q.value = Q; path(s.frequency, f); path(b.frequency, F);
  if (vib) { const m = c.createOscillator(), d = c.createGain(); m.frequency.value = vib[0]; d.gain.value = vib[1]; m.connect(d).connect(s.detune); m.start(t); m.stop(t + len); }
  v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.setValueAtTime(g, t + len * hold); v.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(v).connect(out); s.start(t); s.stop(t + len + .03);
}
export function pet(kind) {
  const c = audio(), t = c.currentTime + .01, o = c.destination;
  if (kind === 'cat') cry(c, o, t, { f: [[0, 520], [.14, 760], [.5, 470]], F: [[0, 900], [.16, 2300], [.5, 800]], len: .52, g: .42 });
  else if (kind === 'chihuahua') for (const i of [0, .15, .30]) { tone(c, o, t + i, { f: 1180, to: 610, len: .085, g: .28, type: 'sawtooth', cut: 3400, q: 4 }); puff(c, o, t + i, { f: 2700, q: 1.4, len: .05, g: .22 }); }   // 又尖又急，連叫三聲
  else if (kind === 'bull') {   // 先噴氣，再低低地哞
    for (const i of [0, .2]) puff(c, o, t + i, { f: 620, to: 300, q: .7, len: .15, g: .5 });
    const u = t + .42; cry(c, o, u, { f: [[0, 84], [.25, 122], [.8, 116], [1.3, 72]], F: [[0, 210], [.3, 520], [.9, 470], [1.3, 200]], Q: 1.1, len: 1.35, g: .55, a: .12, hold: .62 }); cry(c, o, u, { f: [[0, 85], [.25, 123.5], [.8, 117], [1.3, 73]], F: [[0, 520], [.3, 1150], [.9, 980], [1.3, 460]], Q: 4, len: 1.35, g: .3, a: .14, hold: .6 });
  } else if (kind === 'horse') {   // 高高地嘶一聲，抖著往下，最後噴鼻子
    cry(c, o, t, { f: [[0, 720], [.12, 1200], [.45, 1040], [.8, 700], [1.15, 420]], F: [[0, 1400], [.15, 2600], [.6, 2100], [1.15, 900]], Q: 1.6, len: 1.15, g: .46, a: .05, hold: .6, vib: [13, 130] }); cry(c, o, t, { f: [[0, 725], [.12, 1212], [.45, 1050], [.8, 706], [1.15, 424]], F: [[0, 2400], [.15, 3900], [.6, 3200], [1.15, 1500]], Q: 3, len: 1.1, g: .14, vib: [13, 150] });
    for (let i = 0; i < 6; i++) puff(c, o, t + 1.16 + i * .045, { f: 420, q: .9, len: .042, g: .26 });
  } else if (kind === 'monkey') for (const [i, ah] of [[0, 0], [.2, 0], [.42, 1], [.6, 1]]) cry(c, o, t + i, ah ? { f: [[0, 640], [.05, 980], [.16, 700]], F: [[0, 900], [.05, 1750], [.16, 1100]], Q: 2.2, len: .17, g: .46, a: .02 } : { f: [[0, 330], [.07, 470], [.16, 360]], F: [[0, 420], [.07, 720], [.16, 460]], Q: 3, len: .17, g: .7, a: .02 });   // 嗚、嗚、啊、啊
  else if (kind === 'rabbit') for (const [i, f] of [[0, 980], [.13, 1240]]) tone(c, o, t + i, { f, to: f * 1.35, len: .09, g: .2, type: 'triangle' });
  else for (const i of [0, .2]) { tone(c, o, t + i, { f: 620, to: 240, len: .13, g: .34, type: 'sawtooth', cut: 1500, q: 5 }); puff(c, o, t + i, { f: 1300, q: 1.4, len: .08, g: .3 }); }
}
export function shutter() { const c = audio(), t = c.currentTime + .01; for (const [i, f] of [[0, 3200], [.075, 2100]]) puff(c, c.destination, t + i, { f, q: .8, len: .035, g: .55 }); }
export function thud() { const c = audio(), t = c.currentTime + .01; tone(c, c.destination, t, { f: 150, to: 46, len: .2, g: .8 }); puff(c, c.destination, t, { f: 700, q: .6, len: .07, g: .5, type: 'lowpass' }); }
export function ding(n = 2) { const c = audio(), t = c.currentTime + .01; [784, 1047, 1319, 1568].slice(0, n).forEach((f, i) => { tone(c, c.destination, t + i * .11, { f, len: .5, g: .22 }); tone(c, c.destination, t + i * .11, { f: f * 2, len: .25, g: .06 }); }); }

/* ---------- 短片配樂：四個和弦、鼓、貝斯、分解和弦、主旋律。mood：go 動感、calm 輕鬆、chip 電玩、off 不要 ---------- */
export function tune(out, len, kind, mood = 'go') {
  const c = audio(), t0 = c.currentTime + .05, B = 60 / ({ calm: 88, chip: 150 }[mood] || 128), bar = B * 4, bars = floor((len - 2.6) / bar), hz = m => 440 * 2 ** ((m - 69) / 12), mix = c.createDynamicsCompressor(), vol = c.createGain(); vol.gain.value = .8; mix.connect(vol).connect(out);
  const CH = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], AIR = [[0, 76, 1], [1.5, 74, .5], [2, 72, 1], [3, 69, 1], [4, 72, 1.5], [6, 74, 1], [7, 72, 1], [8, 79, 1.5], [10, 76, 1], [11, 72, 1], [12, 74, 2.5], [15, 71, .5], [15.5, 72, .5]];
  const kick = t => { tone(c, mix, t, { f: 145, to: 42, len: .22, g: .9 }); puff(c, mix, t, { f: 2500, len: .012, g: .2 }); }, clap = t => { for (const d of [0, .012, .026]) puff(c, mix, t + d, { f: 1700, q: .8, len: d ? .14 : .03, g: .36 }); }, hat = (t, g) => puff(c, mix, t, { f: 8500, type: 'highpass', len: .045, g });
  const calm = i => {   // 慢一點：軟的和弦、撥弦、輕輕的鼓
    const t = t0 + i * bar, [root, ...tri] = [[41, 57, 60, 64], [40, 55, 59, 62], [38, 53, 57, 60], [36, 52, 55, 59]][i % 4], LINE = [[0, 76, 1], [1, 79, .5], [1.5, 76, .5], [2, 72, 1.5], [4, 74, 1], [5, 76, .5], [5.5, 74, .5], [6, 71, 1.5], [8, 72, 1], [9, 74, .5], [9.5, 76, .5], [10, 77, 1.5], [12, 76, 1], [13, 74, .5], [13.5, 72, .5], [14, 71, 1.5]];
    for (const n of tri) { tone(c, mix, t, { f: hz(n), len: bar * 1.05, g: .085, a: .22, type: 'triangle' }); for (const b of [0, 1.5, 2.5]) tone(c, mix, t + b * B, { f: hz(n + 12), len: .5, g: .05, type: 'triangle' }); }
    for (const [b, l] of [[0, 1.4], [2.5, 1.2]]) { tone(c, mix, t + b * B, { f: hz(root), len: l * B, g: .30, a: .012 }); if (i) tone(c, mix, t + b * B, { f: 118, to: 46, len: .2, g: .5 }); }
    if (i) for (let j = 0; j < 8; j++) { hat(t + (j + (j % 2 ? .08 : 0)) * B / 2, j % 2 ? .055 : .028); if (j === 2 || j === 6) puff(c, mix, t + j * B / 2, { f: 1900, q: 1.2, len: .09, g: .13 }); }
    if (i > 1) for (const [b, n, l] of LINE) if (floor(b / 4) === (i + 2) % 4) { const at = t + (b % 4) * B; tone(c, mix, at, { f: hz(n), len: l * B * 1.5, g: .13, a: .01 }); tone(c, mix, at, { f: hz(n + 12), len: l * B * .7, g: .025, type: 'triangle' }); }
  }, chip = i => {   // 八位元：方波主旋律、快速分解和弦、雜訊鼓
    const t = t0 + i * bar, [root, ...tri] = [[48, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 60, 65, 69]][i % 4], LEAD = [[0, 72], [.5, 76], [1, 79], [1.5, 76], [2, 84, 1], [3, 79], [3.5, 76], [4, 74], [4.5, 79], [5, 83], [5.5, 79], [6, 86, 1], [7, 83], [7.5, 79], [8, 76], [8.5, 81], [9, 84], [9.5, 81], [10, 88, 1], [11, 84], [11.5, 81], [12, 77], [12.5, 81], [13, 84], [13.5, 81], [14, 89], [14.5, 88], [15, 84], [15.5, 79]];
    for (let j = 0; j < 16; j++) tone(c, mix, t + j * B / 4, { f: hz(tri[j % 3] + (j % 6 > 2 ? 12 : 0)), len: B * .22, g: .035, type: 'square', a: .002 });
    for (let j = 0; j < 8; j++) tone(c, mix, t + j * B / 2, { f: hz(root - 12 + (j % 2 ? 12 : 0)), len: B * .4, g: .20, type: 'triangle', a: .002 });
    for (const [b, n, l = .5] of LEAD) if (floor(b / 4) === i % 4) { const up = i % 8 > 3 ? 12 : 0, at = t + (b % 4) * B; tone(c, mix, at, { f: hz(n + (up && n < 80 ? 12 : 0)), len: l * B * .85, g: .10, type: 'square', a: .002 }); tone(c, mix, at + B * .25, { f: hz(n), len: l * B * .5, g: .03, type: 'square', a: .002 }); }
    if (i) for (let j = 0; j < 4; j++) { tone(c, mix, t + j * B, { f: 170, to: 50, len: .1, g: .5, type: 'square', cut: 700 }); if (j % 2) puff(c, mix, t + j * B, { f: 2600, q: .5, len: .1, g: .24 }); hat(t + (j + .5) * B, .10); }
  };
  const play = i => {
    if (mood === 'off') return; if (mood === 'calm') return calm(i); if (mood === 'chip') return chip(i);
    const t = t0 + i * bar, [root, ...tri] = CH[i % 4], drop = i >= 2;
    for (const n of tri) tone(c, mix, t, { f: hz(n), len: bar * 1.02, g: .055, a: .08, type: 'sawtooth', cut: drop ? 1500 : 800 });
    for (let j = 0; j < 16; j++) { const n = tri[[0, 1, 2, 1, 0, 2, 1, 2][j % 8]] + (j % 4 === 3 ? 24 : 12); tone(c, mix, t + j * B / 4, { f: hz(n), len: .16, g: drop ? .07 : .09, type: 'square', cut: 1300 + 2200 * min(1, (i * 16 + j) / 32) }); }
    if (!drop) { if (i === 1) puff(c, mix, t, { f: 400, to: 7000, q: .7, len: bar, g: .12 }); return; }
    for (let j = 0; j < 4; j++) { kick(t + j * B); if (j % 2) clap(t + j * B); hat(t + (j + .5) * B, .16); hat(t + (j + .25) * B, .05); hat(t + (j + .75) * B, .07); }
    if (i % 4 === 3) for (let j = 0; j < 4; j++) clap(t + (3 + j / 4) * B);
    for (let j = 0; j < 8; j++) tone(c, mix, t + j * B / 2, { f: hz(root - (j % 4 === 3 ? 0 : 12)), len: B * .46, g: .30, type: 'sawtooth', cut: 420, q: 4 });
    if (i % 8 >= 2 || i > 9) for (const [b, n, l] of AIR) if (floor(b / 4) === (i - 2) % 4) { const at = t + (b % 4) * B; tone(c, mix, at, { f: hz(n), len: l * B * 1.1, g: .13, type: 'triangle', a: .012 }); tone(c, mix, at, { f: hz(n) * 1.004, len: l * B, g: .035, type: 'sawtooth', cut: 2600 }); }
  }, close = () => { const e = t0 + bars * bar; for (const n of [36, 48, 60, 64, 67, 72, 76]) tone(c, mix, e, { f: hz(n), len: 2.4, g: n < 50 ? .3 : .10, type: n < 50 ? 'triangle' : 'sawtooth', cut: 1900 }); kick(e); puff(c, mix, e, { f: 6000, type: 'highpass', len: 1.6, g: .16 }); };
  let at = 0; const feed = () => { while (at <= bars && t0 + at * bar < c.currentTime + 1.2) at < bars ? play(at++) : (at++, mood === 'off' || close()); if (at > bars) clearInterval(clockwork); }, clockwork = setInterval(feed, 250); feed();
  if (kind) { const m = engine(kind, mix); m.vol = .9; let n = 0; const id = setInterval(() => { n += 40; m.rev(n < 250 ? 0 : n < 900 ? 1 : n < 1250 ? .15 : n < 2100 ? 1 : 0, 40); if (n > 2700) { clearInterval(id); m.stop(.6); } }, 40); }   // 開場催兩下油門
  return () => { clearInterval(clockwork); const t = c.currentTime; vol.gain.setTargetAtTime(0, t, .08); setTimeout(() => vol.disconnect(), 600); };
}
