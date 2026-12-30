// 聲音：全部在手機上現場合成，不下載音檔。引擎、夥伴的叫聲、快門、短片配樂
let ctx;
export function audio() { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; }
const { sin, exp, PI, random, min, max, tanh, floor, round } = Math;

/* ---------- 引擎 ---------- */
// at：一個循環 720 度裡哪幾度點火，間隔不平均就是雙缸的節奏；body：排氣管的共鳴
const ENGINE = {
  naked: { at: [0, 180, 360, 540], idle: 1250, top: 9800, body: [170, 560, 1500], low: 5, dirt: .35 },
  adv: { at: [0, 270], idle: 1150, top: 7600, body: [92, 300, 950], low: 8, dirt: .5 },
  sport: { at: [0, 180, 360, 540], idle: 1400, top: 13200, body: [230, 850, 2500], low: 3, dirt: .45 },
  cruiser: { at: [0, 315], idle: 860, top: 5400, body: [58, 160, 560], low: 12, dirt: .75 },
  scooter: { at: [0, 360], idle: 1350, top: 7200, body: [130, 400, 1100], low: 5, dirt: .22 },
};
const books = {}, BASE = 1200;   // 先用每分鐘 1200 轉錄好 12 個循環，再照轉速放快
function cycle(c, kind) {
  if (books[kind]) return books[kind]; const E = ENGINE[kind], one = c.sampleRate * 120 / BASE, n = round(one * 12), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let k = 0; k < 12; k++) for (const a of E.at) {
    const s = round((k + a / 720) * one + (random() - .5) * one * .006), g = .82 + random() * .36, f = 70 + random() * 8; let last = 0;
    for (let i = 0; i < c.sampleRate * .06; i++) { const t = i / c.sampleRate; last += (random() * 2 - 1 - last) * .5; d[(s + i + n) % n] += g * (sin(2 * PI * f * t * (1 - t * 4)) * exp(-t * 75) + last * E.dirt * exp(-t * 190)); }
  }
  return books[kind] = b;
}
export function engine(kind, out) {
  const c = audio(), E = ENGINE[kind] || ENGINE.adv, src = c.createBufferSource(), sh = c.createWaveShaper(), low = c.createBiquadFilter(), mid = c.createBiquadFilter(), hi = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain();
  src.buffer = cycle(c, kind in ENGINE ? kind : 'adv'); src.loop = true; sh.curve = Float32Array.from({ length: 257 }, (_, i) => tanh((i / 128 - 1) * 2.6)); g.gain.value = 0;
  for (const [f, type, i, q, gain] of [[low, 'peaking', 0, 1.1, E.low], [mid, 'peaking', 1, 1.6, 6], [hi, 'peaking', 2, 1.2, 4]]) { f.type = type; f.frequency.value = E.body[i]; f.Q.value = q; f.gain.value = gain; } lp.type = 'lowpass'; lp.frequency.value = 700;
  src.connect(sh).connect(low).connect(mid).connect(hi).connect(lp).connect(g).connect(out || c.destination); src.start();
  let rpm = E.idle, gas = 0; const put = () => { const t = c.currentTime, k = (rpm - E.idle) / (E.top - E.idle); src.playbackRate.setTargetAtTime(rpm / BASE, t, .03); lp.frequency.setTargetAtTime(520 + 900 * k + gas * (1500 + 3600 * k), t, .05); g.gain.setTargetAtTime((.16 + .13 * gas + .07 * k) * me.vol, t, .05); };
  const me = { vol: 1, get rpm() { return rpm; }, E,
    // 催油門：gas 0–1；dt 毫秒
    rev(want, dt) { gas += (want - gas) * (1 - exp(-dt / 60)); const to = E.idle + (E.top - E.idle) * gas * .96, k = to > rpm ? 230 : 420; rpm += (to - rpm) * (1 - exp(-dt / k)); if (rpm > E.top * .93 && gas > .9) rpm -= random() * E.top * .05; rpm += (random() - .5) * E.idle * .02; put(); },
    // 騎車：v 是 0–1 的快慢，up 是上坡；自己換檔
    ride(v, up, dt) { const n = 5, q = v * n * .98, gear = floor(q), to = E.idle * 1.5 + (E.top * .62 - E.idle) * (.35 + .65 * (q - gear)) * (.55 + .45 * min(1, v * 2)); gas += (min(1, .35 + v * .3 + max(0, up) * .5) - gas) * (1 - exp(-dt / 200)); rpm += (to - rpm) * (1 - exp(-dt / 160)); put(); },
    stop(s = .25) { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, s / 3); setTimeout(() => { src.stop(); g.disconnect(); }, s * 1000 + 200); } };
  put(); return me;
}
const noise = (c, len) => { const b = c.createBuffer(1, round(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; };
function puff(c, out, t, { f = 1000, q = 1, type = 'bandpass', len = .1, g = .3, to } = {}) { const s = noise(c, len + .02), b = c.createBiquadFilter(), v = c.createGain(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b).connect(v).connect(out); s.start(t); s.stop(t + len + .02); }
function tone(c, out, t, { f = 440, to, len = .2, g = .2, type = 'sine', a = .005, cut, q = 1 } = {}) { const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0008, t + len); let n = o; if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; b.Q.value = q; n = n.connect(b); } n.connect(v).connect(out); o.start(t); o.stop(t + len + .03); }
export function crank(out) { const c = audio(), t = c.currentTime + .02; for (let i = 0; i < 6; i++) { puff(c, out || c.destination, t + i * .085, { f: 420, q: 2.5, len: .06, g: .5 }); tone(c, out || c.destination, t + i * .085, { f: 150, to: 210, len: .07, g: .12, type: 'sawtooth', cut: 900 }); } return .52; }   // 啟動馬達

