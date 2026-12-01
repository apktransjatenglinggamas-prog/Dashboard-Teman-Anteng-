import { useEffect, useMemo, useState } from "react";
import { NAMA_BULAN, REKAP_CATEGORIES } from "../data/demoData";
import type { CategoryKey, DashboardData } from "../types/dashboard";
import {
  extractTripBreakdown,
  fmtNum,
  fmtRp,
  getFilteredMetricFromBreakdown,
  getTodayISO,
} from "../utils/dashboardLogic";

interface RekapitulasiPageProps {
  data: DashboardData;
  filterTanggal: string;
}

export function RekapitulasiPage({ data, filterTanggal }: RekapitulasiPageProps) {
  const trips = data.rekonsiliasi?.per_perjalanan || [];
  const defaultTanggal =
    filterTanggal || trips[0]?.tanggal || getTodayISO();

  const [metode, setMetode] = useState<"ALL" | "TUNAI" | "NONTUNAI">("ALL");
  const [periode, setPeriode] = useState<"TANGGAL" | "MINGGU" | "BULAN" | "TAHUN">("TANGGAL");
  const [targetTanggal, setTargetTanggal] = useState(defaultTanggal);
  const [targetBulan, setTargetBulan] = useState("11");
  const [targetTahun, setTargetTahun] = useState("2026");

  const [avgPeriode, setAvgPeriode] = useState<"MINGGU" | "BULAN" | "TAHUN">("BULAN");
  const [avgMingguKe, setAvgMingguKe] = useState(4);

  useEffect(() => {
    if (filterTanggal) {
      setTargetTanggal(filterTanggal);
      setTargetBulan(filterTanggal.slice(5, 7));
      setTargetTahun(filterTanggal.slice(0, 4));
    }
  }, [filterTanggal]);

  const tahunList = useMemo(() => {
    const set = new Set<string>(["2025", "2026", "2027"]);
    trips.forEach((t) => {
      if (t.tanggal && t.tanggal.length >= 4) set.add(t.tanggal.slice(0, 4));
    });
    return Array.from(set).sort();
  }, [trips]);

  const parsedTrips = useMemo(
    () => trips.map((t) => extractTripBreakdown(t, data.penumpang_dan_pendapatan)),
    [trips, data.penumpang_dan_pendapatan]
  );

  const { scopedTrips, labelPeriode } = useMemo(() => {
    if (periode === "TANGGAL") {
      return {
        scopedTrips: parsedTrips.filter((b) => b.tanggal === targetTanggal),
        labelPeriode: `Tanggal ${targetTanggal}`,
      };
    }
    if (periode === "MINGGU") {
      const prefix = `${targetTahun}-${targetBulan}`;
      return {
        scopedTrips: parsedTrips.filter((b) => b.tanggal.startsWith(prefix)),
        labelPeriode: `Mingguan · ${NAMA_BULAN[targetBulan]} ${targetTahun}`,
      };
    }
    if (periode === "BULAN") {
      return {
        scopedTrips: parsedTrips.filter((b) =>
          b.tanggal.startsWith(`${targetTahun}-`)
        ),
        labelPeriode: `Bulanan · Tahun ${targetTahun}`,
      };
    }
    return {
      scopedTrips: parsedTrips,
      labelPeriode: "Tahunan (Semua Tahun)",
    };
  }, [parsedTrips, periode, targetTanggal, targetBulan, targetTahun]);

  const summary = useMemo(() => {
    let sumPnp = 0;
    let sumRev = 0;
    let sumTunaiMurni = 0;
    let sumManual = 0;
    let sumPpt = 0;
    let sumNonTunai = 0;
    let sumRevTunai = 0;
    let sumRevNonTunai = 0;

    const catSummary: Record<
      CategoryKey,
      { tunaiPnp: number; nonTunaiPnp: number; filteredPnp: number; filteredRev: number }
    > = {
      UMUM: { tunaiPnp: 0, nonTunaiPnp: 0, filteredPnp: 0, filteredRev: 0 },
      PELAJAR: { tunaiPnp: 0, nonTunaiPnp: 0, filteredPnp: 0, filteredRev: 0 },
      BURUH: { tunaiPnp: 0, nonTunaiPnp: 0, filteredPnp: 0, filteredRev: 0 },
      LANSIA: { tunaiPnp: 0, nonTunaiPnp: 0, filteredPnp: 0, filteredRev: 0 },
      VETERAN: { tunaiPnp: 0, nonTunaiPnp: 0, filteredPnp: 0, filteredRev: 0 },
      DISABILITAS: { tunaiPnp: 0, nonTunaiPnp: 0, filteredPnp: 0, filteredRev: 0 },
    };

    scopedTrips.forEach((bd) => {
      const fm = getFilteredMetricFromBreakdown(bd, metode);
      sumPnp += fm.pnp;
      sumRev += fm.rev;
      sumTunaiMurni += bd.pnpTunaiMurni;
      sumManual += bd.pnpManual;
      sumPpt += bd.pnpPpt;
      sumNonTunai += bd.pnpNonTunai;
      sumRevTunai += bd.revTunaiGabungan;
      sumRevNonTunai += bd.revNonTunai;

      REKAP_CATEGORIES.forEach((c) => {
        catSummary[c].tunaiPnp += bd.katTunai[c];
        catSummary[c].nonTunaiPnp += bd.katNonTunai[c];
        catSummary[c].filteredPnp += fm.katPnp[c];
        catSummary[c].filteredRev += fm.katRev[c];
      });
    });

    return {
      sumPnp,
      sumRev,
      sumTunaiMurni,
      sumManual,
      sumPpt,
      sumNonTunai,
      sumRevTunai,
      sumRevNonTunai,
      catSummary,
    };
  }, [scopedTrips, metode]);

  const { tabelTitle, tabelSub, periodBuckets } = useMemo(() => {
    if (periode === "TANGGAL") {
      return {
        tabelTitle: `Rekapitulasi Per Tanggal (${targetTanggal})`,
        tabelSub: "Rincian harian pada tanggal terpilih",
        periodBuckets: [{ key: targetTanggal, label: targetTanggal, items: scopedTrips }],
      };
    }
    if (periode === "MINGGU") {
      const weeks = [
        { key: "W1", label: "Minggu ke-1 (Tgl 1–7)", min: 1, max: 7 },
        { key: "W2", label: "Minggu ke-2 (Tgl 8–14)", min: 8, max: 14 },
        { key: "W3", label: "Minggu ke-3 (Tgl 15–21)", min: 15, max: 21 },
        { key: "W4", label: "Minggu ke-4 (Tgl 22–28)", min: 22, max: 28 },
        { key: "W5", label: "Minggu ke-5 (Tgl 29–31)", min: 29, max: 31 },
      ];
      return {
        tabelTitle: `Rekapitulasi Per Minggu (${NAMA_BULAN[targetBulan]} ${targetTahun})`,
        tabelSub: "Pengelompokan Minggu ke-1 s/d Minggu ke-5",
        periodBuckets: weeks.map((w) => ({
          key: w.key,
          label: w.label,
          items: scopedTrips.filter((b) => {
            const day = Number(b.tanggal.slice(8, 10) || 0);
            return day >= w.min && day <= w.max;
          }),
        })),
      };
    }
    if (periode === "BULAN") {
      return {
        tabelTitle: `Rekapitulasi Per Bulan (Tahun ${targetTahun})`,
        tabelSub: `Januari – Desember ${targetTahun}`,
        periodBuckets: Object.keys(NAMA_BULAN)
          .sort()
          .map((m) => ({
            key: m,
            label: `${NAMA_BULAN[m]} ${targetTahun}`,
            items: scopedTrips.filter((b) => b.tanggal.slice(5, 7) === m),
          })),
      };
    }
    return {
      tabelTitle: "Rekapitulasi Per Tahun",
      tabelSub: "Seluruh tahun tercatat",
      periodBuckets: tahunList.map((y) => ({
        key: y,
        label: `Tahun ${y}`,
        items: scopedTrips.filter((b) => b.tanggal.startsWith(`${y}-`)),
      })),
    };
  }, [periode, targetTanggal, targetBulan, targetTahun, scopedTrips, tahunList]);

  const dailyAverage = useMemo(() => {
    let avgTrips = [];
    let pembagiHari = 1;
    let avgWindowDesc = "";

    if (avgPeriode === "MINGGU") {
      const minDay = (avgMingguKe - 1) * 7 + 1;
      const maxDay = avgMingguKe === 5 ? 31 : avgMingguKe * 7;
      const daysInMonth = new Date(
        Number(targetTahun),
        Number(targetBulan),
        0
      ).getDate();
      const actualMax = Math.min(maxDay, daysInMonth);
      pembagiHari = Math.max(1, actualMax - minDay + 1);
      avgTrips = parsedTrips.filter((b) => {
        if (!b.tanggal.startsWith(`${targetTahun}-${targetBulan}`)) return false;
        const d = Number(b.tanggal.slice(8, 10) || 0);
        return d >= minDay && d <= actualMax;
      });
      avgWindowDesc = `Minggu ke-${avgMingguKe} ${NAMA_BULAN[targetBulan]} ${targetTahun} (${pembagiHari} hari)`;
    } else if (avgPeriode === "BULAN") {
      pembagiHari = new Date(Number(targetTahun), Number(targetBulan), 0).getDate();
      avgTrips = parsedTrips.filter((b) =>
        b.tanggal.startsWith(`${targetTahun}-${targetBulan}`)
      );
      avgWindowDesc = `Bulan ${NAMA_BULAN[targetBulan]} ${targetTahun} (${pembagiHari} hari kalender)`;
    } else {
      const yNum = Number(targetTahun);
      const isLeap = (yNum % 4 === 0 && yNum % 100 !== 0) || yNum % 400 === 0;
      pembagiHari = isLeap ? 366 : 365;
      avgTrips = parsedTrips.filter((b) => b.tanggal.startsWith(`${targetTahun}-`));
      avgWindowDesc = `Tahun ${targetTahun} (${pembagiHari} hari)`;
    }

    let avgTotalPnp = 0;
    let avgTotalRev = 0;
    const avgCatPnp: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };

    avgTrips.forEach((bd) => {
      const fm = getFilteredMetricFromBreakdown(bd, metode);
      avgTotalPnp += fm.pnp;
      avgTotalRev += fm.rev;
      REKAP_CATEGORIES.forEach((c) => {
        avgCatPnp[c] += fm.katPnp[c];
      });
    });

    return {
      pembagiHari,
      avgWindowDesc,
      avgTotalPnp,
      avgTotalRev,
      avgCatPnp,
      globalDailyAvg: avgTotalPnp / pembagiHari,
      dailyRevAvg: Math.round(avgTotalRev / pembagiHari),
    };
  }, [avgPeriode, avgMingguKe, targetTahun, targetBulan, parsedTrips, metode]);

  const metodeLabels = {
    ALL: "Metode: Semua (Tunai + Non Tunai)",
    TUNAI: "Metode: Tunai (Pnp Tunai + Manual + PPT)",
    NONTUNAI: "Metode: Non Tunai",
  };

  return (
    <div className="space-y-6">
      {/* ===== DEBUG KATEGORI - HAPUS SETELAH SELESAI DEBUG ===== */}
      <div className="bg-yellow-50 p-5 rounded-xl border border-yellow-300 text-xs space-y-1">
        <div className="font-bold">DEBUG KATEGORI DARI API:</div>
        <div>UMUM: {data.penumpang_dan_pendapatan?.kategori_penumpang?.UMUM}</div>
        <div>PELAJAR: {data.penumpang_dan_pendapatan?.kategori_penumpang?.PELAJAR}</div>
        <div>BURUH: {data.penumpang_dan_pendapatan?.kategori_penumpang?.BURUH}</div>
        <div>LANSIA: {data.penumpang_dan_pendapatan?.kategori_penumpang?.LANSIA}</div>
        <div>VETERAN: {data.penumpang_dan_pendapatan?.kategori_penumpang?.VETERAN}</div>
        <div>DISABILITAS: {data.penumpang_dan_pendapatan?.kategori_penumpang?.DISABILITAS}</div>
        <div>Jumlah Trip: {trips.length}</div>
        <div>Trip ke-1 tanggal: {trips[0]?.tanggal}</div>
        <div>Trip ke-1 detail_halte: {JSON.stringify(trips[0]?.detail_halte)?.slice(0, 600)}</div>
        <div>Trip ke-1 kategori_rincian: {JSON.stringify((trips[0] as any)?.kategori_rincian)?.slice(0, 600)}</div>
        <div>Breakdown ke-1: {JSON.stringify(parsedTrips[0])?.slice(0, 600)}</div>
      </div>
      {/* ===== AKHIR DEBUG ===== */}

      {/* Filter Rekapitulasi */}
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Filter Rekapitulasi Penumpang &amp; Pendapatan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tunai = Pnp Tunai + Pnp Manual + Pnp PPT · Non Tunai = Pnp Non Tunai.
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
            {metodeLabels[metode]}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label
              htmlFor="rekapMetodeSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Metode Pembayaran
            </label>
            <select
              id="rekapMetodeSelect"
              value={metode}
              onChange={(e) =>
                setMetode(e.target.value as "ALL" | "TUNAI" | "NONTUNAI")
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="ALL">Semua (Tunai &amp; Non Tunai)</option>
              <option value="TUNAI">Tunai (Tunai + Manual + PPT)</option>
              <option value="NONTUNAI">Non Tunai</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="rekapPeriodeSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Periode Rekapitulasi
            </label>
            <select
              id="rekapPeriodeSelect"
              value={periode}
              onChange={(e) =>
                setPeriode(
                  e.target.value as "TANGGAL" | "MINGGU" | "BULAN" | "TAHUN"
                )
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="TANGGAL">Per Tanggal (Pencarian Tanggal)</option>
              <option value="MINGGU">Per Minggu (dalam Bulan &amp; Tahun)</option>
              <option value="BULAN">Per Bulan (dalam Tahun)</option>
              <option value="TAHUN">Per Tahun</option>
            </select>
          </div>

          {periode === "TANGGAL" && (
            <div>
              <label
                htmlFor="rekapTanggalInput"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pilih Tanggal
              </label>
              <input
                id="rekapTanggalInput"
                type="date"
                value={targetTanggal}
                onChange={(e) => setTargetTanggal(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 tabular-nums"
              />
            </div>
          )}

          {periode === "MINGGU" && (
            <div>
              <label
                htmlFor="rekapBulanSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pilih Bulan
              </label>
              <select
                id="rekapBulanSelect"
                value={targetBulan}
                onChange={(e) => setTargetBulan(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                {Object.entries(NAMA_BULAN).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(periode === "MINGGU" || periode === "BULAN") && (
            <div>
              <label
                htmlFor="rekapTahunSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pilih Tahun
              </label>
              <select
                id="rekapTahunSelect"
                value={targetTahun}
                onChange={(e) => setTargetTahun(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                {tahunList.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Ringkasan Total Penumpang & Pendapatan */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-sky-700 dark:text-sky-400">
              Total Penumpang Periode Terpilih
            </span>
            <span className="text-slate-500 dark:text-slate-400">{labelPeriode}</span>
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {fmtNum(summary.sumPnp)} Penumpang
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
            Tunai: {fmtNum(summary.sumTunaiMurni)} · Manual: {fmtNum(summary.sumManual)} · PPT: {fmtNum(summary.sumPpt)} · Non Tunai: {fmtNum(summary.sumNonTunai)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Total Pendapatan Periode Terpilih
            </span>
            <span className="text-slate-500 dark:text-slate-400">{labelPeriode}</span>
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {fmtRp(summary.sumRev)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
            Tunai (Tunai+Manual+PPT): {fmtRp(summary.sumRevTunai)} · Non Tunai: {fmtRp(summary.sumRevNonTunai)}
          </div>
        </div>
      </div>

      {/* Tabel Rekapitulasi per Kategori */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Rekapitulasi Penumpang &amp; Pendapatan per Kategori
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Umum · Pelajar · Buruh · Lansia · Veteran · Disabilitas
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Kategori Penumpang</th>
                <th className="py-2.5 px-4 text-right font-semibold">Pnp Tunai + Manual + PPT</th>
                <th className="py-2.5 px-4 text-right font-semibold">Pnp Non Tunai</th>
                <th className="py-2.5 px-4 text-right font-semibold">Total Penumpang (Filter)</th>
                <th className="py-2.5 px-4 text-right font-semibold">Total Pendapatan (Filter)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
              {REKAP_CATEGORIES.map((c) => {
                const row = summary.catSummary[c];
                return (
                  <tr key={c}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {c}
                    </td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(row.tunaiPnp)}</td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(row.nonTunaiPnp)}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-sky-700 dark:text-sky-400">
                      {fmtNum(row.filteredPnp)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400">
                      {fmtRp(row.filteredRev)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Rekapitulasi Berdasarkan Periode */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {tabelTitle}
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">{tabelSub}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Periode</th>
                <th className="py-2.5 px-4 text-right font-semibold">Umum</th>
                <th className="py-2.5 px-4 text-right font-semibold">Pelajar</th>
                <th className="py-2.5 px-4 text-right font-semibold">Buruh</th>
                <th className="py-2.5 px-4 text-right font-semibold">Lansia</th>
                <th className="py-2.5 px-4 text-right font-semibold">Veteran</th>
                <th className="py-2.5 px-4 text-right font-semibold">Disabilitas</th>
                <th className="py-2.5 px-4 text-right font-semibold">Total Penumpang</th>
                <th className="py-2.5 px-4 text-right font-semibold">Total Pendapatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
              {periodBuckets.map((bucket) => {
                let bPnp = 0;
                let bRev = 0;
                const bCat: Record<CategoryKey, number> = {
                  UMUM: 0,
                  PELAJAR: 0,
                  BURUH: 0,
                  LANSIA: 0,
                  VETERAN: 0,
                  DISABILITAS: 0,
                };
                bucket.items.forEach((bd) => {
                  const fm = getFilteredMetricFromBreakdown(bd, metode);
                  bPnp += fm.pnp;
                  bRev += fm.rev;
                  REKAP_CATEGORIES.forEach((c) => {
                    bCat[c] += fm.katPnp[c];
                  });
                });
                return (
                  <tr key={bucket.key}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {bucket.label}
                    </td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(bCat.UMUM)}</td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(bCat.PELAJAR)}</td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(bCat.BURUH)}</td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(bCat.LANSIA)}</td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(bCat.VETERAN)}</td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(bCat.DISABILITAS)}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-sky-700 dark:text-sky-400">
                      {fmtNum(bPnp)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400">
                      {fmtRp(bRev)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rata-Rata Penumpang dalam Sehari */}
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Rata-Rata Penumpang dalam Sehari
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Perhitungan rata-rata harian secara global dan per kategori berdasarkan periode Minggu, Bulan, atau Tahun.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Periode Rata-Rata Harian"
              value={avgPeriode}
              onChange={(e) =>
                setAvgPeriode(e.target.value as "MINGGU" | "BULAN" | "TAHUN")
              }
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="MINGGU">Periode Minggu (7 Hari)</option>
              <option value="BULAN">Periode Bulan (Bulan &amp; Tahun Terpilih)</option>
              <option value="TAHUN">Periode Tahun (Tahun Terpilih)</option>
            </select>

            {avgPeriode === "MINGGU" && (
              <select
                aria-label="Pilih Minggu"
                value={avgMingguKe}
                onChange={(e) => setAvgMingguKe(Number(e.target.value))}
                className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                <option value={1}>Minggu ke-1 (Tgl 1–7)</option>
                <option value={2}>Minggu ke-2 (Tgl 8–14)</option>
                <option value={3}>Minggu ke-3 (Tgl 15–21)</option>
                <option value={4}>Minggu ke-4 (Tgl 22–28)</option>
                <option value={5}>Minggu ke-5 (Tgl 29–31)</option>
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 border-t border-slate-200 dark:border-slate-800">
          <div className="pt-3">
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              Rata-Rata Global / Hari
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {dailyAverage.globalDailyAvg.toLocaleString("id-ID", {
                maximumFractionDigits: 1,
              })}{" "}
              Penumpang/hari
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pembagi: {dailyAverage.pembagiHari} hari
            </div>
          </div>

          <div className="pt-3">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Total Penumpang pada Periode Rata-Rata
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {fmtNum(dailyAverage.avgTotalPnp)} Penumpang
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {dailyAverage.avgWindowDesc}
            </div>
          </div>

          <div className="pt-3">
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Rata-Rata Pendapatan / Hari
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {fmtRp(dailyAverage.dailyRevAvg)}/hari
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Mengikuti filter metode pembayaran
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800 pt-2">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Kategori Penumpang</th>
                <th className="py-2.5 px-4 text-right font-semibold">
                  Total Penumpang Periode
                </th>
                <th className="py-2.5 px-4 text-right font-semibold">Jumlah Hari</th>
                <th className="py-2.5 px-4 text-right font-semibold">
                  Rata-Rata Penumpang / Hari
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
              {REKAP_CATEGORIES.map((c) => {
                const totCat = dailyAverage.avgCatPnp[c];
                const avgCat = totCat / dailyAverage.pembagiHari;
                return (
                  <tr key={c}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {c}
                    </td>
                    <td className="py-2.5 px-4 text-right">{fmtNum(totCat)}</td>
                    <td className="py-2.5 px-4 text-right">
                      {dailyAverage.pembagiHari} hari
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-sky-700 dark:text-sky-400">
                      {avgCat.toLocaleString("id-ID", {
                        maximumFractionDigits: 2,
                      })}{" "}
                      pnp/hari
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
