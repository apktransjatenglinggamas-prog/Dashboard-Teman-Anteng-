import { useMemo, useState } from "react";
import { FileDown, FileSpreadsheet, Search } from "lucide-react";
import type {
  AdminPageKey,
  CategoryKey,
  DashboardData,
  MasterOption,
  UserSession,
} from "../types/dashboard";
import {
  computeTripMetrics,
  extractTripBreakdown,
  fmtNum,
  fmtRp,
  getDataPpaRecords,
  normalizeShiftLabel,
} from "../utils/dashboardLogic";
import {
  exportLaporanPenjualanPramujasaExcel,
  exportLaporanPenjualanPramujasaPdf,
  exportReportToExcel,
  exportReportToPdf,
  type ExportColumnDef,
  type PenjualanPramujasaRow,
  type PramujasaChannelBreakdown,
} from "../utils/exportReports";
import { ADMIN_NAV_ITEMS } from "../components/AdminSidebar";
import { PerubahanTugasPanel } from "../components/PerubahanTugasPanel";

interface AdministrasiPageProps {
  activePage: AdminPageKey;
  data: DashboardData;
  user: UserSession;
  startDate: string;
  endDate: string;
  isLoading: boolean;
  onSelectPage?: (page: AdminPageKey) => void;
  onRegisterExporters?: (handlers: {
    excel: () => void;
    pdf: () => void;
    disabled: boolean;
  }) => void;
}

type GenericRow = Record<string, string | number>;

const MONTH_NAMES_ID = [
  "JANUARI",
  "FEBRUARI",
  "MARET",
  "APRIL",
  "MEI",
  "JUNI",
  "JULI",
  "AGUSTUS",
  "SEPTEMBER",
  "OKTOBER",
  "NOVEMBER",
  "DESEMBER",
];

function createEmptyChannelBreakdown(): PramujasaChannelBreakdown {
  return {
    umum: 0,
    pelajar: 0,
    buruh: 0,
    veteran: 0,
    disabilitas: 0,
    lansia: 0,
    total: 0,
  };
}

function createEmptyPenjualanRow(
  no: number,
  nama: string,
  pool: string
): PenjualanPramujasaRow {
  return {
    no,
    nama,
    pool,
    manual: createEmptyChannelBreakdown(),
    e_ticket: createEmptyChannelBreakdown(),
    total_tunai_penumpang: 0,
    qris: createEmptyChannelBreakdown(),
    tapping: createEmptyChannelBreakdown(),
    si_anteng: createEmptyChannelBreakdown(),
    total_nontunai_penumpang: 0,
  };
}

function recomputeChannelTotal(ch: PramujasaChannelBreakdown): void {
  ch.total =
    ch.umum +
    ch.pelajar +
    ch.buruh +
    ch.veteran +
    ch.disabilitas +
    ch.lansia;
}

function addKatToChannel(
  target: PramujasaChannelBreakdown,
  kat?: Partial<Record<CategoryKey, number>>
): number {
  if (!kat) return 0;
  const u = Number(kat.UMUM || 0);
  const p = Number(kat.PELAJAR || 0);
  const b = Number(kat.BURUH || 0);
  const v = Number(kat.VETERAN || 0);
  const d = Number(kat.DISABILITAS || 0);
  const l = Number(kat.LANSIA || 0);
  const sum = u + p + b + v + d + l;
  if (sum <= 0) return 0;
  target.umum += u;
  target.pelajar += p;
  target.buruh += b;
  target.veteran += v;
  target.disabilitas += d;
  target.lansia += l;
  recomputeChannelTotal(target);
  return sum;
}

function mergeChannels(
  target: PramujasaChannelBreakdown,
  src: PramujasaChannelBreakdown
): void {
  target.umum += src.umum;
  target.pelajar += src.pelajar;
  target.buruh += src.buruh;
  target.veteran += src.veteran;
  target.disabilitas += src.disabilitas;
  target.lansia += src.lansia;
  target.total += src.total;
}

