# PROJECT SENTINEL X — VEXONA Security & Trust Architecture

Bu doküman, **VEXONA** (`rambotsk61-art/vexona`) platformunun mevcut mimari analizini, bu depoda **gerçekten uygulanmış ve test edilmiş istemci tarafı güvenlik kontrollerini** ve canlı üretim ortamına geçerken **sunucu/veritabanı/mobil katmanda mutlaka uygulanması gereken mimariyi** şeffaf biçimde tanımlar.

> **Önemli Dürüstlük Notu:** Mevcut depo bir **istemci tarafı PWA MVP** (`HTML/CSS/JS + localStorage`) olduğu için gerçek Argon2id parola hashleme, TLS, KMS, sunucu tarafı RBAC/IDOR engelleme, gerçek WebAuthn/Passkey/TOTP, uçtan uca şifreleme (E2EE) ve değiştirilemez sunucu denetim günlükleri **henüz üretim backend'i olmadığı için uygulanmamıştır**. İstemci tarafındaki kontroller yalnızca savunma derinliği (defense-in-depth), giriş hijyeni ve demo denetim amaçlıdır.

---

## 1. Mevcut Mimari Risk Analizi

| Öncelik | Bulgu | Mevcut Durum | Üretim Çözümü |
|---|---|---|---|
| **KRİTİK** | Sunucu tarafı yetkilendirme & kalıcı DB yok | `orbs`, `role`, `admin`, `room.ownerId` istemcide `localStorage`'da | PostgreSQL/Firestore + sunucu tarafı JWT/Session + RBAC/IDOR kontrolü |
| **KRİTİK** | Parola / kimlik doğrulama backend'i yok | Demo giriş ekranı + istemci güçlü parola doğrulayıcı | Sunucuda **Argon2id** (m=64MB, t=3, p=1), WebAuthn/Passkey, TOTP 2FA |
| **YÜKSEK** | Düz metin oda şifresi | **Düzeltildi (demo):** `SHA-256 + salt` ile özetleniyor | Sunucuda Argon2id / bcrypt + rate limit |
| **YÜKSEK** | CSP & Referrer politikası eksikti | **Düzeltildi:** `index.html` içine CSP ve `strict-origin-when-cross-origin` eklendi | HTTP response header olarak `Content-Security-Policy`, `HSTS`, `X-Content-Type-Options: nosniff` |
| **YÜKSEK** | Spam / oltalama / bot koruması yoktu | **Düzeltildi (istemci):** `js/security.js` rate limiter, oltalama/URL tarayıcı ve davranışsal bot sezgiseli eklendi | Redis sliding-window rate limit + sunucu tarafı risk skoru servisi |
| **ORTA** | Aktif oturum, KVKK dışa aktarım, hash-zincirli kayıt yoktu | **Düzeltildi (demo):** Güvenlik Merkezi modalına eklendi | Sunucu oturum tablosu + imzalı KVKK export job + WORM/append-only SIEM |
| **ORTA** | Yönetici paneli ek doğrulamasız açılıyordu | **Düzeltildi (demo):** Yeniden doğrulama kapısı eklendi (`2026`) | Sunucuda zorunlu Passkey/TOTP + ikinci onay (dual control) + IP/cihaz denetimi |

---

## 2. Bu Depoda Gerçekten Uygulanan Kontroller (`js/security.js`)

- **CSP & Referrer Headers**: [index.html](index.html) içinde `default-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'` ve `strict-origin-when-cross-origin`.
- **Güvenli Çıktı Kaçışı**: `esc()` / `SENTINEL.escAttr()` ile XSS hijyeni.
- **Güçlü Parola Politikası**: `SENTINEL.validatePassword()` (en az 10 karakter, büyük/küçük harf, rakam, özel karakter).
- **Oda Şifresi Özetleme**: `SENTINEL.hashRoomSecret()` — Web Crypto `SHA-256 + salt` (düz metin saklanmaz).
- **Kayan Pencere Hız Sınırı (Rate Limiting)**: `SENTINEL.checkRateLimit()` — oda şifresi denemeleri, oda sohbeti, DM ve yönetici doğrulamasında aktif.
- **Spam, Oltalama & Zararlı URI Filtresi**: `SENTINEL.analyzeContentRisk()` — `javascript:`, `data:text/html`, IP literal URL, URL kısaltıcıları, sahte çekiliş/bedava Orb ifadeleri ve 15 sn içi tekrarlı spam mesajları engellenir.
- **Davranışsal Bot Sezgiseli**: `SENTINEL.recordBehavior()` — hızlı takip/beğeni patlamalarında kalıcı kapatma yerine yumuşak bekleme süresi (cooldown) uygular.
- **Medya Magic-Byte İmza Doğrulama**: `SENTINEL.validateMediaSignature()` — PNG, JPEG, GIF, WebP gerçek dosya imzalarını ve 5 MB sınırını doğrular.
- **SHA-256 Hash-Zincirli Güvenlik Günlüğü**: `SENTINEL.logSecurityEvent()` — parola, token veya özel mesaj içeriği **asla** loglanmaz.
- **Aktif Oturum Yönetimi**: Tekli ve toplu oturum sonlandırma (`revokeSession`, `revokeOtherSessions`).
- **KVKK / GDPR Veri Dışa Aktarımı**: `SENTINEL.exportUserDataKVKK()` — gizli alanları dışarıda bırakarak JSON indirir.
- **Yönetici Yeniden Doğrulama Kapısı**: Demo 2FA/PIN kilidi ve tek tıkla kilitleme (`lockAdminPanel`).

