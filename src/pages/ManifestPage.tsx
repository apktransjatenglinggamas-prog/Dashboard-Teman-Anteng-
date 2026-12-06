import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Lock,
  MapPin,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Unlock,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  fetchManifestBundle,
  getGasEndpointValidationError,
  isAllowedDashboardRole,
  isValidGasEndpoint,
  parseStationOfficersFromManifest,
  pingOperasionalGas,
  saveManifestAndGenerate,
  updateRitStatusOnGas,
} from "../services/api";
import type {
  DataManifestRow,
  ManifestBundle,
  MasterOption,
  PolaOperasional,
  StationOfficersConfig,
  UserSession,
} from "../types/dashboard";
import { getTodayISO } from "../utils/dashboardLogic";

const OPERASIONAL_GAS_STORAGE_KEY = "teman_anteng_operasional_gas_url";
const ENDPOINT_LOCK_PASSWORD = "123456789";

interface ManifestPageProps {
  apiUrl: string;
  user: UserSession;
  filterTanggal: string;
  onRefreshDashboard: () => void;
}

type SubTab = "manifest" | "operasional" | "integrasi";

const POLA_OPTIONS: { value: PolaOperasional; label: string; desc: string }[] = [
  { value: "REGULER", label: "REGULER", desc: "Jadwal hari kerja standar" },
  { value: "WEEKEND", label: "WEEKEND", desc: "Jadwal Sabtu / Minggu" },
  { value: "LIBUR1", label: "LIBUR1", desc: "Jadwal libur nasional 1" },
  { value: "LIBUR2", label: "LIBUR2", desc: "Jadwal libur nasional 2 / khusus" },
];

function getPreviousDateISO(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return getTodayISO();
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function createEmptyStationOfficers(): StationOfficersConfig {
  return {
    timer_bp_s1: "",
    timer_bp_s2: "",
    timer_bk_s1: "",
    timer_bk_s2: "",
    kasir_bp_s1: "",
    kasir_bp_s2: "",
    kasir_bk_s1: "",
    kasir_bk_s2: "",
    ppa_jompo_s1: "",
    ppa_jompo_s2: "",
    ppa_pbg_s1: "",
    ppa_pbg_s2: "",
    ppt_bp_s1: "",
    ppt_bp_s2: "",
    ppt_bk_s1: "",
    ppt_bk_s2: "",
  };
}

function encodePairClient(k1: string, v1: string, k2: string, v2: string): string {
  const a = v1.trim();
  const b = v2.trim();
  if (!a && !b) return "";
  return `${k1}=${a}|${k2}=${b}`;
}

function normPool(val?: string): string {
  const s = String(val || "").trim().toUpperCase();
  if (!s) return "";
  if (s === "BK" || s.includes("BUKATEJA")) return "BK";
  if (s === "BP" || s.includes("BULUPITU")) return "BP";
  return s;
}

function filterOptionsByPool(
  options: MasterOption[],
  targetPool: string,
  keepId?: string
): MasterOption[] {
  const pool = normPool(targetPool);
  if (!pool) return options;
  const keepUpper = String(keepId || "").trim().toUpperCase();
  const matched = options.filter((o) => {
    const oPool = normPool(o.awal_operasional);
    const idUpper = String(o.id || "").trim().toUpperCase();
    return oPool === pool || (keepUpper && idUpper === keepUpper);
  });
  return matched.length > 0 ? matched : options;
}

function buildEmptyManifestRow(
  tanggal: string,
  armada: string,
  pola: PolaOperasional,
  actor: string
): DataManifestRow {
  const compact = tanggal.replace(/-/g, "");
  return {
    id_manifest: `MNF-${compact}-${armada}`,
    tanggal_operasional: tanggal,
    id_koridor: "KOR01",
    id_armada: armada,
    pola_operasional: pola,
    id_pramudi: "",
    id_timer_shift1: "",
    id_timer_shift2: "",
    id_pramujasa_shift1: "",
    id_pramujasa_shift2: "",
    id_kasir_shift1: "",
    id_kasir_shift2: "",
    id_ppa_shift1: "",
    id_ppa_shift2: "",
    id_ppt_bulupitu: "",
    id_ppt_bukateja: "",
    id_ppt_shift1: "",
    id_ppt_shift2: "",
    status_generate: "BELUM",
    status_operasional: "AKTIF",
    created_by: actor,
    keterangan: "",
  };
}

function renderMasterSelect(
  value: string,
  onChange: (val: string) => void,
  options: MasterOption[],
  placeholder: string,
  disabled?: boolean,
  showRole?: boolean
) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="w-full min-w-[130px] px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-50 cursor-pointer"
    >
      <option value="">{placeholder}</option>
      {options
        .filter((o) => !o.status || o.status === "AKTIF")
        .map((o) => (
          <option key={`${o.id}-${o.nama}`} value={o.id}>
            {o.id} · {o.nama}
            {showRole && o.role_label ? ` (${o.role_label})` : ""}
          </option>
        ))}
    </select>
  );
}

