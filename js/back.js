// 上一頁。從螢幕邊緣撥一下、按返回鍵、iPhone 從左邊滑，手機做的都是瀏覽器的「上一頁」。
// 沒有記錄可以退，Android 就直接跳回桌面，iPhone 就沒反應（2026-12-31 使用者回報），所以每進一層就留一筆記錄，退一次關掉最上面那層：
// 清單 → 已完成的行程 → 行程 → 分頁 → 視窗、整頁畫面。全部退完才離開 APP
const over = [], home = location.pathname; let pages = [], deep = history.state?.deep || 0, busy = 0, due = 0, redo = null, dog = null;
const all = () => [...pages, ...over], top = () => over.at(-1) || pages.at(-1), size = () => pages.length + over.length;
const entry = n => { const a = all().slice(0, n); return [{ deep: n, at: a.at(-1)?.at }, '', a.reduce((u, p) => p.url || u, home)]; };   // 第 n 層的記錄：第幾層、叫什麼、網址
history.scrollRestoration = 'manual';   // 捲到哪裡由畫面自己放回去，不然瀏覽器在關視窗時會亂捲

// 頁面本身有哪幾層，從外到內：at 名字、end 退一次要做的事、url 網址。每次換頁整組給
export function trail(...list) { pages = list.filter(Boolean); changed(); }
// 疊在上面的視窗。end 是關掉它；回傳的函式要在它關掉的時候叫
export function layer(end) { const x = { end }; over.push(x); changed(); return () => { const i = over.indexOf(x); if (i >= 0) { over.splice(i, 1); changed(); } }; }
// iPhone 從右邊滑是「下一頁」：把剛剛退掉的那一頁再打開
export const again = fn => { redo = fn; };
// 開著的時候又點了別的行程連結（網址只有 # 後面不一樣），瀏覽器會自己多加一筆
export function landed() { if (history.state?.deep != null) return false; history.replaceState({ deep: ++deep }, ''); return true; }

function changed() { if (size() > deep) settle(); else due ||= setTimeout(settle); }   // 關一個又馬上開一個，記錄不用動
function settle() {   // 讓記錄的筆數跟畫面的層數一樣多
  clearTimeout(due); due = 0; if (busy) return; const n = size();
  if (n < deep) { busy = setTimeout(() => { busy = 0; settle(); }, 900); history.go(n - deep); deep = n; return; }
  const [st, , url] = entry(deep); if (history.state?.deep !== deep || history.state.at !== st.at || location.pathname + location.search + location.hash !== url) history.replaceState(st, '', url);
  while (deep < n) history.pushState(...entry(++deep));
  guard();
}
addEventListener('popstate', e => {
  const to = e.state?.deep; if (to == null) return; const mine = busy, fwd = to > deep; clearTimeout(busy); busy = 0; deep = to;
  if (!mine) fwd ? redo?.(e.state.at) : top()?.end();   // 瀏覽器有時會一次跳好幾筆，也只關一層，記錄再補回來
  settle();
});
// 打開後還沒碰過畫面就撥上一頁：Chrome 會跳過「沒碰過」的記錄直接離開，這時改由它的 CloseWatcher 接。安裝版由外殼自己處理
function guard() {
  if (!size() || !window.CloseWatcher || window.Rb3275 || !/Android/.test(navigator.userAgent) || navigator.userActivation?.hasBeenActive) { dog?.destroy(); dog = null; return; }
  if (!dog) { dog = new CloseWatcher(); dog.onclose = () => { dog = null; back(); }; }
}
export function back() { const x = top(); if (!x) return false; x.end(); settle(); return true; }
window.__back3275 = back;   // 安裝版的返回鍵先來問這裡（Main.java 的 onBackPressed），回 false 才會縮到桌面