---

## 3. Üretim Backend, Veritabanı, API & Mobil Yol Haritası

### A. Kimlik Doğrulama & Hesap Ele Geçirme Koruması
- **Tehdit**: Brute force, credential stuffing, token hırsızlığı, kullanıcı adı tarama (enumeration).
- **Çözüm**:
  - `Argon2id` parola hash + pepper (KMS'de tutulur).
  - Kısa ömürlü JWT (`15 dk`) + `HttpOnly; Secure; SameSite=Strict` refresh token rotation (reuse detection).
  - Passkey (WebAuthn), TOTP 2FA ve kurtarma kodları.
  - Giriş/kayıt/sıfırlama yanıtlarında genel hata mesajı (account enumeration engeli).
  - Şifre değişiminde veya şüpheli cihaz girişinde tüm diğer oturumların iptali (`token_version++`).
- **DB**: `users`, `user_sessions`, `mfa_factors`, `password_reset_tokens` (tek kullanımlık SHA-256 hash, 15 dk TTL).
- **Test**: OWASP ASVS V2/V3 testleri; 10 hatalı girişte kademeli gecikme, eski refresh token kullanımında zincir iptali.

### B. Mesajlaşma, Sosyal Etkileşim & E2EE
- **Tehdit**: Spam, oltalama, taciz, özel mesaj sızıntısı.
- **Çözüm**:
  - Özel mesaj erişimi yalnızca `conversation_participants` üyelik kontrolüyle (IDOR/BOLA engeli).
  - Gerçek E2EE vaat edilecekse **Signal Protocol / Double Ratchet** veya **MLS** kullanılmalı; yalnızca DB şifrelemesi E2EE olarak sunulmamalıdır.
  - Zararlı URL itibar kontrolü (Safe Browsing / izole sandbox worker).

### C. İçerik & Medya Güvenliği
- **Tehdit**: Zararlı dosya yükleme, SVG/HTML XSS, doğrudan public bucket sızıntısı.
- **Çözüm**:
  - Yüklemeleri ana API'den izole presigned upload URL + virüs/malware tarama worker + re-encoding pipeline.
  - Özel bucket + süreli imzalı CDN erişim URL'leri (`5-15 dk TTL`).

### D. API, Veritabanı & Ekonomi (Orb) Güvenliği
- **Tehdit**: IDOR/BOLA, bakiye manipülasyonu, çift harcama (race condition), SQL/NoSQL injection.
- **Çözüm**:
  - Tüm Orb bakiye, hediye ve mağaza işlemleri **yalnızca sunucu tarafı veritabanı transaction (`SERIALIZABLE` / atomic ledger)** ile yürütülür.
  - Google Play Billing & Apple StoreKit 2 makbuz doğrulaması sunucuda yapılır.
  - Parametreli sorgular, en az yetkili DB kullanıcısı, TLS 1.3 + KMS anahtar rotasyonu.

### E. Yönetici, Moderatör & Yapay Zekâ Güvenliği
- **Tehdit**: Yetki yükseltme, prompt injection, veri ifşası.
- **Çözüm**:
  - RBAC + ABAC, yönetici için zorunlu donanım anahtarı/Passkey MFA ve kritik işlemlerde ikinci onay.
  - Değiştirilemez (append-only / WORM) denetim günlüğü.
  - Yapay zekâ asistan/moderasyon servisi **hiçbir zaman** gerçek erişim kontrolünün yerine geçmez; prompt injection için sistem/kullanıcı katman ayrımı ve yüksek riskli aksiyonlarda insan onayı zorunludur.

### F. Çocuk & Hassas Kullanıcı Güvenliği
- Varsayılan en yüksek gizlilik (kapalı DM istekleri, yabancı mesaj filtresi).
- Yaş doğrulamasında minimum veri toplama (ham kimlik görselleri doğrulama sonrası silinir).

### G. Olay Müdahalesi & Yayın Öncesi Testler
- Merkezi SIEM korelasyonu: `event_type`, `severity`, `affected_user_id`, `action_taken` (parola/token/özel mesaj içeriği hariç).
- Yayın öncesi zorunlu kontrol listesi: **OWASP MASVS**, **OWASP ASVS**, **OWASP API Security Top 10**, penetrasyon testi, yük/kötüye kullanım testi ve yedekten geri yükleme (DR) tatbikatı.
