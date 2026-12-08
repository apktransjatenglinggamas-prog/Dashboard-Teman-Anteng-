import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  History,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
} from "lucide-react";
import type { AdminPageKey, DashboardData, UserSession } from "../types/dashboard";

interface PerubahanTugasPanelProps {
  mode: "form" | "riwayat";
  data: DashboardData;
  user: UserSession;
  startDate: string;
  endDate: string;
  onNavigate?: (page: AdminPageKey) => void;
}

type JenisPenukaran = "Tukar Lambung" | "Tukar Off" | "Tukar Shift";

interface TukarRoleSubmission {
  no_transaksi: string;
  tanggal_pengajuan: string;
  pihak_1_nama: string;
  pihak_1_jabatan: string;
  pihak_2_nama: string;
  pihak_2_jabatan: string;
  jenis_penukaran: JenisPenukaran;
  tgl_asal: string;
  waktu_asal: string;
  lambung_asal: string;
  tgl_pengganti: string;
  waktu_pengganti: string;
  lambung_pengganti: string;
  alasan: string;
  status_persetujuan: string;
  source?: "sheet" | "local";
}

const TUKAR_ROLE_SPREADSHEET_ID = "1vabtLLlYGFbnOvgQpS1XfyAaN-Gci_slr1N2DfPUQ4k";
const DATA_TUKER_ROLE_GID = "1061390221";
const SHEET_DATA_TUKER_ROLE = "DATA_TUKER_ROLE";
const STORAGE_KEY_TUKAR_ROLE = "brt_kor01_data_tuker_role_v1";

const HARI_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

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

function formatHariTanggalId(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const hari = HARI_ID[dt.getDay()] || "";
  const bulan = BULAN_ID[parts[1] - 1] || "";
  return `${hari}, ${parts[2]} ${bulan} ${parts[0]}`;
}

function normalizeIsoDate(raw: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  }
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(s);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  return s.slice(0, 10);
}

function normalizeJenisPenukaran(raw: string): JenisPenukaran {
  const lower = String(raw || "").trim().toLowerCase();
  if (lower.includes("lambung")) return "Tukar Lambung";
  if (lower.includes("off")) return "Tukar Off";
  return "Tukar Shift";
}

function generateNextNoTransaksi(allItems: TukarRoleSubmission[], refDateIso?: string): string {
  const baseDate = (refDateIso && refDateIso.slice(0, 10)) || new Date().toISOString().slice(0, 10);
  const compactDate = baseDate.replace(/-/g, "");
  const prefix = `TR-${compactDate}-`;
  let maxSeq = 0;

  allItems.forEach((item) => {
    const trx = String(item.no_transaksi || "").trim().toUpperCase();
    if (trx.startsWith(prefix)) {
      const numPart = Number(trx.slice(prefix.length).replace(/\D/g, ""));
      if (!isNaN(numPart) && numPart > maxSeq) maxSeq = numPart;
    }
  });

  if (maxSeq === 0) {
    maxSeq = allItems.filter((i) => i.no_transaksi.startsWith(prefix)).length;
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

function formatGvizCell(cell: unknown): string {
  if (!cell || typeof cell !== "object") return "";
  const c = cell as { v?: unknown; f?: unknown };
  if (c.f !== undefined && c.f !== null && String(c.f).trim() !== "") {
    return String(c.f).trim();
  }
  if (c.v === undefined || c.v === null) return "";
  const rawStr = String(c.v).trim();
  const dateMatch = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?\)$/.exec(rawStr);
  if (dateMatch) {
    const y = Number(dateMatch[1]);
    const m = String(Number(dateMatch[2]) + 1).padStart(2, "0");
    const d = String(Number(dateMatch[3])).padStart(2, "0");
    if (dateMatch[4] !== undefined) {
      const hh = String(Number(dateMatch[4])).padStart(2, "0");
      const mm = String(Number(dateMatch[5])).padStart(2, "0");
      return `${y}-${m}-${d} ${hh}:${mm}`;
    }
    return `${y}-${m}-${d}`;
  }
  return rawStr;
}

function pickField(rec: Record<string, string>, candidates: string[]): string {
  for (const key of candidates) {
    if (key in rec && rec[key] !== undefined && String(rec[key]).trim() !== "") {
      return String(rec[key]).trim();
    }
  }
  const normalizedEntries = Object.entries(rec).map(
    ([k, v]) => [k.toLowerCase().replace(/[^a-z0-9]/g, ""), v] as const
  );
  for (const key of candidates) {
    const target = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    const hit = normalizedEntries.find(([nk, v]) => nk === target && String(v || "").trim() !== "");
    if (hit) return String(hit[1]).trim();
  }
  return "";
}

async function fetchDataTukerRoleFromSheet(): Promise<TukarRoleSubmission[]> {
  const url = `https://docs.google.com/spreadsheets/d/${TUKAR_ROLE_SPREADSHEET_ID}/gviz/tq?tqx=out:json&gid=${DATA_TUKER_ROLE_GID}&sheet=${encodeURIComponent(SHEET_DATA_TUKER_ROLE)}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Gagal memuat DATA_TUKER_ROLE (HTTP ${res.status})`);
  }
  const text = await res.text();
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
    throw new Error("Respon Google Sheets DATA_TUKER_ROLE tidak valid.");
  }

  const rawCols = parsed.table.cols || [];
  const rawRows = parsed.table.rows || [];
  if (rawRows.length === 0) return [];

  let headerRowIdx = -1;
  let headers: string[] = [];

  for (let r = 0; r < Math.min(rawRows.length, 6); r++) {
    const cells = (rawRows[r]?.c || []).map((c) => formatGvizCell(c));
    const joined = cells.join(" ").toUpperCase();
    if (joined.includes("NO TRANSAKSI") || joined.includes("PIHAK 1")) {
      headerRowIdx = r;
      headers = cells.map((h, i) => h || rawCols[i]?.label || rawCols[i]?.id || `COL_${i}`);
      break;
    }
  }

  if (headerRowIdx === -1) {
    headers = rawCols.map((c, i) => (c.label || c.id || `COL_${i}`).trim());
  }

  const results: TukarRoleSubmission[] = [];
  for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
    const cells = rawRows[r]?.c || [];
    const rec: Record<string, string> = {};
    let hasValue = false;
    headers.forEach((h, idx) => {
      const val = formatGvizCell(cells[idx]);
      if (val) hasValue = true;
      rec[h || `COL_${idx}`] = val;
    });
    if (!hasValue) continue;

    const noTrx = pickField(rec, ["No Transaksi", "no_transaksi", "COL_0"]);
    const p1Nama = pickField(rec, ["Pihak 1 (Nama)", "pihak_1_nama", "COL_2"]);
    if (!noTrx && !p1Nama) continue;

    results.push({
      no_transaksi: noTrx || `TR-ROW-${r + 1}`,
      tanggal_pengajuan: normalizeIsoDate(pickField(rec, ["Tanggal Pengajuan", "tanggal_pengajuan", "COL_1"])),
      pihak_1_nama: p1Nama,
      pihak_1_jabatan: pickField(rec, ["Pihak 1 (Jabatan)", "pihak_1_jabatan", "COL_3"]) || "PRAMUJASA",
      pihak_2_nama: pickField(rec, ["Pihak 2 (Nama)", "pihak_2_nama", "COL_4"]),
      pihak_2_jabatan: pickField(rec, ["Pihak 2 (Jabatan)", "pihak_2_jabatan", "COL_5"]) || "PRAMUJASA",
      jenis_penukaran: normalizeJenisPenukaran(pickField(rec, ["Jenis Penukaran", "jenis_penukaran", "COL_6"])),
      tgl_asal: normalizeIsoDate(pickField(rec, ["Tgl Asal", "tgl_asal", "COL_7"])),
      waktu_asal: pickField(rec, ["Waktu Asal", "waktu_asal", "COL_8"]),
      lambung_asal: pickField(rec, ["Lambung Asal", "lambung_asal", "COL_9"]),
      tgl_pengganti: normalizeIsoDate(pickField(rec, ["Tgl Pengganti", "tgl_pengganti", "COL_10"])),
      waktu_pengganti: pickField(rec, ["Waktu Pengganti", "waktu_pengganti", "COL_11"]),
      lambung_pengganti: pickField(rec, ["Lambung Pengganti", "lambung_pengganti", "COL_12"]),
      alasan: pickField(rec, ["Alasan", "alasan", "COL_13"]),
      status_persetujuan: pickField(rec, ["Status Persetujuan", "status_persetujuan", "COL_14"]) || "DIAJUKAN",
      source: "sheet",
    });
  }

  return results;
}

