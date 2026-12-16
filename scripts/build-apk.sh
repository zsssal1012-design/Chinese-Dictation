#!/usr/bin/env bash
# ============================================================================
# Chinese Dictation — 零 Gradle 的 APK 构建脚本
#
# 用法：
#   bash scripts/build-apk.sh            # 默认：先构建 web，再出 APK
#   SKIP_WEB=1 bash scripts/build-apk.sh # 跳过 web 构建，直接用现有 assets 出包
#
# 构建链：vite build -> javac -> d8/dx -> aapt -> 注入 classes.dex -> zipalign -> apksigner
#
# 签名（重要）：
#   本地：keystore 放仓库根 .secrets/ 下（已被 .gitignore 忽略）
#   CI  ：通过仓库 Secrets 注入：
#     YW_KEYSTORE_B64 / YW_KEYSTORE_PASS   语文默写签名密钥（base64 与口令）
#   注意：换签名密钥会导致老用户无法覆盖升级，只能卸载重装，请妥善保管。
# ============================================================================

APP_NAME="Chinese Dictation"
MANIFEST_REL="android/AndroidManifest.xml"
JAVA_ROOT_REL="android/java"
RES_REL="android/res"
ASSETS_REL="android/assets"
WEB_REL="web"
ARTIFACT="Chinese-Dictation"
APK_LABEL="chinese-dictation"

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

SECRETS_DIR="$REPO_ROOT/.secrets"
DIST="$REPO_ROOT/dist"
WORK="$REPO_ROOT/.build"

# ---- 自动定位【可用】的 Android SDK ----
# 逐个候选根目录探测：该目录下的 build-tools 必须同时具备 aapt 与 d8/dx 才算可用。
# 注意：某些源（apt 的 android-sdk-build-tools）只装了 aapt/zipalign，没有 d8/dx，
#       而 GitHub Actions 预装的 SDK 在 /usr/local/lib/android/sdk 是完整的。
SDK_CANDIDATES=(
  "$ANDROID_HOME" "$ANDROID_SDK_ROOT"
  /usr/local/lib/android/sdk /usr/lib/android-sdk /opt/android-sdk /usr/lib/android-sdk-linux
)
SDK=""; BT=""
for root in "${SDK_CANDIDATES[@]}"; do
  [ -n "$root" ] || continue
  [ -d "$root/build-tools" ] || continue
  while IFS= read -r cand; do
    [ -n "$cand" ] || continue
    if [ -x "${cand}aapt" ] && { [ -x "${cand}d8" ] || [ -x "${cand}dx" ]; }; then
      SDK="$root"; BT="${cand%/}"; break 2
    fi
  done < <(ls -d "$root"/build-tools/*/ 2>/dev/null | sort -V -r)
done

if [ -z "$BT" ]; then
  echo "!! 没找到可用的 build-tools（必须同时有 aapt 和 d8/dx）。已探测以下位置："
  for root in "${SDK_CANDIDATES[@]}"; do
    [ -n "$root" ] && echo "   - $root $([ -d "$root" ] && echo '(存在)' || echo '(不存在)')"
  done
  echo "   本地：apt install android-sdk-build-tools android-sdk-platform-23，或设置 ANDROID_HOME。"
  exit 1
fi

echo "[env] ANDROID SDK = $SDK"
echo "[env] build-tools = $BT"
for t in aapt zipalign apksigner; do
  [ -x "$BT/$t" ] || { echo "!! build-tools 缺少必需工具：$t（$BT）"; exit 1; }
done
echo "  工具自检: aapt/zipalign/apksigner OK ；d8=$([ -x "$BT/d8" ] && echo 有 || echo 无) dx=$([ -x "$BT/dx" ] && echo 有 || echo 无)"

AJ="$SDK/platforms/android-23/android.jar"
[ -f "$AJ" ] || AJ="$(ls -d "$SDK"/platforms/android-*/ 2>/dev/null | sort -V | tail -1)android.jar"
echo "[env] android.jar = $AJ"
[ -f "$AJ" ] || { echo "!! 找不到 android.jar（缺 platforms 目录）"; exit 1; }

