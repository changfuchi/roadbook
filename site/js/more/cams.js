// 沿路即時影像：公路局路口攝影機，挑離路線近的。清單用 trip-planning/tools/cams.py 更新
import { h, icon, hm, now, onLine } from '../util.js';
import * as A from '../art.js';
import { style, full } from './full.js';

const { max, min, round, abs } = Math, LIVE = 40; let all;   // LIVE：連續畫面播幾秒，之後改成每 4 秒一張，省流量
const load = () => all ||= fetch('js/more/cams.json').then(r => { if (!r.ok) throw new Error('cams'); return r.json(); }).catch(e => { all = null; throw e; });
// 離路線 120 公尺內的，照里程排；太密的只留一支
export async function onRoute(d) {
  const { c } = await load(), P = d.path, la = P.map(p => p[0]), lo = P.map(p => p[1]), box = [min(...la) - .002, max(...la) + .002, min(...lo) - .002, max(...lo) + .002], out = [];
  for (const [n, id, y, x, road, mark, name] of c) {
    const p = [y / 1e4, x / 1e4]; if (p[0] < box[0] || p[0] > box[1] || p[1] < box[2] || p[1] > box[3]) continue;
    const a = onLine(P, d.cum, p), b = onLine(P, d.cum, p, d.km), one = { url: `https://cctv-ss${String(n).padStart(2, '0')}.thb.gov.tw/${id}`, road: road.replace(/^台(\S+)線$/, '台 $1 線'), mark, name };
    if (a.off < .12) out.push({ ...one, km: a.km }); if (b.off < .12 && abs(a.km - b.km) > 3) out.push({ ...one, km: b.km });   // 來回走同一條路，兩趟都要有
  }
  out.sort((p, q) => p.km - q.km || !!q.name - !!p.name); const keep = []; for (const p of out) { const q = keep.at(-1); if (!q || p.km - q.km > 1.2) keep.push(p); else if (p.name && !q.name) keep[keep.length - 1] = p; } return keep;
}
const title = p => p.name || `${p.road}${p.mark != null ? ` ${p.mark}K` : ''}`, far = km => (km < 10 ? +km.toFixed(1) : round(km)) + ' 公里';

