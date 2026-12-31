// 插畫：天氣小臉、停靠點貼紙。騎車夥伴在 rider.js。全部是手寫 SVG，沒有外部圖檔
const K = '#24313E', RED = '#FF6B57', SUN = '#FFC93C', SKY = '#8FD6F2', MINT = '#7EDCB5', PINK = '#FF9FB2', BLUE = '#3E9BEA';

export function svg(box, body, size, cls = '') {
  const t = document.createElement('template'), [w, hgt] = box.split(' ').slice(2).map(Number);
  t.innerHTML = `<svg viewBox="${box}" width="${size}" height="${Math.round(size * hgt / w)}" class="art ${cls}" aria-hidden="true" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  return t.content.firstChild;
}

/* ---------- 天氣小臉 ---------- */
const smile = (x, y, k = 1) => `<g stroke="none" fill="${K}"><circle cx="${x - 4.500 * k}" cy="${y}" r="${1.700 * k}"/><circle cx="${x + 4.500 * k}" cy="${y}" r="${1.700 * k}"/></g><path d="M${x - 2.400 * k} ${y + 2.600 * k}q${2.400 * k} ${2.600 * k} ${4.800 * k} 0" stroke-width="${1.700 * k}"/><g stroke="none" fill="${PINK}"><circle cx="${x - 7.800 * k}" cy="${y + 2.800 * k}" r="${1.700 * k}"/><circle cx="${x + 7.800 * k}" cy="${y + 2.800 * k}" r="${1.700 * k}"/></g>`;
const cloud = (x, y, fill, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M8 24a7.500 7.500 0 0 1-.6-15A10 10 0 0 1 26.500 7.600 8.300 8.300 0 0 1 27 24z" fill="${fill}"/>`;
const ray = (x, y, r1, r2, w) => [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const c = Math.cos(a * Math.PI / 180), q = Math.sin(a * Math.PI / 180); return `M${(x + r1 * c).toFixed(1)} ${(y + r1 * q).toFixed(1)}L${(x + r2 * c).toFixed(1)} ${(y + r2 * q).toFixed(1)}`; }).join('') + `" stroke="#F5A800" stroke-width="${w}`;
const sunny = `<path class="rays" style="transform-origin:20px 20px" d="${ray(20, 20, 14.5, 17.5, 3.4)}"/><circle cx="20" cy="20" r="10.500" fill="${SUN}"/>${smile(20, 19, .95)}`;
const moony = `<path d="M26 6a14.500 14.500 0 1 0 9.500 20.500A12.500 12.500 0 0 1 26 6z" fill="#FFE08A"/><path d="M12.500 20.500q2 2 4 0M20 23.500q2 2 4 0" stroke-width="1.700"/><path d="M32 8l1.300 2.700 2.700 1.300-2.700 1.300L32 16l-1.300-2.700L28 12l2.700-1.300z" fill="${SUN}" stroke-width="1.400"/>`;
const drops = (n, len = 5) => [[12, 31], [20, 33], [28, 31]].slice(0, n).map(([x, y]) => `M${x} ${y}l-1.600 ${len}`).join('');
const WX = {
  sun: sunny, moon: moony,
  part: `<path d="${ray(27, 13, 9.5, 12, 2.8)}"/><circle cx="27" cy="13" r="7.500" fill="${SUN}"/>${cloud(1, 11, '#fff', .98)}${smile(18.5, 26, .9)}`,
  partn: `<path d="M31 3a9 9 0 1 0 6 12.600A8 8 0 0 1 31 3z" fill="#FFE08A"/>${cloud(1, 11, '#fff', .98)}${smile(18.5, 26, .9)}`,
  cloud: `${cloud(9, 3, '#C3D2DD', .85)}${cloud(1, 9, '#fff')}${smile(18.5, 24.5, .95)}`,
  fog: `${cloud(3, 0, '#E9F0F4', .95)}${smile(20, 15, .9)}<path d="M5 28q4-3 8 0t8 0 8 0 6 0M9 35q4-3 8 0t8 0 6 0" stroke="#8FA3B1" stroke-width="2.800"/>`,
  drizzle: `${cloud(3, 1, '#E3EDF3')}${smile(20.5, 16.5, .95)}<path d="${drops(3, 3)}" stroke="${BLUE}" stroke-width="3"/>`,
  rain: `${cloud(3, 0, '#BCD2E2')}${smile(20.5, 15.5, .95)}<path d="${drops(3, 6)}" stroke="${BLUE}" stroke-width="3.200"/>`,
  storm: `${cloud(3, 0, '#9DB0C4')}${smile(20.5, 15, .95)}<path d="M21 24l-6 8h5l-2 7 8-9h-5l3-6z" fill="${SUN}" stroke-width="1.700"/>`,
  snow: `${cloud(3, 0, '#EEF5FA')}${smile(20.5, 15.5, .95)}<g fill="#fff" stroke="${BLUE}" stroke-width="1.700"><circle cx="11" cy="32" r="2.500"/><circle cx="20" cy="35" r="2.500"/><circle cx="29" cy="32" r="2.500"/></g>`,
};
export function skyKind(code, night) {
  if (code == null) return night ? 'moon' : 'part';
  if (code === 0) return night ? 'moon' : 'sun';
  if (code <= 1) return night ? 'moon' : 'part';
  if (code === 2) return night ? 'partn' : 'part';
  if (code === 3) return 'cloud';
  if (code <= 48) return 'fog';
  if (code <= 57) return 'drizzle';
  if (code <= 67) return 'rain';
  if (code <= 77 || code === 85 || code === 86) return 'snow';
  return code >= 95 ? 'storm' : 'rain';
}
export const weather = (code, night, size = 26) => svg('0 0 40 40', WX[skyKind(code, night)], size, 'wxi');

