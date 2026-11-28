import { Maximize2, Menu, Minimize2, RefreshCw } from "lucide-react";
import type { ThemeMode } from "../types/dashboard";

interface TopBarProps {
  title: string;
  subtitle: string;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  filterTanggal: string;
  onFilterTanggalChange: (val: string) => void;
  filterShift: string;
  onFilterShiftChange: (val: string) => void;
  onRefresh: () => void;
  isLoading: boolean;
  isSyncing: boolean;
  dataSourceMode: "loading" | "live" | "fallback";
  lastSyncAt: Date | null;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenMobileMenu: () => void;
}

export function TopBar({
  title,
  subtitle,
  theme,
  onThemeChange,
  filterTanggal,
  onFilterTanggalChange,
  filterShift,
  onFilterShiftChange,
  onRefresh,
  isLoading,
  isSyncing,
  dataSourceMode,
  lastSyncAt,
  isFullscreen,
  onToggleFullscreen,
  onOpenMobileMenu,
}: TopBarProps) {
  const lastSyncTime = lastSyncAt
    ? lastSyncAt.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  const lampTitle = isSyncing
    ? "Sedang menarik data terbaru dari server..."
    : lastSyncTime
      ? `LIVE Real-time aktif · Pembaruan otomatis setiap 30 detik (Terakhir: ${lastSyncTime})`
      : "LIVE Real-time aktif · Pembaruan otomatis setiap 30 detik";

  return (
    <header className="bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        {!isFullscreen && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka navigasi"
            className="lg:hidden mt-0.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <div
          title={lampTitle}
          aria-live="polite"
          className={`px-3 py-1.5 inline-flex items-center gap-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
            isSyncing
              ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/70 dark:border-emerald-400/60"
              : dataSourceMode === "fallback"
                ? "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
                : "bg-slate-50 dark:bg-[#0b1120] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
          }`}
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            {isSyncing && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-90" />
            )}
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 transition-all duration-200 ${
                isSyncing
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]"
                  : dataSourceMode === "fallback"
                    ? "bg-amber-500"
                    : "bg-emerald-500/80"
              }`}
            />
          </span>
          <span>LIVE Real-time (Auto 30s)</span>
          {isSyncing ? (
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
              · Menarik Data
            </span>
          ) : lastSyncTime ? (
            <span className="hidden xl:inline text-[11px] font-mono font-normal text-slate-500 dark:text-slate-400 tabular-nums">
              · {lastSyncTime}
            </span>
          ) : null}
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

        <input
          type="date"
          aria-label="Filter Tanggal"
          value={filterTanggal}
          onChange={(e) => onFilterTanggalChange(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 tabular-nums"
        />

        <select
          aria-label="Filter Shift"
          value={filterShift}
          onChange={(e) => onFilterShiftChange(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
        >
          <option value="">Semua Shift</option>
          <option value="SHIFT_1">SHIFT 1</option>
          <option value="SHIFT_2">SHIFT 2</option>
        </select>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading || isSyncing ? "animate-spin" : ""}`} />
          <span>{isLoading ? "Memuat..." : "Muat Data"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Keluar Full Screen</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full Screen</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