function loadLocalSubmissions(): TukarRoleSubmission[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TUKAR_ROLE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalSubmissions(list: TukarRoleSubmission[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_TUKAR_ROLE, JSON.stringify(list));
  } catch {
    // Abaikan jika storage penuh
  }
}

function buildSuratTukarRolePrintHtml(item: TukarRoleSubmission): string {
  const hariTglAsal = formatHariTanggalId(item.tgl_asal) || item.tgl_asal || "-";
  const hariTglPengganti = formatHariTanggalId(item.tgl_pengganti) || item.tgl_pengganti || "-";

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>FORM_TUKER_ROLE (1/2 F4 Potrait 2x) - ${escapeHtml(item.no_transaksi)}</title>
  <style>
    @page {
      size: 165mm 215mm portrait;
      margin: 4.5mm 5.5mm;
    }
    * { box-sizing: border-box; }
    html, body {
      width: 154mm;
      margin: 0 auto;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 11pt;
      line-height: 1.24;
      color: #0f172a;
      background: #ffffff;
    }
    .doc-title {
      text-align: center;
      font-weight: 700;
      font-size: 14pt;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .p-line {
      margin: 4px 0;
    }
    .id-table {
      width: 100%;
      border-collapse: collapse;
      margin: 4px 0 6px 16px;
      font-size: 11.3pt;
    }
    .id-table td {
      padding: 2px 4px;
      vertical-align: top;
    }
    .id-lbl {
      width: 112px;
    }
    .id-sep {
      width: 20px;
      text-align: center;
    }
    .sched-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin: 5px 0;
      font-size: 11pt;
    }
    .sched-table th, .sched-table td {
      border: 1.5px solid #0f172a;
      padding: 4px 6px;
      text-align: center;
      word-break: break-word;
    }
    .sched-table th {
      font-weight: 700;
    }
    .menjadi-line {
      text-align: center;
      font-weight: 700;
      font-size: 11pt;
      margin: 4px 0;
    }
    .alasan-text {
      margin: 4px 0;
      padding-bottom: 4px;
      border-bottom: 1.5px dotted #0f172a;
      min-height: 36px;
      font-size: 10.5pt;
    }
    .sign-top {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-top: 16px;
      text-align: center;
      font-size: 10.5pt;
      page-break-inside: avoid;
    }
    .sign-top td {
      padding: 2px 4px;
      vertical-align: top;
    }
    .sign-space {
      height: 44px;
    }
    .sign-bottom {
      margin-top: 12px;
      text-align: center;
      font-size: 10.5pt;
      page-break-inside: avoid;
    }
    .paper-tag {
      text-align: right;
      font-size: 9.5pt;
      color: #64748b;
      margin-top: 6px;
    }
    @media print {
      @page {
        size: 165mm 215mm portrait;
        margin: 4.5mm 5.5mm;
      }
      html, body {
        width: 154mm;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="doc-title">FORM / TUKAR OFF / TUKAR SHIFT</div>

  <div class="p-line">Dengan hormat,</div>
  <div class="p-line">Saya yang bertanda tangan di bawah ini (Pihak Pertama):</div>

  <table class="id-table">
    <tr>
      <td class="id-lbl">Nama</td>
      <td class="id-sep">:</td>
      <td><strong>${escapeHtml(item.pihak_1_nama || "")}</strong></td>
    </tr>
    <tr>
      <td class="id-lbl">Jabatan</td>
      <td class="id-sep">:</td>
      <td>${escapeHtml(item.pihak_1_jabatan || "")}</td>
    </tr>
  </table>

  <div class="p-line">Bersama ini memohon untuk tukar lambung / tukar off / tukar shift,</div>

  <table class="sched-table">
    <colgroup>
      <col style="width: 44%;" />
      <col style="width: 32%;" />
      <col style="width: 24%;" />
    </colgroup>
    <thead>
      <tr>
        <th>Hari / Tanggal</th>
        <th>Waktu</th>
        <th>Lambung</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${escapeHtml(hariTglAsal)}</td>
        <td>${escapeHtml(item.waktu_asal || "")}</td>
        <td><strong>${escapeHtml(item.lambung_asal || "")}</strong></td>
      </tr>
    </tbody>
  </table>

  <div class="menjadi-line">Menjadi</div>

  <table class="sched-table">
    <colgroup>
      <col style="width: 44%;" />
      <col style="width: 32%;" />
      <col style="width: 24%;" />
    </colgroup>
    <thead>
      <tr>
        <th>Hari / Tanggal</th>
        <th>Waktu</th>
        <th>Lambung</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${escapeHtml(hariTglPengganti)}</td>
        <td>${escapeHtml(item.waktu_pengganti || "")}</td>
        <td><strong>${escapeHtml(item.lambung_pengganti || "")}</strong></td>
      </tr>
    </tbody>
  </table>

  <div class="p-line" style="margin-top: 6px;">Dengan rekan kerja saya (Pihak Kedua):</div>

  <table class="id-table">
    <tr>
      <td class="id-lbl">Nama</td>
      <td class="id-sep">:</td>
      <td><strong>${escapeHtml(item.pihak_2_nama || "")}</strong></td>
    </tr>
    <tr>
      <td class="id-lbl">Jabatan</td>
      <td class="id-sep">:</td>
      <td>${escapeHtml(item.pihak_2_jabatan || "")}</td>
    </tr>
  </table>

  <div class="p-line">Adapun alasan saya tukar lambung / tukar off / tukar shift adalah:</div>
  <div class="alasan-text">${escapeHtml(item.alasan || "........................................................................................................................")}</div>

  <div class="p-line">
    Demikian saya sampaikan surat pengajuan permohonan perubahan jam kerja, atas perhatian dan pengertiannya saya ucapkan terima kasih.
  </div>

  <table class="sign-top">
    <tr>
      <td>Pihak pertama</td>
      <td>Pihak kedua</td>
      <td>Admin kasir/kantor</td>
    </tr>
    <tr>
      <td class="sign-space"></td>
      <td class="sign-space"></td>
      <td class="sign-space"></td>
    </tr>
    <tr>
      <td>( ${escapeHtml(item.pihak_1_nama || "                        ")} )</td>
      <td>( ${escapeHtml(item.pihak_2_nama || "                        ")} )</td>
      <td>(                         )</td>
    </tr>
  </table>

  <div class="sign-bottom">
    <div>Menyetujui,</div>
    <div>Koordinator Layanan</div>
    <div class="sign-space"></div>
    <div>(                                      )</div>
  </div>

  <div class="paper-tag">1/2 F4 Paper Size (Portrait 2x) · ${escapeHtml(item.no_transaksi)}</div>
</body>
</html>`;
}

function buildSuratTukarRoleExcelBlob(item: TukarRoleSubmission): Blob {
  const hariTglAsal = formatHariTanggalId(item.tgl_asal) || item.tgl_asal || "";
  const hariTglPengganti = formatHariTanggalId(item.tgl_pengganti) || item.tgl_pengganti || "";

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="18" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="TitleBold">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="20" ss:Bold="1"/>
    </Style>
    <Style ss:ID="CenterBold">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="18" ss:Bold="1"/>
    </Style>
    <Style ss:ID="Center">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="18"/>
    </Style>
    <Style ss:ID="TblHead">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="18" ss:Bold="1"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
      </Borders>
    </Style>
    <Style ss:ID="TblCell">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Arial" ss:Size="18"/>
      <Borders>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
      </Borders>
    </Style>
  </Styles>
  <Worksheet ss:Name="FORM_TUKER_ROLE">
    <Table>
      <Column ss:Width="260"/>
      <Column ss:Width="190"/>
      <Column ss:Width="160"/>
      <Row ss:Height="28">
        <Cell ss:MergeAcross="2" ss:StyleID="TitleBold"><Data ss:Type="String">FORM / TUKAR OFF / TUKAR SHIFT</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2"><Data ss:Type="String">Dengan hormat,</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2"><Data ss:Type="String">Saya yang bertanda tangan di bawah ini (Pihak Pertama):</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell><Data ss:Type="String">Nama :</Data></Cell>
        <Cell ss:MergeAcross="1"><Data ss:Type="String">${escapeXml(item.pihak_1_nama)}</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell><Data ss:Type="String">Jabatan :</Data></Cell>
        <Cell ss:MergeAcross="1"><Data ss:Type="String">${escapeXml(item.pihak_1_jabatan)}</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2"><Data ss:Type="String">Bersama ini memohon untuk tukar lambung / tukar off / tukar shift,</Data></Cell>
      </Row>
      <Row ss:Height="26">
        <Cell ss:StyleID="TblHead"><Data ss:Type="String">Hari / Tanggal</Data></Cell>
        <Cell ss:StyleID="TblHead"><Data ss:Type="String">Waktu</Data></Cell>
        <Cell ss:StyleID="TblHead"><Data ss:Type="String">Lambung</Data></Cell>
      </Row>
      <Row ss:Height="26">
        <Cell ss:StyleID="TblCell"><Data ss:Type="String">${escapeXml(hariTglAsal)}</Data></Cell>
        <Cell ss:StyleID="TblCell"><Data ss:Type="String">${escapeXml(item.waktu_asal)}</Data></Cell>
        <Cell ss:StyleID="TblCell"><Data ss:Type="String">${escapeXml(item.lambung_asal)}</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2" ss:StyleID="CenterBold"><Data ss:Type="String">Menjadi</Data></Cell>
      </Row>
      <Row ss:Height="26">
        <Cell ss:StyleID="TblHead"><Data ss:Type="String">Hari / Tanggal</Data></Cell>
        <Cell ss:StyleID="TblHead"><Data ss:Type="String">Waktu</Data></Cell>
        <Cell ss:StyleID="TblHead"><Data ss:Type="String">Lambung</Data></Cell>
      </Row>
      <Row ss:Height="26">
        <Cell ss:StyleID="TblCell"><Data ss:Type="String">${escapeXml(hariTglPengganti)}</Data></Cell>
        <Cell ss:StyleID="TblCell"><Data ss:Type="String">${escapeXml(item.waktu_pengganti)}</Data></Cell>
        <Cell ss:StyleID="TblCell"><Data ss:Type="String">${escapeXml(item.lambung_pengganti)}</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2"><Data ss:Type="String">Dengan rekan kerja saya (Pihak Kedua):</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell><Data ss:Type="String">Nama :</Data></Cell>
        <Cell ss:MergeAcross="1"><Data ss:Type="String">${escapeXml(item.pihak_2_nama)}</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell><Data ss:Type="String">Jabatan :</Data></Cell>
        <Cell ss:MergeAcross="1"><Data ss:Type="String">${escapeXml(item.pihak_2_jabatan)}</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2"><Data ss:Type="String">Adapun alasan saya tukar lambung / tukar off / tukar shift adalah:</Data></Cell>
      </Row>
      <Row ss:Height="26">
        <Cell ss:MergeAcross="2"><Data ss:Type="String">${escapeXml(item.alasan)}</Data></Cell>
      </Row>
      <Row ss:Height="32">
        <Cell ss:MergeAcross="2"><Data ss:Type="String">Demikian saya sampaikan surat pengajuan permohonan perubahan jam kerja, atas perhatian dan pengertiannya saya ucapkan terima kasih.</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:StyleID="Center"><Data ss:Type="String">Pihak pertama</Data></Cell>
        <Cell ss:StyleID="Center"><Data ss:Type="String">Pihak kedua</Data></Cell>
        <Cell ss:StyleID="Center"><Data ss:Type="String">Admin kasir/kantor</Data></Cell>
      </Row>
      <Row ss:Height="44"/>
      <Row ss:Height="24">
        <Cell ss:StyleID="Center"><Data ss:Type="String">( ${escapeXml(item.pihak_1_nama || "                        ")} )</Data></Cell>
        <Cell ss:StyleID="Center"><Data ss:Type="String">( ${escapeXml(item.pihak_2_nama || "                        ")} )</Data></Cell>
        <Cell ss:StyleID="Center"><Data ss:Type="String">(                         )</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2" ss:StyleID="Center"><Data ss:Type="String">Menyetujui,</Data></Cell>
      </Row>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2" ss:StyleID="Center"><Data ss:Type="String">Koordinator Layanan</Data></Cell>
      </Row>
      <Row ss:Height="44"/>
      <Row ss:Height="24">
        <Cell ss:MergeAcross="2" ss:StyleID="Center"><Data ss:Type="String">(                                      )</Data></Cell>
      </Row>
    </Table>
  </Worksheet>
</Workbook>`;

  return new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8;" });
}

function triggerPrintSurat(html: string): void {
  try {
    const printWin = window.open("", "_blank", "width=760,height=920");
    if (printWin && printWin.document) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => {
        try {
          printWin.print();
        } catch {
          // Biarkan tab tetap terbuka untuk Ctrl+P
        }
      }, 250);
      return;
    }
  } catch {
    // Fallback
  }
  window.print();
}