/* ---------- 小聲音 ---------- */
export function pet(kind) {
  const c = audio(), t = c.currentTime + .01, o = c.destination;
  if (kind === 'cat') { const s = c.createOscillator(), b = c.createBiquadFilter(), v = c.createGain(); s.type = 'sawtooth'; b.type = 'bandpass'; b.Q.value = 3; s.frequency.setValueAtTime(520, t); s.frequency.linearRampToValueAtTime(760, t + .14); s.frequency.linearRampToValueAtTime(470, t + .5); b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(2300, t + .16); b.frequency.linearRampToValueAtTime(800, t + .5); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(.42, t + .07); v.gain.setValueAtTime(.42, t + .28); v.gain.exponentialRampToValueAtTime(.001, t + .52); s.connect(b).connect(v).connect(o); s.start(t); s.stop(t + .55); }
  else if (kind === 'rabbit') for (const [i, f] of [[0, 980], [.13, 1240]]) tone(c, o, t + i, { f, to: f * 1.35, len: .09, g: .2, type: 'triangle' });
  else for (const i of [0, .2]) { tone(c, o, t + i, { f: 620, to: 240, len: .13, g: .34, type: 'sawtooth', cut: 1500, q: 5 }); puff(c, o, t + i, { f: 1300, q: 1.4, len: .08, g: .3 }); }
}
export function shutter() { const c = audio(), t = c.currentTime + .01; for (const [i, f] of [[0, 3200], [.075, 2100]]) puff(c, c.destination, t + i, { f, q: .8, len: .035, g: .55 }); }
export function thud() { const c = audio(), t = c.currentTime + .01; tone(c, c.destination, t, { f: 150, to: 46, len: .2, g: .8 }); puff(c, c.destination, t, { f: 700, q: .6, len: .07, g: .5, type: 'lowpass' }); }
export function ding(n = 2) { const c = audio(), t = c.currentTime + .01; [784, 1047, 1319, 1568].slice(0, n).forEach((f, i) => { tone(c, c.destination, t + i * .11, { f, len: .5, g: .22 }); tone(c, c.destination, t + i * .11, { f: f * 2, len: .25, g: .06 }); }); }

