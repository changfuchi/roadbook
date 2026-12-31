// 在畫布上畫貼紙：短片和分享圖共用。W 是畫面寬度
export const INK = '#22303D';
const { min, max } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const font = (w, px, n) => `${w} ${px}px ${n ? 'Fredoka,' : ''}"Chiron GoRound TC",system-ui,"Microsoft JhengHei",sans-serif`;
export const pop = t => { t = clamp(t, 0, 1) - 1; return max(0, 1 + 2.7 * t ** 3 + 1.7 * t ** 2); }, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export const art = el => { el.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); return load('data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(el))); };
export const fonts = words => Promise.race([Promise.all([document.fonts.load(font(500, 30), words), document.fonts.load(font(600, 30, 1), '0123456789')]), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {});
export function pen(g, W) {
  const card = (x, y, w, q, r, fill, d = 3.5) => { g.beginPath(); g.roundRect(x, y + d, w, q, r); g.fillStyle = INK; g.fill(); g.beginPath(); g.roundRect(x, y, w, q, r); g.fillStyle = fill; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); };
  const word = (s, x, y, f, fill = INK, align = 'center', halo, wide = 4) => { g.font = f; g.textAlign = align; g.textBaseline = 'middle'; if (halo) { g.lineJoin = 'round'; g.lineWidth = wide; g.strokeStyle = halo; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); return g.measureText(s).width; };
  const fitTo = (s, px, room, n) => { g.font = font(800, px, n); return min(px, px * room / g.measureText(s).width); };
  const pill = (s, x, y, t, fill = '#FFC93C') => { const q = pop(t); if (q <= 0) return; g.save(); g.translate(x, y); g.scale(q, q); g.font = font(800, 16, 1); const w = g.measureText(s).width + 26; card(-w / 2, -17, w, 34, 17, fill); word(s, 0, 1, font(800, 16, 1)); g.restore(); };
  const shout = (s, y, t, px, x = W / 2, room = W - 56) => { const q = pop(t); if (q <= 0) return 0; g.save(); g.translate(x, y); g.scale(q, q); g.rotate(-.035); const z = fitTo(s, px, room); word(s, 0, 4, font(800, z), INK, 'center', INK, z * .30); word(s, 0, 0, font(800, z), '#fff', 'center', INK, z * .26); word(s, 0, 0, font(800, z), '#FFD75E'); g.restore(); return z; };
  // 照片：白框、照原本比例放進 w×q 的範圍；cover：裁切到剛好填滿
  const photo = (b, x, y, w, q, tilt = 0, cover) => { const w0 = b.videoWidth || b.naturalWidth || b.width, h0 = b.videoHeight || b.naturalHeight || b.height, k = cover ? max(w / w0, q / h0) : min(w / w0, q / h0), a = cover ? w : w0 * k, c = cover ? q : h0 * k; g.save(); g.translate(x, y); g.rotate(tilt); g.beginPath(); g.roundRect(-a / 2 - 7, -c / 2 - 7 + 4, a + 14, c + 14, 18); g.fillStyle = INK; g.fill(); g.beginPath(); g.roundRect(-a / 2 - 7, -c / 2 - 7, a + 14, c + 14, 18); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.roundRect(-a / 2, -c / 2, a, c, 12); g.clip(); g.drawImage(b, -w0 * k / 2, -h0 * k / 2, w0 * k, h0 * k); g.restore(); return [a, c]; };
  return { card, word, fitTo, pill, shout, photo };
}
