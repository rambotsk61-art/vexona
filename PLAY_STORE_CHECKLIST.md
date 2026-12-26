# VEXONA — Google Play Store Security & Compliance Checklist

Bu kontrol listesi, **VEXONA** uygulamasının Google Play Store incelemesinden güvenli ve sorunsuz geçmesi için **depoda tamamlanan teknik kontrolleri** ve **yayın öncesi Play Console / üretim ortamında tamamlanması gereken adımları** şeffaf biçimde listeler.

---

## 1. Depoda Tamamlanan Teknik Kontroller ✅
- [x] `android:allowBackup="false"` ([AndroidManifest.xml](android/AndroidManifest.xml))
- [x] `android:usesCleartextTraffic="false"` & `android:networkSecurityConfig="@xml/network_security_config"` ([network_security_config.xml](android/res/xml/network_security_config.xml)) — yalnızca HTTPS + sistem CA güveni
- [x] `android:debuggable="false"` ve `WebView.setWebContentsDebuggingEnabled(false)`
- [x] En az yetkili izinler: `INTERNET`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS` (geniş `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO` istenmez — Fotoğraf & Video İzin Politikası ile uyumlu)
- [x] **`targetSdkVersion="36"` (Android 16)** — 31 Ağustos 2026 itibarıyla Google Play yeni uygulama ve güncellemeler için zorunlu; `minSdkVersion="24"` (Android 7.0+)
- [x] Android 15/16 *edge-to-edge* `WindowInsets` (`systemBars | displayCutout | ime`) ve CSS `env(safe-area-inset-*)`
- [x] WebView dosya/evrensel erişim kapalı (`allowFileAccess=false`, `allowContentAccess=false`, `allowUniversalAccessFromFileURLs=false`, `MIXED_CONTENT_NEVER_ALLOW`)
- [x] Uygulama içi **18+ / Kullanım Koşulları & UGC / Gizlilik / CSAE** onay kutusu ve çevrimdışı gömülü `legal/*.html` bağlantıları
- [x] Uygulama içi **CSAE / Güvenlik Endişesi Bildirimi** geri bildirim mekanizması (`SENTINEL X → Güvenlik / CSAE Endişesi Bildir`)
- [x] İstemci & backend güvenlik kontrolleri (`backend/`, `js/security.js`, `js/e2ee.js`, `backend/src/security/ledger.js`, `backend/src/security/play.js`) + **15/15** otomatik güvenlik testi + SAST taraması ([scripts/security-scan.sh](scripts/security-scan.sh))
- [x] Ortam değişkeni tabanlı release APK ([android/build-release.sh](android/build-release.sh)) ve `.aab` ([android/build-aab.sh](android/build-aab.sh)) imzalama şablonları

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
   - `legal/privacy-policy.html` dosyasını HTTPS üzerinde herkese açık bir alan adında yayınlayıp Play Console'a gir (KVKK 6698 + GDPR uyumlu).
   - Toplanan veri türlerini (e-posta, profil, mesaj, ses, fotoğraf/video, işlem geçmişi) birebir uygulama davranışıyla eşleştir.
5. **Hesap ve Veri Silme Web URL'si & İnceleme Test Hesabı (Zorunlu):**
   - Uygulama içindeki `SENTINEL X → Hesabı & Verileri Sil` akışına ek olarak `legal/account-deletion.html` sayfasını harici HTTPS URL olarak Play Console Data Safety bölümüne ekle.
   - *App content → Sign-in details* altında Google inceleme ekibi için kalıcı çalışan bir demo test hesabı tanımla.
6. **UGC Moderasyon & Çocuk Güvenliği Standartları (CSAE) Beyanı (Sosyal/Sohbet Zorunluluğu):**
   - Play Console'da **Child Safety Standards** öz-beyanını doldur; `legal/child-safety.html` URL'sini yayınla ve CSAM önleme süreçleri için **isim + iletişim bilgisi (POC)** belirt.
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
