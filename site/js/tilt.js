// 卡片立體效果：跟著手指傾斜、反光。只動外觀，位置、大小、點按都不變
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export function tilt(el, most = 9) {
  let box = null; const v = (k, x) => el.style.setProperty(k, x);
  const move = e => {
    if (calm.matches) return; box ||= el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)), y = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height)), a = x * 2 - 1, b = y * 2 - 1;
    el.classList.add('held'); v('--ry', (a * most).toFixed(1) + 'deg'); v('--rx', (-b * most * .8).toFixed(1) + 'deg'); v('--gx', (x * 100).toFixed(0) + '%'); v('--gy', (y * 100).toFixed(0) + '%');
    v('--sx', (-a * 5).toFixed(1) + 'px'); v('--sy', (4 - b * 3).toFixed(1) + 'px'); v('--px', (a * 5).toFixed(1) + 'px'); v('--py', (b * 3).toFixed(1) + 'px');
  };
  const back = () => { box = null; el.classList.remove('held'); for (const k of ['--ry', '--rx', '--sx', '--sy', '--px', '--py']) el.style.removeProperty(k); };
  el.classList.add('tilt'); el.addEventListener('pointerdown', move); el.addEventListener('pointermove', move);
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(k, back);
  return el;
}

// 翻一下：路牌換站、點站點圓牌
export function flip(el, name = 'flip') { if (calm.matches) return; el.classList.remove(name); void el.offsetWidth; el.classList.add(name); el.addEventListener('animationend', () => el.classList.remove(name), { once: true }); }