/* ---------- 短片配樂：四個和弦、鼓、貝斯、分解和弦、主旋律 ---------- */
export function tune(out, len, kind) {
  const c = audio(), t0 = c.currentTime + .05, B = 60 / 128, bar = B * 4, bars = floor((len - 2.6) / bar), hz = m => 440 * 2 ** ((m - 69) / 12), mix = c.createDynamicsCompressor(), vol = c.createGain(); vol.gain.value = .8; mix.connect(vol).connect(out);
  const CH = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], AIR = [[0, 76, 1], [1.5, 74, .5], [2, 72, 1], [3, 69, 1], [4, 72, 1.5], [6, 74, 1], [7, 72, 1], [8, 79, 1.5], [10, 76, 1], [11, 72, 1], [12, 74, 2.5], [15, 71, .5], [15.5, 72, .5]];
  const kick = t => { tone(c, mix, t, { f: 145, to: 42, len: .22, g: .9 }); puff(c, mix, t, { f: 2500, len: .012, g: .2 }); }, clap = t => { for (const d of [0, .012, .026]) puff(c, mix, t + d, { f: 1700, q: .8, len: d ? .14 : .03, g: .36 }); }, hat = (t, g) => puff(c, mix, t, { f: 8500, type: 'highpass', len: .045, g });
  const play = i => {
    const t = t0 + i * bar, [root, ...tri] = CH[i % 4], drop = i >= 2;
    for (const n of tri) tone(c, mix, t, { f: hz(n), len: bar * 1.02, g: .055, a: .08, type: 'sawtooth', cut: drop ? 1500 : 800 });
    for (let j = 0; j < 16; j++) { const n = tri[[0, 1, 2, 1, 0, 2, 1, 2][j % 8]] + (j % 4 === 3 ? 24 : 12); tone(c, mix, t + j * B / 4, { f: hz(n), len: .16, g: drop ? .07 : .09, type: 'square', cut: 1300 + 2200 * min(1, (i * 16 + j) / 32) }); }
    if (!drop) { if (i === 1) puff(c, mix, t, { f: 400, to: 7000, q: .7, len: bar, g: .12 }); return; }
    for (let j = 0; j < 4; j++) { kick(t + j * B); if (j % 2) clap(t + j * B); hat(t + (j + .5) * B, .16); hat(t + (j + .25) * B, .05); hat(t + (j + .75) * B, .07); }
    if (i % 4 === 3) for (let j = 0; j < 4; j++) clap(t + (3 + j / 4) * B);
    for (let j = 0; j < 8; j++) tone(c, mix, t + j * B / 2, { f: hz(root - (j % 4 === 3 ? 0 : 12)), len: B * .46, g: .30, type: 'sawtooth', cut: 420, q: 4 });
    if (i % 8 >= 2 || i > 9) for (const [b, n, l] of AIR) if (floor(b / 4) === (i - 2) % 4) { const at = t + (b % 4) * B; tone(c, mix, at, { f: hz(n), len: l * B * 1.1, g: .13, type: 'triangle', a: .012 }); tone(c, mix, at, { f: hz(n) * 1.004, len: l * B, g: .035, type: 'sawtooth', cut: 2600 }); }
  }, close = () => { const e = t0 + bars * bar; for (const n of [36, 48, 60, 64, 67, 72, 76]) tone(c, mix, e, { f: hz(n), len: 2.4, g: n < 50 ? .3 : .10, type: n < 50 ? 'triangle' : 'sawtooth', cut: 1900 }); kick(e); puff(c, mix, e, { f: 6000, type: 'highpass', len: 1.6, g: .16 }); };
  let at = 0; const feed = () => { while (at <= bars && t0 + at * bar < c.currentTime + 1.2) at < bars ? play(at++) : (at++, close()); if (at > bars) clearInterval(clockwork); }, clockwork = setInterval(feed, 250); feed();
  if (kind) { const m = engine(kind, mix); m.vol = .9; let n = 0; const id = setInterval(() => { n += 40; m.rev(n < 250 ? 0 : n < 900 ? 1 : n < 1250 ? .15 : n < 2100 ? 1 : 0, 40); if (n > 2700) { clearInterval(id); m.stop(.6); } }, 40); }   // 開場催兩下油門
  return () => { clearInterval(clockwork); const t = c.currentTime; vol.gain.setTargetAtTime(0, t, .08); setTimeout(() => vol.disconnect(), 600); };
}
