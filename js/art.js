// 插畫：騎車夥伴、天氣小臉、停靠點貼紙。全部是手寫 SVG，沒有外部圖檔
const K = '#24313E', RED = '#FF6B57', SUN = '#FFC93C', SKY = '#8FD6F2', MINT = '#7EDCB5', PINK = '#FF9FB2', BLUE = '#3E9BEA';

function svg(box, body, size, cls = '') {
  const t = document.createElement('template'), [w, hgt] = box.split(' ').slice(2).map(Number);
  t.innerHTML = `<svg viewBox="${box}" width="${size}" height="${Math.round(size * hgt / w)}" class="art ${cls}" aria-hidden="true" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  return t.content.firstChild;
}

/* ---------- 騎車夥伴：柴犬、貓咪、兔子 ---------- */
export const PETS = { dog: '柴犬', cat: '貓咪', rabbit: '兔子' };
const tail = (d, color) => `<path d="${d}" stroke="${K}" stroke-width="10.500"/><path d="${d}" stroke="${color}" stroke-width="6"/>`;
const LOOK = {
  dog: {
    fur: '#F2A24C', limb: '#F6B871', cream: '#FFF3E2', helmet: BLUE, tail: tail('M48 84q-15 2-14-9q1-8 8-7', '#F6B871'),
    ears: '<path d="M43 25L40 3q-.500-5 4-3l19 9z" fill="#F2A24C" stroke-width="2.600"/><path d="M95 25l3-22q.500-5-4-3L75 9z" fill="#F2A24C" stroke-width="2.600"/><path d="M46.500 15L45 5.500l8.500 4zM91.500 15L93 5.500l-8.500 4z" fill="#FFD9C2" stroke="none"/>',
    mask: '<path d="M42 40q9-4 15 1.500 5 3.500 9-1 6-4.500 13 0 4 4.500 9 1 5-5.500 8.500-1.500Q92 57 69 57T42 40z" fill="#FFF3E2" stroke="none"/><path d="M59 31.500q2.500-2 5 0M80 31.500q2.500-2 5 0" stroke="#FFF3E2" stroke-width="3.200"/>',
    nose: `<ellipse cx="73" cy="42.500" rx="4.600" ry="3.300" fill="${K}" stroke="none"/><path d="M71.500 41.300h1.600" stroke="#fff" stroke-width="1.300"/>`,
  },
  cat: {
    fur: '#A9B7C6', limb: '#BECAD6', cream: '#FFFFFF', helmet: SUN, tail: tail('M48 84q-18 3-17-12q0-8-6-10', '#A9B7C6'),
    ears: '<path d="M42 27L40.500 5q0-4.500 4-2.500L63 10z" fill="#A9B7C6" stroke-width="2.600"/><path d="M96 27l1.500-22q0-4.500-4-2.500L75 10z" fill="#A9B7C6" stroke-width="2.600"/><path d="M45.500 18L44.700 8l9.300 4.500zM92.500 18l.800-10-9.300 4.500z" fill="#FF9FB2" stroke="none"/>',
    mask: '<path d="M43 36h6M42.500 41h5M95 36h-5.500M95.500 41H91" stroke="#6E7F92" stroke-width="2.400"/><path d="M73 41.500c-5-1.500-11 1-11 5.500 0 5 6 7 11 5 5 2 11 0 11-5 0-4.500-6-7-11-5.500z" fill="#fff" stroke="none"/>',
    nose: `<path d="M70.500 41.800h5l-2.500 3z" fill="#FF8FA3" stroke-width="1.700"/><path d="M58 45.500l-12-1.500M58 49l-11 2.500M88 45.500l10-1.500M88 49l9.500 2.500" stroke-width="1.500"/>`,
  },
  rabbit: {
    fur: '#FFFFFF', limb: '#EEF3F8', cream: '#FFE3E8', helmet: '#B9A7F0', tail: `<circle cx="42" cy="83" r="7.500" fill="#fff"/>`,
    ears: '<path d="M49 14C41-1 41-16 48-17s11 12 10 27z" fill="#fff" stroke-width="2.600"/><path d="M80 10c0-15 5-28 12-26s4 16-3 30z" fill="#fff" stroke-width="2.600"/><path d="M50.500 6c-3-8-3-16-1.500-16.500s4 8 4 16zM84.500 5c0-8 3-16 5-15.500s.500 9-2 16z" fill="#FF9FB2" stroke="none"/>',
    mask: '<path d="M73 42c-4-1.500-10 1-10 5s6 6 10 4.500c4 1.500 10-.500 10-4.500s-6-6.500-10-5z" fill="#FFF1F3" stroke="none"/>',
    nose: `<path d="M70.700 42h4.600l-2.300 2.700z" fill="#FF8FA3" stroke-width="1.700"/><path d="M71 49.500h4v3.200h-4zM73 49.500v3" fill="#fff" stroke-width="1.500"/>`,
  },
};
let pet = 'dog';
export const usePet = id => { if (LOOK[id]) pet = id; };
export const petNow = () => pet;

const EYES = {
  open: `<g stroke="none"><ellipse cx="61.500" cy="37" rx="3.200" ry="4" fill="${K}"/><ellipse cx="83" cy="37" rx="3.200" ry="4" fill="${K}"/><circle cx="62.700" cy="35.400" r="1.300" fill="#fff"/><circle cx="84.200" cy="35.400" r="1.300" fill="#fff"/></g>`,
  happy: '<path d="M57.500 38.500q4-5.500 8 0M79 38.500q4-5.500 8 0" stroke-width="2.700"/>',
  sleep: '<path d="M57.500 36.500q4 4 8 0M79 36.500q4 4 8 0" stroke-width="2.700"/>',
};
const SKULL = 'M41 32a28 25 0 0 0 56 0a28 27 0 0 0-56 0z';
const head = (mood, p) => `${p.ears}
  <path d="${SKULL}" fill="${p.fur}" stroke="none"/>${p.mask}<path d="${SKULL}" stroke-width="2.600"/>
  <path d="M40 30a28 26 0 0 1 58 0q-29-7-58 0z" fill="${p.helmet}" stroke-width="2.600"/>
  <path d="M62 6.500q8-2 14 0l1.500 18.600q-8.500-1-17 0z" fill="#fff" stroke="none"/>
  <path d="M40 30q29-7 58 0" stroke-width="2.600"/>
  <g stroke="none" fill="${PINK}"><ellipse cx="52.500" cy="45.500" rx="4" ry="3"/><ellipse cx="88" cy="45.500" rx="3" ry="2.800"/></g>
  ${mood === 'happy' ? '<path d="M70.500 49.500q2.500 6.500 5 0z" fill="#FF7A8A" stroke-width="1.700"/>' : ''}
  <path d="M68.500 48q2.300 3 4.500 0q2.300 3 4.500 0" stroke-width="2"/>
  ${p.nose}${EYES[mood] || EYES.open}`;
const wheel = (x, y) => `<g class="wheel" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="17" fill="${K}"/><circle cx="${x}" cy="${y}" r="9.500" fill="#EAF1F5"/><path d="M${x} ${y - 8}v16M${x - 8} ${y}h16" stroke="#9FB0BD" stroke-width="2.400"/><circle cx="${x}" cy="${y}" r="3.200" fill="${SUN}" stroke="none"/></g>`;

// mood：open 騎車、happy 停留、sleep 休息；arm：hold 握把、wave 招手
export function rider({ size = 120, mood = 'open', arm = 'hold', night = false, as = pet } = {}) {
  const p = LOOK[as];
  return svg('0 0 156 128', `
    ${night ? '<path d="M130 78l26-16v44z" fill="#FFF3B0" stroke="none" opacity=".85"/>' : ''}
    ${wheel(34, 108)}${wheel(122, 108)}
    <path d="M108 72l14 36" stroke="${K}" stroke-width="9"/><path d="M108 72l14 36" stroke="#C9D5DD" stroke-width="4.500"/>
    <path d="M24 106l34-6" stroke="${K}" stroke-width="10"/><path d="M24 106l34-6" stroke="#C9D5DD" stroke-width="5.500"/>
    <path d="M20 76q18-4 30 4q12 3 22-6q12-12 34-8q18 3 22 16q-8 10-18 14q-6 12-24 14q-20 3-34-6q-12-4-14-14q-12-4-18-14z" fill="${RED}" stroke-width="2.600"/>
    <path d="M70 78q14-10 34-6" stroke="#FFB3A6" stroke-width="3.400"/>
    <path d="M62 100q14 6 30-2" stroke="${K}" stroke-width="2.400" opacity=".35"/>
    <path d="M106 66q4-16 12-20q6 10 5 24z" fill="${SKY}" opacity=".9"/>
    <circle cx="128" cy="80" r="6.500" fill="#FFF3B0"/>
    <rect x="2" y="54" width="28" height="23" rx="7" fill="${SUN}" stroke-width="2.600"/><path d="M2 64h28M13 64v4h6v-4" stroke-width="2.200"/>
    ${p.tail}
    <path d="M44 60q-14-7-25 1q9 1.500 10 8q8-6 16-3z" class="scarf" fill="${MINT}"/>
    <path d="M46 62q-6 16 2 24q18 8 30-2q6-14-4-26z" fill="${p.fur}" stroke-width="2.600"/>
    <path d="M57 67q9 12 19-1z" fill="${p.cream}" stroke="none"/>
    <path d="M58 86q12 4 22 12" stroke="${K}" stroke-width="15"/><path d="M58 86q12 4 22 12" stroke="${p.limb}" stroke-width="10"/>
    <path d="M78 104h12" stroke="${K}" stroke-width="11"/><path d="M78 104h12" stroke="#8A5A3C" stroke-width="6.500"/>
    <path d="M44 57q24 9 44-1q2 7-4 9q-18 6-36 1q-5-3-4-9z" fill="${MINT}"/>
    ${head(mood, p)}
    ${arm === 'wave'
      ? `<g class="arm" style="transform-origin:78px 68px"><path d="M78 68q18 0 26-20" stroke="${K}" stroke-width="14"/><path d="M78 68q18 0 26-20" stroke="${p.limb}" stroke-width="9"/><circle cx="105" cy="45" r="6.500" fill="${p.cream}"/></g>`
      : `<path d="M58 82q24 6 46-15" stroke="${K}" stroke-width="13"/><path d="M58 82q24 6 46-15" stroke="${p.limb}" stroke-width="8"/><circle cx="106" cy="65" r="6" fill="${p.cream}"/>`}
    ${mood === 'sleep' ? `<g fill="${K}" stroke="#fff" stroke-width="3" paint-order="stroke" font-family="system-ui" font-weight="800"><text x="103" y="24" font-size="15">z</text><text x="114" y="13" font-size="19">Z</text></g>` : ''}
  `, size, 'rider');
}
// 只有頭：地圖上的位置、時間軸的下一站、APP 圖示
export const face = (size = 34, mood = 'open', as = pet) => svg('36 -6 66 66', head(mood, LOOK[as]), size, 'face');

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
  // 底部頁籤
  plan: `<path d="M16 28V7" stroke-width="3"/><path d="M6 5h16l5 4.500-5 4.500H6z" fill="${MINT}"/><path d="M26 15H11l-5 4 5 4h15z" fill="${SUN}"/>`,
  map: `<path d="M4 9l8-4 8 4 8-4v18l-8 4-8-4-8 4z" fill="${SKY}"/><path d="M12 5v18l8 4V9z" fill="#fff"/><path d="M12 5v18M20 9v18"/><path d="M20 21c4-4 5.500-6.300 5.500-8.600a5.500 5.500 0 0 0-11 0c0 2.300 1.500 4.600 5.500 8.600z" fill="${RED}"/><circle cx="20" cy="12.400" r="1.900" fill="#fff" stroke="none"/>`,
  bag: `<path d="M12 8V6a4 4 0 0 1 8 0v2"/><path d="M7 16a9 9 0 0 1 18 0v9a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="${RED}"/><path d="M11 19h10v6H11z" fill="${SUN}"/><path d="M11 14.500h10M16 19v2.500"/>`,
};
export const pic = (name, size = 24) => svg('0 0 32 32', PIC[name] || PIC.star, size, 'pic');

// 依標籤和名稱挑貼紙；行程檔寫 ic 可以指定
const RULES = [
  ['bed', /住宿|旅館|飯店|民宿|旅店/], ['food', /餐|小吃|便當|海鮮|麵|吃/], ['fuel', /加油/], ['flag', /集合|出發/], ['finish', /解散|終點/],
  ['lighthouse', /燈塔/], ['tunnel', /隧道|トンネル/], ['bridge', /橋/], ['onsen', /溫泉|温泉|湯/], ['temple', /宮|廟|寺|神社/],
  ['boat', /漁港|碼頭/], ['store', /7-ELEVEN|7-11|全家|萊爾富|ローソン/], ['rest', /休息/], ['scene', /公園|鹽田|海|山|湖|展望|瀑布|景/],
];
export function kindOf(p) {
  if (p.ic) return p.ic;
  const byTag = p.tag && RULES.slice(0, 5).find(([, re]) => re.test(p.tag));
  if (byTag) return byTag[0];
  const byName = RULES.slice(5).find(([, re]) => re.test(p.n));
  if (byName) return byName[0];
  return p.k === 'warn' ? 'warn' : !p.lat ? 'road' : /休息/.test(p.tag || '') ? 'rest' : 'star';
}
