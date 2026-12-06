import { useState } from "react";
import {
  ArrowLeftRight,
  ChevronDown,
  FilePlus2,
  History,
  LayoutGrid,
  LogOut,
  Repeat2,
  X,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import type { AdminPageKey, UserSession } from "../types/dashboard";

interface AdminSidebarProps {
  user: UserSession;
  activePage: AdminPageKey;
  onSelectPage: (page: AdminPageKey) => void;
  dataSourceMode: "loading" | "live" | "fallback";
  onSwitchToOperasional: () => void;
  onBackToPortalSelection: () => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const ADMIN_NAV_ITEMS: {
  key: AdminPageKey;
  label: string;
  subtitle: string;
  section?: "database" | "perubahan-tugas";
}[] = [
  {
    key: "penjualan-pramujasa",
    label: "Laporan Penjualan Per Pramujasa",
    subtitle: "Rekap penjualan tiket Manual, E-Ticket, QRIS, Tapping & Si Anteng per petugas",
    section: "database",
  },
  {
    key: "ringkasan-perjalanan",
    label: "Data Operasional & Perjalanan",
    subtitle: "Rekap gabungan perjalanan, petugas, penumpang, pendapatan & waktu tempuh",
    section: "database",
  },
  {
    key: "setoran-kasir",
    label: "Tarik Data Kasir",
    subtitle: "Rincian penumpang per metode bayar (Tunai, Non-Tunai, Manual, PPT) & pendapatan",
    section: "database",
  },
  {
    key: "data-pramujasa",
    label: "Tarik Data Pramujasa",
    subtitle: "Laporan penumpang naik/turun, jam tiba & rincian metode tiket pramujasa",
    section: "database",
  },
  {
    key: "data-ppa",
    label: "Tarik Data PPA (Pos Pantau)",
    subtitle: "Catatan jam tiba pos pantau, waktu tempuh pos & headway armada",
    section: "database",
  },
  {
    key: "data-ppt",
    label: "Tarik Data PPT (Penjual Tiket)",
    subtitle: "Transaksi petugas penjual tiket berdiri sendiri per halte & shift",
    section: "database",
  },
  {
    key: "data-lostfound",
    label: "Tarik Data Lost & Found",
    subtitle: "Daftar barang tertinggal di armada maupun terminal beserta status penanganan",
    section: "database",
  },
  {
    key: "data-absensi",
    label: "Tarik Data Absensi (Daftar Hadir)",
    subtitle: "Laporan rekap kehadiran petugas (Pramudi, Pramujasa, Timer, PPA, PPT, Kasir) dari DB_ABSENSI",
    section: "database",
  },
  {
    key: "perubahan-tugas-form",
    label: "Form Pengajuan",
    subtitle: "Formulir pengajuan tukar shift, lambung, off & role (Ekspor Excel & PDF)",
    section: "perubahan-tugas",
  },
  {
    key: "perubahan-tugas-riwayat",
    label: "Riwayat Pengajuan",
    subtitle: "Daftar riwayat pengajuan tukar tugas dari database DATA_TUKER_ROLE",
    section: "perubahan-tugas",
  },
];

export function AdminSidebar({
  user,
  activePage,
  onSelectPage,
  dataSourceMode,
  onSwitchToOperasional,
  onBackToPortalSelection,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const isPerubahanTugasActive =
    activePage === "perubahan-tugas-form" || activePage === "perubahan-tugas-riwayat";
  const [perubahanTugasOpen, setPerubahanTugasOpen] = useState<boolean>(true);

  const databaseItems = ADMIN_NAV_ITEMS.filter((i) => i.section !== "perubahan-tugas");
  const perubahanTugasItems = ADMIN_NAV_ITEMS.filter((i) => i.section === "perubahan-tugas");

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

  function handleNavClick(page: AdminPageKey) {
    onSelectPage(page);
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
            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
              Portal Administrasi · {user.role || "USER"}
            </div>
          </div>
        </div>

        {/* Menu Perubahan Tugas (Dropdown 2 Pilihan: Form Pengajuan & Riwayat Pengajuan) */}
        <div className="px-4 pt-4 pb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Manajemen Tugas
        </div>

        <div className="px-3 pt-1">
          <button
            type="button"
            onClick={() => setPerubahanTugasOpen((prev) => !prev)}
            aria-expanded={perubahanTugasOpen}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
              isPerubahanTugasActive
                ? "bg-sky-50 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200 border border-sky-200 dark:border-sky-500/30"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 border border-transparent"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Repeat2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Perubahan Tugas</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                perubahanTugasOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {perubahanTugasOpen && (
            <div className="mt-1 ml-3 pl-2.5 border-l border-slate-200 dark:border-slate-800 space-y-1">
              {perubahanTugasItems.map((item) => {
                const active = activePage === item.key;
                const Icon =
                  item.key === "perubahan-tugas-form" ? FilePlus2 : History;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item.key)}
                    className={`w-full flex items-center gap-2 text-left px-3 py-2 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-white border border-slate-900 dark:border-slate-700"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Menu Tarik Data Database */}
        <div className="px-4 pt-4 pb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Tarik Data Database
        </div>

        <nav className="p-3 space-y-1 text-[13px]" aria-label="Navigasi administrasi">
          {databaseItems.map((item) => {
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
            onSwitchToOperasional();
          }}
          className="w-full py-2 px-3 flex items-center justify-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 border border-sky-200 dark:border-sky-500/30 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Ke Halaman Operasional</span>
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