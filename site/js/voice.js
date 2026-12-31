// 行程管理者：在 APP 裡用說的新增、修改行程。說的話送到自己電腦上的 Claude（desk.js），排好的時間表回到這裡，按「可以」才更新
import { h, icon, put, store, toast, now, dateIn, md, weekday, addDays, dayDiff } from './util.js';
import { sheet, close, redraw, isOpen } from './sheet.js';
import * as T from './trips.js';
import * as R from './rider.js';
import * as D from './desk.js';

const MAX = 600, Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
const ERR = { 'not-allowed': '沒有麥克風權限。到手機設定打開，或再點一次改用鍵盤的麥克風', 'audio-capture': '抓不到麥克風。再點一次，改用鍵盤的麥克風', network: '現在連不上語音服務，等一下再說，或直接打字' };
let act = {}, fill = null, blocked = false, hush = null;   // act：主程式提供的動作；fill：重畫入口那一條；blocked：這次打開 APP 期間麥克風不能用；hush：立刻停止收音
// iPhone 桌面上的網頁 APP 常常不能直接收音，改用鍵盤的麥克風。記住是哪一版瀏覽器，更新後會再試一次
const deaf = () => !Rec || blocked || store.get('deaf', '') === navigator.userAgent;
const NEWS = { plan: 'Claude 排好了', ask: 'Claude 有問題要問你', done: '行程更新好了', fail: 'Claude 回覆了' };
export function init(actions) {
  act = actions;
  D.init({ renew: act.renew, tell: () => act.calm(() => { redraw(); fill?.(); }), news: kind => { if (NEWS[kind] && !isOpen()) toast(NEWS[kind], { label: '看', ms: 9000, fn: () => open() }); } });
}

const tidy = s => s.replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '$1').trim();
// 有些手機會把同一句越加越長重送好幾次，後面包含前面的就換掉，不要接成重複的字
function read(results) {
  const out = [];
  for (const t of Array.from(results, r => tidy(r[0].transcript))) {
    const last = out.at(-1) || '';
    if (last && t.startsWith(last)) out[out.length - 1] = t; else if (t && !last.startsWith(t)) out.push(t);
  }
  return out.join('');
}
const glue = (a, b) => (a && b ? a + (/[，。！？；：、,.!?;:\n]$/.test(a) ? '' : '，') + b : a + b);
const pills = (name, list, on, pick) => h('div.pills', { role: 'group', 'aria-label': name }, h('p', null, name), h('div', null, list.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === on), onclick: () => pick(v) }, text))));
const dayName = d => `${md(d)}（${weekday(d)}）`, btn = (text, fn, cls = '', ic) => h('button.btn.big', { type: 'button', class: cls, onclick: fn }, ic ? icon(ic) : null, text);

/* ---------- 對話 ---------- */
const lamp = () => { const s = D.pc(), n = D.pcName(); return h('p.lamp', { class: s }, h('i'), h('span', null, { on: `${n}在線`, ask: '看看電腦在不在…', off: `${n}沒有回應。在電腦的 Claude 說「開始聽 APP」` }[s])); };
const MARK = { '+': ['add', '新'], '-': ['del', '刪'], '~': ['chg', '改'] };
// 時間表是電腦上的程式從草稿抓出來的，按「可以」上傳的就是這一份
const table = p => h('div.plan', null, p.fresh ? h('h3', null, p.title) : null,
  p.days.map(d => h('section', null, h('h4', null, dayName(d.d), h('small', null, d.r ? `${d.km} 公里` : '沒有改')),
    d.r ? h('ul', null, d.r.map(([m, t, e, n, was]) => h('li', { class: MARK[m]?.[0] }, h('b.t', null, t, e ? h('small', null, `至 ${e}`) : null), h('span', null, m ? h('em', null, MARK[m][1]) : null, n, was ? h('small', null, was) : null)))) : null)),
  p.other?.length ? h('p', null, `其他也改了：${p.other.join('、')}`) : null);
