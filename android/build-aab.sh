#!/usr/bin/env bash
set -euo pipefail

# VEXONA Signed Android App Bundle (.aab) Build Script for Google Play Console
# Requires: bundletool (jar or CLI) and your PRIVATE release upload keystore.
# Never commit keystores or passwords to Git.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

: "${VEXONA_KEYSTORE_PATH:?Set VEXONA_KEYSTORE_PATH to your private release upload keystore}"
: "${VEXONA_KEYSTORE_PASS:?Set VEXONA_KEYSTORE_PASS}"
: "${VEXONA_KEY_ALIAS:?Set VEXONA_KEY_ALIAS}"
: "${VEXONA_KEY_PASS:?Set VEXONA_KEY_PASS}"

if [ ! -f "$VEXONA_KEYSTORE_PATH" ]; then
  echo "ERROR: Keystore not found at $VEXONA_KEYSTORE_PATH" >&2
  exit 1
fi

if ! command -v bundletool >/dev/null 2>&1; then
  echo "ERROR: bundletool is required to package a Play Store .aab file." >&2
  echo "Install from: https://github.com/google/bundletool/releases" >&2
  exit 1
fi

ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
PLATFORM_JAR="$ANDROID_HOME/platforms/android-36/android.jar"

BUILD_DIR="$SCRIPT_DIR/build-aab"
GEN_DIR="$BUILD_DIR/gen"
OBJ_DIR="$BUILD_DIR/obj"
DEX_DIR="$BUILD_DIR/dex"
BASE_DIR="$BUILD_DIR/base"
OUT_AAB="$REPO_DIR/vexona-release.aab"

rm -rf "$SCRIPT_DIR/assets/www" "$BUILD_DIR"
mkdir -p "$SCRIPT_DIR/assets/www" "$GEN_DIR" "$OBJ_DIR" "$DEX_DIR" "$BASE_DIR/dex" "$BASE_DIR/manifest"
cp -r "$REPO_DIR/index.html" "$REPO_DIR/manifest.json" "$REPO_DIR/styles" "$REPO_DIR/js" "$REPO_DIR/assets" "$REPO_DIR/legal" "$SCRIPT_DIR/assets/www/"

"$BUILD_TOOLS/aapt2" compile --dir "$SCRIPT_DIR/res" -o "$BUILD_DIR/res.zip"
"$BUILD_TOOLS/aapt2" link \
  --proto-format \
  -I "$PLATFORM_JAR" \
  --manifest "$SCRIPT_DIR/AndroidManifest.xml" \
  --java "$GEN_DIR" \
  -A "$SCRIPT_DIR/assets" \
  -o "$BUILD_DIR/base-proto.apk" \
  "$BUILD_DIR/res.zip"

find "$SCRIPT_DIR/src" "$GEN_DIR" -name "*.java" > "$BUILD_DIR/sources.txt"
javac --release 11 -classpath "$PLATFORM_JAR" -d "$OBJ_DIR" @"$BUILD_DIR/sources.txt"
find "$OBJ_DIR" -name "*.class" > "$BUILD_DIR/classes.txt"
"$BUILD_TOOLS/d8" --release --lib "$PLATFORM_JAR" --min-api 24 --output "$DEX_DIR" $(cat "$BUILD_DIR/classes.txt")

unzip -q "$BUILD_DIR/base-proto.apk" -d "$BASE_DIR/unpacked"
mv "$BASE_DIR/unpacked/AndroidManifest.xml" "$BASE_DIR/manifest/AndroidManifest.xml"
cp "$DEX_DIR/classes.dex" "$BASE_DIR/dex/classes.dex"
for item in res resources.pb assets; do
  [ -e "$BASE_DIR/unpacked/$item" ] && mv "$BASE_DIR/unpacked/$item" "$BASE_DIR/$item"
done
rm -rf "$BASE_DIR/unpacked"

(cd "$BASE_DIR" && zip -q -r "$BUILD_DIR/base.zip" manifest dex res resources.pb assets)
bundletool build-bundle --modules="$BUILD_DIR/base.zip" --output="$OUT_AAB" --overwrite

jarsigner -sigalg SHA256withRSA -digestalg SHA-256 \
  -keystore "$VEXONA_KEYSTORE_PATH" \
  -storepass "$VEXONA_KEYSTORE_PASS" \
  -keypass "$VEXONA_KEY_PASS" \
  "$OUT_AAB" "$VEXONA_KEY_ALIAS"

echo "Signed Google Play App Bundle ready: $OUT_AAB"
sha256sum "$OUT_AAB"
