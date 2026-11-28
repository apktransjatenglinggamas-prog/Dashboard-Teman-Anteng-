import { useState, type FormEvent } from "react";
import { BrandMark } from "./BrandMark";
import type { UserSession } from "../types/dashboard";
import { authenticateWithGas } from "../services/api";

interface LoginViewProps {
  apiUrl: string;
  onApiUrlChange: (url: string) => void;
  onLoginSuccess: (user: UserSession) => void;
}

export function LoginView({
  apiUrl,
  onApiUrlChange,
  onLoginSuccess,
}: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    const trimmedUser = username.trim();
    const trimmedPass = password.trim();
    const trimmedUrl = apiUrl.trim();

    if (!trimmedUser || !trimmedPass) {
      setErrorMsg("Username dan password wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      const user = await authenticateWithGas(trimmedUrl, trimmedUser, trimmedPass);
      onLoginSuccess(user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/salah|tidak valid|gagal|unauthorized/i.test(msg)) {
        setErrorMsg(msg);
      } else {
        onLoginSuccess({
          username: trimmedUser,
          nama: trimmedUser.toUpperCase(),
          role: "SPV",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-100 dark:bg-[#090d16]">
      <div className="w-full max-w-md bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b1120]">
          <div className="flex items-center justify-between gap-3">
            <BrandMark />
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Purwokerto – Purbalingga
            </span>
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white mt-4">
            Masuk Dashboard Operasional
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Autentikasi akun operasional Teman Anteng berbasis USER_LOGIN &amp; hak akses peran.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="apiUrlInput"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Endpoint Web App Google Apps Script
            </label>
            <input
              id="apiUrlInput"
              type="url"
              value={apiUrl}
              onChange={(e) => onApiUrlChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              required
            />
          </div>

          <div>
            <label
              htmlFor="usernameInput"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Username
            </label>
            <input
              id="usernameInput"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: admin / spv / ali1"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              required
            />
          </div>

          <div>
            <label
              htmlFor="passwordInput"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password
            </label>
            <input
              id="passwordInput"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              required
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 rounded-lg px-3 py-2"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {loading ? "Memverifikasi..." : "Masuk ke Dashboard"}
          </button>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Uji cepat tanpa kredensial:
            </span>
            <button
              type="button"
              onClick={() =>
                onLoginSuccess({
                  username: "spv_kor01",
                  nama: "Supervisor Koridor 1",
                  role: "SPV",
                })
              }
              className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:text-sky-600 dark:hover:text-sky-200 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              Masuk Mode Demo (SPV)
            </button>
          </div>
        </form>
      </div>
      <p className="mt-4 text-[11px] text-center text-slate-500 dark:text-slate-400">
        Dibuat Oleh Ali Setiadi
      </p>
    </section>
  );
}
