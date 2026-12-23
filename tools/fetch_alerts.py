# -*- coding: utf-8 -*-
"""抓全國示警（國家災害防救科技中心），整理成手機可以直接讀的小檔案。

那個網站不允許網頁直接讀取，所以由 GitHub Actions 定時代抓，放在 data 分支。
用法：python fetch_alerts.py alerts.json
"""
import datetime as dt, html, json, re, ssl, sys, urllib.request
from pathlib import Path

URL = "https://alerts.ncdr.nat.gov.tw/JSONAtomFeed.ashx"
TZ = dt.timezone(dt.timedelta(hours=8))
SKIP = {"水庫放流", "停水", "電力中斷", "市話通訊中斷", "行動電話中斷", "國際旅遊疫情", "傳染病", "空氣品質", "枯旱", "急門診通報"}
PLACE = {"道路封閉", "地震", "淹水", "淹水感測", "土石流", "高速道路事件"}   # 每則是不同地點，不能只留最新一則


def when(t):
    m = re.match(r"(\d{4})/(\d+)/(\d+)\s*(上午|下午)?\s*(\d+):(\d+)", t or "")
    if m:
        y, mo, d, ap, h, mi = m.groups(); h = int(h) % 12 + (12 if ap == "下午" else 0) if ap else int(h)
        return dt.datetime(int(y), int(mo), int(d), h, int(mi), tzinfo=TZ)
    try:
        return dt.datetime.fromisoformat(t)
    except (TypeError, ValueError):
        return None


def main(out):
    ctx = ssl.create_default_context()
    ctx.verify_flags &= ~ssl.VERIFY_X509_STRICT   # 該站憑證少一個選用欄位，新版 Python 的嚴格模式會擋；憑證仍照常驗證
    req = urllib.request.Request(URL, headers={"User-Agent": "roadbook-alerts/1.0"})
    with urllib.request.urlopen(req, timeout=40, context=ctx) as r:
        feed = json.loads(r.read().decode("utf-8-sig"))
    now, items, seen = dt.datetime.now(TZ), [], set()
    entries = feed.get("entry") or []
    if isinstance(entries, dict):
        entries = [entries]
    entries.sort(key=lambda e: e.get("updated", ""), reverse=True)
    for e in entries:
        kind = e["category"]["@term"]
        if kind in SKIP or e.get("status") != "Actual":
            continue
        text = html.unescape(re.sub(r"<[^>]+>", " ", e["summary"].get("#text", "")))
        text = re.sub(r"\s+", " ", re.sub(r"[\u200b-\u200f\ufeff]", "", text)).strip()
        # 同一件事只看最新一則；最新一則是解除就不列
        ev = re.search(r"Bobe_(\d+_\d+)", e["link"]["@href"])
        key = (kind, ev.group(1) if ev else text[:24]) if kind in PLACE else (kind, e["author"]["name"])
        if key in seen:
            continue
        seen.add(key)
        up, exp = when(e.get("updated")), when(e.get("expires"))
        if e.get("msgType") == "Cancel" or not text or (exp and exp < now) or (kind == "地震" and up and now - up > dt.timedelta(hours=24)):
            continue
        items.append({"kind": kind, "text": text[:300], "src": e["author"]["name"], "time": up.astimezone(TZ).strftime("%m/%d %H:%M") if up else "", "exp": exp.isoformat() if exp else None})
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(json.dumps({"updated": now.strftime("%m/%d %H:%M"), "at": now.isoformat(timespec="minutes"), "items": items[:120]}, ensure_ascii=False), encoding="utf-8")
    print(len(entries), "則，留下", len(items), "則：", {k: sum(1 for i in items if i["kind"] == k) for k in {i["kind"] for i in items}})


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1])
