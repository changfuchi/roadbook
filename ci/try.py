#!/usr/bin/env python3
"""在模擬 iPhone 上用手指操作 3275：Safari 打開行程、加到桌面、從左邊滑回上一頁。截圖和結果放 out/。
用的是假行程（fake.py），不會出現真的行程和代碼。網頁裡多放一小段程式，把目前在哪一頁送回來。"""
import base64, http.server, json, os, subprocess, sys, threading, time, traceback, urllib.error, urllib.request
from fake import fake, TRIP

ID, WDA, SITE = sys.argv[1], "http://localhost:8100", "http://127.0.0.1:8000/"
good = total = pics = 0; T0 = time.time(); now = {}; todo, done = [], {}; errs = []


def ok(name, v, extra=""):
    global good, total
    total += 1; good += bool(v); print(f"{time.time() - T0:5.0f}s", "✓" if v else "✗ ✗ ✗", name, extra if extra != "" else "", flush=True); return v


# ---------- 網站：首頁多放一段程式，每 0.25 秒把狀態送回來 ----------
PROBE = r"""
const q = x => !!document.querySelector(x), me = Math.random().toString(36).slice(2, 6); let bad = [];
window.__ev = []; for (const k of ['touchstart', 'touchend', 'touchcancel', 'click']) addEventListener(k, x => { const t = x.changedTouches?.[0] || x; __ev.push(k + '@' + Math.round(t.clientX) + ',' + Math.round(t.clientY)); }, true); addEventListener('popstate', x => __ev.push('pop' + x.state?.deep));
for (const k of ['touchstart', 'touchmove']) addEventListener(k, x => { if (x.defaultPrevented && __ev.at(-1) !== k + '被攔') __ev.push(k + '被攔'); });
addEventListener('error', e => bad.push([e.message, (e.filename || '沒有檔名').split('/').at(-1), e.lineno, Math.round(performance.now() / 1000) + 's', location.hash.slice(0, 4), document.querySelector('nav.tabs [aria-selected=true]')?.innerText.trim(), navigator.standalone ? 'APP' : 'Safari'].join(' '))); addEventListener('unhandledrejection', e => bad.push(String(e.reason)));
let ran = {}; const send = async () => {
  const t = document.querySelector('nav.tabs [aria-selected=true]'), body = { me, page: (q('.home') ? '清單' : q('.tally') ? '已完成' : t ? t.innerText.trim() : '？') + (q('.dlg') ? '＋視窗' : '') + (q('.full') ? '＋整頁' : ''), deep: history.state?.deep ?? null, len: history.length, hash: location.hash.slice(0, 9), y: Math.round(scrollY), app: navigator.standalone === true, w: innerWidth, h: innerHeight, ran, bad: bad.splice(0) }; ran = {};
  try { for (const [id, code] of await (await fetch('/probe', { method: 'POST', body: JSON.stringify(body) })).json()) try { ran[id] = await (async () => (0, eval)('(async()=>{' + code + '})()'))() ?? null; } catch (e) { ran[id] = 'ERR ' + e; } } catch {}
}; setInterval(send, 250);
"""


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".webp": "image/webp", ".webmanifest": "application/manifest+json"}
    def __init__(s, *a): super().__init__(*a, directory="site")
    def log_message(s, *a): pass
    def end_headers(s): s.send_header("Cache-Control", "no-store"); super().end_headers()
    def reply(s, b, kind): s.send_response(200); s.send_header("Content-Type", kind); s.send_header("Content-Length", str(len(b))); s.end_headers(); s.wfile.write(b)
    def handle(s):
        try: super().handle()
        except OSError: pass   # 換頁時手機會自己斷線
    def do_GET(s):
        p = s.path.split("?")[0]
        if p == "/probe.js": return s.reply(PROBE.encode(), "text/javascript")
        if p in ("/", "/index.html"): return s.reply(open("site/index.html", encoding="utf-8").read().replace("</head>", '<script src="/probe.js"></script></head>').encode(), "text/html; charset=utf-8")
        super().do_GET()
    def do_POST(s):
        x = json.loads(s.rfile.read(int(s.headers["Content-Length"]))); errs.extend(x.pop("bad")); done.update(x.pop("ran")); x["at"] = time.time(); now.clear(); now.update(x); out = todo[:]; todo.clear(); s.reply(json.dumps(out).encode(), "application/json")


def js(code, t=8):
    k = f"{time.time():.6f}"; todo.append([k, code]); end = time.time() + t
    while time.time() < end:
        if k in done: return done.pop(k)
        time.sleep(.05)
    return "沒回應"


