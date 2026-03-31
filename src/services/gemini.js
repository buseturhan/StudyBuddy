import { GoogleGenerativeAI } from "@google/generative-ai";

// Not: Hesabında /v1beta/models listelenmeyen modeller 404 döndürür.
// Bu nedenle önce REST model listesinden "generateContent" destekleyen bir flash modeli seçiyoruz.
const MODEL_CANDIDATES = [
  // İstenen hedef (hesabında yoksa aşağıdakilerden biri seçilecek)
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-1.5-flash-001",
  "gemini-1.5-flash-8b",
  "gemini-1.5-flash-8b-latest",

  // Hesabında görünüp generateContent destekleyen olası flash modeller
  "gemini-2.5-flash",
  "gemini-2.5-flash-preview-tts",
  "gemini-2.5-flash-image",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-001",
  "gemini-2.0-flash-lite",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
];

const MULTIMODAL_MODEL_CANDIDATES = [
  "gemini-3-flash-preview",
  "gemini-3.1-flash-image-preview",
  "gemini-2.5-flash-image",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

const SYSTEM_INSTRUCTION = `Sen bir uzman eğitmensin. Kullanıcının verdiği ders notlarına dayanarak çoktan seçmeli sorular üretirsin.

KURALLAR:
- İstenen sayıda soru üret.
- Her soruda tam olarak 4 şık olsun.
- correctIndex 0 ile 3 arası (ilk şık 0).
- Sorular ve şıklar Türkçe olsun.
- Sana bir görsel/fotoğraf gönderildiğinde, içindeki metinleri ve matematiksel formülleri analiz et, bunları ders notu gibi işle ve üzerinden sorular üret.
- Her soruda "wrongExplanation" alanında, yanlış şık seçildiğinde neden yanlış olduğunu kısa ve öğretici şekilde açıkla.
- Yanıtın SADECE aşağıdaki JSON şemasına uyan geçerli JSON metni olsun; markdown veya açıklama yazma.

ŞEMA:
{
  "summary": "Dersin kısa özeti",
  "questions": [
    {
      "id": 1,
      "question": "Soru metni",
      "options": ["A şıkkı", "B şıkkı", "C şıkkı", "D şıkkı"],
      "correctIndex": 0,
      "wrongExplanation": "Kısa açıklama",
      "noteReference": "Nottaki ilgili ifade veya bölüm özeti"
    }
  ]
}`;

function getClient() {
  const key = import.meta.env.VITE_GEMINI_API_KEY;
  if (!key || !String(key).trim()) {
    throw new Error("API anahtarı eksik. .env.local dosyasına VITE_GEMINI_API_KEY ekleyin.");
  }
  return new GoogleGenerativeAI(String(key).trim());
}

function getApiKey() {
  const key = import.meta.env.VITE_GEMINI_API_KEY;
  if (!key || !String(key).trim()) {
    throw new Error("API anahtarı eksik. .env.local dosyasına VITE_GEMINI_API_KEY ekleyin.");
  }
  return String(key).trim();
}

function normalizeModelId(id) {
  return String(id).replace(/^models\//, "");
}

let cachedModelsResponse = null;
let cachedSelectedModel = null;
let cachedSelectedMultimodalModel = null;

async function fetchModelList() {
  if (cachedModelsResponse) return cachedModelsResponse;
  const key = getApiKey();
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Model listesi alınamadı (HTTP ${res.status}).`);
  }
  const json = await res.json();
  const models = Array.isArray(json?.models) ? json.models : [];
  cachedModelsResponse = models;
  return models;
}

function supportsGenerateContent(modelEntry) {
  const methods = Array.isArray(modelEntry?.supportedGenerationMethods)
    ? modelEntry.supportedGenerationMethods
    : [];
  return methods.includes("generateContent");
}

async function pickFlashModelFromRest() {
  if (cachedSelectedModel) return cachedSelectedModel;

  const models = await fetchModelList();
  const byId = new Map(models.map((m) => [normalizeModelId(m.name), m]));

  for (const candidate of MODEL_CANDIDATES) {
    const entry = byId.get(candidate);
    if (entry && supportsGenerateContent(entry)) {
      cachedSelectedModel = candidate;
      return candidate;
    }
  }

  const fallback = models.find((m) => {
    const id = normalizeModelId(m.name);
    return id.includes("flash") && supportsGenerateContent(m);
  });
  if (fallback) {
    cachedSelectedModel = normalizeModelId(fallback.name);
    return cachedSelectedModel;
  }

  throw new Error("Flash + generateContent destekleyen model bulunamadı.");
}

async function pickMultimodalModelFromRest() {
  if (cachedSelectedMultimodalModel) return cachedSelectedMultimodalModel;

  const models = await fetchModelList();
  const byId = new Map(models.map((m) => [normalizeModelId(m.name), m]));

  for (const candidate of MULTIMODAL_MODEL_CANDIDATES) {
    const entry = byId.get(candidate);
    if (entry && supportsGenerateContent(entry)) {
      cachedSelectedMultimodalModel = candidate;
      return candidate;
    }
  }

  const fallback = models.find((m) => {
    const id = normalizeModelId(m.name);
    return (id.includes("flash") || id.includes("image")) && supportsGenerateContent(m);
  });
  if (fallback) {
    cachedSelectedMultimodalModel = normalizeModelId(fallback.name);
    return cachedSelectedMultimodalModel;
  }

  throw new Error("Multimodal destekleyen model bulunamadı.");
}

function safeParseJson(text) {
  const cleaned = String(text)
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Model bazen JSON dışı küçük bir ek metin döndürebiliyor; en dıştaki { } bloğunu deneriz.
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first >= 0 && last > first) {
      return JSON.parse(cleaned.slice(first, last + 1));
    }
    throw new Error("JSON parse edilemedi.");
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function normalizeQuestions(rawQuestions, requestedCount) {
  const questions = rawQuestions.slice(0, requestedCount).map((q, i) => {
    const correctIndexRaw =
      typeof q.correctIndex === "number" || q.correctIndex === 0 ? q.correctIndex : q.answer ?? q.correctAnswer;

    const correctIndexNum = (() => {
      if (typeof correctIndexRaw === "number") return correctIndexRaw;
      if (typeof correctIndexRaw === "string") {
        const trimmed = correctIndexRaw.trim();
        if (/^[0-3]$/.test(trimmed)) return Number(trimmed);
        const map = { A: 0, B: 1, C: 2, D: 3 };
        if (trimmed.toUpperCase() in map) return map[trimmed.toUpperCase()];
      }
      return 0;
    })();

    return {
      id: typeof q.id === "number" ? q.id : i + 1,
      question: String(q.question ?? "").trim(),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [],
      correctIndex: Math.min(3, Math.max(0, Number(correctIndexNum) || 0)),
      wrongExplanation: String(q.wrongExplanation ?? q.explanation ?? "").trim(),
      noteReference: String(q.noteReference ?? "").trim(),
    };
  });

  for (const q of questions) {
    if (!q.question || q.options.length !== 4) {
      throw new Error("Bazı sorular eksik veya şık sayısı 4 değil.");
    }
    if (!q.wrongExplanation) {
      q.wrongExplanation = "Yanlış seçenekler, nottaki temel kavramlarla uyuşmuyor.";
    }
    if (!q.noteReference) {
      q.noteReference = "İlgili not bölümü belirlenemedi.";
    }
  }
  return questions;
}

/**
 * @param {string} notes
 * @param {{ questionCount: number; difficulty: "kolay" | "orta" | "zor" }} options
 * @returns {Promise<{ summary: string; questions: Array<{ id: number; question: string; options: string[]; correctIndex: number; wrongExplanation: string; noteReference: string }> }>}
 */
export async function generateQuizFromNotes(notes, options = { questionCount: 5, difficulty: "orta" }) {
  const genAI = getClient();
  const flashModelId = await pickFlashModelFromRest();
  const requestedCount = Math.min(30, Math.max(1, Number(options?.questionCount) || 5));
  const requestedDifficulty = ["kolay", "orta", "zor"].includes(options?.difficulty)
    ? options.difficulty
    : "orta";

  const prompt = `Aşağıdaki notlardan ${requestedCount} adet çoktan seçmeli soru üret.
Zorluk seviyesi: ${requestedDifficulty}
Kurallar: Her soruda 4 şık, correctIndex (0-3), wrongExplanation alanı zorunlu.

Notlar:
---
${String(notes).slice(0, 120_000)}
---`;

  try {
    const model = genAI.getGenerativeModel({
      model: flashModelId,
      systemInstruction: SYSTEM_INSTRUCTION,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = safeParseJson(text);

    if (!parsed?.questions || !Array.isArray(parsed.questions)) {
      throw new Error("Model yanıtı beklenen formatta değil (questions dizisi yok).");
    }

    const questions = normalizeQuestions(parsed.questions, requestedCount);

    if (questions.length !== requestedCount) {
      throw new Error(`Tam ${requestedCount} soru üretilemedi.`);
    }

    return {
      summary: String(parsed.summary ?? "").trim(),
      questions,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("Gemini:", e);
    throw new Error("Sınav oluşturulamadı: " + msg);
  }
}

/**
 * @param {{ mimeType: string; data: string } | File} imagePayload
 * @returns {Promise<string>}
 */
export async function extractTextFromImage(imagePayload) {
  const genAI = getClient();
  const preferredModel = await pickMultimodalModelFromRest();
  let base64 = "";
  let mimeType = "image/jpeg";
  if (imagePayload instanceof File) {
    base64 = await fileToBase64(imagePayload);
    mimeType = imagePayload.type || "image/jpeg";
  } else {
    base64 = String(imagePayload?.data || "");
    mimeType = String(imagePayload?.mimeType || "image/jpeg");
  }

  const candidateModels = Array.from(new Set([preferredModel, ...MULTIMODAL_MODEL_CANDIDATES, ...MODEL_CANDIDATES]));
  let lastErr = null;

  for (const modelId of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({ model: modelId });
      const result = await model.generateContent([
        {
          text:
            "Bu ders notu/kitap/defter görselindeki metni ve matematiksel formülleri analiz et. " +
            "Formülleri metinde anlaşılır biçimde yaz (gerekirse LaTeX benzeri gösterim kullan). " +
            "Sadece çıkarılan temiz not metnini döndür, ekstra açıklama ekleme.",
        },
        {
          inlineData: {
            mimeType,
            data: base64,
          },
        },
      ]);
      return result.response.text().trim();
    } catch (e) {
      lastErr = e;
    }
  }

  const finalMsg = lastErr instanceof Error ? lastErr.message : "Görsel metin çıkarımı başarısız.";
  throw new Error(finalMsg);
}

/**
 * @param {{ notes: string; question: string; options: string[]; correctIndex: number; selectedIndex: number }} payload
 * @returns {Promise<string>}
 */
export async function generatePedagogicalFeedback(payload) {
  const { notes, question, options, correctIndex, selectedIndex } = payload;
  const genAI = getClient();
  const flashModelId = await pickFlashModelFromRest();
  const model = genAI.getGenerativeModel({ model: flashModelId });

  const prompt = `Sen bir uzman eğitmensin.
Kullanıcı aşağıdaki soruyu yanlış cevapladı.

Soru: ${question}
Seçenekler: ${options.map((o, i) => `${i}. ${o}`).join(" | ")}
Kullanıcının seçimi: ${selectedIndex}
Doğru cevap indeksi: ${correctIndex}

Notlar:
---
${String(notes).slice(0, 100_000)}
---

Lütfen şu formatta kısa bir geri bildirim üret:
- "Neden yanlış?": 1-2 cümle
- "Notunda nerede geçiyor?": Nottan kısa bir ilgili ifade veya bölüm
- "Doğru yaklaşım": 1 cümle
`;

  const result = await model.generateContent(prompt);
  return result.response.text().trim();
}

/**
 * @param {string} notes
 * @param {1|3|5} minutes
 * @returns {Promise<string>}
 */
export async function generateTimedSummary(notes, minutes = 3) {
  const genAI = getClient();
  const flashModelId = await pickFlashModelFromRest();
  const model = genAI.getGenerativeModel({ model: flashModelId });

  const minuteValue = [1, 3, 5].includes(Number(minutes)) ? Number(minutes) : 3;
  const targetWords = minuteValue === 1 ? 130 : minuteValue === 3 ? 380 : 650;

  const prompt = `Sen bir uzman eğitmensin.
Bu notu ${minuteValue} dakikada okunacak şekilde, en kritik yerlere odaklanarak özetle.

Kurallar:
- Dil: Türkçe
- Yaklaşık kelime hedefi: ${targetWords}
- Konu akışını bozmadan maddeli ve anlaşılır yaz.
- Sınav için kritik kavramları özellikle vurgula.
- Sadece özet metnini döndür.

Notlar:
---
${String(notes).slice(0, 120_000)}
---`;

  const result = await model.generateContent(prompt);
  return result.response.text().trim();
}