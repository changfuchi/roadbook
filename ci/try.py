#!/usr/bin/env python3
"""在模擬手機上真的操作一遍安裝版：權限、記錄、導航、小球、關螢幕、被系統關掉、存檔、相機。截圖和結果放 out/。
用的是假行程（fake.py），不會出現真的行程和代碼。"""
import base64, io, json, math, os, re, shutil, socket, struct, subprocess, sys, threading, time, traceback, urllib.request, xml.etree.ElementTree as ET
from fake import fake, TRIP

API, PK = int(sys.argv[1]), "io.github.changfuchi.rb3275"
ME, SITE = PK + "/.Main", "http://localhost:8000/"
good = total = pics = 0; T0 = time.time()


def ok(name, v, extra=""):
    global good, total
    total += 1; good += bool(v); print(f"{time.time() - T0:5.0f}s", "✓" if v else "✗ ✗ ✗", name, extra if extra != "" else "", flush=True); return v


def adb(*a, t=60, raw=False):
    try: r = subprocess.run(["adb", *a], capture_output=True, timeout=t)
    except subprocess.TimeoutExpired: return b"" if raw else ""
    return r.stdout if raw else (r.stdout + r.stderr).decode("utf-8", "replace").replace("\r", "")


sh = lambda c, t=60: adb("shell", c, t=t)


def shot(name):
    global pics
    pics += 1; b = adb("exec-out", "screencap", "-p", raw=True); f = f"out/{API}-{pics:02d}-{name}"
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(b)).convert("RGB"); im.thumbnail((720, 1600)); im.save(f + ".jpg", quality=84)
    except Exception: open(f + ".png", "wb").write(b)


# ---------- 系統畫面 ----------
def nodes():
    for _ in range(4):
        sh("rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml"); x = sh("cat /sdcard/u.xml")
        try: return [n for n in ET.fromstring(x[x.index("<?xml"):]).iter("node")]
        except (ValueError, ET.ParseError): time.sleep(1)
    return []


def mid(n): a = [int(v) for v in re.findall(r"\d+", n.get("bounds"))]; return (a[0] + a[2]) // 2, (a[1] + a[3]) // 2
def seek(pat, key=("text", "content-desc", "resource-id")): return next((n for n in nodes() if any(re.search(pat, n.get(k) or "") for k in key)), None)


def tap(pat, wait=1.2, tries=6):
    for _ in range(tries):
        n = seek(pat)
        if n is not None: x, y = mid(n); sh(f"input tap {x} {y}"); time.sleep(wait); return True
        time.sleep(1)
    print("   找不到", pat, "｜畫面上有", [n.get("text") or n.get("content-desc") for n in nodes() if n.get("text") or n.get("content-desc")][:14]); return False


def top(): return (re.findall(r"topResumedActivity=.*? ([\w.]+/[\w.]+)", sh("dumpsys activity activities")) or ["?"])[0]
def ball():   # 小球的位置
    s = sh("dumpsys window windows")
    for b in s.split("Window #")[1:]:
        if re.match(r"\d+ Window\{\w+ u0 3275\}", b):
            f = re.search(r"(?:frame|mFrame)=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]", b)
            if f and "isVisible=true" in b or f and "isOnScreen=true" in b: return tuple(map(int, f.groups()))
    return None


def ring():   # 真的畫在螢幕上的小球外圈是什麼顏色：紅＝記錄中、黃＝暫停、白＝只看時速
    b = ball()
    if not b: return "沒有球"
    r = adb("exec-out", "screencap", raw=True); w, h = struct.unpack("<II", r[:8]); at = len(r) - w * h * 4; half = (b[2] - b[0]) / 2; x, y = round(b[0] + half - half * .807), (b[1] + b[3]) // 2
    if not (0 <= x < w and 0 <= y < h): return f"在畫面外 {b}"
    R, G, B = r[at + (y * w + x) * 4:][:3]; return "紅" if R > 190 and G < 90 and B < 90 else "黃" if R > 220 and 160 < G < 225 and B < 120 else "白" if min(R, G, B) > 235 else f"看不出來 {R, G, B} {b}"


def look(name, want, t=8):   # 等小球變成那個顏色，寫下花了多久
    a = time.time(); v = until(lambda: ring() == want, t, .2); return ok(name, v, f"{time.time() - a:.1f} 秒" if v else ring())


def until(f, t=20, gap=.7):
    end = time.time() + t
    while time.time() < end:
        v = f()
        if v is not None and v is not False and v != 0 and v != "" and v != []: return v
        time.sleep(gap)
    return f()


