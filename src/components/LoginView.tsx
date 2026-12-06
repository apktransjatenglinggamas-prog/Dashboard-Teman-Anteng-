import { useState, type FormEvent } from "react";
import { BrandMark } from "./BrandMark";
import { EndpointFooterWidget } from "./EndpointFooterWidget";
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
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : "Gagal memverifikasi akun. Periksa username, password, atau peran (khusus KOORLAY & ADMIN)."
      );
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
            DASHBOARD OPERASIONAL
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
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
              placeholder="Masukkan username"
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
        </form>
      </div>

      <div className="mt-6 w-full max-w-md flex items-center justify-between px-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Dibuat Oleh Ali Setiadi</span>
        <EndpointFooterWidget apiUrl={apiUrl} onApiUrlChange={onApiUrlChange} />
      </div>
    </section>
  );
}
