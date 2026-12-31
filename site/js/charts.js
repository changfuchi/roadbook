// 圖表：海拔剖面、氣溫折線、降雨與陣風長條。全部是可點、可滑的 SVG
import { h, s, along } from './util.js';
import { faceUrl } from './rider.js';

// 依容器寬度重畫
function auto(cls, label, draw) {
  const tip = h('div.tip', { role: 'status' }), box = h('div.chart', { class: cls, role: 'img', 'aria-label': label, tabindex: '0' });
  let last = 0;
  const go = () => {
    const w = Math.round(box.clientWidth);
    if (!w || w === last) return;
    last = w; box.replaceChildren(draw(w, tip, box), tip);
  };
  new ResizeObserver(go).observe(box);
  return box;
}
const nice = (v, steps) => steps.find(x => x >= v) ?? Math.ceil(v / steps.at(-1)) * steps.at(-1);
const path = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');

// 滑過或按住顯示數值；方向鍵也可以移動。user：手指選到第幾點時通知（離開是 -1）；回傳的 at、off 給別的圖連動
function hover(svg, box, tip, xs, w, H, m, show, user) {
  const line = s('line', { class: 'cross', y1: m.t, y2: H - m.b, x1: 0, x2: 0 }), dot = s('g', { class: 'hot' });
  svg.append(line, dot);
  let cur = -1;
  const at = i => {
    cur = i; const r = show(i);
    line.setAttribute('x1', xs[i]); line.setAttribute('x2', xs[i]); dot.replaceChildren(...(r.dots || []));
    tip.replaceChildren(...r.tip); tip.classList.add('on');
    const tw = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(w - tw, xs[i] - tw / 2)) + 'px';
    line.classList.add('on');
  };
  const off = () => { cur = -1; tip.classList.remove('on'); line.classList.remove('on'); dot.replaceChildren(); };
  const near = ev => { const x = ev.clientX - svg.getBoundingClientRect().left; let b = 0; xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[b] - x)) b = i; }); at(b); user?.(b); };
  svg.addEventListener('pointermove', near); svg.addEventListener('pointerdown', near); svg.addEventListener('pointerleave', () => { off(); user?.(-1); });
  box.onkeydown = ev => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    ev.preventDefault(); at(Math.max(0, Math.min(xs.length - 1, cur + (ev.key === 'ArrowRight' ? 1 : -1)))); user?.(cur);
  };
  box.onblur = off; return { at, off };
}

const rider = (x, y, w) => s('image', { href: faceUrl(), width: 32, height: 32, x: Math.max(0, Math.min(w - 32, x - 16)), y: y - 30 });   // 目前位置

export function elevation(d, goals, hereKm) {
  const P = d.prof, peak = P.reduce((a, b) => (b[2] > a[2] ? b : a));
  return auto('elev', `海拔剖面，全長 ${d.km} 公里，最高 ${d.max} 公尺`, (w, tip, box) => {
    const H = 104, m = { l: 2, r: 2, t: 24, b: 18 }, top = nice(d.max * 1.02, [100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 3500]);
    const X = km => m.l + km / d.km * (w - m.l - m.r), Y = v => H - m.b - v / top * (H - m.t - m.b);
    const pts = P.map(p => [X(p[0]), Y(p[2])]); pts.unshift([X(0), pts[0][1]]); pts.push([X(d.km), pts.at(-1)[1]]);
    const px = X(peak[0]), svg = s('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H },
      s('path', { class: 'area', d: path(pts) + `L${X(d.km)} ${H - m.b}L${X(0)} ${H - m.b}Z` }),
      s('line', { class: 'base', x1: m.l, x2: w - m.r, y1: H - m.b, y2: H - m.b }),
      s('path', { class: 'ln', d: path(pts) }),
      goals.map(p => { const i = P.reduce((b, q, n) => (Math.abs(q[0] - p.km) < Math.abs(P[b][0] - p.km) ? n : b), 0); return s('circle', { class: 'mk', cx: X(p.km), cy: Y(P[i][2]), r: 4 }); }),
      hereKm != null ? s('g', null, s('line', { class: 'here', x1: X(hereKm), x2: X(hereKm), y1: m.t - 8, y2: H - m.b }), d.ele ? rider(X(hereKm), Y(along(d.cum, d.ele, hereKm)), w) : null) : null,
      s('text', { class: 'val', x: Math.max(m.l, Math.min(w - m.r, px)), y: Y(peak[2]) - 7, 'text-anchor': px < 60 ? 'start' : px > w - 60 ? 'end' : 'middle' }, `最高 ${d.max.toLocaleString()} 公尺`),
      s('text', { class: 'ax', x: m.l, y: H - 4 }, '0 km'), s('text', { class: 'ax', x: w - m.r, y: H - 4, 'text-anchor': 'end' }, `${d.km} km`));
    hover(svg, box, tip, P.map(p => X(p[0])), w, H, m, i => {
      const near = goals.find(g => Math.abs(g.km - P[i][0]) < d.km / 60);
      return { dots: [s('circle', { cx: X(P[i][0]), cy: Y(P[i][2]), r: 5 })], tip: [h('b.t', null, `${P[i][2].toLocaleString()} 公尺`), h('span', null, `${Math.round(P[i][0])} km${near ? '・' + near.n : ''}`)] };
    });
    return svg;
  });
}

