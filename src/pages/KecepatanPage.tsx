import { useEffect, useMemo, useState } from "react";
import type { ChartConfiguration } from "chart.js/auto";
import { ChartCanvas } from "../components/ChartCanvas";
import { NAMA_BULAN } from "../data/demoData";
import type { DashboardData, ThemeMode } from "../types/dashboard";
import {
  computeTripMetrics,
  findOperasionalRecord,
  fmtNum,
  getDataOperasionalRecords,
  getMasterRitRecords,
  getTodayISO,
  normalizeArahLabel,
} from "../utils/dashboardLogic";

interface KecepatanPageProps {
  data: DashboardData;
  filterTanggal: string;
  theme: ThemeMode;
}

export function KecepatanPage({
  data,
  filterTanggal,
  theme,
}: KecepatanPageProps) {
  const trips = data.rekonsiliasi?.per_perjalanan || [];
  const masterRecords = useMemo(() => getMasterRitRecords(data), [data]);
  const operasionalRecords = useMemo(() => getDataOperasionalRecords(data), [data]);

  const { sortedDates, sortedLambungs, sortedRits, sortedPramudis, sortedTahuns } =
    useMemo(() => {
      const tanggalSet = new Set<string>([getTodayISO(), "2026-11-27"]);
      const lambungSet = new Set<string>([
        "LB01", "LB02", "LB03", "LB04", "LB05", "LB06",
        "LB07", "LB08", "LB09", "LB10", "LB11", "LB12",
      ]);
      const ritSet = new Set<string>(["R01", "R02", "R03", "R04", "R05", "R06"]);
      const pramudiSet = new Set<string>();
      const tahunSet = new Set<string>(["2025", "2026", "2027"]);

      trips.forEach((item) => {
        if (item.tanggal) {
          tanggalSet.add(item.tanggal);
          if (item.tanggal.length >= 4) tahunSet.add(item.tanggal.slice(0, 4));
        }
        if (item.armada && item.armada !== "-")
          lambungSet.add(String(item.armada).toUpperCase());
        if (item.rit && item.rit !== "-")
          ritSet.add(String(item.rit).toUpperCase());
        const pr = String(item.pramudi || "").trim();
        if (pr && pr !== "-" && pr.toUpperCase() !== "BELUM_TERDATA")
          pramudiSet.add(pr);
      });

      operasionalRecords.forEach((op) => {
        if (op.tanggal_operasional) {
          tanggalSet.add(op.tanggal_operasional);
          if (op.tanggal_operasional.length >= 4)
            tahunSet.add(op.tanggal_operasional.slice(0, 4));
        }
        if (op.id_armada && op.id_armada !== "-")
          lambungSet.add(String(op.id_armada).toUpperCase());
        if (op.id_rit && op.id_rit !== "-")
          ritSet.add(String(op.id_rit).toUpperCase());
        const pr = String(op.nama_pramudi || "").trim();
        if (pr && pr !== "-" && pr.toUpperCase() !== "BELUM_TERDATA")
          pramudiSet.add(pr);
      });

      masterRecords.forEach((item) => {
        if (item.armada && item.armada !== "-")
          lambungSet.add(String(item.armada).toUpperCase());
        if (item.rit && item.rit !== "-")
          ritSet.add(String(item.rit).toUpperCase());
      });

      return {
        sortedDates: Array.from(tanggalSet).sort().reverse(),
        sortedLambungs: Array.from(lambungSet).sort(),
        sortedRits: Array.from(ritSet).sort(),
        sortedPramudis: Array.from(pramudiSet).sort(),
        sortedTahuns: Array.from(tahunSet).sort(),
      };
    }, [trips, operasionalRecords, masterRecords]);

  const [searchTgl, setSearchTgl] = useState(trips[0]?.tanggal || "2026-11-27");
  const [searchLambung, setSearchLambung] = useState(trips[0]?.armada || "LB01");
  const [searchRit, setSearchRit] = useState(trips[0]?.rit || "R01");
  const [searchPramudi, setSearchPramudi] = useState(() => {
    const initOp = findOperasionalRecord(operasionalRecords, {
      id_perjalanan: trips[0]?.id_perjalanan,
      tanggal: trips[0]?.tanggal || "2026-11-27",
      armada: trips[0]?.armada || "LB01",
      rit: trips[0]?.rit || "R01",
    });
    return initOp?.nama_pramudi || "";
  });
  const [pramudiSource, setPramudiSource] = useState(
    "Otomatis dari DATA_OPERASIONAL"
  );

  const [avgPeriode, setAvgPeriode] = useState<
    "SEMUA" | "HARI_INI" | "MINGGU" | "BULAN" | "TAHUN"
  >("SEMUA");
  const [avgTanggal, setAvgTanggal] = useState(
    filterTanggal || trips[0]?.tanggal || getTodayISO()
  );
  const [avgMinggu, setAvgMinggu] = useState(4);
  const [avgBulan, setAvgBulan] = useState("11");
  const [avgTahun, setAvgTahun] = useState("2026");
  const [avgArah, setAvgArah] = useState("");
  const [avgLambung, setAvgLambung] = useState("");
  const [avgPramudi, setAvgPramudi] = useState("");

  useEffect(() => {
    if (filterTanggal) {
      setAvgTanggal(filterTanggal);
    }
  }, [filterTanggal]);

  useEffect(() => {
    const firstValid =
      trips.find(
        (t) =>
          Number(t.kecepatan_rata_rata ?? 0) > 0 ||
          Number(t.waktu_tempuh_pos ?? t.waktu_tempuh_total ?? 0) > 0
      ) || trips[0];
    if (!firstValid) return;

    const currentValid = trips.some(
      (t) =>
        (!searchTgl || t.tanggal === searchTgl) &&
        (!searchLambung || String(t.armada).toUpperCase() === searchLambung) &&
        (!searchRit || String(t.rit).toUpperCase() === searchRit)
    );
    if (!currentValid || (searchPramudi && !sortedPramudis.includes(searchPramudi))) {
      const nextTgl = firstValid.tanggal || "";
      const nextArmada = String(firstValid.armada || "").toUpperCase();
      const nextRit = String(firstValid.rit || "").toUpperCase();
      setSearchTgl(nextTgl);
      setSearchLambung(nextArmada);
      setSearchRit(nextRit);
      const matchedOp = findOperasionalRecord(operasionalRecords, {
        id_perjalanan: firstValid.id_perjalanan,
        tanggal: nextTgl,
        armada: nextArmada,
        rit: nextRit,
      });
      const nextPramudi = matchedOp?.nama_pramudi || firstValid.pramudi || "";
      setSearchPramudi(
        nextPramudi && nextPramudi !== "-" && nextPramudi.toUpperCase() !== "BELUM_TERDATA"
          ? nextPramudi
          : ""
      );
      setPramudiSource(
        matchedOp?.nama_pramudi
          ? "Otomatis dari DATA_OPERASIONAL"
          : "Dari catatan perjalanan"
      );
    }
  }, [trips, operasionalRecords, sortedPramudis, searchTgl, searchLambung, searchRit, searchPramudi]);

  function syncMasterFromSelection(
    nextTgl: string,
    nextLambung: string,
    nextRit: string
  ) {
    let resolvedRit = nextRit;
    if (nextTgl && nextLambung && !resolvedRit) {
      const autoOpRit = findOperasionalRecord(operasionalRecords, {
        tanggal: nextTgl,
        armada: nextLambung,
      });
      const autoRitEntry =
        autoOpRit?.id_rit ||
        masterRecords.find(
          (m) => m.tanggal === nextTgl && m.armada === nextLambung
        )?.rit ||
        masterRecords.find((m) => m.armada === nextLambung)?.rit;
      if (autoRitEntry) {
        resolvedRit = autoRitEntry;
        setSearchRit(autoRitEntry);
      }
    }

    const candidateId =
      nextTgl && nextLambung && resolvedRit
        ? `KOR01-${nextLambung}${resolvedRit}${nextTgl.replace(/-/g, "")}`
        : "";
    const matchedOp =
      nextLambung && resolvedRit
        ? findOperasionalRecord(operasionalRecords, {
            id_perjalanan: candidateId,
            tanggal: nextTgl,
            armada: nextLambung,
            rit: resolvedRit,
          })
        : undefined;

    if (matchedOp?.nama_pramudi) {
      setSearchPramudi(matchedOp.nama_pramudi);
      setPramudiSource("Otomatis dari DATA_OPERASIONAL");
    } else {
      setSearchPramudi("");
      setPramudiSource("Belum dipilih");
    }
  }

  function handleSearchPramudiChange(nextPramudi: string) {
    setSearchPramudi(nextPramudi);
    if (!nextPramudi) {
      setPramudiSource("Belum dipilih");
      return;
    }

    const currentCandidateId =
      searchTgl && searchLambung && searchRit
        ? `KOR01-${searchLambung}${searchRit}${searchTgl.replace(/-/g, "")}`
        : "";
    const currentOp =
      searchLambung && searchRit
        ? findOperasionalRecord(operasionalRecords, {
            id_perjalanan: currentCandidateId,
            tanggal: searchTgl,
            armada: searchLambung,
            rit: searchRit,
            pramudi: nextPramudi,
          })
        : undefined;
    if (
      currentOp &&
      String(currentOp.nama_pramudi || "").toUpperCase() === nextPramudi.toUpperCase()
    ) {
      setPramudiSource("Sesuai DATA_OPERASIONAL");
      return;
    }

    const byPramudi =
      findOperasionalRecord(operasionalRecords, {
        tanggal: searchTgl,
        pramudi: nextPramudi,
      }) ||
      findOperasionalRecord(operasionalRecords, {
        pramudi: nextPramudi,
      });

    if (byPramudi) {
      if (byPramudi.tanggal_operasional) setSearchTgl(byPramudi.tanggal_operasional);
      if (byPramudi.id_armada && byPramudi.id_armada !== "-")
        setSearchLambung(byPramudi.id_armada);
      if (byPramudi.id_rit && byPramudi.id_rit !== "-")
        setSearchRit(byPramudi.id_rit);
      setPramudiSource("Sesuai DATA_OPERASIONAL");
    } else {
      setPramudiSource("Dipilih manual pada filter Pramudi");
    }
  }

  const searchResult = useMemo(() => {
    const candidateId =
      searchTgl && searchLambung && searchRit
        ? `KOR01-${searchLambung}${searchRit}${searchTgl.replace(/-/g, "")}`
        : "";
    const matchedOp =
      searchLambung && searchRit
        ? findOperasionalRecord(operasionalRecords, {
            id_perjalanan: candidateId,
            tanggal: searchTgl,
            armada: searchLambung,
            rit: searchRit,
            pramudi: searchPramudi,
          })
        : undefined;

    const matchedMaster =
      searchLambung && searchRit
        ? masterRecords.find(
            (m) =>
              m.tanggal === searchTgl &&
              m.armada === searchLambung &&
              m.rit === searchRit
          ) ||
          masterRecords.find(
            (m) => m.armada === searchLambung && m.rit === searchRit
          ) ||
          masterRecords.find((m) => m.armada === searchLambung)
        : undefined;

    const opMatchesSelectedDate =
      !searchTgl ||
      !matchedOp?.tanggal_operasional ||
      matchedOp.tanggal_operasional === searchTgl;

    const matchedTrip =
      (candidateId
        ? trips.find((t) => {
            const tid = String(t.id_perjalanan || "").toUpperCase();
            return tid === candidateId.toUpperCase() || tid.split("-GANTI-")[0] === candidateId.toUpperCase();
          })
        : undefined) ||
      (opMatchesSelectedDate && matchedOp?.id_perjalanan
        ? trips.find(
            (t) =>
              String(t.id_perjalanan || "").toUpperCase() ===
              matchedOp.id_perjalanan.toUpperCase()
          )
        : undefined) ||
      trips.find(
        (t) =>
          (!searchTgl || t.tanggal === searchTgl) &&
          (!searchLambung ||
            String(t.armada).toUpperCase() === searchLambung) &&
          (!searchRit || String(t.rit).toUpperCase() === searchRit) &&
          (!searchPramudi ||
            String(t.pramudi || "").toUpperCase() ===
              searchPramudi.toUpperCase())
      ) ||
      trips.find(
        (t) =>
          (!searchTgl || t.tanggal === searchTgl) &&
          (!searchLambung ||
            String(t.armada).toUpperCase() === searchLambung) &&
          (!searchRit || String(t.rit).toUpperCase() === searchRit)
      );

    const finalPramudi =
      matchedOp?.nama_pramudi || matchedTrip?.pramudi || searchPramudi || "-";
    const arahText = normalizeArahLabel({
      arah: matchedMaster?.arah || matchedTrip?.arah,
      terminal_awal:
        matchedMaster?.terminal_awal || matchedOp?.terminal_awal || matchedTrip?.terminal_awal,
      terminal_akhir:
        matchedMaster?.terminal_akhir || matchedOp?.terminal_akhir || matchedTrip?.terminal_akhir,
      armada: searchLambung,
      rit: searchRit,
    });

    const metrics = matchedTrip
      ? computeTripMetrics(matchedTrip, masterRecords, operasionalRecords)
      : null;
    const kecVal = metrics && metrics.kecepatanKmh > 0 ? metrics.kecepatanKmh : null;
    const jarakKm = metrics
      ? metrics.jarakKm
      : arahText.startsWith("BULUPITU")
        ? 29
        : 43;
    const efektifMnt = metrics
      ? metrics.waktuPos > 0
        ? metrics.waktuPos
        : metrics.waktuTotal
      : 0;

    return {
      kecVal,
      jarakKm,
      efektifMnt,
      finalPramudi,
      arahText,
      jamBrg:
        matchedTrip?.jam_berangkat_aktual ||
        matchedOp?.jam_berangkat ||
        matchedMaster?.jam_berangkat ||
        matchedTrip?.jam_berangkat ||
        "-",
      jamTiba: matchedTrip?.jam_tiba_akhir || "-",
      posPpa: matchedTrip?.pos_ppa || "-",
      jamTibaPos: matchedTrip?.jam_tiba_pos || "-",
      idPerjalanan:
        matchedOp?.id_perjalanan ||
        matchedTrip?.id_perjalanan ||
        (candidateId || "-"),
    };
  }, [operasionalRecords, masterRecords, trips, searchTgl, searchLambung, searchRit, searchPramudi]);

  const { periodLabel, enriched, arah1, arah2, groupedList, chartConfig } =
    useMemo(() => {
      let pLabel = "Periode: Semua Data";
      if (avgPeriode === "HARI_INI") pLabel = `Periode: Tanggal ${avgTanggal}`;
      else if (avgPeriode === "MINGGU")
        pLabel = `Periode: Minggu ke-${avgMinggu} (${NAMA_BULAN[avgBulan]} ${avgTahun})`;
      else if (avgPeriode === "BULAN")
        pLabel = `Periode: ${NAMA_BULAN[avgBulan]} ${avgTahun}`;
      else if (avgPeriode === "TAHUN") pLabel = `Periode: Tahun ${avgTahun}`;

      const filtered = trips
        .map((t) => computeTripMetrics(t, masterRecords, operasionalRecords))
        .filter((item) => {
          if (item.kecepatanKmh <= 0) return false;
          if (avgPeriode === "HARI_INI" && avgTanggal && item.tanggal !== avgTanggal)
            return false;
          if (avgPeriode === "MINGGU") {
            if (!item.tanggal || !item.tanggal.startsWith(`${avgTahun}-${avgBulan}`))
              return false;
            const d = Number(item.tanggal.slice(8, 10) || 0);
            const minD = (avgMinggu - 1) * 7 + 1;
            const maxD = avgMinggu === 5 ? 31 : avgMinggu * 7;
            if (d < minD || d > maxD) return false;
          }
          if (avgPeriode === "BULAN") {
            if (!item.tanggal || !item.tanggal.startsWith(`${avgTahun}-${avgBulan}`))
              return false;
          }
          if (avgPeriode === "TAHUN") {
            if (!item.tanggal || !item.tanggal.startsWith(`${avgTahun}-`))
              return false;
          }
          if (avgArah && item.arah !== avgArah) return false;
          if (avgLambung && String(item.armada).toUpperCase() !== avgLambung)
            return false;
          if (
            avgPramudi &&
            String(item.pramudi).toUpperCase() !== avgPramudi.toUpperCase()
          )
            return false;
          return true;
        });

      const a1 = filtered.filter((i) => i.arah === "BUKATEJA - BULUPITU");
      const a2 = filtered.filter((i) => i.arah === "BULUPITU - BUKATEJA");

      const a1Kec = a1.length
        ? a1.reduce((s, x) => s + x.kecepatanKmh, 0) / a1.length
        : 0;
      const a1Tempuh = a1.length
        ? a1.reduce((s, x) => s + (x.waktuPos > 0 ? x.waktuPos : x.waktuTotal), 0) /
          a1.length
        : 0;
      const a2Kec = a2.length
        ? a2.reduce((s, x) => s + x.kecepatanKmh, 0) / a2.length
        : 0;
      const a2Tempuh = a2.length
        ? a2.reduce((s, x) => s + (x.waktuPos > 0 ? x.waktuPos : x.waktuTotal), 0) /
          a2.length
        : 0;

      const lambungLabels = Array.from(
        new Set(filtered.map((i) => i.armada))
      ).sort();
      const d1 = lambungLabels.map((lb) => {
        const sub = filtered.filter(
          (i) => i.armada === lb && i.arah === "BUKATEJA - BULUPITU"
        );
        return sub.length
          ? Number(
              (sub.reduce((s, x) => s + x.kecepatanKmh, 0) / sub.length).toFixed(1)
            )
          : 0;
      });
      const d2 = lambungLabels.map((lb) => {
        const sub = filtered.filter(
          (i) => i.armada === lb && i.arah === "BULUPITU - BUKATEJA"
        );
        return sub.length
          ? Number(
              (sub.reduce((s, x) => s + x.kecepatanKmh, 0) / sub.length).toFixed(1)
            )
          : 0;
      });

      const cfg: ChartConfiguration = {
        type: "bar",
        data: {
          labels: lambungLabels,
          datasets: [
            {
              label: "BUKATEJA → BULUPITU (km/jam)",
              data: d1,
              backgroundColor: "#0284c7",
              borderRadius: 6,
            },
            {
              label: "BULUPITU → BUKATEJA (km/jam)",
              data: d2,
              backgroundColor: "#059669",
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true } },
        },
      };

      const groupMap: Record<
        string,
        {
          armada: string;
          pramudi: string;
          rit: string;
          arah: string;
          count: number;
          sumJarak: number;
          sumTempuh: number;
          sumKec: number;
        }
      > = {};

      filtered.forEach((item) => {
        const key = `${item.armada}|${item.pramudi}|${item.rit}|${item.arah}`;
        const efektifMnt = item.waktuPos > 0 ? item.waktuPos : item.waktuTotal;
        if (!groupMap[key]) {
          groupMap[key] = {
            armada: item.armada,
            pramudi: item.pramudi,
            rit: item.rit,
            arah: item.arah,
            count: 0,
            sumJarak: 0,
            sumTempuh: 0,
            sumKec: 0,
          };
        }
        groupMap[key].count += 1;
        groupMap[key].sumJarak += item.jarakKm;
        groupMap[key].sumTempuh += efektifMnt;
        groupMap[key].sumKec += item.kecepatanKmh;
      });

      const list = Object.values(groupMap).sort(
        (a, b) =>
          a.armada.localeCompare(b.armada) ||
          a.rit.localeCompare(b.rit) ||
          a.pramudi.localeCompare(b.pramudi)
      );

      return {
        periodLabel: pLabel,
        enriched: filtered,
        arah1: { count: a1.length, avgKec: a1Kec, avgTempuh: a1Tempuh },
        arah2: { count: a2.length, avgKec: a2Kec, avgTempuh: a2Tempuh },
        groupedList: list,
        chartConfig: cfg,
      };
    }, [
      trips,
      masterRecords,
      operasionalRecords,
      avgPeriode,
      avgTanggal,
      avgMinggu,
      avgBulan,
      avgTahun,
      avgArah,
      avgLambung,
      avgPramudi,
    ]);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pencarian Kecepatan Rata-Rata Per Armada / Lambung
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih Tanggal, No Lambung, Rit ke-, atau Pramudi. Sistem otomatis mencocokkan DATA_OPERASIONAL (ID_PERJALANAN, No. Lambung &amp; Rit).
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
            Referensi Pramudi: DATA_OPERASIONAL
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="kecepatanSearchTanggal"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Tanggal
            </label>
            <select
              id="kecepatanSearchTanggal"
              value={searchTgl}
              onChange={(e) => {
                setSearchTgl(e.target.value);
                syncMasterFromSelection(e.target.value, searchLambung, searchRit);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">-- Pilih Tanggal --</option>
              {sortedDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="kecepatanSearchLambung"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              No Lambung
            </label>
            <select
              id="kecepatanSearchLambung"
              value={searchLambung}
              onChange={(e) => {
                setSearchLambung(e.target.value);
                syncMasterFromSelection(searchTgl, e.target.value, searchRit);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">-- Pilih No Lambung --</option>
              {sortedLambungs.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="kecepatanSearchRit"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Rit ke-
            </label>
            <select
              id="kecepatanSearchRit"
              value={searchRit}
              onChange={(e) => {
                setSearchRit(e.target.value);
                syncMasterFromSelection(searchTgl, searchLambung, e.target.value);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">-- Pilih Rit --</option>
              {sortedRits.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="kecepatanSearchPramudi"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Pramudi (Terisi Otomatis / Pilih)
            </label>
            <select
              id="kecepatanSearchPramudi"
              value={searchPramudi}
              onChange={(e) => handleSearchPramudiChange(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">-- Otomatis / Pilih Pramudi --</option>
              {sortedPramudis.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              Kecepatan Rata-Rata Hasil Pencarian
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {searchResult.kecVal !== null
                ? `${searchResult.kecVal.toLocaleString("id-ID", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })} km/jam`
                : "Belum Tersedia"}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Jarak: {searchResult.jarakKm} km · Tempuh:{" "}
              {searchResult.efektifMnt > 0 ? `${searchResult.efektifMnt} mnt` : "-"}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
              Pramudi Bertugas (DATA_OPERASIONAL)
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              {searchResult.finalPramudi}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sumber: {pramudiSource}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Arah Perjalanan
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
              {searchResult.arahText}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
              ID: {searchResult.idPerjalanan}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Jadwal &amp; Pos PPA
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-1 font-mono">
              {searchResult.jamBrg} → {searchResult.jamTiba}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pos: {searchResult.posPpa} ({searchResult.jamTibaPos})
            </div>
          </div>
        </div>
      </div>

      {/* Average & Chart */}
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Rata-Rata Kecepatan Pramudi per Rit, Lambung &amp; Arah
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evaluasi rata-rata kecepatan (km/jam) per arah perjalanan berdasarkan periode waktu, No Lambung, dan Pramudi.
            </p>
          </div>
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            {periodLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label
              htmlFor="kecepatanAvgPeriodeSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Periode Waktu
            </label>
            <select
              id="kecepatanAvgPeriodeSelect"
              value={avgPeriode}
              onChange={(e) =>
                setAvgPeriode(
                  e.target.value as
                    | "SEMUA"
                    | "HARI_INI"
                    | "MINGGU"
                    | "BULAN"
                    | "TAHUN"
                )
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="SEMUA">Semua Periode</option>
              <option value="HARI_INI">Per Tanggal / Hari Ini</option>
              <option value="MINGGU">Per Minggu</option>
              <option value="BULAN">Per Bulan</option>
              <option value="TAHUN">Per Tahun</option>
            </select>
          </div>

          {avgPeriode === "HARI_INI" && (
            <div>
              <label
                htmlFor="kecepatanAvgTanggalInput"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Tanggal
              </label>
              <input
                id="kecepatanAvgTanggalInput"
                type="date"
                value={avgTanggal}
                onChange={(e) => setAvgTanggal(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 tabular-nums"
              />
            </div>
          )}

          {avgPeriode === "MINGGU" && (
            <div>
              <label
                htmlFor="kecepatanAvgMingguSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Minggu ke-
              </label>
              <select
                id="kecepatanAvgMingguSelect"
                value={avgMinggu}
                onChange={(e) => setAvgMinggu(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                <option value={1}>Minggu ke-1 (1–7)</option>
                <option value={2}>Minggu ke-2 (8–14)</option>
                <option value={3}>Minggu ke-3 (15–21)</option>
                <option value={4}>Minggu ke-4 (22–28)</option>
                <option value={5}>Minggu ke-5 (29–31)</option>
              </select>
            </div>
          )}

          {(avgPeriode === "MINGGU" || avgPeriode === "BULAN") && (
            <div>
              <label
                htmlFor="kecepatanAvgBulanSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Bulan
              </label>
              <select
                id="kecepatanAvgBulanSelect"
                value={avgBulan}
                onChange={(e) => setAvgBulan(e.target.value)}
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

          {(avgPeriode === "MINGGU" ||
            avgPeriode === "BULAN" ||
            avgPeriode === "TAHUN") && (
            <div>
              <label
                htmlFor="kecepatanAvgTahunSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Tahun
              </label>
              <select
                id="kecepatanAvgTahunSelect"
                value={avgTahun}
                onChange={(e) => setAvgTahun(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
              >
                {sortedTahuns.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="kecepatanAvgArahSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Filter Arah
            </label>
            <select
              id="kecepatanAvgArahSelect"
              value={avgArah}
              onChange={(e) => setAvgArah(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">Semua Arah</option>
              <option value="BUKATEJA - BULUPITU">BUKATEJA → BULUPITU</option>
              <option value="BULUPITU - BUKATEJA">BULUPITU → BUKATEJA</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="kecepatanAvgLambungSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Filter No Lambung
            </label>
            <select
              id="kecepatanAvgLambungSelect"
              value={avgLambung}
              onChange={(e) => setAvgLambung(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">Semua Lambung</option>
              {sortedLambungs.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="kecepatanAvgPramudiSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Filter Pramudi
            </label>
            <select
              id="kecepatanAvgPramudiSelect"
              value={avgPramudi}
              onChange={(e) => setAvgPramudi(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">Semua Pramudi</option>
              {sortedPramudis.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                Rata-Rata Arah BUKATEJA → BULUPITU
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {arah1.avgKec.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                km/jam
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {arah1.count} Perjalanan · Tempuh:{" "}
                {arah1.avgTempuh.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                mnt
              </div>
            </div>
            <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
              Arah 1
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Rata-Rata Arah BULUPITU → BUKATEJA
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {arah2.avgKec.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                km/jam
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {arah2.count} Perjalanan · Tempuh:{" "}
                {arah2.avgTempuh.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                mnt
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Arah 2
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-3">
            Grafik Rata-Rata Kecepatan per Lambung &amp; Arah (km/jam)
          </h4>
          {enriched.length > 0 ? (
            <ChartCanvas config={chartConfig} theme={theme} heightClass="h-64" />
          ) : (
            <div className="h-40 flex items-center justify-center text-xs text-slate-500">
              Belum ada data untuk grafik pada filter periode terpilih.
            </div>
          )}
        </div>
      </div>

      {/* Tabel Rekap */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Rekap Rata-Rata Kecepatan Pramudi per Rit, Lambung &amp; Arah
          </h3>
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
            {groupedList.length} Kelompok
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">No Lambung</th>
                <th className="py-2.5 px-4 font-semibold">Pramudi Bertugas</th>
                <th className="py-2.5 px-4 font-semibold">Rit ke-</th>
                <th className="py-2.5 px-4 font-semibold">Arah Perjalanan</th>
                <th className="py-2.5 px-4 text-right font-semibold">Jumlah Trip</th>
                <th className="py-2.5 px-4 text-right font-semibold">
                  Rata-Rata Jarak (km)
                </th>
                <th className="py-2.5 px-4 text-right font-semibold">
                  Rata-Rata Tempuh (Mnt)
                </th>
                <th className="py-2.5 px-4 text-right font-semibold">
                  Kecepatan Rata-Rata (km/jam)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
              {groupedList.length > 0 ? (
                groupedList.map((g) => (
                  <tr key={`${g.armada}-${g.pramudi}-${g.rit}-${g.arah}`}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {g.armada}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-indigo-700 dark:text-indigo-300">
                      {g.pramudi}
                    </td>
                    <td className="py-2.5 px-4">{g.rit}</td>
                    <td className="py-2.5 px-4">{g.arah}</td>
                    <td className="py-2.5 px-4 text-right">
                      {fmtNum(g.count)} Trip
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {(g.sumJarak / g.count).toLocaleString("id-ID", {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{" "}
                      km
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {(g.sumTempuh / g.count).toLocaleString("id-ID", {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{" "}
                      mnt
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-sky-700 dark:text-sky-400">
                      {(g.sumKec / g.count).toLocaleString("id-ID", {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{" "}
                      km/jam
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-5 text-center text-slate-500">
                    Belum ada data kecepatan pada filter periode terpilih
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
