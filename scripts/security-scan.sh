#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

FAIL=0
echo "=== VEXONA SAST, Secret & Syntax Security Scan ==="

echo "[1/4] Checking JavaScript syntax..."
for f in js/*.js backend/src/*.js backend/src/security/*.js backend/test/*.js; do
  [ -f "$f" ] || continue
  node --check "$f" || { echo "FAIL syntax: $f"; FAIL=1; }
done
echo "  OK"

echo "[2/4] SAST: Dangerous sinks & insecure patterns..."
if rg -n "eval\(|new Function|document\.write|allowUniversalAccessFromFileURLs\(true\)|allowFileAccessFromFileURLs\(true\)|allowBackup=\"true\"|usesCleartextTraffic=\"true\"|setWebContentsDebuggingEnabled\(true\)" js/ index.html backend/src/ android/src/ android/AndroidManifest.xml; then
  echo "FAIL: Dangerous pattern detected!"
  FAIL=1
else
  echo "  OK (no dangerous sinks found)"
fi

echo "[3/4] Secret scan: Hardcoded tokens / private keys..."
if rg -n "BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|AIza[0-9A-Za-z_-]{35}" . --glob '!scripts/security-scan.sh' --glob '!.git/**' --glob '!*.apk'; then
  echo "FAIL: Potential hardcoded secret detected!"
  FAIL=1
else
  echo "  OK (no hardcoded secrets found)"
fi

echo "[4/4] Checking .gitignore protections..."
for pat in "android/debug.keystore" "*.apk" "*.idsig"; do
  grep -qF "$pat" .gitignore || { echo "FAIL: .gitignore missing $pat"; FAIL=1; }
done
echo "  OK"

if [ "$FAIL" -ne 0 ]; then
  echo "=== SCAN FAILED ==="
  exit 1
fi
echo "=== SCAN PASSED ==="
