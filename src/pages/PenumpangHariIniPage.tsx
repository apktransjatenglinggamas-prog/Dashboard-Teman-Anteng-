import { useMemo } from "react";
import type { ChartConfiguration } from "chart.js/auto";
import { ChartCanvas } from "../components/ChartCanvas";
import { REKAP_CATEGORIES, REKAP_TARIF } from "../data/demoData";
import type { DashboardData, ThemeMode } from "../types/dashboard";
import { fmtNum, fmtRp, getTodayISO } from "../utils/dashboardLogic";

interface PenumpangHariIniPageProps {
  data: DashboardData;
  filterTanggal: string;
  theme: ThemeMode;
}

export function PenumpangHariIniPage({
  data,
  filterTanggal,
  theme,
}: PenumpangHariIniPageProps) {
  const tanggalDipilih =
    filterTanggal ||
    (data.meta?.filter_tanggal && data.meta.filter_tanggal !== "SEMUA"
      ? data.meta.filter_tanggal
      : data.meta?.filter_tanggal || getTodayISO());
  const kpi = data.kpi;
  const trips = data.rekonsiliasi?.per_perjalanan || [];
  const tripsHariIni =
    filterTanggal && filterTanggal !== "SEMUA"
      ? trips.filter((t) => !t.tanggal || String(t.tanggal).includes(filterTanggal))
      : trips;

  const totalPnp =
    tripsHariIni.length > 0 &&
    tripsHariIni.some((t) => Number(t.penumpang_kasir || t.penumpang_pramujasa || 0) > 0)
      ? tripsHariIni.reduce(
          (acc, t) => acc + Number(t.penumpang_kasir || t.penumpang_pramujasa || 0),
          0
        )
      : kpi.total_penumpang_kasir || kpi.total_penumpang_pramujasa || 0;

  const totalRev =
    tripsHariIni.length > 0 && tripsHariIni.some((t) => Number(t.pendapatan || 0) > 0)
      ? tripsHariIni.reduce((acc, t) => acc + Number(t.pendapatan || 0), 0)
      : kpi.total_pendapatan || 0;

  const kapBus = Number(data.target?.kapasitas_bus || 40);
  const jumlahRit =
    tripsHariIni.length > 0
      ? tripsHariIni.length
      : Number(kpi.total_perjalanan || 0) || (trips.length > 0 ? trips.length : 1);
  const totalKapasitas = jumlahRit * kapBus;
  const loadFactorPct = totalKapasitas > 0 ? (totalPnp / totalKapasitas) * 100 : 0;
  const clampedBarPct = Math.max(0, Math.min(100, loadFactorPct));

  const katMap = data.penumpang_dan_pendapatan?.kategori_penumpang;
  const pnpItems = useMemo(() => {
    const list = REKAP_CATEGORIES.map((cat) => ({
      cat,
      val: Number((katMap as any)?.[cat] || 0),
    }));
    let sumKat = list.reduce((a, b) => a + b.val, 0);
    // FIX: jangan pernah lempar semua ke UMUM (list[0]) kalau katMap 0.
    // Hitung ulang dari kategori_rincian + detail_halte per trip.
    if (sumKat === 0) {
      const agg: Record<string, number> = {};
      REKAP_CATEGORIES.forEach((c) => (agg[c] = 0));
      trips.forEach((t: any) => {
        const kr = t.kategori_rincian;
        if (kr) {
          const tunai = kr.tunai || {};
          const nontunai = kr.nontunai || {};
          const manual = kr.manual || {};
          REKAP_CATEGORIES.forEach((c) => {
            agg[c] +=
              Number(tunai[c] || 0) + Number(nontunai[c] || 0) + Number(manual[c] || 0);
          });
        }
        const hList = Array.isArray(t.detail_halte) ? t.detail_halte : [];
        // Hanya pakai detail_halte kalau kategori_rincian trip ini kosong,
        // supaya tidak double-count.
        const krSum = kr
          ? REKAP_CATEGORIES.reduce(
              (a, c) =>
                a +
                Number((kr.tunai || {})[c] || 0) +
                Number((kr.nontunai || {})[c] || 0) +
                Number((kr.manual || {})[c] || 0),
              0
            )
          : 0;
        if (krSum === 0) {
          hList.forEach((h: any) => {
            agg["UMUM"] += Number(h.umum || 0);
            agg["PELAJAR"] += Number(h.pelajar || 0);
            agg["BURUH"] += Number(h.buruh || 0);
            agg["LANSIA"] += Number(h.lansia || 0);
            agg["VETERAN"] += Number(h.veteran || 0);
            agg["DISABILITAS"] += Number(h.disabilitas || 0);
          });
        }
      });
      list.forEach((item) => {
        item.val = agg[item.cat] || 0;
      });
    }
    // Kalau dari semua sumber tetap 0, biarkan 0. JANGAN isi list[0] = totalPnp.
    return list;
  }, [katMap, trips]);

  const totalKatPnp = pnpItems.reduce((acc, item) => acc + item.val, 0) || 1;
  const avgTarifEfektif =
    totalRev > 0 && totalPnp > 0 ? Math.round(totalRev / totalPnp) : 3500;
  const revItems = useMemo(
    () =>
      pnpItems.map((item) => ({
        ...item,
        estRev:
          totalRev > 0
            ? Math.round((item.val / totalKatPnp) * totalRev)
            : item.val * (REKAP_TARIF[item.cat] ?? avgTarifEfektif),
      })),
    [pnpItems, totalRev, totalKatPnp, avgTarifEfektif]
  );
  const totalPendapatanRealtime = useMemo(
    () => revItems.reduce((acc, item) => acc + item.estRev, 0),
    [revItems]
  );

  const armadaChartConfig: ChartConfiguration = useMemo(() => {
    const armadaMap: Record<string, number> = {};
    trips.forEach((t) => {
      const arm = t.armada || "Lainnya";
      const pnp = Number(t.penumpang_kasir || t.penumpang_pramujasa || 0);
      armadaMap[arm] = (armadaMap[arm] || 0) + pnp;
    });
    const labels = Object.keys(armadaMap).sort();
    const values = labels.map((k) => armadaMap[k]);

    return {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Total Penumpang",
            data: values,
            backgroundColor: "#0284c7",
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    };
  }, [trips]);

  const { sortedPnpPramujasa, sortedRevPramujasa } = useMemo(() => {
    const map: Record<string, { nama: string; penumpang: number; pendapatan: number }> = {};
    trips.forEach((t) => {
      const rawPj = String(t.pramujasa || "").trim();
      if (
        !rawPj ||
        rawPj === "-" ||
        rawPj.toUpperCase() === "BELUM_TERDATA" ||
        rawPj.toUpperCase() === "NULL"
      ) {
        return;
      }
      const nama = rawPj;
      if (!map[nama]) {
        map[nama] = { nama, penumpang: 0, pendapatan: 0 };
      }
      const pnp = Number(t.penumpang_pramujasa || t.penumpang_kasir || 0);
      const rev = Number(t.pendapatan || 0);
      map[nama].penumpang += pnp;
      map[nama].pendapatan += rev;
    });
    const list = Object.values(map);
    return {
      sortedPnpPramujasa: [...list].sort((a, b) => b.penumpang - a.penumpang),
      sortedRevPramujasa: [...list].sort((a, b) => b.pendapatan - a.pendapatan),
    };
  }, [trips]);

  const halteData = useMemo(() => {
    const rawHalte = data.penumpang_dan_pendapatan?.top_halte || [];
    const fromTopMap: Record<string, number> = {};
    rawHalte.forEach((h) => {
      const nama = String(
        h.nama_halte || h.halte_nama || h.halte || h.nama || h.id_halte || ""
      ).trim();
      const jumlah = Number(
        h.penumpang ??
          h.total_penumpang ??
          h.total_naik ??
          h.naik ??
          h.jumlah ??
          h.total ??
          0
      );
      if (nama && nama !== "-" && jumlah > 0) {
        fromTopMap[nama] = (fromTopMap[nama] || 0) + jumlah;
      }
    });

    const fromTopList = Object.entries(fromTopMap)
      .map(([nama, jumlah]) => ({ nama, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah);

    if (fromTopList.length > 0) {
      return fromTopList;
    }

    const halteMap: Record<string, number> = {};
    trips.forEach((tr) => {
      const hList = Array.isArray(tr.detail_halte) ? tr.detail_halte : [];
      hList.forEach((h) => {
        const nama = String(
          h.nama_halte || h.halte_nama || h.halte || h.nama || h.id_halte || ""
        ).trim();
        if (!nama || nama === "-") return;
        const sumKat =
          Number(h.umum || 0) +
          Number(h.pelajar || 0) +
          Number(h.buruh || 0) +
          Number(h.lansia || 0) +
          Number(h.veteran || 0) +
          Number(h.disabilitas || 0);
        const naik =
          sumKat > 0
            ? sumKat
            : Number(h.total_naik ?? h.naik ?? h.penumpang ?? h.total_penumpang ?? 0);
        const cnt = naik + Number(h.turun || 0);
        if (cnt > 0) {
          halteMap[nama] = (halteMap[nama] || 0) + cnt;
        }
      });
    });

    return Object.entries(halteMap)
      .map(([nama, jumlah]) => ({ nama, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah);
  }, [data.penumpang_dan_pendapatan?.top_halte, trips]);

  const halteChartConfig: ChartConfiguration = useMemo(() => {
    return {
      type: "bar",
      data: {
        labels: halteData.map((h) => h.nama),
        datasets: [
          {
            label: "Total Penumpang",
            data: halteData.map((h) => h.jumlah),
            backgroundColor: "#059669",
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    };
  }, [halteData]);

  const semuaKendala = data.kendala_armada?.items || [];
  const kendalaHariIni = filterTanggal
    ? semuaKendala.filter(
        (k) => !k.tanggal || String(k.tanggal).indexOf(filterTanggal) === 0
      )
    : semuaKendala;
  const topHalteCount = halteData.length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-sky-700 dark:text-sky-400">
              Total Penumpang Realtime
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {tanggalDipilih}
            </span>
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {fmtNum(totalPnp)} Penumpang
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Rincian Penumpang per Kategori
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {pnpItems.map((item) => (
                <div
                  key={item.cat}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1"
                >
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                    {item.cat}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {fmtNum(item.val)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Total Pendapatan Realtime
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {tanggalDipilih}
            </span>
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {fmtRp(totalPendapatanRealtime)}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Estimasi Pendapatan per Kategori
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {revItems.map((item) => (
                <div
                  key={item.cat}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex items-center justify-between gap-1"
                >
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                    {item.cat}
                  </span>
                  <span className="font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                    {fmtRp(item.estRev)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                Load Factor Realtime
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {tanggalDipilih}
              </span>
            </div>
            <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
              {loadFactorPct.toFixed(1)}%
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
              {fmtNum(totalPnp)} Penumpang / {fmtNum(totalKapasitas)} Kapasitas ({fmtNum(jumlahRit)} Rit)
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                Kapasitas Standar / Rit
              </span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {fmtNum(kapBus)} Kursi
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-500 dark:bg-amber-400 rounded-full transition-all duration-300"
                style={{ width: `${clampedBarPct.toFixed(1)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Perolehan Total Penumpang per Lambung / Armada
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Grafik Batang
          </span>
        </div>
        <ChartCanvas config={armadaChartConfig} theme={theme} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Perolehan Penumpang per Petugas Pramujasa
            </h2>
            <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
              Tertinggi – Terendah
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 w-12 font-semibold">No</th>
                  <th className="py-2.5 px-4 font-semibold">Petugas Pramujasa</th>
                  <th className="py-2.5 px-4 text-right font-semibold">Total Penumpang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                {sortedPnpPramujasa.length > 0 ? (
                  sortedPnpPramujasa.map((p, idx) => (
                    <tr
                      key={p.nama}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/40"
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {p.nama}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-sky-700 dark:text-sky-400 tabular-nums">
                        {fmtNum(p.penumpang)} Penumpang
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-5 text-center text-slate-500">
                      Belum ada data petugas pramujasa
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Perolehan Pendapatan per Petugas Pramujasa
            </h2>
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Tertinggi – Terendah
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 w-12 font-semibold">No</th>
                  <th className="py-2.5 px-4 font-semibold">Petugas Pramujasa</th>
                  <th className="py-2.5 px-4 text-right font-semibold">Total Pendapatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                {sortedRevPramujasa.length > 0 ? (
                  sortedRevPramujasa.map((p, idx) => (
                    <tr
                      key={p.nama}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/40"
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {p.nama}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {fmtRp(p.pendapatan)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-5 text-center text-slate-500">
                      Belum ada data pendapatan petugas pramujasa
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Total Penumpang per Halte (Tertinggi – Terendah)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Grafik Batang
          </span>
        </div>
        {topHalteCount > 0 ? (
          <ChartCanvas config={halteChartConfig} theme={theme} />
        ) : (
          <div className="h-40 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            Belum ada data naik/turun per halte pada periode terpilih.
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Kendala Armada Hari Ini
          </h2>
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
            {kendalaHariIni.length} Kendala Tercatat
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Tanggal</th>
                <th className="py-2.5 px-4 font-semibold">Armada</th>
                <th className="py-2.5 px-4 font-semibold">Jenis Kendala</th>
                <th className="py-2.5 px-4 font-semibold">Prioritas</th>
                <th className="py-2.5 px-4 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
              {kendalaHariIni.length > 0 ? (
                kendalaHariIni.map((k, idx) => (
                  <tr
                    key={`${k.armada}-${idx}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900/40"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums">
                      {k.tanggal || tanggalDipilih}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {k.armada || "-"}
                    </td>
                    <td className="py-2.5 px-4">{k.jenis_kendala || "-"}</td>
                    <td className="py-2.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                        {k.prioritas || "-"}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">{k.keterangan || "-"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-5 text-center text-slate-500">
                    Tidak ada kendala armada pada tanggal {tanggalDipilih}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
