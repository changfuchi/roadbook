// 圖表：海拔剖面、氣溫折線、降雨與陣風長條。全部是可點、可滑的 SVG
import { h, s, along } from './util.js';
import { face } from './rider.js';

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

// 滑過或按住顯示數值；方向鍵也可以移動
function hover(svg, box, tip, xs, w, H, m, show) {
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
  const near = ev => { const x = ev.clientX - svg.getBoundingClientRect().left; let b = 0; xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[b] - x)) b = i; }); at(b); };
  svg.addEventListener('pointermove', near); svg.addEventListener('pointerdown', near); svg.addEventListener('pointerleave', off);
  box.onkeydown = ev => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    ev.preventDefault(); at(Math.max(0, Math.min(xs.length - 1, cur + (ev.key === 'ArrowRight' ? 1 : -1))));
  };
  box.onblur = off;
}

const rider = (x, y, w) => { const f = face(28); f.setAttribute('x', Math.max(0, Math.min(w - 28, x - 14))); f.setAttribute('y', y - 27); return f; };   // 目前位置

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
