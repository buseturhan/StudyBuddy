import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { extractTextFromPdf } from "../utils/extractPdfText.js";

function toBase64Payload(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      const data = raw.includes(",") ? raw.split(",")[1] : raw;
      resolve({
        mimeType: file.type || "image/jpeg",
        data,
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function FileUpload({
  value,
  onChange,
  onSubmit,
  onExtractImageText,
  onSourceChange,
  disabled,
  submitLabel = "Devam et",
}) {
  const [fileName, setFileName] = useState("");
  const [imageName, setImageName] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [localError, setLocalError] = useState("");
  const inputRef = useRef(null);
  const imageInputRef = useRef(null);

  const handleFile = useCallback(
    async (file) => {
      if (!file) return;
      setLocalError("");
      if (file.type !== "application/pdf") {
        setLocalError("Lütfen PDF formatında bir dosya yükleyin.");
        return;
      }
      setFileName(file.name);
      setPdfBusy(true);
      try {
        const text = await extractTextFromPdf(file);
        if (!text) {
          setLocalError("PDF içinden metin çıkarılamadı (taranmış görsel PDF olabilir).");
          onChange("");
          return;
        }
        onSourceChange?.("pdf");
        onChange((value ? value + "\n\n" : "") + text);
      } catch {
        setLocalError("PDF okunamadı. Dosyayı tekrar deneyin.");
        onChange("");
      } finally {
        setPdfBusy(false);
      }
    },
    [onChange, value],
  );

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      const f = e.dataTransfer.files?.[0];
      void handleFile(f);
    },
    [handleFile],
  );

  const trimmed = value.trim();
  const canSubmit = trimmed.length > 0 && !disabled && !pdfBusy && !imageBusy;

  const handleImageFile = useCallback(
    async (file) => {
      if (!file) return;
      setLocalError("");
      if (!file.type.startsWith("image/")) {
        setLocalError("Lütfen JPG, PNG veya WEBP gibi bir görsel yükleyin.");
        return;
      }
      const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowed.includes(file.type)) {
        setLocalError("Bu görsel türü desteklenmiyor. Lütfen PNG, JPG, WEBP veya GIF kullanın.");
        return;
      }
      setImageName(file.name);
      setImageBusy(true);
      try {
        if (typeof onExtractImageText !== "function" || typeof onChange !== "function") {
          throw new Error("Görsel analizi için gerekli fonksiyonlar eksik.");
        }
        const imagePayload = await toBase64Payload(file);
        const text = await onExtractImageText(imagePayload);
        if (!text) {
          setLocalError("Görselden metin çıkarılamadı.");
          return;
        }
        onSourceChange?.("image");
        onChange((value ? value + "\n\n" : "") + text);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        setLocalError(
          msg ? `Görsel analiz başarısız oldu: ${msg}` : "Görsel analiz başarısız oldu. Lütfen tekrar deneyin.",
        );
      } finally {
        setImageBusy(false);
      }
    },
    [onChange, onExtractImageText, value],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-4"
    >
      <div>
        <label htmlFor="notes" className="mb-2 block text-sm font-medium text-slate-700">
          Notlarını yapıştır veya yaz
        </label>
        <textarea
          id="notes"
          rows={10}
          value={value}
          onChange={(e) => {
            setLocalError("");
            onChange(e.target.value);
            onSourceChange?.("text");
          }}
          placeholder="Ders notlarını buraya ekleyin…"
          disabled={disabled || pdfBusy || imageBusy}
          className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none ring-indigo-500/0 transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
        <p className="text-sm font-medium text-slate-700">Görselden not analizi (Multimodal)</p>
        <p className="mt-1 text-xs text-slate-500">
          Kitap sayfası, ders notu veya el yazısı fotoğrafı yükleyebilirsin.
        </p>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          disabled={disabled || imageBusy || pdfBusy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            void handleImageFile(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          disabled={disabled || imageBusy || pdfBusy}
          className="mt-3 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
        >
          {imageBusy ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Yükleniyor...
            </span>
          ) : (
            "Görsel yükle"
          )}
        </button>
        {imageName ? <p className="mt-2 truncate text-xs text-slate-500">{imageName}</p> : null}
      </div>

      <div
        role="button"
        tabIndex={0}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/80 px-4 py-8 text-center transition hover:border-indigo-300 hover:bg-indigo-50/40"
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          disabled={disabled || pdfBusy || imageBusy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            void handleFile(f);
            e.target.value = "";
          }}
        />
        <p className="text-sm font-medium text-slate-700">PDF sürükle-bırak veya seç</p>
        <button
          type="button"
          disabled={disabled || pdfBusy || imageBusy}
          onClick={() => inputRef.current?.click()}
          className="mt-3 inline-flex items-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-50"
        >
          {pdfBusy ? "PDF işleniyor..." : "PDF seç"}
        </button>
        {fileName ? <p className="mt-2 truncate text-xs text-slate-500">{fileName}</p> : null}
      </div>

      {localError ? <p className="text-sm text-rose-600">{localError}</p> : null}

      <motion.button
        type="button"
        disabled={!canSubmit}
        whileTap={canSubmit ? { scale: 0.98 } : {}}
        onClick={() => {
          if (!trimmed) {
            setLocalError("Önce not metni ekleyin, PDF veya görsel yükleyin.");
            return;
          }
          onSubmit(trimmed);
        }}
        className="w-full rounded-xl bg-indigo-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
      >
        {submitLabel}
      </motion.button>
    </motion.div>
  );
}
