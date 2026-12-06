import { useEffect, useMemo, useState } from "react";
import { NAMA_BULAN } from "../data/demoData";
import type { DashboardData } from "../types/dashboard";
import {
  fmtNum,
  fmtRp,
  getDataOperasionalRecords,
  getTodayISO,
  getTripPassengerCount,
  resolvePramudiFromOperasional,
} from "../utils/dashboardLogic";

interface PerolehanEntityPageProps {
  entityType: "pramujasa" | "pramudi" | "armada";
  data: DashboardData;
  filterTanggal: string;
}

const LABELS = {
  pramujasa: {
    singular: "Pramujasa",
    titleIndiv: "Perolehan Penumpang Per Petugas Pramujasa",
    subtitleIndiv:
      "Pilih nama Pramujasa dan periode waktu (Hari Ini, Minggu, Bulan, atau Tahun) untuk melihat total perolehan penumpang.",
    selectLabel: "Nama Pramujasa",
    emptyOption: "-- Pilih Pramujasa --",
    selectedCardLabel: "Petugas Pramujasa Terpilih",
    rankTitle: "Peringkat Keseluruhan Perolehan Penumpang Pramujasa",
    rankColName: "Nama Pramujasa",
    emptyRank: "Belum ada data perolehan Pramujasa pada bulan & tahun terpilih",
  },
  pramudi: {
    singular: "Pramudi",
    titleIndiv: "Perolehan Penumpang Per Petugas Pramudi",
    subtitleIndiv:
      "Pilih nama Pramudi dan periode waktu (Hari Ini, Minggu, Bulan, atau Tahun) untuk melihat total perolehan penumpang.",
    selectLabel: "Nama Pramudi",
    emptyOption: "-- Pilih Pramudi --",
    selectedCardLabel: "Petugas Pramudi Terpilih",
    rankTitle: "Peringkat Keseluruhan Perolehan Penumpang Pramudi",
    rankColName: "Nama Pramudi",
    emptyRank: "Belum ada data perolehan Pramudi pada bulan & tahun terpilih",
  },
  armada: {
    singular: "Armada",
    titleIndiv: "Perolehan Penumpang Per Armada",
    subtitleIndiv:
      "Pilih No Lambung / Armada dan periode waktu (Hari Ini, Minggu, Bulan, atau Tahun) untuk melihat total perolehan penumpang.",
    selectLabel: "No Lambung / Armada",
    emptyOption: "-- Pilih Armada --",
    selectedCardLabel: "Armada Terpilih",
    rankTitle: "Peringkat Keseluruhan Perolehan Penumpang Armada",
    rankColName: "No Lambung / Armada",
    emptyRank: "Belum ada data perolehan Armada pada bulan & tahun terpilih",
  },
};

