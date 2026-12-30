// 引擎聲的本體，一個取樣點一個取樣點算：曲軸轉到哪、哪一缸排氣、脈衝在排氣管裡來回、進氣、機械聲。沒有用任何錄音
// sound.js 用 AudioWorklet 載入這個檔；沒有 AudioWorklet 的手機直接用 Motor。調音的方法看 trip-planning/CLAUDE.md「引擎聲」
const { exp, abs, min, max, round, sin, cos, PI } = Math;
// at：曲軸轉兩圈（720 度）裡哪幾度點火，節奏就是從這裡來。v：每一缸多大聲。pipe：每一缸的頭段，聲音來回幾毫秒。main：中段和消音器
// shake：點火時轉速一快一慢。odd：每次爆炸大小不一。sway：怠速飄多少。ring：排氣管迴盪多久。boom：排氣管低沉的共鳴（頻率、寬度、多大聲）。wash、soot：一直有的沙沙聲、跟著排氣的氣流聲（真車高頻幾乎都是這個，少了就像電子琴）。low：怠速的力道。pop：收油放炮。hiss：排氣的氣流聲。tick：氣門。whine：齒輪每轉幾下、多大聲。air：進氣的共鳴、多大聲
// up、down：轉速上去、下來多快（毫秒）。tone：怠速和催油門的音色，31.5 Hz 起每 1/3 個八度一格（dB），照真車的頻率分布調出來的
export const BIKE = {
  // 街車：90 度 V 型雙缸，間隔 270、450 度
  naked: { at: [0, 270], v: [1, .82], idle: 1300, top: 9500, pipe: [2.6, 1.9], main: [7.4, 5.1], shake: .05, odd: .36, low: .3, pop: .05, hiss: .45, tick: .30, whine: [31, .010], air: [430, .5], up: 210, down: 430, crank: .72, sway: .028, ring: .33, wash: 2.4, soot: .7, boom: [95, 40, 0], tone: ['22 22 19 17 21 20 15 7 -2 -8 -6 -1 0 0 1 1 1 3 3 1 -2 -4 -7 -10 -13 -14 -14', '21 17 15 19 21 20 15 9 7 5 2 4 4 1 0 0 0 0 0 0 -1 -3 -2 -4 -6 -7 -7'], vol: .95 },
  // ADV：Tiger Sport 660，並列三缸，每 240 度一次
  adv: { at: [0, 240, 480], v: [1, .9, 1.03], idle: 1290, top: 10500, pipe: [2.3, 2.1, 2.4], main: [6.6, 4.3], shake: .022, odd: .5, low: .3, pop: .03, hiss: .5, tick: .26, whine: [33, .022], air: [900, .9], up: 175, down: 420, crank: .62, sway: .026, ring: .73, wash: 2.2, soot: .4, boom: [77, 16, 1.5], tone: ['10 15 11 4 8 11 8 7 0 -5 -2 1 0 -1 0 0 2 1 0 -2 -4 -10 -15 -18 -20 -21 -23', '10 13 15 14 11 11 14 9 5 8 6 -1 -1 -1 -2 -5 -6 -7 -11 -13 -14 -20 -27 -31 -33 -33 -33'], vol: 1 },
  // 仿賽：CB1000RR，並列四缸，每 180 度一次
  sport: { at: [0, 180, 360, 540], v: [1, .9, 1.08, .96], idle: 1350, top: 13200, pipe: [2.0, 2.12, 2.06, 1.92], main: [5.4, 3.6], shake: .012, odd: .28, low: .3, pop: .02, hiss: .25, tick: .24, whine: [41, .020], air: [1350, 1], up: 145, down: 390, crank: .55, sway: .024, ring: .6, wash: 1.5, soot: 1.7, boom: [112, 14, 1.8], tone: ['27 24 26 28 17 8 4 5 6 3 1 3 3 -8 -13 -12 -11 -10 -10 -11 -10 -9 -8 -12 -20 -20 -19', '10 10 10 9 6 2 0 4 9 9 6 12 12 -5 -14 -12 -10 -11 -8 -7 -6 -4 -1 -1 -6 -9 -10'], vol: .85 },
  // 美式：印地安酋長，49 度 V 型雙缸，間隔 311、409 度
  cruiser: { at: [0, 311], v: [1, .87], idle: 880, top: 5400, pipe: [3.0, 3.8], main: [8.9, 6.1], shake: .08, odd: .17, low: .34, pop: .07, hiss: .66, tick: .34, whine: [23, .006], air: [260, .5], up: 300, down: 560, crank: .95, sway: .026, ring: .72, wash: 1.3, soot: .43, boom: [98, 20, .2], tone: ['29 22 17 20 23 22 19 13 12 8 1 -5 -2 3 3 3 3 2 1 -1 -1 -4 -8 -10 -12 -12 -13', '27 23 17 11 12 17 17 16 15 11 6 3 3 2 -2 -3 -4 -4 -5 -6 -7 -10 -13 -14 -17 -18 -18'], vol: 1 },
  // 踏板：TMAX 560，360 度並列雙缸，每 360 度一次，無段變速
  scooter: { at: [0, 360], v: [1, .83], idle: 1190, top: 8200, pipe: [2.2, 2.3], main: [6.2, 4.4], shake: .035, odd: .4, low: .3, pop: 0, hiss: .3, tick: .30, whine: [13, .020], air: [520, .6], up: 320, down: 480, crank: .62, cvt: true, sway: .022, ring: .75, wash: .1, soot: .45, boom: [78, 14, 1.9], tone: ['15 17 20 17 13 13 12 11 5 1 6 9 3 -2 -1 2 3 2 1 1 1 0 -2 -3 -3 -4 -5', '19 17 20 18 15 18 22 18 8 1 2 3 -1 -2 -1 1 0 -2 -3 -2 -2 -1 -1 0 2 1 -1'], vol: .9 },
};
const OUT = .19, SHUT = .5, FULL = .82;   // 排氣門開、排氣門關、進氣門關，在一個循環的哪裡
const ring = (f, wide, sr) => { const r = exp(-PI * wide / sr); return { a: 2 * r * cos(2 * PI * f / sr), b: -r * r, g: (1 - r * r) / 2, u: 0, w: 0, x: 0, y: 0 }; }, hit = (R, v) => { const y = R.g * (v - R.w) + R.a * R.x + R.b * R.y; R.w = R.u; R.u = v; R.y = R.x; R.x = y; return y; };   // 只讓那個頻率附近的聲音通過

