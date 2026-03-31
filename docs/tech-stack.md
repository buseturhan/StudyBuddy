# ExamAce AI — Teknoloji Yığını

## Ön Yüz

| Teknoloji | Kullanım Amacı |
|-----------|----------------|
| **React 18** | Bileşen tabanlı UI, tek sayfa akışı |
| **Vite** | Hızlı geliştirme sunucusu ve derleme |
| **Tailwind CSS** | Utility-first stil, tutarlı ve hızlı tasarım |
| **Framer Motion** | Geçiş ve mikro animasyonlar; öğrenci dostu modern his |

## Yapay Zeka

| Servis | Model / API | Kullanım Amacı |
|--------|-------------|----------------|
| **Google Gemini** | **Gemini Flash 1.5** (`gemini-1.5-flash`) | Not metninden JSON formatında 5 çoktan seçmeli soru üretimi |

İstemci tarafında `@google/generative-ai` SDK ile `VITE_GEMINI_API_KEY` ortam değişkeni kullanılır.

## Yardımcı Kütüphaneler

- **pdfjs-dist** (isteğe bağlı / MVP’de): PDF dosyasından metin çıkarma

## Ortam Değişkenleri

- `VITE_GEMINI_API_KEY` — Google AI Studio veya Google Cloud üzerinden alınan API anahtarı (`.env.local`)

## Dağıtım Notu

Üretim ortamında API anahtarının tarayıcıya açılmaması için arka uç proxy önerilir; MVP geliştirmesi için mevcut yapı yeterlidir.
