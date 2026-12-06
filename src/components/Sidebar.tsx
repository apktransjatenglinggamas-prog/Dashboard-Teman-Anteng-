import { useState } from "react";
import { ArrowLeftRight, ChevronDown, LayoutGrid, LogOut, X } from "lucide-react";
import { BrandMark } from "./BrandMark";
import type { PageKey, UserSession } from "../types/dashboard";

interface SidebarProps {
  user: UserSession;
  activePage: PageKey;
  onSelectPage: (page: PageKey) => void;
  dataSourceMode: "loading" | "live" | "fallback";
  onSwitchToAdministrasi: () => void;
  onBackToPortalSelection: () => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRIMARY_NAV: { key: PageKey; label: string }[] = [
  { key: "penumpang", label: "Penumpang & Pendapatan Hari Ini" },
  { key: "manifest", label: "Data Manifest & Operasional" },
  { key: "pencarian", label: "Pencarian ID Perjalanan" },
  { key: "rekapitulasi", label: "Rekapitulasi Penumpang & Pendapatan" },
];

const PEROLEHAN_SUBMENU: { key: PageKey; label: string }[] = [
  { key: "perolehan-pramujasa", label: "Pramujasa" },
  { key: "perolehan-pramudi", label: "Pramudi" },
  { key: "perolehan-armada", label: "Armada" },
];

const SECONDARY_NAV: { key: PageKey; label: string }[] = [
  { key: "waktu", label: "Waktu Tempuh" },
  { key: "kecepatan", label: "Kecepatan Rata-Rata" },
  { key: "headway", label: "Headway Armada" },
  { key: "kendala", label: "Kendala Armada" },
  { key: "lostfound", label: "Barang Tertinggal" },
  { key: "ai", label: "Analisa AI Manajemen" },
];

export function Sidebar({
  user,
  activePage,
  onSelectPage,
  dataSourceMode,
  onSwitchToAdministrasi,
  onBackToPortalSelection,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [perolehanOpen, setPerolehanOpen] = useState(
    activePage.startsWith("perolehan-")
  );

  const isPerolehanActive = activePage.startsWith("perolehan-");

  const statusText =
    dataSourceMode === "live"
      ? "Sumber Data: Live Google Sheets API"
      : dataSourceMode === "loading"
        ? "Sumber Data: Mengambil API..."
        : "Sumber Data: Data Sampel (Fallback)";

  const statusStyle =
    dataSourceMode === "live"
      ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25"
      : "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/25";

  function handleNavClick(page: PageKey) {
    onSelectPage(page);
    if (page.startsWith("perolehan-")) {
      setPerolehanOpen(true);
    }
    onCloseMobile();
  }

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-white dark:bg-[#0b1120] border-r border-slate-200 dark:border-slate-800">
      <div className="overflow-y-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <BrandMark />
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white truncate">
              {user.nama || user.username}
            </div>
            <div className="text-[11px] font-medium text-sky-700 dark:text-sky-400 mt-0.5">
              Peran: {user.role || "USER"} · {user.username}
            </div>
          </div>
        </div>

        <nav className="p-3 space-y-1 text-[13px]" aria-label="Navigasi utama">
          {PRIMARY_NAV.map((item) => {
            const active = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                className={`w-full text-left px-3 py-2.5 rounded-lg font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-white border border-slate-900 dark:border-slate-700"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div className="space-y-1 pt-0.5">
            <button
              type="button"
              onClick={() => setPerolehanOpen((prev) => !prev)}
              aria-expanded={perolehanOpen}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left font-medium transition-colors cursor-pointer ${
                isPerolehanActive
                  ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-900/80"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              <span>Perolehan Penumpang</span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  perolehanOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {perolehanOpen && (
              <div className="pl-3 space-y-1">
                {PEROLEHAN_SUBMENU.map((sub) => {
                  const active = activePage === sub.key;
                  return (
                    <button
                      key={sub.key}
                      type="button"
                      onClick={() => handleNavClick(sub.key)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-white border border-slate-900 dark:border-slate-700"
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {SECONDARY_NAV.map((item) => {
            const active = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                className={`w-full text-left px-3 py-2.5 rounded-lg font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-white border border-slate-900 dark:border-slate-700"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div
          className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg border ${statusStyle}`}
        >
          {statusText}
        </div>
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onSwitchToAdministrasi();
          }}
          className="w-full py-2 px-3 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Ke Halaman Administrasi</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onBackToPortalSelection();
          }}
          className="w-full py-2 px-3 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Pilih Halaman Portal</span>
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2 px-3 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-white bg-slate-100 dark:bg-slate-900 hover:bg-rose-600 dark:hover:bg-rose-700 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar (Logout)</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 min-h-screen">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