function normOfficerKey(val?: string): string {
  return String(val || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function resolvePramujasaPoolLabel(awal?: string): string {
  const upper = String(awal || "").trim().toUpperCase();
  if (upper === "BK" || upper.includes("BUKATEJA")) return "Bukateja";
  if (upper === "BP" || upper.includes("BULUPITU")) return "Bulupitu";
  return "Pramujasa";
}

function fmtDashZero(val: number): string {
  if (!val) return "-";
  return fmtNum(val);
}

function matchesDateRange(dateStr: string | undefined, startDate: string, endDate: string): boolean {
  const clean = String(dateStr || "").slice(0, 10);
  if (!clean) return true;
  if (startDate && clean < startDate) return false;
  if (endDate && clean > endDate) return false;
  return true;
}

export function AdministrasiPage({
  activePage,
  data,
  user,
  startDate,
  endDate,
  isLoading,
  onSelectPage,
}: AdministrasiPageProps) {
  const [shiftFilter, setShiftFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const navMeta =
    ADMIN_NAV_ITEMS.find((item) => item.key === activePage) || ADMIN_NAV_ITEMS[0];

  const reportData = useMemo<{
    columns: ExportColumnDef<GenericRow>[];
    rows: GenericRow[];
    fileNameBase: string;
    summaryMetrics: { label: string; value: string }[];
  }>(() => {
    const q = searchQuery.trim().toLowerCase();
    const trips = data.rekonsiliasi?.per_perjalanan || [];
    const masterRit = data.master_rit || [];
    const operasionalRows = data.data_operasional || [];
    const globalDist = data.penumpang_dan_pendapatan;

    const filterBySearchAndShift = (row: GenericRow, rowShift?: string): boolean => {
      if (shiftFilter) {
        const normRowShift = normalizeShiftLabel(rowShift || "");
        const normTarget = normalizeShiftLabel(shiftFilter);
        if (normRowShift && normRowShift !== normTarget) return false;
        if (!normRowShift) return false;
      }
      if (!q) return true;
      return Object.values(row).some((val) =>
        String(val ?? "").toLowerCase().includes(q)
      );
    };

    if (activePage === "ringkasan-perjalanan") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 6, align: "center", format: "number" },
        { key: "id_perjalanan", header: "ID Perjalanan", width: 24 },
        { key: "tanggal", header: "Tanggal", width: 13 },
        { key: "armada", header: "Armada", width: 10 },
        { key: "rit", header: "Rit", width: 8 },
        { key: "shift", header: "Shift", width: 10 },
        { key: "jam_berangkat", header: "Berangkat", width: 11 },
        { key: "pramudi", header: "Pramudi", width: 18 },
        { key: "pramujasa", header: "Pramujasa", width: 18 },
        { key: "kasir", header: "Kasir", width: 16 },
        { key: "timer", header: "Timer", width: 16 },
        { key: "ppa", header: "PPA", width: 18 },
        { key: "ppt", header: "PPT", width: 18 },
        { key: "pnp_kasir", header: "Pnp Kasir", width: 11, format: "number", includeInTotal: true },
        { key: "pnp_pramujasa", header: "Pnp Pramujasa", width: 13, format: "number", includeInTotal: true },
        { key: "pendapatan", header: "Pendapatan", width: 16, format: "currency", includeInTotal: true },
        { key: "waktu_tempuh", header: "Waktu (Mnt)", width: 12, format: "number" },
        { key: "kecepatan", header: "Kecepatan (km/j)", width: 14, format: "number" },
      ];

      const enriched = trips
        .filter((t) => matchesDateRange(t.tanggal, startDate, endDate))
        .map((t) => computeTripMetrics(t, masterRit, operasionalRows));

      const rows: GenericRow[] = [];
      let totalPnpKasir = 0;
      let totalPnpPramujasa = 0;
      let totalPendapatan = 0;

      for (const m of enriched) {
        const candidate: GenericRow = {
          no: rows.length + 1,
          id_perjalanan: m.id_perjalanan,
          tanggal: m.tanggal || "-",
          armada: m.armada || "-",
          rit: m.rit || "-",
          shift: m.shift || "-",
          jam_berangkat: m.jamBerangkat || "-",
          pramudi: m.pramudi || "-",
          pramujasa: m.pramujasa || "-",
          kasir: m.kasir || "-",
          timer: m.timer || "-",
          ppa: m.ppa || "-",
          ppt: m.ppt || "-",
          pnp_kasir: Number(m.penumpang_kasir || 0),
          pnp_pramujasa: Number(m.penumpang_pramujasa || 0),
          pendapatan: Number(m.pendapatan || 0),
          waktu_tempuh: Number(m.waktuTotal || m.waktuPos || 0),
          kecepatan: Number(m.kecepatanKmh || 0),
        };
        if (!filterBySearchAndShift(candidate, m.shift)) continue;
        rows.push(candidate);
        totalPnpKasir += Number(candidate.pnp_kasir);
        totalPnpPramujasa += Number(candidate.pnp_pramujasa);
        totalPendapatan += Number(candidate.pendapatan);
      }

      return {
        columns,
        rows,
        fileNameBase: `laporan_operasional_${startDate || "all"}_${endDate || "all"}`,
        summaryMetrics: [
          { label: "Total Perjalanan", value: fmtNum(rows.length) },
          { label: "Penumpang (Kasir)", value: fmtNum(totalPnpKasir) },
          { label: "Penumpang (Pramujasa)", value: fmtNum(totalPnpPramujasa) },
          { label: "Total Pendapatan", value: fmtRp(totalPendapatan) },
        ],
      };
    }

    if (activePage === "setoran-kasir") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 6, align: "center", format: "number" },
        { key: "id_perjalanan", header: "ID Perjalanan", width: 24 },
        { key: "tanggal", header: "Tanggal", width: 13 },
        { key: "armada", header: "Armada", width: 10 },
        { key: "rit", header: "Rit", width: 8 },
        { key: "shift", header: "Shift", width: 10 },
        { key: "kasir", header: "Petugas Kasir", width: 18 },
        { key: "tunai", header: "Tunai", width: 10, format: "number", includeInTotal: true },
        { key: "nontunai", header: "Non-Tunai", width: 11, format: "number", includeInTotal: true },
        { key: "manual", header: "Manual", width: 10, format: "number", includeInTotal: true },
        { key: "ppt", header: "PPT", width: 10, format: "number", includeInTotal: true },
        { key: "total_pnp", header: "Total Pnp", width: 12, format: "number", includeInTotal: true },
        { key: "pendapatan", header: "Pendapatan", width: 16, format: "currency", includeInTotal: true },
      ];

      const rows: GenericRow[] = [];
      let sumTunai = 0;
      let sumNonTunai = 0;
      let sumPnp = 0;
      let sumRev = 0;

      for (const t of trips) {
        if (!matchesDateRange(t.tanggal, startDate, endDate)) continue;
        const bd = extractTripBreakdown(t, globalDist);
        const candidate: GenericRow = {
          no: rows.length + 1,
          id_perjalanan: t.id_perjalanan,
          tanggal: t.tanggal || bd.tanggal || "-",
          armada: t.armada || "-",
          rit: t.rit || "-",
          shift: t.shift || "-",
          kasir: t.kasir || "-",
          tunai: bd.pnpTunaiMurni,
          nontunai: bd.pnpNonTunai,
          manual: bd.pnpManual,
          ppt: bd.pnpPpt,
          total_pnp: Number(t.penumpang_kasir || bd.pnpTunaiGabungan + bd.pnpNonTunai),
          pendapatan: Number(t.pendapatan || bd.revTunaiGabungan + bd.revNonTunai),
        };
        if (!filterBySearchAndShift(candidate, t.shift)) continue;
        rows.push(candidate);
        sumTunai += bd.pnpTunaiGabungan;
        sumNonTunai += bd.pnpNonTunai;
        sumPnp += Number(candidate.total_pnp);
        sumRev += Number(candidate.pendapatan);
      }

      return {
        columns,
        rows,
        fileNameBase: `laporan_kasir_${startDate || "all"}_${endDate || "all"}`,
        summaryMetrics: [
          { label: "Total Trip Kasir", value: fmtNum(rows.length) },
          { label: "Pnp Tunai / Manual / PPT", value: fmtNum(sumTunai) },
          { label: "Pnp Non-Tunai", value: fmtNum(sumNonTunai) },
          { label: "Total Pendapatan", value: fmtRp(sumRev || sumPnp * 0) },
        ],
      };
    }

    if (activePage === "data-pramujasa") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 6, align: "center", format: "number" },
        { key: "id_perjalanan", header: "ID Perjalanan", width: 24 },
        { key: "tanggal", header: "Tanggal", width: 13 },
        { key: "armada", header: "Armada", width: 10 },
        { key: "rit", header: "Rit", width: 8 },
        { key: "shift", header: "Shift", width: 10 },
        { key: "pramujasa", header: "Pramujasa", width: 18 },
        { key: "jam_tiba", header: "Jam Tiba", width: 11 },
        { key: "pnp_naik", header: "Pnp Naik", width: 11, format: "number", includeInTotal: true },
        { key: "pnp_turun", header: "Pnp Turun", width: 11, format: "number", includeInTotal: true },
        { key: "tunai", header: "Tunai", width: 10, format: "number", includeInTotal: true },
        { key: "nontunai", header: "Non-Tunai", width: 11, format: "number", includeInTotal: true },
        { key: "manual", header: "Manual", width: 10, format: "number", includeInTotal: true },
        { key: "ppt", header: "PPT", width: 10, format: "number", includeInTotal: true },
      ];

      const rows: GenericRow[] = [];
      let sumNaik = 0;
      let sumTurun = 0;

      for (const t of trips) {
        if (!matchesDateRange(t.tanggal, startDate, endDate)) continue;
        const pjTiba =
          t.jam_tiba_pramujasa ||
          data.pramujasa_by_trip?.[t.id_perjalanan]?.jam_tiba ||
          t.jam_tiba_akhir ||
          "-";
        const candidate: GenericRow = {
          no: rows.length + 1,
          id_perjalanan: t.id_perjalanan,
          tanggal: t.tanggal || "-",
          armada: t.armada || "-",
          rit: t.rit || "-",
          shift: t.shift || "-",
          pramujasa: t.pramujasa || "-",
          jam_tiba: pjTiba,
          pnp_naik: Number(t.penumpang_pramujasa || 0),
          pnp_turun: Number(t.penumpang_turun || 0),
          tunai: Number(t.pnp_tunai || t.metode_rincian?.tunai || 0),
          nontunai: Number(t.pnp_nontunai || t.metode_rincian?.nontunai || 0),
          manual: Number(t.pnp_manual || t.metode_rincian?.manual || 0),
          ppt: Number(t.pnp_ppt || t.metode_rincian?.ppt || 0),
        };
        if (!filterBySearchAndShift(candidate, t.shift)) continue;
        rows.push(candidate);
        sumNaik += Number(candidate.pnp_naik);
        sumTurun += Number(candidate.pnp_turun);
      }

      return {
        columns,
        rows,
        fileNameBase: `laporan_pramujasa_${startDate || "all"}_${endDate || "all"}`,
        summaryMetrics: [
          { label: "Total Trip", value: fmtNum(rows.length) },
          { label: "Total Penumpang Naik", value: fmtNum(sumNaik) },
          { label: "Total Penumpang Turun", value: fmtNum(sumTurun) },
        ],
      };
    }

    if (activePage === "data-absensi") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 6, align: "center", format: "number" },
        { key: "id_absen", header: "ID Absen", width: 22 },
        { key: "tanggal", header: "Tanggal", width: 13 },
        { key: "jam", header: "Jam", width: 10 },
        { key: "id_petugas", header: "ID Petugas", width: 14 },
        { key: "nama_petugas", header: "Nama Petugas", width: 24 },
        { key: "role", header: "Role / Jabatan", width: 16 },
        { key: "status_kehadiran", header: "Status Kehadiran", width: 18 },
        { key: "keterangan", header: "Keterangan", width: 24 },
      ];

      const absensiItems = data.absensi?.items || [];
      const rows: GenericRow[] = [];
      let hadirCount = 0;

      for (const item of absensiItems) {
        if (!matchesDateRange(item.tanggal, startDate, endDate)) continue;
        const statusStr = String(item.status_kehadiran || "HADIR").toUpperCase();
        const candidate: GenericRow = {
          no: rows.length + 1,
          id_absen: item.id_absen || "-",
          tanggal: item.tanggal || "-",
          jam: item.jam || "-",
          id_petugas: item.id_petugas || "-",
          nama_petugas: item.nama_petugas || "-",
          role: item.role || "-",
          status_kehadiran: statusStr,
          keterangan: item.keterangan || "-",
        };
        if (!filterBySearchAndShift(candidate)) continue;
        rows.push(candidate);
        if (statusStr.includes("HADIR") || statusStr.includes("AKTIF")) {
          hadirCount += 1;
        }
      }

      return {
        columns,
        rows,
        fileNameBase: `laporan_absensi_${startDate || "all"}_${endDate || "all"}`,
        summaryMetrics: [
          { label: "Total Catatan Absen", value: fmtNum(rows.length) },
          { label: "Kehadiran Valid", value: fmtNum(hadirCount) },
        ],
      };
    }

    if (activePage === "data-ppa") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 6, align: "center", format: "number" },
        { key: "id_perjalanan", header: "ID Perjalanan", width: 24 },
        { key: "tanggal", header: "Tanggal", width: 13 },
        { key: "armada", header: "Armada", width: 10 },
        { key: "rit", header: "Rit", width: 8 },
        { key: "pramudi", header: "Pramudi", width: 18 },
        { key: "arah", header: "Arah", width: 22 },
        { key: "pos_ppa", header: "Pos PPA", width: 20 },
        { key: "jam_tiba_pos", header: "Jam Tiba Pos", width: 13 },
        { key: "waktu_tempuh_pos", header: "Waktu Pos (Mnt)", width: 14, format: "number" },
        { key: "headway_pos", header: "Headway (Mnt)", width: 14, format: "number" },
        { key: "keterangan", header: "Keterangan", width: 20 },
      ];

      const ppaRecords = getDataPpaRecords(data);
      const rows: GenericRow[] = [];
      let sumWaktu = 0;
      let countWaktu = 0;

      for (const p of ppaRecords) {
        if (!matchesDateRange(p.tanggal, startDate, endDate)) continue;
        const candidate: GenericRow = {
          no: rows.length + 1,
          id_perjalanan: p.id_perjalanan,
          tanggal: p.tanggal || "-",
          armada: p.armada || "-",
          rit: p.rit || "-",
          pramudi: p.pramudi || "-",
          arah: p.arah || "-",
          pos_ppa: p.pos_ppa || "-",
          jam_tiba_pos: p.jam_tiba_pos || "-",
          waktu_tempuh_pos: p.waktu_tempuh_pos !== null && p.waktu_tempuh_pos !== undefined ? Number(p.waktu_tempuh_pos) : 0,
          headway_pos: p.headway_pos !== null && p.headway_pos !== undefined ? Number(p.headway_pos) : 0,
          keterangan: p.keterangan || "-",
        };
        if (!filterBySearchAndShift(candidate)) continue;
        rows.push(candidate);
        if (Number(candidate.waktu_tempuh_pos) > 0) {
          sumWaktu += Number(candidate.waktu_tempuh_pos);
          countWaktu += 1;
        }
      }

      const avgWaktu = countWaktu > 0 ? Math.round(sumWaktu / countWaktu) : 0;
      return {
        columns,
        rows,
        fileNameBase: `laporan_ppa_${startDate || "all"}_${endDate || "all"}`,
        summaryMetrics: [
          { label: "Total Catatan PPA", value: fmtNum(rows.length) },
          { label: "Rata-Rata Waktu Pos", value: `${fmtNum(avgWaktu)} mnt` },
        ],
      };
    }

    if (activePage === "data-ppt") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 6, align: "center", format: "number" },
        { key: "id_ppt_transaksi", header: "ID Transaksi PPT", width: 24 },
        { key: "tanggal", header: "Tanggal", width: 13 },
        { key: "shift", header: "Shift", width: 10 },
        { key: "id_ppt", header: "ID PPT", width: 12 },
        { key: "nama_ppt", header: "Nama PPT", width: 20 },
        { key: "id_lokasi", header: "ID Lokasi", width: 12 },
        { key: "nama_halte", header: "Lokasi Halte", width: 22 },
        { key: "total_tunai", header: "Tunai", width: 10, format: "number", includeInTotal: true },
        { key: "total_non_tunai", header: "Non-Tunai", width: 11, format: "number", includeInTotal: true },
        { key: "total_penumpang", header: "Total Pnp", width: 12, format: "number", includeInTotal: true },
        { key: "total_pendapatan_rp", header: "Pendapatan", width: 16, format: "currency", includeInTotal: true },
      ];

      const pptList = data.data_ppt || [];
      const rows: GenericRow[] = [];
      let sumPnp = 0;
      let sumRev = 0;

      for (const p of pptList) {
        if (!matchesDateRange(p.tanggal, startDate, endDate)) continue;
        const candidate: GenericRow = {
          no: rows.length + 1,
          id_ppt_transaksi: p.id_ppt_transaksi || "-",
          tanggal: p.tanggal || "-",
          shift: p.shift || "-",
          id_ppt: p.id_ppt || "-",
          nama_ppt: p.nama_ppt || p.id_ppt || "-",
          id_lokasi: p.id_lokasi || "-",
          nama_halte: p.nama_halte || p.id_lokasi || "-",
          total_tunai: Number(p.total_tunai || 0),
          total_non_tunai: Number(p.total_non_tunai || 0),
          total_penumpang: Number(p.total_penumpang || 0),
          total_pendapatan_rp: Number(p.total_pendapatan_rp || 0),
        };
        if (!filterBySearchAndShift(candidate, p.shift)) continue;
        rows.push(candidate);
        sumPnp += Number(candidate.total_penumpang);
        sumRev += Number(candidate.total_pendapatan_rp);
      }

      return {
        columns,
        rows,
        fileNameBase: `laporan_ppt_${startDate || "all"}_${endDate || "all"}`,
        summaryMetrics: [
          { label: "Total Transaksi PPT", value: fmtNum(rows.length) },
          { label: "Total Penumpang PPT", value: fmtNum(sumPnp) },
          { label: "Total Pendapatan PPT", value: fmtRp(sumRev) },
        ],
      };
    }

    // data-lostfound
    const columns: ExportColumnDef<GenericRow>[] = [
      { key: "no", header: "No", width: 6, align: "center", format: "number" },
      { key: "id_barang", header: "ID Barang", width: 24 },
      { key: "tanggal", header: "Tanggal", width: 13 },
      { key: "jam", header: "Jam", width: 10 },
      { key: "armada", header: "Armada", width: 10 },
      { key: "rit", header: "Rit", width: 8 },
      { key: "nama_barang", header: "Nama Barang", width: 24 },
      { key: "kategori", header: "Kategori", width: 16 },
      { key: "ditemukan_oleh", header: "Ditemukan Oleh", width: 18 },
      { key: "status", header: "Status", width: 16 },
    ];

    const lfItems = data.lost_found?.items || [];
    const rows: GenericRow[] = [];
    let diKantorCount = 0;

    for (const item of lfItems) {
      if (!matchesDateRange(item.tanggal, startDate, endDate)) continue;
      const statusStr = String(item.status || "-").toUpperCase();
      const candidate: GenericRow = {
        no: rows.length + 1,
        id_barang: item.id_barang || "-",
        tanggal: item.tanggal || "-",
        jam: item.jam || "-",
        armada: item.armada || "-",
        rit: item.rit || "-",
        nama_barang: item.nama_barang || "-",
        kategori: item.kategori || "-",
        ditemukan_oleh: item.ditemukan_oleh || "-",
        status: statusStr,
      };
      if (!filterBySearchAndShift(candidate)) continue;
      rows.push(candidate);
      if (statusStr.includes("KANTOR")) diKantorCount += 1;
    }

    return {
      columns,
      rows,
      fileNameBase: `laporan_lost_found_${startDate || "all"}_${endDate || "all"}`,
      summaryMetrics: [
        { label: "Total Barang", value: fmtNum(rows.length) },
        { label: "Di Kantor", value: fmtNum(diKantorCount) },
      ],
    };
  }, [activePage, data, endDate, searchQuery, shiftFilter, startDate]);

  const penjualanPramujasaReport = useMemo<{
    rows: PenjualanPramujasaRow[];
    totals: PenjualanPramujasaRow;
    summaryMetrics: { label: string; value: string }[];
  }>(() => {
    if (activePage !== "penjualan-pramujasa") {
      return {
        rows: [],
        totals: createEmptyPenjualanRow(0, "TOTAL", ""),
        summaryMetrics: [],
      };
    }

    const roster: PenjualanPramujasaRow[] = [];
    const indexById = new Map<string, number>();
    const indexByName = new Map<string, number>();

    const registerOfficer = (nama: string, pool: string, id?: string): number => {
      const cleanName = String(nama || "").trim();
      if (!cleanName || cleanName === "-") return -1;
      const cleanId = normOfficerKey(id);
      const nameKey = normOfficerKey(cleanName);
      if (cleanId && indexById.has(cleanId)) {
        return indexById.get(cleanId)!;
      }
      if (indexByName.has(nameKey)) {
        const existingIdx = indexByName.get(nameKey)!;
        if (cleanId) indexById.set(cleanId, existingIdx);
        return existingIdx;
      }
      const idx = roster.length;
      roster.push(createEmptyPenjualanRow(idx + 1, cleanName, pool));
      if (cleanId) indexById.set(cleanId, idx);
      indexByName.set(nameKey, idx);
      return idx;
    };

    const mp = data.master_petugas;
    const pramujasaList: MasterOption[] = [...(mp?.pramujasa || [])];
    const timerList: MasterOption[] = [...(mp?.timer || [])];
    const ppaList: MasterOption[] = [...(mp?.ppa || [])];

    const byNameSort = (a: MasterOption, b: MasterOption) =>
      String(a.nama || "").localeCompare(String(b.nama || ""), "id-ID");

    const bukatejaList = pramujasaList
      .filter((o) => resolvePramujasaPoolLabel(o.awal_operasional) === "Bukateja")
      .sort(byNameSort);
    const bulupituList = pramujasaList
      .filter((o) => resolvePramujasaPoolLabel(o.awal_operasional) === "Bulupitu")
      .sort(byNameSort);
    const otherPramujasaList = pramujasaList
      .filter((o) => resolvePramujasaPoolLabel(o.awal_operasional) === "Pramujasa")
      .sort(byNameSort);

    bukatejaList.forEach((o) => registerOfficer(o.nama, "Bukateja", o.id));
    bulupituList.forEach((o) => registerOfficer(o.nama, "Bulupitu", o.id));
    otherPramujasaList.forEach((o) => registerOfficer(o.nama, "Pramujasa", o.id));
    timerList.sort(byNameSort).forEach((o) => registerOfficer(o.nama, "Timer", o.id));
    ppaList.sort(byNameSort).forEach((o) => registerOfficer(o.nama, "PPA", o.id));

    const findOrCreateOfficer = (
      nama: string,
      fallbackPool: string,
      id?: string
    ): PenjualanPramujasaRow | null => {
      const cleanId = normOfficerKey(id);
      if (cleanId && indexById.has(cleanId)) {
        return roster[indexById.get(cleanId)!];
      }
      const cleanName = normOfficerKey(nama);
      if (cleanName && indexByName.has(cleanName)) {
        return roster[indexByName.get(cleanName)!];
      }
      const fallbackLabel = String(nama || id || "").trim();
      if (!fallbackLabel || fallbackLabel === "-") return null;
      const newIdx = registerOfficer(fallbackLabel, fallbackPool, id);
      return newIdx >= 0 ? roster[newIdx] : null;
    };

    // 1. Aggregate Trip records (per-trip Pramujasa sales)
    const trips = data.rekonsiliasi?.per_perjalanan || [];
    for (const tr of trips) {
      if (!matchesDateRange(tr.tanggal, startDate, endDate)) continue;
      if (shiftFilter) {
        const normRowShift = normalizeShiftLabel(tr.shift || "");
        const normTarget = normalizeShiftLabel(shiftFilter);
        if (!normRowShift || normRowShift !== normTarget) continue;
      }

      const row = findOrCreateOfficer(tr.pramujasa, "Pramujasa");
      if (!row) continue;

      const kr = tr.kategori_rincian;
      const addedManual = addKatToChannel(row.manual, kr?.manual_kat);
      if (addedManual === 0) {
        const scalarManual = Number(tr.pnp_manual || tr.metode_rincian?.manual || 0);
        if (scalarManual > 0) {
          row.manual.umum += scalarManual;
          recomputeChannelTotal(row.manual);
        }
      }

      const addedTunai =
        addKatToChannel(row.e_ticket, kr?.tunai_kat) ||
        addKatToChannel(row.e_ticket, kr?.tunai);
      if (addedTunai === 0) {
        const scalarTunai = Number(tr.pnp_tunai || tr.metode_rincian?.tunai || 0);
        if (scalarTunai > 0) {
          row.e_ticket.umum += scalarTunai;
          recomputeChannelTotal(row.e_ticket);
        }
      }

      const addedQris = addKatToChannel(row.qris, kr?.qris_kat);
      const addedTap = addKatToChannel(row.tapping, kr?.tap_kat);
      const addedSiAnteng = addKatToChannel(row.si_anteng, kr?.si_anteng_kat);
      if (addedQris === 0 && addedTap === 0 && addedSiAnteng === 0) {
        const addedNonTunaiFallback = addKatToChannel(row.qris, kr?.nontunai);
        if (addedNonTunaiFallback === 0) {
          const scalarNonTunai = Number(
            tr.pnp_nontunai || tr.metode_rincian?.nontunai || 0
          );
          if (scalarNonTunai > 0) {
            row.qris.umum += scalarNonTunai;
            recomputeChannelTotal(row.qris);
          }
        }
      }
    }

    // 2. Aggregate standalone PPT transactions (can be performed by Pramujasa, Timer, or PPA)
    const pptList = data.data_ppt || [];
    for (const p of pptList) {
      if (!matchesDateRange(p.tanggal, startDate, endDate)) continue;
      if (shiftFilter) {
        const normRowShift = normalizeShiftLabel(p.shift || "");
        const normTarget = normalizeShiftLabel(shiftFilter);
        if (!normRowShift || normRowShift !== normTarget) continue;
      }

      const row = findOrCreateOfficer(p.nama_ppt || p.id_ppt, "PPT", p.id_ppt);
      if (!row) continue;

      const addedPptTunai = addKatToChannel(row.e_ticket, p.tunai_kat);
      if (addedPptTunai === 0 && Number(p.total_tunai || 0) > 0) {
        row.e_ticket.umum += Number(p.total_tunai || 0);
        recomputeChannelTotal(row.e_ticket);
      }

      const addedPptQris = addKatToChannel(row.qris, p.qris_kat);
      if (addedPptQris === 0 && Number(p.total_qris || 0) > 0) {
        row.qris.umum += Number(p.total_qris || 0);
        recomputeChannelTotal(row.qris);
      }

      const addedPptTap = addKatToChannel(row.tapping, p.tap_kat);
      if (addedPptTap === 0 && Number(p.total_tapping || 0) > 0) {
        row.tapping.umum += Number(p.total_tapping || 0);
        recomputeChannelTotal(row.tapping);
      }

      const addedPptSiAnteng = addKatToChannel(row.si_anteng, p.si_anteng_kat);
      if (addedPptSiAnteng === 0 && Number(p.total_si_anteng || 0) > 0) {
        row.si_anteng.umum += Number(p.total_si_anteng || 0);
        recomputeChannelTotal(row.si_anteng);
      }

      if (
        addedPptQris === 0 &&
        addedPptTap === 0 &&
        addedPptSiAnteng === 0 &&
        Number(p.total_qris || 0) === 0 &&
        Number(p.total_tapping || 0) === 0 &&
        Number(p.total_si_anteng || 0) === 0 &&
        Number(p.total_non_tunai || 0) > 0
      ) {
        row.qris.umum += Number(p.total_non_tunai || 0);
        recomputeChannelTotal(row.qris);
      }
    }

    // 3. Finalize row totals, filter by searchQuery, and compute grand totals
    const q = searchQuery.trim().toLowerCase();
    const filteredRows: PenjualanPramujasaRow[] = [];
    const totals = createEmptyPenjualanRow(0, "TOTAL", "");

    for (const r of roster) {
      r.total_tunai_penumpang = r.manual.total + r.e_ticket.total;
      r.total_nontunai_penumpang =
        r.qris.total + r.tapping.total + r.si_anteng.total;
      if (
        q &&
        !r.nama.toLowerCase().includes(q) &&
        !r.pool.toLowerCase().includes(q)
      ) {
        continue;
      }
      filteredRows.push({ ...r, no: filteredRows.length + 1 });
      mergeChannels(totals.manual, r.manual);
      mergeChannels(totals.e_ticket, r.e_ticket);
      mergeChannels(totals.qris, r.qris);
      mergeChannels(totals.tapping, r.tapping);
      mergeChannels(totals.si_anteng, r.si_anteng);
      totals.total_tunai_penumpang += r.total_tunai_penumpang;
      totals.total_nontunai_penumpang += r.total_nontunai_penumpang;
    }

    return {
      rows: filteredRows,
      totals,
      summaryMetrics: [
        { label: "Total Petugas Terdata", value: fmtNum(filteredRows.length) },
        { label: "Tiket Manual", value: fmtNum(totals.manual.total) },
        {
          label: "Total Tunai (Manual + E-Ticket)",
          value: fmtNum(totals.total_tunai_penumpang),
        },
        {
          label: "Total Non-Tunai (QRIS + Tap + Si Anteng)",
          value: fmtNum(totals.total_nontunai_penumpang),
        },
      ],
    };
  }, [activePage, data, endDate, searchQuery, shiftFilter, startDate]);

  const periodLabel =
    startDate && endDate
      ? startDate === endDate
        ? startDate
        : `${startDate} s/d ${endDate}`
      : startDate || endDate || "Semua Tanggal";

  const { yearLabel, monthLabel } = useMemo(() => {
    const refDate = startDate || endDate || "";
    const yr = /^\d{4}/.test(refDate)
      ? refDate.slice(0, 4)
      : String(new Date().getFullYear());

    const parseMonthName = (d: string): string => {
      const m = /^(\d{4})-(\d{2})/.exec(d);
      if (!m) return "";
      const idx = Number(m[2]) - 1;
      return idx >= 0 && idx < 12 ? MONTH_NAMES_ID[idx] : "";
    };

    if (startDate && endDate && startDate.slice(0, 7) === endDate.slice(0, 7)) {
      return {
        yearLabel: yr,
        monthLabel: parseMonthName(startDate) || periodLabel,
      };
    }
    if (startDate && !endDate) {
      return { yearLabel: yr, monthLabel: parseMonthName(startDate) || periodLabel };
    }
    if (!startDate && endDate) {
      return { yearLabel: yr, monthLabel: parseMonthName(endDate) || periodLabel };
    }
    return { yearLabel: yr, monthLabel: periodLabel };
  }, [endDate, periodLabel, startDate]);

  if (
    activePage === "perubahan-tugas-form" ||
    activePage === "perubahan-tugas-riwayat"
  ) {
    return (
      <PerubahanTugasPanel
        mode={activePage === "perubahan-tugas-form" ? "form" : "riwayat"}
        data={data}
        user={user}
        startDate={startDate}
        endDate={endDate}
        onNavigate={onSelectPage}
      />
    );
  }

  const activeRowCount =
    activePage === "penjualan-pramujasa"
      ? penjualanPramujasaReport.rows.length
      : reportData.rows.length;

  const activeSummaryMetrics =
    activePage === "penjualan-pramujasa"
      ? penjualanPramujasaReport.summaryMetrics
      : reportData.summaryMetrics;

  async function handleExportExcel() {
    if (activeRowCount === 0) return;
    setIsExportingExcel(true);
    try {
      if (activePage === "penjualan-pramujasa") {
        await exportLaporanPenjualanPramujasaExcel({
          fileName: `laporan_penjualan_tiket_pramujasa_${startDate || "all"}_${endDate || "all"}.xlsx`,
          yearLabel,
          monthLabel,
          exportedBy: user.nama || user.username,
          rows: penjualanPramujasaReport.rows,
          totals: penjualanPramujasaReport.totals,
        });
      } else {
        await exportReportToExcel({
          title: `BRT TransJateng KOR01 — ${navMeta.label}`,
          subtitle: navMeta.subtitle,
          fileName: `${reportData.fileNameBase}.xlsx`,
          sheetName: navMeta.label,
          periodLabel,
          exportedBy: user.nama || user.username,
          columns: reportData.columns,
          rows: reportData.rows,
        });
      }
    } finally {
      setIsExportingExcel(false);
    }
  }

  function handleExportPdf() {
    if (activeRowCount === 0) return;
    if (activePage === "penjualan-pramujasa") {
      exportLaporanPenjualanPramujasaPdf({
        fileName: `laporan_penjualan_tiket_pramujasa_${startDate || "all"}_${endDate || "all"}.pdf`,
        yearLabel,
        monthLabel,
        exportedBy: user.nama || user.username,
        rows: penjualanPramujasaReport.rows,
        totals: penjualanPramujasaReport.totals,
      });
      return;
    }
    exportReportToPdf({
      title: `BRT TransJateng KOR01 — ${navMeta.label}`,
      subtitle: navMeta.subtitle,
      fileName: `${reportData.fileNameBase}.pdf`,
      periodLabel,
      exportedBy: user.nama || user.username,
      columns: reportData.columns,
      rows: reportData.rows,
    });
  }

  return (
    <div className="space-y-5">
      {/* Toolbar Tarik Data & Ekspor */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID perjalanan, armada, nama petugas..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            />
          </div>

          <select
            aria-label="Filter Shift Administrasi"
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
          >
            <option value="">Semua Shift</option>
            <option value="SHIFT_1">SHIFT 1</option>
            <option value="SHIFT_2">SHIFT 2</option>
          </select>

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Periode: {periodLabel} · {fmtNum(activeRowCount)} baris
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={activeRowCount === 0 || isExportingExcel}
            className="px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isExportingExcel ? "Membuat Excel..." : "Ekspor Excel (.xlsx)"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={activeRowCount === 0}
            className="px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Ekspor PDF (.pdf)</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {activeSummaryMetrics.map((m) => (
          <div
            key={m.label}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {m.label}
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums font-mono">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* Tabel Data Preview */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Menarik data dari database...
          </div>
        ) : activeRowCount === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Belum ada data untuk periode {periodLabel}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ubah rentang tanggal di bagian atas atau bersihkan filter pencarian untuk melihat data lainnya.
            </p>
          </div>
        ) : activePage === "penjualan-pramujasa" ? (
          <div>
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b1120]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  LAPORAN PENJUALAN TIKET TUNAI PER PRAMUJASA
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  TRANS JATENG KORIDOR II BARLINGMASCAKEB · TAHUN {yearLabel} · BULAN {monthLabel}
                </div>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Geser horizontal untuk melihat seluruh 40 kolom (Manual, E-Ticket, QRIS, Tapping, Si Anteng)
              </span>
            </div>

            <div className="overflow-x-auto max-h-[64vh]">
              <table className="w-max min-w-full border-collapse text-[11px]">
                <thead className="sticky top-0 z-20 text-white">
                  <tr>
                    <th
                      rowSpan={3}
                      className="sticky left-0 z-30 w-10 px-2 py-2 bg-slate-900 border border-slate-700 text-center font-semibold"
                    >
                      NO
                    </th>
                    <th
                      rowSpan={3}
                      className="sticky left-10 z-30 min-w-[180px] px-3 py-2 bg-slate-900 border border-slate-700 text-left font-semibold"
                    >
                      NAMA PRAMUJASA
                    </th>
                    <th
                      rowSpan={3}
                      className="min-w-[84px] px-2.5 py-2 bg-slate-900 border border-slate-700 text-center font-semibold"
                    >
                      POOL
                    </th>
                    <th
                      colSpan={15}
                      className="px-2 py-1.5 bg-slate-800 border border-slate-700 text-center font-bold tracking-wide"
                    >
                      PENUMPANG (TUNAI &amp; MANUAL)
                    </th>
                    <th
                      colSpan={22}
                      className="px-2 py-1.5 bg-sky-900 border border-sky-700 text-center font-bold tracking-wide"
                    >
                      PENUMPANG (NON-TUNAI)
                    </th>
                  </tr>
                  <tr>
                    <th
                      colSpan={7}
                      className="px-2 py-1 bg-slate-800 border border-slate-700 text-center font-semibold"
                    >
                      MANUAL
                    </th>
                    <th
                      colSpan={7}
                      className="px-2 py-1 bg-slate-800 border border-slate-700 text-center font-semibold"
                    >
                      E TICKET
                    </th>
                    <th
                      rowSpan={2}
                      className="px-2 py-1 bg-slate-950 border border-slate-700 text-center font-bold whitespace-nowrap"
                    >
                      TOTAL PNP
                    </th>
                    <th
                      colSpan={7}
                      className="px-2 py-1 bg-sky-800 border border-sky-700 text-center font-semibold"
                    >
                      QRIS
                    </th>
                    <th
                      colSpan={7}
                      className="px-2 py-1 bg-sky-800 border border-sky-700 text-center font-semibold"
                    >
                      TAPPING
                    </th>
                    <th
                      colSpan={7}
                      className="px-2 py-1 bg-sky-800 border border-sky-700 text-center font-semibold"
                    >
                      SI ANTENG
                    </th>
                    <th
                      rowSpan={2}
                      className="px-2 py-1 bg-slate-950 border border-sky-700 text-center font-bold whitespace-nowrap"
                    >
                      TOTAL PNP
                    </th>
                  </tr>
                  <tr>
                    {[0, 1, 2, 3, 4].map((chIdx) => {
                      const isNonTunai = chIdx >= 2;
                      const bg = isNonTunai ? "bg-sky-800/90 border-sky-700" : "bg-slate-800 border-slate-700";
                      return [
                        "UMUM",
                        "PELAJAR",
                        "BURUH",
                        "VETERAN",
                        "DISABILITAS",
                        "LANSIA",
                        "∑",
                      ].map((sub) => (
                        <th
                          key={`${chIdx}-${sub}`}
                          className={`px-2 py-1 border text-center font-semibold whitespace-nowrap ${bg}`}
                        >
                          {sub}
                        </th>
                      ));
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {penjualanPramujasaReport.rows.map((r) => {
                    const renderChannelCells = (ch: PramujasaChannelBreakdown) => (
                      <>
                        <td className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono tabular-nums">
                          {fmtDashZero(ch.umum)}
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono tabular-nums">
                          {fmtDashZero(ch.pelajar)}
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono tabular-nums">
                          {fmtDashZero(ch.buruh)}
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono tabular-nums">
                          {fmtDashZero(ch.veteran)}
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono tabular-nums">
                          {fmtDashZero(ch.disabilitas)}
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono tabular-nums">
                          {fmtDashZero(ch.lansia)}
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono font-bold tabular-nums bg-slate-50 dark:bg-slate-900/60">
                          {fmtDashZero(ch.total)}
                        </td>
                      </>
                    );

                    return (
                      <tr
                        key={`${r.no}-${r.nama}-${r.pool}`}
                        className="bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                      >
                        <td className="sticky left-0 z-10 w-10 px-2 py-1.5 bg-inherit border border-slate-200 dark:border-slate-800 text-center tabular-nums text-slate-600 dark:text-slate-400">
                          {r.no}
                        </td>
                        <td className="sticky left-10 z-10 min-w-[180px] px-3 py-1.5 bg-inherit border border-slate-200 dark:border-slate-800 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {r.nama}
                        </td>
                        <td className="px-2.5 py-1.5 border border-slate-200 dark:border-slate-800 text-center text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {r.pool}
                        </td>
                        {renderChannelCells(r.manual)}
                        {renderChannelCells(r.e_ticket)}
                        <td className="px-2.5 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono font-bold tabular-nums bg-slate-100/80 dark:bg-slate-800/60 text-slate-900 dark:text-white">
                          {fmtDashZero(r.total_tunai_penumpang)}
                        </td>
                        {renderChannelCells(r.qris)}
                        {renderChannelCells(r.tapping)}
                        {renderChannelCells(r.si_anteng)}
                        <td className="px-2.5 py-1.5 border border-slate-200 dark:border-slate-800 text-right font-mono font-bold tabular-nums bg-sky-50/80 dark:bg-sky-900/30 text-sky-900 dark:text-sky-200">
                          {fmtDashZero(r.total_nontunai_penumpang)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot className="font-bold text-slate-900 dark:text-white">
                  <tr className="bg-slate-200/90 dark:bg-slate-800">
                    <td
                      colSpan={3}
                      className="sticky left-0 z-10 px-3 py-2 bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center"
                    >
                      TOTAL
                    </td>
                    {[
                      penjualanPramujasaReport.totals.manual,
                      penjualanPramujasaReport.totals.e_ticket,
                    ].map((ch, i) => (
                      <TotalChannelCells key={`t-tunai-${i}`} ch={ch} />
                    ))}
                    <td className="px-2.5 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
                      {fmtDashZero(penjualanPramujasaReport.totals.total_tunai_penumpang)}
                    </td>
                    {[
                      penjualanPramujasaReport.totals.qris,
                      penjualanPramujasaReport.totals.tapping,
                      penjualanPramujasaReport.totals.si_anteng,
                    ].map((ch, i) => (
                      <TotalChannelCells key={`t-nt-${i}`} ch={ch} />
                    ))}
                    <td className="px-2.5 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
                      {fmtDashZero(penjualanPramujasaReport.totals.total_nontunai_penumpang)}
                    </td>
                  </tr>
                  <tr className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                    <td
                      colSpan={3}
                      className="sticky left-0 z-10 px-3 py-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-center text-[10px]"
                    >
                      TOTAL PER KANAL
                    </td>
                    <td
                      colSpan={7}
                      className="px-2 py-1.5 border border-slate-300 dark:border-slate-700 text-center font-mono tabular-nums"
                    >
                      Manual: {fmtDashZero(penjualanPramujasaReport.totals.manual.total)}
                    </td>
                    <td
                      colSpan={7}
                      className="px-2 py-1.5 border border-slate-300 dark:border-slate-700 text-center font-mono tabular-nums"
                    >
                      E-Ticket: {fmtDashZero(penjualanPramujasaReport.totals.e_ticket.total)}
                    </td>
                    <td className="px-2 py-1.5 border border-slate-300 dark:border-slate-700" />
                    <td
                      colSpan={7}
                      className="px-2 py-1.5 border border-slate-300 dark:border-slate-700 text-center font-mono tabular-nums"
                    >
                      QRIS: {fmtDashZero(penjualanPramujasaReport.totals.qris.total)}
                    </td>
                    <td
                      colSpan={7}
                      className="px-2 py-1.5 border border-slate-300 dark:border-slate-700 text-center font-mono tabular-nums"
                    >
                      Tapping: {fmtDashZero(penjualanPramujasaReport.totals.tapping.total)}
                    </td>
                    <td
                      colSpan={7}
                      className="px-2 py-1.5 border border-slate-300 dark:border-slate-700 text-center font-mono tabular-nums"
                    >
                      Si Anteng: {fmtDashZero(penjualanPramujasaReport.totals.si_anteng.total)}
                    </td>
                    <td className="px-2 py-1.5 border border-slate-300 dark:border-slate-700" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[62vh]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  {reportData.columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap ${
                        col.align === "right" || col.format === "number" || col.format === "currency"
                          ? "text-right"
                          : col.align === "center"
                            ? "text-center"
                            : "text-left"
                      }`}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {reportData.rows.map((row, idx) => (
                  <tr
                    key={`${String(row.id_perjalanan || row.id_ppt_transaksi || row.id_barang || idx)}-${idx}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                  >
                    {reportData.columns.map((col) => {
                      const rawVal = row[col.key];
                      let displayVal: string;
                      if (col.format === "currency") {
                        displayVal = fmtRp(rawVal);
                      } else if (col.format === "number") {
                        displayVal = fmtNum(rawVal);
                      } else {
                        displayVal =
                          rawVal === null || rawVal === undefined || rawVal === ""
                            ? "-"
                            : String(rawVal);
                      }
                      const isNumeric =
                        col.format === "number" || col.format === "currency";
                      return (
                        <td
                          key={col.key}
                          className={`px-3 py-2 text-slate-800 dark:text-slate-200 whitespace-nowrap ${
                            isNumeric
                              ? "text-right font-mono tabular-nums"
                              : col.align === "center"
                                ? "text-center tabular-nums"
                                : "text-left"
                          }`}
                        >
                          {displayVal}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function TotalChannelCells({ ch }: { ch: PramujasaChannelBreakdown }) {
  return (
    <>
      <td className="px-2 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
        {fmtDashZero(ch.umum)}
      </td>
      <td className="px-2 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
        {fmtDashZero(ch.pelajar)}
      </td>
      <td className="px-2 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
        {fmtDashZero(ch.buruh)}
      </td>
      <td className="px-2 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
        {fmtDashZero(ch.veteran)}
      </td>
      <td className="px-2 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
        {fmtDashZero(ch.disabilitas)}
      </td>
      <td className="px-2 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
        {fmtDashZero(ch.lansia)}
      </td>
      <td className="px-2 py-2 border border-slate-300 dark:border-slate-700 text-right font-mono tabular-nums">
        {fmtDashZero(ch.total)}
      </td>
    </>
  );
}
