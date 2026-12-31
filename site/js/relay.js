// 中繼站：每個車隊一個信箱，伺服器只留 12 小時，內容在手機上就加密了，它看不懂。
// 用兩個公開的 ntfy 伺服器，不用帳號：兩站都收、輪流寄，壞一站也不會斷。每個網路位址平均 5 秒只能寄一次，
// 同一家電信的車友可能共用位址，所以平常不要兩站都寄。要換別家只改這個檔
const HUBS = ['https://ntfy.envs.net/', 'https://ntfy.hostux.net/'];

// on.got(信, 幾點寄的)、on.state(有沒有連上)。since：從哪一封開始收，預設只拿最後一封；out：寄到別的信箱
export function join(box, on, { since = () => 'latest', out = box } = {}) {
  const hubs = HUBS.map(base => ({ url: base + box, out: base + out, up: false, rest: 0 }));
  const tell = () => on.state(hubs.some(x => x.up));
  function listen(x) {
    clearTimeout(x.again); x.es?.close();
    const es = x.es = new EventSource(`${x.url}/sse?since=${since()}`);   // 一連上就先拿到之前的信
    const alive = () => { x.heard = Date.now(); if (!x.up) { x.up = true; tell(); } };
    x.heard = Date.now();
    es.onopen = alive; es.addEventListener('keepalive', alive);
    es.onmessage = e => { alive(); const m = JSON.parse(e.data); on.got(m.message, m.time); };
    es.onerror = () => { if (x.up) { x.up = false; tell(); } if (es.readyState === 2) x.again = setTimeout(listen, 30000, x); };   // 一般斷線瀏覽器會自己重連，被拒絕才要等一下再試
  }
  hubs.forEach(listen);
  const watch = setInterval(() => { for (const x of hubs) if (Date.now() - x.heard > 100000) listen(x); }, 20000);   // 換基地台會無聲斷線；伺服器約 45 秒會出聲一次，太久沒聲音就重連
  let turn = 0;
  async function post(x, text) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 9000);
    try { if ((await fetch(x.out, { method: 'POST', body: text, signal: stop.signal })).ok) return true; } catch { /* 沒網路，或那一站壞了 */ } finally { clearTimeout(late); }
    x.rest = Date.now() + 120000;   // 這一站先休息兩分鐘
    throw 0;
  }
  return {
    async send(text, both) {   // both：加入、停止這種重要的信兩站都寄，有一站收下就算成功
      const free = hubs.filter(x => x.rest < Date.now()), use = free.length ? free : [...hubs];
      if (both) return Promise.any(use.map(x => post(x, text))).catch(() => false);
      if (turn++ % 2) use.reverse();
      for (const x of use) if (await post(x, text).catch(() => false)) return true;   // 寄不出去就換另一站
      return false;
    },
    last(text) { for (const x of hubs) navigator.sendBeacon?.(x.out, text); },   // 離開畫面時用，瀏覽器會在背景送完
    close() { clearInterval(watch); for (const x of hubs) { clearTimeout(x.again); x.es.close(); } },
  };
}
// 只寄一封、不用等回信的：兩站都寄，有一站收下就算成功
export const drop = (box, text) => Promise.any(HUBS.map(b => fetch(b + box, { method: 'POST', body: text }).then(r => { if (!r.ok) throw 0; return true; }))).catch(() => false);
