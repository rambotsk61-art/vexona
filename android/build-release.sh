#!/usr/bin/env bash
set -euo pipefail

# VEXONA Release APK Signing Script (Environment-Variable Driven — NO hardcoded secrets)
# Usage:
#   VEXONA_KEYSTORE_PATH=/path/to/vexona-release.jks \
#   VEXONA_KEYSTORE_PASS='***' \
#   VEXONA_KEY_ALIAS='vexona-upload' \
#   VEXONA_KEY_PASS='***' \
#   bash android/build-release.sh
#
# NOTE: For Google Play Console submission, build a signed .aab (Android App Bundle)
# with Gradle/bundletool using the same private upload keystore under Play App Signing.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

: "${VEXONA_KEYSTORE_PATH:?Set VEXONA_KEYSTORE_PATH to your private release keystore}"
: "${VEXONA_KEYSTORE_PASS:?Set VEXONA_KEYSTORE_PASS}"
: "${VEXONA_KEY_ALIAS:?Set VEXONA_KEY_ALIAS}"
: "${VEXONA_KEY_PASS:?Set VEXONA_KEY_PASS}"

if [ ! -f "$VEXONA_KEYSTORE_PATH" ]; then
  echo "ERROR: Keystore not found at $VEXONA_KEYSTORE_PATH" >&2
  exit 1
fi

ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
PLATFORM_JAR="$ANDROID_HOME/platforms/android-36/android.jar"

BUILD_DIR="$SCRIPT_DIR/build-release"
GEN_DIR="$BUILD_DIR/gen"
OBJ_DIR="$BUILD_DIR/obj"
DEX_DIR="$BUILD_DIR/dex"
OUT_APK="$REPO_DIR/vexona-release-signed.apk"

rm -rf "$SCRIPT_DIR/assets/www" "$BUILD_DIR"
mkdir -p "$SCRIPT_DIR/assets/www" "$GEN_DIR" "$OBJ_DIR" "$DEX_DIR"
cp -r "$REPO_DIR/index.html" "$REPO_DIR/manifest.json" "$REPO_DIR/styles" "$REPO_DIR/js" "$REPO_DIR/assets" "$REPO_DIR/legal" "$SCRIPT_DIR/assets/www/"

"$BUILD_TOOLS/aapt2" compile --dir "$SCRIPT_DIR/res" -o "$BUILD_DIR/res.zip"
"$BUILD_TOOLS/aapt2" link \
  -I "$PLATFORM_JAR" \
  --manifest "$SCRIPT_DIR/AndroidManifest.xml" \
  --java "$GEN_DIR" \
  -A "$SCRIPT_DIR/assets" \
  -o "$BUILD_DIR/unsigned.apk" \
  "$BUILD_DIR/res.zip"

find "$SCRIPT_DIR/src" "$GEN_DIR" -name "*.java" > "$BUILD_DIR/sources.txt"
javac --release 11 -classpath "$PLATFORM_JAR" -d "$OBJ_DIR" @"$BUILD_DIR/sources.txt"

find "$OBJ_DIR" -name "*.class" > "$BUILD_DIR/classes.txt"
"$BUILD_TOOLS/d8" --release --lib "$PLATFORM_JAR" --min-api 24 --output "$DEX_DIR" $(cat "$BUILD_DIR/classes.txt")

(cd "$DEX_DIR" && zip -q -u "$BUILD_DIR/unsigned.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"

"$BUILD_TOOLS/apksigner" sign \
  --ks "$VEXONA_KEYSTORE_PATH" \
  --ks-pass "env:VEXONA_KEYSTORE_PASS" \
  --ks-key-alias "$VEXONA_KEY_ALIAS" \
  --key-pass "env:VEXONA_KEY_PASS" \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK"
echo "Signed release APK ready: $OUT_APK"
sha256sum "$OUT_APK"
