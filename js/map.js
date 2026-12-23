// 路線地圖：台灣用國土測繪中心電子地圖，其他地區用 OpenStreetMap
import { h, icon } from './util.js';
import * as A from './art.js';
import * as R from './rider.js';

let lib;
function leaflet() {
  return lib || (lib = new Promise((ok, no) => {
    document.head.append(h('link', { rel: 'stylesheet', href: 'vendor/leaflet.css' }));
    document.head.append(h('script', { src: 'vendor/leaflet.js', onload: () => ok(window.L), onerror: () => { lib = null; no(new Error('map')); } }));
  }));
}
const TILE = {
  tw: ['https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 19, attribution: '內政部國土測繪中心' }],
  other: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap 貢獻者' }],
};

export async function mount(el, trip, day, { onPick, onLocate }) {
  const L = await leaflet();
  if (!el.isConnected) return null;
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const map = L.map(el, { zoomControl: false, attributionControl: true, zoomSnap: .5 });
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
  let dot, ring, follow = false;
  map.on('dragstart', () => { follow = false; });
  const api = {
    all,
    focus(p) { map.setView([p.lat, p.lon], Math.max(map.getZoom(), 13)); for (const [q, m] of pins) m.getElement()?.firstChild.classList.toggle('on', q === p); },
    me(g) {
      const at = [g.lat, g.lon];
      if (!dot) {
        ring = L.circle(at, { radius: g.acc, color: '#1a73e8', weight: 1, fillOpacity: .12, interactive: false }).addTo(map);
        dot = L.marker(at, { interactive: false, zIndexOffset: 900, icon: L.divIcon({ className: '', iconSize: [46, 44], html: `<span class="medot">${R.face(46).outerHTML}</span>` }) }).addTo(map);
      }
      dot.setLatLng(at); ring.setLatLng(at).setRadius(g.acc);
      if (follow) map.setView(at, Math.max(map.getZoom(), 13));
    },
    follow() { follow = true; },
    size() { map.invalidateSize(); },
    destroy() { map.remove(); },
  };
  el.append(h('div.mapbtns', null,
    h('button', { type: 'button', 'aria-label': '顯示我的位置', onclick: () => { follow = true; onLocate(); } }, icon('me', 24)),
    h('button', { type: 'button', 'aria-label': '顯示整天路線', onclick: () => { follow = false; all(); } }, icon('map', 24))));
  return api;
}
