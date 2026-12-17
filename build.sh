#!/bin/bash
set -e
SDK="$HOME/sdk"
BT="$SDK/bt/android-14"
PLAT="$SDK/plat/android-35/android.jar"
cd "$(dirname "$0")"
rm -rf build && mkdir -p build/gen build/classes build/dex
echo "[1/6] aapt2 compile"
"$BT/aapt2" compile --dir res -o build/res.zip
echo "[2/6] aapt2 link"
"$BT/aapt2" link -o build/base.apk -I "$PLAT" --manifest AndroidManifest.xml -A assets \
  --java build/gen --min-sdk-version 21 --target-sdk-version 34 \
  --version-code 14 --version-name 2.5 build/res.zip
echo "[3/6] javac"
"$SDK/jdk-17.0.13+11/bin/javac" -encoding UTF-8 --release 8 -nowarn -classpath "$PLAT" \
  -d build/classes build/gen/com/instinct/tvremote/R.java $(find src -name '*.java')
echo "[4/6] d8"
JAVA_HOME="$SDK/jdk-17.0.13+11" "$BT/d8" --lib "$PLAT" --release --output build/dex $(find build/classes -name '*.class')
echo "[5/6] package"
cp build/base.apk build/app-unsigned.apk
(cd build/dex && zip -q ../app-unsigned.apk classes.dex)
"$BT/zipalign" -f 4 build/app-unsigned.apk build/app-aligned.apk
echo "[6/6] sign"
if [ ! -f keystore.jks ]; then
  "$SDK/jdk-17.0.13+11/bin/keytool" -genkeypair -keystore keystore.jks -storepass instinct -keypass instinct \
    -alias remote -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Instinct TV Remote, O=Instinct, C=EG" >/dev/null 2>&1
fi
JAVA_HOME="$SDK/jdk-17.0.13+11" "$BT/apksigner" sign --ks keystore.jks --ks-pass pass:instinct --key-pass pass:instinct \
  --out build/tv-remote-2.5.apk build/app-aligned.apk
"$BT/apksigner" verify --print-certs build/tv-remote-2.5.apk | head -4
ls -la build/tv-remote-2.5.apk