# ---------- iPhone：點、滑、找字、截圖 ----------
def wda(path, body=None, t=60):
    r = urllib.request.Request(WDA + path, None if body is None else json.dumps(body).encode(), {"Content-Type": "application/json"})
    try: return json.load(urllib.request.urlopen(r, timeout=t))["value"]
    except urllib.error.HTTPError as e: return {"error": e.read().decode("utf-8", "replace")[:300]}


def shot(name):
    global pics
    pics += 1; r = subprocess.run(["xcrun", "simctl", "io", ID, "screenshot", "--type=jpeg", f"out/{pics:02d}-{name}.jpg"], capture_output=True); subprocess.run(["sips", "-Z", "1300", f"out/{pics:02d}-{name}.jpg"], capture_output=True)


S = lambda: "/session/" + sess
def finger(x0, y0, x1=None, y1=None, ms=220):
    a = [{"type": "pointerMove", "duration": 0, "x": x0, "y": y0}, {"type": "pointerDown", "button": 0}] + ([{"type": "pause", "duration": 60}] if x1 is None else [{"type": "pointerMove", "duration": ms, "x": x1, "y": y1}]) + [{"type": "pointerUp", "button": 0}]
    r = wda(S() + "/actions", {"actions": [{"type": "pointer", "id": "finger1", "parameters": {"pointerType": "touch"}, "actions": a}]})
    if isinstance(r, dict) and r.get("error"): print("   手指動不了", r["error"][:200])


def find(word, exact=True):   # 照字找，回傳在螢幕上的位置
    l = wda(S() + "/elements", {"using": "predicate string", "value": f"label == '{word}'" if exact else f"label CONTAINS '{word}'"}); out = []
    for e in l if isinstance(l, list) else []:
        r = wda(f"{S()}/element/{list(e.values())[0]}/rect")
        if "x" in r and r["width"] > 0 and -2 <= r["x"] < W and 0 <= r["y"] < TALL: out.append(r)
    return out


def tap(word, exact=True, last=False, tries=5, wait=1.2, quiet=False):
    for _ in range(tries):
        l = find(word, exact)
        if l: r = l[-1 if last else 0]; finger(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); time.sleep(wait); return True
        time.sleep(.8)
    if not quiet: print("   找不到", word); shot("lost")
    return False


def press(word, exact=True, last=False):   # 分享選單是另一個程式畫的，座標對不上，請系統自己點
    l = wda(S() + "/elements", {"using": "predicate string", "value": f"label == '{word}'" if exact else f"label CONTAINS '{word}'"}); l = l if isinstance(l, list) else []
    if not l: print("   找不到", word); return False
    r = wda(f"{S()}/element/{list(l[-1 if last else 0].values())[0]}/click", {}); print("   點", word, str(r)[:120] if r else ""); return True


def steps(a, b, y, n=12, ms=30):   # 一小段一小段滑
    q = [{"type": "pointerMove", "duration": 0, "x": a, "y": y}, {"type": "pointerDown", "button": 0}] + [{"type": "pointerMove", "duration": ms, "x": round(a + (b - a) * k / n), "y": y} for k in range(1, n + 1)] + [{"type": "pointerUp", "button": 0}]
    return wda(S() + "/actions", {"actions": [{"type": "pointer", "id": "finger1", "parameters": {"pointerType": "touch"}, "actions": q}]})


drag = lambda a, b, y, d: wda(S() + "/wda/dragfromtoforduration", {"fromX": a, "fromY": y, "toX": b, "toY": y, "duration": d})
fling = lambda a, b, y, v: wda(S() + "/wda/pressAndDragWithVelocity", {"fromX": a, "fromY": y, "toX": b, "toY": y, "pressDuration": .1, "holdDuration": .05, "velocity": v})
WAYS = [("分段", steps, 0), ("分段", steps, 3), ("分段慢", lambda a, b, y: steps(a, b, y, 20, 45), 0), ("快甩", lambda a, b, y: fling(a, b, y, 1800), 3), ("快甩", lambda a, b, y: fling(a, b, y, 1800), 0), ("拖", lambda a, b, y: drag(a, b, y, .1), 0)]   # 最靈的排前面
def once(k, side="左"):   # 滑一下，回傳這段時間網頁看到什麼
    name, f, x = WAYS[k % len(WAYS)]; a, b = (x, W * .86) if side == "左" else (W - 1 - x, W * .14); evs(); r = f(a, b, TALL * .42); time.sleep(1.9); return str(evs()) + ((" " + r["error"][:100]) if isinstance(r, dict) and r.get("error") else "")
