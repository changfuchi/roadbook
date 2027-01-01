// 真人騎士（彩蛋）：在車友位置的名字打「@名字」加電話後 4 碼，騎士就換成那個人的圖。
// 第一次輸入的 4 碼就是那個人的密碼：在手機上加密，經中繼站交給電腦記進 GitHub（who/list.json），之後換手機也叫得出來。
// 名單和圖都加密過。群組鑰匙寫在每個行程檔裡，有行程連結的人才讀得到名單和頭像；大圖要名字加 4 碼才打得開。
// 電腦那一端是 trip-planning/tools/people.py，格式要改兩邊一起改
import { h, store, toast } from './util.js';
import * as R from './rider.js';
import { sheet, close } from './sheet.js';
import { drop } from './relay.js';

const ITER = 310000, te = new TextEncoder(), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), rnd = n => crypto.getRandomValues(new Uint8Array(n));
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']), reveal = (key, b) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12));
const conceal = async (key, data) => { const iv = rnd(12); return new Uint8Array([...iv, ...new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data))]); };
const group = () => aes(un64(store.get('who.g'))), pull = async (f, key) => URL.createObjectURL(new Blob([await reveal(key, new Uint8Array(await (await fetch(`who/${f}.bin`)).arrayBuffer()))], { type: 'image/webp' }));
const me = () => store.get('who'), note = x => store.set('who', { ...me(), ...x }), person = id => store.get('who.all')?.people.find(p => p.id === id);
let redraw = () => {}, busy = false;

export const magic = s => /[@＠]/.test(s || '');   // 舊名字沒刪、直接接在後面也算
export const mine = () => { const m = me(), p = m && person(m.id); return p ? { name: p.name, on: !!R.theMan(), head: p.pics[Math.min(m.i, p.pics.length - 1)].h } : null; };   // 這支手機叫出來過的那位

