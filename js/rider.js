// 騎車夥伴：動物（柴犬、貓咪、兔子）騎大型重機（街車、ADV、仿賽）。側面朝右，地面在 y=242
import { svg } from './art.js';

export const PETS = { dog: '柴犬', cat: '貓咪', rabbit: '兔子' };
export const BIKES = { naked: '街車', adv: 'ADV', sport: '仿賽' };
export const PAINTS = {   // 主色、暗面、亮面、名稱
  red: ['#F0473A', '#B7261F', '#FF9384', '紅色'], yellow: ['#FFC02E', '#D88A12', '#FFE490', '黃色'], blue: ['#2E7FE6', '#1B54AC', '#8FC2FF', '藍色'],
  green: ['#3DBE6E', '#1F8049', '#9CEBB8', '綠色'], white: ['#F4F7FA', '#BFCAD6', '#FFFFFF', '白色'],
};
const K = '#1B2430', TYRE = '#262D36', DARK = '#2E3742', MID = '#4A5663', IRON = '#6A7885', STEEL = '#CBD5DD', SHADE = '#98A6B3', GOLD = '#EDB23F', GLASS = '#A9E0F5', LAMP = '#FFF6C4';

/* ---------- 畫筆 ---------- */
const tube = (d, color, w, o = 2.6) => `<path d="${d}" stroke="${K}" stroke-width="${w + o * 2}"/><path d="${d}" stroke="${color}" stroke-width="${w}"/>`;
const part = (d, fill, w = 3) => `<path d="${d}" fill="${fill}" stroke-width="${w}"/>`;
const flat = (d, fill, o) => `<path d="${d}" fill="${fill}" stroke="none"${o ? ` opacity="${o}"` : ''}/>`;
const ink = (d, color, w, o) => `<path d="${d}" stroke="${color}" stroke-width="${w}"${o ? ` opacity="${o}"` : ''}/>`;
const dot = (x, y, r, fill, w = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${w ? `stroke-width="${w}"` : 'stroke="none"'}/>`;
const at = (x, y, r, deg) => `${(x + r * Math.cos(deg * Math.PI / 180)).toFixed(1)} ${(y + r * Math.sin(deg * Math.PI / 180)).toFixed(1)}`;
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

/* ---------- 機械零件 ---------- */
function wheel(x, y, R, { rim, tape, wire, disc }) {
  const r = +(R * .69).toFixed(1), spokes = [];
  if (wire) for (let i = 0; i < 18; i++) spokes.push(`M${at(x, y, 7, i * 20)}L${at(x, y, r - 1, i * 20 + (i % 2 ? 32 : -32))}`);
  else for (let i = 0; i < 5; i++) for (const s of [-1, 1]) spokes.push(`M${at(x, y, 6, i * 72 - 90 + s * 34)}L${at(x, y, r, i * 72 - 90 + s * 12)}`);
  const sp = spokes.join('');
  return `<path d="${ring(x, y, R)}${ring(x, y, r)}" fill="${TYRE}" fill-rule="evenodd" stroke-width="3"/>
    ${wire ? `<circle cx="${x}" cy="${y}" r="${R}" stroke="${K}" stroke-width="5.500" stroke-dasharray="7 4.300" stroke-linecap="butt"/>` : ''}
    <circle cx="${x}" cy="${y}" r="${R - 6.500}" stroke="#4C5865" stroke-width="1.600"/>
    <path d="M${at(x, y, R - 3.500, 200)}A${R - 3.500} ${R - 3.500} 0 0 1 ${at(x, y, R - 3.500, 262)}" stroke="#8592A0" stroke-width="2.400"/>
    <g class="wheel" style="transform-origin:${x}px ${y}px">
      ${wire ? ink(sp, K, 2.800) + ink(sp, '#EDF2F6', 1.500) : ink(sp, K, 7.500) + ink(sp, rim, 4)}
      <circle cx="${x}" cy="${y}" r="${r}" stroke="${K}" stroke-width="7.500"/><circle cx="${x}" cy="${y}" r="${r}" stroke="${rim}" stroke-width="4"/>
      ${tape ? `<circle cx="${x}" cy="${y}" r="${r + .8}" stroke="${tape}" stroke-width="2.200" stroke-dasharray="${(r * 1.500).toFixed(0)} ${(r * .59).toFixed(0)}"/>` : ''}
      <circle cx="${x}" cy="${y}" r="${disc}" stroke="${K}" stroke-width="9"/><circle cx="${x}" cy="${y}" r="${disc}" stroke="${STEEL}" stroke-width="6"/>
      <circle cx="${x}" cy="${y}" r="${disc}" stroke="#66737F" stroke-width="2.200" stroke-dasharray="1.600 4.600" stroke-linecap="butt"/>
    </g>
    ${dot(x, y, 6.500, IRON)}${dot(x, y, 2.800, STEEL, 1.400)}`;
}
const caliper = (x, y, deg, color) => `<g transform="translate(${x} ${y}) rotate(${deg})"><path d="M-6-10h8q5 0 5 5v10q0 5-5 5h-8z" fill="${color}" stroke-width="2.400"/><path d="M-1-4.500v.01M-1 4.500v.01" stroke="#fff" stroke-width="3.200" opacity=".85"/></g>`;
// 倒叉：上段粗管、下段亮面內管
function fork(x1, y1, x2, y2, color, t = .55) {
  const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
  return tube(`M${x} ${y}L${x2} ${y2}`, '#E6EDF2', 6) + tube(`M${x1} ${y1}L${x} ${y}`, color, 9) + ink(`M${x1 - 1.500} ${y1 + 4}L${x - 2} ${y - 3}`, '#fff', 2, .55) + dot(x2, y2, 8, SHADE, 2.600) + dot(x2, y2, 3.400, '#F1F5F8', 1.600);
}
const swingarm = (x, y) => part(`M${x + 80} ${y - 34}L${x + 14} ${y - 9}Q${x - 6} ${y - 8} ${x - 10} ${y}Q${x - 7} ${y + 9} ${x + 8} ${y + 9}L${x + 84} ${y - 8}z`, SHADE) + ink(`M${x + 70} ${y - 25}L${x + 16} ${y - 4.500}`, '#DDE5EB', 2.200) + ink(`M${x + 70} ${y - 14}L${x + 20} ${y + 2.500}`, '#6E7C89', 2.200) + dot(x, y, 6, STEEL, 2.200) + dot(x, y, 2.300, K, 0);
// 引擎：汽缸散熱片、離合器蓋、側蓋
const engine = (x, y, accent) => `
  ${part(`M${x + 32} ${y - 30}l5-36 42-4 8 38z`, '#5E6B78')}
  ${ink(`M${x + 38} ${y - 57}l43-4M${x + 37} ${y - 49.500}l46-4M${x + 36} ${y - 42}l48-4`, '#B4C0CA', 2.400)}
  ${part(`M${x + 35} ${y - 64}l2-12q1-4 5-4l34-3q4 0 5 3l3 12z`, DARK)}${ink(`M${x + 44} ${y - 71.500}l31-3`, accent, 3.200)}
  ${part(`M${x} ${y - 14}q0-16 16-19l50-3q18 0 19 17l-2 20q-3 20-23 21H${x + 22}q-20 0-22-20z`, MID)}
  ${ink(`M${x + 14} ${y - 28}l50-3`, '#8090A0', 2.400)}
  ${dot(x + 25, y - 5, 18, IRON, 2.800)}<circle cx="${x + 25}" cy="${y - 5}" r="11.500" stroke="#B4C0CA" stroke-width="2"/>${dot(x + 25, y - 5, 5, accent, 1.800)}
  <circle cx="${x + 25}" cy="${y - 5}" r="15" stroke="#DDE5EB" stroke-width="2.400" stroke-dasharray=".1 15.600"/>
  ${dot(x + 60, y + 2, 11.500, IRON, 2.600)}<circle cx="${x + 60}" cy="${y + 2}" r="6" stroke="#B4C0CA" stroke-width="1.800"/>`;
const pipes = (d, d2) => tube(d2, '#B98A62', 6) + tube(d, '#DBAA7C', 7) + ink(d, '#FBE6CF', 1.800, .9);
const can = (x, y, deg, tip) => `<g transform="translate(${x} ${y}) rotate(${deg})"><path d="M2-7L-46-14q-11 0-12 9v11q1 9 12 9L2 8z" fill="#3C4753" stroke-width="3"/><path d="M-4-4L-42-9.500" stroke="#A4B1BD" stroke-width="2.600"/><path d="M-46-14q-11 0-12 9v11q1 9 12 9q5-14 0-29z" fill="${tip}" stroke-width="2.600"/><ellipse cx="-54" cy=".500" rx="2.600" ry="6" fill="${K}" stroke="none"/><path d="M-20-8.500l-1 18" stroke="${tip}" stroke-width="3.400"/></g>`;
const plate = (x, y) => tube(`M${x + 22} ${y - 24}L${x + 4} ${y}`, DARK, 3, 1.800) + `<circle cx="${x + 18}" cy="${y - 9}" r="4.200" fill="#FFB020" stroke-width="1.800"/><g transform="translate(${x} ${y}) rotate(-24)"><rect x="-9" y="-3" width="19" height="13" rx="2.500" fill="#E5322B" stroke-width="2.200"/><path d="M-5.500 3.500h12" stroke="#fff" stroke-width="3" stroke-dasharray="2.400 1.500" stroke-linecap="butt"/></g>`;
const mirror = (x, y, dx, dy) => tube(`M${x} ${y}q${dx * .1} ${dy * .7} ${dx} ${dy}`, DARK, 2.200, 1.600) + `<g transform="translate(${x + dx} ${y + dy}) rotate(-12)"><path d="M-8-6.500h15q6.500 0 6.500 6.500t-6.500 6.500h-10q-8 0-8-7z" fill="${DARK}" stroke-width="2.600"/><path d="M-2-2h8" stroke="#8FD6F2" stroke-width="2.600"/></g>`;
const guard = (x, y, R, a, b, color, gap = 3, h = 6.500) => part(`M${at(x, y, R + gap + h, a)}A${R + gap + h} ${R + gap + h} 0 0 1 ${at(x, y, R + gap + h, b)}L${at(x, y, R + gap, b + 3)}A${R + gap} ${R + gap} 0 0 0 ${at(x, y, R + gap, a + 3)}z`, color, 2.800);
// 油箱上的肉球標誌
const paw = (x, y, k, color, deg = 0) => `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${k})" fill="${color}" stroke="none"><path d="M0 1.500c3 0 6.500 3 6.500 6S3.500 11 0 11s-6.500-.500-6.500-3.500S-3 1.500 0 1.500z"/><ellipse cx="-7.500" cy="0" rx="2.300" ry="3" transform="rotate(-24 -7.500 0)"/><ellipse cx="-2.800" cy="-4" rx="2.400" ry="3.300"/><ellipse cx="2.800" cy="-4" rx="2.400" ry="3.300"/><ellipse cx="7.500" cy="0" rx="2.300" ry="3" transform="rotate(24 7.500 0)"/></g>`;

