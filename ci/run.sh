#!/bin/bash
# 開模擬 iPhone，裝上 Appium 的 WebDriverAgent（替我們按螢幕、滑手指的開源工具），再跑 try.py
set -uo pipefail
cd "$(dirname "$0")/.."; T0=$SECONDS
sw_vers -productVersion; xcodebuild -version | tr '\n' ' '; echo
ID=$(xcrun simctl list devices available -j | python3 -c '
import json, re, sys
l = []
for r, v in json.load(sys.stdin)["devices"].items():
    m = re.search(r"iOS-(\d+)-(\d+)", r)
    for x in v if m else []:
        if re.match(r"iPhone \d+( Pro)?$", x["name"]): l.append((int(m[1]), int(m[2]), x["name"], x["udid"]))
l.sort(); print("所有 iPhone：", [i[:3] for i in l], file=sys.stderr); print(l[-1][3]); print("用", l[-1][:3], file=sys.stderr)')
[ -n "$ID" ] || { echo "沒有模擬 iPhone"; exit 1; }
( xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" >/dev/null 2>&1; echo "開機完成 $((SECONDS - T0)) 秒" ) & BOOT=$!
git clone -q --depth 1 https://github.com/appium/WebDriverAgent wda && git -C wda log -1 --format='WebDriverAgent %h %cs'
X=(-project wda/WebDriverAgent.xcodeproj -scheme WebDriverAgentRunner -destination "platform=iOS Simulator,id=$ID" -derivedDataPath dd)
xcodebuild build-for-testing "${X[@]}" CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO GCC_TREAT_WARNINGS_AS_ERRORS=0 > /tmp/build.txt 2>&1 || { echo "工具編譯失敗"; grep -E "error:|FAILED" /tmp/build.txt | head -20; tail -5 /tmp/build.txt; exit 1; }
echo "工具編好 $((SECONDS - T0)) 秒"; wait $BOOT
xcodebuild test-without-building "${X[@]}" > /tmp/wda.txt 2>&1 & WDA=$!
for i in $(seq 90); do curl -s -m 3 http://localhost:8100/status 2>/dev/null | grep -q '"ready"' && break; sleep 2; done; curl -s -m 5 http://localhost:8100/status | tr -d '\n ' | cut -c1-400; echo; echo "工具跑起來 $((SECONDS - T0)) 秒"
PYTHONIOENCODING=utf-8 python3 -u ci/try.py "$ID" || echo "TRY FAILED"
kill $WDA 2>/dev/null; tail -5 /tmp/wda.txt | cut -c1-300; echo "試跑結束 $((SECONDS - T0)) 秒"