mkdir -p "$SECRETS_DIR" "$DIST"

# 本地签名口令从被 git 忽略的 .secrets/keystore.env 读取（CI 用 Secrets 注入同名变量）
if [ -f "$SECRETS_DIR/keystore.env" ]; then
  # shellcheck disable=SC1091
  . "$SECRETS_DIR/keystore.env"
fi

# ---- 0/6 构建 web（可选）----
if [ "${SKIP_WEB:-0}" != "1" ]; then
  echo "==> 0/6 构建单文件 HTML (vite)"
  if [ -d "$WEB_REL" ]; then
    ( cd "$WEB_REL" && { npm ci --no-audit --no-fund 2>/dev/null || npm install --no-audit --no-fund; } && npm run build )
    if [ -f "$WEB_REL/dist/index.html" ]; then
      mkdir -p "$ASSETS_REL"
      cp "$WEB_REL/dist/index.html" "$ASSETS_REL/index.html"
      cp "$WEB_REL/dist/index.html" "$DIST/$APK_LABEL.html"
      echo "   已同步 web/dist/index.html -> $ASSETS_REL/index.html"
    fi
  else
    echo "   !! 未找到 $WEB_REL，跳过"
  fi
fi

# ---- 读取包名与版本（单一数据源：AndroidManifest.xml）----
PKG="$(grep -o 'package="[^"]*"' "$MANIFEST_REL" | head -1 | sed 's/package="//;s/"//')"
VCODE="$(grep -o 'versionCode="[^"]*"' "$MANIFEST_REL" | head -1 | sed 's/versionCode="//;s/"//')"
VNAME="$(grep -o 'versionName="[^"]*"' "$MANIFEST_REL" | head -1 | sed 's/versionName="//;s/"//')"
CLASS_PKG="$(echo "$PKG" | tr '.' '/')"
echo "[app] $APP_NAME  pkg=$PKG  versionCode=$VCODE  versionName=$VNAME"

# ---- 还原 CI 注入的签名密钥 ----
KS_FILE="$SECRETS_DIR/yw.keystore"
KS_ALIAS="${YW_KEYSTORE_ALIAS:-yuwen}"
KS_PASS="${YW_KEYSTORE_PASS:-}"
if [ ! -f "$KS_FILE" ] && [ -n "${YW_KEYSTORE_B64:-}" ]; then
  printf %s "$YW_KEYSTORE_B64" | base64 -d > "$KS_FILE"
  echo "   已从 Secret（YW_KEYSTORE_B64）还原签名密钥"
fi

rm -rf "$WORK"; mkdir -p "$WORK/obj" "$WORK/gen"

echo "==> 1/6 javac"
find "$JAVA_ROOT_REL" -name '*.java' > "$WORK/srcs.txt"
javac -nowarn -source 1.8 -target 1.8 -bootclasspath "$AJ" -d "$WORK/obj" "@$WORK/srcs.txt" 2>&1 | grep -v '^Note:' | head -30
[ -f "$WORK/obj/$CLASS_PKG/MainActivity.class" ] || { echo "!! JAVAC FAILED"; exit 1; }

echo "==> 2/6 dex"
( cd "$WORK" && jar cf code.jar -C obj . )
dex_ok=0
# 优先 d8（新 build-tools 只带 d8）；失败则回退 dx（老 build-tools 只带 dx）
if [ -x "$BT/d8" ]; then
  # 注意1：d8 的 --output 必须是【已存在】的目录，否则报
  #   "Invalid output: ... Output must be a .zip or .jar archive or an existing directory"
  # 注意2：显式传 --lib android.jar，避免脱糖时找不到运行时类而报错
  mkdir -p "$WORK/dexout"
  if "$BT/d8" --min-api 21 --release --lib "$AJ" --output "$WORK/dexout" "$WORK/code.jar"; then
    [ -f "$WORK/dexout/classes.dex" ] && mv "$WORK/dexout/classes.dex" "$WORK/classes.dex"
    dex_ok=1
  else
    echo "   !! d8 失败，尝试回退 dx"
  fi
fi
if [ "$dex_ok" = "0" ] && [ -x "$BT/dx" ]; then
  if "$BT/dx" --dex --min-sdk-version=21 --output="$WORK/classes.dex" "$WORK/code.jar"; then
    dex_ok=1
  fi
fi
[ "$dex_ok" = "1" ] && [ -f "$WORK/classes.dex" ] || { echo "!! DEX FAILED（d8/dx 都不可用或均失败，见上方日志）"; exit 1; }

echo "==> 3/6 aapt package"
"$BT/aapt" package -f -M "$MANIFEST_REL" -S "$RES_REL" -A "$ASSETS_REL" -I "$AJ" -m -J "$WORK/gen" -F "$WORK/base.apk" 2>&1 | tail -10
[ -f "$WORK/base.apk" ] || { echo "!! AAPT FAILED"; exit 1; }

echo "==> 4/6 inject classes.dex"
python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1],'a',zipfile.ZIP_DEFLATED).write(sys.argv[2],'classes.dex')" "$WORK/base.apk" "$WORK/classes.dex" || { echo "!! DEX INJECT FAILED"; exit 1; }

echo "==> 5/6 zipalign"
"$BT/zipalign" -f 4 "$WORK/base.apk" "$WORK/aligned.apk" || { echo "!! ZIPALIGN FAILED"; exit 1; }
"$BT/zipalign" -c 4 "$WORK/aligned.apk" && echo "   zipalign check OK"

echo "==> 6/6 apksigner"
if [ ! -f "$KS_FILE" ]; then
  if [ "${ALLOW_EPHEMERAL_KEY:-0}" = "1" ]; then
    echo "   !! 未提供正式密钥，生成【临时】自签密钥（仅供本地调试，切勿用于正式发布）"
    KS_PASS="${KS_PASS:-localdebug}"
    keytool -genkeypair -keystore "$KS_FILE" -alias "$KS_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
      -storepass "$KS_PASS" -keypass "$KS_PASS" \
      -dname "CN=$APP_NAME, OU=debug, O=Local, L=Local, ST=Local, C=CN" >/dev/null 2>&1
  else
    echo "!! 未找到签名密钥 $KS_FILE"
    echo "   本地：把 keystore 放到 .secrets/yw.keystore，并在 .secrets/keystore.env 里设置 YW_KEYSTORE_PASS"
    echo "   CI  ：配置 Secrets：YW_KEYSTORE_B64 / YW_KEYSTORE_PASS"
    echo "   仅想调试：加 ALLOW_EPHEMERAL_KEY=1 可用临时密钥出包"
    exit 1
  fi
fi
if [ -z "$KS_PASS" ]; then
  echo "!! 未提供签名口令（YW_KEYSTORE_PASS）"; exit 1
fi
rm -f "$DIST/$ARTIFACT.apk"
"$BT/apksigner" sign --ks "$KS_FILE" --ks-key-alias "$KS_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true \
  --out "$DIST/$ARTIFACT.apk" "$WORK/aligned.apk" 2>&1 | tail -3
[ -f "$DIST/$ARTIFACT.apk" ] || { echo "!! SIGN FAILED"; exit 1; }

echo "---- verify ----"
"$BT/apksigner" verify --print-certs "$DIST/$ARTIFACT.apk" 2>&1 | head -4
ls -lh "$DIST/$ARTIFACT.apk"

# 供 CI 读取的元信息
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  { echo "version_code=$VCODE"; echo "version_name=$VNAME"; echo "pkg=$PKG"; } >> "$GITHUB_OUTPUT"
fi

rm -rf "$WORK"
echo "== done: dist/$ARTIFACT.apk =="