import { useCallback, useEffect, useRef, useState } from "react";
import { LoginView } from "./components/LoginView";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { DEFAULT_GAS_URL, DEMO_DATA, PAGE_META } from "./data/demoData";
import { AiAnalisaPage } from "./pages/AiAnalisaPage";
import { HeadwayPage } from "./pages/HeadwayPage";
import { KecepatanPage } from "./pages/KecepatanPage";
import { KendalaPage } from "./pages/KendalaPage";
import { LostFoundPage } from "./pages/LostFoundPage";
import { PencarianPerjalananPage } from "./pages/PencarianPerjalananPage";
import { PenumpangHariIniPage } from "./pages/PenumpangHariIniPage";
import { PerolehanEntityPage } from "./pages/PerolehanEntityPage";
import { RekapitulasiPage } from "./pages/RekapitulasiPage";
import { WaktuTempuhPage } from "./pages/WaktuTempuhPage";
import { fetchDualScopeDashboardFromGas } from "./services/api";
import type {
  DashboardData,
  PageKey,
  ThemeMode,
  UserSession,
} from "./types/dashboard";
import { getTodayISO } from "./utils/dashboardLogic";

const GAS_URL_STORAGE_KEY = "teman_anteng_gas_url";
const AUTO_REFRESH_INTERVAL_MS = 30_000;

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(GAS_URL_STORAGE_KEY) || DEFAULT_GAS_URL;
    } catch {
      return DEFAULT_GAS_URL;
    }
  });
  const [user, setUser] = useState<UserSession | null>(null);
  const [activePage, setActivePage] = useState<PageKey>("penumpang");
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [filterTanggal, setFilterTanggal] = useState<string>(getTodayISO());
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

  function handleLoginSuccess(session: UserSession) {
    setUser(session);
    setActivePage("penumpang");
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

  const meta = PAGE_META[activePage] || PAGE_META.penumpang;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-100 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      {!isFullscreen && (
        <Sidebar
          user={user}
          activePage={activePage}
          onSelectPage={setActivePage}
          dataSourceMode={dataSourceMode}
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
          {activePage === "ai" && <AiAnalisaPage data={dailyData} />}
        </main>

        <footer className="px-4 sm:px-6 pb-4 pt-1 text-center text-[11px] text-slate-500 dark:text-slate-400">
          Dibuat Oleh Ali Setiadi
        </footer>
      </div>
    </div>
  );
}