export function ManifestPage({
  apiUrl,
  user,
  filterTanggal,
  onRefreshDashboard,
}: ManifestPageProps) {
  const canEdit = isAllowedDashboardRole(user.role);
  const [selectedDate, setSelectedDate] = useState<string>(
    filterTanggal || getTodayISO()
  );
  const [polaOperasional, setPolaOperasional] = useState<PolaOperasional>("REGULER");
  const [bundle, setBundle] = useState<ManifestBundle | null>(null);
  const [draftByArmada, setDraftByArmada] = useState<Record<string, DataManifestRow>>({});
  const [includeCadangan, setIncludeCadangan] = useState(false);
  const [activeTab, setActiveTab] = useState<SubTab>("manifest");

  // 16 Station, Halte & Pos Officers (not bound to specific armada)
  const [stationOfficers, setStationOfficers] = useState<StationOfficersConfig>(
    createEmptyStationOfficers
  );
  const [pptManualMode, setPptManualMode] = useState(false);

  // Operational rit cancellation controls
  const [opFilterArmada, setOpFilterArmada] = useState("");
  const [opFilterStatus, setOpFilterStatus] = useState("");
  const [bulkArmada, setBulkArmada] = useState("LB01");
  const [bulkFromRit, setBulkFromRit] = useState("R05");
  const [bulkStatus, setBulkStatus] = useState<"BATAL" | "DIALIHKAN" | "TERJADWAL">("BATAL");
  const [bulkPengganti, setBulkPengganti] = useState("LBC01");
  const [bulkKeterangan, setBulkKeterangan] = useState("");

  const [operasionalGasUrl, setOperasionalGasUrl] = useState<string>(() => {
    const saved = localStorage.getItem(OPERASIONAL_GAS_STORAGE_KEY) || "";
    return saved && isValidGasEndpoint(saved) ? saved : "";
  });
  const [opGasInput, setOpGasInput] = useState<string>(() => {
    const saved = localStorage.getItem(OPERASIONAL_GAS_STORAGE_KEY) || "";
    return saved && isValidGasEndpoint(saved) ? saved : "";
  });
  const [testingOpGas, setTestingOpGas] = useState(false);
  const [opGasResult, setOpGasResult] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  const [integrasiUnlocked, setIntegrasiUnlocked] = useState(false);
  const [integrasiPassInput, setIntegrasiPassInput] = useState("");
  const [integrasiLockErr, setIntegrasiLockErr] = useState("");

  function handleUnlockIntegrasi(e: FormEvent) {
    e.preventDefault();
    if (integrasiPassInput === ENDPOINT_LOCK_PASSWORD) {
      setIntegrasiUnlocked(true);
      setIntegrasiPassInput("");
      setIntegrasiLockErr("");
    } else {
      setIntegrasiLockErr("Password pengaman salah.");
    }
  }

  function handleLockIntegrasi() {
    setIntegrasiUnlocked(false);
    setIntegrasiPassInput("");
    setIntegrasiLockErr("");
  }

  const effectiveOpGasUrl = operasionalGasUrl.trim() || apiUrl;

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingRit, setUpdatingRit] = useState(false);
  const [copiedScriptKind, setCopiedScriptKind] = useState<"dashboard" | "operasional" | null>(null);
  const [copyingScriptKind, setCopyingScriptKind] = useState<"dashboard" | "operasional" | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (filterTanggal && /^\d{4}-\d{2}-\d{2}$/.test(filterTanggal)) {
      setSelectedDate(filterTanggal);
    }
  }, [filterTanggal]);

  const loadBundle = useCallback(
    async (tanggal: string, forceRefresh = false) => {
      setLoading(true);
      setFeedback(null);
      try {
        const res = await fetchManifestBundle(effectiveOpGasUrl, tanggal, forceRefresh);
        setBundle(res);

        const existingMap: Record<string, DataManifestRow> = {};
        let detectedPola: PolaOperasional | null = null;
        for (const r of res.manifest_rows) {
          existingMap[r.id_armada.toUpperCase()] = r;
          if (!detectedPola && r.pola_operasional) {
            const p = r.pola_operasional.toUpperCase() as PolaOperasional;
            if (["REGULER", "WEEKEND", "LIBUR1", "LIBUR2"].includes(p)) {
              detectedPola = p;
            }
          }
        }
        if (detectedPola) {
          setPolaOperasional(detectedPola);
        }

        const nextDraft: Record<string, DataManifestRow> = {};
        const armadaList =
          res.masters.armada.length > 0
            ? res.masters.armada.map((a) => a.id_armada)
            : Array.from({ length: 14 }, (_, i) => `LB${String(i + 1).padStart(2, "0")}`);

        for (const arm of armadaList) {
          nextDraft[arm] =
            existingMap[arm] ||
            buildEmptyManifestRow(
              tanggal,
              arm,
              detectedPola || polaOperasional,
              user.nama || user.username
            );
        }
        setDraftByArmada(nextDraft);

        const parsedStation =
          res.station_officers || parseStationOfficersFromManifest(res.manifest_rows || []);
        setStationOfficers(parsedStation);
      } catch (err) {
        setFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Gagal memuat data manifest.",
        });
      } finally {
        setLoading(false);
      }
    },
    [effectiveOpGasUrl, polaOperasional, user.nama, user.username]
  );

  useEffect(() => {
    loadBundle(selectedDate, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  const visibleArmadas = useMemo(() => {
    const all = bundle?.masters.armada || [];
    if (all.length === 0) {
      return Array.from({ length: 14 }, (_, i) => ({
        id_armada: `LB${String(i + 1).padStart(2, "0")}`,
        nopol: "-",
        awal_operasional: i + 1 <= 7 ? "BK" : "BP",
        status_armada: "REGULER",
        status_operasi: "AKTIF",
      }));
    }
    return all.filter(
      (a) => includeCadangan || a.status_armada !== "CADANGAN"
    );
  }, [bundle, includeCadangan]);

  const matchingJadwalCount = useMemo(() => {
    if (!bundle) return 0;
    const activeArmadas = new Set(visibleArmadas.map((a) => a.id_armada));
    return bundle.masters.jadwal.filter(
      (j) =>
        j.pola_operasional === polaOperasional &&
        (!j.status || j.status === "AKTIF") &&
        activeArmadas.has(j.id_armada)
    ).length;
  }, [bundle, polaOperasional, visibleArmadas]);

  const pptCombinedOptions = useMemo<MasterOption[]>(() => {
    const seen = new Set<string>();
    const out: MasterOption[] = [];
    const pushList = (items: MasterOption[] | undefined, fallbackRole: string) => {
      if (!Array.isArray(items)) return;
      for (const o of items) {
        const key = String(o.id || "").trim().toUpperCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push({
          ...o,
          role_label: o.role_label || fallbackRole,
        });
      }
    };
    pushList(bundle?.masters.pramujasa, "Pramujasa");
    pushList(bundle?.masters.ppa, "PPA");
    pushList(bundle?.masters.timer, "Timer");
    pushList(bundle?.masters.ppt, "PPT");
    return out;
  }, [bundle]);

  function updateArmadaField(
    armada: string,
    field: keyof DataManifestRow,
    value: string
  ) {
    setDraftByArmada((prev) => {
      const current =
        prev[armada] ||
        buildEmptyManifestRow(
          selectedDate,
          armada,
          polaOperasional,
          user.nama || user.username
        );
      return {
        ...prev,
        [armada]: {
          ...current,
          [field]: value,
        },
      };
    });
  }

  function updateStationOfficer(field: keyof StationOfficersConfig, value: string) {
    setStationOfficers((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  async function handleCopyPreviousDay() {
    const prevDate = getPreviousDateISO(selectedDate);
    setLoading(true);
    setFeedback(null);
    try {
      const prevBundle = await fetchManifestBundle(effectiveOpGasUrl, prevDate, true);
      if (!prevBundle.manifest_rows || prevBundle.manifest_rows.length === 0) {
        setFeedback({
          type: "error",
          text: `Belum ada data manifest pada tanggal ${prevDate} untuk disalin.`,
        });
        return;
      }
      const prevStation =
        prevBundle.station_officers ||
        parseStationOfficersFromManifest(prevBundle.manifest_rows);
      setStationOfficers(prevStation);

      const compactTarget = selectedDate.replace(/-/g, "");
      setDraftByArmada((prev) => {
        const next = { ...prev };
        for (const r of prevBundle.manifest_rows) {
          next[r.id_armada] = {
            ...r,
            id_manifest: `MNF-${compactTarget}-${r.id_armada}`,
            tanggal_operasional: selectedDate,
            pola_operasional: polaOperasional,
            status_generate: "BELUM",
            status_operasional: "AKTIF",
            created_by: user.nama || user.username,
            keterangan: "",
          };
        }
        return next;
      });
      setFeedback({
        type: "info",
        text: `Berhasil menyalin 16 petugas Terminal/Halte/Pos dan ${prevBundle.manifest_rows.length} kru armada dari tanggal ${prevDate}. Klik "Simpan & Generate" untuk menerbitkan ID_PERJALANAN tanggal ${selectedDate}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyalin manifest sebelumnya.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveAndGenerate() {
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);
    try {
      const encodedTimerS1 = encodePairClient("BP", stationOfficers.timer_bp_s1, "BK", stationOfficers.timer_bk_s1);
      const encodedTimerS2 = encodePairClient("BP", stationOfficers.timer_bp_s2, "BK", stationOfficers.timer_bk_s2);
      const encodedKasirS1 = encodePairClient("BP", stationOfficers.kasir_bp_s1, "BK", stationOfficers.kasir_bk_s1);
      const encodedKasirS2 = encodePairClient("BP", stationOfficers.kasir_bp_s2, "BK", stationOfficers.kasir_bk_s2);
      const encodedPpaS1 = encodePairClient("JOMPO", stationOfficers.ppa_jompo_s1, "PBG", stationOfficers.ppa_pbg_s1);
      const encodedPpaS2 = encodePairClient("JOMPO", stationOfficers.ppa_jompo_s2, "PBG", stationOfficers.ppa_pbg_s2);
      const encodedPptBulupitu = encodePairClient("S1", stationOfficers.ppt_bp_s1, "S2", stationOfficers.ppt_bp_s2);
      const encodedPptBukateja = encodePairClient("S1", stationOfficers.ppt_bk_s1, "S2", stationOfficers.ppt_bk_s2);
      const encodedPptS1 = encodePairClient("BP", stationOfficers.ppt_bp_s1, "BK", stationOfficers.ppt_bk_s1);
      const encodedPptS2 = encodePairClient("BP", stationOfficers.ppt_bp_s2, "BK", stationOfficers.ppt_bk_s2);

      const entries: DataManifestRow[] = visibleArmadas
        .map((a): DataManifestRow | null => {
          const row = draftByArmada[a.id_armada];
          if (!row) return null;
          return {
            ...row,
            tanggal_operasional: selectedDate,
            pola_operasional: polaOperasional,
            id_koridor: "KOR01",
            id_timer_shift1: encodedTimerS1,
            id_timer_shift2: encodedTimerS2,
            id_kasir_shift1: encodedKasirS1,
            id_kasir_shift2: encodedKasirS2,
            id_ppa_shift1: encodedPpaS1,
            id_ppa_shift2: encodedPpaS2,
            id_ppt_bulupitu: encodedPptBulupitu,
            id_ppt_bukateja: encodedPptBukateja,
            id_ppt_shift1: encodedPptS1,
            id_ppt_shift2: encodedPptS2,
          };
        })
        .filter((r): r is DataManifestRow => r !== null);

      const res = await saveManifestAndGenerate(effectiveOpGasUrl, {
        auth: user,
        tanggal: selectedDate,
        pola_operasional: polaOperasional,
        id_koridor: "KOR01",
        created_by: user.nama || user.username,
        station_officers: stationOfficers,
        entries,
      });

      setFeedback({ type: "success", text: res.message });
      await loadBundle(selectedDate, true);
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan & generate manifest.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSingleRitStatus(
    idPerjalanan: string,
    idArmada: string,
    nextStatus: "TERJADWAL" | "BATAL"
  ) {
    if (!canEdit) return;
    setUpdatingRit(true);
    setFeedback(null);
    try {
      const res = await updateRitStatusOnGas(effectiveOpGasUrl, {
        auth: user,
        tanggal: selectedDate,
        id_armada: idArmada,
        mode: "SINGLE",
        id_perjalanan: idPerjalanan,
        status_perjalanan: nextStatus,
        keterangan:
          nextStatus === "BATAL"
            ? `Dibatalkan oleh ${user.nama || user.username}`
            : `Diaktifkan kembali oleh ${user.nama || user.username}`,
        updated_by: user.nama || user.username,
      });
      setFeedback({ type: "success", text: res.message });
      await loadBundle(selectedDate, true);
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal memperbarui status rit.",
      });
    } finally {
      setUpdatingRit(false);
    }
  }

  async function handleBulkRitStatus() {
    if (!canEdit) return;
    setUpdatingRit(true);
    setFeedback(null);
    try {
      const res = await updateRitStatusOnGas(effectiveOpGasUrl, {
        auth: user,
        tanggal: selectedDate,
        id_armada: bulkArmada,
        mode: "FROM_RIT",
        id_rit: bulkFromRit,
        status_perjalanan: bulkStatus,
        armada_pengganti: bulkStatus === "DIALIHKAN" ? bulkPengganti : "",
        keterangan:
          bulkKeterangan.trim() ||
          `Kendali ${bulkStatus} mulai ${bulkFromRit} oleh ${user.nama || user.username}`,
        updated_by: user.nama || user.username,
      });
      setFeedback({ type: "success", text: res.message });
      setBulkKeterangan("");
      await loadBundle(selectedDate, true);
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal memproses kendali rit armada.",
      });
    } finally {
      setUpdatingRit(false);
    }
  }

  function handleSaveOpGasUrl() {
    const cleaned = opGasInput.trim();
    if (!cleaned) {
      localStorage.removeItem(OPERASIONAL_GAS_STORAGE_KEY);
      setOperasionalGasUrl("");
      setOpGasResult({
        type: "success",
        text: "Endpoint DB_OPERASIONAL dikembalikan ke Endpoint Dashboard utama.",
      });
      return;
    }
    const validationErr = getGasEndpointValidationError(cleaned);
    if (validationErr) {
      setOpGasResult({
        type: "error",
        text: validationErr,
      });
      return;
    }
    localStorage.setItem(OPERASIONAL_GAS_STORAGE_KEY, cleaned);
    setOperasionalGasUrl(cleaned);
    setOpGasResult({
      type: "success",
      text: "URL Apps Script DB_OPERASIONAL tersimpan. Klik Uji Koneksi (Ping) untuk memastikan endpoint GET & POST siap.",
    });
  }

  function handleResetOpGasUrl() {
    localStorage.removeItem(OPERASIONAL_GAS_STORAGE_KEY);
    setOperasionalGasUrl("");
    setOpGasInput("");
    setOpGasResult({
      type: "success",
      text: "Endpoint DB_OPERASIONAL direset ke Endpoint Dashboard utama.",
    });
  }

  async function handleTestOpGasUrl() {
    const typed = opGasInput.trim();
    const target = typed || effectiveOpGasUrl;
    setTestingOpGas(true);
    setOpGasResult(null);
    const res = await pingOperasionalGas(target);
    if (res.ok && typed && isValidGasEndpoint(typed)) {
      localStorage.setItem(OPERASIONAL_GAS_STORAGE_KEY, typed);
      setOperasionalGasUrl(typed);
    }
    setOpGasResult({
      type: res.ok ? "success" : "error",
      text:
        res.ok && typed
          ? `${res.message} URL otomatis tersimpan dan aktif digunakan.`
          : res.message,
    });
    setTestingOpGas(false);
  }

  async function handleCopyEndpoint() {
    try {
      await navigator.clipboard.writeText(appEndpointUrl);
      setCopiedEndpoint(true);
      setTimeout(() => setCopiedEndpoint(false), 2000);
    } catch {
      // Clipboard blocked in some iframe policies; URL remains selectable in UI
    }
  }

  async function handleCopyGasScript(kind: "dashboard" | "operasional") {
    setCopyingScriptKind(kind);
    try {
      const resp = await fetch(`/api/gas-script/${kind}`);
      if (!resp.ok) throw new Error("Gagal mengambil script Apps Script.");
      const text = await resp.text();
      await navigator.clipboard.writeText(text);
      setCopiedScriptKind(kind);
      setTimeout(() => setCopiedScriptKind(null), 2500);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyalin script ke clipboard. Gunakan tombol Unduh file .gs.",
      });
    } finally {
      setCopyingScriptKind(null);
    }
  }

  const operasionalList = useMemo(() => {
    const rows = bundle?.operasional_rows || [];
    return rows.filter((r) => {
      if (opFilterArmada && r.id_armada !== opFilterArmada) return false;
      if (opFilterStatus && r.status_perjalanan !== opFilterStatus) return false;
      return true;
    });
  }, [bundle, opFilterArmada, opFilterStatus]);

  const opSummary = useMemo(() => {
    const rows = bundle?.operasional_rows || [];
    const total = rows.length;
    const batal = rows.filter((r) => r.status_perjalanan === "BATAL").length;
    const dialihkan = rows.filter((r) => r.status_perjalanan === "DIALIHKAN").length;
    const aktif = total - batal;
    return { total, aktif, batal, dialihkan };
  }, [bundle]);

  const appEndpointUrl = `${effectiveOpGasUrl}?action=operasional.get&tanggal=${selectedDate}`;

  return (
    <div className="space-y-5">
      {/* Access & Header Banner */}
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Kontrol Operasional Satu Pintu (`DATA_MANIFEST` → `DATA_OPERASIONAL`)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Admin Kantor &amp; Koorlay mengisi penugasan petugas dan pola operasional di sini.
              Sistem otomatis men-generate <strong>ID_PERJALANAN</strong> ke{" "}
              <code className="text-sky-700 dark:text-sky-300">DATA_OPERASIONAL</code> untuk
              dikonsumsi Aplikasi Lapangan &amp; Dashboard.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md font-semibold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">
              Akses: {user.role} ({user.nama || user.username})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div>
            <label
              htmlFor="manifestDateInput"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Tanggal Operasional
            </label>
            <input
              id="manifestDateInput"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            />
          </div>

          <div>
            <label
              htmlFor="manifestPolaSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Pola Operasional ({matchingJadwalCount} rit di MASTER_JADWAL)
            </label>
            <select
              id="manifestPolaSelect"
              value={polaOperasional}
              onChange={(e) => setPolaOperasional(e.target.value as PolaOperasional)}
              className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              {POLA_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label} — {p.desc}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={handleCopyPreviousDay}
              disabled={loading || saving}
              className="w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salin Kemarin</span>
            </button>
            <button
              type="button"
              onClick={() => loadBundle(selectedDate, true)}
              disabled={loading}
              title="Muat ulang data manifest & operasional dari Google Sheets"
              className="py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleSaveAndGenerate}
              disabled={!canEdit || saving || loading}
              className="w-full py-2 px-4 flex items-center justify-center gap-2 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? "Menyimpan & Generate..."
                  : "Simpan & Generate DATA_OPERASIONAL"}
              </span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`text-xs px-3.5 py-2.5 rounded-lg border flex items-start gap-2 ${
              feedback.type === "success"
                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200"
                : feedback.type === "error"
                  ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-700/60 text-rose-800 dark:text-rose-200"
                  : "bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-700/60 text-sky-800 dark:text-sky-200"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : feedback.type === "error" ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <SlidersHorizontal className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 flex flex-wrap items-center justify-between gap-2">
              <span>{feedback.text}</span>
              {feedback.type === "error" && activeTab !== "integrasi" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("integrasi")}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded bg-rose-700 hover:bg-rose-600 text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cek Endpoint DB_OPERASIONAL
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Manifest Armada Tersimpan
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {bundle?.manifest_rows.length || 0} / {visibleArmadas.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            ID_PERJALANAN Aktif
          </div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {opSummary.aktif}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Rit Dibatalkan (Kendala)
          </div>
          <div className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
            {opSummary.batal}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Rit Dialihkan (Cadangan)
          </div>
          <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
            {opSummary.dialihkan}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab("manifest");
            handleLockIntegrasi();
          }}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            activeTab === "manifest"
              ? "bg-slate-900 text-white dark:bg-sky-600"
              : "bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
          }`}
        >
          1. Input DATA_MANIFEST ({visibleArmadas.length} Armada)
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("operasional");
            handleLockIntegrasi();
          }}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            activeTab === "operasional"
              ? "bg-slate-900 text-white dark:bg-sky-600"
              : "bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
          }`}
        >
          2. DATA_OPERASIONAL &amp; Pembatalan Rit ({opSummary.total})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("integrasi")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            activeTab === "integrasi"
              ? "bg-slate-900 text-white dark:bg-sky-600"
              : "bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
          }`}
        >
          {integrasiUnlocked ? (
            <Unlock className="w-3.5 h-3.5" />
          ) : (
            <Lock className="w-3.5 h-3.5" />
          )}
          <span>3. Endpoint &amp; Apps Script DB_OPERASIONAL</span>
        </button>
      </div>

      {/* TAB 1: DATA_MANIFEST */}
      {activeTab === "manifest" && (
        <div className="space-y-4">
          {/* Bagian 1: Petugas Terminal, Halte & Pos Harian (Tidak Melekat pada Armada) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* TIMER (4 Petugas: Bulupitu S1/S2, Bukateja S1/S2) */}
            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Petugas Timer (Terminal Pemberangkatan)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    4 petugas/hari — otomatis mengikuti terminal asal keberangkatan rit &amp; shift.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Timer Bulupitu · Shift 1
                  </span>
                  {renderMasterSelect(
                    stationOfficers.timer_bp_s1,
                    (v) => updateStationOfficer("timer_bp_s1", v),
                    bundle?.masters.timer || [],
                    "-- Bulupitu S1 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Timer Bulupitu · Shift 2
                  </span>
                  {renderMasterSelect(
                    stationOfficers.timer_bp_s2,
                    (v) => updateStationOfficer("timer_bp_s2", v),
                    bundle?.masters.timer || [],
                    "-- Bulupitu S2 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Timer Bukateja · Shift 1
                  </span>
                  {renderMasterSelect(
                    stationOfficers.timer_bk_s1,
                    (v) => updateStationOfficer("timer_bk_s1", v),
                    bundle?.masters.timer || [],
                    "-- Bukateja S1 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Timer Bukateja · Shift 2
                  </span>
                  {renderMasterSelect(
                    stationOfficers.timer_bk_s2,
                    (v) => updateStationOfficer("timer_bk_s2", v),
                    bundle?.masters.timer || [],
                    "-- Bukateja S2 --",
                    !canEdit
                  )}
                </div>
              </div>
            </div>

            {/* KASIR (4 Petugas: Bulupitu S1/S2, Bukateja S1/S2 — tersaring per awal operasional) */}
            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start gap-2">
                <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Petugas Kasir (Terminal Setoran Akhir)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    4 petugas/hari — nama tersaring sesuai awal operasional (Bulupitu / Bukateja).
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Kasir Bulupitu · Shift 1
                  </span>
                  {renderMasterSelect(
                    stationOfficers.kasir_bp_s1,
                    (v) => updateStationOfficer("kasir_bp_s1", v),
                    filterOptionsByPool(bundle?.masters.kasir || [], "BP", stationOfficers.kasir_bp_s1),
                    "-- Bulupitu S1 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Kasir Bulupitu · Shift 2
                  </span>
                  {renderMasterSelect(
                    stationOfficers.kasir_bp_s2,
                    (v) => updateStationOfficer("kasir_bp_s2", v),
                    filterOptionsByPool(bundle?.masters.kasir || [], "BP", stationOfficers.kasir_bp_s2),
                    "-- Bulupitu S2 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Kasir Bukateja · Shift 1
                  </span>
                  {renderMasterSelect(
                    stationOfficers.kasir_bk_s1,
                    (v) => updateStationOfficer("kasir_bk_s1", v),
                    filterOptionsByPool(bundle?.masters.kasir || [], "BK", stationOfficers.kasir_bk_s1),
                    "-- Bukateja S1 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Kasir Bukateja · Shift 2
                  </span>
                  {renderMasterSelect(
                    stationOfficers.kasir_bk_s2,
                    (v) => updateStationOfficer("kasir_bk_s2", v),
                    filterOptionsByPool(bundle?.masters.kasir || [], "BK", stationOfficers.kasir_bk_s2),
                    "-- Bukateja S2 --",
                    !canEdit
                  )}
                </div>
              </div>
            </div>

            {/* PPA (4 Petugas: Jompo S1/S2, Term. Purbalingga S1/S2) */}
            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Petugas PPA (Pos Pantau Rute)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    4 petugas/hari — setiap rit melewati Pos Jompo &amp; Term. Purbalingga sesuai shift.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    PPA Pos Jompo · Shift 1
                  </span>
                  {renderMasterSelect(
                    stationOfficers.ppa_jompo_s1,
                    (v) => updateStationOfficer("ppa_jompo_s1", v),
                    bundle?.masters.ppa || [],
                    "-- Jompo S1 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    PPA Pos Jompo · Shift 2
                  </span>
                  {renderMasterSelect(
                    stationOfficers.ppa_jompo_s2,
                    (v) => updateStationOfficer("ppa_jompo_s2", v),
                    bundle?.masters.ppa || [],
                    "-- Jompo S2 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    PPA Term. Purbalingga · Shift 1
                  </span>
                  {renderMasterSelect(
                    stationOfficers.ppa_pbg_s1,
                    (v) => updateStationOfficer("ppa_pbg_s1", v),
                    bundle?.masters.ppa || [],
                    "-- Term. Pbg S1 --",
                    !canEdit
                  )}
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    PPA Term. Purbalingga · Shift 2
                  </span>
                  {renderMasterSelect(
                    stationOfficers.ppa_pbg_s2,
                    (v) => updateStationOfficer("ppa_pbg_s2", v),
                    bundle?.masters.ppa || [],
                    "-- Term. Pbg S2 --",
                    !canEdit
                  )}
                </div>
              </div>
            </div>

            {/* PPT (Petugas Penjual Tiket — Berdiri Sendiri di Terminal/Halte, Tidak Melekat pada Armada) */}
            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Ticket className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Petugas PPT (Penjual Tiket — Berdiri Sendiri)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Menampilkan seluruh nama Pramujasa, PPA, &amp; Timer; tersimpan ke{" "}
                      <code>ID_PPT_BULUPITU</code> dan <code>ID_PPT_BUKATEJA</code>.
                    </p>
                  </div>
                </div>
                {pptCombinedOptions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPptManualMode((prev) => !prev)}
                    className="px-2 py-1 text-[10px] font-semibold rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    {pptManualMode ? "Pilih Daftar" : "Input Manual"}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    { key: "ppt_bp_s1", label: "PPT Bulupitu · Shift 1", ph: "-- PPT Bulupitu S1 --" },
                    { key: "ppt_bp_s2", label: "PPT Bulupitu · Shift 2", ph: "-- PPT Bulupitu S2 --" },
                    { key: "ppt_bk_s1", label: "PPT Bukateja · Shift 1", ph: "-- PPT Bukateja S1 --" },
                    { key: "ppt_bk_s2", label: "PPT Bukateja · Shift 2", ph: "-- PPT Bukateja S2 --" },
                  ] as const
                ).map((item) => {
                  const val = stationOfficers[item.key];
                  const hasCustomVal =
                    Boolean(val) &&
                    !pptCombinedOptions.some((o) => o.id.toUpperCase() === val.toUpperCase());
                  const selectOptions = hasCustomVal
                    ? [{ id: val, nama: `${val} (Custom)`, status: "AKTIF", role_label: "PPT" }, ...pptCombinedOptions]
                    : pptCombinedOptions;
                  const useTextInput = pptCombinedOptions.length === 0 || pptManualMode;
                  return (
                    <div key={item.key}>
                      <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {item.label}
                      </span>
                      {useTextInput ? (
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateStationOfficer(item.key, e.target.value)}
                          disabled={!canEdit}
                          placeholder="Ketik ID / Nama PPT..."
                          className="w-full min-w-[130px] px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-50"
                        />
                      ) : (
                        renderMasterSelect(
                          val,
                          (v) => updateStationOfficer(item.key, v),
                          selectOptions,
                          item.ph,
                          !canEdit,
                          true
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bagian 2: Kru Armada Harian (Hanya Pramudi & Pramujasa yang Melekat pada Armada) */}
          <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Penugasan Kru Melekat pada Armada · {selectedDate} ({polaOperasional})
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Hanya Pramudi dan Pramujasa (Shift 1 &amp; Shift 2) yang melekat per nomor lambung bus.
                  </span>
                </div>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCadangan}
                  onChange={(e) => setIncludeCadangan(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700"
                />
                <span>Tampilkan Bus Cadangan (LBC01)</span>
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold sticky left-0 bg-slate-50 dark:bg-[#0b1120] z-10">
                      Armada
                    </th>
                    <th className="py-2.5 px-3 font-semibold">Pramudi</th>
                    <th className="py-2.5 px-3 font-semibold">Pramujasa Shift 1</th>
                    <th className="py-2.5 px-3 font-semibold">Pramujasa Shift 2</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {visibleArmadas.map((arm) => {
                    const row =
                      draftByArmada[arm.id_armada] ||
                      buildEmptyManifestRow(
                        selectedDate,
                        arm.id_armada,
                        polaOperasional,
                        user.nama || user.username
                      );
                    const isGenerated = row.status_generate === "TERGENERATE";
                    return (
                      <tr
                        key={arm.id_armada}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40"
                      >
                        <td className="py-2 px-3 sticky left-0 bg-white dark:bg-[#111827] z-10 border-r border-slate-100 dark:border-slate-800/70">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {arm.id_armada}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {arm.awal_operasional} · {arm.nopol || "-"}
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          {renderMasterSelect(
                            row.id_pramudi,
                            (v) => updateArmadaField(arm.id_armada, "id_pramudi", v),
                            filterOptionsByPool(
                              bundle?.masters.pramudi || [],
                              arm.awal_operasional,
                              row.id_pramudi
                            ),
                            "-- Pilih Pramudi --",
                            !canEdit
                          )}
                        </td>
                        <td className="py-2 px-2">
                          {renderMasterSelect(
                            row.id_pramujasa_shift1,
                            (v) => updateArmadaField(arm.id_armada, "id_pramujasa_shift1", v),
                            filterOptionsByPool(
                              bundle?.masters.pramujasa || [],
                              arm.awal_operasional,
                              row.id_pramujasa_shift1
                            ),
                            "-- Pramujasa S1 --",
                            !canEdit
                          )}
                        </td>
                        <td className="py-2 px-2">
                          {renderMasterSelect(
                            row.id_pramujasa_shift2,
                            (v) => updateArmadaField(arm.id_armada, "id_pramujasa_shift2", v),
                            filterOptionsByPool(
                              bundle?.masters.pramujasa || [],
                              arm.awal_operasional,
                              row.id_pramujasa_shift2
                            ),
                            "-- Pramujasa S2 --",
                            !canEdit
                          )}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              isGenerated
                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {row.status_generate || "BELUM"}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {row.status_operasional || "AKTIF"}
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={row.keterangan || ""}
                            onChange={(e) =>
                              updateArmadaField(arm.id_armada, "keterangan", e.target.value)
                            }
                            placeholder="Catatan..."
                            className="w-44 px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DATA_OPERASIONAL & RIT CANCELLATION */}
      {activeTab === "operasional" && (
        <div className="space-y-4">
          {/* Bulk Cancel / Redirect Panel */}
          <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 space-y-3">
            <div className="flex items-center gap-2">
              <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Kendali Hilangkan / Batalkan Sisa Rit Armada (Koorlay)
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Jika armada mengalami kendala dan tidak dapat melanjutkan perjalanan, pilih armada dan
              mulai dari Rit ke berapa armada berhenti. Baris terkait di{" "}
              <code>DATA_OPERASIONAL</code> akan ditandai <strong>BATAL</strong> (atau{" "}
              <strong>DIALIHKAN</strong>) sehingga tidak tampil sebagai rit aktif di aplikasi lapangan.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
              <div>
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Armada
                </span>
                <select
                  value={bulkArmada}
                  onChange={(e) => setBulkArmada(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                >
                  {visibleArmadas.map((a) => (
                    <option key={a.id_armada} value={a.id_armada}>
                      {a.id_armada} ({a.awal_operasional})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Mulai Dari Rit
                </span>
                <select
                  value={bulkFromRit}
                  onChange={(e) => setBulkFromRit(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                >
                  {["R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08"].map((r) => (
                    <option key={r} value={r}>
                      {r} s/d selesai
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Status Baru
                </span>
                <select
                  value={bulkStatus}
                  onChange={(e) =>
                    setBulkStatus(e.target.value as "BATAL" | "DIALIHKAN" | "TERJADWAL")
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                >
                  <option value="BATAL">BATAL (Hilangkan Rit)</option>
                  <option value="DIALIHKAN">DIALIHKAN ke Cadangan</option>
                  <option value="TERJADWAL">TERJADWAL (Aktifkan Ulang)</option>
                </select>
              </div>
              {bulkStatus === "DIALIHKAN" && (
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Bus Pengganti
                  </span>
                  <input
                    type="text"
                    value={bulkPengganti}
                    onChange={(e) => setBulkPengganti(e.target.value.toUpperCase())}
                    placeholder="LBC01"
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                  />
                </div>
              )}
              <div className={bulkStatus === "DIALIHKAN" ? "" : "lg:col-span-2"}>
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Alasan / Keterangan Kendala
                </span>
                <input
                  type="text"
                  value={bulkKeterangan}
                  onChange={(e) => setBulkKeterangan(e.target.value)}
                  placeholder="Contoh: Armada kendala mesin di Purbalingga"
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <button
                  type="button"
                  onClick={handleBulkRitStatus}
                  disabled={!canEdit || updatingRit || opSummary.total === 0}
                  className="w-full py-2 px-3 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {updatingRit ? "Memproses..." : "Terapkan Kendali Rit"}
                </button>
              </div>
            </div>
          </div>

          {/* DATA_OPERASIONAL Table */}
          <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Hasil Generate DATA_OPERASIONAL ({operasionalList.length} ID_PERJALANAN)
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={opFilterArmada}
                  onChange={(e) => setOpFilterArmada(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                >
                  <option value="">Semua Armada</option>
                  {visibleArmadas.map((a) => (
                    <option key={a.id_armada} value={a.id_armada}>
                      {a.id_armada}
                    </option>
                  ))}
                </select>
                <select
                  value={opFilterStatus}
                  onChange={(e) => setOpFilterStatus(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                >
                  <option value="">Semua Status</option>
                  <option value="TERJADWAL">TERJADWAL</option>
                  <option value="BATAL">BATAL</option>
                  <option value="DIALIHKAN">DIALIHKAN</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">ID_PERJALANAN</th>
                    <th className="py-2.5 px-3 font-semibold">Rute / Jam</th>
                    <th className="py-2.5 px-3 font-semibold">Pola</th>
                    <th className="py-2.5 px-3 font-semibold">Pramudi</th>
                    <th className="py-2.5 px-3 font-semibold">Pramujasa</th>
                    <th className="py-2.5 px-3 font-semibold">Timer (Asal)</th>
                    <th className="py-2.5 px-3 font-semibold">Kasir (Akhir)</th>
                    <th className="py-2.5 px-3 font-semibold">PPA (Jompo &amp; Pbg)</th>
                    <th className="py-2.5 px-3 font-semibold">PPT</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Kontrol Rit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {operasionalList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={11}
                        className="py-6 px-4 text-center text-slate-500 dark:text-slate-400"
                      >
                        Belum ada data <code>ID_PERJALANAN</code> tergenerate untuk tanggal{" "}
                        {selectedDate}. Isi tab <strong>1. Input DATA_MANIFEST</strong> lalu klik{" "}
                        <strong>Simpan &amp; Generate DATA_OPERASIONAL</strong>.
                      </td>
                    </tr>
                  ) : (
                    operasionalList.map((op) => {
                      const isBatal = op.status_perjalanan === "BATAL";
                      const arahBadge =
                        op.terminal_awal && op.terminal_akhir
                          ? `${op.terminal_awal === "BULUPITU" ? "BP" : "BK"}→${
                              op.terminal_akhir === "BULUPITU" ? "BP" : "BK"
                            }`
                          : "";
                      return (
                        <tr
                          key={op.id_perjalanan}
                          className={
                            isBatal
                              ? "bg-rose-50/40 dark:bg-rose-950/20 opacity-80"
                              : "hover:bg-slate-50 dark:hover:bg-slate-900/40"
                          }
                        >
                          <td className="py-2 px-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {op.id_perjalanan}
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                            <span>{op.jam_berangkat || "-"}</span>
                            {arahBadge && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {arahBadge}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3">{op.pola_operasional}</td>
                          <td className="py-2 px-3">{op.nama_pramudi || "-"}</td>
                          <td className="py-2 px-3">{op.nama_pramujasa || "-"}</td>
                          <td className="py-2 px-3">{op.nama_timer || "-"}</td>
                          <td className="py-2 px-3">{op.nama_kasir || "-"}</td>
                          <td className="py-2 px-3">{op.nama_ppa || "-"}</td>
                          <td className="py-2 px-3">
                            {op.nama_ppt_bp || op.nama_ppt_bk
                              ? [
                                  op.nama_ppt_bp ? `${op.nama_ppt_bp} (BP)` : "",
                                  op.nama_ppt_bk ? `${op.nama_ppt_bk} (BK)` : "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")
                              : op.nama_ppt || "-"}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                isBatal
                                  ? "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300"
                                  : op.status_perjalanan === "DIALIHKAN"
                                    ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                    : "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                              }`}
                            >
                              {op.status_perjalanan}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {isBatal ? (
                              <button
                                type="button"
                                disabled={updatingRit || !canEdit}
                                onClick={() =>
                                  handleSingleRitStatus(
                                    op.id_perjalanan,
                                    op.id_armada,
                                    "TERJADWAL"
                                  )
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                              >
                                Aktifkan
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={updatingRit || !canEdit}
                                onClick={() =>
                                  handleSingleRitStatus(
                                    op.id_perjalanan,
                                    op.id_armada,
                                    "BATAL"
                                  )
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
                              >
                                Batalkan Rit
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ENDPOINT & APPS SCRIPT DB_OPERASIONAL */}
      {activeTab === "integrasi" && (
        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Salin / Unduh Kode Apps Script Terbaru (Siap Paste ke Google Sheets)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Sudah mencakup integrasi folder tahunan/bulanan <code>DB_OPERASIONAL</code>, kolom{" "}
                <code>ID_PPT_BULUPITU</code> / <code>ID_PPT_BUKATEJA</code>, dan seluruh folder modul terbaru.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  1. Code.gs — DASHBOARD_TEMAN_ANTENG
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Pasang di spreadsheet utama <strong>DASHBOARD_TEMAN_ANTENG</strong> (<code>gas/Code.gs</code>).
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyGasScript("dashboard")}
                  disabled={copyingScriptKind === "dashboard"}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {copiedScriptKind === "dashboard" ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Code.gs Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copyingScriptKind === "dashboard" ? "Menyalin..." : "Salin Code.gs"}</span>
                    </>
                  )}
                </button>
                <a
                  href="/api/gas-script/dashboard?download=1"
                  download="Code.gs"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <span>Unduh Code.gs</span>
                </a>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  2. OperasionalCode.gs — DB_OPERASIONAL
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Pasang 1x di spreadsheet <strong>DB_OPERASIONAL</strong> (<code>gas/OperasionalCode.gs</code>).
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyGasScript("operasional")}
                  disabled={copyingScriptKind === "operasional"}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {copiedScriptKind === "operasional" ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>OperasionalCode.gs Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>
                        {copyingScriptKind === "operasional" ? "Menyalin..." : "Salin OperasionalCode.gs"}
                      </span>
                    </>
                  )}
                </button>
                <a
                  href="/api/gas-script/operasional?download=1"
                  download="OperasionalCode.gs"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <span>Unduh OperasionalCode.gs</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "integrasi" && !integrasiUnlocked && (
        <div className="bg-white dark:bg-[#111827] p-6 rounded-xl border border-slate-200 dark:border-slate-800 max-w-lg space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tab Endpoint &amp; Apps Script Terkunci
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Kolom konfigurasi Endpoint dan Apps Script dikunci untuk mencegah salah
                pencet atau perubahan alamat secara tidak sengaja. Masukkan password pengaman untuk
                membuka.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockIntegrasi} className="space-y-3">
            <div>
              <label
                htmlFor="integrasiUnlockPass"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Password Pengaman
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="integrasiUnlockPass"
                  type="password"
                  value={integrasiPassInput}
                  onChange={(e) => {
                    setIntegrasiPassInput(e.target.value);
                    if (integrasiLockErr) setIntegrasiLockErr("");
                  }}
                  placeholder="Masukkan password pengaman"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  required
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Buka Kunci</span>
                </button>
              </div>
            </div>
            {integrasiLockErr && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{integrasiLockErr}</p>
            )}
          </form>
        </div>
      )}

      {activeTab === "integrasi" && integrasiUnlocked && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
                <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Konfigurasi Web App Apps Script DB_OPERASIONAL
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tempel URL Web App hasil deploy dari file{" "}
                    <code className="text-sky-700 dark:text-sky-300">gas/OperasionalCode.gs</code>{" "}
                    pada spreadsheet <strong>DB_OPERASIONAL</strong> (
                    <code>1HjjitWcluc4A4_c_GJIk5UixdfVskB6cGK640RWSgPE</code>) agar tombol Simpan
                    &amp; Generate serta Pembatalan Rit menulis langsung ke Google Sheets. Jika
                    dikosongkan, sistem menggunakan Endpoint Dashboard utama.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLockIntegrasi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Kunci Kembali</span>
              </button>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="operasionalGasUrlInput"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                URL Web App Apps Script DB_OPERASIONAL (/exec)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="operasionalGasUrlInput"
                  type="url"
                  value={opGasInput}
                  onChange={(e) => setOpGasInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={handleSaveOpGasUrl}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Simpan URL
                </button>
                <button
                  type="button"
                  onClick={handleTestOpGasUrl}
                  disabled={testingOpGas}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {testingOpGas ? "Menguji..." : "Uji Koneksi (Ping)"}
                </button>
                {operasionalGasUrl && (
                  <button
                    type="button"
                    onClick={handleResetOpGasUrl}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Reset Default
                  </button>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 break-all">
                Endpoint aktif saat ini: <span className="font-mono">{effectiveOpGasUrl}</span>
              </div>
            </div>

            {opGasResult && (
              <div
                role="status"
                className={`text-xs px-3.5 py-2.5 rounded-lg border flex items-start gap-2 ${
                  opGasResult.type === "success"
                    ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200"
                    : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-700/60 text-rose-800 dark:text-rose-200"
                }`}
              >
                {opGasResult.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{opGasResult.text}</span>
              </div>
            )}

            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
              <div className="font-bold text-slate-800 dark:text-slate-100">
                Langkah Pasang Apps Script di DB_OPERASIONAL:
              </div>
              <ol className="list-decimal pl-5 space-y-1 text-[11px]">
                <li>
                  Buka spreadsheet <strong>DB_OPERASIONAL</strong> lalu klik menu{" "}
                  <strong>Extensions &gt; Apps Script</strong>.
                </li>
                <li>
                  Salin seluruh isi file <code>gas/OperasionalCode.gs</code> ke{" "}
                  <code>Code.gs</code> lalu simpan (Ctrl+S).
                </li>
                <li>
                  Pilih fungsi <code>testSetup</code> lalu klik <strong>Run</strong> untuk
                  memberi izin akses ke <code>DB_OPERASIONAL</code> dan <code>MASTER_DB</code>.
                </li>
                <li>
                  Klik <strong>Deploy &gt; New deployment &gt; Web app</strong> (Execute as:{" "}
                  <em>Me</em>, Who has access: <em>Anyone / Siapa saja</em>).
                </li>
                <li>
                  Salin URL Web App (berakhiran <code>/exec</code>), tempel di kolom di atas, klik{" "}
                  <strong>Simpan URL</strong> lalu <strong>Uji Koneksi</strong>.
                </li>
              </ol>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Endpoint JSON `DATA_OPERASIONAL` untuk Aplikasi Timer, Pramujasa, PPT, PPA &amp; Kasir
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Aplikasi lapangan cukup memanggil URL ini untuk menarik daftar{" "}
                <code>ID_PERJALANAN</code> aktif beserta nama{" "}
                <strong>Pramudi, Pramujasa, Timer, Kasir, PPA, dan PPT</strong> secara otomatis tanpa
                perlu mengetik manual. Rit berstatus <code>BATAL</code> otomatis disaring.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800">
              <div className="flex-1 font-mono text-[11px] text-sky-700 dark:text-sky-300 break-all">
                GET {appEndpointUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyEndpoint}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                {copiedEndpoint ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin URL</span>
                  </>
                )}
              </button>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div>
                <strong>Parameter opsional tambahan:</strong>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                <li>
                  <code>&amp;shift=SHIFT 1</code> atau <code>&amp;shift=SHIFT 2</code> untuk
                  memfilter tugas per shift
                </li>
                <li>
                  <code>&amp;id_armada=LB01</code> untuk memfilter per nomor lambung
                </li>
                <li>
                  <code>&amp;include_batal=1</code> bila ingin ikut menampilkan rit yang berstatus
                  BATAL
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