/* ---------- 停靠點貼紙 ---------- */
const PIC = {
  store: `<path d="M6 14h20v13H6z" fill="#fff"/><path d="M9 18h7v9H9z" fill="${SKY}"/><path d="M19 18h5v4h-5z" fill="${SKY}"/><path d="M4 7h24l1 6a3.300 3.300 0 0 1-5 2 3.700 3.700 0 0 1-5 0 3.700 3.700 0 0 1-6 0 3.700 3.700 0 0 1-5 0 3.300 3.300 0 0 1-5-2z" fill="${RED}"/><path d="M11 7.500v7M21 7.500v7" stroke="#fff" stroke-width="3"/><path d="M4 7h24l1 6a3.300 3.300 0 0 1-5 2 3.700 3.700 0 0 1-5 0 3.700 3.700 0 0 1-6 0 3.700 3.700 0 0 1-5 0 3.300 3.300 0 0 1-5-2z"/>`,
  fuel: `<path d="M6 27V8a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v19z" fill="${RED}"/><path d="M9.500 9h6v5h-6z" fill="#fff"/><path d="M4 27h17M19 16h2.500a2 2 0 0 1 2 2v4a2 2 0 0 0 4 0V12l-4-4"/><path d="M12.500 17c2 2.300 2.600 3.400 2.600 4.500a2.600 2.600 0 0 1-5.200 0c0-1.100.6-2.200 2.600-4.500z" fill="${SUN}" stroke-width="1.500"/>`,
  food: `<path d="M11 9q-2-2 0-4M16 9q-2-2 0-4M21 9q-2-2 0-4" stroke="#8FA3B1"/><path d="M4 15h24a12 11 0 0 1-7.500 10.500V27h-9v-1.500A12 11 0 0 1 4 15z" fill="${RED}"/><path d="M7 15q2-4 5-2 2-3 5-1 3-2 5 .500 2-1 3 2.500z" fill="${SUN}"/><path d="M4 15h24"/>`,
  bed: `<path d="M4 7v20M4 23h24M28 27v-9"/><path d="M4 23v-6h24v6z" fill="${BLUE}"/><rect x="6" y="12" width="8" height="6" rx="2.500" fill="#fff"/><path d="M23 4a4.500 4.500 0 1 0 4 6.500A4 4 0 0 1 23 4z" fill="${SUN}" stroke-width="1.700"/>`,
  lighthouse: `<path d="M20 9l8-3v7z M12 9L4 6v7z" fill="#FFE89A" stroke="none"/><path d="M12.500 13h7l2 14h-11z" fill="#fff"/><path d="M12 17.500h8l.6 4h-9.200z" fill="${RED}"/><path d="M12.500 7h7v6h-7z" fill="${SUN}"/><path d="M11.500 7L16 3l4.500 4zM10.500 13h11M7 27h18" fill="${RED}"/>`,
  bridge: `<path d="M3 24q3-2.500 6 0t6 0 6 0 6 0 2 0" stroke="${BLUE}" stroke-width="2.600"/><path d="M3 18.500h26" stroke-width="3.400"/><path d="M16 3l-3 20M16 3l3 20"/><path d="M16 5L5 18M16 5l11 13M16 9.500L9.500 18M16 9.500l6.500 8.500" stroke-width="1.500"/>`,
  tunnel: `<path d="M2.500 27Q8 6 16 6t13.500 21z" fill="${MINT}"/><path d="M9.500 27v-6a6.500 6.500 0 0 1 13 0v6z" fill="${K}"/><path d="M16 27v-2.500M16 21.500v-2" stroke="${SUN}"/>`,
  road: `<path d="M3 27h26L20 6h-8z" fill="#6B7A88"/><path d="M16 25v-4M16 17.500v-3M16 11.500v-2" stroke="${SUN}" stroke-width="2.400"/>`,
  flag: `<path d="M8 4v24" stroke-width="2.600"/><path d="M8 6q5-3.500 10 0t9 0v11q-4 3.500-9 0t-10 0z" fill="${SUN}"/><circle cx="17.500" cy="12" r="2" fill="${RED}" stroke="none"/>`,
  finish: `<path d="M8 4v24" stroke-width="2.600"/><path d="M8 5h19v13H8z" fill="#fff"/><path d="M8 5h6.300v4.300H8zM20.700 5H27v4.300h-6.300zM14.300 9.300h6.400v4.300h-6.400zM8 13.600h6.300V18H8zM20.700 13.600H27V18h-6.300z" fill="${K}" stroke="none"/><path d="M8 5h19v13H8z"/>`,
  scene: `<circle cx="22" cy="9" r="4.500" fill="${SUN}"/><path d="M3 26L12 10l6 9 3-4 8 11z" fill="${MINT}"/><path d="M12 10l-3 5.300 3 1.700 2.800-2.200z" fill="#fff" stroke-width="1.500"/>`,
  boat: `<path d="M16 4v14M16 5l8 11h-8z" fill="#fff"/><path d="M13 8l-6 8h6z" fill="${SUN}"/><path d="M4 19h24l-4 6H8z" fill="${RED}"/><path d="M3 28q3-2 6.500 0t6.500 0 6.500 0 6.500 0" stroke="${BLUE}" stroke-width="2.400"/>`,
  rest: `<path d="M6 12h16v8a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z" fill="${MINT}"/><path d="M22 14h2a3.500 3.500 0 0 1 0 7h-2"/><path d="M11 8q-2-2 0-4M16 8q-2-2 0-4" stroke="#8FA3B1"/><path d="M4 28.500h20"/>`,
  onsen: `<path d="M4 18h24q-1 9-9 9h-6q-8 0-9-9z" fill="${BLUE}"/><path d="M10 13q-3-3 0-6 2-2 0-4M16 13q-3-3 0-6 2-2 0-4M22 13q-3-3 0-6 2-2 0-4" stroke="${RED}" stroke-width="2.400"/><path d="M4 18h24"/>`,
  temple: `<path d="M9 14h14v13H9z" fill="#fff"/><path d="M13.500 27v-7h5v7z" fill="${SUN}"/><path d="M3 14q5-1 7-7h12q2 6 7 7-3 2-6 1H9q-3 1-6-1z" fill="${RED}"/><path d="M6 27.500h20"/>`,
  warn: `<path d="M16 4.500L29 27H3z" fill="${SUN}"/><path d="M16 12.500v6.500M16 23v.01" stroke-width="3"/>`,
  star: `<path d="M16 4l3.700 7.700 8.300 1.200-6 5.900 1.500 8.300L16 23.100l-7.500 4L10 18.800l-6-5.900 8.300-1.200z" fill="${SUN}"/>`,
  film: `<path d="M5 12h22v13a2.500 2.500 0 0 1-2.500 2.500h-17A2.500 2.500 0 0 1 5 25z" fill="#fff"/><path d="M5 12l-1-4.500 21-4 1 4.500z" fill="${RED}"/><path d="M10 6.400l3 4.200M16 5.200l3 4.200"/><path d="M13.500 16v7.500l6.500-3.700z" fill="${SUN}"/>`,
  cam: `<path d="M4 10h6l2-3.500h8l2 3.500h6v16H4z" fill="${SKY}"/><circle cx="16" cy="17.500" r="5.800" fill="#fff"/><circle cx="16" cy="17.500" r="2.200" fill="${K}"/>`,
  cube: `<path d="M3 21l8-12 5 7 4-5 9 10-13 7z" fill="${MINT}"/><path d="M11 9l5 7-2 3-4-2-3 2z" fill="#fff"/><path d="M6 23c6-3 9 2 12-1s5-2 8-1.500" stroke="${RED}" stroke-width="2.600"/>`,
  gauge: `<circle cx="16" cy="16" r="11.500" fill="#fff"/><path d="M8.500 20.500a9 9 0 0 1 11-12.500" stroke="${MINT}" stroke-width="3"/><path d="M22 9.500a9 9 0 0 1 2 11" stroke="${RED}" stroke-width="3"/><path d="M16 16.500l5-6" stroke-width="2.800"/><circle cx="16" cy="16.500" r="1.800" fill="${K}"/>`,
  mega: `<path d="M4.500 13h6l12-7v20l-12-7h-6z" fill="${SUN}"/><path d="M8 19l2 8h4l-2-7" fill="#fff"/><path d="M26.500 11.500c1.600 2.800 1.600 6.200 0 9"/>`,
  cal: `<path d="M5 8h22v18.500H5z" fill="#fff"/><path d="M5 8h22v6H5z" fill="${RED}"/><path d="M10.500 5v5M21.500 5v5"/><path d="M11.500 20l3 3 6-6" stroke-width="2.800"/>`,
  pen: `<path d="M6 26l1.500-6.500L20.500 6.500l5 5L12.500 24.500z" fill="${SUN}"/><path d="M20.500 6.500l2-2 5 5-2 2z" fill="${RED}"/><path d="M6 26l1.500-6.500 5 5z" fill="#fff"/>`,
  photo: `<rect x="4" y="6" width="24" height="20" rx="3" fill="#fff"/><path d="M7 22.500l6-7.500 4.500 5 2.500-2.500 5 5z" fill="${MINT}"/><circle cx="20.500" cy="12" r="2.400" fill="${SUN}"/>`,
  climb: `<path d="M3 27L12.500 11l5 8 3-4.500L29 27z" fill="${MINT}"/><path d="M24 12.500V4.500M20.500 8L24 4.500 27.500 8" stroke-width="2.600"/>`,
  trail: `<path d="M5.500 27.500h7.500c7 0 5.500-7.500 0-7.500S6.500 12.500 13 12.500" stroke-width="7"/><path d="M5.500 27.500h7.500c7 0 5.500-7.500 0-7.500S6.500 12.500 13 12.500" stroke="${SUN}" stroke-width="3"/><circle cx="21.500" cy="10.500" r="7.500" fill="#fff"/><circle cx="21.500" cy="10.500" r="3.600" fill="${RED}" stroke="none"/>`,
  toilet: `<circle cx="9.500" cy="6.500" r="3" fill="${BLUE}"/><path d="M5.500 12h8v8.500h-2V28h-4v-7.500h-2z" fill="${BLUE}"/><circle cx="22.500" cy="6.500" r="3" fill="${PINK}"/><path d="M22.500 11.500l5 10h-3V28h-4v-6.500h-3z" fill="${PINK}"/>`,
  clock: `<circle cx="16" cy="16" r="11.500" fill="#fff"/><path d="M16 9v7.500l5 3" stroke-width="2.600"/>`,
  sos: `<circle cx="16" cy="16" r="12.500" fill="${RED}"/><path d="M16 8.500v9M16 22.500v.01" stroke="#fff" stroke-width="4"/>`,
  ok: `<circle cx="16" cy="16" r="12" fill="${MINT}"/><path d="M10 16.500l4.200 4.200 8-9" stroke-width="3.200"/>`,
  eye: `<path d="M3 16c3.500-6 8-9 13-9s9.500 3 13 9c-3.500 6-8 9-13 9s-9.500-3-13-9z" fill="#fff"/><circle cx="16" cy="16" r="5" fill="${SUN}"/><path d="M16 1.500v2.500M6 4l1.500 2.200M26 4l-1.500 2.200"/>`,
  bend: `<path d="M9 29c0-7 14-6 14-13S9 11 9 3" stroke-width="7"/><path d="M9 29c0-7 14-6 14-13S9 11 9 3" stroke="${SUN}" stroke-width="2" stroke-dasharray="3 3.500"/>`,
  gust: `<path d="M3 12h16a4 4 0 1 0-4-4M3 17h22a4 4 0 1 1-4 4M3 22h11" stroke="${BLUE}" stroke-width="3"/>`,
  peak: `<path d="M2 27L11.500 9l5 8.500L20 12l10 15z" fill="${MINT}"/><path d="M11.500 9l-3.300 6.300 3.300 2 2.800-3z" fill="#fff" stroke-width="1.500"/><path d="M20 12V3.500" stroke-width="2.200"/><path d="M20 4l6.500 2L20 8.500z" fill="${RED}" stroke-width="1.700"/>`,
  cctv: `<path d="M5 28V15"/><path d="M5 20h7l3-4"/><path d="M7 7.500l19 4.500-2.200 8.500-19-4.500z" fill="#fff"/><path d="M7 7.500l19 4.500-.9 3.400-19-4.500z" fill="${SKY}"/><path d="M26 12l3 1.500-1.500 6-3.700 1z" fill="${K}"/><circle cx="10.500" cy="14.200" r="1.500" fill="${RED}" stroke="none"/>`,
  passport: `<path d="M7 3.500h16a2.500 2.500 0 0 1 2.500 2.500v20a2.500 2.500 0 0 1-2.500 2.500H7z" fill="#1E9A6C"/><path d="M7 3.500v25" stroke-width="3.400"/><circle cx="16.500" cy="13" r="4.800" stroke="${SUN}"/><path d="M13.500 14.500l2.200-3 1.300 1.600 1-1.100 1.800 2.500" stroke="${SUN}" stroke-width="1.500"/><path d="M12.500 22.500h8" stroke="${SUN}" stroke-width="2.400"/>`,
  stamp: `<path d="M12.500 5a3.500 3.500 0 0 1 7 0c0 3.500-1.500 4.500-1 10h-5c.5-5.500-1-6.500-1-10z" fill="${SUN}"/><path d="M6.500 15h19v6.500h-19z" fill="${RED}"/><path d="M5 27.500h22" stroke-width="3"/>`,
  // 底部頁籤
  plan: `<path d="M16 28V7" stroke-width="3"/><path d="M6 5h16l5 4.500-5 4.500H6z" fill="${MINT}"/><path d="M26 15H11l-5 4 5 4h15z" fill="${SUN}"/>`,
  map: `<path d="M4 9l8-4 8 4 8-4v18l-8 4-8-4-8 4z" fill="${SKY}"/><path d="M12 5v18l8 4V9z" fill="#fff"/><path d="M12 5v18M20 9v18"/><path d="M20 21c4-4 5.500-6.300 5.500-8.600a5.500 5.500 0 0 0-11 0c0 2.300 1.500 4.600 5.500 8.600z" fill="${RED}"/><circle cx="20" cy="12.400" r="1.900" fill="#fff" stroke="none"/>`,
  bag: `<path d="M12 8V6a4 4 0 0 1 8 0v2"/><path d="M7 16a9 9 0 0 1 18 0v9a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="${RED}"/><path d="M11 19h10v6H11z" fill="${SUN}"/><path d="M11 14.500h10M16 19v2.500"/>`,
};
export const pic = (name, size = 24) => svg('0 0 32 32', PIC[name] || PIC.star, size, 'pic');

