// 和電腦上的 Claude 傳話（管理者的手機才用）：說的話送到電腦，Claude 排好的時間表再傳回來。
// 內容用配對時換好的鑰匙加密，經過 relay.js 的中繼站，它看不懂；沒配對過的手機寄不進電腦。
// 電腦那一端是 trip-planning/tools/app_link.py，格式要改兩邊一起改
import { store } from './util.js';
import { join } from './relay.js';

export const KEEP = 12 * 36e5;   // 中繼站只留 12 小時
const enc = new TextEncoder(), dec = new TextDecoder();
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = u => btoa(String.fromCharCode(...u));
const hex = u => [...u].map(x => x.toString(16).padStart(2, '0')).join(''), unhex = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
const rand = n => crypto.getRandomValues(new Uint8Array(n)), newId = () => hex(rand(8));
let act = {}, line = null, dialing = null, turn = 0, open = false, heard = 0, asked = 0, pinged = '';   // open：畫面開著；heard：上次聽到電腦的時間

/* ---------- 手機裡記的事 ---------- */
export const paired = () => !!store.get('desk', null);
export const pcName = () => store.get('desk', null)?.pc || '電腦';
// 目前這段對話：{th 編號, trip, title, date, items: [...], state: wait 等電腦 / ask 要回答 / plan 要看 / go 上傳中 / done / fail, plan 這份時間表的編號}
export const talk = () => { const t = store.get('talk', null); return t && Date.now() - t.at < 7 * 864e5 ? t : null; };
const save = t => { t.at = Date.now(); store.set('talk', t); act.tell(); };
const edit = fn => { const t = talk(); if (t) { fn(t); save(t); } };
export const clear = () => { store.del('talk'); hush(); act.tell(); };
export function init(a) { act = a; if (paired()) wake(); }

/* ---------- 加密、寄信、收信 ---------- */
async function lane(raw, way) {
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveBits', 'deriveKey']), how = use => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(16), info: enc.encode(`desk-${way}-${use}`) });
  return { box: 'd' + hex(new Uint8Array(await crypto.subtle.deriveBits(how('box'), base, 128))), key: await crypto.subtle.deriveKey(how('key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
// 接上電腦：寄到 up、收 down。一封信是 8 個位元組的編號、第幾段、共幾段，後面接內容
async function dial(raw, since, got) {
  const [up, down] = await Promise.all([lane(raw, 'up'), lane(raw, 'down')]), parts = new Map(), done = new Set();
  const relay = join(down.box, {
    async got(text, time) {
      let b;
      try { const x = unb64(text); b = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.slice(0, 12) }, down.key, x.slice(12))); } catch { return; }   // 不是這把鑰匙寫的，不理
      const id = hex(b.slice(0, 8)), n = b[9], p = parts.get(id) || [];
      if (done.has(id)) return;
      p[b[8]] = b.slice(10); parts.set(id, p);
      for (let i = 0; i < n; i++) if (!p[i]) return;   // 拆成幾封的，等到齊
      parts.delete(id); done.add(id);
      try { got(JSON.parse(dec.decode(await new Blob(p).arrayBuffer())), id, time); } catch { /* 看不懂就不理 */ }
    },
    state() { act.tell(); },
  }, { since, out: up.box });
  return {
    async send(id, m) {
      const iv = rand(12), body = new Uint8Array([...unhex(id), 0, 1, ...enc.encode(JSON.stringify({ at: Date.now(), ...m }))]);
      return !!await relay.send(b64(new Uint8Array([...iv, ...new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, up.key, body))])), true);
    },
    close: () => relay.close(),
  };
}

/* ---------- 什麼時候要連線：畫面開著，或有話還沒說完 ---------- */
const need = () => { const t = talk(); return paired() && !document.hidden && (open || (!!t && t.state !== 'done' && Date.now() - t.at < KEEP)); };
function wake() {
  if (!need()) return hush();
  if (dialing) return dialing;
  const n = ++turn;
  return dialing = dial(unb64(store.get('desk').key), () => Math.max(Math.round((Date.now() - KEEP) / 1000), (store.get('desk', null)?.last || 0) - 60), take).then(x => { if (n === turn) line = x; else x.close(); return x; });
}
function hush() { if (need()) return; turn++; line?.close(); line = dialing = null; }
document.addEventListener('visibilitychange', () => { if (!act.tell) return; wake(); if (open && !document.hidden) ping(); });
async function send(id, m) { const x = await wake(); return !!x && x.send(id, m); }   // 說完馬上關掉畫面，也要寄完

/* ---------- 電腦在不在 ---------- */
export const pc = () => (Date.now() - heard < 1e5 ? 'on' : Date.now() - asked < 9000 ? 'ask' : 'off');
function ping() { asked = Date.now(); pinged = newId(); act.tell(); send(pinged, { t: 'ping' }); setTimeout(() => act.tell(), 9200); }
export function look(on) {   // 打開、關掉畫面
  open = on;
  if (!on) return hush();
  if (paired()) { wake(); if (pc() !== 'on') ping(); }
}
setInterval(() => { if (open && paired() && !document.hidden && !['wait', 'go'].includes(talk()?.state) && Date.now() - asked > 45e3) ping(); }, 5000);   // Claude 在忙的時候不用一直問