const bubble = i => (i.me ? h('li.me', null, h('p', null, i.text)) : h('li.pal', null, R.face(38, i.k === 'fail' ? 'sleep' : i.k === 'done' ? 'happy' : 'open'), h('p', null, i.text || '排好了，看一下'), i.days ? table(i) : null));
// 我說完到電腦回話之間，寫清楚現在卡在哪一步
function waiting(t) {
  const i = D.last(), n = D.pcName();
  if (!i || !['wait', 'go'].includes(t.state)) return null;
  const age = Date.now() - i.at, lost = i.s === 1 && age > D.KEEP;
  if (i.s === -1 || lost) return h('li.now.bad', null, h('span', null, lost ? `${n}超過 12 小時沒收到，要再送一次` : '沒送出去，看看手機有沒有網路'), h('button.btn', { type: 'button', onclick: D.again }, icon('refresh', 18), '再送一次'));
  const text = !i.s ? '送出中…' : i.s === 1 ? (age < 15e3 ? '送出了，等電腦回應…' : `${n}還沒回應。在電腦的 Claude 說「開始聽 APP」，連上就會開始`) : t.state === 'go' ? '收到，正在更新，大約要一分鐘' : `${n}收到了，Claude 在排。可以先去忙，排好會留在這裡`;
  return h('li.now', { class: i.s === 1 && age >= 15e3 ? 'bad' : null }, h('span.bars', null, h('i'), h('i'), h('i')), h('span', null, text));
}

