// 地形圖：哪一張蓋得到、那一點大約多高。立體地圖、儀表、看山共用
const { sin, cos, min, max, floor, PI } = Math, rad = PI / 180;
let maps; const pics = new Map();
const index = () => maps ||= fetch('land/index.json').then(r => (r.ok ? r.json() : {})).catch(e => { maps = null; throw e; });
export async function ground(pts) {   // 哪一張地形圖蓋得到這條路線
  for (const [name, m] of Object.entries(await index())) {
    const N = 256 * 2 ** m.z, px = (la, lo) => { const q = sin(la * rad); return [(lo + 180) / 360 * N - m.x, (.5 - Math.log((1 + q) / (1 - q)) / (4 * PI)) * N - m.y]; };
    if (!pts.every(p => { const [x, y] = px(p[0], p[1]); return x > 2 && y > 2 && x < m.w - 2 && y < m.h - 2; })) continue;
    if (!pics.has(name)) pics.set(name, fetch(`land/${name}.webp`).then(r => { if (!r.ok) throw new Error('land'); return r.blob(); }).then(b => createImageBitmap(b)).catch(e => { pics.delete(name); throw e; }));
    return { ...m, name, px, ll: (x, y) => [Math.atan(Math.sinh(PI * (1 - 2 * (y + m.y) / N))) / rad, (x + m.x) / N * 360 - 180], img: await pics.get(name), mpp: 40075016.7 * cos(pts[0][0] * rad) / N };
  }
  throw new Error('none');
}
// 回傳 at(緯度, 經度) → 大約幾公尺；海上和圖外是 0
const flat = new WeakMap();
export async function heights(pts) {
  const g = await ground(pts); let d = flat.get(g.img);
  if (!d) { const c = Object.assign(document.createElement('canvas'), { width: g.w, height: g.h }), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(g.img, 0, 0); const px = q.getImageData(0, 0, g.w, g.h).data; d = new Float32Array(g.w * g.h); for (let i = 0; i < d.length; i++) d[i] = (px[i * 4] / 255) ** 2 * g.top; flat.set(g.img, d); }
  const at = (la, lo) => { const [x, y] = g.px(la, lo); if (!(x >= 0 && y >= 0 && x < g.w - 1 && y < g.h - 1)) return 0; const a = floor(x), b = floor(y), u = x - a, v = y - b, i = b * g.w + a; return (d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + g.w] * (1 - u) + d[i + g.w + 1] * u) * v; };
  return Object.assign(at, { g });
}
