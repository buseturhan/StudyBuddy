import { motion } from "framer-motion";

export default function Header({ user, onSignIn, onSignOut, signInBusy }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm shadow-indigo-500/30">
            S
          </span>
          <div>
            <p className="text-lg font-semibold tracking-tight text-slate-900">StudyBuddy</p>
            <p className="text-xs font-medium text-indigo-600">AI Eğitim Asistanı</p>
          </div>
        </div>
        <span className="order-3 w-full rounded-full bg-emerald-50 px-3 py-1.5 text-center text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200 sm:order-none sm:w-auto">
          Tamamen Ücretsiz ve Sınırsız
        </span>
        <div className="flex items-center gap-2">
          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signInBusy}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signInBusy ? "Giriş yapılıyor..." : "Google ile giriş"}
            </button>
          ) : (
            <>
              <img
                src={user.photoURL || "https://placehold.co/40x40"}
                alt={user.displayName || "Profil"}
                className="h-9 w-9 rounded-full ring-2 ring-indigo-100"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-200"
              >
                Çıkış
              </button>
            </>
          )}
        </div>
      </div>
    </motion.header>
  );
}