way = None; evs = lambda: js("return __ev.splice(0).join(' ')", 3)
tries = {}
def slide(side="左", most=5):   # 從螢幕邊緣滑到退了為止。模擬的手指有時不算數，沒反應就換一種滑法，記下每個畫面滑幾次才退
    at = where()
    for n in range(most):
        e = once((way or 0) + n, side)
        if "pop" in e: break
    else: n = -1; print("   滑不動", at, e[:200])
    tries.setdefault(at + ("→" if side == "右" else ""), []).append(n + 1); return n + 1
def learn(who):   # 找出這支模擬手機認得哪一種滑法：真的跳上一頁（popstate）才算，點到畫面不算
    global way
    for k in range(len(WAYS)):
        was = [where(), now.get("deep")]; e = once(k); print(f"   滑法 {WAYS[k][0]} 從 {WAYS[k][2]}：{was} → {[where(), now.get('deep')]}  {e[:170]}")
        if "pop" in e: way = k; return True
    print("  ", who, "找不到認得的滑法"); return False
def calm():   # iPhone 問「要不要用動作感應器」：按允許，不然整個畫面都按不動
    for _ in range(3):
        r = wda(S() + "/alert/text")
        if not isinstance(r, str) or not r: return
        print("   詢問視窗", r[:70].replace("\n", " ")); wda(S() + "/alert/accept", {}); time.sleep(1.2)
def key(): print("   鍵", end=""); press("Back"); time.sleep(1.8)


def where(): return now.get("page", "？") if time.time() - now.get("at", 0) < 1.6 else "沒有畫面"
def until(f, t=25):
    end = time.time() + t
    while time.time() < end:
        v = f()
        if v: return v
        time.sleep(.3)


def step(f, *a):
    try: return f(*a)
    except Exception: print("✗ ✗ ✗ 這一步出錯", f.__name__); traceback.print_exc(limit=3, file=sys.stdout); shot("oops")


def begin(who):
    until(lambda: now.get("hash") == "#" + TRIP[:8] and where().startswith("行程"), 40); time.sleep(3); print("   狀態", {k: now.get(k) for k in ("page", "deep", "len", "app", "w", "h")}); shot(who + "-1")


def walk(who, back, fresh=True):   # 一打開就是行程，還沒碰過畫面；再來是點過之後
    if fresh:
        begin(who); a = [where()]
        for _ in range(3): back(); a.append(where())
        ok(who + "：沒碰過畫面，一次退一層", a[:4] in (["行程＋視窗", "行程", "清單", "清單"], ["行程", "清單", "清單", "清單"]), a + [now.get("deep"), evs()]); shot(who + "-2")
    if where() != "清單": js("history.go(-(history.state?.deep || 0))"); time.sleep(1.5); print("   先回清單", where())
    b = [where()]; tap("測試行程", False); b.append(where().replace("＋視窗", "")); "視窗" in where() and (js("document.querySelector('.dlg-top button').click()"), time.sleep(1)); tap("地圖"); time.sleep(1); b.append(where()); back(); b.append(where()); js("[...document.querySelectorAll('.kit button')].find(b=>b.innerText.includes('看山')).scrollIntoView({block:'center'})"); time.sleep(.6); tap("看山", False); time.sleep(1.5); calm(); b.append(where()); back(); b.append(where()); y = now.get("y"); tap("天氣"); b.append(where()); back(); b.append(where()); ok(who + "：回到行程時還在原來看的地方", abs(now.get("y", -9) - y) < 4, [y, now.get("y")]); back(); b.append(where()); shot(who + "-4")
    ok(who + "：點過畫面後，一層一層退", b == ["清單", "行程", "地圖", "行程", "行程＋整頁", "行程", "天氣", "行程", "清單"], b)
    if back is slide: slide("右"); time.sleep(1); c = [where(), now.get("hash")]; ok(who + "：從右邊滑是下一頁，行程再打開", c[0].startswith("行程"), c); slide(); ok(who + "：再從左邊滑回清單", where() == "清單", where())
    ok(who + "：網頁沒有錯誤", not [e for e in errs if "ntfy" not in e and "Load failed" not in e and "ResizeObserver loop" not in e and not ("Script error" in e and "Safari" in e)], errs[:5]); errs.clear()


FACES = {"地圖": "document.querySelectorAll('nav.tabs button')[1].click()", "地圖，拿掉左邊那條": "document.querySelectorAll('nav.tabs button')[1].click(); setTimeout(()=>document.querySelectorAll('.brim').forEach(x=>x.remove()), 1500)",
         "立體地圖": "document.querySelectorAll('nav.tabs button')[1].click(); setTimeout(()=>[...document.querySelectorAll('.mapbtns button')].at(-1).click(), 1500)", "看山": "[...document.querySelectorAll('.kit button')].find(b=>b.innerText.includes('看山')).click()",
         "騎乘儀表": "[...document.querySelectorAll('.kit button')].find(b=>b.innerText.includes('儀表')).click()", "準備": "document.querySelectorAll('nav.tabs button')[3].click()"}
