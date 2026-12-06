import { ArrowRight, BarChart3, FileSpreadsheet, LogOut } from "lucide-react";
import type { PortalMode, ThemeMode, UserSession } from "../types/dashboard";
import { BrandMark } from "./BrandMark";
import { EndpointFooterWidget } from "./EndpointFooterWidget";

interface PortalSelectionViewProps {
  user: UserSession;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onSelectPortal: (portal: PortalMode) => void;
  onLogout: () => void;
  apiUrl: string;
  onApiUrlChange: (url: string) => void;
}

export function PortalSelectionView({
  user,
  theme,
  onThemeChange,
  onSelectPortal,
  onLogout,
  apiUrl,
  onApiUrlChange,
}: PortalSelectionViewProps) {
  return (
    <section className="min-h-screen flex flex-col bg-slate-100 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      <header className="bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
        <BrandMark />

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:block text-right text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">
              {user.nama || user.username}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {user.role || "USER"} · {user.username}
            </div>
          </div>

          <select
            aria-label="Pilihan Mode Tampilan"
            value={theme}
            onChange={(e) => onThemeChange(e.target.value as ThemeMode)}
            className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
          >
            <option value="night">Night Mode</option>
            <option value="light">Light Mode</option>
          </select>

          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-white bg-slate-100 dark:bg-slate-900 hover:bg-rose-600 dark:hover:bg-rose-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-4xl space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
              BRT TransJateng · KOR01 Purwokerto – Purbalingga
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-2 tracking-tight">
              Pilih Ruang Kerja Dashboard
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              Silakan pilih halaman operasional untuk pemantauan armada dan manifest harian, atau halaman administrasi untuk penarikan data laporan Excel dan PDF.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between transition-colors hover:border-sky-400 dark:hover:border-sky-500/60">
              <div>
                <div className="w-11 h-11 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/25 flex items-center justify-center text-sky-700 dark:text-sky-400">
                  <BarChart3 className="w-5 h-5" />
                </div>

                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-5">
                  01. Halaman Operasional
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Pemantauan real-time penumpang dan pendapatan harian, input manifest & generate data operasional, pencarian ID perjalanan, waktu tempuh, kecepatan, headway, kendala, serta barang tertinggal.
                </p>

                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                  <div>Monitoring Real-Time 30 detik</div>
                  <div>Input Manifest & Generate Operasional</div>
                  <div>Analisa Kecepatan, Headway & Kinerja Petugas</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectPortal("operasional")}
                className="mt-6 w-full py-2.5 px-4 inline-flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Buka Halaman Operasional</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between transition-colors hover:border-emerald-400 dark:hover:border-emerald-500/60">
              <div>
                <div className="w-11 h-11 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>

                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-5">
                  02. Halaman Administrasi
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Penarikan data terstruktur langsung dari database operasional, kasir, pramujasa, PPA, PPT, dan lost &amp; found dengan dukungan filter rentang tanggal serta ekspor file Excel dan PDF.
                </p>

                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                  <div>Tarik Data Multi-Modul &amp; Rentang Tanggal</div>
                  <div>Ekspor Spreadsheet Resmi (.xlsx)</div>
                  <div>Ekspor Dokumen Siap Cetak (.pdf)</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectPortal("administrasi")}
                className="mt-6 w-full py-2.5 px-4 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Buka Halaman Administrasi</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="px-6 py-4 flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800/80">
        <span>Dibuat Oleh Ali Setiadi</span>
        <EndpointFooterWidget apiUrl={apiUrl} onApiUrlChange={onApiUrlChange} />
      </footer>
    </section>
  );
}