// 依標籤和名稱挑貼紙；行程檔寫 ic 可以指定
const RULES = [
  ['bed', /住宿|旅館|飯店|民宿|旅店/], ['food', /餐|小吃|便當|海鮮|麵|吃/], ['fuel', /加油/], ['flag', /集合|出發/], ['finish', /解散|終點/],
  ['food', /豆腐|香腸|冰城|海鮮|便當|小吃|餐廳|麵店|包子/], ['lighthouse', /燈塔/], ['tunnel', /隧道|トンネル/], ['bridge', /橋(?!頭)/], ['onsen', /溫泉|温泉|湯/], ['temple', /宮|廟|寺|神社/],
  ['boat', /漁港|碼頭/], ['store', /7-ELEVEN|7-11|全家|萊爾富|ローソン/], ['rest', /休息/], ['scene', /公園|鹽田|海|山|湖|展望|瀑布|景/],
];
// 騎士護照可以蓋章的站：超商、加油、休息和「某某旅館出發」不算
export const canStamp = (d, p) => p.lat != null && !['store', 'fuel', 'road', 'warn', 'tunnel', 'rest'].includes(kindOf(p)) && !(d.i && /出發$/.test(p.n));
export function kindOf(p) {
  if (p.ic) return p.ic;
  const byTag = p.tag && RULES.slice(0, 5).find(([, re]) => re.test(p.tag));
  if (byTag) return byTag[0];
  const byName = RULES.slice(5).find(([, re]) => re.test(p.n));
  if (byName) return byName[0];
  return p.k === 'warn' ? 'warn' : !p.lat ? 'road' : /休息/.test(p.tag || '') ? 'rest' : 'star';
}