/* ---------- 三種車：back 在騎士後面，front 在腿前面（把手、風鏡） ---------- */
const BIKE = {
  naked: ([a, b, c], light) => ({
    pose: { x: 152, y: 37, r: 4, hip: [112, 112], sh: [126, 84], hand: [187, 83], elbow: [148, 116], knee: [160, 129], heel: [131, 172] },
    back: `
      ${plate(24, 124)}
      ${wheel(52, 198, 44, { rim: '#3A4552', tape: a, disc: 14 })}${wheel(248, 199, 43, { rim: '#3A4552', tape: a, disc: 20 })}
      ${swingarm(52, 198)}${caliper(62, 183, -62, GOLD)}
      ${fork(205, 92, 248, 199, GOLD)}${ink('M229 180Q216 160 213 128', K, 2.600)}${caliper(230, 187, 24, a)}
      ${guard(248, 199, 43, -154, -62, a)}${ink(`M${at(248, 199, 50, -138)}A50 50 0 0 1 ${at(248, 199, 50, -84)}`, c, 2.200)}
      ${pipes('M190 134C212 134 215 152 208 174C202 198 196 214 174 217L122 217', 'M184 140C200 142 204 158 198 178C194 198 184 210 168 212L124 212')}
      ${can(128, 212, 13, STEEL)}
      ${engine(113, 186, a)}
      ${tube('M210 116L138 160M206 134L150 170M190 126L172 156M172 136L160 164', b === '#BFCAD6' ? '#8E9CAA' : b, 5)}
      ${part('M203 130L217 126L221 166L209 172z', DARK)}${ink('M207 138l10-3M208 145l10-3M209 152l10-3M210 159l10-3', '#8B99A6', 1.800)}
      ${part('M206 184L200 212Q192 222 178 222L134 223L126 214L166 208L190 194z', a)}${ink('M196 210Q190 216 178 216L140 217.500', c, 2.200)}
      ${tube('M116 148L74 116', MID, 5)}
      ${part('M142 116Q122 130 104 117L80 101L50 90Q43 92 45 99L54 109L84 124L114 146L142 142z', a)}${flat('M54 109L84 124L114 146L142 142L142 134L118 134L88 114z', b)}${ink('M56 94L80 104', c, 2.400)}
      ${part('M44 93l10 4-1 8-7-5z', '#FF4B3E', 2.200)}
      ${part('M146 112Q124 128 107 115L87 102Q90 94 99 97Q122 110 148 102z', DARK)}${ink('M98 101Q120 114 142 106', '#6C7A88', 2)}
      ${part('M208 106C205 91 195 83 177 83C157 83 148 97 142 112L136 126L152 135L196 138L212 130z', a)}
      ${flat('M136 126L152 135L196 138L212 130L210 119Q180 128 158 122Q146 119 142 112z', b)}
      ${ink('M156 97Q163 89 177 89Q190 89 197 96', c, 3)}${paw(183, 107, .8, light ? '#2E7FE6' : '#fff', 8)}
      ${part('M196 112L228 120L220 152L202 146L188 128z', a)}${flat('M202 146L220 152L225 132L206 126z', b)}${part('M206 124L220 127L216 143L207 140z', K, 1.600)}
      ${part('M212 90L223 69Q237 75 246 95z', '#5A6B7C', 2.800)}${ink('M224 77Q232 81 237 89', '#C3D3E0', 2.600)}
      ${part('M215 93h13q17 3 17 19t-17 19h-9q-8-18-4-38z', DARK)}${ink('M220 100q-2 11 0 24', MID, 2.400)}
      ${part('M231 94q15 4 15 18t-15 18q-6-18 0-36z', LAMP, 2.600)}${ink('M238 103q4.500 9 0 18', '#fff', 3.600)}`,
    front: `${mirror(206, 84, 5, -26)}${tube('M208 92L202 81L184 82', DARK, 4.500)}${tube('M194 81L177 83', '#3B4653', 8, 2.200)}`,
    lamp: [246, 112],
  }),
  adv: ([a, b, c], light) => ({
    pose: { x: 146, y: 30, r: 0, hip: [110, 104], sh: [122, 76], hand: [184, 71], elbow: [142, 104], knee: [160, 120], heel: [135, 168] },
    back: `
      ${plate(12, 126)}
      ${wheel(52, 198, 44, { rim: GOLD, wire: true, disc: 14 })}${wheel(248, 195, 47, { rim: GOLD, wire: true, disc: 20 })}
      ${swingarm(52, 198)}${caliper(62, 183, -62, '#3B4653')}
      ${fork(203, 72, 248, 195, GOLD, .52)}${ink('M230 176Q216 154 212 122', K, 2.600)}${caliper(231, 183, 24, '#3B4653')}
      ${guard(248, 195, 47, -140, -72, DARK)}
      ${pipes('M190 130C212 130 215 150 208 172C202 196 196 210 174 214L118 206', 'M184 136C200 138 204 156 198 176C194 194 184 206 168 208L120 202')}
      ${engine(113, 183, a)}
      ${part('M212 170L206 206Q198 220 182 220L132 222L120 210L166 207L196 192z', STEEL)}${ink('M186 212h.01M172 214h.01M158 215h.01M144 216h.01', K, 5)}${ink('M206 180L200 204', '#fff', 2.400)}
      ${can(118, 200, 15, STEEL)}
      ${tube('M116 144L70 108', MID, 5)}${tube('M104 100L30 96', MID, 4.500)}
      ${part('M144 108Q124 122 106 110L92 104L60 100Q56 106 62 110L98 126L132 142L150 138z', a)}${flat('M62 110L98 126L132 142L150 138V130L122 128L96 114z', b)}
      ${part('M148 104Q126 120 108 107L98 103Q74 100 60 99Q58 90 66 89L104 92Q124 104 150 94z', DARK)}${ink('M70 94L102 97Q124 109 144 100', '#6C7A88', 2)}
      ${part('M27 106L93 111L90 162L36 160z', STEEL)}${flat('M36 160L90 162L91 148L34 146z', SHADE)}${ink('M40 114l2 40M80 117l-1 39', '#8290A0', 2.400)}
      ${part('M27 106L93 111L92.500 120L28.500 116z', '#3B4653', 2.400)}${part('M53 112h13v11h-13z', '#EEF3F6', 2)}${paw(60, 136, 1, light ? '#2E7FE6' : a)}
      ${part('M36 66Q28 66 28 80T36 95L88 97Q96 96 96 82T88 67z', '#FFC02E')}${flat('M29 86Q30 95 36 95L88 97Q96 96 96 86z', '#D88A12')}${tube('M50 66v29M76 66.500v30', '#3B4653', 4, 1.800)}${ink('M57 73h12', '#fff', 3)}
      ${part('M206 98C203 78 193 70 174 70C154 70 147 86 141 103L136 118L150 130L188 140L208 134z', a)}
      ${flat('M136 118L150 130L188 140L208 134L207 118Q180 122 158 114Q147 110 141 103z', b)}
      ${ink('M155 85Q161 76 175 76Q188 76 195 84', c, 3)}${paw(180, 95, .8, light ? '#F0473A' : '#fff', 8)}
      ${part('M190 98L226 104L224 138L208 150L190 134z', a)}${flat('M208 150L224 138L225 122L202 124z', b)}${part('M206 118L219 119L217 134L208 139z', K, 1.600)}
      ${tube('M217 144L196 152', '#3B4653', 4.500)}${tube('M217 126Q224 150 211 170Q204 182 186 184', '#3B4653', 4.500)}${ink('M219 133Q222 149 210 166', '#8D9BA9', 1.800)}`,
    front: `
      ${part('M211 82L201 41Q200 27 212 28Q238 46 249 84z', GLASS + '" fill-opacity=".72', 2.800)}${ink('M213 37Q230 52 238 74', '#fff', 3.600, .9)}
      ${part('M208 79L234 77Q250 81 254 95L248 110L222 116L209 104z', DARK)}
      ${part('M216 104L248 97Q266 100 278 115Q263 116 251 118L236 127L217 120z', a)}${flat('M217 120L236 127L251 118Q263 116 278 115Q262 110 246 111L217 113z', b)}${ink('M224 107L247 102', c, 2.400)}
      ${part('M228 83L244 83Q251 87 252 95L236 98Q228 94 228 83z', LAMP, 2.600)}${ink('M233 88l10 0', '#fff', 3)}
      ${tube('M205 78L199 66L182 69', DARK, 4.500)}${tube('M192 68L176 70', '#3B4653', 8, 2.200)}
      `,
    over: `${part('M168 63Q182 51 200 54Q210 60 207 77L198 80Q198 68 171 73z', a, 2.800)}${ink('M177 62Q188 57 199 60', light ? SHADE : c, 2.400)}`,
    lamp: [251, 91],
  }),
  sport: ([a, b, c], light) => ({
    pose: { x: 176, y: 50, r: 9, hip: [103, 100], sh: [140, 86], hand: [203, 110], elbow: [160, 120], knee: [158, 126], heel: [116, 164], tuck: true },
    back: `
      ${plate(12, 112)}
      ${wheel(50, 198, 44, { rim: '#3A4552', tape: a, disc: 14 })}${wheel(248, 199, 43, { rim: '#3A4552', tape: a, disc: 20 })}
      ${swingarm(50, 198)}${caliper(60, 183, -62, GOLD)}
      ${fork(214, 104, 248, 199, GOLD, .62)}${caliper(231, 187, 22, '#F0473A')}
      ${guard(248, 199, 43, -156, -58, a)}${ink(`M${at(248, 199, 50, -140)}A50 50 0 0 1 ${at(248, 199, 50, -82)}`, c, 2.200)}
      ${engine(108, 184, a)}
      ${can(116, 208, 21, STEEL)}
      ${tube('M122 146L66 106', MID, 5)}
      ${part('M142 116Q122 126 106 113L88 97L38 70Q29 71 32 79L44 92L88 122L118 146L144 138z', a)}${flat('M44 92L88 122L118 146L144 138V130L120 130L90 108L36 82z', b)}
      ${part('M108 112Q104 92 84 88L40 70L62 92L88 104z', light ? '#2E7FE6' : '#fff', 2.600)}
      ${part('M31 73l14 8-3 9-10-9z', '#FF4B3E', 2.200)}
      ${part('M146 112Q124 124 108 112L104 104Q124 112 148 102z', DARK)}
      ${part('M208 106C203 91 192 84 176 84C158 84 150 98 144 110L138 122L156 134L190 128z', a)}${ink('M158 98Q164 90 176 90Q188 90 196 98', c, 3)}
      ${part('M206 100L240 102Q258 108 264 124L242 134L228 140Q226 154 212 176L204 204Q198 220 178 221L118 224L108 213L134 200L148 174L140 150L152 130L184 128z', a)}
      ${flat('M118 224L178 221Q198 220 204 204L212 176Q226 154 228 140L216 142Q196 170 190 196Q170 206 134 200L108 213z', b)}
      ${flat('M150 133L186 130L220 115L238 123L212 141L184 158L148 175L141 151z', light ? '#2E7FE6' : '#fff')}${ink('M147 181L186 164L214 146', light ? '#F0473A' : c, 3)}
      ${part('M170 172L206 149L196 176L180 190L164 192z', '#38434F', 2.600)}${ink('M174 177l21-13M171 184l21-13', '#94A2B0', 2.400)}
      ${paw(190, 138, .78, light ? '#fff' : a, -14)}${ink('M126 214L176 212Q190 210 196 198', c, 2.600)}
      ${ink('M206 100L240 102Q258 108 264 124L242 134L228 140Q226 154 212 176L204 204Q198 220 178 221L118 224L108 213L134 200L148 174L140 150L152 130L184 128z', K, 3)}
      ${part('M220 127L256 133L250 142L219 138z', DARK, 2.600)}${ink('M225 131l22 4', MID, 2.200)}
      ${part('M235 106L259 117L250 125L231 117z', K, 2)}${ink('M239 112l13 6', LAMP, 5)}`,
    front: `
      ${tube('M212 104L196 112', '#3B4653', 8, 2.200)}
      ${part('M202 103C202 80 216 68 228 74Q243 85 249 105z', GLASS + '" fill-opacity=".72', 2.800)}${ink('M214 86Q224 78 234 91', '#fff', 3.400, .9)}`,
    lamp: [254, 116],
  }),
};