// 橫軸用到站時間；太近的刻度略過
function timeAxis(rows, w, m, H) {
  const t0 = rows[0].ts, t1 = rows.at(-1).ts || t0 + 1, X = t => m.l + (t1 === t0 ? .5 : (t - t0) / (t1 - t0)) * (w - m.l - m.r), out = [];
  let lastX = -99;
  rows.forEach(r => { const x = X(r.ts); if (x - lastX < 42) return; lastX = x; out.push(s('text', { class: 'ax', x, y: H - 4, 'text-anchor': x < m.l + 14 ? 'start' : x > w - 20 ? 'end' : 'middle' }, r.hm)); });
  return { X, ticks: out };
}
const grid = (vals, Y, w, m, unit) => vals.map((v, i) => s('g', null, s('line', { class: 'grid', x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v) }), s('text', { class: 'ax', x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, i === vals.length - 1 ? `${v}${unit}` : v)));

// 氣溫：主線是到站氣溫（或現在），灰線是對照（體感或往年同期）
export function temperature(rows, main, ref) {
  const all = rows.flatMap(r => [r[main.key], ref && r[ref.key], ref && ref.lo && r[ref.lo], ref && ref.hi && r[ref.hi]]).filter(v => v != null);
  const lo = Math.floor((Math.min(...all) - 1) / 5) * 5, hi = Math.ceil((Math.max(...all) + 1) / 5) * 5;
  return auto('temp', `${main.name}，${Math.round(Math.min(...rows.map(r => r[main.key])))} 到 ${Math.round(Math.max(...rows.map(r => r[main.key])))} 度`, (w, tip, box) => {
    const H = 190, m = { l: 30, r: 10, t: 12, b: 22 }, { X, ticks } = timeAxis(rows, w, m, H), Y = v => H - m.b - (v - lo) / (hi - lo) * (H - m.t - m.b);
    const vals = []; for (let v = lo; v <= hi; v += (hi - lo > 20 ? 10 : 5)) vals.push(v);
    const L = k => path(rows.filter(r => r[k] != null).map(r => [X(r.ts), Y(r[k])]));
    const svg = s('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H }, grid(vals, Y, w, m, '°'), ticks,
      ref && ref.lo ? s('path', { class: 'band', d: L(ref.hi) + path(rows.slice().reverse().map(r => [X(r.ts), Y(r[ref.lo])])).replace('M', 'L') + 'Z' }) : null,
      ref ? s('path', { class: 'ln ref', d: L(ref.key) }) : null,
      s('path', { class: 'ln warm', d: L(main.key) }), rows.map(r => s('circle', { class: 'mk warm', cx: X(r.ts), cy: Y(r[main.key]), r: 4 })));
    hover(svg, box, tip, rows.map(r => X(r.ts)), w, H, m, i => {
      const r = rows[i];
      return { dots: [s('circle', { class: 'warm', cx: X(r.ts), cy: Y(r[main.key]), r: 6 })], tip: [h('b.t', null, `${Math.round(r[main.key])}°`), h('span', null, `${r.hm} ${r.n}`), ref ? h('span', null, `${ref.name} ${ref.lo ? `${r[ref.lo]}–${r[ref.hi]}°` : `${Math.round(r[ref.key])}°`}`) : ''] };
    });
    return svg;
  });
}

