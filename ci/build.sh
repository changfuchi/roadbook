#!/bin/bash
# 編譯：不用 Gradle，直接叫 Android SDK 的工具。產出 test.apk（測試用）和 plain.apk（正式版，還沒簽名）
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
BT="$SDK/build-tools/$(ls "$SDK/build-tools" | grep -E '^3[4-9]\.[0-9.]+$' | sort -V | tail -1)"
JAR="$SDK/platforms/$(ls "$SDK/platforms" | grep -E '^android-3[4-9]$' | sort -V | tail -1)/android.jar"
CODE=$(grep -oP '^code=\K\d+' version.txt); NAME=$(grep -oP '^name=\K.+' version.txt)
echo "工具 $BT"; echo "平台 $JAR"; echo "版本 $CODE $NAME"
rm -rf build; mkdir -p build/res build/gen build/assets out
# 小球上的數字用跟網站一樣的字型（Fredoka，OFL 授權）
F=https://raw.githubusercontent.com/google/fonts/main/ofl/fredoka
curl -fsSL --retry 5 --retry-all-errors "$F/Fredoka%5Bwdth,wght%5D.ttf" -o build/assets/Fredoka.ttf
curl -fsSL --retry 5 --retry-all-errors "$F/OFL.txt" -o build/assets/Fredoka-OFL.txt
"$BT/aapt2" compile --dir res -o build/res.zip

make() {   # make <名字> <manifest> [aapt2 的其他選項]
  local n=$1 man=$2; shift 2
  "$BT/aapt2" link -I "$JAR" --manifest "$man" --min-sdk-version 29 --target-sdk-version 34 --version-code "$CODE" --version-name "$NAME" \
    -A build/assets --java build/gen --auto-add-overlay "$@" -o "build/$n.res.apk"
  rm -rf "build/$n"; mkdir -p "build/$n/cls" "build/$n/dex"
  javac -nowarn -Xlint:-options -encoding UTF-8 -source 11 -target 11 -classpath "$JAR:$BT/core-lambda-stubs.jar" -d "build/$n/cls" $(find src build/gen -name '*.java')
  "$BT/d8" --release --min-api 29 --lib "$JAR" --output "build/$n/dex" $(find "build/$n/cls" -name '*.class')
  cp "build/$n.res.apk" "build/$n.raw.apk"; (cd "build/$n/dex" && zip -q -X "../../$n.raw.apk" classes.dex)
  "$BT/zipalign" -f 4 "build/$n.raw.apk" "build/$n.apk"
}

# 測試版：可以偷看網頁、可以連電腦上的網站
mkdir -p build/tres/xml; echo '<network-security-config><base-config cleartextTrafficPermitted="true"/></network-security-config>' > build/tres/xml/net.xml
sed 's/<application /<application android:networkSecurityConfig="@xml\/net" /' AndroidManifest.xml > build/test.xml
"$BT/aapt2" compile --dir build/tres -o build/tres.zip
make test build/test.xml --debug-mode build/res.zip build/tres.zip
make plain AndroidManifest.xml build/res.zip
for n in 1 2; do CODE=$((CODE + n)) make "next$n" build/test.xml --debug-mode build/res.zip build/tres.zip; done   # 比現在新的兩版，用來試自動更新
keytool -genkeypair -keystore build/test.jks -storepass android -keypass android -alias t -keyalg RSA -keysize 2048 -validity 30 -dname CN=test >/dev/null 2>&1
"$BT/apksigner" sign --ks build/test.jks --ks-pass pass:android --out out/test.apk build/test.apk
for n in 1 2; do "$BT/apksigner" sign --ks build/test.jks --ks-pass pass:android --out "build/n$n.apk" "build/next$n.apk"; done
cp build/plain.apk out/plain.apk
"$BT/aapt2" dump badging out/plain.apk | head -40 > out/badging.txt
if [ -f site/3275.apk ]; then "$BT/apksigner" verify --verbose --print-certs --min-sdk-version 29 site/3275.apk; fi   # 簽好的正式版
ls -la out; echo "編譯完成"
