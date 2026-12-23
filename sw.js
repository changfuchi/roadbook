// 離線可看：程式檔存在手機，行程檔先抓新的、沒網路才用舊的
const VERSION = '0b700fd385';
const SHELL = 'shell-' + VERSION;
const FILES = ['./', 'app.css', 'js/main.js', 'js/util.js', 'js/trips.js', 'js/weather.js', 'js/charts.js', 'js/links.js', 'js/map.js',
  'fonts/barlow-condensed-500.woff2', 'fonts/barlow-condensed-600.woff2', 'fonts/barlow-condensed-700.woff2',
  'vendor/leaflet.css', 'vendor/leaflet.js', 'vendor/qrcode.js', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/t/')) return e.respondWith(freshFirst(e.request));
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(SHELL).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
async function freshFirst(req) {
  const c = await caches.open('trips'), old = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  if (!old) return net;
  const slow = new Promise(ok => setTimeout(() => ok(old), 4000));   // 訊號差時最多等 4 秒
  return Promise.race([net.then(r => (r.ok ? r : old), () => old), slow]);
}