export function columns(rows, o) {
  const max = nice(Math.max(o.min, ...rows.map(r => r[o.key] || 0)), o.steps);
  return auto(o.cls, `${o.name}，最高 ${o.fmt(Math.max(...rows.map(r => r[o.key] || 0)))}`, (w, tip, box) => {
    const H = 128, m = { l: 30, r: 10, t: 18, b: 22 }, inner = { ...m, l: m.l + 12, r: m.r + 12 }, { X, ticks } = timeAxis(rows, w, inner, H), Y = v => H - m.b - v / max * (H - m.t - m.b);
    let gap = Infinity; rows.forEach((r, i) => { if (i) gap = Math.min(gap, X(r.ts) - X(rows[i - 1].ts)); });
    const bw = Math.max(4, Math.min(20, gap - 2)), top = rows.reduce((a, b) => ((b[o.key] || 0) > (a[o.key] || 0) ? b : a));
    const bar = r => { const v = r[o.key] || 0, x = X(r.ts) - bw / 2, y = Y(v), b = H - m.b, q = Math.min(4, bw / 2, b - y); return v ? s('path', { class: 'bar', d: `M${x} ${b}V${y + q}Q${x} ${y} ${x + q} ${y}H${x + bw - q}Q${x + bw} ${y} ${x + bw} ${y + q}V${b}Z` }) : null; };
    const svg = s('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H }, grid([0, max / 2, max], Y, w, m, o.unit), rows.map(bar), ticks,
      o.ref && o.ref.v <= max ? [s('line', { class: 'refline', x1: m.l, x2: w - m.r, y1: Y(o.ref.v), y2: Y(o.ref.v) }), s('text', { class: 'ax', x: w - m.r, y: Y(o.ref.v) - 5, 'text-anchor': 'end' }, o.ref.name)] : null,
      top[o.key] ? s('text', { class: 'val', x: X(top.ts), y: Y(top[o.key]) - 5, 'text-anchor': 'middle' }, o.fmt(top[o.key])) : null);
    hover(svg, box, tip, rows.map(r => X(r.ts)), w, H, m, i => ({ tip: [h('b.t', null, o.fmt(rows[i][o.key] || 0)), h('span', null, `${rows[i].hm} ${rows[i].n}`), o.ref ? h('span', null, o.ref.name) : ''] }));
    return svg;
  });
}