/* ---------- 說要改什麼、看排好的時間表 ---------- */
export function open(at, done) {
  const trips = Object.entries(T.saved()).filter(([, t]) => !t.gone && dateIn(t.tz, now()) <= t.end).sort(([, a], [, b]) => (a.start < b.start ? -1 : 1));
  const trip = () => trips.find(([k]) => k === id)?.[1], days = t => Array.from({ length: dayDiff(t.start, t.end) + 1 }, (_, i) => addDays(t.start, i));
  let id = at?.id || null, date = at?.date || null, ear = null, note = '', more = false, count = D.talk()?.items.length || 0;   // more：對話到一半，按了「再改一下」或「補充一句」
  const top = h('div'), feed = h('ul.feed', { 'aria-live': 'polite' }), acts = h('div.acts2'), pick = h('div'), talk = h('div.hear', { 'aria-live': 'polite' }), extra = h('div');
  const words = h('textarea.words', { rows: '3', maxlength: String(MAX), 'aria-label': '要 Claude 做的事', onfocus: () => { if (!ear) return; if (!ear.live) store.set('deaf', navigator.userAgent); drop(); draw(); }, oninput: () => { note = ''; keep(); draw(); } });
  const mic = h('button.btn.big.mic', { type: 'button', onclick: () => (ear ? finish() : listen()) });
  const go = h('button.btn.big.solid', { type: 'button', onclick: send });

  const old = store.get('say', null);   // 上次說到一半還沒交出去的
  if (old && (D.talk() || (at ? old.id === id : !old.id || trips.some(([k]) => k === old.id)))) { words.value = old.text; if (!D.talk()) id = old.id; }
  const keep = () => (words.value.trim() ? store.set('say', { id, text: words.value }) : store.del('say'));
  const say = msg => { note = msg; draw(); };

  function draw() {
    const c = D.talk(), st = c?.state, typing = !c || more || st === 'ask' || st === 'fail', t = trip(), text = words.value.trim(), on = !!ear;
    put(top, [c ? h('p.about', null, c.title ? `${c.title}${c.date ? `・${dayName(c.date)}` : ''}` : '新的行程') : null, typing ? lamp() : null]);
    put(feed, c ? [c.items.map(bubble), waiting(c)] : null);
    put(acts, c ? buttons(c) : null);
    pick.hidden = !!c; for (const x of [talk, mic, words, go, extra]) x.hidden = !typing;
    if (!c) put(pick, [trips.length ? pills('哪一趟', [[null, '新的行程'], ...trips.map(([k, x]) => [k, x.title])], id, v => { id = v; date = null; keep(); draw(); }) : null,
      t && t.start !== t.end ? pills('哪一天', [[null, '整趟'], ...days(t).map(d => [d, dayName(d)])], date, v => { date = v; draw(); }) : null]);
    put(talk, [R.face(60, on ? 'happy' : 'open'), h('p', null, note || (on ? (ear.live ? '我在聽，慢慢說' : '打開麥克風…') : text ? '有聽錯的字，點進去就能改' : st === 'ask' ? '用說的回答就好' : c ? '還要改什麼？說給我聽' : t ? '想怎麼改？說給我聽' : '想去哪裡？說給我聽'))]);
    put(mic, on ? [h('span.bars', null, h('i'), h('i'), h('i')), '說完了'] : [icon('talk', 24), deaf() ? '用鍵盤的麥克風說' : text ? '接著說' : '點一下開始說']);
    mic.classList.toggle('on', on);
    words.placeholder = c ? '說的話會出現在這裡，也可以直接打字' : t ? '例如：中午改去吃海鮮，後面的行程往後延一小時' : '例如：三月十四號星期天，台中出發去阿里山，早上六點集合，中午吃火雞肉飯，晚上七點前到家';
    put(go, [st === 'ask' ? '回答 Claude' : '交給 Claude', icon('go')]); go.setAttribute('aria-disabled', String(!text));
    put(extra, [text ? btn('清掉重說', () => { drop(); words.value = ''; note = ''; keep(); draw(); }, '', 'refresh') : null, more ? btn('先不說了', () => { drop(); more = false; note = ''; draw(); }) : ['ask', 'fail'].includes(st) ? btn('這次先不改', () => { st === 'ask' ? D.drop() : D.clear(); close(); toast('好，行程沒有改'); }) : null,
      c ? null : h('ul.fine', null, ['Claude 排好，時間表會出現在這裡。', '你按「可以」，APP 才會更新，車友也才看得到。'].map(x => h('li', null, x)))]);
    const n = c?.items.length || 0;   // 有新的話就捲過去看
    if (n > count) requestAnimationFrame(() => latest('smooth'));
    count = n;
  }
  const latest = behavior => [...feed.children].findLast(x => !x.classList.contains('now'))?.scrollIntoView({ block: 'start', behavior });
  function buttons(c) {
    const p = c.items.findLast(i => i.k === 'plan'), talkOn = () => { more = true; note = ''; draw(); mic.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    if (more) return null;
    if (c.state === 'plan') { const yes = p?.days ? '可以，更新 APP' : '可以，照這樣排'; return [btn(yes, () => D.yes(yes), 'solid'), h('div.grid2', null, btn('再改一下', talkOn, '', 'talk'), btn('不用了', () => { D.no(); close(); toast('好，行程沒有改'); }))]; }
    if (c.state === 'wait') return h('div.grid2', null, btn('補充一句', talkOn, '', 'talk'), btn('取消', () => { D.drop(); toast('取消了，行程沒有改'); }));
    if (c.state === 'done') { const x = c.items.at(-1); return [btn('看新的行程', () => { close(); act.show(x.trip, x.code); }, 'solid'), btn('再說一個', () => { D.clear(); draw(); }, '', 'talk')]; }
    // 按了「可以」，電腦卻一直沒收到或沒做完，要能離開
    const i = D.last(), age = Date.now() - i.at;
    return c.state !== 'go' ? null : i.s < 2 && age > 15e3 ? btn('取消', () => { D.drop(); toast('取消了，行程沒有改'); }) : age > 3e5 ? btn('不等了', () => { D.clear(); draw(); }) : null;
  }

  /* 收音：一次聽一句，停頓就把那句留下、接著聽下一句，直到按「說完了」 */
  function drop() { const e = ear; ear = null; try { e?.rec.abort(); } catch { /* 已經停了 */ } }
  function finish() { const me = ear; me.done = true; try { me.rec.stop(); } catch { /* 已經停了 */ } setTimeout(() => { if (ear === me) { drop(); say(''); } }, 1500); }   // 等最後一句轉完
  function listen() {
    if (deaf()) { words.focus(); return say('鍵盤出來後，點鍵盤上的麥克風就能說'); }
    const me = ear = { rec: null, base: tidy(words.value), got: '', err: '', still: 0, since: Date.now(), live: false, done: false };
    const end = msg => { ear = null; say(msg); };
    const turn = () => {
      const rec = me.rec = new Rec();
      rec.lang = 'zh-TW'; rec.interimResults = true; rec.continuous = false;
      rec.onstart = () => { if (ear === me) { me.live = true; say(''); } };
      rec.onresult = e => { if (ear !== me) return; me.live = true; me.got = read(e.results); words.value = glue(me.base, me.got).slice(0, MAX); words.scrollTop = words.scrollHeight; keep(); draw(); };
      rec.onerror = e => { me.err = e.error; };
      rec.onend = () => {
        if (ear !== me) return;
        const err = me.err; me.err = '';
        if (/^(service-not-allowed|language-not-supported)$/.test(err)) { store.set('deaf', navigator.userAgent); return end('這支手機不能直接收音。再點一次，改用鍵盤的麥克風'); }
        if (/^(not-allowed|audio-capture)$/.test(err)) blocked = true;
        if (ERR[err]) return end(ERR[err]);
        me.still = me.got ? 0 : me.still + 1; me.base = words.value.trim(); me.got = '';
        if (me.done || me.still > 1 || me.base.length >= MAX || Date.now() - me.since > 18e4) return end(me.base ? '' : '沒聽到聲音，點一下再說');
        setTimeout(() => ear === me && turn(), 150);
      };
      try { rec.start(); } catch { end('麥克風打不開，用鍵盤的麥克風或直接打字'); }
    };
    turn(); draw();
    setTimeout(() => { if (ear === me && !me.live) say('沒反應的話，點下面的框，用鍵盤的麥克風說'); }, 5000);
  }

  function send() {
    const text = words.value.trim();
    if (!text) return say('先說要做什麼，再交給 Claude');
    drop(); words.value = ''; store.del('say'); more = false; note = '';
    D.say(text, { trip: id, title: trip()?.title || '', date });
  }

  sheet(at ? '用說的改行程' : '用說的排行程', [top, feed, acts, pick, talk, mic, words, go, extra], draw, () => { drop(); hush = null; keep(); if (D.talk()?.state === 'done') D.clear(); D.look(false); done?.(); });
  hush = () => { if (ear) { drop(); draw(); } };
  D.look(true);
  if (count) requestAnimationFrame(() => latest('auto'));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hush?.(); });   // 切走就不要再收音

