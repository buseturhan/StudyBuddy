# ExamAce AI — Ürün Gereksinim Belgesi (PRD)

## Ürün Tanımı

Web tabanlı bir öğrenme aracı: kullanıcı metin veya PDF notu sağlar; uygulama Gemini Flash 1.5 ile 5 adet çoktan seçmeli soru üretir ve sınav + sonuç deneyimini sunar.

## Kapsam (MVP)

İlk sürüm tek sayfa akışı (SPA), Türkçe arayüz metinleri ile kullanılabilir olmalıdır.

## Fonksiyonel Gereksinimler

### FR1 — İçerik Sağlama

- Kullanıcı çok satırlı metin alanına not yapıştırabilmeli veya yazabilmeli.
- Kullanıcı PDF dosyası seçebilmeli; uygulama PDF’den çıkarılan metni işleme için kullanabilmeli.
- Boş içerik ile “sınav oluştur” denendiğinde işlem bloklanmalı ve kullanıcı uyarılmalıdır.

### FR2 — Yapay Zeka ile Soru Üretimi

- Uygulama, sağlanan metne dayanarak **tam 5 adet** çoktan seçmeli soru üretmelidir.
- Her soruda **4 şık** bulunmalıdır.
- Üretim **Gemini Flash 1.5** modeli ile yapılmalıdır.
- Model çıktısı **JSON** olarak parse edilebilir yapıda olmalıdır (soru metni, şık listesi, doğru şık indeksi).

### FR3 — Sınav Deneyimi

- Kullanıcı her soru için bir şık seçebilmeli.
- Seçilen şık görsel olarak belirgin olmalı (etkileşimli arayüz).
- Tüm sorular yanıtlanmadan sonuç ekranına geçilmemelidir (veya eksik uyarısı gösterilmelidir — MVP: tüm sorular zorunlu).

### FR4 — Sonuç ve Yeniden Başlatma

- Sınav bittiğinde doğru sayısı veya yüzdesel özet gösterilmelidir.
- Kullanıcı ana akışa dönüp yeni metin/PDF ile tekrar deneyebilmelidir.

## Dışarıda Bırakılanlar (MVP Dışı)

- Kullanıcı hesabı ve bulut kayıt
- Çoklu dil soru üretimi (ileride genişletilebilir)
- Sunucu taraflı API anahtarı gizleme (geliştirme için istemci anahtarı; üretimde backend önerilir)

## Başarı Kriterleri (MVP)

- Ortalama bir not metninden tek tuşla 5 soru üretilebiliyor.
- Akış: Giriş → Veri → İşleme → Sınav → Sonuç eksiksiz çalışıyor.
- Temel hata senaryolarında (API hatası, boş içerik) kullanıcı yönlendiriliyor.
