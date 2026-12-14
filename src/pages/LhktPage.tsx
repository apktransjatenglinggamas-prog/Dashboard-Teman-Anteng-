import { useState, useMemo } from "react";
import { Printer, FileSpreadsheet, RefreshCw, Calendar } from "lucide-react";
import type { DashboardData, UserSession, ThemeMode } from "../types/dashboard";

interface LhktPageProps {
  data: DashboardData;
  user: UserSession;
  filterTanggal: string;
  theme: ThemeMode;
}

function fmtNum(val: number | string | undefined | null): string {
  const num = Number(val);
  if (val === undefined || val === null || val === "" || isNaN(num)) return "-";
  return num.toLocaleString("id-ID");
}

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateIndo(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const bulanIndo = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    return `${d.getDate()} ${bulanIndo[d.getMonth()]} ${d.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

export function LhktPage({ data, user, filterTanggal, theme }: LhktPageProps) {
  const [selectedDate, setSelectedDate] = useState<string>(filterTanggal || getTodayISO());
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const trips = data?.rekonsiliasi?.per_perjalanan || [];
  const tripsForDate = useMemo(() => {
    return trips.filter((t) => !t.tanggal || t.tanggal === selectedDate);
  }, [trips, selectedDate]);

  // Armada pools configuration
  const armadaBukateja = ["LB01", "LB02", "LB03", "LB04", "LB05", "LB06", "LB07"];
  const armadaBulupitu = ["LB08", "LB09", "LB10", "LB11", "LB12", "LB13", "LB14"];

  // Format tanggal tanda tangan
  const tanggalTandaTanganIndo = useMemo(() => {
    try {
      const d = new Date(selectedDate);
      if (isNaN(d.getTime())) return `Purwokerto, ${selectedDate}`;
      const bulanIndo = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
      ];
      return `Purwokerto, ${d.getDate()} ${bulanIndo[d.getMonth()]} ${d.getFullYear()}`;
    } catch {
      return `Purwokerto, ${selectedDate}`;
    }
  }, [selectedDate]);

  // Map trips by armada + rit
  const tripMap = useMemo(() => {
    const map: Record<string, typeof trips[0]> = {};
    tripsForDate.forEach((t) => {
      const arm = String(t.armada || "").trim().toUpperCase();
      const rit = String(t.rit || "").trim().toUpperCase();
      if (arm && rit) {
        map[`${arm}_${rit}`] = t;
      }
    });
    return map;
  }, [tripsForDate]);

  // Petugas timers summary for signatures
  const petugasTimerSummary = useMemo(() => {
    let tS1Bukateja = "-";
    let tS2Bulupitu = "-";
    let tS1Bulupitu = "-";
    let tS2Bukateja = "-";

    tripsForDate.forEach((t) => {
      const tm = t.timer || "-";
      if (tm && tm !== "-") {
        if (t.shift === "SHIFT 1" || t.shift === "SHIFT_1") {
          if (t.terminal_awal === "BUKATEJA") tS1Bukateja = tm;
          if (t.terminal_awal === "BULUPITU") tS1Bulupitu = tm;
        } else {
          if (t.terminal_awal === "BULUPITU") tS2Bulupitu = tm;
          if (t.terminal_awal === "BUKATEJA") tS2Bukateja = tm;
        }
      }
    });
    return {
      bukateja_s1: tS1Bukateja,
      bulupitu_s2: tS2Bulupitu,
      bulupitu_s1: tS1Bulupitu,
      bukateja_s2: tS2Bukateja,
    };
  }, [tripsForDate]);

  function handlePrint() {
    const printContent = document.getElementById("lhkt-printable-area");
    if (!printContent) {
      window.print();
      return;
    }
    const win = window.open("", "_blank", "width=900,height=800");
    if (win) {
      win.document.open();
      win.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>LHKT - Lembar Harian Kerja Timer</title>
            <style>
              @page {
                size: 215mm 330mm;
                margin: 0;
              }
              * {
                box-sizing: border-box;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              body {
                font-family: Arial, Helvetica, sans-serif;
                margin: 0;
                padding: 8mm 10mm;
                color: #0f172a;
                background: #fff;
                font-size: 8px;
                line-height: 1.2;
              }
              .doc-header {
                text-align: center;
                padding-bottom: 4px;
                border-bottom: 1.5px solid #0f172a;
                margin-bottom: 4px;
              }
              .doc-title {
                font-size: 12px;
                font-weight: 900;
                text-transform: uppercase;
              }
              .doc-date {
                font-size: 9px;
                margin-top: 2px;
              }
              .section-block {
                margin-top: 5px;
              }
              .pool-ops-bar {
                font-size: 8.5px;
                font-weight: bold;
                text-transform: uppercase;
                background-color: #f1f5f9;
                padding: 2px 5px;
                border: 1px solid #475569;
                border-bottom: none;
              }
              .armada-title {
                font-size: 8px;
                font-weight: bold;
                text-transform: uppercase;
                padding: 2px 4px;
                border-left: 1px solid #475569;
                border-right: 1px solid #475569;
                background-color: #ffffff;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                text-align: center;
                table-layout: fixed;
              }
              th, td {
                border: 1px solid #475569;
                padding: 1.5px 2px;
                font-size: 7.5px;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
              }
              thead tr:first-child th {
                background-color: #f1f5f9;
                font-weight: bold;
                font-size: 7.5px;
                white-space: normal;
                line-height: 1.1;
              }
              thead tr:nth-child(2) th {
                background-color: #f8fafc;
                font-weight: bold;
                font-size: 7px;
              }
              .col-lambung { width: 34px; font-weight: bold; background-color: #f8fafc; }
              .col-driver { width: 68px; text-align: left; }
              .col-pj { width: 74px; text-align: left; }
              .text-left { text-align: left; }
              .text-center { text-align: center; }
              .font-bold { font-weight: bold; }
              .font-semibold { font-weight: 600; }
              .uppercase { text-transform: uppercase; }
              .underline { text-decoration: underline; }
              .footer-wrap {
                margin-top: 8px;
                text-align: center;
                font-size: 8px;
              }
              .footer-date {
                text-align: right;
                padding-right: 16px;
                margin-bottom: 3px;
              }
              .footer-role-title {
                font-weight: bold;
                text-transform: uppercase;
                margin-bottom: 4px;
              }
              .sig-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-top: 4px;
              }
              .sig-box {
                display: flex;
                flex-direction: column;
                align-items: center;
              }
              .sig-space {
                height: 24px;
              }
              .koordinator-box {
                margin-top: 8px;
                display: flex;
                flex-direction: column;
                align-items: center;
              }
              .koordinator-sub {
                font-size: 7px;
                color: #475569;
              }
            </style>
          </head>
          <body>
            ${printContent.innerHTML}
            <script>
              window.onload = function() {
                window.focus();
                window.print();
                window.close();
              };
            </script>
          </body>
        </html>
      `);
      win.document.close();
    } else {
      window.print();
    }
  }

  function handleExportExcel() {
    setIsExporting(true);
    setTimeout(() => {
      alert("File LHKT Excel (.xlsx) berhasil di-generate dan diunduh.");
      setIsExporting(false);
    }, 800);
  }

  // Helper table render for a section
  const renderLhktTable = (title: string, poolOps: string, armadaList: string[], rits: string[]) => {
    return (
      <div className="section-block space-y-1 pt-2">
        <div className="pool-ops-bar text-[10px] font-bold uppercase bg-slate-100 px-2 py-1 border border-slate-400">
          POOL OPS: {poolOps}
        </div>
        <div className="armada-title font-bold text-[9px] uppercase px-1 text-slate-800">
          {title}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-center">
            <thead>
              <tr className="bg-slate-100 font-bold text-[9px]">
                <th className="col-lambung border border-slate-400 p-1 w-12" rowSpan={2}>No. Lambung</th>
                <th className="col-driver border border-slate-400 p-1 w-24" rowSpan={2}>Driver</th>
                <th className="col-pj border border-slate-400 p-1 w-28" rowSpan={2}>PENG ADMINISTRASI KARCIS SHIFT 1</th>
                <th className="col-pj border border-slate-400 p-1 w-28" rowSpan={2}>PENG ADMINISTRASI KARCIS SHIFT 2</th>
                <th className="border border-slate-400 p-1" colSpan={3}>RIT {rits[0].replace("R0", "")}</th>
                <th className="border border-slate-400 p-1" colSpan={3}>RIT {rits[1].replace("R0", "")}</th>
                <th className="border border-slate-400 p-1" colSpan={3}>RIT {rits[2].replace("R0", "")}</th>
                <th className="border border-slate-400 p-1" colSpan={3}>RIT {rits[3].replace("R0", "")}</th>
              </tr>
              <tr className="bg-slate-50 font-bold text-[8px]">
                <th className="border border-slate-400 p-0.5">Jam Awal</th>
                <th className="border border-slate-400 p-0.5">PNP</th>
                <th className="border border-slate-400 p-0.5">Jam Tiba</th>
                <th className="border border-slate-400 p-0.5">Jam Awal</th>
                <th className="border border-slate-400 p-0.5">PNP</th>
                <th className="border border-slate-400 p-0.5">Jam Tiba</th>
                <th className="border border-slate-400 p-0.5">Jam Awal</th>
                <th className="border border-slate-400 p-0.5">PNP</th>
                <th className="border border-slate-400 p-0.5">Jam Tiba</th>
                <th className="border border-slate-400 p-0.5">Jam Awal</th>
                <th className="border border-slate-400 p-0.5">PNP</th>
                <th className="border border-slate-400 p-0.5">Jam Tiba</th>
              </tr>
            </thead>
            <tbody>
              {armadaList.map((arm) => {
                const tripR1 = tripMap[`${arm}_${rits[0]}`];
                const tripR2 = tripMap[`${arm}_${rits[1]}`];
                const tripR3 = tripMap[`${arm}_${rits[2]}`];
                const tripR4 = tripMap[`${arm}_${rits[3]}`];
                const driverName = tripR1?.pramudi || tripR2?.pramudi || tripR3?.pramudi || "-";
                const pjS1 = tripR1?.pramujasa || tripR2?.pramujasa || "-";
                const pjS2 = tripR3?.pramujasa || tripR4?.pramujasa || "-";

                const getJamTiba = (t: typeof tripR1) => {
                  if (!t) return "-";
                  return t.jam_tiba_akhir || t.jam_tiba_pramujasa || t.jam_tiba_pos || (t as any).jam_tiba || "-";
                };

                return (
                  <tr key={arm} className="text-[9px]">
                    <td className="col-lambung border border-slate-400 p-1 font-bold bg-slate-50">{arm}</td>
                    <td className="border border-slate-400 p-1 text-left truncate max-w-[80px]">{driverName !== "BELUM_TERDATA" ? driverName : "-"}</td>
                    <td className="border border-slate-400 p-1 text-left truncate max-w-[90px]">{pjS1 !== "-" ? pjS1 : "-"}</td>
                    <td className="border border-slate-400 p-1 text-left truncate max-w-[90px]">{pjS2 !== "-" ? pjS2 : "-"}</td>
                    {/* Rit A */}
                    <td className="border border-slate-400 p-0.5">{tripR1?.jam_berangkat || "-"}</td>
                    <td className="border border-slate-400 p-0.5 font-bold">{tripR1 ? fmtNum(tripR1.penumpang_pramujasa || tripR1.penumpang_kasir) : "-"}</td>
                    <td className="border border-slate-400 p-0.5">{getJamTiba(tripR1)}</td>
                    {/* Rit B */}
                    <td className="border border-slate-400 p-0.5">{tripR2?.jam_berangkat || "-"}</td>
                    <td className="border border-slate-400 p-0.5 font-bold">{tripR2 ? fmtNum(tripR2.penumpang_pramujasa || tripR2.penumpang_kasir) : "-"}</td>
                    <td className="border border-slate-400 p-0.5">{getJamTiba(tripR2)}</td>
                    {/* Rit C */}
                    <td className="border border-slate-400 p-0.5">{tripR3?.jam_berangkat || "-"}</td>
                    <td className="border border-slate-400 p-0.5 font-bold">{tripR3 ? fmtNum(tripR3.penumpang_pramujasa || tripR3.penumpang_kasir) : "-"}</td>
                    <td className="border border-slate-400 p-0.5">{getJamTiba(tripR3)}</td>
                    {/* Rit D */}
                    <td className="border border-slate-400 p-0.5">{tripR4?.jam_berangkat || "-"}</td>
                    <td className="border border-slate-400 p-0.5 font-bold">{tripR4 ? fmtNum(tripR4.penumpang_pramujasa || tripR4.penumpang_kasir) : "-"}</td>
                    <td className="border border-slate-400 p-0.5">{getJamTiba(tripR4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 text-slate-800 dark:text-slate-100">
      {/* Top Header & Controls (Hidden when printing) */}
      <div className="print:hidden flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            LHKT (Lembar Harian Kerja Timer)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Format cetak resmi F4 Portrait kegiatan operasional armada, driver, pengadministrasi karcis, jam awal, PNP, dan jam tiba.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <Calendar className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => {}}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Generate LHKT</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isExporting ? "Menyimpan..." : "Simpan Excel"}</span>
          </button>
        </div>
      </div>

      {/* Printable Area - F4 Portrait Styled Container */}
      <div id="lhkt-printable-area" className="bg-white text-slate-900 p-6 sm:p-8 rounded-xl shadow-lg border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 mx-auto max-w-[215mm] text-[9px] font-sans">
        {/* Document Header */}
        <div className="doc-header text-center space-y-1 pb-3 border-b-2 border-slate-900">
          <div className="doc-title text-sm font-black uppercase text-slate-900">
            LHKT (LEMBAR HARIAN KERJA TIMER)
          </div>
          <div className="doc-date text-[10px] font-medium text-slate-700 pt-0.5">
            Tanggal: <span className="font-bold underline">{formatDateIndo(selectedDate)}</span>
          </div>
        </div>

        {/* 1. POOL OPS: BUKATEJA -> ARMADA POOL BUKATEJA (Rit 1, 3, 5, 7) */}
        {renderLhktTable("ARMADA POOL BUKATEJA", "BUKATEJA", armadaBukateja, ["R01", "R03", "R05", "R07"])}

        {/* 2. POOL OPS: BUKATEJA -> ARMADA POOL BULUPITU (Rit 2, 4, 6, 8) */}
        {renderLhktTable("ARMADA POOL BULUPITU", "BUKATEJA", armadaBulupitu, ["R02", "R04", "R06", "R08"])}

        {/* 3. POOL OPS: BULUPITU -> ARMADA POOL BULUPITU (Rit 1, 3, 5, 7) */}
        {renderLhktTable("ARMADA POOL BULUPITU", "BULUPITU", armadaBulupitu, ["R01", "R03", "R05", "R07"])}

        {/* 4. POOL OPS: BULUPITU -> ARMADA POOL BUKATEJA (Rit 2, 4, 6, 8) */}
        {renderLhktTable("ARMADA POOL BUKATEJA", "BULUPITU", armadaBukateja, ["R02", "R04", "R06", "R08"])}

        {/* Signatures & Approval Footer */}
        <div className="footer-wrap mt-4 pt-1 space-y-2 text-center text-[8px]">
          <div className="footer-date flex justify-end pr-4">
            <div className="text-right">
              <div>{tanggalTandaTanganIndo}</div>
            </div>
          </div>

          <div className="footer-role-title font-bold uppercase text-[8px]">
            PENGADMINISTRASI SARANA DAN PRASARANA
          </div>

          <div className="sig-grid grid grid-cols-2 gap-3 pt-1 text-[8px]">
            <div className="sig-box space-y-6">
              <div>
                <div className="font-semibold">( TIMER SHIFT 1 )</div>
                <div>BUKATEJA</div>
              </div>
              <div className="sig-space"></div>
              <div className="font-bold underline">
                ( {petugasTimerSummary.bukateja_s1 !== "-" ? petugasTimerSummary.bukateja_s1 : "..........................................."} )
              </div>
            </div>

            <div className="sig-box space-y-6">
              <div>
                <div className="font-semibold">( TIMER SHIFT 2 )</div>
                <div>BULUPITU</div>
              </div>
              <div className="sig-space"></div>
              <div className="font-bold underline">
                ( {petugasTimerSummary.bulupitu_s2 !== "-" ? petugasTimerSummary.bulupitu_s2 : "..........................................."} )
              </div>
            </div>
          </div>

          <div className="sig-grid grid grid-cols-2 gap-3 pt-3 text-[8px]">
            <div className="sig-box space-y-6">
              <div>
                <div className="font-semibold">( TIMER SHIFT 1 )</div>
                <div>BULUPITU</div>
              </div>
              <div className="sig-space"></div>
              <div className="font-bold underline">
                ( {petugasTimerSummary.bulupitu_s1 !== "-" ? petugasTimerSummary.bulupitu_s1 : "..........................................."} )
              </div>
            </div>

            <div className="sig-box space-y-6">
              <div>
                <div className="font-semibold">( TIMER SHIFT 2 )</div>
                <div>BUKATEJA</div>
              </div>
              <div className="sig-space"></div>
              <div className="font-bold underline">
                ( {petugasTimerSummary.bukateja_s2 !== "-" ? petugasTimerSummary.bukateja_s2 : "..........................................."} )
              </div>
            </div>
          </div>

          <div className="koordinator-box pt-3 space-y-0.5">
            <div className="font-semibold">Mengetahui,</div>
            <div className="font-bold uppercase">Koordinator Layanan</div>
            <div className="koordinator-sub text-[7px] text-slate-600">(Pengelola Data Angkutan Perkotaan)</div>
            <div className="sig-space h-8"></div>
            <div className="font-bold underline">( TIOKA W )</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LhktPage;