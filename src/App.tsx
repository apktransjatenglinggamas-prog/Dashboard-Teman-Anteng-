import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminSidebar, ADMIN_NAV_ITEMS } from "./components/AdminSidebar";
import { AdminTopBar } from "./components/AdminTopBar";
import { LoginView } from "./components/LoginView";
import { PortalSelectionView } from "./components/PortalSelectionView";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { DEFAULT_GAS_URL, DEMO_DATA, PAGE_META } from "./data/demoData";
import { EndpointFooterWidget } from "./components/EndpointFooterWidget";
import {
  RekapPenumpangPerHalte,
  type DbPramujasaRow,
} from "./components/RekapPenumpangPerHalte";
import { AdministrasiPage } from "./pages/AdministrasiPage";
import { AiAnalisaPage } from "./pages/AiAnalisaPage";
import { HeadwayPage } from "./pages/HeadwayPage";
import { KecepatanPage } from "./pages/KecepatanPage";
import { KendalaPage } from "./pages/KendalaPage";
import { LostFoundPage } from "./pages/LostFoundPage";
import { ManifestPage } from "./pages/ManifestPage";
import { PencarianPerjalananPage } from "./pages/PencarianPerjalananPage";
import { PenumpangHariIniPage } from "./pages/PenumpangHariIniPage";
import { PerolehanEntityPage } from "./pages/PerolehanEntityPage";
import { RekapitulasiPage } from "./pages/RekapitulasiPage";
import { WaktuTempuhPage } from "./pages/WaktuTempuhPage";
import { fetchDualScopeDashboardFromGas, isAllowedDashboardRole } from "./services/api";
import type {
  AdminPageKey,
  DashboardData,
  PageKey,
  PortalMode,
  ThemeMode,
  UserSession,
} from "./types/dashboard";
import { getTodayISO } from "./utils/dashboardLogic";

const GAS_URL_STORAGE_KEY = "teman_anteng_gas_url";
const AUTO_REFRESH_INTERVAL_MS = 30_000;

type ExtendedAdminPageKey = AdminPageKey | "rekap-penumpang-perhalte";

