// 路線地圖：台灣用國土測繪中心電子地圖，其他地區用 OpenStreetMap
import { h, icon } from './util.js';
import * as A from './art.js';
import * as R from './rider.js';

// 外框大小變了（轉方向、縮成小視窗又回來），地圖跟著重算，不然會缺一塊
export const fit = m => { const el = m.getContainer(), o = new ResizeObserver(() => { if (el.clientWidth) m.invalidateSize({ animate: false }); }); o.observe(el); m.on('unload', () => o.disconnect()); brim(el); return m; };
// iPhone 從最左邊滑是「上一頁」，可是地圖會把手指攔去拖地圖。左邊留一條細的不歸地圖管，撥得回去
const APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function brim(el) { if (!APPLE) return; const b = h('i.brim'); for (const k of ['touchstart', 'pointerdown', 'mousedown', 'click', 'dblclick']) b.addEventListener(k, e => e.stopPropagation(), { passive: true }); el.append(b); }
let lib;
export function leaflet() {
  return lib || (lib = new Promise((ok, no) => {
    document.head.append(h('link', { rel: 'stylesheet', href: 'vendor/leaflet.css' }));
    document.head.append(h('script', { src: 'vendor/leaflet.js', onload: () => ok(window.L), onerror: () => { lib = null; no(new Error('map')); } }));
  }));
}
export const TILE = {
  tw: ['https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 19, attribution: '內政部國土測繪中心' }],
  other: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap 貢獻者' }],
};

export async function mount(el, trip, day, { onPick, onLocate, onMates, onCrew, onTurn, onWarn, sticker }) {
  const L = await leaflet();
  if (!el.isConnected) return null;
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const map = fit(L.map(el, { zoomControl: false, attributionControl: true, zoomSnap: .5 }));
  map.attributionControl.setPrefix(false).setPosition('topleft');
  const t = TILE[trip.region] || TILE.other;
  L.tileLayer(t[0], t[1]).addTo(map);
  for (const d of trip.days) if (d !== day) L.polyline(d.path, { color: css('--muted'), weight: 3, opacity: .45, interactive: false }).addTo(map);
  L.polyline(day.path, { color: '#fff', weight: 9, opacity: .9, interactive: false }).addTo(map);
  const line = L.polyline(day.path, { color: css('--sign'), weight: 5, interactive: false }).addTo(map);
  let n = 0;
  const pins = new Map();
  for (const p of day.stops) {
    if (!p.lat) continue;
    const main = p.goal || p.k === 'opt';
    if (main) n++;
    const m = L.marker([p.lat, p.lon], { title: p.n, alt: p.n, riseOnHover: true, zIndexOffset: main ? 500 : 0, icon: L.divIcon({ className: '', iconSize: main ? [40, 40] : [16, 16], html: `<span class="pin ${main ? '' : 'sm'} ${p.k || ''}">${main ? A.pic(A.kindOf(p), 25).outerHTML + `<b>${n}</b>` : ''}</span>` }) }).addTo(map);
    m.on('click', () => onPick(p)); pins.set(p, m);
  }
  const all = () => map.fitBounds(line.getBounds(), { paddingTopLeft: [32, 46], paddingBottomRight: [80, 206] });   // 右邊留給按鈕，下方留給站點卡片
  all();
  let flags = [], dot, ring, follow = false, crew = [], self = null;
  map.on('dragstart', () => { follow = false; });
  // 車友貼紙：在畫面上太近的疊成一張，寫幾個人；跟我重疊時往右挪，兩張都看得到
  const stuck = new Map(), badge = h('i');
  function place() {
    const z = map.getZoom(), groups = [], keep = new Set(), me = self && map.project(self, z);
    for (const m of crew) {
      const at = map.project([m.lat, m.lon], z), g = groups.find(x => x.at.distanceTo(at) < 46);
      g ? g.who.push(m) : groups.push({ at, who: [m] });
    }
    for (const g of groups) {
      const key = g.who.map(m => m.id).join(), at = [g.who[0].lat, g.who[0].lon], el = sticker(g.who), side = !!me && me.distanceTo(g.at) < 46;
      if (side) el.classList.add('side');
      const sig = el.outerHTML;
      let x = stuck.get(key);
      if (x?.sig !== sig) {
        const ic = L.divIcon({ className: '', iconSize: [46, 46], iconAnchor: [side ? -22 : 23, 23], html: el });
        if (x) x.m.setIcon(ic);
        else { x = { m: L.marker(at, { icon: ic, title: g.who.map(m => m.name).join('、'), zIndexOffset: 800 }).addTo(map) }; x.m.on('click', () => onMates(g.who.map(m => m.id))); stuck.set(key, x); }
        x.sig = sig;
      }
      x.m.setLatLng(at); keep.add(key);
    }
    for (const [k, x] of stuck) if (!keep.has(k)) { x.m.remove(); stuck.delete(k); }
    badge.textContent = crew.length || '';
  }
  map.on('zoomend', place);
  const api = {
    all,
    focus(p) { map.setView([p.lat, p.lon], Math.max(map.getZoom(), 13)); for (const [q, m] of pins) m.getElement()?.firstChild.classList.toggle('on', q === p); },
    me(g) {
      const at = [g.lat, g.lon];
      if (!dot) {
        ring = L.circle(at, { radius: g.acc, color: '#1a73e8', weight: 1, fillOpacity: .12, interactive: false }).addTo(map);
        dot = L.marker(at, { interactive: false, zIndexOffset: 900, icon: L.divIcon({ className: '', iconSize: [46, 44], html: `<span class="medot">${R.face(46).outerHTML}</span>` }) }).addTo(map);
      }
      dot.setLatLng(at); ring.setLatLng(at).setRadius(g.acc); self = at; if (crew.length) place();
      if (follow) map.setView(at, Math.max(map.getZoom(), 13));
    },
    follow() { follow = true; },
    crew(list) { if (list.length || crew.length) { crew = list; place(); } },
    warns(list) { const k = list.map(w => w.id).join(); if (k === flags.key) return; flags.forEach(m => m.remove()); flags = list.map(w => L.marker([w.lat, w.lon], { title: `${w.name}：這裡要小心`, zIndexOffset: 950, icon: L.divIcon({ className: '', iconSize: [40, 40], iconAnchor: [20, 36], html: h('span.warnpin', null, A.pic('warn', 38)) }) }).on('click', () => onWarn?.(w)).addTo(map)); flags.key = k; },
    look(list, us, low = 220) { follow = false; const pts = list.map(m => [m.lat, m.lon]); if (self && us) pts.push(self);   // us：連我自己一起放進畫面
      map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [56, 60], paddingBottomRight: [104, low], maxZoom: 14 }); },
    size() { map.invalidateSize(); },
    destroy() { map.remove(); },
  };
  el.append(h('div.mapbtns', null,
    h('button', { type: 'button', 'aria-label': '顯示我的位置', onclick: () => { follow = true; onLocate(); } }, icon('me', 24)),
    h('button', { type: 'button', 'aria-label': '顯示整天路線', onclick: () => { follow = false; all(); } }, icon('map', 24)),
    onCrew ? h('button.crewbtn', { type: 'button', onclick: onCrew }, icon('crew', 22), h('small', null, '車友'), badge) : null,
    onTurn ? h('button.crewbtn', { type: 'button', onclick: onTurn }, icon('hill', 23), h('small.turnto', null, '立體')) : null));
  return api;
}