def faces(who):   # 哪個畫面滑不回去
    if where() == "清單": tap("測試行程", False); time.sleep(1)
    if "視窗" in where(): js("document.querySelector('.dlg-top button').click()"); time.sleep(1)
    for name, code in FACES.items():
        got = []; held = 0
        for i in range(3):
            js(code); time.sleep(4.5 if name == "立體地圖" else 3.2); calm(); i or shot(who + "-" + name); n = 0
            for k in range(4):
                e = once(way + k); held += "被攔" in e
                if "pop" in e: n = k + 1; break
            got.append(n)
            if name == "立體地圖" and not i: print("   立體", js("return [!!document.querySelector('.land'), !!document.querySelector('.leaflet-container')]"))
            if now.get("deep") != 1: js("history.go(1 - history.state.deep)"); time.sleep(1.2)
        print(f"   {who} {name}：滑幾次才退 {got}，手指被畫面攔走 {held} 次"); name.startswith("地圖，") or ok(who + "：" + name + "滑得回去", all(got) and not held, got)


see = lambda: subprocess.run(["xcrun", "simctl", "openurl", ID, SITE + "#" + TRIP])
def boot():   # 剛開機很慢，第一次常常打不開，多開幾次
    for i in range(5):
        see()
        if until(lambda: where() != "沒有畫面", 60): break
        shot("slow")


def safari():
    b = wda(S() + "/elements", {"using": "class name", "value": "XCUIElementTypeButton"}); print("   按鈕", [wda(f"{S()}/element/{list(e.values())[0]}/attribute/label") for e in (b if isinstance(b, list) else [])[:14]])
    walk("Safari 按 ‹", key)


def swipe():   # Safari 從左邊滑：先找出認得的滑法，再重開一次從頭滑
    see(); time.sleep(4); begin("Safari 滑")
    if learn("Safari"): see(); time.sleep(4); walk("Safari 滑", slide); faces("Safari"); print("   每個畫面滑幾次才退", tries); tries.clear()


def desk():   # 加到桌面，再從桌面打開
    see(); time.sleep(5); add = "Add to Home Screen"
    for i in range(3):
        if not find("Share"): tap("More", tries=2, quiet=True); time.sleep(1); shot("menu")
        tap("Share", tries=3)
        if until(lambda: find(add) or find("View More") or find("Copy"), 20): break
    time.sleep(2); shot("share")
    if not find(add): press("View More"); time.sleep(3); shot("more")
    for _ in range(4):
        r = find(add)
        if r and r[0]["y"] < TALL - 40: break
        wda(S() + "/wda/dragfromtoforduration", {"fromX": W / 2, "fromY": TALL * .85, "toX": W / 2, "toY": TALL * .55, "duration": .1}); time.sleep(1.8); shot("scroll")
    press(add); time.sleep(4); shot("add"); until(lambda: press("Add", last=True), 30); time.sleep(4); shot("home"); now.clear()
    if not press("3275"): return ok("桌面上有 3275", False)
    time.sleep(6); shot("app"); ok("從桌面打開是 APP 的樣子（沒有網址列）", until(lambda: now.get("app"), 15), {k: now.get(k) for k in ("app", "w", "h", "hash")})
    if learn("桌面 APP"): walk("桌面 APP 滑", slide, False); faces("桌面 APP"); print("   每個畫面滑幾次才退", tries)


fake(); threading.Thread(target=http.server.ThreadingHTTPServer(("0.0.0.0", 8000), H).serve_forever, daemon=True).start()
r = wda("/session", {"capabilities": {"alwaysMatch": {"shouldWaitForQuiescence": False}}}, 120); sess = r.get("sessionId") or json.load(urllib.request.urlopen(WDA + "/status")).get("sessionId"); print("   連線", str(r)[:300])
wda(S() + "/appium/settings", {"settings": {"waitForIdleTimeout": 0, "animationCoolOffTimeout": 0, "snapshotMaxDepth": 60}}); r = wda(S() + "/window/rect"); W, TALL = r["width"], r["height"]; print("   螢幕", W, TALL)
only = os.path.join(os.path.dirname(os.path.abspath(__file__)), "only.txt"); only = open(only).read().split() if os.path.exists(only) else []   # ios.py push … --only desk
step(boot); [step(f) for f in (safari, swipe, desk) if not only or f.__name__ in only]; print(f"=== iPhone：{good}/{total} 過，{time.time() - T0:.0f} 秒")