/* ---------- 名單、換上去 ---------- */
async function list() {   // 每次抓最新的，沒網路就用上次的
  try { const l = JSON.parse(new TextDecoder().decode(await reveal(await group(), un64((await (await fetch('who/list.json', { cache: 'no-store' })).json()).box)))); store.set('who.all', l); return l.people; } catch { return store.get('who.all')?.people; }
}
const seen = new Map(), get = (f, key) => { if (!seen.has(f)) seen.set(f, pull(f, key).catch(e => { seen.delete(f); throw e; })); return seen.get(f); };   // 解開過的不用再解一次
async function dress(p, k, i, still) {   // still：圖載好的時候還要不要換上
  const K = await aes(un64(k)), G = await group(), looks = await Promise.all(p.pics.map(async l => ({ ...l, pic: await get(l.f, K), head: await get(l.h, G) }))), m = { name: p.name, i: Math.min(i || 0, looks.length - 1), looks, free: !!p.rides };
  if (m.free) {   // 上次騎哪台就哪台；那台的圖抓不到，先騎給的那張
    const first = { bike: 'adv', paint: 'red', pipe: 'stock', box: i ? 'top' : 'on' }; R.wear((me()?.id === p.id && me().ride) || first);
    Object.assign(m, await mount(p, K).catch(() => { R.wear(first); return { pic: looks[m.i].pic, files: [] }; }));
  }
  if (!still || still()) R.setMan(m);
}
// 真人騎現在選的那台車：ADV 是使用者給的圖改的，整張都有；其他的把人（加密）疊到車（art/m）上，畫成一張
const made = new Map(), load = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
async function mount(p, K) {
  const o = R.wish(), whole = o.bike === 'adv', f = !whole ? p.rides[o.bike] : p.rides[`adv-${o.box}${o.pipe === 'scorpion' ? 'X' : ''}-${o.paint}`] || p.pics[o.box === 'top' ? p.pics.length - 1 : 0].f, man = await get(f, K); if (whole) return { pic: man, files: [`who/${f}.bin`] };
  const car = R.inkUrl(), files = [car, `who/${f}.bin`]; if (made.has(car)) { const pic = made.get(car); made.delete(car); made.set(car, pic); return { pic, files }; }
  const c = document.createElement('canvas'), g = c.getContext('2d'), L = await Promise.all([car, man].map(load)); c.width = L[0].naturalWidth; c.height = L[0].naturalHeight; for (const i of L) g.drawImage(i, 0, 0, c.width, c.height);
  const pic = URL.createObjectURL(await new Promise(ok => c.toBlob(ok, 'image/webp', .92))); made.set(car, pic); if (made.size > 24) { const [old] = made.keys(); setTimeout(URL.revokeObjectURL, 5000, made.get(old)); made.delete(old); } return { pic, files };
}
let turn = 0;
export async function wear(o) {   // 換車型、車色、排氣管、旅行箱。圖抓不到就留在原本那台。回傳換好了沒（連續按很快的，只算最後一次）
  const was = R.worn(), n = ++turn, p = person(me().id); R.wear(o);
  try { const x = await mount(p, await aes(un64(me().k))); if (n !== turn || !R.theMan()) return false; note({ ride: R.worn() }); R.setMan({ ...R.theMan(), ...x }); return true; }
  catch { if (n === turn) { R.wear(was); toast('圖載不下來，有網路時再試一次'); } return n === turn; }
}
// 打開 APP 時把上次的真人換上；圖存過就不用網路
export async function wake() { const m = me(), p = m?.on && person(m.id); if (p) try { await dress(p, m.k, m.i, () => me()?.on); } catch { /* 沒網路又沒存過，先用動物 */ } }
export async function use(on) { note({ on }); if (on) { await wake(); if (me()?.on && !R.theMan()) toast('圖載不下來，有網路時再試一次'); } else R.setMan(null); }
export async function look(i) { if (R.theMan().free) return wear({ bike: 'adv', box: i ? 'top' : 'on' }); note({ i }); R.setMan({ ...R.theMan(), i }); }
// 打開行程：記下群組鑰匙，順便看名單有沒有換新、我的密碼記好了沒
export async function enter(trip, fn) {
  redraw = fn; if (!trip.who) return; if (store.get('who.g') !== trip.who) store.set('who.g', trip.who); const m = me(); if (!m) return;
  const what = x => JSON.stringify([x?.pics, x?.rides]), old = what(person(m.id)), all = await list(), p = all?.find(x => x.id === m.id), w = me(); if (!all || !w) return;
  if (!p || (p.lock ? p.lock !== (w.claim || w).lock : !w.claim)) {   // 名單拿掉了、4 碼重設了、或被別人先登記
    store.del('who'); R.setMan(null); redraw(); return p && toast(p.lock ? `${p.name} 已經用別的 4 碼登記過了` : `${p.name} 的 4 碼清掉了，再打一次 @${p.name} 重設`);
  }
  if (w.claim && p.lock) note({ claim: null, lock: p.lock });
  if (me().on && (!R.theMan() || what(p) !== old)) { await wake(); redraw(); }
  tell();
}
// 選旅行箱的小圖：跟著現在的車色、排氣管，按下去要用的也是這張
R.onPeek(async box => { const o = R.wish(), f = person(me().id).rides[`adv-${box}${o.pipe === 'scorpion' ? 'X' : ''}-${o.paint}`]; return f && get(f, await aes(un64(me().k))); });
// 車友的真人頭像：看到了才抓
const asked = new Set();
R.onWant(async f => { if (!/^[0-9a-f]{16}$/.test(f) || asked.has(f) || !store.get('who.g')) return; asked.add(f); try { R.gotFace(f, await pull(f, await group())); } catch { setTimeout(() => asked.delete(f), 30000); } });

