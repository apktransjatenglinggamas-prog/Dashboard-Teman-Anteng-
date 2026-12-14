import { useCallback, useEffect, useMemo, useState } from "react";
import { FileDown, FileSpreadsheet, RefreshCw, Search } from "lucide-react";
import type {
  AdminPageKey,
  CategoryKey,
  DashboardData,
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
import { LhktPage } from "./LhktPage";

interface AdministrasiPageProps {
  activePage: AdminPageKey;
  data: DashboardData;
  user: UserSession;
  startDate: string;
  endDate: string;
  isLoading: boolean;
  onSelectPage?: (page: AdminPageKey) => void;
}

type GenericRow = Record<string, string | number>;

interface CalendarDayRow {
  dayNo: number;
  dateStr: string;
  label: string;
  shift: string;
  jamMasuk: string;
  jamPulang: string;
  ket: string;
}

const DB_ABSENSI_SPREADSHEET_ID = "12J4ofv-nYpPYCYcL-cwrhsHafqSBanw01aAdWZAA1RY";
const SHEET_MASTER_PEGAWAI = "MASTER_PEGAWAI";
const SHEET_DATA_ABSENSI = "DATA_ABSENSI";

const MONTH_NAMES_ID = [
  "JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI",
  "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER",
];

const ENGLISH_MONTH_TO_NUM: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  sept: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

function escapeHtml(val: string | number): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeXml(val: string | number): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildSpreadsheetXmlCell(
  val: string | number,
  styleId: string,
  type: "String" | "Number" = "String"
): string {
  const safeVal = type === "Number" ? Number(val || 0) : escapeXml(val);
  return `<Cell ss:StyleID="${styleId}"><Data ss:Type="${type}">${safeVal}</Data></Cell>`;
}

function normalizeAbsenDateKey(rawDate: unknown): string {
  const str = String(rawDate ?? "").trim();
  if (!str) return "";

  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(str);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }

  const namedMatch = /^(\d{1,2})[\s-/]+([A-Za-z]+)[\s-/]+(\d{4})/.exec(str);
  if (namedMatch) {
    const day = namedMatch[1].padStart(2, "0");
    const month = ENGLISH_MONTH_TO_NUM[namedMatch[2].toLowerCase()];
    if (month) return `${namedMatch[3]}-${month}-${day}`;
  }

  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(str);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }

  return str.slice(0, 10);
}

function formatGvizCellValue(cell: unknown): string {
  if (!cell || typeof cell !== "object") return "";
  const c = cell as { v?: unknown; f?: unknown };
  if (c.f !== undefined && c.f !== null && String(c.f).trim() !== "") {
    return String(c.f).trim();
  }
  if (c.v === undefined || c.v === null) return "";
  const rawStr = String(c.v).trim();
  const gvizDateMatch = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?\)$/.exec(rawStr);
  if (gvizDateMatch) {
    const y = Number(gvizDateMatch[1]);
    const m = String(Number(gvizDateMatch[2]) + 1).padStart(2, "0");
    const d = String(Number(gvizDateMatch[3])).padStart(2, "0");
    if (gvizDateMatch[4] !== undefined) {
      const hh = String(Number(gvizDateMatch[4])).padStart(2, "0");
      const mm = String(Number(gvizDateMatch[5])).padStart(2, "0");
      return `${y}-${m}-${d} ${hh}:${mm}`;
    }
    return `${y}-${m}-${d}`;
  }
  return rawStr;
}

function parseGvizJsonTable(text: string): Record<string, string>[] {
  const match = /google\.visualization\.Query\.setResponse\(([\s\S]*)\);?\s*$/.exec(text.trim());
  const jsonStr = match ? match[1] : text.trim();
  const parsed = JSON.parse(jsonStr) as {
    status?: string;
    table?: {
      cols?: Array<{ label?: string; id?: string }>;
      rows?: Array<{ c?: Array<unknown> | null }>;
    };
  };

  if (parsed.status === "error" || !parsed.table) {
    throw new Error("Respon Google Sheets GViz tidak valid atau sheet belum dapat diakses.");
  }

  const rawCols = parsed.table.cols || [];
  const rawRows = parsed.table.rows || [];
  if (rawRows.length === 0) return [];

  let headerRowIdx = -1;
  let headers: string[] = [];

  for (let r = 0; r < Math.min(rawRows.length, 8); r++) {
    const cells = (rawRows[r]?.c || []).map((c) => formatGvizCellValue(c));
    const joined = cells.join(" ").toUpperCase();
    if (
      joined.includes("NAMA_PETUGAS") ||
      joined.includes("NAMA LENGKAP") ||
      joined.includes("USERNAME") ||
      joined.includes("TANGGAL")
    ) {
      headerRowIdx = r;
      headers = cells.map((h, i) => h || rawCols[i]?.label || rawCols[i]?.id || `COL_${i}`);
      break;
    }
  }

  if (headerRowIdx === -1) {
    headers = rawCols.map((col, i) => (col.label || col.id || `COL_${i}`).trim());
    headerRowIdx = -1;
  }

  const records: Record<string, string>[] = [];
  for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
    const cells = rawRows[r]?.c || [];
    const obj: Record<string, string> = {};
    let hasAnyValue = false;
    headers.forEach((h, idx) => {
      const val = formatGvizCellValue(cells[idx]);
      if (val !== "") hasAnyValue = true;
      obj[h || `COL_${idx}`] = val;
    });
    if (hasAnyValue) records.push(obj);
  }

  return records;
}

async function fetchSheetRecordsFromDbAbsensi(sheetName: string): Promise<Record<string, string>[]> {
  const url = `https://docs.google.com/spreadsheets/d/${DB_ABSENSI_SPREADSHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Gagal mengambil sheet ${sheetName} (HTTP ${res.status})`);
  }
  const text = await res.text();
  return parseGvizJsonTable(text);
}

function pickRecordField(rec: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    if (k in rec && rec[k] !== undefined && rec[k] !== null) {
      const v = String(rec[k]).trim();
      if (v && v !== "-") return v;
    }
  }
  const lowerEntries = Object.entries(rec).map(
    ([k, v]) => [k.toLowerCase().replace(/[^a-z0-9]/g, ""), v] as const
  );
  for (const k of keys) {
    const target = k.toLowerCase().replace(/[^a-z0-9]/g, "");
    const found = lowerEntries.find(
      ([lk, v]) =>
        lk.includes(target) &&
        v !== undefined &&
        v !== null &&
        String(v).trim() !== "" &&
        String(v).trim() !== "-"
    );
    if (found) return String(found[1]).trim();
  }
  return "";
}

