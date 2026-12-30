// 手機鏡頭現在朝哪裡：世界座標是東、北、上。給合照和看山共用
const { sin, cos, atan2, asin, hypot, abs, PI, min, max } = Math, rad = PI / 180, turn = a => ((a + 180) % 360 + 360) % 360 - 180;
export async function allow() {   // iPhone 要先問過使用者，而且一定要在點按的當下問
  const E = window.DeviceOrientationEvent; if (!E) return false;
  if (typeof E.requestPermission !== 'function') return true; try { return await E.requestPermission() === 'granted'; } catch { return false; }
}
// 回傳 { right, up, fwd, az, el, sure }：畫面右方、上方、鏡頭方向，方位角、仰角；sure 是指北針可不可靠
export function aim(cb, mag = 0) {   // mag：磁北比真北偏東幾度
  let off = null, abso = false;
  const on = e => {
    if (e.beta == null || (abso && e.type === 'deviceorientation')) return; const real = e.type === 'deviceorientationabsolute' || e.absolute === true; if (e.type === 'deviceorientationabsolute') abso = true;
    const axes = al => { const a = al * rad, b = e.beta * rad, g = e.gamma * rad, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cg = cos(g), sg = sin(g); return [[ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], [-sa * cb, ca * cb, sb], [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -cb * cg]]; };
    let al = e.alpha || 0; const w = e.webkitCompassHeading;
    if (w != null && w >= 0) { const [, up, f] = axes(al), v = abs(e.beta) > 45 ? f : up, d = turn(atan2(v[0], v[1]) / rad - w); off = off == null || abs(turn(d - off)) > 25 ? d : off + turn(d - off) * .05; }   // iPhone：慢慢對準指北針，不會抖
    al += off || 0; let [right, up, fwd] = axes(al - mag); const s = (screen.orientation?.angle ?? window.orientation ?? 0) * rad; if (s) { const r = right, u = up; right = r.map((v, i) => v * cos(s) + u[i] * sin(s)); up = u.map((v, i) => v * cos(s) - r[i] * sin(s)); }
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
