# LOBIYOGO — Canlıya Geçiş Öncesi Güvenlik Kontrol Listesi

Bu rehber teknik olmayan bir dille, **ücretli hiçbir servis açılmadan önce** hazırlanmıştır. Gizli anahtarları veya şifreleri asla sohbet ekranına yazmayın.

## 1. Android SHA-256 Parmak İzi (Play Integrity / App Check İçin)
- **Debug Keystore (`android/debug.keystore`, alias: `vexonadebug`)**
  - SHA-1: `1D:0A:12:3A:84:60:E4:A9:1A:BB:A3:43:62:73:FF:E8:79:49:4C:15`
  - SHA-256: `32:53:42:B2:55:98:7E:C8:0D:72:E3:7E:F4:F3:66:4A:65:56:E2:CF:07:3E:22:55:57:D2:92:D9:BC:81:41:17`
- **Önemli:** Play Store'a yükledikten sonra Google Play Console → **Uygulama İmzalama** bölümündeki **gerçek Release SHA-256** değerini de Firebase Console → **Build → App Check → Play Integrity** içine ekleyin.
- App Check'i önce **Monitor (İzleme)** modunda açın; gerçek cihaz trafiğinde hata olmadığını doğruladıktan sonra **Enforce (Zorunlu)** moduna geçin.

## 2. E-posta OTP Servisi (Resend) Bağlantısı
1. https://resend.com adresinde ücretsiz hesap açın.
2. **API Keys → Create API Key** ile yeni anahtar oluşturun (gönderim izni yeterli).
3. Anahtarı sohbete **yazmayın**; yerel terminalinizde `scripts/setup-firebase-secrets.sh` rehberindeki komutla doğrudan **Google Cloud Secret Manager**'a kaydedin.

## 3. Firebase Blaze Planı ve Secret Manager (Siz Onayladığınızda)
1. Firebase Console (`jumping-parity-4tpdm`) → sol altta **Upgrade → Blaze**.
2. Aynı ekrandan mutlaka **bütçe uyarısı (Budget Alert)** oluşturun.
3. Sol menü → **Build → Storage → Get started** (`europe-west2`).
4. Aşağıdaki 3 gizli değeri Secret Manager'a ekleyin:
   - `OTP_HMAC_SECRET` (rastgele 32 byte hex)
   - `EMAIL_API_KEY` (Resend API anahtarı)
   - `SUPER_ADMIN_EMAIL` (Ana yönetici e-posta adresiniz)

## 4. Canlıya Geçiş Komutu (Henüz Çalıştırılmadı)
```bash
firebase deploy --only firestore:rules,storage:rules,functions --project jumping-parity-4tpdm
```
