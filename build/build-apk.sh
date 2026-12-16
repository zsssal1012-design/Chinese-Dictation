#!/bin/bash
# 语文默写 APK 构建脚本（aapt + javac + dx + zipalign + apksigner）
# 注意：不使用 set -e，避免终端会话卡死
cd /root/ymx || exit 1

SDK=/usr/lib/android-sdk
AJ=$SDK/platforms/android-23/android.jar
BT=$SDK/build-tools/29.0.3
SRC=app/src/main
OUT=out

rm -rf build $OUT
mkdir -p build/obj build/gen $OUT

echo "[1/6] javac ..."
find $SRC/java -name '*.java' > build/srcs.txt
javac -nowarn -source 1.8 -target 1.8 -bootclasspath $AJ -d build/obj @build/srcs.txt 2>&1 | grep -v '^Note:' | head -30
if [ ! -f build/obj/com/yuwen/moxie/MainActivity.class ]; then echo "JAVAC FAILED"; exit 1; fi

echo "[2/6] jar + dex ..."
jar cf build/code.jar -C build/obj .
$BT/dx --dex --min-sdk-version=21 --output=build/classes.dex build/code.jar 2>&1 | tail -5
if [ ! -f build/classes.dex ]; then echo "DX FAILED"; exit 1; fi
ls -l build/classes.dex

echo "[3/6] aapt package ..."
$BT/aapt package -f \
  -M $SRC/AndroidManifest.xml \
  -S $SRC/res \
  -A $SRC/assets \
  -I $AJ \
  -m -J build/gen \
  -F $OUT/base.apk 2>&1 | tail -20
if [ ! -f $OUT/base.apk ]; then echo "AAPT FAILED"; exit 1; fi

echo "[4/6] 注入 classes.dex ..."
python3 -c "import zipfile;zipfile.ZipFile('out/base.apk','a',zipfile.ZIP_DEFLATED).write('build/classes.dex','classes.dex')" || { echo DEX_INJECT_FAILED; exit 1; }
unzip -l $OUT/base.apk | tail -12

echo "[5/6] zipalign ..."
$BT/zipalign -f 4 $OUT/base.apk $OUT/aligned.apk
echo "align check: $($BT/zipalign -c 4 $OUT/aligned.apk && echo OK)"

echo "[6/6] sign ..."
if [ ! -f yw.keystore ]; then
  keytool -genkeypair -v -keystore yw.keystore -alias yuwen -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass yw2026moxie -keypass yw2026moxie \
    -dname "CN=YuwenMoxie, OU=Pad, O=YW, L=CN, ST=CN, C=CN" 2>&1 | tail -3
fi
rm -f "$OUT/语文默写.apk" "$OUT/语文默写.apk.idsig"
$BT/apksigner sign \
  --ks yw.keystore --ks-key-alias yuwen \
  --ks-pass pass:yw2026moxie --key-pass pass:yw2026moxie \
  --v1-signing-enabled true --v2-signing-enabled true \
  --out "$OUT/语文默写.apk" $OUT/aligned.apk 2>&1 | tail -5

echo "---- verify ----"
$BT/apksigner verify --print-certs "$OUT/语文默写.apk" 2>&1 | head -8
ls -l "$OUT/语文默写.apk"
cp "$OUT/语文默写.apk" /sdcard/Download/语文默写.apk && echo "COPIED -> /sdcard/Download/语文默写.apk"
du -h /sdcard/Download/语文默写.apk