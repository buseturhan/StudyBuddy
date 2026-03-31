# StudyBuddy

StudyBuddy, ders notlarını yapay zeka ile analiz edip quiz üreten, sesli özet sunan ve çalışma geçmişini saklayan modern bir AI Eğitim Asistanı uygulamasıdır.

## Proje Amacı

- Öğrencilerin metin, PDF veya görsel notlarını hızlıca çalışılabilir hale getirmek
- Notlardan otomatik çoktan seçmeli sınav üretmek
- Hatalı cevaplarda pedagojik geri bildirim vermek
- Geçmiş çalışmaları takip ederek tekrar çözme döngüsünü kolaylaştırmak

## Öne Çıkan Özellikler

- Google ile giriş (Firebase Authentication)
- Firestore tabanlı çalışma geçmişi
- Metin + PDF + görsel (multimodal) not analizi
- AI destekli quiz üretimi (1-30 soru, zorluk seviyesi seçimi)
- Sesli özet paneli (Web Speech API)
- Yanlış cevaplar için:
  - Neden yanlış?
  - Notta ilgili bölüm
  - Derin hata analizi
- Geçmişten "Tekrar Çöz" akışı

## Teknoloji Yığını

- Frontend: React + Vite
- UI/UX: Tailwind CSS + Framer Motion
- AI: Google Gemini Flash ailesi (Gemini 1.5 Flash hedefli; ortam desteğine göre uyumlu Flash modellerine fallback)
- Kimlik Doğrulama: Firebase Authentication (Google)
- Veritabanı: Cloud Firestore

## Mimari Akış

1. Kullanıcı Google ile giriş yapar.
2. Not içeriği metin/PDF/görsel olarak alınır.
3. Gemini ile:
   - Not özeti
   - Quiz soruları
   - Pedagojik geri bildirim üretilir.
4. Sonuç ekranında performans gösterilir.
5. Çalışma verileri kullanıcı UID'si ile Firestore'a kaydedilir.
6. Kullanıcı geçmiş çalışmalarını açabilir veya tekrar çözebilir.

## Kurulum

### 1) Gereksinimler

- Node.js 18+
- npm
- Firebase projesi
- Gemini API anahtarı

### 2) Bağımlılıkları yükle

```bash
npm install
```

### 3) Ortam değişkenleri

Kök dizinde `.env.local` oluşturup aşağıyı doldur:

```env
VITE_GEMINI_API_KEY=
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

### 4) Firebase ayarları

- Authentication > Sign-in method > Google: Enabled
- Firestore Database: Enabled
- Authentication > Settings > Authorized domains: localhost ve deploy domaini eklensin

### 5) Uygulamayı çalıştır

```bash
npm run dev
```

### 6) Production build

```bash
npm run build
npm run preview
```

## Firestore Veri Yapısı (Özet)

Koleksiyon: `quizHistory`

- `uid`: string
- `notesPreview`: string
- `notesContent`: string
- `summary`: string
- `questions`: array
- `answers`: array
- `score`: object
- `settings`: object (`questionCount`, `difficulty`)
- `sourceType`: `text | pdf | image`
- `createdAt`: serverTimestamp

## Güvenlik Notu

Bu proje şu anda istemci tarafı ortam değişkenleri ile çalışır. Üretim ortamında Gemini çağrılarını backend/proxy üzerinden geçirmek, API anahtarını sunucu tarafında saklamak için önerilir.

## Scripts

- `npm run dev` - Geliştirme sunucusu
- `npm run build` - Production build
- `npm run preview` - Build çıktısını lokal önizleme

## Lisans

Buildathon/demo amaçlı geliştirilmiştir.