export async function open(c) {   // c：跟儀表同一份資料
  await style(); const { S } = c, d = S.d, list = await onRoute(d), rows = h('div.camrows'), pic = h('img', { alt: '' }), lamp = h('span.camlamp'), name = h('h2'), sub = h('p'), tv = h('div.camtv', null, pic, h('div.camnone', null, A.pic('cctv', 44), h('span', null, '這支現在沒有畫面')), lamp);
  const step = n => show(at + n), prev = h('button.btn', { type: 'button', onclick: () => step(-1) }, icon('back', 20), '前一支'), next = h('button.btn.solid', { type: 'button', onclick: () => step(1) }, '下一支', icon('go', 20)), seen = new Set(); let at = -1, timer = 0, end = 0, turn = 0, live = null;
  const cut = () => { if (live) live.src = ''; live = null; }, eye = () => { if (!document.hidden) return at >= 0 && show(at); turn++; clearTimeout(timer); cut(); pic.src = ''; tv.className = 'camtv wait'; };   // 換一支、關掉、切到別的 APP 就斷線，不要一直吃流量
  const box = full('cams', [h('div.camtop', null, h('h1', null, '沿路即時影像'), tv, h('div.camname', null, name, sub), h('div.fxacts', null, prev, next)), rows], () => { clearInterval(tick); clearTimeout(timer); document.removeEventListener('visibilitychange', eye); io.disconnect(); cut(); pic.src = ''; });
  document.addEventListener('visibilitychange', eye);
  const here = () => (c.live() && S.run.km != null ? S.run.km : null), where = p => { const k = here(); return k == null ? `路線第 ${round(p.km)} 公里` : p.km > k + .2 ? `再 ${far(p.km - k)}` : p.km < k - .2 ? '已經過了' : '就在這裡'; };
  // 一張一張換，先載好再換上去，不會閃
  // 壞掉的攝影機會回一張正方形的叉叉圖，當成沒畫面
  const shot = (p, img, ok, bad) => { const n = new Image(); n.onload = () => { if (n.naturalWidth === n.naturalHeight) return bad(); img.src = n.src; ok(); }; n.onerror = bad; n.src = `${p.url}/snapshot?t=${Date.now()}`; };
  const io = new IntersectionObserver(es => es.forEach(e => { const b = e.target; if (!e.isIntersecting) return seen.delete(b); seen.add(b); thumb(b); }), { root: rows, rootMargin: '40px 80px' });
  const thumb = b => shot(b.cam, b.firstChild.firstChild, () => { b.className = 'camcard on'; }, () => { if (!b.classList.contains('on')) b.className = 'camcard off'; });
  function show(i, skip = 0) {   // skip：這支壞的話，自動往下跳幾支
    if (!list.length) return; at = (i + list.length) % list.length; const p = list[at], me = ++turn; clearTimeout(timer); cut(); name.textContent = title(p); sub.textContent = [p.name && `${p.road}${p.mark != null ? ` ${p.mark}K` : ''}`, where(p)].filter(Boolean).join('・'); tv.className = 'camtv wait'; lamp.textContent = '連線中'; pic.onload = null; pic.src = ''; end = Date.now() + LIVE * 1000;
    rows.querySelectorAll('.now').forEach(b => b.classList.remove('now')); const b = cards[at]; b?.classList.add('now'); b?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    shot(p, pic, () => { if (me !== turn) return; tv.className = 'camtv'; lamp.textContent = `${hm(c.tz, now())} 的畫面`; play(p, me); }, () => { if (me !== turn) return; if (skip && at + 1 < list.length) return show(at + 1, skip - 1); tv.className = 'camtv none'; lamp.textContent = '沒有訊號'; });
  }
  function play(p, me) {   // 連續畫面；這支手機放不出來就一直換單張
    const v = live = new Image(); v.src = `${p.url}?t=${Date.now()}`; let n = 0;
    const look = () => { if (me !== turn || box.over) return; if (!v.on && v.naturalWidth) { v.on = true; pic.src = v.src; tv.classList.add('live'); lamp.textContent = '直播'; } if (Date.now() > end || (!v.on && ++n > 12)) return still(p, me); timer = setTimeout(look, 500); }; look();
  }
  function still(p, me) { cut(); tv.classList.remove('live'); lamp.textContent = '點畫面繼續直播'; const go = () => { if (me !== turn || box.over) return; if (!document.hidden) shot(p, pic, () => {}, () => {}); timer = setTimeout(go, 4000); }; go(); }
  tv.onclick = () => at >= 0 && show(at);
  const cards = list.map((p, i) => { const b = h('button.camcard', { type: 'button', onclick: () => show(i) }, h('span', null, h('img', { alt: '' })), h('b', null, title(p)), h('small', null, where(p))); b.cam = p; return b; });
  const goals = d.stops.filter(p => p.goal && p.km != null && !p.offroute && p.km > .3); let from = 0;
  for (const g of goals) { const leg = cards.filter((b, i) => i >= from && list[i].km <= g.km + .6); from += leg.length; if (leg.length) rows.append(h('section', null, h('h3', null, '往 ', g.n, h('small', null, `${leg.length} 支`)), h('div.roll', null, leg))); }
  if (from < cards.length) rows.append(h('section', null, h('h3', null, '最後一段'), h('div.roll', null, cards.slice(from))));
  rows.append(h('p.camfoot', null, list.length ? '畫面來自交通部公路局，是現在的樣子，看完不會留下來。連續畫面一分鐘大約 5 MB。' : '這天的路線附近沒有公路局的攝影機。'));
  cards.forEach(b => io.observe(b)); const tick = setInterval(() => { if (!document.hidden) seen.forEach(thumb); }, 12000);
  if (list.length) { const k = here(), i = k == null ? 0 : list.findIndex(p => p.km > k); show(max(0, i), 5); } else tv.className = 'camtv none';
}
