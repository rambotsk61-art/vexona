# Veri İhlali Müdahale Planı (72 Saat)

Bu doküman, **LOBIYOGO** platformunda olası bir kişisel veri ihlali veya yetkisiz erişim tespit edildiğinde uygulanacak teknik ve operasyonel adımları tanımlar.

## 1. Tespit ve İlk Değerlendirme (0–2. saat)
- **Tetikleyici kaynaklar:** `security_audit_logs`, Cloud Run / Firebase hata ve erişim kayıtları, yönetici paneli uyarıları, kullanıcı veya üçüncü taraf bildirimleri.
- **Sorumlu:** Teknik Sorumlu / Sistem Yöneticisi (`[Ad Soyad / E-posta / Telefon]`)
- **İlk aksiyonlar:**
  - Şüpheli hesap, token, oturum veya API erişimlerini derhâl iptal et.
  - Etkilenen endpoint veya Firestore/Storage kuralını geçici olarak kısıtla.
  - İhlalin başlangıç saatini ve tespit saatini kayıt altına al (72 saatlik süre bu noktadan itibaren izlenir).

## 2. Kapsam Analizi ve Kanıt Koruma (2–12. saat)
- Etkilenen koleksiyonları/tabloları (`users`, `rooms`, `dm_threads`, `listings`, `payments`, `reports` vb.) ve tahmini kullanıcı sayısını belirle.
- Hash-zincirli audit loglarını (`backend/src/security/audit.js`, `security_audit_logs`) ve sunucu erişim kayıtlarını değişmez kopya olarak arşivle.
- Parola özetleri, erişim token’ları, doğrulama kodları ve özel mesaj içeriklerinin açığa çıkıp çıkmadığını doğrula.

## 3. Düzeltme ve Kurtarma (12–24. saat)
- İhlale yol açan yazılım veya yapılandırma hatasını kapat ve test et.
- Sunucu tarafındaki tüm gizli anahtarları döndür (`firebase functions:secrets:set EMAIL_API_KEY`, `OTP_HMAC_SECRET`, diğer API anahtarları).
- Etkilenen kullanıcıların aktif oturumlarını sonlandır ve gerekirse parola sıfırlama zorunluluğu uygula.

## 4. Kurum ve Kullanıcı Bildirimi (24–72. saat)
- **Sorumlu:** Veri Sorumlusu Temsilcisi (`[Ad Soyad / E-posta / Telefon]`)
- Bildirim içeriğinde şunlar yer alır:
  - İhlalin tarihi, tespit zamanı ve özeti
  - Etkilenen kişisel veri kategorileri ve tahmini kişi sayısı
  - İhlalin olası sonuçları ve alınan/alınacak teknik önlemler
  - Kullanıcıların alabileceği önlemler ve iletişim adresi
- İlgili kuruma **en geç 72 saat içinde** ve etkilenen kullanıcılara gecikmeden bildirim yap.

## 5. Kapanış ve Tekrar Önleme
- Olay sonrası kök neden analizini ve uygulanan yama/kural değişikliklerini bu klasörde arşivle.
- Güvenlik tarama betiğini (`scripts/security-scan.sh`) ve otomatik testleri çalıştırarak doğrulama yap.
- İletişim adreslerini ve sorumlu bilgilerini yayın öncesi güncel tut.
