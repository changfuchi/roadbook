#!/bin/bash
# 開模擬的 Android 手機，把安裝版裝上去實際操作一遍
set -uo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
export ANDROID_USER_HOME="$HOME/.android" ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"   # 不寫的話 avdmanager 會建在別的資料夾，模擬器找不到
PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules >/dev/null; sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm; ls -l /dev/kvm
yes | sdkmanager --licenses >/dev/null 2>&1
python3 -m http.server 8000 --directory site >/dev/null 2>&1 & WEB=$!
for API in $(cat ci/api.txt); do
  echo "##### Android API $API"; IMG="system-images;android-$API;google_apis;x86_64"
  sdkmanager emulator platform-tools "$IMG" 2>&1 | grep -v '=\|^$' | tail -3
  echo no | avdmanager create avd -f -n p$API -k "$IMG" -d pixel_6 >out/avd-$API.txt 2>&1; [ -f "$ANDROID_AVD_HOME/p$API.avd/config.ini" ] || { echo "做不出模擬手機"; tail -5 out/avd-$API.txt; continue; }
  sed -i '/hw.keyboard/d;/hw.ramSize/d;/hw.gpu.mode/d' "$ANDROID_AVD_HOME/p$API.avd/config.ini"; printf 'hw.keyboard=yes\nhw.ramSize=4096\n' >> "$ANDROID_AVD_HOME/p$API.avd/config.ini"
  emulator -avd p$API -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back virtualscene -cores 4 -timezone Asia/Taipei -change-locale zh-TW >out/emulator-$API.txt 2>&1 & EMU=$!
  timeout 150 adb wait-for-device || { echo "模擬手機開不起來"; tail -8 out/emulator-$API.txt; kill $EMU 2>/dev/null; continue; }
  for i in $(seq 90); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 2; done; echo "開機完成（$((i * 2)) 秒）"
  PYTHONIOENCODING=utf-8 timeout 840 python3 -u ci/try.py $API || echo "TRY FAILED $API"
  adb logcat -d -v time > /tmp/log.txt; grep -E "3275|AndroidRuntime|rb3275|FATAL" /tmp/log.txt | grep -v "WindowManager\|InputDispatcher\|ActivityTaskManager: START" | tail -150 > out/logcat-$API.txt
  adb emu kill >/dev/null 2>&1; wait $EMU 2>/dev/null
done
kill $WEB; echo "試跑結束"