export function PerubahanTugasPanel({
  mode,
  data,
  user,
  startDate,
  onNavigate,
}: PerubahanTugasPanelProps) {
  const defaultDate = startDate || new Date().toISOString().slice(0, 10);

  const [sheetSubmissions, setSheetSubmissions] = useState<TukarRoleSubmission[]>([]);
  const [localSubmissions, setLocalSubmissions] = useState<TukarRoleSubmission[]>(() =>
    loadLocalSubmissions()
  );
  const [isFetchingSheet, setIsFetchingSheet] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>("");
  const [selectedTrxPreset, setSelectedTrxPreset] = useState<string>("");

  const mergedSubmissions = useMemo<TukarRoleSubmission[]>(() => {
    const byTrx = new Map<string, TukarRoleSubmission>();
    sheetSubmissions.forEach((item) => {
      byTrx.set(item.no_transaksi.toUpperCase(), item);
    });
    localSubmissions.forEach((item) => {
      const k = item.no_transaksi.toUpperCase();
      if (!byTrx.has(k)) {
        byTrx.set(k, item);
      }
    });
    return Array.from(byTrx.values());
  }, [localSubmissions, sheetSubmissions]);

  const [noTransaksi, setNoTransaksi] = useState<string>(() =>
    generateNextNoTransaksi(loadLocalSubmissions(), defaultDate)
  );
  const [tanggalPengajuan, setTanggalPengajuan] = useState<string>(defaultDate);

  const [pihak1Nama, setPihak1Nama] = useState<string>("");
  const [pihak1Jabatan, setPihak1Jabatan] = useState<string>("PRAMUJASA");
  const [pihak2Nama, setPihak2Nama] = useState<string>("");
  const [pihak2Jabatan, setPihak2Jabatan] = useState<string>("PRAMUJASA");
  const [jenisPenukaran, setJenisPenukaran] = useState<JenisPenukaran>("Tukar Shift");

  const [tglAsal, setTglAsal] = useState<string>(defaultDate);
  const [waktuAsal, setWaktuAsal] = useState<string>("05:00 - 13:00");
  const [lambungAsal, setLambungAsal] = useState<string>("LB01");

  const [tglPengganti, setTglPengganti] = useState<string>(defaultDate);
  const [waktuPengganti, setWaktuPengganti] = useState<string>("13:00 - 21:00");
  const [lambungPengganti, setLambungPengganti] = useState<string>("LB02");

  const [alasan, setAlasan] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  const applyRecordToForm = useCallback((rec: TukarRoleSubmission) => {
    setNoTransaksi(rec.no_transaksi);
    setTanggalPengajuan(rec.tanggal_pengajuan || defaultDate);
    setPihak1Nama(rec.pihak_1_nama || "");
    setPihak1Jabatan(rec.pihak_1_jabatan || "PRAMUJASA");
    setPihak2Nama(rec.pihak_2_nama || "");
    setPihak2Jabatan(rec.pihak_2_jabatan || "PRAMUJASA");
    setJenisPenukaran(rec.jenis_penukaran || "Tukar Shift");
    setTglAsal(rec.tgl_asal || defaultDate);
    setWaktuAsal(rec.waktu_asal || "");
    setLambungAsal(rec.lambung_asal || "");
    setTglPengganti(rec.tgl_pengganti || defaultDate);
    setWaktuPengganti(rec.waktu_pengganti || "");
    setLambungPengganti(rec.lambung_pengganti || "");
    setAlasan(rec.alasan || "");
  }, [defaultDate]);

  const syncDataTukerRole = useCallback(async (showToast = false) => {
    setIsFetchingSheet(true);
    try {
      const rows = await fetchDataTukerRoleFromSheet();
      setSheetSubmissions(rows);
      const timeStr = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setLastSyncLabel(timeStr);

      if (!selectedTrxPreset) {
        const combined = [...rows, ...loadLocalSubmissions()];
        setNoTransaksi(generateNextNoTransaksi(combined, defaultDate));
      }

      if (showToast) {
        setNotice(`Berhasil menarik ${rows.length} baris dari sheet DATA_TUKER_ROLE (${timeStr}).`);
      }
    } catch {
      if (showToast) {
        setNotice(
          "Gagal menarik data langsung dari DATA_TUKER_ROLE. Pastikan akses sharing spreadsheet aktif."
        );
      }
    } finally {
      setIsFetchingSheet(false);
    }
  }, [defaultDate, selectedTrxPreset]);

  useEffect(() => {
    void syncDataTukerRole(false);
  }, [syncDataTukerRole]);

  const officerOptions = useMemo(() => {
    const map = new Map<string, string>();
    data.master_petugas?.pramujasa?.forEach((p) => {
      if (p.nama) map.set(p.nama.trim(), "PRAMUJASA");
    });
    data.master_petugas?.timer?.forEach((p) => {
      if (p.nama) map.set(p.nama.trim(), "TIMER");
    });
    data.master_petugas?.ppa?.forEach((p) => {
      if (p.nama) map.set(p.nama.trim(), "PPA");
    });
    mergedSubmissions.forEach((s) => {
      if (s.pihak_1_nama && !map.has(s.pihak_1_nama.trim())) {
        map.set(s.pihak_1_nama.trim(), s.pihak_1_jabatan || "PRAMUJASA");
      }
      if (s.pihak_2_nama && !map.has(s.pihak_2_nama.trim())) {
        map.set(s.pihak_2_nama.trim(), s.pihak_2_jabatan || "PRAMUJASA");
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], "id-ID"));
  }, [data.master_petugas, mergedSubmissions]);

  const currentDraft: TukarRoleSubmission = {
    no_transaksi: noTransaksi,
    tanggal_pengajuan: tanggalPengajuan,
    pihak_1_nama: pihak1Nama,
    pihak_1_jabatan: pihak1Jabatan,
    pihak_2_nama: pihak2Nama,
    pihak_2_jabatan: pihak2Jabatan,
    jenis_penukaran: jenisPenukaran,
    tgl_asal: tglAsal,
    waktu_asal: waktuAsal,
    lambung_asal: lambungAsal,
    tgl_pengganti: tglPengganti,
    waktu_pengganti: waktuPengganti,
    lambung_pengganti: lambungPengganti,
    alasan,
    status_persetujuan: "DIAJUKAN",
    source: "local",
  };

  function handleResetForm() {
    setSelectedTrxPreset("");
    setTanggalPengajuan(defaultDate);
    setPihak1Nama("");
    setPihak1Jabatan("PRAMUJASA");
    setPihak2Nama("");
    setPihak2Jabatan("PRAMUJASA");
    setJenisPenukaran("Tukar Shift");
    setTglAsal(defaultDate);
    setWaktuAsal("05:00 - 13:00");
    setLambungAsal("LB01");
    setTglPengganti(defaultDate);
    setWaktuPengganti("13:00 - 21:00");
    setLambungPengganti("LB02");
    setAlasan("");
    setNotice("");
    setNoTransaksi(generateNextNoTransaksi(mergedSubmissions, defaultDate));
  }

  function handleSimpanPengajuan() {
    if (!pihak1Nama.trim() || !pihak2Nama.trim()) {
      setNotice("Mohon lengkapi Nama Pihak Pertama dan Nama Pihak Kedua terlebih dahulu.");
      return;
    }
    if (!alasan.trim()) {
      setNotice("Mohon isi alasan tukar lambung / tukar off / tukar shift.");
      return;
    }
    const nextLocal = [
      currentDraft,
      ...localSubmissions.filter(
        (x) => x.no_transaksi.toUpperCase() !== currentDraft.no_transaksi.toUpperCase()
      ),
    ];
    setLocalSubmissions(nextLocal);
    saveLocalSubmissions(nextLocal);
    const combinedAfter = [...sheetSubmissions, ...nextLocal];
    setSelectedTrxPreset("");
    setNoTransaksi(generateNextNoTransaksi(combinedAfter, defaultDate));
    setNotice(`Pengajuan ${currentDraft.no_transaksi} berhasil disimpan ke riwayat DATA_TUKER_ROLE.`);
  }

  function handleExportExcel(item: TukarRoleSubmission) {
    const blob = buildSuratTukarRoleExcelBlob(item);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FORM_TUKER_ROLE_1_2_F4_POTRAIT_2X_${item.no_transaksi}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  if (mode === "riwayat") {
    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Riwayat Pengajuan Perubahan Tugas (DATA_TUKER_ROLE)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Sumber: Spreadsheet TUKAR_ROLE · Sheet DATA_TUKER_ROLE · Format FORM_TUKER_ROLE (1/2 F4 Potrait 2x)
              {lastSyncLabel ? ` · Sinkron: ${lastSyncLabel}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void syncDataTukerRole(true)}
              disabled={isFetchingSheet}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetchingSheet ? "animate-spin" : ""}`} />
              <span>{isFetchingSheet ? "Menarik..." : "Refresh DATA_TUKER_ROLE"}</span>
            </button>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("perubahan-tugas-form")}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                + Buat Pengajuan Baru
              </button>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          {mergedSubmissions.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada riwayat pengajuan tukar role pada DATA_TUKER_ROLE.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">No Transaksi</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">Tgl Pengajuan</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">Pihak 1</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">Pihak 2</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">Jenis</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">Jadwal Asal</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">Menjadi</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-left">Alasan</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-center">Status</th>
                    <th className="px-3 py-2.5 border border-slate-700 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {mergedSubmissions.map((item) => (
                    <tr key={item.no_transaksi} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 font-mono font-semibold">
                        {item.no_transaksi}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800">
                        {item.tanggal_pengajuan}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800">
                        <div className="font-semibold text-slate-900 dark:text-white">{item.pihak_1_nama}</div>
                        <div className="text-[11px] text-slate-500">{item.pihak_1_jabatan}</div>
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800">
                        <div className="font-semibold text-slate-900 dark:text-white">{item.pihak_2_nama}</div>
                        <div className="text-[11px] text-slate-500">{item.pihak_2_jabatan}</div>
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 font-semibold">
                        {item.jenis_penukaran}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800">
                        {item.tgl_asal} · {item.waktu_asal} ({item.lambung_asal})
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800">
                        {item.tgl_pengganti} · {item.waktu_pengganti} ({item.lambung_pengganti})
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800">
                        {item.alasan || "-"}
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300">
                          {item.status_persetujuan}
                        </span>
                      </td>
                      <td className="px-3 py-2 border border-slate-200 dark:border-slate-800 text-center space-x-1.5 whitespace-nowrap">
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTrxPreset(item.no_transaksi);
                              applyRecordToForm(item);
                              onNavigate("perubahan-tugas-form");
                            }}
                            className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded text-[11px] font-semibold cursor-pointer"
                          >
                            Buka Form
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => triggerPrintSurat(buildSuratTukarRolePrintHtml(item))}
                          className="px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded text-[11px] font-semibold cursor-pointer"
                        >
                          Cetak
                        </button>
                      </td>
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

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetForm}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Form</span>
          </button>

          <button
            type="button"
            onClick={() => void syncDataTukerRole(true)}
            disabled={isFetchingSheet}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingSheet ? "animate-spin" : ""}`} />
            <span>{isFetchingSheet ? "Menarik Data..." : "Tarik DATA_TUKER_ROLE"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExportExcel(currentDraft)}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel (.xls)</span>
          </button>

          <button
            type="button"
            onClick={() => triggerPrintSurat(buildSuratTukarRolePrintHtml(currentDraft))}
            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Ekspor PDF / Cetak (1/2 F4 Potrait 2x)</span>
          </button>

          <button
            type="button"
            onClick={handleSimpanPengajuan}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Simpan Pengajuan</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl text-xs font-medium bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="space-y-6">
        {/* BAGIAN ATAS: INPUT DATA FORM_TUKER_ROLE */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                INPUT DATA FORM_TUKER_ROLE
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Pengajuan Tukar Lambung / Off / Shift
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-1 p-3 rounded-xl bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/25 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-sky-800 dark:text-sky-300">
                    Ambil Data dari DATA_TUKER_ROLE ({sheetSubmissions.length})
                  </label>
                  {lastSyncLabel && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Update: {lastSyncLabel}
                    </span>
                  )}
                </div>
                <select
                  value={selectedTrxPreset}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedTrxPreset(val);
                    if (!val) {
                      handleResetForm();
                      return;
                    }
                    const hit = mergedSubmissions.find((s) => s.no_transaksi === val);
                    if (hit) {
                      applyRecordToForm(hit);
                      setNotice(`Data ${hit.no_transaksi} (${hit.pihak_1_nama}) dimuat ke form.`);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs border border-sky-300 dark:border-sky-700/60 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white font-medium cursor-pointer"
                >
                  <option value="">-- Buat Pengajuan Baru ({noTransaksi}) --</option>
                  {mergedSubmissions.map((item) => (
                    <option key={item.no_transaksi} value={item.no_transaksi}>
                      {item.no_transaksi} · {item.pihak_1_nama} ⇄ {item.pihak_2_nama} ({item.jenis_penukaran})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  No Transaksi
                </label>
                <input
                  type="text"
                  value={noTransaksi}
                  readOnly
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-[#0b1120] text-slate-700 dark:text-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Jenis Permohonan
                </label>
                <select
                  value={jenisPenukaran}
                  onChange={(e) => setJenisPenukaran(e.target.value as JenisPenukaran)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="Tukar Lambung">Tukar Lambung</option>
                  <option value="Tukar Off">Tukar Off</option>
                  <option value="Tukar Shift">Tukar Shift</option>
                </select>
              </div>
            </div>

            <datalist id="officer-list-tuker-role">
              {officerOptions.map(([nama]) => (
                <option key={nama} value={nama} />
              ))}
            </datalist>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Pihak Pertama (Pemohon)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">Nama</label>
                    <input
                      type="text"
                      list="officer-list-tuker-role"
                      value={pihak1Nama}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPihak1Nama(val);
                        const found = officerOptions.find(
                          ([n]) => n.toLowerCase() === val.trim().toLowerCase()
                        );
                        if (found) setPihak1Jabatan(found[1]);
                      }}
                      placeholder="Nama Pihak Pertama..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Jabatan</label>
                    <input
                      type="text"
                      value={pihak1Jabatan}
                      onChange={(e) => setPihak1Jabatan(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Rekan Kerja (Pihak Kedua)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">Nama</label>
                    <input
                      type="text"
                      list="officer-list-tuker-role"
                      value={pihak2Nama}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPihak2Nama(val);
                        const found = officerOptions.find(
                          ([n]) => n.toLowerCase() === val.trim().toLowerCase()
                        );
                        if (found) setPihak2Jabatan(found[1]);
                      }}
                      placeholder="Nama Pihak Kedua..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Jabatan</label>
                    <input
                      type="text"
                      value={pihak2Jabatan}
                      onChange={(e) => setPihak2Jabatan(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Jadwal Semula
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Hari / Tanggal</label>
                  <input
                    type="date"
                    value={tglAsal}
                    onChange={(e) => setTglAsal(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Waktu</label>
                  <input
                    type="text"
                    value={waktuAsal}
                    onChange={(e) => setWaktuAsal(e.target.value)}
                    placeholder="05:00 - 13:00"
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Lambung</label>
                  <input
                    type="text"
                    value={lambungAsal}
                    onChange={(e) => setLambungAsal(e.target.value)}
                    placeholder="LB01"
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="text-center text-xs font-bold text-sky-600 dark:text-sky-400 pt-1">
                Menjadi
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Hari / Tanggal</label>
                  <input
                    type="date"
                    value={tglPengganti}
                    onChange={(e) => setTglPengganti(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Waktu</label>
                  <input
                    type="text"
                    value={waktuPengganti}
                    onChange={(e) => setWaktuPengganti(e.target.value)}
                    placeholder="13:00 - 21:00"
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Lambung</label>
                  <input
                    type="text"
                    value={lambungPengganti}
                    onChange={(e) => setLambungPengganti(e.target.value)}
                    placeholder="LB02"
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Alasan {jenisPenukaran.toLowerCase()}
              </label>
              <textarea
                rows={2}
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="Tuliskan alasan tukar lambung / tukar off / tukar shift..."
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Petugas: {user.nama || user.username}</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">1/2 F4 Potrait (2x)</span>
          </div>
        </div>

        {/* BAGIAN BAWAH: PRATINJAU SURAT RESMI FORMAT FORM_TUKER_ROLE (1/2 F4 POTRAIT 2X) */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  PRATINJAU SURAT RESMI (FORM_TUKER_ROLE)
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                  Format FORM_TUKER_ROLE · 1/2 F4 Potrait (Ukuran 2x)
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {noTransaksi}
              </span>
            </div>

            <div className="max-w-[820px] mx-auto w-full bg-white text-slate-900 border-2 border-slate-300 rounded-xl p-7 sm:p-8 shadow-xs space-y-4 text-[22px] leading-relaxed">
              <div className="text-center font-bold text-2xl uppercase text-slate-900 pb-2">
                FORM / TUKAR OFF / TUKAR SHIFT
              </div>

              <div className="space-y-1">
                <div>Dengan hormat,</div>
                <div>Saya yang bertanda tangan di bawah ini (Pihak Pertama):</div>
              </div>

              <div className="pl-6 space-y-1">
                <div className="flex">
                  <span className="w-32">Nama</span>
                  <span className="w-5">:</span>
                  <span className="font-semibold">{pihak1Nama || ""}</span>
                </div>
                <div className="flex">
                  <span className="w-32">Jabatan</span>
                  <span className="w-5">:</span>
                  <span>{pihak1Jabatan || ""}</span>
                </div>
              </div>

              <div>
                Bersama ini memohon untuk tukar lambung / tukar off / tukar shift,
              </div>

              <table className="w-full border-collapse text-center text-[21px]">
                <thead>
                  <tr>
                    <th className="border-2 border-slate-500 px-3 py-2 font-bold">Hari / Tanggal</th>
                    <th className="border-2 border-slate-500 px-3 py-2 font-bold">Waktu</th>
                    <th className="border-2 border-slate-500 px-3 py-2 font-bold">Lambung</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border-2 border-slate-500 px-3 py-2">
                      {formatHariTanggalId(tglAsal) || tglAsal || ""}
                    </td>
                    <td className="border-2 border-slate-500 px-3 py-2 font-mono">
                      {waktuAsal || ""}
                    </td>
                    <td className="border-2 border-slate-500 px-3 py-2 font-bold">
                      {lambungAsal || ""}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="text-center font-bold text-[22px]">
                Menjadi
              </div>

              <table className="w-full border-collapse text-center text-[21px]">
                <thead>
                  <tr>
                    <th className="border-2 border-slate-500 px-3 py-2 font-bold">Hari / Tanggal</th>
                    <th className="border-2 border-slate-500 px-3 py-2 font-bold">Waktu</th>
                    <th className="border-2 border-slate-500 px-3 py-2 font-bold">Lambung</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border-2 border-slate-500 px-3 py-2">
                      {formatHariTanggalId(tglPengganti) || tglPengganti || ""}
                    </td>
                    <td className="border-2 border-slate-500 px-3 py-2 font-mono">
                      {waktuPengganti || ""}
                    </td>
                    <td className="border-2 border-slate-500 px-3 py-2 font-bold">
                      {lambungPengganti || ""}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div>Dengan rekan kerja saya (Pihak Kedua):</div>

              <div className="pl-6 space-y-1">
                <div className="flex">
                  <span className="w-32">Nama</span>
                  <span className="w-5">:</span>
                  <span className="font-semibold">{pihak2Nama || ""}</span>
                </div>
                <div className="flex">
                  <span className="w-32">Jabatan</span>
                  <span className="w-5">:</span>
                  <span>{pihak2Jabatan || ""}</span>
                </div>
              </div>

              <div className="space-y-1">
                <div>Adapun alasan saya tukar lambung / tukar off / tukar shift adalah:</div>
                <div className="border-b-2 border-dotted border-slate-400 py-1 min-h-[36px] text-slate-900">
                  {alasan.trim() || "........................................................................................................................"}
                </div>
              </div>

              <p className="pt-1">
                Demikian saya sampaikan surat pengajuan permohonan perubahan jam kerja, atas perhatian dan pengertiannya saya ucapkan terima kasih.
              </p>

              <div className="pt-4 space-y-6 text-center text-[20px]">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div>Pihak pertama</div>
                    <div className="h-14" />
                    <div>( {pihak1Nama || "............"} )</div>
                  </div>
                  <div>
                    <div>Pihak kedua</div>
                    <div className="h-14" />
                    <div>( {pihak2Nama || "............"} )</div>
                  </div>
                  <div>
                    <div>Admin kasir/kantor</div>
                    <div className="h-14" />
                    <div>( ............ )</div>
                  </div>
                </div>

                <div>
                  <div>Menyetujui,</div>
                  <div>Koordinator Layanan</div>
                  <div className="h-14" />
                  <div>( ........................ )</div>
                </div>
              </div>

              <div className="text-right text-sm text-slate-500 pt-2">
                1/2 F4 Paper Size (Portrait 2x)
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={() => triggerPrintSurat(buildSuratTukarRolePrintHtml(currentDraft))}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Lembar Surat Permohonan (1/2 F4 Potrait 2x)</span>
            </button>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("perubahan-tugas-riwayat")}
                className="w-full py-2.5 bg-sky-900/40 hover:bg-sky-900/60 text-sky-300 border border-sky-700/40 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <History className="w-4 h-4" />
                <span>Buka Riwayat Pengajuan ({mergedSubmissions.length})</span>
              </button>
            )}

            <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              Dibuat Oleh {user.nama || user.username}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}