function parseNumLoose(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const s = val.trim();
    if (!s || s === "-" || s.toUpperCase().includes("#ERROR")) return 0;
    const n = Number(
      s
        .replace(/Rp/gi, "")
        .replace(/\s+/g, "")
        .replace(/\.(?=\d{3}(\D|$))/g, "")
        .replace(",", ".")
    );
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function sumCategoryField(
  item: Record<string, unknown>,
  categorySuffix: "UMUM" | "BURUH" | "PELAJAR" | "LANSIA" | "DISABILITAS" | "VETERAN"
): number {
  const prefixes = ["TUNAI_", "NONTUNAI_", "NON_TUNAI_", "MANUAL_", "PPT_"];
  let total = 0;
  for (const p of prefixes) {
    const key = `${p}${categorySuffix}`;
    if (item[key] !== undefined) {
      total += parseNumLoose(item[key]);
    }
  }
  return total;
}

function collectDetailArrays(source: unknown): Array<Record<string, unknown>> {
  if (!source || typeof source !== "object") return [];
  const rec = source as Record<string, unknown>;
  const collected: Array<Record<string, unknown>> = [];

  for (const nestedKey of ["data", "payload", "result", "full", "daily"]) {
    if (rec[nestedKey] && typeof rec[nestedKey] === "object") {
      collected.push(...collectDetailArrays(rec[nestedKey]));
    }
  }

  const directKeys = [
    "detailPramujasa",
    "DETAIL_PRAMUJASA",
    "detailRows",
    "detailHalte",
    "DETAIL_HALTE",
    "detailHarian",
    "DETAIL_HARIAN",
    "perHalte",
    "rekapPerHalte",
  ];

  for (const k of directKeys) {
    if (Array.isArray(rec[k])) {
      for (const row of rec[k]) {
        if (row && typeof row === "object") {
          collected.push(row as Record<string, unknown>);
        }
      }
    }
  }

  for (const [k, v] of Object.entries(rec)) {
    if (Array.isArray(v) && /^detail_?\d{6,8}$/i.test(k)) {
      for (const row of v) {
        if (row && typeof row === "object") {
          collected.push(row as Record<string, unknown>);
        }
      }
    }
  }

  return collected;
}

function extractDbPramujasaRows(
  dailySource: DashboardData,
  fullSource: DashboardData
): DbPramujasaRow[] {
  const detailItems = [
    ...collectDetailArrays(fullSource),
    ...collectDetailArrays(dailySource),
  ];

  const hasHalteField = (item: Record<string, unknown>) =>
    Boolean(
      item.ID_HALTE ??
        item.idHalte ??
        item.ID_LOKASI ??
        item.idLokasi ??
        item.halte ??
        item.NAMA_HALTE ??
        item.namaHalte
    );

  const validDetails = detailItems.filter(hasHalteField);
  if (validDetails.length > 0) {
    return validDetails.map((item, idx) => ({
      ID_PRAMUJASA_TRANSAKSI: String(
        item.ID_DETAIL ??
          item.ID_PRAMUJASA_TRANSAKSI ??
          item.idTransaksi ??
          item.id ??
          `DTL_${idx + 1}`
      ),
      TANGGAL: String(item.TANGGAL ?? item.tanggal ?? item.date ?? ""),
      KORIDOR: String(item.KORIDOR ?? item.koridor ?? "KOR01"),
      ID_PERJALANAN: String(item.ID_PERJALANAN ?? item.idPerjalanan ?? ""),
      ID_ARMADA: String(
        item.ID_ARMADA ?? item.idArmada ?? item.noLambung ?? item.armada ?? ""
      ),
      RIT: String(item.RIT ?? item.rit ?? item.ritKe ?? ""),
      SHIFT: String(item.SHIFT ?? item.shift ?? ""),
      ID_LOKASI: String(
        item.ID_HALTE ?? item.idHalte ?? item.ID_LOKASI ?? item.idLokasi ?? item.halte ?? ""
      ),
      NAMA_HALTE: String(item.NAMA_HALTE ?? item.namaHalte ?? ""),
      JAM_TIBA: String(item.JAM_TIBA ?? item.jamTiba ?? ""),
      TOTAL_TUNAI: (item.TOTAL_TUNAI ?? item.totalTunai ?? item.tunai ?? 0) as
        | number
        | string,
      TOTAL_NON_TUNAI: (item.TOTAL_NON_TUNAI ??
        item.totalNonTunai ??
        item.nonTunai ??
        0) as number | string,
      TOTAL_MANUAL: (item.TOTAL_MANUAL ?? item.totalManual ?? item.manual ?? 0) as
        | number
        | string,
      TOTAL_PPT: (item.TOTAL_PPT ?? item.totalPpt ?? 0) as number | string,
      TOTAL_PNP_NAIK: (item.TOTAL_NAIK ??
        item.TOTAL_PNP_NAIK ??
        item.totalPnpNaik ??
        item.pnpNaik ??
        item.naik ??
        0) as number | string,
      TOTAL_PNP_PPT: (item.TOTAL_PPT ??
        item.TOTAL_PNP_PPT ??
        item.totalPnpPpt ??
        item.pnpPpt ??
        0) as number | string,
      TOTAL_PNP_TURUN: (item.TOTAL_TURUN ??
        item.TOTAL_PNP_TURUN ??
        item.totalPnpTurun ??
        item.pnpTurun ??
        item.turun ??
        0) as number | string,
      TOTAL_PNP_TRANSIT: (item.TOTAL_TRANSIT ??
        item.TOTAL_PNP_TRANSIT ??
        item.totalPnpTransit ??
        item.pnpTransit ??
        0) as number | string,
      TOTAL_PENDAPATAN_RP: (item.TOTAL_PENDAPATAN_RP ??
        item.totalPendapatanRp ??
        item.pendapatan ??
        0) as number | string,
      KATEGORI_PENUMPANG: String(
        item.KATEGORI_PENUMPANG ?? item.kategoriPenumpang ?? item.kategori ?? "UMUM"
      ),
      ARAH: String(item.ARAH ?? item.arah ?? ""),
      UMUM: sumCategoryField(item, "UMUM"),
      BURUH: sumCategoryField(item, "BURUH"),
      PELAJAR: sumCategoryField(item, "PELAJAR"),
      LANSIA: sumCategoryField(item, "LANSIA"),
      DISABILITAS: sumCategoryField(item, "DISABILITAS"),
      VETERAN: sumCategoryField(item, "VETERAN"),
    }));
  }

  const sources = [fullSource, dailySource];
  for (const src of sources) {
    const rec = src as unknown as Record<string, unknown>;
    const candidates = [
      rec.dbPramujasa,
      rec.DB_PRAMUJASA,
      rec.dataPramujasa,
      rec.DATA_PRAMUJASA,
      rec.pramujasaRows,
      rec.perjalanan,
      rec.trips,
    ];
    const rawList = candidates.find((item): item is Array<Record<string, unknown>> =>
      Array.isArray(item)
    );
    if (rawList && rawList.length > 0) {
      return rawList.map((item, idx) => ({
        ID_PRAMUJASA_TRANSAKSI: String(
          item.ID_PRAMUJASA_TRANSAKSI ?? item.idTransaksi ?? item.id ?? `ROW_${idx + 1}`
        ),
        TANGGAL: String(item.TANGGAL ?? item.tanggal ?? item.date ?? ""),
        KORIDOR: String(item.KORIDOR ?? item.koridor ?? "KOR01"),
        ID_PERJALANAN: String(item.ID_PERJALANAN ?? item.idPerjalanan ?? ""),
        ID_ARMADA: String(
          item.ID_ARMADA ?? item.idArmada ?? item.noLambung ?? item.armada ?? ""
        ),
        RIT: String(item.RIT ?? item.rit ?? item.ritKe ?? ""),
        SHIFT: String(item.SHIFT ?? item.shift ?? ""),
        ID_LOKASI: String(
          item.ID_HALTE ?? item.ID_LOKASI ?? item.idLokasi ?? item.halte ?? ""
        ),
        NAMA_HALTE: String(item.NAMA_HALTE ?? item.namaHalte ?? ""),
        JAM_TIBA: String(item.JAM_TIBA ?? item.jamTiba ?? ""),
        TOTAL_TUNAI: (item.TOTAL_TUNAI ?? item.totalTunai ?? item.tunai ?? 0) as
          | number
          | string,
        TOTAL_NON_TUNAI: (item.TOTAL_NON_TUNAI ??
          item.totalNonTunai ??
          item.nonTunai ??
          0) as number | string,
        TOTAL_MANUAL: (item.TOTAL_MANUAL ?? item.totalManual ?? item.manual ?? 0) as
          | number
          | string,
        TOTAL_PNP_NAIK: (item.TOTAL_PNP_NAIK ??
          item.totalPnpNaik ??
          item.pnpNaik ??
          item.naik ??
          0) as number | string,
        TOTAL_PNP_PPT: (item.TOTAL_PNP_PPT ?? item.totalPnpPpt ?? item.pnpPpt ?? 0) as
          | number
          | string,
        TOTAL_PNP_TURUN: (item.TOTAL_PNP_TURUN ??
          item.totalPnpTurun ??
          item.pnpTurun ??
          item.turun ??
          0) as number | string,
        TOTAL_PNP_TRANSIT: (item.TOTAL_PNP_TRANSIT ??
          item.totalPnpTransit ??
          item.pnpTransit ??
          0) as number | string,
        TOTAL_PENDAPATAN_RP: (item.TOTAL_PENDAPATAN_RP ??
          item.totalPendapatanRp ??
          item.pendapatan ??
          0) as number | string,
        KATEGORI_PENUMPANG: String(
          item.KATEGORI_PENUMPANG ?? item.kategoriPenumpang ?? item.kategori ?? "UMUM"
        ),
        ARAH: String(item.ARAH ?? item.arah ?? ""),
      }));
    }
  }

  return [];
}

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => {
    try {
      const stored = (localStorage.getItem(GAS_URL_STORAGE_KEY) || "").trim();
      if (/^https:\/\/(script\.google\.com|[^/]+\.googleusercontent\.com)\//i.test(stored)) {
        return stored;
      }
      return DEFAULT_GAS_URL;
    } catch {
      return DEFAULT_GAS_URL;
    }
  });
  const [user, setUser] = useState<UserSession | null>(null);
  const [activePortal, setActivePortal] = useState<PortalMode | null>(null);
  const [activePage, setActivePage] = useState<PageKey>("penumpang");
  const [adminPage, setAdminPage] = useState<ExtendedAdminPageKey>("rekap-penumpang-perhalte");
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [filterTanggal, setFilterTanggal] = useState<string>(getTodayISO());
  const [adminStartDate, setAdminStartDate] = useState<string>(getTodayISO());
  const [adminEndDate, setAdminEndDate] = useState<string>(getTodayISO());
  const [filterShift, setFilterShift] = useState<string>("");
  const [dailyData, setDailyData] = useState<DashboardData>(DEMO_DATA);
  const [fullData, setFullData] = useState<DashboardData>(DEMO_DATA);
  const [dataSourceMode, setDataSourceMode] = useState<
    "loading" | "live" | "fallback"
  >("fallback");
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const requestSeqRef = useRef(0);
  const inFlightRef = useRef(false);
  const dataSourceModeRef = useRef(dataSourceMode);
  const syncHoldTimerRef = useRef<number | null>(null);

  useEffect(() => {
    dataSourceModeRef.current = dataSourceMode;
  }, [dataSourceMode]);

  useEffect(() => {
    return () => {
      if (syncHoldTimerRef.current !== null) {
        window.clearTimeout(syncHoldTimerRef.current);
      }
    };
  }, []);

  function handleApiUrlChange(nextUrl: string) {
    setApiUrl(nextUrl);
    try {
      if (nextUrl.trim()) {
        localStorage.setItem(GAS_URL_STORAGE_KEY, nextUrl.trim());
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "night") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  // Listen for browser fullscreen exits (e.g. Esc)
  useEffect(() => {
    function handleFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
    };
  }, []);

  const loadData = useCallback(
    async (
      targetUrl: string,
      tanggal: string,
      shift: string,
      options?: { background?: boolean; forceSync?: boolean }
    ) => {
      const background = Boolean(options?.background);
      const forceSync = Boolean(options?.forceSync);
      if (background && inFlightRef.current) {
        return;
      }

      const reqId = ++requestSeqRef.current;
      const startedAt = Date.now();
      inFlightRef.current = true;

      if (syncHoldTimerRef.current !== null) {
        window.clearTimeout(syncHoldTimerRef.current);
        syncHoldTimerRef.current = null;
      }
      setIsSyncing(true);

      if (!background) {
        setIsLoading(true);
        if (dataSourceModeRef.current !== "live") {
          setDataSourceMode("loading");
        }
      }

      try {
        const { daily, full } = await fetchDualScopeDashboardFromGas(
          targetUrl,
          tanggal,
          shift,
          { forceSync }
        );
        if (reqId !== requestSeqRef.current) return;
        setDailyData(daily);
        setFullData(full);
        setDataSourceMode("live");
        setLastSyncAt(new Date());
      } catch {
        if (reqId !== requestSeqRef.current) return;
        if (!background || dataSourceModeRef.current !== "live") {
          setDailyData(DEMO_DATA);
          setFullData(DEMO_DATA);
          setDataSourceMode("fallback");
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          inFlightRef.current = false;
          if (!background) {
            setIsLoading(false);
          }
          const elapsed = Date.now() - startedAt;
          const remaining = Math.max(0, 600 - elapsed);
          if (remaining > 0) {
            syncHoldTimerRef.current = window.setTimeout(() => {
              if (reqId === requestSeqRef.current) {
                setIsSyncing(false);
              }
            }, remaining);
          } else {
            setIsSyncing(false);
          }
        }
      }
    },
    []
  );

  // Initial load on login and whenever TopBar date/shift filters change
  useEffect(() => {
    if (!user) return;
    loadData(apiUrl, filterTanggal, filterShift, { background: false });
  }, [user, apiUrl, filterTanggal, filterShift, loadData]);

  // LIVE Real-time automatic polling every 30 seconds
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => {
      loadData(apiUrl, filterTanggal, filterShift, { background: true });
    }, AUTO_REFRESH_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [user, apiUrl, filterTanggal, filterShift, loadData]);

  const pramujasaRows = useMemo(() => {
    return extractDbPramujasaRows(dailyData, fullData);
  }, [dailyData, fullData]);

  function handleLoginSuccess(session: UserSession) {
    setUser(session);
    setActivePortal(null);
    setActivePage("penumpang");
    setAdminPage("rekap-penumpang-perhalte");
  }

  function handleLogout() {
    requestSeqRef.current += 1;
    inFlightRef.current = false;
    setIsSyncing(false);
    setIsLoading(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
    setMobileMenuOpen(false);
    setActivePortal(null);
    setUser(null);
  }

  async function handleToggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }

  if (!user) {
    return (
      <LoginView
        apiUrl={apiUrl}
        onApiUrlChange={handleApiUrlChange}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (!activePortal) {
    return (
      <PortalSelectionView
        user={user}
        theme={theme}
        onThemeChange={setTheme}
        onSelectPortal={(portal) => {
          setMobileMenuOpen(false);
          setActivePortal(portal);
        }}
        onLogout={handleLogout}
        apiUrl={apiUrl}
        onApiUrlChange={handleApiUrlChange}
      />
    );
  }

  if (activePortal === "administrasi") {
    const isRekapPerHalte = adminPage === "rekap-penumpang-perhalte";
    const fallbackAdminItem = ADMIN_NAV_ITEMS[0];
    const matchedAdminItem = ADMIN_NAV_ITEMS.find((item) => item.key === adminPage);
    const adminMeta = isRekapPerHalte
      ? {
          label: "Rekap Penumpang Perhalte",
          subtitle: "Pencarian & rekapitulasi penumpang per halte dari DB_PRAMUJASA & MASTER_RIT",
        }
      : matchedAdminItem || fallbackAdminItem;

    const safeAdministrasiPage: AdminPageKey = isRekapPerHalte
      ? (fallbackAdminItem.key as AdminPageKey)
      : (adminPage as AdminPageKey);

    return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-slate-100 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
        <AdminSidebar
          user={user}
          activePage={safeAdministrasiPage}
          onSelectPage={(nextPage) => setAdminPage(nextPage as ExtendedAdminPageKey)}
          dataSourceMode={dataSourceMode}
          onSwitchToOperasional={() => {
            setMobileMenuOpen(false);
            setActivePortal("operasional");
          }}
          onBackToPortalSelection={() => {
            setMobileMenuOpen(false);
            setActivePortal(null);
          }}
          onLogout={handleLogout}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <AdminTopBar
            title={adminMeta.label}
            subtitle={adminMeta.subtitle}
            theme={theme}
            onThemeChange={setTheme}
            startDate={adminStartDate}
            onStartDateChange={setAdminStartDate}
            endDate={adminEndDate}
            onEndDateChange={setAdminEndDate}
            onRefresh={() =>
              loadData(apiUrl, filterTanggal, filterShift, {
                background: false,
                forceSync: true,
              })
            }
            isLoading={isLoading}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />

          <main className="p-4 sm:p-6 flex-1 max-w-[1600px] w-full mx-auto">
            {isRekapPerHalte ? (
              <RekapPenumpangPerHalte
                rows={pramujasaRows}
                koridorDefault="KOR01"
                initialTanggal={adminStartDate || filterTanggal}
                onRefresh={() =>
                  loadData(apiUrl, filterTanggal, filterShift, {
                    background: false,
                    forceSync: true,
                  })
                }
                isLoading={isLoading || isSyncing}
              />
            ) : (
              <AdministrasiPage
                activePage={safeAdministrasiPage}
                data={fullData}
                user={user}
                startDate={adminStartDate}
                endDate={adminEndDate}
                isLoading={isLoading}
                onSelectPage={(nextPage) => setAdminPage(nextPage as ExtendedAdminPageKey)}
              />
            )}
          </main>

          <footer className="px-4 sm:px-6 pb-4 pt-1 flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Dibuat Oleh Ali Setiadi</span>
            <EndpointFooterWidget apiUrl={apiUrl} onApiUrlChange={handleApiUrlChange} />
          </footer>
        </div>
      </div>
    );
  }

  const meta = PAGE_META[activePage] || PAGE_META.penumpang;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-100 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      {!isFullscreen && (
        <Sidebar
          user={user}
          activePage={activePage}
          onSelectPage={setActivePage}
          dataSourceMode={dataSourceMode}
          onSwitchToAdministrasi={() => {
            setMobileMenuOpen(false);
            setActivePortal("administrasi");
          }}
          onBackToPortalSelection={() => {
            setMobileMenuOpen(false);
            setActivePortal(null);
          }}
          onLogout={handleLogout}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title={meta.title}
          subtitle={meta.subtitle}
          theme={theme}
          onThemeChange={setTheme}
          filterTanggal={filterTanggal}
          onFilterTanggalChange={setFilterTanggal}
          filterShift={filterShift}
          onFilterShiftChange={setFilterShift}
          onRefresh={() =>
            loadData(apiUrl, filterTanggal, filterShift, {
              background: false,
              forceSync: true,
            })
          }
          isLoading={isLoading}
          isSyncing={isSyncing}
          dataSourceMode={dataSourceMode}
          lastSyncAt={lastSyncAt}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="p-4 sm:p-6 flex-1 max-w-[1600px] w-full mx-auto">
          {activePage === "penumpang" && (
            <PenumpangHariIniPage
              data={dailyData}
              filterTanggal={filterTanggal}
              theme={theme}
            />
          )}
          {activePage === "manifest" && isAllowedDashboardRole(user.role) && (
            <ManifestPage
              apiUrl={apiUrl}
              user={user}
              filterTanggal={filterTanggal}
              onRefreshDashboard={() =>
                loadData(apiUrl, filterTanggal, filterShift, {
                  background: true,
                  forceSync: true,
                })
              }
            />
          )}
          {activePage === "pencarian" && <PencarianPerjalananPage data={fullData} />}
          {activePage === "rekapitulasi" && (
            <RekapitulasiPage data={fullData} filterTanggal={filterTanggal} />
          )}
          {activePage === "perolehan-pramujasa" && (
            <PerolehanEntityPage
              entityType="pramujasa"
              data={fullData}
              filterTanggal={filterTanggal}
            />
          )}
          {activePage === "perolehan-pramudi" && (
            <PerolehanEntityPage
              entityType="pramudi"
              data={fullData}
              filterTanggal={filterTanggal}
            />
          )}
          {activePage === "perolehan-armada" && (
            <PerolehanEntityPage
              entityType="armada"
              data={fullData}
              filterTanggal={filterTanggal}
            />
          )}
          {activePage === "waktu" && (
            <WaktuTempuhPage
              data={fullData}
              filterTanggal={filterTanggal}
              theme={theme}
            />
          )}
          {activePage === "kecepatan" && (
            <KecepatanPage
              data={fullData}
              filterTanggal={filterTanggal}
              theme={theme}
            />
          )}
          {activePage === "headway" && (
            <HeadwayPage
              data={fullData}
              filterTanggal={filterTanggal}
              theme={theme}
            />
          )}
          {activePage === "kendala" && <KendalaPage data={fullData} />}
          {activePage === "lostfound" && <LostFoundPage data={fullData} />}
          {activePage === "ai" && <AiAnalisaPage data={fullData} />}
        </main>

        <footer className="px-4 sm:px-6 pb-4 pt-1 flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Dibuat Oleh Ali Setiadi</span>
          <EndpointFooterWidget apiUrl={apiUrl} onApiUrlChange={handleApiUrlChange} />
        </footer>
      </div>
    </div>
  );
}