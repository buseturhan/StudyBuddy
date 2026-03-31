import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Header from "./components/Header.jsx";
import FileUpload from "./components/FileUpload.jsx";
import QuizCard from "./components/QuizCard.jsx";
import {
  extractTextFromImage,
  generatePedagogicalFeedback,
  generateQuizFromNotes,
  generateTimedSummary,
} from "./services/gemini.js";
import {
  getFirebaseAuth,
  getQuizHistory,
  isFirebaseReady,
  saveQuizToHistory,
  signInWithGoogle,
  signOutUser,
} from "./services/firebase.js";
import { onAuthStateChanged } from "firebase/auth";

const steps = {
  welcome: "welcome",
  input: "input",
  processing: "processing",
  quiz: "quiz",
  results: "results",
};

function scoreAnswers(questions, userAnswers) {
  let correct = 0;
  questions.forEach((q, i) => {
    if (userAnswers[i] === q.correctIndex) correct += 1;
  });
  return { correct, total: questions.length, percent: Math.round((correct / questions.length) * 100) };
}

export default function App() {
  const [activeTab, setActiveTab] = useState("quiz");
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState("");
  const [signInBusy, setSignInBusy] = useState(false);
  const [step, setStep] = useState(steps.welcome);
  const [notes, setNotes] = useState("");
  const [questions, setQuestions] = useState([]);
  const [userAnswers, setUserAnswers] = useState([]);
  const [processError, setProcessError] = useState("");
  const [score, setScore] = useState(null);
  const [summary, setSummary] = useState("");
  const [studySummary, setStudySummary] = useState("");
  const [summaryDuration, setSummaryDuration] = useState(3);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [speechCursor, setSpeechCursor] = useState(-1);
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState("orta");
  const [inputSource, setInputSource] = useState("text");
  const [history, setHistory] = useState([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [isHistoryView, setIsHistoryView] = useState(false);
  const [feedbackMap, setFeedbackMap] = useState({});
  const [feedbackLoadingMap, setFeedbackLoadingMap] = useState({});
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);

  useEffect(() => {
    if (!isFirebaseReady()) return undefined;
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser || null);
      if (!firebaseUser) {
        setHistory([]);
      }
    });
    return unsub;
  }, []);

  const resetFlow = useCallback(() => {
    setStep(steps.welcome);
    setNotes("");
    setQuestions([]);
    setUserAnswers([]);
    setProcessError("");
    setScore(null);
    setSummary("");
    setStudySummary("");
    setSummaryDuration(3);
    setIsHistoryView(false);
    setFeedbackMap({});
    setFeedbackLoadingMap({});
    setSpeechCursor(-1);
    setInputSource("text");
  }, []);

  useEffect(() => {
    return () => {
      if (window?.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startInput = () => {
    if (!user) return;
    setProcessError("");
    setStep(steps.input);
  };

  const handleSignIn = async () => {
    if (signInBusy) return;
    setAuthError("");
    setSignInBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      const code = e?.code || "";
      // Kullanıcı popup'ı kapattığında veya ikinci popup isteğinde hata mesajı göstermeyelim.
      if (code === "auth/cancelled-popup-request" || code === "auth/popup-closed-by-user") {
        // popup closed/cancelled intentionally by user; no UI error needed
      } else {
        const msg = e instanceof Error ? e.message : "Google girişi başarısız.";
        setAuthError(msg);
      }
    } finally {
      setSignInBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError("");
    try {
      await signOutUser();
      setStep(steps.welcome);
      setActiveTab("quiz");
      setNotes("");
      setSummary("");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Çıkış başarısız.";
      setAuthError(msg);
    }
  };

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setHistoryBusy(true);
    setHistoryError("");
    try {
      const rows = await getQuizHistory(user.uid);
      setHistory(rows);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Geçmiş yüklenemedi.";
      setHistoryError(msg);
    } finally {
      setHistoryBusy(false);
    }
  }, [user]);

  useEffect(() => {
    if (activeTab === "history" && user) {
      void loadHistory();
    }
  }, [activeTab, user, loadHistory]);

  const handleSubmitNotes = async (text) => {
    if (!user) {
      setProcessError("Sınav oluşturmak için Google ile giriş yapmalısın.");
      return;
    }
    setProcessError("");
    setStep(steps.processing);
    try {
      const { questions: qs, summary: generatedSummary } = await generateQuizFromNotes(text, {
        questionCount,
        difficulty,
      });
      setNotes(text);
      setQuestions(qs);
      setSummary(generatedSummary || "");
      setStudySummary((prev) => prev || generatedSummary || "");
      setIsHistoryView(false);
      setFeedbackMap({});
      setFeedbackLoadingMap({});
      setStep(steps.quiz);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sınav oluşturulamadı.";
      setProcessError(msg);
      setStep(steps.input);
    }
  };

  const onQuizComplete = (answers) => {
    const s = scoreAnswers(questions, answers);
    setUserAnswers(answers);
    setScore(s);
    setIsHistoryView(false);
    setStep(steps.results);
    if (user) {
      void saveQuizToHistory({
        uid: user.uid,
        notes,
        summary: summary || studySummary,
        questions,
        answers,
        score: s,
        settings: {
          questionCount,
          difficulty,
        },
        sourceType: inputSource,
      });
    }
  };

  const handleImageTextExtraction = useCallback(async (imagePayload) => {
    const text = await extractTextFromImage(imagePayload);
    return text;
  }, []);

  const speakSummary = () => {
    const text = (studySummary || summary || "").trim();
    if (!text || !window?.speechSynthesis) return;
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setSpeechCursor(-1);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "tr-TR";
    utter.rate = 1;
    utter.onboundary = (event) => {
      if (typeof event.charIndex === "number") {
        setSpeechCursor(event.charIndex);
      }
    };
    utter.onend = () => {
      setIsSpeaking(false);
      setSpeechCursor(-1);
    };
    utter.onerror = () => {
      setIsSpeaking(false);
      setSpeechCursor(-1);
    };
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handlePrepareTimedSummary = async () => {
    if (!notes.trim()) return;
    setSummaryBusy(true);
    setProcessError("");
    try {
      const generated = await generateTimedSummary(notes, summaryDuration);
      setStudySummary(generated);
      setSummary(generated);
      setSpeechCursor(-1);
      if (window?.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      setTimeout(() => {
        speakSummary();
      }, 120);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sesli özet hazırlanamadı.";
      setProcessError(msg);
    } finally {
      setSummaryBusy(false);
    }
  };

  const runPedagogicalFeedback = useCallback(
    async (q, idx) => {
      try {
        setFeedbackLoadingMap((prev) => ({ ...prev, [idx]: true }));
        const selectedIndex = userAnswers[idx];
        const text = await generatePedagogicalFeedback({
          notes,
          question: q.question,
          options: q.options,
          selectedIndex,
          correctIndex: q.correctIndex,
        });
        setFeedbackMap((prev) => ({ ...prev, [idx]: text }));
      } catch (e) {
        setFeedbackMap((prev) => ({
          ...prev,
          [idx]: "Detaylı analiz üretilemedi. Lütfen tekrar dene.",
        }));
      } finally {
        setFeedbackLoadingMap((prev) => ({ ...prev, [idx]: false }));
      }
    },
    [notes, userAnswers],
  );

  useEffect(() => {
    if (step !== steps.results || !questions.length || !notes.trim()) return;
    const wrongIndexes = questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q, idx }) => userAnswers[idx] != null && userAnswers[idx] !== q.correctIndex)
      .map(({ idx }) => idx);

    wrongIndexes.forEach((idx) => {
      if (!feedbackMap[idx] && !feedbackLoadingMap[idx]) {
        void runPedagogicalFeedback(questions[idx], idx);
      }
    });
  }, [step, questions, userAnswers, notes, feedbackMap, feedbackLoadingMap, runPedagogicalFeedback]);

  const stats = useMemo(
    () => [
      { label: "Soru Sayısı", value: String(questionCount) },
      { label: "Zorluk", value: difficulty },
      { label: "Sesli Özet", value: `${summaryDuration} dk` },
      { label: "Mod", value: "AI Eğitim Asistanı" },
    ],
    [difficulty, questionCount, summaryDuration],
  );

  const renderSpeechText = () => {
    if (!studySummary) {
      return 'Henüz özet hazırlanmadı. Süre seçip "Sesli Özeti Hazırla" butonuna tıkla.';
    }
    if (speechCursor <= 0) return studySummary;
    return (
      <>
        <span className="rounded bg-indigo-100 px-0.5 text-indigo-900">{studySummary.slice(0, speechCursor)}</span>
        <span>{studySummary.slice(speechCursor)}</span>
      </>
    );
  };

  const handleHistoryClick = (item) => {
    try {
      if (!item) {
        setHistoryError("Seçilen kayıt okunamadı.");
        return;
      }
      if (!Array.isArray(item.questions) || !Array.isArray(item.answers)) {
        setHistoryError("Bu kayıt için soru veya cevap bilgisi eksik.");
        return;
      }

      const qs = item.questions;
      const ans = item.answers;
      const sc =
        item.score && typeof item.score.correct === "number" && typeof item.score.total === "number"
          ? item.score
          : scoreAnswers(qs, ans);

      setQuestions(qs);
      setUserAnswers(ans);
      setScore(sc);
      setNotes(item.notesContent || item.notesPreview || "");
      setSummary(item.summary || "");
      setStudySummary(item.summary || "");
      setInputSource(item.sourceType || "text");
      setFeedbackMap({});
      setFeedbackLoadingMap({});
      if (item.settings) {
        setQuestionCount(item.settings.questionCount || qs.length || 5);
        setDifficulty(item.settings.difficulty || "orta");
      }

      setActiveTab("quiz");
      setIsHistoryView(true);
      setStep(steps.results);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Geçmiş kaydı açılamadı.";
      setHistoryError(msg);
    }
  };

  const handleRetryFromHistory = (item) => {
    try {
      const restoredNotes = String(item?.notesContent || item?.notesPreview || "").trim();
      if (!restoredNotes) {
        setHistoryError("Bu çalışma için yeniden çözülebilecek not içeriği bulunamadı.");
        return;
      }

      setActiveTab("quiz");
      setStep(steps.input);
      setNotes(restoredNotes);
      setSummary(item?.summary || "");
      setStudySummary(item?.summary || "");
      setQuestions([]);
      setUserAnswers([]);
      setScore(null);
      setIsHistoryView(false);
      setFeedbackMap({});
      setFeedbackLoadingMap({});
      setInputSource(item?.sourceType || "text");

      if (item?.settings) {
        setQuestionCount(item.settings.questionCount || 5);
        setDifficulty(item.settings.difficulty || "orta");
      }

      if (item?.sourceType === "image") {
        setProcessError(
          "Bu çalışma görselden oluşturulmuştu. Metin geri yüklendi; istersen yeni görsel yükleyerek tekrar işleyebilirsin.",
        );
      } else {
        setProcessError("");
      }

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setHistoryError("Tekrar çözme başlatılamadı.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50/60 via-slate-50 to-slate-100 pb-16">
      <Header user={user} onSignIn={handleSignIn} onSignOut={handleSignOut} signInBusy={signInBusy} />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {authError ? (
          <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">{authError}</p>
        ) : null}

        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-200 bg-white/80 px-4 py-3 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{s.label}</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mb-6 flex gap-2 rounded-2xl bg-white/70 p-1.5 shadow-sm ring-1 ring-slate-200/70">
          <button
            type="button"
            onClick={() => setActiveTab("quiz")}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "quiz" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Quiz Oluştur
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            disabled={!user}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "history" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Geçmiş Çalışmalarım
          </button>
        </div>

        {!isFirebaseReady() ? (
          <p className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">
            Firebase ortam değişkenleri eksik. Google giriş ve geçmiş özellikleri çalışmayacak.
          </p>
        ) : null}

        {activeTab === "history" ? (
          <motion.section
            key="history-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-slate-200/80 bg-white/90 p-5 shadow-lg shadow-slate-200/50 sm:p-8"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Geçmiş Çalışmalarım</h2>
              <button
                type="button"
                onClick={() => void loadHistory()}
                disabled={historyBusy || !user}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-200 disabled:opacity-60"
              >
                Yenile
              </button>
            </div>

            {!user ? (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Geçmişi görmek için önce giriş yap.</p>
            ) : historyBusy ? (
              <p className="text-sm text-slate-500">Geçmiş yükleniyor...</p>
            ) : historyError ? (
              <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{historyError}</p>
            ) : history.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Henüz kayıtlı bir quiz bulunmuyor.</p>
            ) : (
              <div className="space-y-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/80"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                          Başarı Oranı: %{item?.score?.percent ?? 0}
                        </span>
                        <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          Son Çözme Tarihi:{" "}
                          {item.createdAt?.seconds
                            ? new Date(item.createdAt.seconds * 1000).toLocaleDateString("tr-TR")
                            : "Bilinmiyor"}
                        </span>
                        <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                          Kaynak: {item?.sourceType === "image" ? "Görsel" : item?.sourceType === "pdf" ? "PDF" : "Metin"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleHistoryClick(item)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Aç
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRetryFromHistory(item)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          🔄 Tekrar Çöz
                        </button>
                      </div>
                    </div>

                    <p className="text-sm font-semibold text-slate-900">
                      Sonuç: {item?.score?.correct ?? 0}/{item?.score?.total ?? 0} ({item?.score?.percent ?? 0}%)
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Ayarlar: {item?.settings?.questionCount ?? item?.score?.total ?? 0} soru,{" "}
                      {item?.settings?.difficulty ?? "orta"}
                    </p>
                    {item.summary ? (
                      <p className="mt-2 line-clamp-2 text-xs text-indigo-700">Özet: {item.summary}</p>
                    ) : null}
                    <p className="mt-2 text-sm text-slate-700">{item.notesPreview || "Not önizlemesi yok."}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        ) : (
        <>
        {notes.trim() ? (
          <motion.section
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-indigo-900">Opsiyonel Süper Güç: AI Sesli Özet Hazırla</p>
                <p className="text-xs text-indigo-700/80">
                  API maliyetini korumak için özet yalnızca "Özeti Başlat" dediğinde üretilir.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAudioPanelOpen((v) => !v)}
                className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                {audioPanelOpen ? "Paneli Kapat" : "Paneli Aç"}
              </button>
            </div>

            {audioPanelOpen ? (
              <div className="mt-4 space-y-3 rounded-xl border border-indigo-100 bg-white/90 p-4">
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: 1, label: "1 dk (Hızlı)" },
                    { value: 3, label: "3 dk (Standart)" },
                    { value: 5, label: "5 dk (Detaylı)" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSummaryDuration(opt.value)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        summaryDuration === opt.value
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-indigo-100 hover:text-indigo-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrepareTimedSummary}
                    disabled={summaryBusy || !notes.trim()}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                  >
                    {summaryBusy ? "Hazırlanıyor..." : "Özeti Başlat"}
                  </button>
                  <button
                    type="button"
                    onClick={speakSummary}
                    disabled={!studySummary}
                    className="rounded-xl border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                  >
                    {isSpeaking ? "Durdur" : "Oynat"}
                  </button>
                </div>

                {studySummary ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Podcast Player</p>
                    <p className="whitespace-pre-wrap text-sm text-slate-700">{renderSpeechText()}</p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </motion.section>
        ) : null}
        <AnimatePresence mode="wait">
          {step === steps.welcome && (
            <motion.section
              key="welcome"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35 }}
              className="rounded-3xl border border-slate-200/80 bg-white/90 px-6 py-10 text-center shadow-lg shadow-slate-200/50 sm:px-10 sm:py-14"
            >
              <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">StudyBuddy</p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Yapay Zeka Destekli Eğitim Asistanın
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                Ders notu, PDF veya görsel yükle; StudyBuddy içerikten özet çıkarır, soru üretir ve hatalarını
                pedagojik biçimde analiz eder.
              </p>
              {!user ? (
                <p className="mx-auto mt-4 max-w-xl rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">
                  Sınav oluşturmak ve not yüklemek için önce Google ile giriş yapmalısın.
                </p>
              ) : null}
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={startInput}
                disabled={!user}
                className="mt-8 inline-flex rounded-2xl bg-indigo-600 px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:bg-indigo-500"
              >
                Başla
              </motion.button>
            </motion.section>
          )}

          {step === steps.input && (
            <motion.section
              key="input"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="rounded-3xl border border-slate-200/80 bg-white/90 p-5 shadow-lg shadow-slate-200/50 sm:p-8"
            >
              <h2 className="text-xl font-bold text-slate-900">Veri girişi</h2>
              <p className="mt-1 text-sm text-slate-600">
                Metin yaz / yapıştır veya PDF yükle; ardından sınav oluşturulacak.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Soru Sayısı (1-30)</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={questionCount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setQuestionCount(Number.isNaN(val) ? 5 : Math.min(30, Math.max(1, val)));
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    disabled={!user}
                  />
                </label>

                <label className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Zorluk Seviyesi</span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    disabled={!user}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="kolay">Kolay</option>
                    <option value="orta">Orta</option>
                    <option value="zor">Zor</option>
                  </select>
                </label>
              </div>
              {processError ? (
                <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
                  {processError}
                </p>
              ) : null}
              <div className="mt-6">
                <FileUpload
                  value={notes}
                  onChange={setNotes}
                  onSubmit={handleSubmitNotes}
                  onExtractImageText={handleImageTextExtraction}
                  onSourceChange={setInputSource}
                  disabled={!user}
                  submitLabel="Sınav oluştur"
                />
              </div>
              {!user ? (
                <p className="mt-3 text-sm text-amber-700">Not yükleme ve sınav oluşturma için giriş gerekiyor.</p>
              ) : null}
              <button
                type="button"
                onClick={resetFlow}
                className="mt-6 text-sm font-medium text-slate-500 hover:text-slate-800"
              >
                ← Ana sayfa
              </button>
            </motion.section>
          )}

          {step === steps.processing && (
            <motion.section
              key="processing"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/90 px-6 py-16 shadow-lg shadow-slate-200/50 sm:py-20"
            >
              <motion.div
                className="absolute inset-0 bg-[radial-gradient(circle_at_top,#c7d2fe_0%,transparent_50%)]"
                animate={{ opacity: [0.4, 0.8, 0.4] }}
                transition={{ repeat: Infinity, duration: 2.4 }}
              />
              <div className="relative mx-auto flex w-full max-w-md flex-col items-center">
                <div className="relative">
                  <motion.span
                    className="absolute inset-0 rounded-full bg-indigo-300/50"
                    animate={{ scale: [1, 1.55, 1], opacity: [0.8, 0, 0.8] }}
                    transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
                  />
                  <motion.span
                    className="absolute inset-0 rounded-full bg-violet-300/40"
                    animate={{ scale: [1, 1.85, 1], opacity: [0.7, 0, 0.7] }}
                    transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
                  />
                  <motion.div
                    className="relative h-16 w-16 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 shadow-lg shadow-indigo-400/40"
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 2.2, ease: "linear" }}
                  />
                </div>
              </div>
              <p className="relative mt-8 text-center text-base font-semibold text-slate-800">
                Yapay zeka sınavını hazırlıyor...
              </p>
              <p className="relative mt-2 max-w-sm text-center text-sm text-slate-500">
                Gemini 3 Flash ile {questionCount} adet {difficulty} seviye soru ve ders özeti üretiliyor.
              </p>
              <div className="relative mt-6 flex items-center gap-2">
                {[0, 1, 2].map((dot) => (
                  <motion.span
                    key={dot}
                    className="h-2.5 w-2.5 rounded-full bg-indigo-500"
                    animate={{ y: [0, -6, 0], opacity: [0.5, 1, 0.5] }}
                    transition={{ repeat: Infinity, duration: 0.9, delay: dot * 0.12 }}
                  />
                ))}
              </div>
            </motion.section>
          )}

          {step === steps.quiz && questions.length > 0 && (
            <motion.section
              key="quiz"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-3xl border border-slate-200/80 bg-white/90 p-5 shadow-lg shadow-slate-200/50 sm:p-8"
            >
              <h2 className="text-xl font-bold text-slate-900">Sınav</h2>
              <p className="mt-1 text-sm text-slate-600">Her soruda bir şık seç; ilerlemeni üstte görebilirsin.</p>
              <div className="mt-8">
                <QuizCard questions={questions} onComplete={onQuizComplete} onCancel={() => setStep(steps.input)} />
              </div>
            </motion.section>
          )}

          {step === steps.results && score && (
            <motion.section
              key="results"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white/90 shadow-lg shadow-slate-200/50"
            >
              <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-10 text-center text-white sm:px-10">
                <p className="text-sm font-medium text-indigo-100">
                  {isHistoryView ? "Geçmiş Çalışma" : "Sonuç"}
                </p>
                <p className="mt-2 text-4xl font-bold tracking-tight">
                  {score.correct}/{score.total}
                </p>
                <p className="mt-1 text-lg text-indigo-100">{score.percent}% doğru</p>
              </div>
              <div className="space-y-3 px-6 py-6 sm:px-8">
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-indigo-900">Ders Özeti</p>
                    <button
                      type="button"
                      onClick={speakSummary}
                      className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
                    >
                      {isSpeaking ? "Durdur" : "Sesli Dinle"}
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-indigo-900/90">{summary || "Özet bulunamadı."}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-800">Kaynak Notlar</p>
                  <p className="mt-2 text-sm text-slate-600">{notes || "Not metni bulunamadı."}</p>
                </div>
                {questions.map((q, i) => {
                  const ua = userAnswers[i];
                  const ok = ua === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border px-4 py-3 text-sm ${ok ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60"}`}
                    >
                      <p className="font-medium text-slate-900">
                        {i + 1}. {q.question}
                      </p>
                      <p className="mt-1 text-slate-600">
                        Senin cevabın: {ua != null ? q.options[ua] : "—"}
                        {!ok ? (
                          <>
                            <span className="block text-emerald-800">Doğru: {q.options[q.correctIndex]}</span>
                            <span className="mt-1 block rounded-lg bg-white/70 px-3 py-2 text-slate-700 ring-1 ring-rose-200">
                              <strong>Neden Yanlış?</strong> {q.wrongExplanation}
                            </span>
                            <span className="mt-2 block rounded-lg bg-indigo-50 px-3 py-2 text-indigo-900 ring-1 ring-indigo-100">
                              <strong>Notunda ilgili bölüm:</strong> {q.noteReference}
                            </span>
                            <span className="mt-2 block rounded-lg bg-violet-50 px-3 py-2 text-violet-900 ring-1 ring-violet-100">
                              <strong>Derin Hata Analizi:</strong>{" "}
                              {feedbackLoadingMap[i] ? "Analiz hazırlanıyor..." : feedbackMap[i] || "Analiz bekleniyor..."}
                            </span>
                          </>
                        ) : null}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-slate-100 bg-slate-50/80 px-6 py-5 sm:px-8">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={resetFlow}
                  className="w-full rounded-xl bg-slate-900 py-3.5 text-sm font-semibold text-white shadow transition hover:bg-slate-800"
                >
                  Yeni sınav
                </motion.button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
        </>
        )}
      </main>
    </div>
  );
}