export function PerolehanEntityPage({
  entityType,
  data,
  filterTanggal,
}: PerolehanEntityPageProps) {
  const copy = LABELS[entityType];
  const rawTrips = data.rekonsiliasi?.per_perjalanan || [];
  const operasionalRecords = useMemo(() => getDataOperasionalRecords(data), [data]);
  const trips = useMemo(() => {
    if (entityType !== "pramudi") return rawTrips;
    return rawTrips.map((t) => ({
      ...t,
      pramudi: resolvePramudiFromOperasional(operasionalRecords, {
        id_perjalanan: t.id_perjalanan,
        tanggal: t.tanggal,
        armada: t.armada,
        rit: t.rit,
        fallback: t.pramudi,
      }),
    }));
  }, [rawTrips, operasionalRecords, entityType]);
  const todayRef = filterTanggal || getTodayISO();

  const { entityList, tahunList } = useMemo(() => {
    const entitySet = new Set<string>();
    const tahunSet = new Set<string>(["2025", "2026", "2027"]);
    trips.forEach((t) => {
      const val = String(t[entityType] || "").trim();
      if (val && val !== "-" && val.toUpperCase() !== "BELUM_TERDATA") entitySet.add(val);
      if (t.tanggal && t.tanggal.length >= 4) tahunSet.add(t.tanggal.slice(0, 4));
    });
    if (entityType === "pramudi") {
      operasionalRecords.forEach((op) => {
        const val = String(op.nama_pramudi || "").trim();
        if (val && val !== "-" && val.toUpperCase() !== "BELUM_TERDATA") entitySet.add(val);
        if (op.tanggal_operasional && op.tanggal_operasional.length >= 4) {
          tahunSet.add(op.tanggal_operasional.slice(0, 4));
        }
      });
    }
    return {
      entityList: Array.from(entitySet).sort(),
      tahunList: Array.from(tahunSet).sort(),
    };
  }, [trips, operasionalRecords, entityType]);

  const [selectedEntity, setSelectedEntity] = useState(entityList[0] || "");
  const [indivPeriode, setIndivPeriode] = useState<
    "HARI_INI" | "MINGGU" | "BULAN" | "TAHUN"
  >("HARI_INI");
  const [selMinggu, setSelMinggu] = useState(4);
  const [selBulan, setSelBulan] = useState("11");
  const [selTahun, setSelTahun] = useState("2026");

  const [rankBulan, setRankBulan] = useState("11");
  const [rankTahun, setRankTahun] = useState("2026");

  useEffect(() => {
    if (entityList.length > 0 && !entityList.includes(selectedEntity)) {
      setSelectedEntity(entityList[0]);
    }
  }, [entityList, selectedEntity]);

  const indivStats = useMemo(() => {
    let periodBadgeText = "";
    let windowDescText = "";
    let filtered = trips;

    if (indivPeriode === "HARI_INI") {
      periodBadgeText = `Periode: Sampai Hari Ini (${todayRef})`;
      windowDescText = `Tanggal operasional: ${todayRef}`;
      filtered = trips.filter(
        (t) =>
          String(t[entityType] || "").trim() === selectedEntity &&
          (!t.tanggal || t.tanggal === todayRef)
      );
    } else if (indivPeriode === "MINGGU") {
      const minDay = (selMinggu - 1) * 7 + 1;
      const maxDay = selMinggu === 5 ? 31 : selMinggu * 7;
      periodBadgeText = `Periode: Minggu ke-${selMinggu} · ${NAMA_BULAN[selBulan]} ${selTahun}`;
      windowDescText = `Minggu ke-${selMinggu} (Tgl ${minDay}–${maxDay}) ${NAMA_BULAN[selBulan]} ${selTahun}`;
      filtered = trips.filter((t) => {
        if (String(t[entityType] || "").trim() !== selectedEntity) return false;
        if (!t.tanggal || !t.tanggal.startsWith(`${selTahun}-${selBulan}`))
          return false;
        const day = Number(t.tanggal.slice(8, 10) || 0);
        return day >= minDay && day <= maxDay;
      });
    } else if (indivPeriode === "BULAN") {
      periodBadgeText = `Periode: ${NAMA_BULAN[selBulan]} ${selTahun}`;
      windowDescText = `Bulan ${NAMA_BULAN[selBulan]} Tahun ${selTahun}`;
      filtered = trips.filter(
        (t) =>
          String(t[entityType] || "").trim() === selectedEntity &&
          t.tanggal &&
          t.tanggal.startsWith(`${selTahun}-${selBulan}`)
      );
    } else {
      periodBadgeText = `Periode: Tahun ${selTahun}`;
      windowDescText = `Sepanjang Tahun ${selTahun}`;
      filtered = trips.filter(
        (t) =>
          String(t[entityType] || "").trim() === selectedEntity &&
          t.tanggal &&
          t.tanggal.startsWith(`${selTahun}-`)
      );
    }

    let indivPnp = 0;
    let indivRev = 0;
    filtered.forEach((t) => {
      indivPnp += getTripPassengerCount(t, entityType);
      indivRev += Number(t.pendapatan || 0);
    });

    const ritCount = filtered.length;
    const avg = ritCount > 0 ? indivPnp / ritCount : 0;

    return {
      periodBadgeText,
      windowDescText: selectedEntity
        ? windowDescText
        : "Silakan pilih nama terlebih dahulu",
      indivPnp,
      indivRev,
      ritCount,
      avg,
    };
  }, [
    indivPeriode,
    todayRef,
    trips,
    entityType,
    selectedEntity,
    selMinggu,
    selBulan,
    selTahun,
  ]);

  const rankedList = useMemo(() => {
    const rankPrefix = `${rankTahun}-${rankBulan}`;
    const map: Record<string, { name: string; rit: number; penumpang: number }> = {};

    trips.forEach((t) => {
      if (!t.tanggal || !t.tanggal.startsWith(rankPrefix)) return;
      const name = String(t[entityType] || "").trim();
      if (!name || name === "-") return;
      if (!map[name]) {
        map[name] = { name, rit: 0, penumpang: 0 };
      }
      map[name].rit += 1;
      map[name].penumpang += getTripPassengerCount(t, entityType);
    });

    return Object.values(map).sort(
      (a, b) => b.penumpang - a.penumpang || b.rit - a.rit
    );
  }, [trips, entityType, rankTahun, rankBulan]);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {copy.titleIndiv}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {copy.subtitleIndiv}
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
            {indivStats.periodBadgeText}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label
              htmlFor={`entitySelect-${entityType}`}
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {copy.selectLabel}
            </label>
            <select
              id={`entitySelect-${entityType}`}
              value={selectedEntity}
              onChange={(e) => setSelectedEntity(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">{copy.emptyOption}</option>
              {entityList.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={`indivPeriode-${entityType}`}
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Periode Waktu
            </label>
            <select
              id={`indivPeriode-${entityType}`}
              value={indivPeriode}
              onChange={(e) =>
                setIndivPeriode(
                  e.target.value as "HARI_INI" | "MINGGU" | "BULAN" | "TAHUN"
                )
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="HARI_INI">Sampai Hari Ini</option>
              <option value="MINGGU">Per Minggu</option>
              <option value="BULAN">Per Bulan</option>
              <option value="TAHUN">Per Tahun</option>
            </select>
          </div>

          {indivPeriode === "MINGGU" && (
            <div>
              <label
                htmlFor={`indivMinggu-${entityType}`}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pilih Minggu
              </label>
              <select
                id={`indivMinggu-${entityType}`}
                value={selMinggu}
                onChange={(e) => setSelMinggu(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                <option value={1}>Minggu ke-1 (Tgl 1–7)</option>
                <option value={2}>Minggu ke-2 (Tgl 8–14)</option>
                <option value={3}>Minggu ke-3 (Tgl 15–21)</option>
                <option value={4}>Minggu ke-4 (Tgl 22–28)</option>
                <option value={5}>Minggu ke-5 (Tgl 29–31)</option>
              </select>
            </div>
          )}

          {(indivPeriode === "MINGGU" || indivPeriode === "BULAN") && (
            <div>
              <label
                htmlFor={`indivBulan-${entityType}`}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pilih Bulan
              </label>
              <select
                id={`indivBulan-${entityType}`}
                value={selBulan}
                onChange={(e) => setSelBulan(e.target.value)}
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

          {indivPeriode !== "HARI_INI" && (
            <div>
              <label
                htmlFor={`indivTahun-${entityType}`}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pilih Tahun
              </label>
              <select
                id={`indivTahun-${entityType}`}
                value={selTahun}
                onChange={(e) => setSelTahun(e.target.value)}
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              {copy.selectedCardLabel}
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              {selectedEntity || "-"}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {indivStats.windowDescText}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Total Perolehan Penumpang
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {fmtNum(indivStats.indivPnp)} Penumpang
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Total Perjalanan: {fmtNum(indivStats.ritCount)} Rit
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Rata-Rata Penumpang / Rit
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {indivStats.avg.toLocaleString("id-ID", {
                maximumFractionDigits: 1,
              })}{" "}
              Penumpang/rit
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Total Pendapatan: {fmtRp(indivStats.indivRev)}
            </div>
          </div>
        </div>
      </div>

      {/* Peringkat Keseluruhan */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {copy.rankTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Diurutkan dari perolehan terbanyak sampai paling sedikit berdasarkan Bulan dan Tahun.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Bulan Peringkat"
              value={rankBulan}
              onChange={(e) => setRankBulan(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              {Object.entries(NAMA_BULAN).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter Tahun Peringkat"
              value={rankTahun}
              onChange={(e) => setRankTahun(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              {tahunList.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 w-20 font-semibold">Peringkat</th>
                <th className="py-2.5 px-4 font-semibold">{copy.rankColName}</th>
                <th className="py-2.5 px-4 text-right font-semibold">Jumlah Rit</th>
                <th className="py-2.5 px-4 text-right font-semibold">Rata-Rata / Rit</th>
                <th className="py-2.5 px-4 text-right font-semibold">Total Penumpang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
              {rankedList.length > 0 ? (
                rankedList.map((row, idx) => {
                  const avgPerRit = row.rit > 0 ? row.penumpang / row.rit : 0;
                  return (
                    <tr key={row.name}>
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-600 dark:text-slate-300">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {fmtNum(row.rit)} Rit
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {avgPerRit.toLocaleString("id-ID", {
                          maximumFractionDigits: 1,
                        })}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-sky-700 dark:text-sky-400">
                        {fmtNum(row.penumpang)} Penumpang
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-5 text-center text-slate-500">
                    {copy.emptyRank}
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
