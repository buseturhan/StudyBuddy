import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const labels = ["A", "B", "C", "D"];

/**
 * @param {{ questions: Array<{ id: number; question: string; options: string[]; correctIndex: number }>; onComplete: (answers: (number|null)[]) => void; onCancel?: () => void }} props
 */
export default function QuizCard({ questions, onComplete, onCancel }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState(() => questions.map(() => null));

  const current = questions[index];
  const selected = answers[index];

  const setChoice = (choiceIndex) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = choiceIndex;
      return next;
    });
  };

  const goNext = () => {
    if (selected === null || selected === undefined) return;
    const merged = answers.map((a, i) => (i === index ? selected : a));
    if (index < questions.length - 1) {
      setIndex((i) => i + 1);
      return;
    }
    if (merged.every((a) => a !== null && a !== undefined)) onComplete(merged);
  };

  const goPrev = () => {
    if (index > 0) setIndex((i) => i - 1);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2 text-sm text-slate-600">
        <span className="font-medium">
          Soru {index + 1} / {questions.length}
        </span>
        <div className="flex gap-1">
          {questions.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 w-6 rounded-full ${i === index ? "bg-indigo-600" : answers[i] != null ? "bg-indigo-200" : "bg-slate-200"}`}
            />
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id + "-" + index}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.22 }}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <h2 className="text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">
            {current.question}
          </h2>
          <ul className="mt-5 space-y-2">
            {current.options.map((opt, optIdx) => {
              const isSel = selected === optIdx;
              return (
                <li key={optIdx}>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setChoice(optIdx)}
                    className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                      isSel
                        ? "border-indigo-500 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-slate-50/50 text-slate-800 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        isSel ? "bg-indigo-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
                      }`}
                    >
                      {labels[optIdx]}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{opt}</span>
                  </motion.button>
                </li>
              );
            })}
          </ul>
        </motion.div>
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-medium text-slate-500 underline-offset-4 hover:text-slate-700 hover:underline"
          >
            Vazgeç
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={index === 0}
            onClick={goPrev}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Önceki
          </button>
          <motion.button
            type="button"
            disabled={selected === null || selected === undefined}
            whileTap={selected != null ? { scale: 0.98 } : {}}
            onClick={goNext}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {index < questions.length - 1 ? "Sonraki" : "Sınavı bitir"}
          </motion.button>
        </div>
      </div>
    </div>
  );
}
