# VEXONA

Yeni nesil sosyal keşif, sesli sohbet odaları, oyun toplulukları, kişiselleştirilebilir avatarlar, dijital hediyeler, **GAME EXCHANGE** ve yönetici panelini tek bir platformda buluşturan mobil-öncelikli web uygulaması (PWA MVP).

## Özellikler

- **Ana Ekran (Keşfet)**: Orb bakiyesi, günlük giriş ödülü (`+150 Orb`), canlı arama, popüler kullanıcı sıralamaları (*Günün*, *Haftanın*, *En Çok Hediye Alan*), 10 oyun kategorisi ve aktif/yeni sesli odalar.
- **Sesli Sohbet Odaları**: Yuvarlak koltuklu oda yapısı (`+` ile oturma/kalkma), mikrofon kontrolü (`getUserMedia` + otomatik simülasyon), konuşan kullanıcı animasyonu, mini sohbet, açılır emoji seçici ve ekranı kaplayan animasyonlu hediye efektleri.
- **Oda Aç & Eşleş**: Kategoriye göre gerçek zamanlı oda eşleştirme, özel/şifreli oda kurma, oda kuralları düzenleme, susturma, moderatör atama ve şikâyet kaydı.
- **5 Sekmeli Alt Navigasyon**: Keşfet, Mesajlar (sohbet/istekler/arkadaşlar), Sosyal Akış (Keşfet/Popüler/Kayıtlılar), Mağaza (Orb paketleri, hediyeler, avatar ürünleri, VIP) ve Profilim.
- **Dijital Karakter / Avatar Atölyesi**: Canlı SVG karakter önizlemesi ve tam kişiselleştirme.
- **GAME EXCHANGE**: Kategori filtreli, favori/raporlama destekli ve yönetici onaylı güvenli ilan panosu.
- **Yönetici Kontrol Paneli**: Kullanıcılar, şikâyet çözümleme, ilan onaylama, mağazaya yeni hediye ekleme ve yeni etkinlik/görev yayınlama.

## Yerel Çalıştırma

```bash
python3 -m http.server 4174 --bind 127.0.0.1
```

Ardından tarayıcıda `http://localhost:4174` adresini açın.
