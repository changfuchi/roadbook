// 手機鏡頭現在朝哪裡：世界座標是東、北、上。給合照和看山共用
const { sin, cos, atan2, asin, hypot, abs, PI, min, max } = Math, rad = PI / 180, turn = a => ((a + 180) % 360 + 360) % 360 - 180;
// 手機的右、上、鏡頭方向，用東、北、上表示
const axes = (al, be, ga) => { const a = al * rad, b = be * rad, g = ga * rad, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cg = cos(g), sg = sin(g); return [[ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], [-sa * cb, ca * cb, sb], [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -cb * cg]]; };
// 回傳 { right, up, fwd, az, el, sure }：畫面右方、上方、鏡頭方向，方位角、仰角；sure 是指北針可不可靠
export function aim(cb, mag = 0) {   // mag：磁北比真北偏東幾度
  let off = null, abso = false;
  const on = e => {
    if (e.beta == null || (abso && e.type === 'deviceorientation')) return; const real = e.type === 'deviceorientationabsolute' || e.absolute === true; if (e.type === 'deviceorientationabsolute') abso = true;
    let al = e.alpha || 0; const w = e.webkitCompassHeading;
    if (w != null && w >= 0) { const [, up, f] = axes(al, e.beta, e.gamma), v = abs(e.beta) > 45 ? f : up, d = turn(atan2(v[0], v[1]) / rad - w); off = off == null || abs(turn(d - off)) > 25 ? d : off + turn(d - off) * .05; }   // iPhone：慢慢對準指北針，不會抖
    al += off || 0; let [right, up, fwd] = axes(al - mag, e.beta, e.gamma); const s = (screen.orientation?.angle ?? window.orientation ?? 0) * rad; if (s) { const r = right, u = up; right = r.map((v, i) => v * cos(s) + u[i] * sin(s)); up = u.map((v, i) => v * cos(s) - r[i] * sin(s)); }
    cb({ right, up, fwd, az: (atan2(fwd[0], fwd[1]) / rad + 360) % 360, el: asin(max(-1, min(1, fwd[2]))) / rad, sure: real || w != null });
  };
  addEventListener('deviceorientationabsolute', on); addEventListener('deviceorientation', on);
  return () => { removeEventListener('deviceorientationabsolute', on); removeEventListener('deviceorientation', on); };
}
// 打開鏡頭。回傳 video；沒有鏡頭或沒允許會丟錯
export async function camera(video, back = true) {
  camera.stop(video); if (!navigator.mediaDevices?.getUserMedia) throw new Error('none');
  video.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: back ? 'environment' : 'user' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  video.muted = true; video.playsInline = true; await video.play().catch(() => {}); return video;
}
camera.stop = v => { v.srcObject?.getTracks().forEach(t => t.stop()); v.srcObject = null; };
// 車身傾角，左傾是正的。停著：手機歪幾度就是幾度；騎起來：速度 × 轉彎快慢 ÷ 重力，跟手機怎麼架沒關係
export function leaning(speed, cb) {
  let last = null, t0 = 0, yaw = 0, roll = 0;
  const on = e => {
    if (e.beta == null) return; const m = axes(e.alpha || 0, e.beta, e.gamma), dt = (e.timeStamp - t0) / 1000; if (last && dt < .012) return;
    if (last && dt < .5) { let a = 0; for (let i = 0; i < 3; i++) a += m[i][1] * last[i][0] - m[i][0] * last[i][1]; yaw += (asin(max(-1, min(1, a / 2))) / dt - yaw) * (1 - Math.exp(-dt / .4)); } else yaw = 0;
    last = m; t0 = e.timeStamp; const s = screen.orientation?.angle ?? window.orientation ?? 0, r = hypot(m[0][2], m[1][2]) > .35 ? turn(atan2(m[0][2], m[1][2]) / rad - s) : 0; roll += ((abs(r) < 70 ? r : 0) - roll) * (1 - Math.exp(-min(dt, .1) / .12));
    const v = speed() || 0, k = max(0, min(1, (v - 2) / 1.5)); cb(max(-60, min(60, roll * (1 - k) + Math.atan(v * yaw / 9.81) / rad * k)));
  };
  addEventListener('deviceorientation', on); return () => removeEventListener('deviceorientation', on);
}