/* ---------- 收到電腦的話 ---------- */
function take(m, id, time) {
  const me = store.get('desk', null);
  if (!me || me.seen?.includes(id)) return;
  store.set('desk', { ...me, pc: m.pc || me.pc, last: Math.max(me.last || 0, time || 0), seen: [...(me.seen || []), id].slice(-80) });
  if (m.re === pinged || Date.now() / 1000 - time < 100) heard = Date.now();
  const t = talk(), mine = t && m.th === t.th;
  if (m.t === 'got') edit(x => { const i = x.items.find(o => o.id === m.re); if (i) i.s = 2; });
  if (m.t !== 'say') return act.tell();
  if (m.kind === 'done') act.renew(m.trip, m.code, m.built);
  if (!mine) return;
  if (m.kind === 'plan') for (const i of t.items) delete i.days;   // 舊的時間表收起來，只看最新的
  t.items.push({ k: m.kind, text: m.text, days: m.days, other: m.other, title: m.title, fresh: m.fresh, trip: m.trip, code: m.code });
  if (m.kind !== 'note') { t.state = m.kind === 'fail' && m.plan ? 'plan' : m.kind; t.plan = m.plan; }
  save(t); act.news(m.kind);
  if (m.kind === 'done') hush();
}

/* ---------- 說話、按「可以」 ---------- */
async function ship(item) {
  const t = talk(); if (!t) return;
  const ok = await send(item.id, item.act ? { t: item.act, th: t.th, plan: item.plan } : { t: 'ask', th: t.th, trip: t.trip, title: t.title, date: t.date, text: item.text });
  edit(x => { const i = x.items.find(o => o.id === item.id); if (i && i.s < 1) i.s = ok ? 1 : -1; });
  setTimeout(() => act.tell(), 15500);   // 太久沒回應要換一句話
}
function add(item, state) {
  const t = talk(), o = { me: 1, id: newId(), at: Date.now(), s: 0, ...item };
  t.items.push(o); t.state = state; save(t); ship(o);
}
export function say(text, about) {   // about：新的一段對話，說的是哪一趟、哪一天
  if (!talk() || talk().state === 'done') store.set('talk', { th: newId().slice(0, 8), ...about, items: [], at: Date.now() });
  add({ text }, 'wait');
}
export function yes(text) { const t = talk(); if (t?.plan && t.state === 'plan') add({ text, act: 'yes', plan: t.plan }, t.items.findLast(i => i.k === 'plan')?.days ? 'go' : 'wait'); }
export function drop() { const t = talk(); if (t) send(newId(), { t: 'drop', th: t.th }); clear(); }   // 還沒排好就說不要了
export function no() { const t = talk(); if (t?.plan) send(newId(), { t: 'no', plan: t.plan }); clear(); }
export function again() { const i = talk()?.items.findLast(o => o.me); if (!i) return; edit(t => Object.assign(t.items.find(o => o.id === i.id), { s: 0, at: Date.now() })); ship(i); }
// 我最後說的那句：0 送出中、1 送到中繼站了、2 電腦收到了、-1 沒送出去
export const last = () => talk()?.items.findLast(o => o.me) || null;

/* ---------- 配對：打一次配對碼，手機和電腦換一把鑰匙 ---------- */
export const tidyCode = s => String(s).toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 12);
export async function pair(code, name) {
  const me = store.get('pairing', null) || { who: newId().slice(0, 10), key: b64(rand(32)) };   // 沒收到回覆再按一次，要用同一把
  store.set('pairing', me);
  const base = await crypto.subtle.importKey('raw', enc.encode(tidyCode(code)), 'PBKDF2', false, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('3275-desk-pair'), iterations: 310000 }, base, 256)), start = Math.round(Date.now() / 1000) - 60, id = newId();
  let x, late;
  const reply = new Promise(ok => { late = setTimeout(ok, 25000, null); x = dial(raw, () => start, m => m.t === 'paired' && m.re === id && ok(m)); });   // 只認回給我這次的
  const sent = await (await x).send(id, { t: 'pair', who: me.who, key: me.key, name }), m = sent && await reply;
  clearTimeout(late); (await x).close();
  if (!m) return sent ? 'silent' : 'offline';
  store.set('desk', { who: me.who, key: me.key, pc: m.pc, last: start }); store.del('pairing');
  heard = Date.now(); act.tell();
  return 'ok';
}
export async function unpair() { await Promise.race([send(newId(), { t: 'bye' }), new Promise(ok => setTimeout(ok, 6000))]); store.del('desk'); store.del('talk'); heard = 0; hush(); act.tell(); }