# ---------- 網頁 ----------
class Web:
    def __init__(s, who=PK, sock="webview_devtools_remote_{}"): s.s = None; s.errs = []; s.who, s.sock = who, sock; s.join()
    def join(s, t=60):
        end = time.time() + t
        while time.time() < end:
            try:
                pid = sh(f"pidof {s.who}").split()[0]; adb("forward", "tcp:9333", "localabstract:" + s.sock.format(pid))
                l = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json", timeout=8)); p = next(x for x in l if x["type"] == "page" and (s.who == PK or "localhost" in x["url"])); path = p["webSocketDebuggerUrl"].split("9333", 1)[1]
                s.s = socket.create_connection(("127.0.0.1", 9333), 30); s.s.settimeout(45); k = base64.b64encode(os.urandom(16)).decode()
                s.s.sendall(f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1:9333\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {k}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode()); b = b""
                while b"\r\n\r\n" not in b: b += s.s.recv(1)
                s.n = 0; s("Runtime.enable"); s("Page.enable"); return True
            except Exception as e:
                last = e; time.sleep(1.5)
                if s.who == PK and not sh(f"pidof {PK}").strip(): print("   3275 不見了，重開"); sh(f"am start -n {ME}"); time.sleep(4)
        print("   連不上網頁", repr(last)); return False
    def _read(s, n):
        b = b""
        while len(b) < n:
            c = s.s.recv(n - len(b))
            if not c: raise ConnectionError
            b += c
        return b
    def _msg(s):
        out = b""
        while True:
            a, l = s._read(2); n = l & 127; n = struct.unpack(">H", s._read(2))[0] if n == 126 else struct.unpack(">Q", s._read(8))[0] if n == 127 else n; d = s._read(n)
            if a & 15 in (9, 10): continue
            out += d
            if a & 128: return json.loads(out)
    def __call__(s, m, **p):
        s.n += 1; i = s.n; d = json.dumps({"id": i, "method": m, "params": p}).encode(); k = os.urandom(4); L = len(d)
        s.s.sendall(bytes([129]) + (bytes([128 | L]) if L < 126 else bytes([254]) + struct.pack(">H", L) if L < 65536 else bytes([255]) + struct.pack(">Q", L)) + k + bytes(c ^ k[j & 3] for j, c in enumerate(d)))
        while True:
            r = s._msg()
            if r.get("id") == i:
                if "error" in r: raise RuntimeError(m + " " + str(r["error"]))
                return r["result"]
            q = r.get("params", {})
            if r.get("method") == "Runtime.exceptionThrown": e = q["exceptionDetails"]; s.errs.append((e.get("exception") or {}).get("description", e.get("text")))
            elif r.get("method") == "Runtime.consoleAPICalled" and q["type"] == "error": s.errs.append(" ".join(str(a.get("value", a.get("description"))) for a in q["args"]))
    def js(s, code, again=True, touch=True):   # touch：瀏覽器會當成使用者碰過畫面
        try: r = s("Runtime.evaluate", expression=f"(async()=>{{{code}}})()", awaitPromise=True, returnByValue=True, userGesture=touch)
        except (ConnectionError, OSError):
            if not again: raise
            s.join(); return s.js(code, False, touch)
        if "exceptionDetails" in r: raise RuntimeError(str((r["exceptionDetails"].get("exception") or {}).get("description"))[:300])
        return r["result"].get("value")
    def tap(s, sel, word=None, wait=1.0, tries=12):   # 真的手指點
        for _ in range(tries):
            q = s.js(f"for(const e of [...document.querySelectorAll({json.dumps(sel)})].filter(e=>e.offsetParent&&({json.dumps(word)}==null||e.innerText.replace(/\\s/g,'').includes({json.dumps(word)})))){{ if(!e.closest('.full,.dlg-top')) e.scrollIntoView({{block:'center'}}); await new Promise(r=>setTimeout(r,250)); const b=e.getBoundingClientRect(), x=b.x+b.width/2, y=b.y+b.height/2, t=document.elementFromPoint(x,y); if(t&&(e.contains(t)||t.contains(e))) return [x,y]; }} return null")
            if q: s("Input.dispatchTouchEvent", type="touchStart", touchPoints=[{"x": q[0], "y": q[1]}]); time.sleep(.06); s("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[]); time.sleep(wait); return True
            time.sleep(.7)
        print("   網頁上找不到", sel, word); return False
    text = lambda s, sel: s.js(f"return document.querySelector({json.dumps(sel)})?.innerText ?? ''")
    def load(s): s.js("window.E = await import('/js/more/trail.js'); window.N = await import('/js/native.js'); window.K = await import('/js/links.js')")
    def me(s): return s.js("const m=(window.E ??= await import('/js/more/trail.js')).state(); return m && {km:m.km, gap:m.gap, v:m.v, top:m.top.v*3.6, alt:m.alt, n:m.n, shots:m.shots, paused:m.paused}")


# ---------- 騎車：每秒餵一個定位 ----------
class Ride(threading.Thread):
    def __init__(s): super().__init__(daemon=True); s.la, s.lo, s.km, s.v, s.t = 24.1500, 120.6500, 0.0, 0, 0; s.start()
    def run(s):
        due = time.time()
        while True:
            now = time.time(); step = s.v / 3600 * min(3, now - due + 1) if s.v else 0; due = now + 1; a = math.sin(s.t / 9) * .5; s.t += 1; s.la += step * math.cos(a) / 111.32; s.lo += step * math.sin(a) / 101.5; s.km += step
            adb("emu", "geo", "fix", f"{s.lo:.6f}", f"{s.la:.6f}", str(230 + round(s.km * 20)), "10", str(round(s.v / 1.852, 1))); time.sleep(max(0, due - time.time()))


def step(f):
    try: f()
    except Exception: print("✗ ✗ ✗ 這一步出錯", f.__name__); traceback.print_exc(limit=3, file=sys.stdout); shot("oops-" + f.__name__)


go = lambda *a: sh(" ".join(["am start -W -n", ME, *a])); home = lambda: (sh("input keyevent 3"), time.sleep(1.5))
serving = lambda: re.search(r"isForeground=true", sh(f"dumpsys activity services {PK}"))
NAV = 'a[href*="/maps/dir/"]'
fake(); web = None; ride = Ride()
print("手機", sh("getprop ro.build.version.release").strip(), "WebView", (re.findall(r"versionName=(\S+)", sh("dumpsys package com.google.android.webview")) or ["?"])[0], "地圖", "有" if "maps" in sh("pm list packages com.google.android.apps.maps") else "沒有", sh("wm size").strip(), sh("getprop persist.sys.locale").strip())
def setup():   # 等系統穩定才裝，太早裝或太早給權限會被系統重啟洗掉
    adb("reverse", "tcp:8000", "tcp:8000"); print(adb("install", "-r", "out/test.apk", t=180).strip())
    for k in ("window_animation_scale", "transition_animation_scale"): sh(f"settings put global {k} 0")
    for k in ("ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "POST_NOTIFICATIONS"): sh(f"pm grant com.google.android.apps.maps android.permission.{k}")   # 地圖跳出權限視窗時，系統會先藏起小球


def first():
    global web
    sh("input keyevent 224; wm dismiss-keyguard")
    for k in range(3):   # 剛開機改語言，桌面會重來一次，可能把剛打開的 APP 蓋掉
        print("   打開", go("--es", "site", "http://localhost:8009/").split("\n")[1:4]); v = until(lambda: seek("再試一次"), 12)
        if v is not None: break
        print("   第", k + 1, "次沒看到，最上面是", top())
    shot("no-net"); ok("沒網路時有中文說明", v is not None); sh(f"am force-stop {PK}")
    go("--es", "site", SITE); web = Web(); until(lambda: web.js("return !!document.querySelector('.home')"), 40); web.load(); ok("網頁認得安裝版", web.js("return N.on")); print("   狀態", web.js("return Rb3275.state()")); time.sleep(3); shot("home")
    go("--es", "open", TRIP); ok("用代碼打開行程", until(lambda: "測試行程" in web.js("return document.title"), 20)); time.sleep(2); shot("trip-first")
    if web.js("return !!document.querySelector('.dlg')"): web.tap(".dlg-top button")


def record():
    web.tap(".recsw", wait=2); shot("ask-gps"); ok("跳出定位權限", tap("permission_allow_foreground_only_button")); time.sleep(1.5); shot("ask-note")
    if API >= 33: ok("跳出通知權限", tap("permission_allow_button$"))
    time.sleep(1.5); shot("guide"); ok("說明有小球", "縮成一顆球" in web.text(".dlg")); web.tap(".dlg .solid", "知道了"); ok("背景服務開著", serving()); ride.v = 60; time.sleep(24); m = web.me(); print("   ", m, "騎了", round(ride.km, 2)); ok("前景有在記", m and m["km"] > .25); ok("時速對", m and 50 < (m["v"] or 0) * 3.6 < 70); shot("recording")


def overlay():
    web.js("document.querySelector('.dlg')&&0"); web.tap(NAV, wait=1.5); shot("gate"); ok("沒權限先說明", "讓小球浮在導航上面" in web.text(".dlg")); web.tap(".dlg button", "去打開", wait=3); shot("overlay-list")
    for _ in range(12):
        if seek("^3275$") is not None: break
        sh("input swipe 540 1700 540 700 250"); time.sleep(.8)
    if seek("^允許.{4,}") is None: tap("^3275$", 2)
    shot("overlay-switch"); print("   字", [n.get("text") for n in nodes() if n.get("text")][:12]); tap("^允許.{4,}", 1.5); y = "allow" in sh(f"appops get {PK} SYSTEM_ALERT_WINDOW"); ok("權限打開了", y); shot("overlay-on")
    if not y: sh(f"appops set {PK} SYSTEM_ALERT_WINDOW allow")
    for _ in range(4):
        if PK not in top() and "settings" in top().lower(): sh("input keyevent 4"); time.sleep(1.5)
    until(lambda: ball(), 15); time.sleep(5); print("   最上面", top(), "球", ball()); ok("離開 3275 去地圖", PK not in top()); look("小球出現，紅圈", "紅"); shot("ball-maps")
    if "maps" in top():   # 地圖第一次打開的歡迎畫面
        for w in ("跳過|SKIP|Skip|略過", "知道了|Got it|GOT IT", "關閉|CLOSE|Close"):
            if seek(w) is not None: tap(w, 2, 1)
        time.sleep(3); look("蓋在地圖上面", "紅"); shot("ball-maps2")


def drag():
    b = ball()
    if not b: return ok("有小球可以拖", False)
    x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2; sh(f"input motionevent DOWN {x} {y}"); [sh(f"input motionevent MOVE {x - i * 90} {y + i * 70}") for i in range(1, 6)]; time.sleep(.4); shot("ball-drag"); sh(f"input motionevent UP {x - 450} {y + 350}"); time.sleep(1); c = ball(); print("   ", b, "→", c); ok("拖得動，放手靠邊", c and c[1] > b[1] + 200 and c[0] in (0, b[0]))
    x, y = (c[0] + c[2]) // 2, (c[1] + c[3]) // 2; sh(f"input swipe {x} {y} 150 900 700"); time.sleep(1.2); c = ball(); ok("拖到左邊就靠左", c and c[0] == 0, c); look("左邊也看得到", "紅"); shot("ball-left")


def dark_screen():
    k = web.me()["km"]; a = ride.km; sh("input keyevent 223"); time.sleep(1); print("   螢幕", re.findall(r"mWakefulness=\w+", sh("dumpsys power"))[:1]); time.sleep(26); ok("關螢幕時服務還在", serving()); sh("input keyevent 224"); time.sleep(1); sh("wm dismiss-keyguard"); time.sleep(2); look("開螢幕小球回來", "紅", 12); b = ball(); shot("ball-after-dark"); m = web.me(); d = ride.km - a; print("   關螢幕前", round(k, 2), "後", m, "這段騎了", round(d, 2)); ok("關螢幕也有記", m["km"] - k > d * .6 and m["gap"] == 0)
    if not b: return ok("點小球回到 3275", False)
    x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2; sh(f"input tap {x} {y}"); ok("點小球回到 3275", until(lambda: PK in top(), 8)); time.sleep(2.5); ok("直接是大畫面", web.js("return !!document.querySelector('.logs')")); ok("小球收起來", not ball()); print("   ", web.text(".lgflag")); shot("back-big"); m = web.me(); print("   總共", m, "騎了", round(ride.km, 2)); ok("里程對得上", abs(m["km"] - ride.km) < ride.km * .15 + .05)


def killed():
    pid = sh(f"pidof {PK}").split()[0]; k = web.me()["km"]; home(); a = ride.km; time.sleep(8); print("   ", sh(f"run-as {PK} kill -9 {pid}").strip()); time.sleep(12); new = sh(f"pidof {PK}").strip(); print("   原本", pid, "現在", new or "沒有", "服務", bool(serving())); note = sh("dumpsys notification --noredact"); print("   通知", re.findall(r"android\.title=String \(([^)]*)\)", note)[:6]); shot("killed"); time.sleep(6)
    go("--ez", "ball", "true"); web.join(); until(lambda: web.js("return !!document.querySelector('.home,.top')"), 30); web.load(); m = until(web.me, 15); d = ride.km - a; print("   關掉前", round(k, 2), "現在", m, "這段騎了", round(d, 2)); ok("重開後接著記", m and m["km"] >= k); time.sleep(8); m2 = web.me(); ok("繼續增加", m2["km"] > m["km"] + .05, [m["km"], m2["km"], m2["gap"]]); shot("resumed")


def pause():
    if not web.js("return !!document.querySelector('.logs')"): web.tap(".recchip", wait=2)
    web.tap(".lgbar .hold", wait=1.2); ok("暫停", web.me()["paused"]); home(); look("暫停的小球是黃的", "黃"); shot("ball-paused"); go(); time.sleep(1.5); web.tap(".lgbar .goon", wait=1); home(); look("繼續後變紅", "紅"); b = ball(); shot("ball-home")
    if b: x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2; W, H = map(int, re.findall(r"\d+", sh("wm size"))[-2:]); sh(f"input motionevent DOWN {x} {y}"); [sh(f"input motionevent MOVE {x + (W // 2 - x) * i // 5} {y + (H - 260 - y) * i // 5}") for i in range(1, 6)]; time.sleep(.5); shot("ball-drop"); sh(f"input motionevent UP {W // 2} {H - 260}"); time.sleep(1); ok("拖到 ✕ 就收起來", not ball()); shot("ball-gone"); ok("收起來還在記", serving())
    sh("cmd statusbar expand-notifications"); time.sleep(2); shot("notification"); print("   通知", [n.get("text") for n in nodes() if re.search("記錄|3275", n.get("text") or "")]); ok("通知點得回來", tap("正在記錄路線", 2)); ok("回到 3275", until(lambda: PK in top(), 8))


def camera():
    until(lambda: web.js("return !document.hidden"), 5); time.sleep(1); web.tap(".lgbar button, .recacts button", "拍照", wait=3); shot("ask-cam"); tap("permission_allow_foreground_only_button", 3, 3); v = until(lambda: web.js("const v=document.querySelector('.cam video'); return v&&v.videoWidth"), 12); ok("鏡頭有畫面", v, v); a = time.time(); web.tap(".shot", wait=.5); v = until(lambda: web.me()["shots"] == 1, 25); ok("拍得下來", v, f"{time.time() - a:.1f} 秒 " + web.text(".camtip")); shot("camera"); web.tap(".cam .fx", wait=1)


def finish():
    ride.v = 0; time.sleep(3)
    if web.js("return !!document.querySelector('.logs')"): web.tap(".lgbar .hold", wait=1); web.tap(".lgbar .over", wait=1.5)
    else: web.tap(".recsw", wait=1.5)
    web.tap(".dlg button", "結束", wait=4); ok("總結頁有地圖", web.js("return !document.querySelector('.nomap')&&!!document.querySelector('.full .leaflet-container')")); shot("summary"); r = web.js("const l=E.list(); return l.length ? [l[0].km, l[0].top, l[0].n] : null"); print("   存好的", r, "騎了", round(ride.km, 2)); ok("存好了", r and abs(r[0] - ride.km) < ride.km * .25); ok("服務關了", not until(lambda: not serving(), 6) is False and not serving())
    for _ in range(4):
        if web.js("return !!document.querySelector('.full')"): web.tap(".full .fx", wait=1)


def only_nav():
    web.tap(NAV, wait=1.5); shot("nav-ask"); ok("沒在記錄會先問", "要順便記錄" in web.text(".dlg")); ride.v = 45; web.tap(".dlg button", "只要導航", wait=5); look("只導航的小球是白的", "白"); time.sleep(3); shot("ball-nav"); go(); time.sleep(2); ok("回來就收起來", not ball()); ok("回來服務就停", until(lambda: not serving(), 6))


def files():
    ride.v = 0; web.js("K.download('測試.gpx','<gpx/>','application/gpx+xml')"); time.sleep(2); l = sh("ls -la /sdcard/Download"); ok("存得到下載資料夾", "測試.gpx" in l, l.strip()[-90:]); web.js("navigator.share({files:[new File([new Uint8Array(3e6)],'影片.mp4',{type:'video/mp4'})],text:'看'})"); time.sleep(3); shot("share"); print("   分享", top()); ok("跳出分享", PK not in top() or "resolver" in top().lower() or "chooser" in top().lower()); sh("input keyevent 4"); time.sleep(1.5)
    r = web.js("return await Promise.race([new Promise(ok=>{const u=new SpeechSynthesisUtterance('下一站，測試休息站'); u.onend=()=>ok('說完了'); speechSynthesis.speak(u)}), new Promise(ok=>setTimeout(ok,15000,'沒有回應'))])"); print("   說話", r); web.js("window.__ear=[]; const r=new webkitSpeechRecognition(); r.onstart=()=>__ear.push('start'); r.onerror=e=>__ear.push(e.error); r.onend=()=>__ear.push('end'); r.start()"); time.sleep(2); shot("ask-mic"); tap("permission_allow_foreground_only_button", 3, 2); time.sleep(5); print("   聽寫", web.js("return __ear"))
    web.tap(".tabs button", "準備", wait=1.5); shot("prep"); web.tap('a[href*="discord.gg"]', wait=4); print("   外部連結開在", top()); ok("外部連結到外面開", PK not in top()); go(); time.sleep(1.5); ok("3275 沒有跑掉", "測試行程" in web.js("return document.title"))


def looks():
    web.tap(".tabs button", "行程", wait=1); sh("cmd uimode night yes"); time.sleep(3); shot("dark"); ok("深色", web.js("return matchMedia('(prefers-color-scheme: dark)').matches")); sh("cmd uimode night no"); sh("wm user-rotation lock 1"); time.sleep(3); shot("land"); ok("橫放", web.js("return innerWidth > innerHeight")); web.tap(".recsw", wait=2); web.tap(".dlg button", "知道了", tries=2); ride.v = 50; home(); time.sleep(4); print("   橫的", ball()); look("橫放也看得到", "紅"); shot("ball-land"); sh("wm user-rotation lock 0"); time.sleep(4); print("   直的", ball()); look("轉回直的還在", "紅"); shot("ball-port"); go(); time.sleep(1.5)
    web.js("(await import('/js/native.js')).settings()"); time.sleep(1.2); shot("settings"); web.tap(".balls button", "大", wait=.6); web.tap(".dlg-top button"); home(); time.sleep(2.5); print("   大的", ball()); shot("ball-big"); go(); time.sleep(1.5); web.js("await (window.E ??= await import('/js/more/trail.js')).stop()"); ride.v = 0


def gift():
    bag = json.dumps({"v": 1, "trips": [TRIP.split(".")], "look": {"pet": "cat", "bike": "cruiser", "paint": "blue"}, "name": "測試", "checks": {}, "stamps": {}}); web.js("localStorage.clear()"); sh(f"am force-stop {PK}"); adb("shell", f"am start -W -n {ME} --es move '{bag}'"); web.join(); until(lambda: web.js("return !!document.querySelector('.dlg')"), 20); shot("gift"); ok("問要不要搬進來", "1 個行程" in web.text(".dlg")); web.tap(".dlg button", "搬進來", wait=6); web.join(); ok("搬好了", web.js("return Object.keys(JSON.parse(localStorage['rb.trips']||'{}')).length") == 1); shot("moved")
    sh(f'am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "https://changfuchi.github.io/roadbook/?openExternalBrowser=1#{TRIP}" -p {PK}'); ok("點行程連結會開", until(lambda: "測試行程" in web.js("return document.title"), 15))


def version(): return int((re.findall(r"versionCode=(\d+)", sh(f"dumpsys package {PK}")) or [0])[0])


def serve(n):   # 把第 n 版放上假的網站：安裝檔換成新的，網頁說的版本號也跟著改
    s = open("site/js/native.js", encoding="utf-8").read(); s, k = re.subn(r"export const NEW = \d+;", f"export const NEW = {n};", s, count=1); assert k; open("site/js/native.js", "w", encoding="utf-8").write(s)
    w = open("site/sw.js", encoding="utf-8").read(); w, k = re.subn(r"const VERSION = '[^']*'", f"const VERSION = 't{n}'", w, count=1); assert k; open("site/sw.js", "w", encoding="utf-8").write(w)   # 網頁也換新版，手機才會重抓
    if os.path.exists("site/3275.apk") and not os.path.exists("build/real.apk"): os.replace("site/3275.apk", "build/real.apk")
    src = f"build/n{n - NOW}.apk"; os.path.exists(src) and shutil.copy(src, "site/3275.apk")


def newer(n):   # 重開 3275，等網頁的新版抓好，再像使用者一樣按「更新」重新載入
    serve(n); sh(f"am force-stop {PK}"); go("--es", "site", SITE); web.join(); got = until(lambda: web.js(f"return (await caches.keys()).join() === (await caches.keys()).filter(k => !/^shell-/.test(k) || k === 'shell-t{n}').join() && !!(await caches.has('shell-t{n}'))"), 45, 1.5); print("   網頁新版抓好", bool(got)); web.js("setTimeout(() => location.reload(), 60); return 1"); time.sleep(3); web.join()


def kept(): ok("資料還在", until(lambda: web.js("return location.origin") in SITE and web.js("return localStorage.getItem('keepme')") == "1", 15), web.js("return [location.origin, localStorage.getItem('keepme')]"))


def update():   # 安裝檔自動更新：第一次要准許，之後記錄中不換、沒人在用才自己換，資料都留著
    global NOW
    NOW = version(); print("   現在第", NOW, "版"); sh(f"appops set {PK} SYSTEM_ALERT_WINDOW allow")
    for k in ("ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "POST_NOTIFICATIONS"): sh(f"pm grant {PK} android.permission.{k}")
    go(); web.join(); time.sleep(3); web.js("await (window.E ??= await import('/js/more/trail.js')).stop(); localStorage.setItem('keepme','1')"); time.sleep(7); newer(NOW + 1)   # 網頁存的東西幾秒後才真的寫進手機，太快關掉會不見
    t = until(lambda: "有新的" in web.js("return document.getElementById('toast').innerText"), 25); shot("upd-toast"); ok("有新版會提醒", t, web.js("return document.getElementById('toast').innerText"))
    web.tap("#toast button", wait=1.5); shot("upd-why"); ok("先說明為什麼要准許", "自動更新" in web.text(".dlg")); web.tap(".dlg button", "去打開", wait=3); shot("upd-allow"); print("   字", [n.get("text") for n in nodes() if n.get("text")][:8]); tap("^允許這個來源", 1.5)
    y = "allow" in sh(f"appops get {PK} REQUEST_INSTALL_PACKAGES"); ok("准許了", y); shot("upd-allowed")
    if not y: sh(f"appops set {PK} REQUEST_INSTALL_PACKAGES allow")
    sh("input keyevent 4"); a = time.time(); v = until(lambda: version() == NOW + 1, 60, 1); ok("自己裝好新版", v, f"{time.time() - a:.0f} 秒，現在第 {version()} 版，最上面 {top()}"); shot("upd-done")
    ok("自己重開回來", until(lambda: PK in top(), 15)); time.sleep(3); shot("upd-back"); go("--es", "site", SITE); web.join(); kept(); ok("說更新好了", until(lambda: "更新到第" in web.js("return document.getElementById('toast').innerText"), 12) or web.js("return JSON.parse(localStorage.getItem('rb.apk'))") == NOW + 1)
    # 第二次：准許過了，抓好等沒人在用才換
    newer(NOW + 2); job = lambda: re.search(r"JOB #\S+/32", sh(f"dumpsys jobscheduler {PK}")); ok("抓好排進等候", until(job, 40, 1.5)); print("   ", sh(f"run-as {PK} cat shared_prefs/s.xml | grep -i up").strip()[:300]); run = lambda: sh(f"cmd jobscheduler run -f {PK} 32").strip()
    time.sleep(2); run(); time.sleep(6); ok("開著的時候不換", version() == NOW + 1 and bool(job()))
    if not serving(): web.tap(".recsw", wait=2.5); shot("upd-start"); print("   視窗", web.text(".dlg")[:60]); web.tap(".dlg button", "知道了", tries=3); until(serving, 10)
    print("   記錄中", bool(serving())); home(); time.sleep(2); run(); time.sleep(6); ok("記錄中不換", version() == NOW + 1 and bool(serving())); shot("upd-rec"); go(); time.sleep(1.5); web.js("await (window.E ??= await import('/js/more/trail.js')).stop()"); until(lambda: not serving(), 8); home(); time.sleep(3)
    if not job(): print("   等候不見了")
    print("   ", run()); a = time.time(); v = until(lambda: version() == NOW + 2, 45, 1); ok("沒人在用就自己換好", v, f"{time.time() - a:.0f} 秒，現在第 {version()} 版"); ok("沒有突然跳出來", PK not in top(), top()); shot("upd-quiet"); go("--es", "site", SITE); web.join(); kept(); web.js("localStorage.removeItem('keepme')")
    if os.path.exists("build/real.apk"): os.replace("build/real.apk", "site/3275.apk")


# ---------- 上一頁：返回鍵、從螢幕兩邊撥，一次退一層，全部退完才回桌面 ----------
PAGE = "const q=x=>!!document.querySelector(x), t=document.querySelector('nav.tabs [aria-selected=true]'); return (q('.home')?'清單':q('.tally')?'已完成':t?t.innerText.trim():'？')+(q('.dlg')?'＋視窗':'')+(q('.full')?'＋整頁':'')"
key = lambda: (sh("input keyevent 4"), time.sleep(1.5))
def edge(side): W, H = (int(v) for v in re.findall(r"\d+", sh("wm size"))[-2:]); x = 1 if side == "左" else W - 2; sh(f"input swipe {x} {H * 45 // 100} {W // 2} {H * 45 // 100} 160"); time.sleep(1.8)
def where(who=PK): return web.js(PAGE, touch=False) if who in top() else "桌面"


def moved(f, who=PK):   # 做一個動作，等畫面真的變了再往下（模擬機有時要好幾秒才反應）
    was = where(who); f(); return until(lambda: (lambda x: x != was and x)(where(who)), 9, .4) or was


def untouched(name, who=PK):   # 打開行程後完全不碰畫面，直接按返回
    until(lambda: "測試行程" in web.js("return document.title", touch=False), 40); time.sleep(3); a = [where(who)]
    while a[-1] != "桌面" and len(a) < 6: a.append(moved(key, who))
    ok(name, a[-3:] == ["行程", "清單", "桌面"] and len(a) < 5, a)


def walk(name, how, who=PK, start=None):
    (start or go)(); time.sleep(2.5); a = [where(who)]
    if a[0].startswith("清單"): web.tap(".home .trip"); time.sleep(1.5)
    if "視窗" in where(who): web.tap(".dlg-top button")
    web.tap("nav.tabs button", "地圖", 1.5); a.append(where(who)); web.tap("nav.tabs button", "行程"); web.tap(".kit button", "看山", 2.5); a.append(where(who)); a.append(moved(how[0], who)); web.tap("nav.tabs button", "地圖", 1.5)
    for f in how: a.append(moved(f, who))
    ok(name, a[-5:] == ["行程＋整頁", "行程", "行程", "清單", "桌面"], a)


def back():
    global web
    sh(f"am force-stop {PK}; pm clear {PK}"); go("--es", "site", SITE, "--es", "open", TRIP); web = Web(); untouched("安裝版：沒碰過畫面，返回鍵一次退一層"); shot("back-1")
    walk("安裝版：返回鍵", [key] * 3); shot("back-2")
    go(); time.sleep(2.5); w = where(); web.tap(".home .trip") if w.startswith("清單") else None; time.sleep(2); web.tap(".dlg-top button") if "視窗" in where() else None; web.tap("nav.tabs button", "地圖", 2)
    busy = lambda ms: (web.js(f"setTimeout(() => {{ const t = Date.now(); while (Date.now() - t < {ms}); }}, 60)", touch=False), time.sleep(.4)); a = [where()]; busy(3000); sh("input keyevent 4"); time.sleep(1.6); b = PK in top(); time.sleep(4); a.append(where()); ok("網頁正在忙：等它，只退一層，不會跳到桌面", b and a == ["地圖", "行程"], [b, *a])
    busy(14000); sh("input keyevent 4"); time.sleep(6); b = PK in top(); sh("input keyevent 4"); time.sleep(1.5); ok("網頁當掉：再按一次出得去", b and PK not in top(), b); time.sleep(8); print("   手勢", sh("cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural").strip()); time.sleep(7); print("   導覽方式", sh("settings get secure navigation_mode").strip())
    walk("安裝版：從左邊、右邊撥", [lambda: edge("左"), lambda: edge("右"), lambda: edge("左")]); shot("back-3")


def chrome():   # 沒裝安裝版、用瀏覽器開的人
    global web
    C = "com.android.chrome"; v = (re.findall(r"versionName=(\S+)", sh(f"dumpsys package {C}")) or [""])[0]; print("   Chrome", v or "沒有")
    if not v: return
    adb("shell", "echo 'chrome --disable-fre --no-default-browser-check --no-first-run --disable-notifications' > /data/local/tmp/chrome-command-line"); sh(f"am set-debug-app --persistent {C}; am force-stop {C}; pm clear {C}"); old = web
    see = lambda *a: sh(f"am start -W -a android.intent.action.VIEW -d '{SITE}#{TRIP}' {C}"); see(); time.sleep(8); shot("chrome-0"); web = Web(C, "chrome_devtools_remote")
    untouched(f"Chrome {v}：沒碰過畫面，返回鍵一次退一層", C); shot("chrome-1"); see(); time.sleep(5); web = Web(C, "chrome_devtools_remote"); walk(f"Chrome {v}：返回鍵", [key] * 3, C, lambda: None); shot("chrome-2"); web = old


def signed():   # 真正給人下載的那個檔：裝得起來、打得開、連得到網站
    if not os.path.exists("site/3275.apk"): return print("   還沒有簽好的檔")
    adb("uninstall", PK); first = lambda: re.findall(r"firstInstallTime=(.+)", sh(f"dumpsys package {PK}"))[:1]
    try:   # 已經裝了第 1 版的人，直接點新的安裝檔蓋上去：要裝得進去，而且是同一個，不是刪掉重裝
        urllib.request.urlretrieve("https://raw.githubusercontent.com/changfuchi/roadbook/1b4fa1e/3275.apk", "build/v1.apk"); a = adb("install", "build/v1.apk", t=120); v1, t1 = version(), first(); go(); time.sleep(6); home(); b = adb("install", "-r", "site/3275.apk", t=120); ok("第 1 版可以直接蓋裝成新版", "Success" in a and "Success" in b and v1 == 1 and version() > 1 and first() == t1, f"{v1} → {version()}，{t1} {first()} {b[-60:].strip()}"); go(); ok("蓋裝後打得開", until(lambda: seek("加入行程"), 45, 2) is not None); shot("over"); adb("uninstall", PK)
    except OSError as e: print("   抓不到第 1 版", e)
    r = adb("install", "site/3275.apk", t=120).strip(); ok("簽好的檔裝得起來", "Success" in r, r[-90:]); go(); ok("打得開，連得到網站", until(lambda: seek("加入行程"), 45, 2) is not None); time.sleep(3); shot("signed"); ok("不是測試版", "DEBUGGABLE" not in sh(f"dumpsys package {PK} | grep -i flags"))


def calm(t=150):   # 剛開機時 Google Play 服務會自己更新，它重啟時系統會把正在用它的程式一起關掉：等它停下來再開始
    old, a = None, time.time(); b = a
    while time.time() - b < t and time.time() - a < 45:
        p = sh("pidof com.google.android.gms.persistent").strip()
        if p != old: old, a = p, time.time()
        time.sleep(3)
    print("   Google Play 服務", old or "沒有", f"等了 {time.time() - b:.0f} 秒")


os.makedirs("build/site0/js", exist_ok=True)
for f in ("sw.js", "js/native.js", "3275.apk"):   # 上一支手機測更新時改過假的網站，先還原
    a, b = f"site/{f}", f"build/site0/{f}"
    if os.path.exists(b): shutil.copy(b, a)
    elif os.path.exists(a): shutil.copy(a, b)
calm(); setup()
ONLY = open("ci/only.txt").read().split(",") if os.path.exists("ci/only.txt") else []
for f in (first, record, overlay, drag, dark_screen, killed, pause, camera, finish, only_nav, files, looks, gift, update, back, chrome, signed):
    if not ONLY or f.__name__ in ONLY: step(f)
crash = [l for l in adb("logcat", "-d", "-b", "crash", t=60).splitlines() if PK in l or "Process:" in l]; ok("沒有閃退", not [l for l in crash if PK in l], crash[:6])
e = [x for x in (web.errs if web else []) if "ntfy" not in x and "ERR_" not in x and "Failed to load" not in x]; ok("網頁沒有錯誤", not e, e[:6]); print(f"=== API {API}：{good}/{total} 過，{time.time() - T0:.0f} 秒")