function buildDaftarHadirExcelBlob(params: {
  nama: string;
  nip: string;
  jabatan: string;
  lokasi?: string;
  bulanNama: string;
  tahun: number;
  rows: CalendarDayRow[];
}): Blob {
  const sheetTitle = `Absensi ${params.bulanNama.slice(0, 3)} ${params.tahun}`.slice(0, 31);
  const lokasiJabatanText = `${params.lokasi || "KORIDOR PURWOKERTO - PURBALINGGA"} (${params.jabatan})`;

  const dayRowsXml = params.rows
    .map(
      (d) => `
      <Row ss:Height="20">
        ${buildSpreadsheetXmlCell(d.dayNo, "CellCenterMono", "Number")}
        ${buildSpreadsheetXmlCell(d.label, "CellText")}
        ${buildSpreadsheetXmlCell(d.shift, "CellCenterMono", "String")}
        ${buildSpreadsheetXmlCell(d.jamMasuk, "CellCenterMono", "String")}
        ${buildSpreadsheetXmlCell("✓", "CellCenter", "String")}
        ${buildSpreadsheetXmlCell(d.jamPulang, "CellCenterMono", "String")}
        ${buildSpreadsheetXmlCell("✓", "CellCenter", "String")}
        ${buildSpreadsheetXmlCell(d.ket, "CellCenterBold", "String")}
      </Row>`
    )
    .join("");

  const legendPairs: Array<[string, string]> = [
    ["CT : Cuti Tahunan (Alasan Penting)", "FM : Force Majeure"],
    ["CS : Cuti Sakit", "T : Terlambat"],
    ["CBS : Cuti Bersalin/Melahirkan", "P : Pulang Cepat"],
    ["DP : Dipekerjakan/Ditungaskan", "Off : Libur"],
    ["DL : Dinas Luar", "A : Alpha / Tanpa Keterangan"],
    ["H : Hadir", ""],
  ];

  const legendRowsXml = legendPairs
    .map(
      ([left, right], idx) => `
      <Row ss:Height="17">
        ${idx === 0 ? buildSpreadsheetXmlCell("Keterangan:", "MetaBold", "String") : buildSpreadsheetXmlCell("", "MetaText", "String")}
        <Cell ss:MergeAcross="2" ss:StyleID="MetaText"><Data ss:Type="String">${escapeXml(left)}</Data></Cell>
        <Cell ss:MergeAcross="3" ss:StyleID="MetaText"><Data ss:Type="String">${escapeXml(right)}</Data></Cell>
      </Row>`
    )
    .join("");

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:html="http://www.w3.org/TR/REC-html40">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="TitleBold">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="12" ss:Bold="1" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="Subtitle">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#334155"/>
    </Style>
    <Style ss:ID="MetaBold">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="MetaText">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="HeaderMain">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
      </Borders>
    </Style>
    <Style ss:ID="HeaderSub">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
      </Borders>
    </Style>
    <Style ss:ID="CellText">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Color="#0F172A"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
    <Style ss:ID="CellCenter">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Color="#0F172A"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
    <Style ss:ID="CellCenterMono">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Courier New" ss:Size="10" ss:Color="#0F172A"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
    <Style ss:ID="CellCenterBold">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
    <Style ss:ID="SignCenter">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="SignNameBold">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Underline="Single" ss:Color="#0F172A"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="${escapeXml(sheetTitle)}">
    <Table>
      <Column ss:Width="56"/>
      <Column ss:Width="150"/>
      <Column ss:Width="95"/>
      <Column ss:Width="72"/>
      <Column ss:Width="60"/>
      <Column ss:Width="72"/>
      <Column ss:Width="60"/>
      <Column ss:Width="60"/>

      <Row ss:Height="22">
        <Cell ss:MergeAcross="7" ss:StyleID="TitleBold"><Data ss:Type="String">DAFTAR HADIR PPPK PARUH WAKTU</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:MergeAcross="7" ss:StyleID="Subtitle"><Data ss:Type="String">PADA BALAI TRANSPORTASI JAWA TENGAH · KORIDOR PURWOKERTO - PURBALINGGA</Data></Cell>
      </Row>
      <Row ss:Height="10"/>

      <Row ss:Height="20">
        ${buildSpreadsheetXmlCell("NAMA", "MetaBold", "String")}
        ${buildSpreadsheetXmlCell(":", "MetaBold", "String")}
        <Cell ss:MergeAcross="5" ss:StyleID="MetaBold"><Data ss:Type="String">${escapeXml(params.nama)}</Data></Cell>
      </Row>
      <Row ss:Height="20">
        ${buildSpreadsheetXmlCell("NIP", "MetaBold", "String")}
        ${buildSpreadsheetXmlCell(":", "MetaBold", "String")}
        <Cell ss:MergeAcross="5" ss:StyleID="MetaText"><Data ss:Type="String">${escapeXml(params.nip)}</Data></Cell>
      </Row>
      <Row ss:Height="24">
        ${buildSpreadsheetXmlCell("JABATAN", "MetaBold", "String")}
        ${buildSpreadsheetXmlCell(":", "MetaBold", "String")}
        <Cell ss:MergeAcross="5" ss:StyleID="MetaText"><Data ss:Type="String">${escapeXml(lokasiJabatanText)}</Data></Cell>
      </Row>
      <Row ss:Height="20">
        ${buildSpreadsheetXmlCell("PERIODE", "MetaBold", "String")}
        ${buildSpreadsheetXmlCell(":", "MetaBold", "String")}
        <Cell ss:MergeAcross="5" ss:StyleID="MetaBold"><Data ss:Type="String">BULAN ${escapeXml(params.bulanNama)} ${escapeXml(params.tahun)}</Data></Cell>
      </Row>
      <Row ss:Height="10"/>

      <Row ss:Height="22">
        <Cell ss:MergeDown="1" ss:StyleID="HeaderMain"><Data ss:Type="String">NO</Data></Cell>
        <Cell ss:MergeDown="1" ss:StyleID="HeaderMain"><Data ss:Type="String">TANGGAL</Data></Cell>
        <Cell ss:MergeDown="1" ss:StyleID="HeaderMain"><Data ss:Type="String">SHIFT (jika ada)</Data></Cell>
        <Cell ss:MergeAcross="1" ss:StyleID="HeaderMain"><Data ss:Type="String">MASUK</Data></Cell>
        <Cell ss:MergeAcross="1" ss:StyleID="HeaderMain"><Data ss:Type="String">PULANG</Data></Cell>
        <Cell ss:MergeDown="1" ss:StyleID="HeaderMain"><Data ss:Type="String">KET</Data></Cell>
      </Row>
      <Row ss:Height="20">
        <Cell ss:Index="4" ss:StyleID="HeaderSub"><Data ss:Type="String">JAM</Data></Cell>
        <Cell ss:StyleID="HeaderSub"><Data ss:Type="String">TTD</Data></Cell>
        <Cell ss:StyleID="HeaderSub"><Data ss:Type="String">JAM</Data></Cell>
        <Cell ss:StyleID="HeaderSub"><Data ss:Type="String">TTD</Data></Cell>
      </Row>

      ${dayRowsXml}

      <Row ss:Height="12"/>
      ${legendRowsXml}

      <Row ss:Height="14"/>
      <Row ss:Height="18">
        <Cell ss:Index="5" ss:MergeAcross="3" ss:StyleID="SignCenter"><Data ss:Type="String">Mengetahui,</Data></Cell>
      </Row>
      <Row ss:Height="44"/>
      <Row ss:Height="18">
        <Cell ss:Index="5" ss:MergeAcross="3" ss:StyleID="SignNameBold"><Data ss:Type="String">AGUNG PRAMONO, ATD, MT</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:Index="5" ss:MergeAcross="3" ss:StyleID="SignCenter"><Data ss:Type="String">NIP. 19730605 199503 1 002</Data></Cell>
      </Row>
    </Table>
  </Worksheet>
</Workbook>`;

  return new Blob([xml], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
}

function createEmptyChannelBreakdown(): PramujasaChannelBreakdown {
  return { umum: 0, pelajar: 0, buruh: 0, veteran: 0, disabilitas: 0, lansia: 0, total: 0 };
}

function createEmptyPenjualanRow(no: number, nama: string, pool: string): PenjualanPramujasaRow {
  return {
    no, nama, pool,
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
  ch.total = ch.umum + ch.pelajar + ch.buruh + ch.veteran + ch.disabilitas + ch.lansia;
}

function addKatToChannel(target: PramujasaChannelBreakdown, kat?: Partial<Record<CategoryKey, number>>): number {
  if (!kat) return 0;
  const u = Number(kat.UMUM || 0);
  const p = Number(kat.PELAJAR || 0);
  const b = Number(kat.BURUH || 0);
  const v = Number(kat.VETERAN || 0);
  const d = Number(kat.DISABILITAS || 0);
  const l = Number(kat.LANSIA || 0);
  const sum = u + p + b + v + d + l;
  if (sum <= 0) return 0;
  target.umum += u; target.pelajar += p; target.buruh += b; target.veteran += v; target.disabilitas += d; target.lansia += l;
  recomputeChannelTotal(target);
  return sum;
}

function mergeChannels(target: PramujasaChannelBreakdown, src: PramujasaChannelBreakdown): void {
  target.umum += src.umum; target.pelajar += src.pelajar; target.buruh += src.buruh;
  target.veteran += src.veteran; target.disabilitas += src.disabilitas; target.lansia += src.lansia;
  target.total += src.total;
}

function normOfficerKey(val?: string): string {
  return String(val || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function resolvePramujasaPoolLabel(awal?: string): string {
  const upper = String(awal || "").trim().toUpperCase();
  if (upper === "BK" || upper.includes("BUKATEJA")) return "Bukateja";
  if (upper === "BP" || upper.includes("BULUPITU")) return "Bulupitu";
  return "Pramujasa";
}

function matchesDateRange(dateStr: string | undefined, startDate: string, endDate: string): boolean {
  const clean = String(dateStr || "").slice(0, 10);
  if (!clean) return true;
  if (startDate && clean < startDate) return false;
  if (endDate && clean > endDate) return false;
  return true;
}

const TTD_KEPALA_BALAI_DATA_URI =
  "data:image/png;base64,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";
function buildDaftarHadirPrintHtml(params: {
  nama: string;
  nip: string;
  jabatan: string;
  lokasi?: string;
  bulanNama: string;
  tahun: number;
  rows: CalendarDayRow[];
}): string {
  const lokasiText = params.lokasi || "KORIDOR PURWOKERTO-PURBALINGGA";
  const jabatanText = params.jabatan ? ` (${params.jabatan})` : "";
  const tableRowsHtml = params.rows
    .map(
      (d) => `
      <tr>
        <td class="c bold">${escapeHtml(d.dayNo)}</td>
        <td class="tgl-cell">${escapeHtml(d.label.replace(/\s+/g, "-"))}</td>
        <td class="c bold">${escapeHtml(d.shift === "-" ? "" : d.shift)}</td>
        <td class="c bold">${escapeHtml(d.jamMasuk === "-" ? "" : d.jamMasuk)}</td>
        <td class="c bold">${escapeHtml(d.jamMasuk === "-" ? "" : "✓")}</td>
        <td class="c bold">${escapeHtml(d.jamPulang === "-" ? "" : d.jamPulang)}</td>
        <td class="c bold">${escapeHtml(d.jamPulang === "-" ? "" : "✓")}</td>
        <td class="c bold ket-cell">${escapeHtml(d.ket === "-" ? "" : d.ket)}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Daftar Hadir F4 - ${escapeHtml(params.nama)} (${escapeHtml(params.bulanNama)} ${escapeHtml(params.tahun)})</title>
  <style>
    @page {
      size: 215mm 330mm portrait;
      margin: 7mm 9mm 7mm 9mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      width: 197mm;
      margin: 0 auto;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
    .header-title {
      text-align: center;
      font-weight: 700;
      font-size: 17.5px;
      line-height: 1.28;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    .header-month {
      margin-top: 6px;
      font-size: 15.5px;
      font-weight: 700;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-bottom: 10px;
      font-size: 14px;
      font-weight: 700;
    }
    .meta-table td {
      padding: 2px 2px;
      vertical-align: top;
      word-break: break-word;
    }
    .meta-label {
      width: 125px;
      text-transform: uppercase;
    }
    .meta-sep {
      width: 14px;
      text-align: center;
    }
    .grid-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 12.5px;
    }
    .grid-table th,
    .grid-table td {
      border: 1px solid #0f172a;
      padding: 2.3px 3px;
      line-height: 1.18;
    }
    .grid-table th {
      font-weight: 700;
      text-align: center;
      font-size: 12.5px;
      padding: 3px 2px;
    }
    .tgl-cell {
      font-size: 12px;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
    }
    .ket-cell {
      border-left: 1.2px solid #0f172a !important;
      font-size: 12.5px;
    }
    .c {
      text-align: center;
    }
    .bold {
      font-weight: 700;
    }
    .footer-grid {
      margin-top: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      width: 100%;
      page-break-inside: avoid;
    }
    .ket-box {
      width: 57%;
      font-size: 10.5px;
      line-height: 1.32;
      font-weight: 700;
    }
    .ket-cols {
      display: flex;
      gap: 12px;
    }
    .ttd-box {
      width: 41%;
      text-align: center;
      font-size: 13px;
      font-weight: 700;
      line-height: 1.28;
    }
    .ttd-role {
      font-size: 12.5px;
      margin-bottom: 4px;
    }
    .ttd-img-wrap {
      height: 54px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 2px 0;
    }
    .ttd-img {
      max-height: 52px;
      max-width: 135px;
      width: auto;
      height: auto;
      object-fit: contain;
    }
    .ttd-name {
      font-weight: 700;
      text-transform: uppercase;
      font-size: 13px;
    }
    .ttd-nip {
      font-size: 12.5px;
      font-weight: 700;
    }
    @media print {
      @page {
        size: 215mm 330mm portrait;
        margin: 7mm 9mm 7mm 9mm;
      }
      html, body {
        width: 197mm;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="header-title">
    DAFTAR HADIR PPPK PARUH WAKTU<br />
    PADA BALAI TRANSPORTASI JAWA TENGAH
    <div class="header-month">BULAN ${escapeHtml(params.bulanNama)}</div>
  </div>

  <table class="meta-table">
    <tr>
      <td class="meta-label">NAMA</td>
      <td class="meta-sep">:</td>
      <td>${escapeHtml(params.nama)}</td>
    </tr>
    <tr>
      <td class="meta-label">NIP</td>
      <td class="meta-sep">:</td>
      <td>${escapeHtml(params.nip)}</td>
    </tr>
    <tr>
      <td class="meta-label">LOKASI</td>
      <td class="meta-sep">:</td>
      <td>${escapeHtml(lokasiText + jabatanText)}</td>
    </tr>
  </table>

  <table class="grid-table">
    <colgroup>
      <col style="width: 5.8%;" />
      <col style="width: 20.5%;" />
      <col style="width: 12.0%;" />
      <col style="width: 11.8%;" />
      <col style="width: 11.8%;" />
      <col style="width: 11.8%;" />
      <col style="width: 12.8%;" />
      <col style="width: 13.5%;" />
    </colgroup>
    <thead>
      <tr>
        <th rowspan="2">NO</th>
        <th rowspan="2">TANGGAL</th>
        <th rowspan="2">SHIFT<br />(jika ada)</th>
        <th colspan="2">MASUK</th>
        <th colspan="2">PULANG</th>
        <th rowspan="2" class="ket-cell">KET</th>
      </tr>
      <tr>
        <th>JAM</th>
        <th>TTD</th>
        <th>JAM</th>
        <th>TTD</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
  </table>

  <div class="footer-grid">
    <div class="ket-box">
      <div style="margin-bottom: 2px;">Keterangan:</div>
      <div class="ket-cols">
        <div>
          <div>CT : Cuti Tahunan (Alasan Penting)</div>
          <div>CS : Cuti Sakit</div>
          <div>CBS : Cuti Bersalin/Melahirkan</div>
          <div>DP : Diperkerjakan/Ditungaskan</div>
          <div>DL : Dinas Luar</div>
          <div>H : Hadir</div>
          <div>TTP : Terlambat dan Pulang Cepat</div>
          <div>TAMP : Tidak Absen Masuk dan Pulang Cepat</div>
        </div>
        <div>
          <div>FM : Force Majeure</div>
          <div>T : Terlambat</div>
          <div>P : Pulang Cepat</div>
          <div>Off : Libur</div>
          <div>A : Alpha/Tanpa Keterangan</div>
          <div>TAP : Tidak Absen Pulang</div>
          <div>TAM : Tidak Absen Masuk</div>
          <div>TAPT : Tidak Absen Pulang dan Terlambat</div>
        </div>
      </div>
    </div>
    <div class="ttd-box">
      <div>Mengetahui,</div>
      <div class="ttd-role">Kepala Balai Transportasi Jawa tengah</div>
      <div class="ttd-img-wrap">
        <img class="ttd-img" src="${TTD_KEPALA_BALAI_DATA_URI}" alt="Tanda Tangan Kepala Balai" />
      </div>
      <div class="ttd-name">AGUNG PRAMONO, ATD, MT</div>
      <div class="ttd-nip">NIP. 19730605 199503 1 002</div>
    </div>
  </div>
</body>
</html>`;
}


function triggerPrintHtml(htmlContent: string): void {
  try {
    window.print();
  } catch {
    // Abaikan jika pemanggilan langsung di-sandbox diblokir
  }

  try {
    const printWin = window.open("", "_blank", "width=900,height=700");
    if (printWin && printWin.document) {
      printWin.document.open();
      printWin.document.write(htmlContent);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => {
        try {
          printWin.print();
        } catch {
          // Pengguna tetap dapat mencetak manual via Ctrl+P / Cmd+P di tab baru
        }
      }, 250);
      return;
    }
  } catch {
    // Lanjut ke fallback iframe jika window.open diblokir
  }

  try {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.setAttribute("aria-hidden", "true");
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (doc && win) {
      doc.open();
      doc.write(htmlContent);
      doc.close();
      win.focus();
      setTimeout(() => {
        try {
          win.print();
        } catch {
          window.print();
        }
        setTimeout(() => {
          iframe.remove();
        }, 1200);
      }, 200);
      return;
    }
    iframe.remove();
  } catch {
    window.print();
  }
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
  const [isExportingAbsenExcel, setIsExportingAbsenExcel] = useState(false);
  const [absenNotice, setAbsenNotice] = useState<string>("");

  const [liveMasterPegawai, setLiveMasterPegawai] = useState<Record<string, string>[]>([]);
  const [liveDataAbsensi, setLiveDataAbsensi] = useState<Record<string, string>[]>([]);
  const [isFetchingDbAbsensi, setIsFetchingDbAbsensi] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");

  const currentYear = new Date().getFullYear();
  const currentMonthIdx = new Date().getMonth();
  const [selectedAbsenNama, setSelectedAbsenNama] = useState<string>("");
  const [selectedAbsenBulan, setSelectedAbsenBulan] = useState<number>(currentMonthIdx + 1);
  const [selectedAbsenTahun, setSelectedAbsenTahun] = useState<number>(currentYear);

  const syncDbAbsensiSheet = useCallback(async (showSuccessMsg = false) => {
    setIsFetchingDbAbsensi(true);
    try {
      const [masterRows, absenRows] = await Promise.allSettled([
        fetchSheetRecordsFromDbAbsensi(SHEET_MASTER_PEGAWAI),
        fetchSheetRecordsFromDbAbsensi(SHEET_DATA_ABSENSI),
      ]);

      if (masterRows.status === "fulfilled") {
        setLiveMasterPegawai(masterRows.value);
      }
      if (absenRows.status === "fulfilled") {
        setLiveDataAbsensi(absenRows.value);
      }

      if (masterRows.status === "fulfilled" || absenRows.status === "fulfilled") {
        const nowTime = new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        setLastSyncedAt(nowTime);
        if (showSuccessMsg) {
          setAbsenNotice(`Data berhasil ditarik dari DB_ABSENSI (${nowTime}).`);
        }
      } else {
        setAbsenNotice(
          "Tidak dapat menarik data langsung dari DB_ABSENSI. Pastikan akses sharing spreadsheet aktif atau data sudah dikirim dari backend."
        );
      }
    } catch {
      setAbsenNotice("Gagal menarik data dari DB_ABSENSI.");
    } finally {
      setIsFetchingDbAbsensi(false);
    }
  }, []);

  useEffect(() => {
    if (activePage === "data-absensi") {
      void syncDbAbsensiSheet(false);
    }
  }, [activePage, syncDbAbsensiSheet]);

  const navMeta = ADMIN_NAV_ITEMS.find((item) => item.key === activePage) || ADMIN_NAV_ITEMS[0];

  const periodLabel = startDate && endDate
    ? startDate === endDate ? startDate : `${startDate} s/d ${endDate}`
    : startDate || endDate || "Semua Tanggal";

  const { yearLabel, monthLabel } = useMemo(() => {
    const refDate = startDate || endDate || "";
    const yr = /^\d{4}/.test(refDate) ? refDate.slice(0, 4) : String(new Date().getFullYear());
    const parseMonthName = (d: string): string => {
      const m = /^(\d{4})-(\d{2})/.exec(d);
      if (!m) return "";
      const idx = Number(m[2]) - 1;
      return idx >= 0 && idx < 12 ? MONTH_NAMES_ID[idx] : "";
    };
    if (startDate && endDate && startDate.slice(0, 7) === endDate.slice(0, 7)) {
      return { yearLabel: yr, monthLabel: parseMonthName(startDate) || periodLabel };
    }
    if (startDate && !endDate) return { yearLabel: yr, monthLabel: parseMonthName(startDate) || periodLabel };
    if (!startDate && endDate) return { yearLabel: yr, monthLabel: parseMonthName(endDate) || periodLabel };
    return { yearLabel: yr, monthLabel: periodLabel };
  }, [endDate, periodLabel, startDate]);

  const absensiRawItems = useMemo<Record<string, unknown>[]>(() => {
    const raw = data?.absensi as unknown;
    const propItems: Record<string, unknown>[] = Array.isArray(raw)
      ? (raw as Record<string, unknown>[])
      : raw && typeof raw === "object" && Array.isArray((raw as { items?: unknown[] }).items)
        ? ((raw as { items: Record<string, unknown>[] }).items)
        : [];
    return [...liveDataAbsensi, ...propItems];
  }, [data, liveDataAbsensi]);

  const masterPegawaiList = useMemo<Record<string, unknown>[]>(() => {
    const d = data as unknown as Record<string, unknown>;
    const candidate =
      d.master_pegawai ||
      d.MASTER_PEGAWAI ||
      (d.absensi && typeof d.absensi === "object"
        ? (d.absensi as Record<string, unknown>).master_pegawai
        : undefined);
    const propMaster = Array.isArray(candidate) ? (candidate as Record<string, unknown>[]) : [];
    return [...liveMasterPegawai, ...propMaster];
  }, [data, liveMasterPegawai]);

  const userLoginOfficerList = useMemo(() => {
    const set = new Set<string>();

    masterPegawaiList.forEach((p) => {
      const role = pickRecordField(p, ["JABATAN / ROLE", "role", "jabatan"]).toUpperCase();
      const status = pickRecordField(p, ["STATUS", "status"]).toUpperCase();
      const nama = pickRecordField(p, ["NAMA LENGKAP", "nama_lengkap", "nama", "NAMA_PETUGAS"]);
      if (role === "PRAMUDI") return;
      if (status && status !== "AKTIF") return;
      if (nama) set.add(nama);
    });

    data.master_petugas?.pramujasa?.forEach((p) => p.nama && set.add(p.nama.trim()));
    data.master_petugas?.timer?.forEach((p) => p.nama && set.add(p.nama.trim()));
    data.master_petugas?.ppa?.forEach((p) => p.nama && set.add(p.nama.trim()));

    absensiRawItems.forEach((a) => {
      const role = pickRecordField(a, ["JABATAN / ROLE", "role", "jabatan"]).toUpperCase();
      const nama = pickRecordField(a, ["NAMA_PETUGAS", "nama_petugas", "NAMA LENGKAP", "nama"]);
      if (role === "PRAMUDI") return;
      if (nama) set.add(nama);
    });

    if (set.size === 0) {
      [
        "ANDRI H B", "TIOKA W", "TAUFIK TRI H", "PUTRI", "NADIA", "NURMA",
        "JEFRI", "BARRY", "AGUNG B P", "PUTIK", "YUDHA", "NABILLA",
        "ALI SETIADI", "KRESNA YUDHI A", "ADE SAFRIL", "CHANDRA", "ARIS",
        "AGNES SR", "MAULIDINA RAHMA I", "DAVI PRASETYO",
      ].forEach((n) => set.add(n));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id-ID"));
  }, [absensiRawItems, data.master_petugas, masterPegawaiList]);

  const selectedPegawaiInfo = useMemo(() => {
    if (!selectedAbsenNama) {
      return { nip: "-", jabatan: "PRAMUJASA", lokasi: "KORIDOR PURWOKERTO-PURBALINGGA" };
    }
    const targetName = selectedAbsenNama.trim().toLowerCase();

    const fromMaster = masterPegawaiList.find(
      (p) =>
        pickRecordField(p, ["NAMA LENGKAP", "nama_lengkap", "nama", "NAMA_PETUGAS"]).toLowerCase() ===
        targetName
    );
    if (fromMaster) {
      return {
        nip: pickRecordField(fromMaster, ["NIP", "nip", "id_petugas"]) || "-",
        jabatan: pickRecordField(fromMaster, ["JABATAN / ROLE", "role", "jabatan"]) || "PRAMUJASA",
        lokasi: pickRecordField(fromMaster, ["LOKASI / KORIDOR", "lokasi"]) || "KORIDOR PURWOKERTO-PURBALINGGA",
      };
    }

    const found = absensiRawItems.find(
      (a) =>
        pickRecordField(a, ["NAMA_PETUGAS", "nama_petugas", "NAMA LENGKAP", "nama"]).toLowerCase() ===
        targetName
    );
    if (found) {
      return {
        nip: pickRecordField(found, ["NIP", "nip", "id_petugas"]) || "-",
        jabatan: pickRecordField(found, ["JABATAN / ROLE", "role", "jabatan"]) || "PRAMUJASA",
        lokasi: pickRecordField(found, ["LOKASI / KORIDOR", "lokasi"]) || "KORIDOR PURWOKERTO-PURBALINGGA",
      };
    }

    return { nip: "-", jabatan: "PRAMUJASA", lokasi: "KORIDOR PURWOKERTO-PURBALINGGA" };
  }, [absensiRawItems, masterPegawaiList, selectedAbsenNama]);

  const calendarDays = useMemo<CalendarDayRow[]>(() => {
    const daysCount = new Date(selectedAbsenTahun, selectedAbsenBulan, 0).getDate();
    const list: CalendarDayRow[] = [];
    const targetName = selectedAbsenNama.trim().toLowerCase();

    const absMap = new Map<
      string,
      { jam_masuk: string; jam_pulang: string; keterangan: string; shift: string }
    >();

    absensiRawItems.forEach((item) => {
      const itemNama = pickRecordField(item, [
        "NAMA_PETUGAS",
        "nama_petugas",
        "NAMA LENGKAP",
        "nama",
      ]).toLowerCase();
      if (!targetName || itemNama !== targetName) return;

      const rawTgl = pickRecordField(item, ["TANGGAL", "tanggal", "KEY_LOOKUP"]);
      const dateKey = normalizeAbsenDateKey(rawTgl);
      if (!dateKey) return;

      const jamMasukVal = pickRecordField(item, ["JAM MASUK", "jam_masuk", "jam"]);
      const jamPulangVal = pickRecordField(item, ["JAM PULANG", "jam_pulang"]);
      const ketRaw = pickRecordField(item, ["KET (Kode Status)", "KET", "keterangan", "status"]);
      const shiftVal = pickRecordField(item, ["SHIFT (jika ada)", "SHIFT", "shift"]) || "SHIFT 1";

      const prev = absMap.get(dateKey) || {
        jam_masuk: "-",
        jam_pulang: "-",
        keterangan: "-",
        shift: "SHIFT 1",
      };

      const ketUpper = ketRaw.toUpperCase();
      let nextMasuk = prev.jam_masuk;
      let nextPulang = prev.jam_pulang;
      let nextKet = prev.keterangan;

      if (ketUpper === "SELESAI_SHIFT" || ketUpper === "PULANG") {
        if (jamPulangVal) nextPulang = jamPulangVal;
        else if (jamMasukVal) nextPulang = jamMasukVal;
        if (nextKet === "-") nextKet = "H";
      } else {
        if (jamMasukVal) nextMasuk = jamMasukVal;
        if (jamPulangVal) nextPulang = jamPulangVal;
        if (ketRaw) {
          nextKet = ketUpper === "HADIR" ? "H" : ketRaw;
        } else if (jamMasukVal || jamPulangVal) {
          nextKet = "H";
        }
      }

      absMap.set(dateKey, {
        jam_masuk: nextMasuk,
        jam_pulang: nextPulang,
        keterangan: nextKet,
        shift: shiftVal || prev.shift,
      });
    });

    for (let d = 1; d <= daysCount; d++) {
      const mStr = String(selectedAbsenBulan).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      const dateKey = `${selectedAbsenTahun}-${mStr}-${dStr}`;
      const monthNameId = MONTH_NAMES_ID[selectedAbsenBulan - 1];
      const label = `${d} ${monthNameId} ${selectedAbsenTahun}`;
      const ex = absMap.get(dateKey);

      list.push({
        dayNo: d,
        dateStr: dateKey,
        label,
        shift: ex ? ex.shift : "-",
        jamMasuk: ex ? ex.jam_masuk : "-",
        jamPulang: ex ? ex.jam_pulang : "-",
        ket: ex ? ex.keterangan : "-",
      });
    }
    return list;
  }, [absensiRawItems, selectedAbsenBulan, selectedAbsenNama, selectedAbsenTahun]);

  function handlePrintDaftarHadir() {
    if (!selectedAbsenNama) {
      setAbsenNotice("Pilih Nama Pegawai terlebih dahulu sebelum mencetak atau menyimpan PDF.");
      return;
    }
    setAbsenNotice("");
    const html = buildDaftarHadirPrintHtml({
      nama: selectedAbsenNama,
      nip: selectedPegawaiInfo.nip,
      jabatan: selectedPegawaiInfo.jabatan,
      lokasi: selectedPegawaiInfo.lokasi,
      bulanNama: MONTH_NAMES_ID[selectedAbsenBulan - 1],
      tahun: selectedAbsenTahun,
      rows: calendarDays,
    });
    triggerPrintHtml(html);
  }

  function handleExportDaftarHadirExcel() {
    if (!selectedAbsenNama) {
      setAbsenNotice("Pilih Nama Pegawai terlebih dahulu sebelum mengekspor formulir bulanan ke Excel.");
      return;
    }
    setAbsenNotice("");
    setIsExportingAbsenExcel(true);
    try {
      const bulanNama = MONTH_NAMES_ID[selectedAbsenBulan - 1];
      const blob = buildDaftarHadirExcelBlob({
        nama: selectedAbsenNama,
        nip: selectedPegawaiInfo.nip,
        jabatan: selectedPegawaiInfo.jabatan,
        lokasi: selectedPegawaiInfo.lokasi,
        bulanNama,
        tahun: selectedAbsenTahun,
        rows: calendarDays,
      });
      const slugNama = selectedAbsenNama
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
      const mCode = String(selectedAbsenBulan).padStart(2, "0");
      const fileName = `daftar_hadir_${slugNama || "pegawai"}_${selectedAbsenTahun}_${mCode}.xls`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally {
      setIsExportingAbsenExcel(false);
    }
  }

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
        { key: "no", header: "No", width: 7, align: "center", format: "number" },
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
        { key: "no", header: "No", width: 7, align: "center", format: "number" },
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
          tunai: bd.pnpTunaiGabungan,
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
          { label: "Total Pendapatan", value: fmtRp(sumRev) },
        ],
      };
    }

    if (activePage === "data-pramujasa") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 7, align: "center", format: "number" },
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
        const pjTiba = t.jam_tiba_pramujasa || data.pramujasa_by_trip?.[t.id_perjalanan]?.jam_tiba || t.jam_tiba_akhir || "-";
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

    if (activePage === "data-ppa") {
      const columns: ExportColumnDef<GenericRow>[] = [
        { key: "no", header: "No", width: 7, align: "center", format: "number" },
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
        { key: "no", header: "No", width: 7, align: "center", format: "number" },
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

    const columns: ExportColumnDef<GenericRow>[] = [
      { key: "no", header: "No", width: 7, align: "center", format: "number" },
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
      return { rows: [], totals: createEmptyPenjualanRow(0, "TOTAL", ""), summaryMetrics: [] };
    }

    const roster: PenjualanPramujasaRow[] = [];
    const indexById = new Map<string, number>();
    const indexByName = new Map<string, number>();

    const registerOfficer = (nama: string, pool: string, id?: string): number => {
      const cleanName = String(nama || "").trim();
      if (!cleanName || cleanName === "-") return -1;
      const cleanId = normOfficerKey(id);
      const nameKey = normOfficerKey(cleanName);
      if (cleanId && indexById.has(cleanId)) return indexById.get(cleanId)!;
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
    mp?.pramujasa?.forEach((o) => registerOfficer(o.nama, resolvePramujasaPoolLabel(o.awal_operasional), o.id));
    mp?.timer?.forEach((o) => registerOfficer(o.nama, "Timer", o.id));
    mp?.ppa?.forEach((o) => registerOfficer(o.nama, "PPA", o.id));

    const findOrCreateOfficer = (nama: string, fallbackPool: string, id?: string): PenjualanPramujasaRow | null => {
      const cleanId = normOfficerKey(id);
      if (cleanId && indexById.has(cleanId)) return roster[indexById.get(cleanId)!];
      const cleanName = normOfficerKey(nama);
      if (cleanName && indexByName.has(cleanName)) return roster[indexByName.get(cleanName)!];
      const fallbackLabel = String(nama || id || "").trim();
      if (!fallbackLabel || fallbackLabel === "-") return null;
      const newIdx = registerOfficer(fallbackLabel, fallbackPool, id);
      return newIdx >= 0 ? roster[newIdx] : null;
    };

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
      addKatToChannel(row.manual, kr?.manual_kat);
      addKatToChannel(row.e_ticket, kr?.tunai_kat) || addKatToChannel(row.e_ticket, kr?.tunai);
      addKatToChannel(row.qris, kr?.qris_kat);
      addKatToChannel(row.tapping, kr?.tap_kat);
      addKatToChannel(row.si_anteng, kr?.si_anteng_kat);
    }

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
      addKatToChannel(row.e_ticket, p.tunai_kat);
      addKatToChannel(row.qris, p.qris_kat);
      addKatToChannel(row.tapping, p.tap_kat);
      addKatToChannel(row.si_anteng, p.si_anteng_kat);
    }

    const q = searchQuery.trim().toLowerCase();
    const filteredRows: PenjualanPramujasaRow[] = [];
    const totals = createEmptyPenjualanRow(0, "TOTAL", "");

    for (const r of roster) {
      r.total_tunai_penumpang = r.manual.total + r.e_ticket.total;
      r.total_nontunai_penumpang = r.qris.total + r.tapping.total + r.si_anteng.total;
      if (q && !r.nama.toLowerCase().includes(q) && !r.pool.toLowerCase().includes(q)) continue;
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
        { label: "Total Tunai", value: fmtNum(totals.total_tunai_penumpang) },
        { label: "Total Non-Tunai", value: fmtNum(totals.total_nontunai_penumpang) },
      ],
    };
  }, [activePage, data, endDate, searchQuery, shiftFilter, startDate]);

  if (activePage === "lhkt") {
    return (
      <LhktPage
        data={data}
        user={user}
        filterTanggal={startDate}
        theme={"light"}
      />
    );
  }

  if (activePage === "perubahan-tugas-form" || activePage === "perubahan-tugas-riwayat") {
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

  // ==========================================
  // RENDER SLIDEBAR: DAFTAR HADIR (data-absensi)
  // ==========================================
  if (activePage === "data-absensi") {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                DAFTAR HADIR PPPK PARUH WAKTU
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                PADA BALAI TRANSPORTASI JAWA TENGAH · KORIDOR PURWOKERTO - PURBALINGGA
                {lastSyncedAt ? ` · Sinkron DB_ABSENSI: ${lastSyncedAt}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void syncDbAbsensiSheet(true)}
                disabled={isFetchingDbAbsensi}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${isFetchingDbAbsensi ? "animate-spin" : ""}`} />
                <span>{isFetchingDbAbsensi ? "Menarik Data..." : "Tarik DB_ABSENSI"}</span>
              </button>

              <button
                type="button"
                onClick={handleExportDaftarHadirExcel}
                disabled={isExportingAbsenExcel}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{isExportingAbsenExcel ? "Membuat Excel..." : "Ekspor Excel (.xls)"}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintDaftarHadir}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                <span>Cetak / PDF</span>
              </button>
            </div>
          </div>

          {absenNotice && (
            <div className="mt-4 px-3.5 py-2.5 rounded-xl text-xs font-medium bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
              {absenNotice}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                PILIH NAMA PEGAWAI (MASTER_PEGAWAI / USER_LOGIN)
              </label>
              <select
                value={selectedAbsenNama}
                onChange={(e) => {
                  setSelectedAbsenNama(e.target.value);
                  if (e.target.value) setAbsenNotice("");
                }}
                className="w-full px-3 py-2.5 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-white font-medium cursor-pointer"
              >
                <option value="">-- Pilih Nama Pegawai --</option>
                {userLoginOfficerList.map((nama) => (
                  <option key={nama} value={nama}>
                    {nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                BULAN
              </label>
              <select
                value={selectedAbsenBulan}
                onChange={(e) => setSelectedAbsenBulan(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-white font-medium cursor-pointer"
              >
                {MONTH_NAMES_ID.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                TAHUN
              </label>
              <select
                value={selectedAbsenTahun}
                onChange={(e) => setSelectedAbsenTahun(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-white font-medium cursor-pointer"
              >
                {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedAbsenNama && (
            <div className="mt-5 p-4 bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/25 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">NAMA:</span>
                <strong className="text-slate-900 dark:text-white text-sm break-words">{selectedAbsenNama}</strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">NIP:</span>
                <strong className="text-slate-900 dark:text-white font-mono break-all">{selectedPegawaiInfo.nip}</strong>
              </div>
              <div className="min-w-0">
                <span className="text-slate-500 dark:text-slate-400 block">LOKASI / JABATAN:</span>
                <strong className="text-slate-900 dark:text-white break-words leading-relaxed">
                  {selectedPegawaiInfo.lokasi} ({selectedPegawaiInfo.jabatan})
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-6 py-4 bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
              BULAN {MONTH_NAMES_ID[selectedAbsenBulan - 1]} {selectedAbsenTahun}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {selectedAbsenNama ? `Pegawai: ${selectedAbsenNama}` : "Silakan pilih nama pegawai di atas"}
            </div>
          </div>

          {!selectedAbsenNama ? (
            <div className="p-16 text-center space-y-3">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Belum ada pegawai yang dipilih
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Silakan pilih Nama Pegawai pada dropdown di atas untuk menampilkan lembar daftar hadir bulanan dari DB_ABSENSI.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white text-center">
                    <th rowSpan={2} className="w-16 px-3 py-3 border border-slate-700">NO</th>
                    <th rowSpan={2} className="min-w-[160px] px-3 py-3 border border-slate-700 text-left">TANGGAL</th>
                    <th rowSpan={2} className="w-28 px-3 py-3 border border-slate-700">SHIFT (jika ada)</th>
                    <th colSpan={2} className="px-3 py-1.5 border border-slate-700 bg-slate-800">MASUK</th>
                    <th colSpan={2} className="px-3 py-1.5 border border-slate-700 bg-slate-800">PULANG</th>
                    <th rowSpan={2} className="w-20 px-3 py-3 border border-slate-700">KET</th>
                  </tr>
                  <tr className="bg-slate-800 text-white text-center">
                    <th className="w-24 px-2 py-1.5 border border-slate-700">JAM</th>
                    <th className="w-24 px-2 py-1.5 border border-slate-700">TTD</th>
                    <th className="w-24 px-2 py-1.5 border border-slate-700">JAM</th>
                    <th className="w-24 px-2 py-1.5 border border-slate-700">TTD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {calendarDays.map((d) => (
                    <tr key={d.dateStr} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center font-mono text-slate-500">
                        {d.dayNo}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 font-medium text-slate-900 dark:text-white">
                        {d.label}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center text-slate-600 dark:text-slate-400 font-mono">
                        {d.shift}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {d.jamMasuk}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center text-slate-400">
                        ✓
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center font-mono font-semibold text-sky-700 dark:text-sky-400">
                        {d.jamPulang}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center text-slate-400">
                        ✓
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center font-bold text-slate-700 dark:text-slate-300">
                        {d.ket}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selectedAbsenNama && (
            <div className="p-6 bg-slate-50 dark:bg-[#0b1120] border-t border-slate-200 dark:border-slate-800 space-y-6 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-slate-600 dark:text-slate-400">
                <div className="space-y-1">
                  <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Keterangan:</div>
                  <div>CT : Cuti Tahunan (Alasan Penting)</div>
                  <div>CS : Cuti Sakit</div>
                  <div>CBS : Cuti Bersalin/Melahirkan</div>
                  <div>DP : Dipekerjakan/Ditungaskan</div>
                  <div>DL : Dinas Luar</div>
                  <div>H : Hadir</div>
                </div>
                <div className="space-y-1">
                  <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">&nbsp;</div>
                  <div>FM : Force Majeure</div>
                  <div>T : Terlambat</div>
                  <div>P : Pulang Cepat</div>
                  <div>Off : Libur</div>
                  <div>A : Alpha / Tanpa Keterangan</div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6 text-center">
                <div>
                  <div className="text-slate-500 mb-16">Mengetahui,</div>
                  <div className="font-bold text-slate-900 dark:text-white uppercase">
                    AGUNG PRAMONO, ATD, MT
                  </div>
                  <div className="text-slate-500 font-mono">NIP. 19730605 199503 1 002</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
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
            </div>
            <div className="overflow-x-auto max-h-[64vh]">
              <table className="w-max min-w-full border-collapse text-[11px]">
                <thead className="sticky top-0 z-20 text-white">
                  <tr>
                    <th className="px-3 py-2 bg-slate-900 border border-slate-700 text-center font-semibold">NO</th>
                    <th className="px-3 py-2 bg-slate-900 border border-slate-700 text-left font-semibold">NAMA PRAMUJASA</th>
                    <th className="px-3 py-2 bg-slate-900 border border-slate-700 text-center font-semibold">POOL</th>
                    <th className="px-3 py-2 bg-slate-900 border border-slate-700 text-right font-semibold">TOTAL TUNAI</th>
                    <th className="px-3 py-2 bg-slate-900 border border-slate-700 text-right font-semibold">TOTAL NON-TUNAI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {penjualanPramujasaReport.rows.map((r) => (
                    <tr key={r.nama} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                      <td className="px-3 py-2 border text-center font-mono">{r.no}</td>
                      <td className="px-3 py-2 border font-medium text-slate-900 dark:text-white">{r.nama}</td>
                      <td className="px-3 py-2 border text-center">{r.pool}</td>
                      <td className="px-3 py-2 border text-right font-mono">{fmtNum(r.total_tunai_penumpang)}</td>
                      <td className="px-3 py-2 border text-right font-mono">{fmtNum(r.total_nontunai_penumpang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[64vh]">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-20 bg-slate-900 text-white">
                <tr>
                  {reportData.columns.map((col) => (
                    <th
                      key={col.key}
                      style={{ width: `${col.width}%` }}
                      className="px-3 py-2.5 border border-slate-700 font-semibold text-left whitespace-nowrap"
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                    {reportData.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3 py-2 border border-slate-200 dark:border-slate-800 ${
                          col.align === "right"
                            ? "text-right font-mono"
                            : col.align === "center"
                              ? "text-center"
                              : "text-left"
                        }`}
                      >
                        {col.format === "currency"
                          ? fmtRp(Number(row[col.key] || 0))
                          : col.format === "number"
                            ? fmtNum(Number(row[col.key] || 0))
                            : String(row[col.key] ?? "-")}
                      </td>
                    ))}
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