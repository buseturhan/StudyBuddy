# ExamAce AI — Kullanıcı Akışı

Akış uçtan uca beş aşamadan oluşur:

## 1. Giriş (Landing)

Kullanıcı uygulamayı açar. Ürün motto’su ve kısa açıklama ile karşılanır. “Başla” veya eşdeğeri bir çağrı ile bir sonraki adıma geçilir.

## 2. Veri Girişi

Kullanıcı:

- Serbest metin yapıştırabilir veya yazar, **veya**
- PDF dosyası yükleyebilir (içerik metne dönüştürülür).

“Sınav oluştur” ile işleme adımına geçilir; içerik doğrulaması (boş içerik uyarısı) bu aşamada yapılır.

## 3. İşleme

Seçilen metin, Gemini Flash 1.5 ile analiz edilir. Sistem, yapılandırılmış JSON formatında tam **5 çoktan seçmeli soru** üretir. Bu adımda yükleme / işleniyor geri bildirimi gösterilir; hata durumunda kullanıcıya anlaşılır mesaj verilir.

## 4. Sınav

Üretilen 5 soru tek tek veya tek ekranda kart yapısında sunulur. Kullanıcı şıkları seçer; seçimler etkileşimli şekilde güncellenir. Tüm sorular yanıtlandığında sonuç adımına geçilir.

## 5. Sonuç

Doğru / yanlış özeti veya puan gösterilir. Kullanıcı yeni bir sınav için akışı baştan başlatabilir (yeni not / metin ile).

---

**Özet zincir:** Giriş → Veri Girişi → İşleme → Sınav → Sonuç