// 一趟記錄的剖面，橫軸是公里。o：{ rows: [[公里, 數值]], km: 全長, name, unit, steps, cls, peak: [公里, 數值], pick(第幾公里，離開是 null) }
// 回傳的元素有 at(公里)、off()，給地圖和另一張圖連動
export function profile(o) {
  const V = o.rows.map(r => Math.max(0, r[1])), hi = Math.max(...V, o.peak?.[1] ?? 0, 1), top = nice(hi * 1.03, o.steps), say = v => `${Math.round(v).toLocaleString()}${o.unit}`; let ctl = null;
  const el = auto(o.cls, `${o.name}，最高 ${say(hi)}`, (w, tip, box) => {
    const H = 126, m = { l: 42, r: 8, t: 24, b: 20 }, X = km => m.l + km / (o.km || 1) * (w - m.l - m.r), Y = v => H - m.b - v / top * (H - m.t - m.b), pts = o.rows.map((r, i) => [X(r[0]), Y(V[i])]), end = w - m.r;
    const svg = s('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H }, [top / 2, top].map(v => s('g', null, s('line', { class: 'grid', x1: m.l, x2: end, y1: Y(v), y2: Y(v) }), s('text', { class: 'ax', x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, v.toLocaleString()))),
      s('path', { class: 'area', d: path(pts) + `L${pts.at(-1)[0].toFixed(1)} ${H - m.b}L${pts[0][0].toFixed(1)} ${H - m.b}Z` }), s('line', { class: 'base', x1: m.l, x2: end, y1: H - m.b, y2: H - m.b }), s('path', { class: 'ln', d: path(pts) }),
      o.peak ? [s('circle', { class: 'mk', cx: X(o.peak[0]), cy: Y(o.peak[1]), r: 4.5 }), s('text', { class: 'val', x: Math.max(m.l, Math.min(end, X(o.peak[0]))), y: Y(o.peak[1]) - 8, 'text-anchor': X(o.peak[0]) < m.l + 34 ? 'start' : X(o.peak[0]) > end - 34 ? 'end' : 'middle' }, say(o.peak[1]))] : null,
      s('text', { class: 'ax', x: m.l, y: H - 4 }, '0 km'), s('text', { class: 'ax', x: end, y: H - 4, 'text-anchor': 'end' }, `${o.km < 100 ? o.km.toFixed(1) : Math.round(o.km)} km`));
    ctl = hover(svg, box, tip, pts.map(p => p[0]), w, H, m, i => ({ dots: [s('circle', { cx: pts[i][0], cy: pts[i][1], r: 5.5 })], tip: [h('b.t', null, say(V[i])), h('span', null, `第 ${o.rows[i][0].toFixed(1)} 公里`)] }), i => o.pick?.(i < 0 ? null : o.rows[i][0]));
    return svg;
  });
  const near = km => { let a = 0, b = o.rows.length - 1; while (b - a > 1) { const m = (a + b) >> 1; o.rows[m][0] <= km ? a = m : b = m; } return km - o.rows[a][0] < o.rows[b][0] - km ? a : b; };
  return Object.assign(el, { at: km => ctl?.at(near(km)), off: () => ctl?.off() });
}

// 一年十二個月各騎多少公里。rows：[[公里, 幾趟], …] 十二個
export function months(rows, name) {
  const top = nice(Math.max(...rows.map(r => r[0]), 40), [50, 100, 200, 300, 500, 800, 1000, 1500, 2000, 3000, 5000]), best = rows.reduce((b, r, i) => (r[0] > rows[b][0] ? i : b), 0);
  return auto('year', `${name}每月里程，最多 ${Math.round(rows[best][0])} 公里`, (w, tip, box) => {
    const H = 138, m = { l: 42, r: 4, t: 22, b: 22 }, step = (w - m.l - m.r) / 12, bw = Math.min(24, step - 5), X = i => m.l + step * (i + .5), Y = v => H - m.b - v / top * (H - m.t - m.b), b = H - m.b;
    const svg = s('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H }, [top / 2, top].map(v => s('g', null, s('line', { class: 'grid', x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v) }), s('text', { class: 'ax', x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, v.toLocaleString()))),
      rows.map(([v], i) => { if (!v) return null; const y = Math.min(Y(v), b - 3), q = Math.min(5, bw / 2, b - y), x = X(i) - bw / 2; return s('path', { class: 'bar', d: `M${x} ${b}V${y + q}Q${x} ${y} ${x + q} ${y}H${x + bw - q}Q${x + bw} ${y} ${x + bw} ${y + q}V${b}Z` }); }),
      s('line', { class: 'base', x1: m.l, x2: w - m.r, y1: b, y2: b }), rows.map((_, i) => s('text', { class: 'ax', x: X(i), y: H - 5, 'text-anchor': 'middle' }, i + 1)), rows[best][0] ? s('text', { class: 'val', x: X(best), y: Y(rows[best][0]) - 6, 'text-anchor': best > 10 ? 'end' : 'middle' }, Math.round(rows[best][0]).toLocaleString()) : null);
    hover(svg, box, tip, rows.map((_, i) => X(i)), w, H, m, i => ({ tip: [h('b.t', null, `${Math.round(rows[i][0]).toLocaleString()} 公里`), h('span', null, `${i + 1} 月・${rows[i][1]} 趟`)] })); return svg;
  });
}
