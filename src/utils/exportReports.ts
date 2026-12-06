import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type ExportCellFormat = "text" | "number" | "currency";

export interface ExportColumnDef<T> {
  key: keyof T & string;
  header: string;
  width?: number;
  align?: "left" | "center" | "right";
  format?: ExportCellFormat;
  includeInTotal?: boolean;
}

export interface ExportReportOptions<T> {
  title: string;
  subtitle: string;
  fileName: string;
  sheetName?: string;
  periodLabel: string;
  exportedBy?: string;
  columns: ExportColumnDef<T>[];
  rows: T[];
  orientation?: "portrait" | "landscape";
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatNumberId(val: number): string {
  return new Intl.NumberFormat("id-ID").format(Math.round(val));
}

function formatCurrencyId(val: number): string {
  return "Rp " + new Intl.NumberFormat("id-ID").format(Math.round(val));
}

export async function exportReportToExcel<T extends Record<string, unknown>>(
  options: ExportReportOptions<T>
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = options.exportedBy || "Dashboard Teman Anteng";
  workbook.created = new Date();

  const safeSheetName = (options.sheetName || "Laporan")
    .replace(/[\\/*?:[\]]/g, "")
    .slice(0, 31) || "Laporan";
  const worksheet = workbook.addWorksheet(safeSheetName);

  const colCount = Math.max(1, options.columns.length);

  // Title block
  worksheet.mergeCells(1, 1, 1, colCount);
  const titleCell = worksheet.getCell(1, 1);
  titleCell.value = options.title.toUpperCase();
  titleCell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF0F172A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  worksheet.getRow(1).height = 22;

  worksheet.mergeCells(2, 1, 2, colCount);
  const subCell = worksheet.getCell(2, 1);
  subCell.value = `${options.subtitle} | Periode: ${options.periodLabel}`;
  subCell.font = { name: "Calibri", size: 10, color: { argb: "FF475569" } };
  subCell.alignment = { vertical: "middle", horizontal: "left" };
  worksheet.getRow(2).height = 18;

  if (options.exportedBy) {
    worksheet.mergeCells(3, 1, 3, colCount);
    const metaCell = worksheet.getCell(3, 1);
    metaCell.value = `Ditarik oleh: ${options.exportedBy} · ${new Date().toLocaleString("id-ID")}`;
    metaCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF64748B" } };
    worksheet.getRow(3).height = 16;
  }

  const headerRowIdx = options.exportedBy ? 5 : 4;
  const headerRow = worksheet.getRow(headerRowIdx);
  headerRow.height = 24;

  options.columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.align || (col.format === "number" || col.format === "currency" ? "right" : "left"),
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  // Data rows
  const totals: Record<string, number> = {};
  options.columns.forEach((col) => {
    if (col.includeInTotal) totals[col.key] = 0;
  });

  options.rows.forEach((row, rIdx) => {
    const excelRow = worksheet.getRow(headerRowIdx + 1 + rIdx);
    excelRow.height = 20;
    const zebra = rIdx % 2 === 1;

    options.columns.forEach((col, cIdx) => {
      const cell = excelRow.getCell(cIdx + 1);
      const rawVal = row[col.key];

      if (col.format === "number" || col.format === "currency") {
        const num = typeof rawVal === "number" ? rawVal : Number(rawVal ?? 0) || 0;
        cell.value = num;
        cell.numFmt = col.format === "currency" ? '"Rp "#,##0' : "#,##0";
        if (col.includeInTotal) {
          totals[col.key] = (totals[col.key] || 0) + num;
        }
      } else {
        cell.value = rawVal === null || rawVal === undefined || rawVal === "" ? "-" : String(rawVal);
      }

      cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
      if (zebra) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8FAFC" },
        };
      }
      cell.alignment = {
        vertical: "middle",
        horizontal: col.align || (col.format === "number" || col.format === "currency" ? "right" : "left"),
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });
  });

  // Total row if any column has includeInTotal
  const hasAnyTotal = options.columns.some((c) => c.includeInTotal);
  if (hasAnyTotal && options.rows.length > 0) {
    const totalRowIdx = headerRowIdx + 1 + options.rows.length;
    const totalRow = worksheet.getRow(totalRowIdx);
    totalRow.height = 22;

    options.columns.forEach((col, cIdx) => {
      const cell = totalRow.getCell(cIdx + 1);
      if (cIdx === 0 && !col.includeInTotal) {
        cell.value = "TOTAL";
      } else if (col.includeInTotal) {
        cell.value = totals[col.key] || 0;
        cell.numFmt = col.format === "currency" ? '"Rp "#,##0' : "#,##0";
      } else {
        cell.value = "";
      }
      cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE2E8F0" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: col.align || (col.format === "number" || col.format === "currency" ? "right" : "left"),
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF94A3B8" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "medium", color: { argb: "FF64748B" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
    });
  }

  // Column widths
  options.columns.forEach((col, idx) => {
    const column = worksheet.getColumn(idx + 1);
    if (col.width) {
      column.width = col.width;
    } else {
      let maxLen = col.header.length;
      for (const r of options.rows.slice(0, 200)) {
        const valStr = String(r[col.key] ?? "");
        if (valStr.length > maxLen) maxLen = valStr.length;
      }
      column.width = Math.min(44, Math.max(11, maxLen + 4));
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(blob, options.fileName.endsWith(".xlsx") ? options.fileName : `${options.fileName}.xlsx`);
}

export function exportReportToPdf<T extends Record<string, unknown>>(
  options: ExportReportOptions<T>
): void {
  const orientation = options.orientation || (options.columns.length > 7 ? "landscape" : "portrait");
  const doc = new jsPDF({
    orientation,
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(options.title.toUpperCase(), 36, 38);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`${options.subtitle} · Periode: ${options.periodLabel}`, 36, 54);
  if (options.exportedBy) {
    doc.text(
      `Ditarik oleh: ${options.exportedBy} · ${new Date().toLocaleString("id-ID")}`,
      36,
      67
    );
  }

  const totals: Record<string, number> = {};
  options.columns.forEach((col) => {
    if (col.includeInTotal) totals[col.key] = 0;
  });

  const bodyRows = options.rows.map((row) =>
    options.columns.map((col) => {
      const rawVal = row[col.key];
      if (col.format === "number" || col.format === "currency") {
        const num = typeof rawVal === "number" ? rawVal : Number(rawVal ?? 0) || 0;
        if (col.includeInTotal) totals[col.key] = (totals[col.key] || 0) + num;
        return col.format === "currency" ? formatCurrencyId(num) : formatNumberId(num);
      }
      return rawVal === null || rawVal === undefined || rawVal === "" ? "-" : String(rawVal);
    })
  );

  const hasAnyTotal = options.columns.some((c) => c.includeInTotal);
  const footRows =
    hasAnyTotal && options.rows.length > 0
      ? [
          options.columns.map((col, idx) => {
            if (idx === 0 && !col.includeInTotal) return "TOTAL";
            if (col.includeInTotal) {
              const t = totals[col.key] || 0;
              return col.format === "currency" ? formatCurrencyId(t) : formatNumberId(t);
            }
            return "";
          }),
        ]
      : undefined;

  const columnStyles: Record<number, { halign?: "left" | "center" | "right" }> = {};
  options.columns.forEach((col, idx) => {
    columnStyles[idx] = {
      halign:
        col.align ||
        (col.format === "number" || col.format === "currency" ? "right" : "left"),
    };
  });

  autoTable(doc, {
    startY: options.exportedBy ? 78 : 66,
    head: [options.columns.map((c) => c.header)],
    body: bodyRows,
    foot: footRows,
    showFoot: "lastPage",
    margin: { left: 36, right: 36, bottom: 36 },
    styles: {
      font: "helvetica",
      fontSize: options.columns.length > 10 ? 7.2 : 8,
      cellPadding: 4,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    footStyles: {
      fillColor: [226, 232, 240],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Halaman ${data.pageNumber} dari ${pageCount}`,
        pageWidth - 36,
        doc.internal.pageSize.getHeight() - 18,
        { align: "right" }
      );
    },
  });

  doc.save(options.fileName.endsWith(".pdf") ? options.fileName : `${options.fileName}.pdf`);
}

// ============================================================================
// DEDICATED EXPORTER: LAPORAN PENJUALAN TIKET TUNAI PER PRAMUJASA (40 KOLOM)
// ============================================================================

export interface PramujasaChannelBreakdown {
  umum: number;
  pelajar: number;
  buruh: number;
  veteran: number;
  disabilitas: number;
  lansia: number;
  total: number;
}

export interface PenjualanPramujasaRow {
  no: number;
  nama: string;
  pool: string;
  manual: PramujasaChannelBreakdown;
  e_ticket: PramujasaChannelBreakdown;
  total_tunai_penumpang: number;
  qris: PramujasaChannelBreakdown;
  tapping: PramujasaChannelBreakdown;
  si_anteng: PramujasaChannelBreakdown;
  total_nontunai_penumpang: number;
}

export interface ExportPenjualanPramujasaOptions {
  fileName: string;
  yearLabel: string;
  monthLabel: string;
  exportedBy?: string;
  rows: PenjualanPramujasaRow[];
  totals: PenjualanPramujasaRow;
}

const CHANNEL_SUB_KEYS: (keyof PramujasaChannelBreakdown)[] = [
  "umum",
  "pelajar",
  "buruh",
  "veteran",
  "disabilitas",
  "lansia",
  "total",
];

const CHANNEL_SUB_HEADERS = [
  "UMUM",
  "PELAJAR",
  "BURUH",
  "VETERAN",
  "DISABILITAS",
  "LANSIA",
  "∑",
];

function flattenPramujasaNumericCols(row: PenjualanPramujasaRow): number[] {
  const vals: number[] = [];
  for (const k of CHANNEL_SUB_KEYS) vals.push(row.manual[k] || 0);
  for (const k of CHANNEL_SUB_KEYS) vals.push(row.e_ticket[k] || 0);
  vals.push(row.total_tunai_penumpang || 0);
  for (const k of CHANNEL_SUB_KEYS) vals.push(row.qris[k] || 0);
  for (const k of CHANNEL_SUB_KEYS) vals.push(row.tapping[k] || 0);
  for (const k of CHANNEL_SUB_KEYS) vals.push(row.si_anteng[k] || 0);
  vals.push(row.total_nontunai_penumpang || 0);
  return vals;
}

function fmtZeroDashPdf(val: number): string {
  if (!val) return "-";
  return formatNumberId(val);
}

export async function exportLaporanPenjualanPramujasaExcel(
  options: ExportPenjualanPramujasaOptions
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = options.exportedBy || "Dashboard Teman Anteng";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Penjualan Per Pramujasa", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 8 }],
  });

  // Title block matching uploaded CSV template (Rows 1..5)
  ws.mergeCells(1, 2, 1, 40);
  const r1 = ws.getCell(1, 2);
  r1.value = "LAPORAN PENJUALAN TIKET TUNAI PER PRAMUJASA";
  r1.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF0F172A" } };
  r1.alignment = { vertical: "middle", horizontal: "center" };
  ws.getRow(1).height = 22;

  ws.mergeCells(2, 2, 2, 40);
  const r2 = ws.getCell(2, 2);
  r2.value = "TRANS JATENG KORIDOR II BARLINGMASCAKEB RUTE PURWOKERTO - PURBALINGGA";
  r2.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };
  r2.alignment = { vertical: "middle", horizontal: "center" };
  ws.getRow(2).height = 19;

  ws.mergeCells(3, 2, 3, 40);
  const r3 = ws.getCell(3, 2);
  r3.value = `TAHUN ${options.yearLabel}`;
  r3.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };
  r3.alignment = { vertical: "middle", horizontal: "center" };
  ws.getRow(3).height = 18;

  ws.getRow(4).height = 10;

  ws.getCell(5, 1).value = "BULAN";
  ws.getCell(5, 1).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
  ws.getCell(5, 2).value = options.monthLabel.toUpperCase();
  ws.getCell(5, 2).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
  ws.getRow(5).height = 19;

  // Header rows 6..8 (40 columns)
  ws.mergeCells(6, 1, 8, 1); // NO
  ws.mergeCells(6, 2, 8, 2); // NAMA PRAMUJASA
  ws.mergeCells(6, 3, 8, 3); // POOL
  ws.mergeCells(6, 4, 6, 18); // PENUMPANG (Tunai section: D..R)
  ws.mergeCells(6, 19, 6, 40); // PENUMPANG (Non-Tunai section: S..AN)

  ws.mergeCells(7, 4, 7, 10); // MANUAL
  ws.mergeCells(7, 11, 7, 17); // E TICKET
  ws.mergeCells(7, 18, 8, 18); // TOTAL PENUMPANG (R)
  ws.mergeCells(7, 19, 7, 25); // QRIS
  ws.mergeCells(7, 26, 7, 32); // TAPPING
  ws.mergeCells(7, 33, 7, 39); // SI ANTENG
  ws.mergeCells(7, 40, 8, 40); // TOTAL PENUMPANG (AN)

  ws.getCell(6, 1).value = "NO";
  ws.getCell(6, 2).value = "NAMA PRAMUJASA";
  ws.getCell(6, 3).value = "POOL";
  ws.getCell(6, 4).value = "PENUMPANG";
  ws.getCell(6, 19).value = "PENUMPANG";

  ws.getCell(7, 4).value = "MANUAL";
  ws.getCell(7, 11).value = "E TICKET";
  ws.getCell(7, 18).value = "TOTAL PENUMPANG";
  ws.getCell(7, 19).value = "QRIS";
  ws.getCell(7, 26).value = "TAPPING";
  ws.getCell(7, 33).value = "SI ANTENG";
  ws.getCell(7, 40).value = "TOTAL PENUMPANG";

  const channelStartCols = [4, 11, 19, 26, 33];
  for (const startCol of channelStartCols) {
    CHANNEL_SUB_HEADERS.forEach((lbl, i) => {
      ws.getCell(8, startCol + i).value = lbl;
    });
  }

  const thinBorder = {
    top: { style: "thin" as const, color: { argb: "FF94A3B8" } },
    left: { style: "thin" as const, color: { argb: "FF94A3B8" } },
    bottom: { style: "thin" as const, color: { argb: "FF94A3B8" } },
    right: { style: "thin" as const, color: { argb: "FF94A3B8" } },
  };

  for (let r = 6; r <= 8; r++) {
    ws.getRow(r).height = r === 8 ? 22 : 20;
    for (let c = 1; c <= 40; c++) {
      const cell = ws.getCell(r, c);
      const isNonTunai = c >= 19;
      cell.font = {
        name: "Calibri",
        size: 9,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb:
            c === 18 || c === 40
              ? "FF0F172A"
              : isNonTunai
                ? "FF0369A1"
                : "FF1E293B",
        },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
      };
      cell.border = thinBorder;
    }
  }

  const numFmtZeroDash = '#,##0;-#,##0;"-"';
  const sumCols = new Set([10, 17, 18, 25, 32, 39, 40]);

  // Data rows
  options.rows.forEach((row, idx) => {
    const excelRowIdx = 9 + idx;
    const excelRow = ws.getRow(excelRowIdx);
    excelRow.height = 19;
    const zebra = idx % 2 === 1;
    const numValues = flattenPramujasaNumericCols(row);

    const c1 = excelRow.getCell(1);
    c1.value = row.no;
    c1.alignment = { vertical: "middle", horizontal: "center" };

    const c2 = excelRow.getCell(2);
    c2.value = row.nama;
    c2.alignment = { vertical: "middle", horizontal: "left" };

    const c3 = excelRow.getCell(3);
    c3.value = row.pool;
    c3.alignment = { vertical: "middle", horizontal: "center" };

    for (let c = 1; c <= 3; c++) {
      const cell = excelRow.getCell(c);
      cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
      if (zebra) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
      cell.border = thinBorder;
    }

    numValues.forEach((val, nIdx) => {
      const colIdx = 4 + nIdx;
      const cell = excelRow.getCell(colIdx);
      const isTotalCol = sumCols.has(colIdx);
      cell.value = val;
      cell.numFmt = numFmtZeroDash;
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: isTotalCol,
        color: { argb: "FF0F172A" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb:
            colIdx === 18 || colIdx === 40
              ? "FFF1F5F9"
              : zebra
                ? "FFF8FAFC"
                : "FFFFFFFF",
        },
      };
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.border = thinBorder;
    });
  });

  // Row TOTAL
  const totalRowIdx = 9 + options.rows.length;
  const totalRow = ws.getRow(totalRowIdx);
  totalRow.height = 22;
  totalRow.getCell(1).value = "TOTAL";
  ws.mergeCells(totalRowIdx, 1, totalRowIdx, 3);
  totalRow.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  const totalNums = flattenPramujasaNumericCols(options.totals);
  for (let c = 1; c <= 3; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    cell.border = thinBorder;
  }

  totalNums.forEach((val, nIdx) => {
    const colIdx = 4 + nIdx;
    const cell = totalRow.getCell(colIdx);
    cell.value = val;
    cell.numFmt = numFmtZeroDash;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    cell.alignment = { vertical: "middle", horizontal: "right" };
    cell.border = thinBorder;
  });

  // Secondary channel-total row directly beneath TOTAL (matching row 64 of CSV template)
  const subTotalRowIdx = totalRowIdx + 1;
  const subTotalRow = ws.getRow(subTotalRowIdx);
  subTotalRow.height = 20;
  const channelPlacements: { col: number; val: number }[] = [
    { col: 4, val: options.totals.manual.total },
    { col: 11, val: options.totals.e_ticket.total },
    { col: 19, val: options.totals.qris.total },
    { col: 26, val: options.totals.tapping.total },
    { col: 33, val: options.totals.si_anteng.total },
  ];
  for (let c = 1; c <= 40; c++) {
    const cell = subTotalRow.getCell(c);
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = thinBorder;
  }
  for (const item of channelPlacements) {
    const cell = subTotalRow.getCell(item.col);
    cell.value = item.val;
    cell.numFmt = numFmtZeroDash;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  }

  // Footer KETERANGAN matching rows 66..67
  const ketLabelRow = subTotalRowIdx + 2;
  ws.getCell(ketLabelRow, 2).value = "KETERANGAN";
  ws.getCell(ketLabelRow, 2).font = { name: "Calibri", size: 10, bold: true };
  ws.getCell(ketLabelRow + 1, 2).value = "-";

  // Column widths
  ws.getColumn(1).width = 5.5;
  ws.getColumn(2).width = 27;
  ws.getColumn(3).width = 11;
  for (let c = 4; c <= 40; c++) {
    ws.getColumn(c).width = c === 18 || c === 40 ? 12 : 9.5;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(
    blob,
    options.fileName.endsWith(".xlsx") ? options.fileName : `${options.fileName}.xlsx`
  );
}

export function exportLaporanPenjualanPramujasaPdf(
  options: ExportPenjualanPramujasaOptions
): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a3",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("LAPORAN PENJUALAN TIKET TUNAI PER PRAMUJASA", pageWidth / 2, 28, {
    align: "center",
  });

  doc.setFontSize(10);
  doc.text(
    "TRANS JATENG KORIDOR II BARLINGMASCAKEB RUTE PURWOKERTO - PURBALINGGA",
    pageWidth / 2,
    43,
    { align: "center" }
  );
  doc.text(`TAHUN ${options.yearLabel}`, pageWidth / 2, 57, { align: "center" });

  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`BULAN : ${options.monthLabel.toUpperCase()}`, 22, 74);
  if (options.exportedBy) {
    doc.setFont("helvetica", "normal");
    doc.text(
      `Ditarik oleh: ${options.exportedBy} · ${new Date().toLocaleString("id-ID")}`,
      pageWidth - 22,
      74,
      { align: "right" }
    );
  }

  const head = [
    [
      { content: "NO", rowSpan: 3, styles: { valign: "middle" as const, halign: "center" as const } },
      { content: "NAMA PRAMUJASA", rowSpan: 3, styles: { valign: "middle" as const, halign: "center" as const } },
      { content: "POOL", rowSpan: 3, styles: { valign: "middle" as const, halign: "center" as const } },
      { content: "PENUMPANG", colSpan: 15, styles: { halign: "center" as const } },
      { content: "PENUMPANG", colSpan: 22, styles: { halign: "center" as const, fillColor: [3, 105, 161] as [number, number, number] } },
    ],
    [
      { content: "MANUAL", colSpan: 7, styles: { halign: "center" as const } },
      { content: "E TICKET", colSpan: 7, styles: { halign: "center" as const } },
      { content: "TOTAL\nPNP", rowSpan: 2, styles: { valign: "middle" as const, halign: "center" as const, fillColor: [15, 23, 42] as [number, number, number] } },
      { content: "QRIS", colSpan: 7, styles: { halign: "center" as const, fillColor: [3, 105, 161] as [number, number, number] } },
      { content: "TAPPING", colSpan: 7, styles: { halign: "center" as const, fillColor: [3, 105, 161] as [number, number, number] } },
      { content: "SI ANTENG", colSpan: 7, styles: { halign: "center" as const, fillColor: [3, 105, 161] as [number, number, number] } },
      { content: "TOTAL\nPNP", rowSpan: 2, styles: { valign: "middle" as const, halign: "center" as const, fillColor: [15, 23, 42] as [number, number, number] } },
    ],
    [
      ...CHANNEL_SUB_HEADERS.map((h) => ({ content: h, styles: { halign: "center" as const } })),
      ...CHANNEL_SUB_HEADERS.map((h) => ({ content: h, styles: { halign: "center" as const } })),
      ...CHANNEL_SUB_HEADERS.map((h) => ({ content: h, styles: { halign: "center" as const, fillColor: [3, 105, 161] as [number, number, number] } })),
      ...CHANNEL_SUB_HEADERS.map((h) => ({ content: h, styles: { halign: "center" as const, fillColor: [3, 105, 161] as [number, number, number] } })),
      ...CHANNEL_SUB_HEADERS.map((h) => ({ content: h, styles: { halign: "center" as const, fillColor: [3, 105, 161] as [number, number, number] } })),
    ],
  ];

  const body = options.rows.map((r) => [
    String(r.no),
    r.nama,
    r.pool,
    ...flattenPramujasaNumericCols(r).map(fmtZeroDashPdf),
  ]);

  const totalRow = [
    "TOTAL",
    "",
    "",
    ...flattenPramujasaNumericCols(options.totals).map(fmtZeroDashPdf),
  ];

  const emptyChannelCols = new Array(40).fill("");
  emptyChannelCols[3] = fmtZeroDashPdf(options.totals.manual.total);
  emptyChannelCols[10] = fmtZeroDashPdf(options.totals.e_ticket.total);
  emptyChannelCols[18] = fmtZeroDashPdf(options.totals.qris.total);
  emptyChannelCols[25] = fmtZeroDashPdf(options.totals.tapping.total);
  emptyChannelCols[32] = fmtZeroDashPdf(options.totals.si_anteng.total);

  const columnStyles: Record<number, { cellWidth?: number; halign?: "left" | "center" | "right" }> = {
    0: { cellWidth: 20, halign: "center" },
    1: { cellWidth: 96, halign: "left" },
    2: { cellWidth: 44, halign: "center" },
  };
  const subWidths = [24, 26, 24, 27, 32, 24, 24];
  const channelStarts = [3, 10, 18, 25, 32];
  for (const start of channelStarts) {
    subWidths.forEach((w, i) => {
      columnStyles[start + i] = { cellWidth: w, halign: "right" };
    });
  }
  columnStyles[17] = { cellWidth: 29, halign: "right" };
  columnStyles[39] = { cellWidth: 29, halign: "right" };

  autoTable(doc, {
    startY: 82,
    head,
    body,
    foot: [totalRow, emptyChannelCols],
    showFoot: "lastPage",
    margin: { left: 20, right: 20, bottom: 28 },
    styles: {
      font: "helvetica",
      fontSize: 5.2,
      cellPadding: 1.5,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.35,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 5.0,
    },
    footStyles: {
      fillColor: [226, 232, 240],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 5.3,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didDrawPage: (d) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Halaman ${d.pageNumber} dari ${pageCount}`,
        pageWidth - 20,
        doc.internal.pageSize.getHeight() - 14,
        { align: "right" }
      );
    },
  });

  doc.save(options.fileName.endsWith(".pdf") ? options.fileName : `${options.fileName}.pdf`);
}

// ============================================================================
// EXPORT SURAT PERMOHONAN / FORM PENGAJUAN PERUBAHAN TUGAS (TUKAR SHIFT / ROLE)
// ============================================================================

export interface FormTukerRoleExportInput {
  fileName: string;
  noTransaksi: string;
  tanggalPengajuan: string;
  pihak1Nama: string;
  pihak1Jabatan: string;
  pihak2Nama: string;
  pihak2Jabatan: string;
  jenisPenukaran: string;
  tglAsal: string;
  waktuAsal: string;
  lambungAsal: string;
  tglPengganti: string;
  waktuPengganti: string;
  lambungPengganti: string;
  alasan: string;
  statusPersetujuan: string;
  exportedBy?: string;
}

export async function exportFormTukerRoleExcel(
  input: FormTukerRoleExportInput
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = input.exportedBy || "Dashboard Teman Anteng";
  wb.created = new Date();

  // Sheet 1: FORM_TUKAR_ROLE (Surat Permohonan Resmi)
  const wsForm = wb.addWorksheet("FORM_TUKAR_ROLE");

  wsForm.mergeCells("A1:C1");
  const t1 = wsForm.getCell("A1");
  t1.value = "FORM / TUKAR OFF / TUKAR SHIFT / TUKAR ROLE";
  t1.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF0F172A" } };
  t1.alignment = { horizontal: "center", vertical: "middle" };
  wsForm.getRow(1).height = 26;

  wsForm.mergeCells("A2:C2");
  const t2 = wsForm.getCell("A2");
  t2.value = "BRT TRANSJATENG KORIDOR 01 PURWOKERTO – PURBALINGGA";
  t2.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0284C7" } };
  t2.alignment = { horizontal: "center", vertical: "middle" };
  wsForm.getRow(2).height = 20;

  const formRows: Array<[string, string]> = [
    ["No. Transaksi", input.noTransaksi || "-"],
    ["Tanggal Pengajuan", input.tanggalPengajuan || "-"],
    ["Jenis Penukaran", input.jenisPenukaran || "-"],
    ["Status Persetujuan", input.statusPersetujuan || "DIAJUKAN"],
    ["Pihak Pertama (Nama)", input.pihak1Nama || "-"],
    ["Pihak Pertama (Jabatan)", input.pihak1Jabatan || "-"],
    ["Jadwal Semula — Hari / Tanggal", input.tglAsal || "-"],
    ["Jadwal Semula — Waktu / Shift", input.waktuAsal || "-"],
    ["Jadwal Semula — Lambung", input.lambungAsal || "-"],
    ["Jadwal Menjadi — Hari / Tanggal", input.tglPengganti || "-"],
    ["Jadwal Menjadi — Waktu / Shift", input.waktuPengganti || "-"],
    ["Jadwal Menjadi — Lambung", input.lambungPengganti || "-"],
    ["Pihak Kedua (Nama)", input.pihak2Nama || "-"],
    ["Pihak Kedua (Jabatan)", input.pihak2Jabatan || "-"],
    ["Alasan Perubahan Tugas", input.alasan || "-"],
  ];

  let curRow = 4;
  formRows.forEach(([label, val]) => {
    const r = wsForm.getRow(curRow);
    r.height = 22;
    const cLabel = r.getCell(1);
    cLabel.value = label;
    cLabel.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E293B" } };
    cLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };

    wsForm.mergeCells(curRow, 2, curRow, 3);
    const cVal = r.getCell(2);
    cVal.value = val;
    cVal.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };

    [1, 2, 3].forEach((colIdx) => {
      r.getCell(colIdx).border = {
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
    });
    curRow += 1;
  });

  curRow += 2;
  const sigHeader = wsForm.getRow(curRow);
  sigHeader.height = 20;
  ["Pihak Pertama", "Pihak Kedua", "Admin Kasir / Kantor"].forEach((title, idx) => {
    const cell = sigHeader.getCell(idx + 1);
    cell.value = title;
    cell.font = { name: "Calibri", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });

  curRow += 4;
  const sigLine = wsForm.getRow(curRow);
  sigLine.height = 20;
  [
    `( ${input.pihak1Nama || "............................."} )`,
    `( ${input.pihak2Nama || "............................."} )`,
    "( ............................. )",
  ].forEach((nameLine, idx) => {
    const cell = sigLine.getCell(idx + 1);
    cell.value = nameLine;
    cell.font = { name: "Calibri", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });

  curRow += 3;
  wsForm.mergeCells(curRow, 1, curRow, 3);
  const koorTitle = wsForm.getCell(curRow, 1);
  koorTitle.value = "Menyetujui, Koordinator Layanan";
  koorTitle.font = { name: "Calibri", size: 10, bold: true };
  koorTitle.alignment = { horizontal: "center" };

  curRow += 4;
  wsForm.mergeCells(curRow, 1, curRow, 3);
  const koorSign = wsForm.getCell(curRow, 1);
  koorSign.value = "( ........................................... )";
  koorSign.font = { name: "Calibri", size: 10, bold: true };
  koorSign.alignment = { horizontal: "center" };

  wsForm.getColumn(1).width = 30;
  wsForm.getColumn(2).width = 28;
  wsForm.getColumn(3).width = 28;

  // Sheet 2: DATA_TUKER_ROLE (Database Table - 15 Kolom)
  const wsData = wb.addWorksheet("DATA_TUKER_ROLE");
  const dbHeaders = [
    "No Transaksi",
    "Tanggal Pengajuan",
    "Pihak 1 (Nama)",
    "Pihak 1 (Jabatan)",
    "Pihak 2 (Nama)",
    "Pihak 2 (Jabatan)",
    "Jenis Penukaran",
    "Tgl Asal",
    "Waktu Asal",
    "Lambung Asal",
    "Tgl Pengganti",
    "Waktu Pengganti",
    "Lambung Pengganti",
    "Alasan",
    "Status Persetujuan",
  ];
  const dbValues = [
    input.noTransaksi || "-",
    input.tanggalPengajuan || "-",
    input.pihak1Nama || "-",
    input.pihak1Jabatan || "-",
    input.pihak2Nama || "-",
    input.pihak2Jabatan || "-",
    input.jenisPenukaran || "-",
    input.tglAsal || "-",
    input.waktuAsal || "-",
    input.lambungAsal || "-",
    input.tglPengganti || "-",
    input.waktuPengganti || "-",
    input.lambungPengganti || "-",
    input.alasan || "-",
    input.statusPersetujuan || "DIAJUKAN",
  ];

  const hRow = wsData.getRow(1);
  hRow.height = 24;
  const vRow = wsData.getRow(2);
  vRow.height = 20;

  dbHeaders.forEach((h, idx) => {
    const hc = hRow.getCell(idx + 1);
    hc.value = h;
    hc.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    hc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    hc.alignment = { vertical: "middle", horizontal: "left" };

    const vc = vRow.getCell(idx + 1);
    vc.value = dbValues[idx];
    vc.font = { name: "Calibri", size: 10 };
    vc.alignment = { vertical: "middle", horizontal: "left" };

    wsData.getColumn(idx + 1).width = 20;
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(
    blob,
    input.fileName.endsWith(".xlsx") ? input.fileName : `${input.fileName}.xlsx`
  );
}

export function exportFormTukerRolePdf(input: FormTukerRoleExportInput): void {
  const escapeHtml = (val: unknown) =>
    String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(input.fileName)}</title>
<style>
  @page { size: A4 portrait; margin: 16mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #0f172a; line-height: 1.5; margin: 0; padding: 12px; }
  .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 14px; }
  .header h1 { font-size: 15px; margin: 0; letter-spacing: 0.4px; color: #0f172a; }
  .header p { font-size: 11px; margin: 3px 0 0; color: #0284c7; font-weight: bold; }
  .meta-bar { display: flex; justify-content: space-between; font-size: 10px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 6px 10px; border-radius: 4px; margin-bottom: 12px; }
  table.grid { width: 100%; border-collapse: collapse; margin: 10px 0 14px; }
  table.grid th, table.grid td { border: 1px solid #94a3b8; padding: 6px 8px; font-size: 10.5px; }
  table.grid th { background: #f1f5f9; text-align: left; width: 28%; }
  .reason-box { border: 1px solid #94a3b8; background: #f8fafc; padding: 8px 10px; border-radius: 4px; min-height: 44px; margin-bottom: 16px; font-size: 10.5px; }
  .sig-grid { width: 100%; border-collapse: collapse; margin-top: 18px; }
  .sig-grid td { width: 33.33%; text-align: center; vertical-align: top; padding: 4px; font-size: 10.5px; }
  .sig-space { height: 50px; }
  .koor-box { text-align: center; margin-top: 20px; font-size: 10.5px; }
  .btn-print { margin-bottom: 16px; padding: 8px 16px; background: #0284c7; color: #fff; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; }
  @media print { .btn-print { display: none; } }
</style>
</head>
<body>
  <button class="btn-print" onclick="window.print()">Cetak / Simpan PDF</button>

  <div class="header">
    <h1>FORM / TUKAR OFF / TUKAR SHIFT / TUKAR ROLE</h1>
    <p>BRT TRANSJATENG KORIDOR 01 PURWOKERTO – PURBALINGGA</p>
  </div>

  <div class="meta-bar">
    <span><strong>No. Transaksi:</strong> ${escapeHtml(input.noTransaksi || "-")}</span>
    <span><strong>Tanggal Pengajuan:</strong> ${escapeHtml(input.tanggalPengajuan || "-")}</span>
    <span><strong>Jenis:</strong> ${escapeHtml(input.jenisPenukaran || "-")}</span>
    <span><strong>Status:</strong> ${escapeHtml(input.statusPersetujuan || "DIAJUKAN")}</span>
  </div>

  <p>Dengan hormat,<br/>Saya yang bertanda tangan di bawah ini (<strong>Pihak Pertama / Pemohon</strong>):</p>
  <table class="grid">
    <tr><th>Nama</th><td>${escapeHtml(input.pihak1Nama || "-")}</td></tr>
    <tr><th>Jabatan</th><td>${escapeHtml(input.pihak1Jabatan || "-")}</td></tr>
  </table>

  <p>Bersama ini mengajukan permohonan <strong>${escapeHtml(input.jenisPenukaran || "Perubahan Tugas")}</strong> dengan rincian:</p>
  <table class="grid">
    <thead>
      <tr>
        <th style="width:24%;">Jadwal</th>
        <th style="width:26%;">Hari / Tanggal</th>
        <th style="width:24%;">Waktu / Shift</th>
        <th style="width:26%;">Lambung</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Semula (Asal)</strong></td>
        <td>${escapeHtml(input.tglAsal || "-")}</td>
        <td>${escapeHtml(input.waktuAsal || "-")}</td>
        <td>${escapeHtml(input.lambungAsal || "-")}</td>
      </tr>
      <tr>
        <td><strong>Menjadi (Pengganti)</strong></td>
        <td>${escapeHtml(input.tglPengganti || "-")}</td>
        <td>${escapeHtml(input.waktuPengganti || "-")}</td>
        <td>${escapeHtml(input.lambungPengganti || "-")}</td>
      </tr>
    </tbody>
  </table>

  <p>Bersama rekan kerja saya (<strong>Pihak Kedua / Rekan Pengganti</strong>):</p>
  <table class="grid">
    <tr><th>Nama</th><td>${escapeHtml(input.pihak2Nama || "-")}</td></tr>
    <tr><th>Jabatan</th><td>${escapeHtml(input.pihak2Jabatan || "-")}</td></tr>
  </table>

  <p><strong>Alasan permohonan perubahan tugas:</strong></p>
  <div class="reason-box">${escapeHtml(input.alasan || "-")}</div>

  <p>Demikian surat pengajuan permohonan perubahan jam kerja/tugas ini saya sampaikan. Atas perhatian dan pengertiannya saya ucapkan terima kasih.</p>

  <table class="sig-grid">
    <tr>
      <td>
        <div><strong>Pihak Pertama</strong></div>
        <div class="sig-space"></div>
        <div>( <strong>${escapeHtml(input.pihak1Nama || ".............................")}</strong> )</div>
      </td>
      <td>
        <div><strong>Pihak Kedua</strong></div>
        <div class="sig-space"></div>
        <div>( <strong>${escapeHtml(input.pihak2Nama || ".............................")}</strong> )</div>
      </td>
      <td>
        <div><strong>Admin Kasir / Kantor</strong></div>
        <div class="sig-space"></div>
        <div>( ............................. )</div>
      </td>
    </tr>
  </table>

  <div class="koor-box">
    <div><strong>Menyetujui,</strong></div>
    <div><strong>Koordinator Layanan</strong></div>
    <div class="sig-space"></div>
    <div>( ........................................... )</div>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank", "width=920,height=800");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
}