/* ---------- 動物 ---------- */
const LOOK = {
  dog: { fur: '#F3A24B', dark: '#D07F2C', cream: '#FFF4E4', lid: '#2E7FE6', gear: '#2E7FE6', wrap: '#FFC02E' },
  cat: { fur: '#A8B6C6', dark: '#73849A', cream: '#FFFFFF', lid: '#FFC02E', gear: '#F0473A', wrap: '#F0473A' },
  rabbit: { fur: '#FFFFFF', dark: '#D7DEE8', cream: '#FFF1F3', lid: '#9B87EE', gear: '#9B87EE', wrap: '#FF8FB0' },
};
const EARS = {
  dog: p => part('M-35-14L-37-46Q-36-53-29-50L-5-34z', p.fur, 3) + part('M10-35L30-51Q37-54 38-47L39-14z', p.fur, 3) + flat('M-31-24L-32-43L-15-34zM22-37L33-44L34-24z', '#FFD9C2'),
  cat: p => part('M-38-8L-41-47Q-40-53-34-50L-4-34z', p.fur, 3) + part('M10-35L38-51Q44-53 44-46L41-10z', p.fur, 3) + flat('M-33-22L-35-42L-16-34zM22-36L38-44L37-20z', '#FF9FB2'),
  rabbit: p => `<g transform="rotate(-17 0 -32) translate(0 -3) scale(.89)">${part('M14-32C14-54 2-78-14-80C-30-81-26-50-4-32z', p.fur, 3) + flat('M7-38C5-54-4-70-13-72C-22-71-16-50-1-37z', '#FF9FB2') + part('M-6-34C-18-56-42-70-55-65C-67-58-48-32-22-25z', p.fur, 3) + flat('M-15-36C-25-51-42-61-51-58C-57-52-42-36-23-31z', '#FF9FB2')}</g>`,
};
const EYE = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="5.400" ry="6.800" fill="${K}" stroke="none"/><circle cx="${x + 1.900}" cy="${y - 2.700}" r="2.300" fill="#fff" stroke="none"/><circle cx="${x - 1.700}" cy="${y + 2.900}" r="1.200" fill="#fff" stroke="none"/>`;
const EYES = {
  open: EYE(-5, 0) + EYE(25, 0),
  happy: '<path d="M-10.500 2q5.500-8 11 0M19.500 2q5.500-8 11 0" stroke-width="3.400"/>',
  sleep: '<path d="M-10.500-1q5.500 6 11 0M19.500-1q5.500 6 11 0" stroke-width="3.400"/>',
};
const FACE = {
  dog: (p, mood) => flat('M-26 6Q-14-6-2 7Q6 13 10 4Q14 13 22 7Q34-6 45 4L39 25Q26 37 6 36Q-16 34-24 22z', p.cream) + ink('M-9-11q4-3 8 0M21-11q4-3 8 0', p.cream, 4.500)
    + (mood === 'happy' ? part('M4 18q6 14 12 0z', '#FF7A8A', 2.200) : '') + ink('M2 16.500q4 5 8 0q4 5 8 0', K, 2.600) + `<ellipse cx="10" cy="9.500" rx="6" ry="4.300" fill="${K}" stroke="none"/>` + ink('M7.500 8h2.500', '#fff', 1.800),
  cat: (p, mood) => ink('M4-20v8M10-21v10M16-20v8', p.dark, 3.400) + flat('M10 8C2 4-10 8-10 17s12 13 20 8c8 5 20 1 20-8S18 4 10 8z', p.cream)
    + (mood === 'happy' ? part('M5 19q5 11 10 0z', '#FF7A8A', 2.200) : '') + ink('M3 17q3.500 4 7 0q3.500 4 7 0', K, 2.400) + part('M6 8.500h8l-4 4.800z', '#FF8FA3', 2) + ink('M-12 13l-13-2.500M-12 18l-12 3M32 13l10-2M32 18l9 3', K, 1.900),
  rabbit: (p, mood) => flat('M10 9C3 5-8 9-8 17s10 11 18 7c8 4 18 1 18-7S17 5 10 9z', p.cream) + ink('M3.500 17.500q3.200 3.500 6.500 0q3.200 3.500 6.500 0', K, 2.400) + part('M6.700 20h6.600v5.500h-6.600zM10 20v5', '#fff', 1.900) + part('M6.200 9.500h7.600l-3.800 4.500z', '#FF8FA3', 2),
};
const SHELL = 'M-39 16C-46-4-40-41 2-41C38-41 47-16 46 4C45 26 32 39 8 40C-14 40-33 36-39 16z', FRONT = 'M-24-4C-24-17-10-21 10-21C32-21 45-15 45 3C44 22 31 33 9 33C-14 33-24 18-24-4z';
// lid：street 露臉帽、adv 帽簷＋護目鏡、race 全罩掀鏡片
function head(id, mood, kind, [a]) {
  const p = LOOK[id], stripe = a === '#F4F7FA' || p.lid === a ? '#fff' : a;
  return `${EARS[id](p)}
    ${flat('M-28-8C-28-24-10-26 10-26C32-26 45-15 45 3C44 24 31 36 9 36C-18 36-28 20-28-8z', p.fur)}${FACE[id](p, mood)}
    <g fill="#FF8FA3" stroke="none" opacity=".75"><ellipse cx="-15" cy="11.500" rx="5" ry="3.600"/><ellipse cx="36" cy="11.500" rx="4.400" ry="3.600"/></g>${EYES[mood] || EYES.open}
    <path d="${SHELL}${FRONT}" fill="${p.lid}" fill-rule="evenodd" stroke-width="3.200"/>${flat('M-39 16C-33 36-14 40 8 40C24 39.500 36 33 42 21C30 32 14 34 2 33C-18 32-30 20-31 2C-32-14-24-28-14-37C-40-28-45-4-39 16z', '#0B1830', '.2')}
    ${flat('M-6-40.500C2-42 12-41 19-39L17-20L-3-20z', stripe)}${ink('M-30-12C-28-24-22-31-13-35', '#fff', 3.600, .75)}
    ${kind === 'race' ? part('M-28-14C-26-32-10-38 10-38C32-38 46-30 47-13C36-24 24-26 10-26C-6-26-20-23-28-14z', '#5BD0F0" fill-opacity=".85', 2.800) + ink('M-10-31C0-34 14-34 24-32', '#fff', 2.800, .9)
      : kind === 'adv' ? part('M-30-18C-22-30-6-35 12-35C38-35 60-27 66-17C50-22 34-24 14-24C-4-24-18-22-30-18z', '#3B4653', 2.800) + ink('M0-30C14-32 32-31 46-26', '#8D9BA9', 2.200)
      : part('M-28-14C-26-32-10-38 10-38C32-38 46-30 47-13C36-24 24-26 10-26C-6-26-20-23-28-14z', '#4B5B6C', 2.800) + ink('M-10-31C0-34 14-34 24-32', '#D6E2EC', 2.800, .9)}
    ${dot(-34, -2, 4.500, '#CBD5DD', 2)}`;
}
const TAIL = {
  dog: ([x, y], p) => part(`M${x - 6} ${y + 8}C${x - 34} ${y + 10} ${x - 42} ${y - 14} ${x - 30} ${y - 24}C${x - 20} ${y - 32} ${x - 6} ${y - 24} ${x - 8} ${y - 12}z`, p.fur, 3) + ink(`M${x - 14} ${y - 5}C${x - 24} ${y + 1} ${x - 31} ${y - 9} ${x - 25} ${y - 16}C${x - 20} ${y - 21} ${x - 13} ${y - 16} ${x - 16} ${y - 11}`, p.cream, 5),
  cat: ([x, y], p) => tube(`M${x - 6} ${y + 4}C${x - 40} ${y + 10} ${x - 26} ${y - 26} ${x - 48} ${y - 34}`, p.fur, 8) + ink(`M${x - 27} ${y - 4}l7 3M${x - 29} ${y - 15}l8 0M${x - 37} ${y - 27}l5-5`, p.dark, 3.400),
  rabbit: ([x, y], p) => dot(x - 17, y - 2, 10, p.fur, 3),
};
// 騎士裝備：街車皮衣牛仔褲、ADV 防摔衣、仿賽連身皮衣
const GEAR = {
  naked: { top: ['#3B4759', '#252F3E'], leg: ['#4D7FB8', '#2F5A8C'], boot: '#8A5633' },
  adv: { top: ['#EFE7D6', '#C9BDA2'], leg: ['#6B7A89', '#475461'], boot: '#3B4653' },
  sport: { top: ['#FFFFFF', '#CDD7E1'], leg: ['#FFFFFF', '#CDD7E1'], boot: '#3B4653' },
};
function body(kind, id, g) {
  const [x, y] = g.hip, [sx, sy] = g.sh, [kx, ky] = g.knee, [hx, hy] = g.heel, w = GEAR[kind], p = LOOK[id];
  const torso = g.tuck ? `M${x - 14} ${y + 12}C${x - 20} ${y - 12} ${x - 2} ${y - 34} ${x + 24} ${y - 34}C${x + 44} ${y - 34} ${x + 58} ${y - 20} ${x + 56} ${y - 4}C${x + 46} ${y + 10} ${x + 26} ${y + 20} ${x + 6} ${y + 20}z`
    : `M${x - 14} ${y + 10}C${x - 18} ${y - 14} ${x - 10} ${y - 36} ${x + 6} ${y - 42}C${x + 22} ${y - 46} ${x + 36} ${y - 40} ${x + 38} ${y - 24}C${x + 38} ${y - 8} ${x + 34} ${y + 6} ${x + 26} ${y + 16}C${x + 10} ${y + 20} ${x - 6} ${y + 18} ${x - 14} ${y + 10}z`;
  return `${TAIL[id](g.hip, p)}
    ${g.tuck ? '' : `<g class="scarf" style="transform-origin:${sx - 6}px ${sy - 10}px">${part(`M${sx - 2} ${sy - 14}C${sx - 20} ${sy - 28} ${sx - 34} ${sy - 12} ${sx - 52} ${sy - 24}L${sx - 56} ${sy - 10}C${sx - 38} ${sy + 2} ${sx - 24} ${sy - 10} ${sx - 6} ${sy + 2}z`, p.wrap, 2.800)}${ink(`M${sx - 46} ${sy - 17}L${sx - 48.500} ${sy - 9}`, '#fff', 3.600)}</g>`}
    ${part(torso, w.top[0], 3.200)}${g.tuck ? flat(`M${x - 14} ${y + 12}C${x - 20} ${y - 12} ${x - 2} ${y - 34} ${x + 24} ${y - 34}L${x + 34} ${y - 33}C${x + 10} ${y - 26} ${x + 2} ${y - 6} ${x + 6} ${y + 20}z`, p.gear) + ink(torso, K, 3.200) : flat(`M${x - 14} ${y + 10}C${x - 18} ${y - 14} ${x - 10} ${y - 36} ${x + 6} ${y - 42}C${x - 2} ${y - 24} ${x - 4} ${y - 2} ${x + 4} ${y + 17}C${x - 4} ${y + 16} ${x - 10} ${y + 14} ${x - 14} ${y + 10}z`, w.top[1])}
    ${g.tuck ? '' : part(`M${sx - 12} ${sy - 13}Q${sx + 8} ${sy + 3} ${sx + 34} ${sy - 3}L${sx + 36} ${sy - 14}Q${sx + 12} ${sy - 10} ${sx - 6} ${sy - 24}z`, p.wrap, 2.800)}
    ${tube(`M${x + 2} ${y + 6}L${kx - 6} ${ky}Q${kx + 2} ${ky + 2} ${kx - 3} ${ky + 10}L${hx} ${hy}`, w.leg[0], 21, 3)}
    ${ink(`M${x + 8} ${y + 13}L${kx - 10} ${ky + 6}M${kx - 11} ${ky + 12}L${hx - 6} ${hy - 6}`, w.leg[1], 6)}
    ${kind === 'naked' ? '' : `<ellipse cx="${kx - 1}" cy="${ky + 2}" rx="7.500" ry="10" transform="rotate(-24 ${kx - 1} ${ky + 2})" fill="${kind === 'sport' ? p.gear : '#3B4653'}" stroke-width="2.600"/>${ink(`M${kx - 3} ${ky - 3}q4 1 5 5`, '#fff', 2.200, .7)}`}
    ${part(`M${hx - 13} ${hy - 12}L${hx + 11} ${hy - 3}L${hx + 8} ${hy + 8}L${hx + 24} ${hy + 12}Q${hx + 31} ${hy + 16} ${hx + 28} ${hy + 22}L${hx - 15} ${hy + 22}Q${hx - 19} ${hy + 4} ${hx - 13} ${hy - 12}z`, w.boot, 3)}${ink(`M${hx - 15} ${hy + 20}h42`, K, 5)}${ink(`M${hx - 11} ${hy + 1}l18 6`, kind === 'naked' ? '#F0C58E' : p.gear, 3.600)}`;
}
function arm(kind, id, g, wave) {
  const w = GEAR[kind], p = LOOK[id], [sx, sy] = g.sh, [x, y] = wave ? [sx - 47, sy - 38] : g.hand, [ex, ey] = wave ? [sx - 40, sy + 14] : g.elbow;
  const d = `M${sx} ${sy}Q${ex} ${ey} ${x} ${y}`, l = Math.hypot(x - ex, y - ey), dx = (x - ex) / l, dy = (y - ey) / l, cuff = (a, b, wd, color) => `<path d="M${x - dx * b} ${y - dy * b}L${x - dx * a} ${y - dy * a}" stroke="${color}" stroke-width="${wd}" stroke-linecap="butt"/>`;
  return `<g${wave ? ` class="arm" style="transform-origin:${sx}px ${sy}px"` : ''}>${tube(d, w.top[0], 15, 3)}${wave ? '' : ink(`M${sx - 3} ${sy - 3}q5 9 11 13`, p.gear, 6)}${cuff(4, 20, 23, K)}${cuff(7, 17.500, 17.500, wave ? p.gear : '#3B4653')}
    ${wave ? dot(x + 1, y - 1, 12, p.fur, 3) + paw(x + 1, y - 3, .85, '#FF9FB2') : part(`M${x - 9} ${y - 3}Q${x - 8} ${y - 11} ${x + 1} ${y - 11}Q${x + 11} ${y - 11} ${x + 12} ${y - 2}L${x + 10} ${y + 7}Q${x + 7} ${y + 11} ${x} ${y + 10}Q${x - 9} ${y + 9} ${x - 9} ${y - 3}z`, '#3B4653', 3) + ink(`M${x - 3} ${y - 6}q6-2 10 2`, '#93A1AF', 3.200) + ink(`M${x + 3} ${y + 2}l7 .500M${x + 2} ${y + 6}l6 .500`, K, 1.800)}</g>`;
}

/* ---------- 對外 ---------- */
const now = { pet: 'dog', bike: 'adv', paint: 'red' };
const LIST = { pet: PETS, bike: BIKES, paint: PAINTS };
export const pick = o => { for (const k in o) if (LIST[k]?.[o[k]]) now[k] = o[k]; };
export const picked = () => ({ ...now });
// 畫面上頭燈和頭的位置（佔圖寬、圖高的比例）：夜間光束、對話框用
export function spots() { const b = BIKE[now.bike](PAINTS[now.paint]); return { lamp: [b.lamp[0] / 300, (b.lamp[1] + 34) / 282], head: [(b.pose.x - 46) / 300, (b.pose.x + 47) / 300] }; }
const LID = { naked: 'street', adv: 'adv', sport: 'race' };

// mood：open 騎車、happy 停留、sleep 休息；arm：hold 握把、wave 招手
export function rider({ size = 150, mood = 'open', arm: way = 'hold', ...as } = {}) {
  const { pet, bike, paint } = { ...now, ...as }, P = PAINTS[paint], light = paint === 'white', b = BIKE[bike](P, light), g = b.pose;
  return svg('0 -34 300 282', `<g stroke="${K}">${b.back}
    ${body(bike, pet, g)}${bike === 'sport' ? '' : b.front}
    ${way === 'wave' ? '' : arm(bike, pet, g)}
    <g transform="translate(${g.x} ${g.y}) rotate(${g.r})">${head(pet, mood, LID[bike], P)}</g>
    ${bike === 'sport' ? b.front : ''}${way === 'wave' ? arm(bike, pet, g, true) : b.over || ''}
    ${mood === 'sleep' ? `<g fill="${K}" stroke="#fff" stroke-width="5" paint-order="stroke" font-family="system-ui" font-weight="800"><text x="${g.x + 46}" y="${g.y - 22}" font-size="24">z</text><text x="${g.x + 62}" y="${g.y - 38}" font-size="30">Z</text></g>` : ''}
  </g>`, size, mood === 'open' ? 'rider ride' : 'rider');
}
// 只有頭：地圖上的位置、時間軸的下一站、APP 圖示
export const face = (size = 34, mood = 'open', as = {}) => { const o = { ...now, ...as }; return svg('-49 -55 100 98', `<g stroke="${K}">${head(o.pet, mood, LID[o.bike], PAINTS[o.paint])}</g>`, size, 'face'); };