export class Motor {
  constructor(kind, sr) {
    const B = this.B = BIKE[kind] || BIKE.adv, n = B.at.length, hold = ms => new Float32Array(max(2, round(ms * sr / 1000))), list = k => Array.from({ length: k }, () => new Float64Array(n));
    Object.assign(this, { sr, ph: 0, rpm: 0, gas: 0, st: 0, seed: 20270227 + n * 977, off: B.at.map(a => a / 720), pipe: B.pipe.map(hold), main: B.main.map(hold), pi: B.pipe.map(() => 0), mi: B.main.map(() => 0), mz: B.main.map(() => 0), pa: 0, tk: 0, ml: 0, sway: 0, wob: 0, gear: 0, saw: 0, blow: 0, slow: 0,
      air: ring(B.air[0], B.air[0] * .9, sr), air2: ring(B.air[0] * 2.3, B.air[0] * 1.6, sr), low: ring(B.boom[0], B.boom[1], sr), m1: ring(2300, 900, sr), m2: ring(4700, 1800, sr) });
    [this.d, this.r, this.q, this.z, this.old, this.kd, this.kr] = list(7); this.off.forEach((o, c) => { this.old[c] = (1 - o) % 1; });
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 2147483648 - 1; }
  // ex：排氣和進氣；me：機械聲。rpm、gas（0–1）、start（1 是啟動馬達在轉）會平滑地過去
  run(ex, me, rpm, gas, start) {
    const { B, sr, d, r, q, z, old, off, pipe, main, pi, mi, mz, kd, kr } = this, n = off.length, ks = 1 - exp(-1 / (.010 * sr)), kg = 1 - exp(-1 / (.018 * sr)); rpm = max(90, rpm); this.rpm ||= rpm;
    const R = max(150, this.rpm), wide = 1 / (6 * R), kt = exp(-1 / (sr * .0009)), calm = min(2.2, (B.idle / R) ** 2), K = sr * .0005, even = 1 / ((B.low + (1 - B.low) * this.gas) * (R / B.idle) ** .5), high = R / B.top, over = gas < .06 && start < .5 && R > B.idle * 1.7;
    const soft = 1 - exp(-2 * PI * 5200 / sr), hold = ex.length / sr / .6; this.sway += -this.sway * hold + this.rnd() * B.sway * 2.4 * Math.sqrt(hold); const loose = 1 - .75 * this.gas, wash = B.wash * (.05 + .06 * this.gas), soot = B.hiss * (B.soot + 1.6 * this.gas);
    const whine = B.whine[1] * high ** 1.3 * (.45 + .55 * this.gas), suck = B.air[1] * (.10 + .9 * this.gas) * (.25 + .75 * high);
    for (let i = 0; i < ex.length; i++) {
      this.rpm += (rpm - this.rpm) * ks; this.gas += (gas - this.gas) * kg; this.st += (start - this.st) * kg; const G = this.gas;
      let rip = 0, sum = 0, open = 0; for (let c = 0; c < n; c++) { const p = old[c]; if (p < .25) rip += 16 * p * (1 - 4 * p); else if (p > .75) { const u = 4 * p - 3; rip -= 4 * u * (1 - u); } }
      const step = this.rpm / (120 * sr) * (1 + B.shake * calm * rip + (this.sway + this.wob) * min(1, calm)); this.ph += step; if (this.ph >= 1) this.ph -= 1; const w = this.rnd(), w2 = this.rnd();
      for (let c = 0; c < n; c++) {
        let p = this.ph - off[c]; if (p < 0) p += 1; const o = old[c]; old[c] = p;
        if (o < OUT && p >= OUT) {   // 排氣門一開，汽缸裡的壓力衝出去
          this.slow += (this.rnd() - this.slow) * .35; let a = B.v[c] * (B.low + (1 - B.low) * G) * (1 + B.odd * (1 - .7 * G) * (this.rnd() + this.slow));
          if (over) { a *= .5; if (this.rnd() > 1 - 2 * B.pop) { a = B.v[c] * (.55 + .5 * abs(this.rnd())); this.blow = 1; } } if (start > .5) a *= .10; this.wob += (this.rnd() * B.sway * 1.5 - this.wob) * .5; const k = 1 + .45 * loose * this.rnd(); kd[c] = exp(-1 / (sr * (.0009 + 14 * wide) * k)); kr[c] = exp(-1 / (sr * (.00003 + (.00010 + 3.5 * wide) * loose * (1 + .5 * this.rnd())))); const late = (p - OUT) / step; d[c] += a * kd[c] ** (late - 1); r[c] += a * kr[c] ** (late - 1); this.tk += B.tick * (.7 + .3 * w2);
        } else if ((o < SHUT && p >= SHUT) || (o < FULL && p >= FULL)) this.tk += B.tick * (.75 + .5 * w2);
        d[c] *= kd[c]; r[c] *= kr[c]; const f = d[c] - r[c], x = (f - q[c]) * K + f * w * (soot + this.blow); q[c] = f;
        const P = pipe[c], j = pi[c]; z[c] += (P[j] - z[c]) * .55; const y = x - .55 * z[c]; P[j] = y; pi[c] = j + 1 === P.length ? 0 : j + 1; sum += y;   // 頭段：到出口會反射回來
        if (p > SHUT - .02 && p < FULL) { const u = (p - SHUT + .02) / (FULL - SHUT + .02); open += 4 * u * (1 - u); }
      }
      this.blow *= .9994; let tail = 0; for (let m = 0; m < main.length; m++) { const M = main[m], j = mi[m]; mz[m] += (M[j] - mz[m]) * .4; const y = sum - B.ring * mz[m]; M[j] = y; mi[m] = j + 1 === M.length ? 0 : j + 1; tail += y; }
      const draw = ((open - this.pa) / step * .08 + open * w2 * .9) * suck; this.pa = open; tail *= even / main.length; ex[i] = tail + hit(this.low, tail) * B.boom[2] + w2 * wash + hit(this.air, draw) + .6 * hit(this.air2, draw);
      this.tk *= kt; const m = w * this.tk; this.gear += step * 2 * B.whine[0]; if (this.gear >= 1) this.gear -= 1; let v = (hit(this.m1, m) + .8 * hit(this.m2, m)) * (1 + .6 * high) + whine * (sin(2 * PI * this.gear) + .4 * sin(4 * PI * this.gear)) * (1 + .3 * w);
      if (this.st > .002) { this.saw += step * 2 * 92; if (this.saw >= 1) this.saw -= 1; const s = 2 * PI * this.saw; v += this.st * (.10 - .055 * rip) * (.55 * sin(s + .5 * w2) + .5 * sin(2 * s) + .45 * sin(3 * s + 1) + .4 * sin(5 * s) + .3 * sin(8 * s) + 1.5 * w); }   // 啟動馬達的齒輪
      this.ml += (v - this.ml) * soft; me[i] = this.ml;
    }
  }
}
if (typeof registerProcessor === 'function') registerProcessor('motor', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return ['rpm', 'gas', 'start'].map(name => ({ name, defaultValue: 0, automationRate: 'k-rate' })); }
  constructor(o) { super(); this.m = new Motor(o.processorOptions.kind, sampleRate); this.on = true; this.port.onmessage = () => { this.on = false; }; }
  process(_, [o], P) { this.m.run(o[0], o[1], P.rpm[0], P.gas[0], P.start[0]); return this.on; }
});
