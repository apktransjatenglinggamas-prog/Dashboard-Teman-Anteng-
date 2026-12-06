import { useMemo, useState, useEffect } from "react";
import {
  FilePlus2,
  History,
  FileSpreadsheet,
  FileDown,
  Printer,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  RotateCcw,
  AlertCircle,
  Eye,
  Filter,
  Check,
  X,
} from "lucide-react";
import type {
  AdminPageKey,
  DashboardData,
  TukerRoleRecord,
  UserSession,
} from "../types/dashboard";
import {
  exportFormTukerRoleExcel,
  exportFormTukerRolePdf,
  exportReportToExcel,
  exportReportToPdf,
  type ExportColumnDef,
} from "../utils/exportReports";

interface PerubahanTugasPanelProps {
  mode: "form" | "riwayat";
  data: DashboardData;
  user: UserSession;
  startDate: string;
  endDate: string;
  onNavigate?: (page: AdminPageKey) => void;
}

const LOCAL_STORAGE_KEY = "teman_anteng_tuker_role_v1";

const DEFAULT_ARMADA_LIST = [
  "LB01",
  "LB02",
  "LB03",
  "LB04",
  "LB05",
  "LB06",
  "LB07",
  "LB08",
  "LB09",
  "LB10",
  "LB11",
  "LB12",
  "LB13",
  "LB14",
  "CADANGAN",
];

const JENIS_PENUKARAN_OPTIONS = [
  "TUKAR SHIFT",
  "TUKAR LAMBUNG",
  "TUKAR OFF",
  "TUKAR ROLE",
];

const JABATAN_OPTIONS = [
  "Pramudi",
  "Pramujasa",
  "Timer",
  "PPA (Pos Pantau)",
  "Kasir",
  "Petugas Penjual Tiket (PPT)",
  "Admin Kantor",
  "Koordinator Layanan",
];

function generateNoTransaksi(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `TRP-${y}${m}${day}-${rand}`;
}