/* ---------- 入口：首頁和行程頁各一條，配對過的手機才有 ---------- */
const STATE = { wait: 'Claude 在排', ask: 'Claude 有問題要問你', plan: '排好了，點開看', go: '更新中…', done: '更新好了', fail: 'Claude 回覆了，點開看' };
export function row(t, date) {
  if (!D.paired()) return null;
  const el = h('button.tolog.tell', { type: 'button', onclick: () => open(t && { id: t.id, date: t.days.length > 1 ? date : null }, fill) });
  fill = () => { const st = D.talk()?.state; put(el, [h('i', null, icon('talk', 24)), h('b', null, t ? '用說的改行程' : '用說的新增、修改行程', st ? h('small', null, STATE[st]) : null), ['ask', 'plan', 'fail'].includes(st) ? h('span.chip', null, '看一下') : icon('go', 22)]); };
  fill();
  return el;
}

/* ---------- 配對電腦 ---------- */
export function settings(done) {
  if (D.paired()) {
    const top = h('div'), off = h('button.btn.big', { type: 'button', onclick: async () => { if (!off.sure) { off.sure = true; off.textContent = '再點一次就解除配對'; return; } off.disabled = true; off.textContent = '解除中…'; await D.unpair(); close(); done(); toast('解除配對了'); } }, '解除配對');
    sheet('行程管理者', [top, h('p.note', null, '要用的時候，電腦開著，在 Claude 說「開始聽 APP」。首頁和行程頁的麥克風點下去就能說。'), btn('用說的排行程', () => open(), 'solid', 'talk'), off], () => put(top, lamp()), () => D.look(false));
    return D.look(true);
  }
  const code = h('input.name.code', { type: 'text', placeholder: 'XXXX-XXXX-XXXX', 'aria-label': '配對碼', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '20', oninput: () => { const c = D.tidyCode(code.value).match(/.{1,4}/g)?.join('-') || ''; if (code.selectionStart === code.value.length) code.value = c; } });
  const why = h('p.note', { role: 'status' }), ok = btn('配對', async () => {
    if (D.tidyCode(code.value).length < 12) { code.focus(); why.textContent = '配對碼是 12 個字，看一下有沒有少打。'; return; }
    ok.disabled = true; ok.textContent = '配對中…'; why.textContent = '';
    const r = await D.pair(code.value, /iP(hone|ad|od)/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android 手機' : '手機').catch(() => 'offline');
    if (r === 'ok') { close(); done(); return toast(`和${D.pcName()}配對好了！點麥克風就能說`); }
    ok.disabled = false; ok.textContent = '再試一次';
    why.textContent = r === 'silent' ? '電腦沒有回應。看看配對碼有沒有打錯，電腦的 Claude 有沒有在聽。' : '連不上，看看手機有沒有網路。';
  }, 'solid');
  sheet('行程管理者', [h('p.note', null, '和自己的電腦配對，就能在這裡用說的新增、修改行程，由電腦上的 Claude 去排。'),
    h('ol.steps', null, ['電腦打開 Claude，進「行程規劃」。', '跟它說「配對手機」，它會給你配對碼。', '把配對碼打在這裡。'].map(x => h('li', null, x))), code, ok, why, h('ul.fine', null, h('li', null, '車友不用配對。沒有配對碼，改不到行程。'))]);
}
