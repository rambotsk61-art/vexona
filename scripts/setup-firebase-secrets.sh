#!/usr/bin/env bash
set -euo pipefail

# LOBIYOGO — Firebase Secret Manager Setup Helper
# Runs interactively on your own machine/terminal.
# NEVER paste secrets into chat!

PROJECT_ID="${FIREBASE_PROJECT_ID:-jumping-parity-4tpdm}"

echo "=== LOBIYOGO Firebase Secret Manager Hazırlığı ==="
echo "Proje: ${PROJECT_ID}"
echo ""
echo "Ön koşullar:"
echo "  1) Firebase Console -> Upgrade -> Blaze planına geçiş yapılmış olmalı."
echo "  2) firebase login yapılmış olmalı."
echo ""

if ! command -v firebase >/dev/null 2>&1; then
  echo "HATA: firebase CLI bulunamadı. Kurmak için: npm install -g firebase-tools"
  exit 1
fi

echo "1/3) OTP_HMAC_SECRET oluşturuluyor (otomatik rastgele 32 byte hex)..."
echo "Komut:"
echo "  openssl rand -hex 32 | firebase functions:secrets:set OTP_HMAC_SECRET --project ${PROJECT_ID}"
echo ""

echo "2/3) EMAIL_API_KEY (Resend veya seçtiğin e-posta sağlayıcının API anahtarı):"
echo "Komut:"
echo "  firebase functions:secrets:set EMAIL_API_KEY --project ${PROJECT_ID}"
echo ""

echo "3/3) SUPER_ADMIN_EMAIL (Ana yönetici olmasını istediğin e-posta adresi):"
echo "Komut:"
echo "  firebase functions:secrets:set SUPER_ADMIN_EMAIL --project ${PROJECT_ID}"
echo ""

echo "Tüm secret'lar eklendikten sonra dağıtım komutu:"
echo "  firebase deploy --only firestore:rules,storage:rules,functions --project ${PROJECT_ID}"