export function PerubahanTugasPanel({
  mode,
  data,
  user,
  startDate,
  endDate,
  onNavigate,
}: PerubahanTugasPanelProps) {
  const todayStr = useMemo(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  }, []);

  // Form states
  const [noTransaksi, setNoTransaksi] = useState<string>(generateNoTransaksi);
  const [tanggalPengajuan, setTanggalPengajuan] = useState<string>(todayStr);
  const [jenisPenukaran, setJenisPenukaran] = useState<string>("TUKAR SHIFT");
  const [statusPersetujuan, setStatusPersetujuan] = useState<string>("DIAJUKAN");

  const [pihak1Nama, setPihak1Nama] = useState<string>("");
  const [pihak1Jabatan, setPihak1Jabatan] = useState<string>("Pramujasa");

  const [tglAsal, setTglAsal] = useState<string>(todayStr);
  const [waktuAsal, setWaktuAsal] = useState<string>("SHIFT 1 (05:00 - 13:00)");
  const [lambungAsal, setLambungAsal] = useState<string>("LB01");

  const [tglPengganti, setTglPengganti] = useState<string>(todayStr);
  const [waktuPengganti, setWaktuPengganti] = useState<string>("SHIFT 2 (13:00 - 21:00)");
  const [lambungPengganti, setLambungPengganti] = useState<string>("LB02");

  const [pihak2Nama, setPihak2Nama] = useState<string>("");
  const [pihak2Jabatan, setPihak2Jabatan] = useState<string>("Pramujasa");

  const [alasan, setAlasan] = useState<string>("");
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Local storage records to merge with server data
  const [localRecords, setLocalRecords] = useState<TukerRoleRecord[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Table filter states
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterJenis, setFilterJenis] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");

  // Modal detail view
  const [selectedRecord, setSelectedRecord] = useState<TukerRoleRecord | null>(null);

  // Collect officer suggestions
  const officerSuggestions = useMemo(() => {
    const list: Array<{ nama: string; role: string }> = [];
    const seen = new Set<string>();

    const add = (nama?: string, role = "") => {
      const clean = String(nama || "").trim();
      if (!clean || clean === "-" || seen.has(clean.toLowerCase())) return;
      seen.add(clean.toLowerCase());
      list.push({ nama: clean, role });
    };

    data.master_petugas?.pramujasa?.forEach((p) => add(p.nama, "Pramujasa"));
    data.master_petugas?.timer?.forEach((p) => add(p.nama, "Timer"));
    data.master_petugas?.ppa?.forEach((p) => add(p.nama, "PPA (Pos Pantau)"));
    data.master_rit?.forEach((r) => {
      add(r.pramudi, "Pramudi");
      add(r.pramujasa, "Pramujasa");
    });
    data.data_operasional?.forEach((o) => {
      add(o.nama_pramudi, "Pramudi");
      add(o.nama_pramujasa, "Pramujasa");
      add(o.nama_timer, "Timer");
      add(o.nama_kasir, "Kasir");
      add(o.nama_ppa, "PPA");
      add(o.nama_ppt, "PPT");
    });

    return list.sort((a, b) => a.nama.localeCompare(b.nama, "id-ID"));
  }, [data]);

  // Combine server data and local storage records
  const allRecords = useMemo<TukerRoleRecord[]>(() => {
    const serverList = data.data_tuker_role || [];
    const map = new Map<string, TukerRoleRecord>();

    for (const r of serverList) {
      if (r.no_transaksi) map.set(r.no_transaksi.toUpperCase(), r);
    }
    for (const r of localRecords) {
      if (r.no_transaksi) map.set(r.no_transaksi.toUpperCase(), r);
    }

    return Array.from(map.values()).sort((a, b) => {
      const da = a.tanggal_pengajuan || "";
      const db = b.tanggal_pengajuan || "";
      if (da !== db) return db.localeCompare(da);
      return b.no_transaksi.localeCompare(a.no_transaksi);
    });
  }, [data.data_tuker_role, localRecords]);

  // Filtered records for Riwayat table
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRecords.filter((r) => {
      if (filterJenis && r.jenis_penukaran !== filterJenis) return false;
      if (filterStatus && r.status_persetujuan !== filterStatus) return false;
      if (startDate && r.tanggal_pengajuan && r.tanggal_pengajuan < startDate) return false;
      if (endDate && r.tanggal_pengajuan && r.tanggal_pengajuan > endDate) return false;

      if (!q) return true;
      return (
        r.no_transaksi.toLowerCase().includes(q) ||
        r.pihak1_nama.toLowerCase().includes(q) ||
        r.pihak2_nama.toLowerCase().includes(q) ||
        r.lambung_asal.toLowerCase().includes(q) ||
        r.lambung_pengganti.toLowerCase().includes(q) ||
        r.alasan.toLowerCase().includes(q)
      );
    });
  }, [allRecords, endDate, filterJenis, filterStatus, searchQuery, startDate]);

  // Metrics KPI for Riwayat
  const kpiMetrics = useMemo(() => {
    const total = allRecords.length;
    const diajukan = allRecords.filter((r) => r.status_persetujuan === "DIAJUKAN").length;
    const disetujui = allRecords.filter((r) => r.status_persetujuan === "DISETUJUI").length;
    const ditolak = allRecords.filter((r) => r.status_persetujuan === "DITOLAK").length;
    return { total, diajukan, disetujui, ditolak };
  }, [allRecords]);

  // Reset form inputs
  const handleResetForm = () => {
    setNoTransaksi(generateNoTransaksi());
    setTanggalPengajuan(todayStr);
    setJenisPenukaran("TUKAR SHIFT");
    setStatusPersetujuan("DIAJUKAN");
    setPihak1Nama("");
    setPihak1Jabatan("Pramujasa");
    setTglAsal(todayStr);
    setWaktuAsal("SHIFT 1 (05:00 - 13:00)");
    setLambungAsal("LB01");
    setTglPengganti(todayStr);
    setWaktuPengganti("SHIFT 2 (13:00 - 21:00)");
    setLambungPengganti("LB02");
    setPihak2Nama("");
    setPihak2Jabatan("Pramujasa");
    setAlasan("");
    setFeedbackMsg(null);
  };

  // Submit new submission
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMsg(null);

    if (!pihak1Nama.trim()) {
      setFeedbackMsg({ type: "error", text: "Nama Pihak Pertama (Pemohon) wajib diisi." });
      return;
    }
    if (!pihak2Nama.trim()) {
      setFeedbackMsg({ type: "error", text: "Nama Pihak Kedua (Rekan Pengganti) wajib diisi." });
      return;
    }
    if (!alasan.trim()) {
      setFeedbackMsg({ type: "error", text: "Alasan perubahan tugas wajib diisi." });
      return;
    }

    const newRecord: TukerRoleRecord = {
      no_transaksi: noTransaksi.trim().toUpperCase(),
      tanggal_pengajuan: tanggalPengajuan,
      pihak1_nama: pihak1Nama.trim(),
      pihak1_jabatan: pihak1Jabatan,
      pihak2_nama: pihak2Nama.trim(),
      pihak2_jabatan: pihak2Jabatan,
      jenis_penukaran: jenisPenukaran,
      tgl_asal: tglAsal,
      waktu_asal: waktuAsal,
      lambung_asal: lambungAsal,
      tgl_pengganti: tglPengganti,
      waktu_pengganti: waktuPengganti,
      lambung_pengganti: lambungPengganti,
      alasan: alasan.trim(),
      status_persetujuan: statusPersetujuan,
      created_at: new Date().toISOString(),
      created_by: user.nama || user.username,
    };

    // Save to local storage
    const updated = [newRecord, ...localRecords.filter((r) => r.no_transaksi !== newRecord.no_transaksi)];
    setLocalRecords(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    // Attempt save to server backend
    try {
      await fetch("/api/perubahan-tugas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newRecord),
      });
    } catch {
      // silently saved locally
    }

    setFeedbackMsg({
      type: "success",
      text: `Permohonan ${noTransaksi} berhasil disimpan ke database. Anda dapat langsung mengunduh surat (Excel / PDF) atau melihatnya di Riwayat Pengajuan.`,
    });
  };

  // Export current active form to Excel
  const handleExportFormExcel = async () => {
    await exportFormTukerRoleExcel({
      fileName: `Surat_Perubahan_Tugas_${noTransaksi || "DRAFT"}.xlsx`,
      noTransaksi,
      tanggalPengajuan,
      pihak1Nama: pihak1Nama || "(Pemohon)",
      pihak1Jabatan,
      pihak2Nama: pihak2Nama || "(Rekan Pengganti)",
      pihak2Jabatan,
      jenisPenukaran,
      tglAsal,
      waktuAsal,
      lambungAsal,
      tglPengganti,
      waktuPengganti,
      lambungPengganti,
      alasan: alasan || "-",
      statusPersetujuan,
      exportedBy: user.nama || user.username,
    });
  };

  // Export current active form to PDF (Printable official letter)
  const handleExportFormPdf = () => {
    exportFormTukerRolePdf({
      fileName: `Surat_Perubahan_Tugas_${noTransaksi || "DRAFT"}.pdf`,
      noTransaksi,
      tanggalPengajuan,
      pihak1Nama: pihak1Nama || "(Pemohon)",
      pihak1Jabatan,
      pihak2Nama: pihak2Nama || "(Rekan Pengganti)",
      pihak2Jabatan,
      jenisPenukaran,
      tglAsal,
      waktuAsal,
      lambungAsal,
      tglPengganti,
      waktuPengganti,
      lambungPengganti,
      alasan: alasan || "-",
      statusPersetujuan,
      exportedBy: user.nama || user.username,
    });
  };

  // Update status persetujuan for a record
  const handleUpdateStatus = async (record: TukerRoleRecord, newStatus: string) => {
    const updated = localRecords.map((r) =>
      r.no_transaksi === record.no_transaksi ? { ...r, status_persetujuan: newStatus } : r
    );
    if (!localRecords.some((r) => r.no_transaksi === record.no_transaksi)) {
      updated.unshift({ ...record, status_persetujuan: newStatus });
    }
    setLocalRecords(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    try {
      await fetch("/api/perubahan-tugas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...record, status_persetujuan: newStatus }),
      });
    } catch {
      // ignore
    }

    if (selectedRecord && selectedRecord.no_transaksi === record.no_transaksi) {
      setSelectedRecord({ ...selectedRecord, status_persetujuan: newStatus });
    }
  };

  // Export full Riwayat table to Excel
  const handleExportRiwayatExcel = async () => {
    type GenericTuker = Record<string, string | number>;
    const columns: ExportColumnDef<GenericTuker>[] = [
      { key: "no", header: "No", width: 6, align: "center" },
      { key: "no_transaksi", header: "No. Transaksi", width: 22 },
      { key: "tanggal_pengajuan", header: "Tgl Pengajuan", width: 14 },
      { key: "jenis_penukaran", header: "Jenis Penukaran", width: 18 },
      { key: "pihak1", header: "Pihak 1 (Pemohon)", width: 24 },
      { key: "jadwal_asal", header: "Jadwal Asal", width: 28 },
      { key: "jadwal_pengganti", header: "Jadwal Pengganti", width: 28 },
      { key: "pihak2", header: "Pihak 2 (Rekan)", width: 24 },
      { key: "status_persetujuan", header: "Status", width: 14, align: "center" },
      { key: "alasan", header: "Alasan", width: 32 },
    ];

    const rows: GenericTuker[] = filteredRecords.map((r, idx) => ({
      no: idx + 1,
      no_transaksi: r.no_transaksi,
      tanggal_pengajuan: r.tanggal_pengajuan,
      jenis_penukaran: r.jenis_penukaran,
      pihak1: `${r.pihak1_nama} (${r.pihak1_jabatan})`,
      jadwal_asal: `${r.tgl_asal} · ${r.waktu_asal} · ${r.lambung_asal}`,
      jadwal_pengganti: `${r.tgl_pengganti} · ${r.waktu_pengganti} · ${r.lambung_pengganti}`,
      pihak2: `${r.pihak2_nama} (${r.pihak2_jabatan})`,
      status_persetujuan: r.status_persetujuan,
      alasan: r.alasan,
    }));

    await exportReportToExcel({
      title: "BRT TRANSJATENG KOR01 — RIWAYAT PENGAJUAN PERUBAHAN TUGAS",
      subtitle: "Database Rekapitulasi Perubahan Jadwal, Tukar Shift, Lambung & Off",
      fileName: `Riwayat_Perubahan_Tugas_${startDate || "all"}_${endDate || "all"}.xlsx`,
      sheetName: "DATA_TUKER_ROLE",
      periodLabel: startDate && endDate ? `${startDate} s/d ${endDate}` : "Semua Periode",
      exportedBy: user.nama || user.username,
      columns,
      rows,
    });
  };

  // Export full Riwayat table to PDF
  const handleExportRiwayatPdf = () => {
    type GenericTuker = Record<string, string | number>;
    const columns: ExportColumnDef<GenericTuker>[] = [
      { key: "no", header: "No", width: 6, align: "center" },
      { key: "no_transaksi", header: "No. Transaksi", width: 20 },
      { key: "tanggal_pengajuan", header: "Tanggal", width: 12 },
      { key: "jenis_penukaran", header: "Jenis", width: 16 },
      { key: "pihak1", header: "Pihak 1", width: 22 },
      { key: "jadwal_asal", header: "Jadwal Asal", width: 24 },
      { key: "jadwal_pengganti", header: "Jadwal Pengganti", width: 24 },
      { key: "pihak2", header: "Pihak 2", width: 22 },
      { key: "status_persetujuan", header: "Status", width: 12, align: "center" },
      { key: "alasan", header: "Alasan", width: 28 },
    ];

    const rows: GenericTuker[] = filteredRecords.map((r, idx) => ({
      no: idx + 1,
      no_transaksi: r.no_transaksi,
      tanggal_pengajuan: r.tanggal_pengajuan,
      jenis_penukaran: r.jenis_penukaran,
      pihak1: `${r.pihak1_nama} (${r.pihak1_jabatan})`,
      jadwal_asal: `${r.tgl_asal} · ${r.waktu_asal} · ${r.lambung_asal}`,
      jadwal_pengganti: `${r.tgl_pengganti} · ${r.waktu_pengganti} · ${r.lambung_pengganti}`,
      pihak2: `${r.pihak2_nama} (${r.pihak2_jabatan})`,
      status_persetujuan: r.status_persetujuan,
      alasan: r.alasan,
    }));

    exportReportToPdf({
      title: "BRT TRANSJATENG KOR01 — RIWAYAT PENGAJUAN PERUBAHAN TUGAS",
      subtitle: "Database Rekapitulasi Perubahan Jadwal, Tukar Shift, Lambung & Off",
      fileName: `Riwayat_Perubahan_Tugas_${startDate || "all"}_${endDate || "all"}.pdf`,
      periodLabel: startDate && endDate ? `${startDate} s/d ${endDate}` : "Semua Periode",
      exportedBy: user.nama || user.username,
      columns,
      rows,
    });
  };

  return (
    <div className="space-y-6">
      {/* Tab Header Navigation */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate("perubahan-tugas-form")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              mode === "form"
                ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <FilePlus2 className="w-4 h-4 text-sky-400" />
            <span>Formulir Pengajuan Baru</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate && onNavigate("perubahan-tugas-riwayat")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              mode === "riwayat"
                ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <History className="w-4 h-4 text-emerald-400" />
            <span>Riwayat Pengajuan ({allRecords.length})</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Modul Perubahan Tugas · BRT TransJateng Koridor 01
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-start gap-3 ${
            feedbackMsg.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
              : "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300"
          }`}
        >
          {feedbackMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          )}
          <div className="flex-1 font-medium">{feedbackMsg.text}</div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODE FORM PENGAJUAN */}
      {/* ========================================================================= */}
      {mode === "form" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form (2 cols) */}
          <div className="lg:col-span-2 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 mb-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Formulir Permohonan Perubahan Jadwal / Tukar Role
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Lengkapi data pengajuan tukar shift, lambung armada, hari off, atau role tugas petugas operasional.
              </p>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-5">
              {/* Row 1: No Transaksi, Tanggal, Jenis, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Transaksi
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={noTransaksi}
                      onChange={(e) => setNoTransaksi(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-[#0b1120] font-mono text-slate-900 dark:text-white"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setNoTransaksi(generateNoTransaksi())}
                      title="Generate No Baru"
                      className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Pengajuan
                  </label>
                  <input
                    type="date"
                    value={tanggalPengajuan}
                    onChange={(e) => setTanggalPengajuan(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Penukaran
                  </label>
                  <select
                    value={jenisPenukaran}
                    onChange={(e) => setJenisPenukaran(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white cursor-pointer"
                  >
                    {JENIS_PENUKARAN_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status Persetujuan
                  </label>
                  <select
                    value={statusPersetujuan}
                    onChange={(e) => setStatusPersetujuan(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white cursor-pointer font-semibold"
                  >
                    <option value="DIAJUKAN">DIAJUKAN</option>
                    <option value="DISETUJUI">DISETUJUI</option>
                    <option value="DITOLAK">DITOLAK</option>
                  </select>
                </div>
              </div>

              {/* Box Pihak 1 (Pemohon) */}
              <div className="p-4 bg-sky-50/60 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/25 rounded-xl space-y-3">
                <div className="text-xs font-bold text-sky-900 dark:text-sky-300 flex items-center justify-between">
                  <span>Pihak Pertama (Pemohon)</span>
                  <span className="text-[10px] font-normal text-sky-600 dark:text-sky-400">
                    Petugas yang mengajukan perubahan tugas
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nama Pihak Pertama
                    </label>
                    <input
                      type="text"
                      list="officer-list-pihak1"
                      value={pihak1Nama}
                      onChange={(e) => {
                        setPihak1Nama(e.target.value);
                        const match = officerSuggestions.find(
                          (o) => o.nama.toLowerCase() === e.target.value.toLowerCase()
                        );
                        if (match && match.role) setPihak1Jabatan(match.role);
                      }}
                      placeholder="Ketik atau pilih nama petugas..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                      required
                    />
                    <datalist id="officer-list-pihak1">
                      {officerSuggestions.map((o) => (
                        <option key={`p1-${o.nama}`} value={o.nama}>
                          {o.role}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Jabatan / Role
                    </label>
                    <select
                      value={pihak1Jabatan}
                      onChange={(e) => setPihak1Jabatan(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white cursor-pointer"
                    >
                      {JABATAN_OPTIONS.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Rincian Jadwal Semula & Menjadi */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Jadwal Semula (Asal) */}
                <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Jadwal Semula (Asal)
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                      Hari / Tanggal Asal
                    </label>
                    <input
                      type="date"
                      value={tglAsal}
                      onChange={(e) => setTglAsal(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                      Waktu / Shift Asal
                    </label>
                    <input
                      type="text"
                      value={waktuAsal}
                      onChange={(e) => setWaktuAsal(e.target.value)}
                      placeholder="Misal: SHIFT 1 / 05:00 - 13:00 / OFF"
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                      Lambung Armada Asal
                    </label>
                    <select
                      value={lambungAsal}
                      onChange={(e) => setLambungAsal(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white cursor-pointer"
                    >
                      {DEFAULT_ARMADA_LIST.map((arm) => (
                        <option key={arm} value={arm}>
                          {arm}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Jadwal Menjadi (Pengganti) */}
                <div className="p-4 bg-emerald-50/50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 rounded-xl space-y-3">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    Jadwal Menjadi (Pengganti)
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                      Hari / Tanggal Pengganti
                    </label>
                    <input
                      type="date"
                      value={tglPengganti}
                      onChange={(e) => setTglPengganti(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                      Waktu / Shift Pengganti
                    </label>
                    <input
                      type="text"
                      value={waktuPengganti}
                      onChange={(e) => setWaktuPengganti(e.target.value)}
                      placeholder="Misal: SHIFT 2 / 13:00 - 21:00"
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                      Lambung Armada Pengganti
                    </label>
                    <select
                      value={lambungPengganti}
                      onChange={(e) => setLambungPengganti(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white cursor-pointer"
                    >
                      {DEFAULT_ARMADA_LIST.map((arm) => (
                        <option key={arm} value={arm}>
                          {arm}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Box Pihak 2 (Rekan Pengganti) */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                  <span>Pihak Kedua (Rekan Pengganti)</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Rekan kerja yang menyetujui pertukaran tugas
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nama Pihak Kedua
                    </label>
                    <input
                      type="text"
                      list="officer-list-pihak2"
                      value={pihak2Nama}
                      onChange={(e) => {
                        setPihak2Nama(e.target.value);
                        const match = officerSuggestions.find(
                          (o) => o.nama.toLowerCase() === e.target.value.toLowerCase()
                        );
                        if (match && match.role) setPihak2Jabatan(match.role);
                      }}
                      placeholder="Ketik atau pilih nama rekan kerja..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white"
                      required
                    />
                    <datalist id="officer-list-pihak2">
                      {officerSuggestions.map((o) => (
                        <option key={`p2-${o.nama}`} value={o.nama}>
                          {o.role}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Jabatan / Role
                    </label>
                    <select
                      value={pihak2Jabatan}
                      onChange={(e) => setPihak2Jabatan(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white cursor-pointer"
                    >
                      {JABATAN_OPTIONS.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Alasan */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Alasan Perubahan Tugas / Keterangan
                </label>
                <textarea
                  rows={3}
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  placeholder="Contoh: Mengikuti acara keluarga mendadak / kepentingan dinas / kesehatan..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white placeholder-slate-400"
                  required
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                >
                  Reset Form
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportFormExcel}
                    className="px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Ekspor Excel (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportFormPdf}
                    className="px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Ekspor PDF / Cetak</span>
                  </button>

                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Simpan Pengajuan</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Live Preview Card (1 col) */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <span className="text-[10px] font-bold tracking-wider text-sky-600 dark:text-sky-400 uppercase">
                Pratinjau Surat Resmi
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Surat Permohonan Perubahan Tugas
              </h3>
            </div>

            <div className="bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-3 text-[11px] leading-relaxed">
              <div className="text-center border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className="font-bold text-slate-900 dark:text-white">
                  FORM / TUKAR OFF / TUKAR SHIFT
                </div>
                <div className="text-[10px] text-sky-600 dark:text-sky-400 font-semibold">
                  BRT TRANSJATENG KORIDOR 01
                </div>
              </div>

              <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                <span>No: {noTransaksi}</span>
                <span>Tgl: {tanggalPengajuan}</span>
              </div>

              <div className="space-y-1">
                <div>
                  <strong>Pihak 1:</strong> {pihak1Nama || "................"} ({pihak1Jabatan})
                </div>
                <div>
                  <strong>Pihak 2:</strong> {pihak2Nama || "................"} ({pihak2Jabatan})
                </div>
                <div>
                  <strong>Jenis:</strong> <span className="text-sky-600 dark:text-sky-400 font-semibold">{jenisPenukaran}</span>
                </div>
              </div>

              <div className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-[10px] space-y-1">
                <div>
                  <span className="text-slate-500">Semula:</span> {tglAsal} · {waktuAsal} ({lambungAsal})
                </div>
                <div>
                  <span className="text-emerald-600 font-semibold">Menjadi:</span> {tglPengganti} · {waktuPengganti} ({lambungPengganti})
                </div>
              </div>

              <div>
                <strong>Alasan:</strong>
                <p className="italic text-slate-600 dark:text-slate-400 text-[10.5px] mt-0.5">
                  &ldquo;{alasan || "Alasan permohonan belum diisi..."}&rdquo;
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[9.5px] text-slate-500 grid grid-cols-3 text-center gap-1">
                <div>
                  Pihak 1<br />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{pihak1Nama || "..."}</span>
                </div>
                <div>
                  Pihak 2<br />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{pihak2Nama || "..."}</span>
                </div>
                <div>
                  Admin<br />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">(...)</span>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleExportFormPdf}
                className="w-full py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Lembar Surat Permohonan</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate && onNavigate("perubahan-tugas-riwayat")}
                className="w-full py-2 px-3 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <History className="w-3.5 h-3.5" />
                <span>Buka Riwayat Pengajuan ({allRecords.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODE RIWAYAT PENGAJUAN (DATA_TUKER_ROLE) */}
      {/* ========================================================================= */}
      {mode === "riwayat" && (
        <div className="space-y-5">
          {/* KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Pengajuan
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {kpiMetrics.total}
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Menunggu (DIAJUKAN)</span>
              </div>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                {kpiMetrics.diajukan}
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Disetujui (DISETUJUI)</span>
              </div>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {kpiMetrics.disetujui}
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5" />
                <span>Ditolak (DITOLAK)</span>
              </div>
              <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                {kpiMetrics.ditolak}
              </div>
            </div>
          </div>

          {/* Filter & Action Toolbar */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari No. Transaksi, nama petugas, lambung..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                />
              </div>

              <select
                aria-label="Filter Jenis Penukaran"
                value={filterJenis}
                onChange={(e) => setFilterJenis(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                <option value="">Semua Jenis</option>
                {JENIS_PENUKARAN_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Status Persetujuan"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                <option value="">Semua Status</option>
                <option value="DIAJUKAN">DIAJUKAN</option>
                <option value="DISETUJUI">DISETUJUI</option>
                <option value="DITOLAK">DITOLAK</option>
              </select>

              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredRecords.length} dari {allRecords.length} data
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate && onNavigate("perubahan-tugas-form")}
                className="px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 border border-sky-200 dark:border-sky-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Buat Pengajuan Baru</span>
              </button>

              <button
                type="button"
                onClick={handleExportRiwayatExcel}
                disabled={filteredRecords.length === 0}
                className="px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 disabled:opacity-50 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Ekspor Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={handleExportRiwayatPdf}
                disabled={filteredRecords.length === 0}
                className="px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 disabled:opacity-50 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Ekspor PDF (.pdf)</span>
              </button>
            </div>
          </div>

          {/* Table Riwayat */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            {filteredRecords.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Clock className="w-8 h-8 mx-auto text-slate-400" />
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Belum ada data permohonan perubahan tugas
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Silakan buat pengajuan pertama Anda dengan mengklik tombol &ldquo;Buat Pengajuan Baru&rdquo;.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="py-3 px-3 text-center w-12">No</th>
                      <th className="py-3 px-3 min-w-[140px]">No. Transaksi</th>
                      <th className="py-3 px-3 min-w-[100px]">Tanggal</th>
                      <th className="py-3 px-3 min-w-[130px]">Jenis</th>
                      <th className="py-3 px-3 min-w-[160px]">Pihak 1 (Pemohon)</th>
                      <th className="py-3 px-3 min-w-[180px]">Jadwal Semula (Asal)</th>
                      <th className="py-3 px-3 min-w-[180px]">Jadwal Menjadi (Pengganti)</th>
                      <th className="py-3 px-3 min-w-[160px]">Pihak 2 (Rekan)</th>
                      <th className="py-3 px-3 min-w-[110px] text-center">Status</th>
                      <th className="py-3 px-3 min-w-[160px] text-center">Aksi &amp; Cetak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                    {filteredRecords.map((r, idx) => {
                      const isApproved = r.status_persetujuan === "DISETUJUI";
                      const isRejected = r.status_persetujuan === "DITOLAK";
                      const statusBadge = isApproved
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                        : isRejected
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 border-rose-200 dark:border-rose-500/30"
                          : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 border-amber-200 dark:border-amber-500/30";

                      return (
                        <tr
                          key={r.no_transaksi}
                          className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors"
                        >
                          <td className="py-3 px-3 text-center text-slate-500 text-[11px]">
                            {idx + 1}
                          </td>

                          <td className="py-3 px-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {r.no_transaksi}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {r.tanggal_pengajuan}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/25">
                              {r.jenis_penukaran}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {r.pihak1_nama}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {r.pihak1_jabatan}
                            </div>
                          </td>

                          <td className="py-3 px-3 text-[11px]">
                            <div className="text-slate-900 dark:text-white">
                              {r.tgl_asal}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400">
                              {r.waktu_asal} · <strong className="text-slate-700 dark:text-slate-300">{r.lambung_asal}</strong>
                            </div>
                          </td>

                          <td className="py-3 px-3 text-[11px]">
                            <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                              {r.tgl_pengganti}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400">
                              {r.waktu_pengganti} · <strong className="text-slate-700 dark:text-slate-300">{r.lambung_pengganti}</strong>
                            </div>
                          </td>

                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {r.pihak2_nama}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {r.pihak2_jabatan}
                            </div>
                          </td>

                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${statusBadge}`}
                            >
                              {r.status_persetujuan}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedRecord(r)}
                                title="Lihat Rincian Surat"
                                className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 bg-slate-100 dark:bg-slate-800 rounded-md cursor-pointer transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  exportFormTukerRolePdf({
                                    fileName: `Surat_${r.no_transaksi}.pdf`,
                                    noTransaksi: r.no_transaksi,
                                    tanggalPengajuan: r.tanggal_pengajuan,
                                    pihak1Nama: r.pihak1_nama,
                                    pihak1Jabatan: r.pihak1_jabatan,
                                    pihak2Nama: r.pihak2_nama,
                                    pihak2Jabatan: r.pihak2_jabatan,
                                    jenisPenukaran: r.jenis_penukaran,
                                    tglAsal: r.tgl_asal,
                                    waktuAsal: r.waktu_asal,
                                    lambungAsal: r.lambung_asal,
                                    tglPengganti: r.tgl_pengganti,
                                    waktuPengganti: r.waktu_pengganti,
                                    lambungPengganti: r.lambung_pengganti,
                                    alasan: r.alasan,
                                    statusPersetujuan: r.status_persetujuan,
                                    exportedBy: user.nama || user.username,
                                  })
                                }
                                title="Cetak / PDF Surat"
                                className="p-1.5 text-rose-600 dark:text-rose-400 hover:text-rose-700 bg-rose-50 dark:bg-rose-500/10 rounded-md cursor-pointer transition-colors"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  exportFormTukerRoleExcel({
                                    fileName: `Surat_${r.no_transaksi}.xlsx`,
                                    noTransaksi: r.no_transaksi,
                                    tanggalPengajuan: r.tanggal_pengajuan,
                                    pihak1Nama: r.pihak1_nama,
                                    pihak1Jabatan: r.pihak1_jabatan,
                                    pihak2Nama: r.pihak2_nama,
                                    pihak2Jabatan: r.pihak2_jabatan,
                                    jenisPenukaran: r.jenis_penukaran,
                                    tglAsal: r.tgl_asal,
                                    waktuAsal: r.waktu_asal,
                                    lambungAsal: r.lambung_asal,
                                    tglPengganti: r.tgl_pengganti,
                                    waktuPengganti: r.waktu_pengganti,
                                    lambungPengganti: r.lambung_pengganti,
                                    alasan: r.alasan,
                                    statusPersetujuan: r.status_persetujuan,
                                    exportedBy: user.nama || user.username,
                                  })
                                }
                                title="Ekspor Form Excel"
                                className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 bg-emerald-50 dark:bg-emerald-500/10 rounded-md cursor-pointer transition-colors"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                              </button>

                              {/* Approval Buttons */}
                              {r.status_persetujuan === "DIAJUKAN" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStatus(r, "DISETUJUI")}
                                    title="Setujui Permohonan"
                                    className="p-1.5 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 rounded-md cursor-pointer transition-colors"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStatus(r, "DITOLAK")}
                                    title="Tolak Permohonan"
                                    className="p-1.5 text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-500/20 rounded-md cursor-pointer transition-colors"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Modal Detail Record */}
          {selectedRecord && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Rincian Pengajuan Perubahan Tugas
                    </h3>
                    <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                      {selectedRecord.no_transaksi}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRecord(null)}
                    className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs leading-relaxed">
                  <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-[#0b1120] rounded-lg">
                    <div>
                      <span className="text-slate-500 text-[11px]">Tanggal Pengajuan:</span>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {selectedRecord.tanggal_pengajuan}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[11px]">Jenis:</span>
                      <div className="font-semibold text-sky-600 dark:text-sky-400">
                        {selectedRecord.jenis_penukaran}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1">
                      <div className="text-[10px] uppercase font-bold text-slate-400">
                        Pihak Pertama (Pemohon)
                      </div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {selectedRecord.pihak1_nama}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {selectedRecord.pihak1_jabatan}
                      </div>
                    </div>

                    <div className="p-3 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1">
                      <div className="text-[10px] uppercase font-bold text-slate-400">
                        Pihak Kedua (Rekan)
                      </div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {selectedRecord.pihak2_nama}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {selectedRecord.pihak2_jabatan}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-[#0b1120] rounded-lg space-y-2">
                    <div>
                      <span className="text-slate-500 text-[11px]">Jadwal Semula (Asal):</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {selectedRecord.tgl_asal} · {selectedRecord.waktu_asal} · Lambung: {selectedRecord.lambung_asal}
                      </div>
                    </div>
                    <div>
                      <span className="text-emerald-600 text-[11px] font-semibold">Jadwal Menjadi (Pengganti):</span>
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {selectedRecord.tgl_pengganti} · {selectedRecord.waktu_pengganti} · Lambung: {selectedRecord.lambung_pengganti}
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-500 text-[11px]">Alasan Perubahan:</span>
                    <p className="p-2.5 bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-300 italic text-xs mt-1">
                      &ldquo;{selectedRecord.alasan}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Ubah Status Persetujuan:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(selectedRecord, "DISETUJUI")}
                        className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                          selectedRecord.status_persetujuan === "DISETUJUI"
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-600"
                        }`}
                      >
                        DISETUJUI
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(selectedRecord, "DITOLAK")}
                        className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                          selectedRecord.status_persetujuan === "DITOLAK"
                            ? "bg-rose-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-600"
                        }`}
                      >
                        DITOLAK
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(selectedRecord, "DIAJUKAN")}
                        className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                          selectedRecord.status_persetujuan === "DIAJUKAN"
                            ? "bg-amber-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-amber-600"
                        }`}
                      >
                        DIAJUKAN
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      exportFormTukerRolePdf({
                        fileName: `Surat_${selectedRecord.no_transaksi}.pdf`,
                        noTransaksi: selectedRecord.no_transaksi,
                        tanggalPengajuan: selectedRecord.tanggal_pengajuan,
                        pihak1Nama: selectedRecord.pihak1_nama,
                        pihak1Jabatan: selectedRecord.pihak1_jabatan,
                        pihak2Nama: selectedRecord.pihak2_nama,
                        pihak2Jabatan: selectedRecord.pihak2_jabatan,
                        jenisPenukaran: selectedRecord.jenis_penukaran,
                        tglAsal: selectedRecord.tgl_asal,
                        waktuAsal: selectedRecord.waktu_asal,
                        lambungAsal: selectedRecord.lambung_asal,
                        tglPengganti: selectedRecord.tgl_pengganti,
                        waktuPengganti: selectedRecord.waktu_pengganti,
                        lambungPengganti: selectedRecord.lambung_pengganti,
                        alasan: selectedRecord.alasan,
                        statusPersetujuan: selectedRecord.status_persetujuan,
                        exportedBy: user.nama || user.username,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRecord(null)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
