"""測試用的假行程，安卓和 iPhone 的模擬手機共用。不會出現真的行程和代碼。"""
import base64, datetime as dt, json, os, subprocess, sys

TRIP = "ab3275cd.TESTTEST"


def fake():   # 假行程：直線往北，三個停靠點
    for k in ("cryptography", "pillow"):
        r = subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", k], capture_output=True, text=True)
        if r.returncode: print("   裝不起來", k, (r.stdout + r.stderr)[-300:])
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    def ints(vals):
        o = ""
        for v in vals:
            v = v << 1 if v >= 0 else ~(v << 1)
            while v >= 32: o += chr((32 | v & 31) + 63); v >>= 5
            o += chr(v + 63)
        return o
    pts = [(24.15 + i * .01, 120.65) for i in range(31)]; q = [(round(a * 1e5), round(b * 1e5)) for a, b in pts]; line = ints([x for i in range(31) for x in (q[i][0] - (q[i - 1][0] if i else 0), q[i][1] - (q[i - 1][1] if i else 0))]); el = [230 + i * 8 for i in range(31)]
    st = lambda i, t, n, km, **k: {"id": f"s{i}", "t": t, "n": n, "addr": "臺中市測試路1號", "lat": 24.15 + km / 111.32, "lon": 120.65, "county": "臺中市", "km": km, "alt": 230 + round(km * 7), "d": "測試用的停靠點", "clim": {"t": 16, "lo": 11, "hi": 19, "r": 0, "g": 23}, **k}
    day = dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).date().isoformat(); one = {"label": "測試", "title": "測試路線", "route": "起點 → 終點", "roads": ["台1"], "avoid": "tolls", "nav": ["s0", "s1", "s2"], "segs": [{"name": "往北", "route": "台 1", "c": "coast", "stops": [st(0, "00:10", "測試起點", 0, tag="集合"), st(1, "12:00", "測試休息站", 15, tag="休息"), st(2, "23:40", "測試終點", 33, tag="終點")]}], "judge": [], "notes": [], "date": day, "line": line, "el": ints([el[0]] + [el[i] - el[i - 1] for i in range(1, 31)]), "prof": [[i * 1.1, el[i], el[i]] for i in range(31)], "km": 33.4, "max": 470}
    t = {"title": "測試行程", "subtitle": "模擬手機用", "region": "tw", "tz": "Asia/Taipei", "vehicle": "重機", "start": day, "summary": "測試", "discord": "https://discord.gg/tU46T9eZ4", "discordNote": "測試", "days": [one], "rules": [], "lodging": [], "check": [["前一天", ["加油"]]], "built": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"), "id": TRIP[:8]}
    salt, iv = os.urandom(16), os.urandom(12); key = PBKDF2HMAC(hashes.SHA256(), 32, salt, 1000).derive(TRIP[9:].encode()); b = lambda x: base64.b64encode(x).decode(); os.makedirs("site/t", exist_ok=True)
    json.dump({"v": 1, "iter": 1000, "salt": b(salt), "iv": b(iv), "ct": b(AESGCM(key).encrypt(iv, json.dumps(t, ensure_ascii=False).encode(), None))}, open(f"site/t/{TRIP[:8]}.json", "w"))
