// 離線可看：程式檔存在手機，行程檔先抓新的、沒網路才用舊的
const VERSION = 'f2f9470e10';
const SHELL = 'shell-' + VERSION, ART = 'art-f9e64c41';   // ART：騎車夥伴的圖和立體地形，有重做才會換
const FILES = ['./', 'app.css', 'js/main.js', 'js/util.js', 'js/trips.js', 'js/weather.js', 'js/charts.js', 'js/links.js', 'js/map.js', 'js/art.js', 'js/rider.js', 'js/scene.js', 'js/sheet.js', 'js/back.js', 'js/crew.js', 'js/who.js', 'js/riders.js', 'js/relay.js', 'js/voice.js', 'js/desk.js', 'js/tilt.js', 'js/rec.js', 'js/native.js',
  'more.css', 'js/more/trail.js', 'js/more/live.js', 'js/more/float.js', 'js/more/ball.js', 'js/more/howto.js', 'js/more/rides.js', 'js/more/full.js', 'js/more/aim.js', 'js/more/sound.js', 'js/more/motor.js', 'js/more/card.js', 'js/more/pen.js', 'js/3d/ground.js',   // 記路線、拍照在山上沒訊號也要能開
  'vendor/leaflet.css', 'vendor/leaflet.js', 'vendor/qrcode.js', 'icons/icon-192.png',
  'art/b-adv-red.webp', 'art/p-dog-adv-open.webp', 'art/p-dog-adv-happy.webp', 'art/h-dog-adv-open.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (/^(shell|art)-/.test(k) && k !== SHELL && k !== ART) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(font(e.request));
  if (u.origin !== location.origin || u.pathname.endsWith('.apk')) return;   // 安裝檔直接下載，不要存
  if (u.pathname.includes('/t/')) return e.respondWith(freshFirst(e.request));
  if (/\/(art|land)\/|\/who\/.*bin$/.test(u.pathname)) return e.respondWith(art(e.request));
  if (/\/(js\/(3d|more)\/|more\.css)/.test(u.pathname)) return e.respondWith(later(e.request));
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(SHELL).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
self.addEventListener('message', e => {   // 頁面說目前選哪一組，先整組存好
  if (Array.isArray(e.data?.art)) e.waitUntil(Promise.all(e.data.art.map(u => art(new Request(u)).catch(() => {}))));
});
async function art(req) {   // 圖看過一次就用存的
  for (const k of [SHELL, ART]) { const hit = await (await caches.open(k)).match(req.url); if (hit) return hit; }
  const r = await fetch(req.url, { cache: 'no-cache' });
  if (r.ok) { const copy = r.clone(); await (await caches.open(ART)).put(req.url, copy); }
  return r;
}
async function later(req) {   // 立體的程式：有人點開才下載，之後沒網路也能用
  const c = await caches.open(SHELL), hit = await c.match(req.url, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req.url, { cache: 'no-cache' });
  if (r.ok) { const copy = r.clone(); await c.put(req.url, copy); }
  return r;
}
async function font(req) {   // 字型檔不會變，存過就用存的
  const c = await caches.open('fonts'), old = await c.match(req.url, { ignoreVary: true });
  if (old) return old;
  const r = await fetch(req);
  if (r.ok) c.put(req.url, r.clone());
  return r;
}
async function freshFirst(req) {
  const c = await caches.open('trips'), old = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  if (!old) return net;
  const slow = new Promise(ok => setTimeout(() => ok(old), 4000));   // 訊號差時最多等 4 秒
  return Promise.race([net.then(r => (r.ok ? r : old), () => old), slow]);
}