/* ---------- 密技 ---------- */
const tidy = s => s.normalize('NFKC').replace(/\s+/g, '').replace(/[oO〇○◯零]/g, '0');
function rest(p, text) {   // 名字對得上就回傳後面的數字。名單裡的 0 可以是任何一個字，打全名也找得到
  for (const n of [p.name, ...(p.aka || [])]) { const a = [...tidy(n)], t = [...text]; if (t.length >= a.length && a.every((c, i) => c === '0' || c === t[i])) return t.slice(a.length).join('').replace(/\D/g, ''); }
  return null;
}
// done：出場畫面關掉以後要做的事；again：沒輸入 4 碼就關掉，要回到哪裡
export async function call(text, done, again) {
  if (busy) return; busy = true; toast('找騎士中…');
  try {
    const t = tidy(text).replace(/^.*@/, ''), all = store.get('who.g') && await list(); if (!all) return toast('名單讀不到，有網路時把行程重新打開再試');
    const hit = all.map(p => [p, rest(p, t)]).find(x => x[1] != null); if (!hit) return toast('沒有這位騎士，看看名字有沒有打錯');
    const [p, num] = hit; if (num.length < 4) return ask(p, done, again); if (await unlock(p, num.slice(-4))) show(done); else ask(p, done, again, '後 4 碼不對，再輸入一次');
  } catch { toast('圖載不下來，有網路時再試一次'); } finally { busy = false; }
}
function ask(p, done, again, bad) {
  let yes = false;
  const num = h('input.name.pin', { type: 'text', inputmode: 'numeric', placeholder: '0000', 'aria-label': '電話後 4 碼', autocomplete: 'off', enterkeyhint: 'done' }), tip = h('p.note', { role: 'status' }, bad || (p.lock ? '要跟第一次輸入的一樣。' : `第一次輸入會記成密碼。以後在名字打 @${p.name} 加這 4 碼，就會出現。`)), go = h('button.btn.big.solid', { type: 'button', onclick: ok }, '確認');
  const miss = s => { tip.textContent = s; num.classList.add('miss'); num.focus(); };
  async function ok() {
    if (num.value.length < 4) return miss('要 4 個數字'); if (go.disabled) return; go.disabled = true; go.textContent = '確認中…';
    try { if (await unlock(p, num.value)) { yes = true; return show(done); } num.value = ''; miss('後 4 碼不對，再輸入一次'); } catch { miss('圖載不下來，有網路時再試一次'); }
    go.disabled = false; go.textContent = '確認';
  }
  num.addEventListener('input', () => { const v = num.value.normalize('NFKC').replace(/\D/g, ''); num.value = v.length > 5 ? v.slice(-4) : v.slice(0, 4); num.classList.remove('miss'); });   // 貼上整支電話就留後 4 碼
  num.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  sheet(p.name, [h('label.ask.pinask', null, '請輸入電話後 4 碼驗證用', num), tip, go], null, () => { if (!yes) again(); }); num.focus();
}
async function unlock(p, last4) {   // 對了就換上。還沒有人設過密碼的，這 4 碼就是密碼
  const salt = p.salt ? un64(p.salt) : rnd(16), base = await crypto.subtle.importKey('raw', te.encode(p.name + last4), 'PBKDF2', false, ['deriveBits']), key = await aes(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, base, 256)); let k = p.key;
  if (p.lock) try { k = b64(await reveal(key, un64(p.lock))); } catch { return false; }
  await dress(p, k, 0); store.set('who', { id: p.id, k, i: 0, on: true, ...(p.rides ? { ride: R.worn() } : {}), lock: p.lock, claim: p.lock ? null : { id: p.id, salt: b64(salt), lock: b64(await conceal(key, un64(k))) } });
  tell(); return true;
}
async function tell() {   // 密碼交給電腦記進 GitHub。電腦沒開，信會留 12 小時；還沒記好的，下次打開行程再送
  const m = me(); if (!m?.claim || Date.now() - (m.sent || 0) < 6e5) return;
  const base = await crypto.subtle.importKey('raw', un64(store.get('who.g')), 'HKDF', false, ['deriveBits']), bits = async (use, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(16), info: te.encode(use) }, base, n * 8));
  const box = 'w' + [...await bits('who-box', 16)].map(x => x.toString(16).padStart(2, '0')).join(''), text = b64(await conceal(await aes(await bits('who-key', 32)), new Uint8Array([...rnd(8), 0, 1, ...te.encode(JSON.stringify({ t: 'who', ...m.claim }))])));
  if (await drop(box, text)) note({ sent: Date.now() });
}

/* ---------- 出場、換圖 ---------- */
export const looks = then => { const m = R.theMan(); return h('div.picks.by-look', { role: 'group', 'aria-label': '換一張' }, m.looks.map((l, i) => h('button', { type: 'button', 'aria-pressed': String(i === (m.free ? { on: 0, top: 1 }[R.picked().box] : m.i)), onclick: () => look(i).then(then) }, h('img', { src: l.pic, alt: '', draggable: 'false' }), l.n))); };
async function show(done) {
  const { full, style } = await import('./more/full.js'); await style(); close(); redraw(); const m = R.theMan(), road = h('div.mroad'), row = h('div.mrow'), draw = first => { road.replaceChildren(h('i.mline'), h('div.mman', { class: first ? 'in' : null }, R.rider({ mood: 'happy' }))); row.replaceChildren(looks(() => { draw(); redraw(); })); if (m.free) row.append(h('p.mnote', null, '車型、車色、排氣管也能換，在「準備」的「選騎車夥伴」。')); };
  const box = full('manin', [h('div.mtop', null, h('small', null, '彩蛋打開了'), h('h1', null, '真人騎士'), h('b', null, m.name)), road, row, h('button.btn.big.solid', { type: 'button', onclick: () => box.end() }, '上路')], () => { redraw(); done(); });
  draw(true); import('./more/sound.js').then(s => s.taste(R.tuned()), () => {});
}
