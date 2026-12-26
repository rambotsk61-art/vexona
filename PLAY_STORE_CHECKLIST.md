# VEXONA — Google Play Store Security & Compliance Checklist

Bu kontrol listesi, **VEXONA** uygulamasının Google Play Store incelemesinden güvenli ve sorunsuz geçmesi için **depoda tamamlanan teknik kontrolleri** ve **yayın öncesi Play Console / üretim ortamında tamamlanması gereken adımları** şeffaf biçimde listeler.

---

## 1. Depoda Tamamlanan Teknik Kontroller ✅
- [x] `android:allowBackup="false"` ([AndroidManifest.xml](android/AndroidManifest.xml))
- [x] `android:usesCleartextTraffic="false"` & `android:networkSecurityConfig="@xml/network_security_config"` ([network_security_config.xml](android/res/xml/network_security_config.xml)) — yalnızca HTTPS + sistem CA güveni
- [x] `android:debuggable="false"` ve `WebView.setWebContentsDebuggingEnabled(false)`
- [x] En az yetkili izinler: `INTERNET`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`
- [x] `targetSdkVersion="35"` (Android 15), `minSdkVersion="24"` (Android 7.0+)
- [x] Android 15 *edge-to-edge* `WindowInsets` (`systemBars | displayCutout | ime`) ve CSS `env(safe-area-inset-*)`
- [x] WebView dosya/evrensel erişim kapalı (`allowFileAccess=false`, `allowContentAccess=false`, `allowUniversalAccessFromFileURLs=false`, `MIXED_CONTENT_NEVER_ALLOW`)
- [x] İstemci & backend güvenlik kontrolleri (`backend/`, `js/security.js`, `js/e2ee.js`) + **14/14** otomatik güvenlik testi + SAST taraması ([scripts/security-scan.sh](scripts/security-scan.sh))
- [x] Ortam değişkeni tabanlı release imzalama şablonu ([android/build-release.sh](android/build-release.sh))

---

## 2. Google Play Console & Üretimde Tamamlanması Gereken Zorunlu Adımlar ⏳
1. **Release Upload Keystore & `.aab` (App Bundle):**
   - Kendi özel anahtarını oluştur (`keytool -genkeypair -v -keystore vexona-upload.jks ...`), parolalarını güvenli kasada sakla (ASLA Git'e ekleme).
   - Google Play App Signing aktif ederek imzalı **`.aab`** yükle (`debug.keystore` ve `.apk` Play Store üretim kanalına yüklenemez).
2. **Play Integrity API (Backend Doğrulaması):**
   - Giriş, ödül, sesli oda ve ödeme isteklerinde Google Play Integrity token'ını **yalnızca backend'de** doğrula (emülatör/repackaged APK engeli).
3. **Google Play Billing & RTDN:**
   - Dijital Orb paketleri, hediyeler ve VIP aboneliklerini Google Play Billing Library üzerinden geçir; `purchaseToken` doğrulamasını backend'de Google Play Developer API ile yap ve RTDN bildirimlerini `backend/src/security/ledger.js` içine idempotent olarak bağla.
4. **Gizlilik Politikası URL'si & Veri Güvenliği (Data Safety) Formu:**
   - HTTPS üzerinde herkese açık KVKK/GDPR uyumlu Gizlilik Politikası URL'si ekle.
   - Toplanan veri türlerini (e-posta, profil, mesaj, ses, fotoğraf/video, işlem geçmişi) birebir uygulama davranışıyla eşleştir.
5. **Hesap ve Veri Silme Web URL'si (Zorunlu):**
   - Uygulama içindeki `SENTINEL X → Hesabı & Verileri Sil` akışına ek olarak, kullanıcının uygulamayı açmadan da silme talebi verebileceği harici bir HTTPS web URL'si yayınla.
6. **UGC Moderasyon & Çocuk Güvenliği Standartları (CSAE):**
   - Play Console **Child Safety Standards** beyanını doldur; şikâyet/engelleme mekanizmasını, moderasyon yanıt SLA'sını ve yaş doğrulama / iletişim noktasını yayınla.
7. **Dahili Test (Internal Testing) & Penetrasyon Testi:**
   - Gerçek cihazlarda kayıt, giriş, MFA, mikrofon izni, ekran güvenli alanları, hesap silme ve ödeme iade/iptal akışlarını test et; yayın öncesi MobSF/yetkili penetrasyon testi yaptır.

---

## 3. Data Safety Beyan Taslağı (Referans)
| Veri Kategorisi | Şifreleme | Silme Talebi | Amaç |
|---|---|---|---|
| Hesap bilgileri (e-posta, ad) | Transit: TLS 1.3 / At-rest: AES-256-GCM | Destekleniyor | Hesap yönetimi, kimlik doğrulama |
| Özel mesajlar (üretim E2EE) | Signal Protocol (E2EE) | Destekleniyor | Kullanıcılar arası mesajlaşma |
| Fotoğraf / video (özel medya) | TLS 1.3 + özel depolama | Destekleniyor | Sosyal paylaşım & profil |
| Ses (WebRTC) | DTLS-SRTP (geçici akış) | Sunucuda saklanmaz | Gerçek zamanlı sesli sohbet |
| Satın alma / Orb hareketleri | TLS 1.3 + append-only ledger | Yasal saklama süresi | Dijital ekonomi & faturalama |
