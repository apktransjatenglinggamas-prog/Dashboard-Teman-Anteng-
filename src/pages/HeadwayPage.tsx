import { useEffect, useMemo, useState } from "react";
import type { ChartConfiguration } from "chart.js/auto";
import { ChartCanvas } from "../components/ChartCanvas";
import { NAMA_BULAN } from "../data/demoData";
import type { DashboardData, ThemeMode } from "../types/dashboard";
import {
  findOperasionalRecord,
  fmtNum,
  getDataOperasionalRecords,
  getDataPpaRecords,
  getMasterRitRecords,
  getTodayISO,
  normalizeArahLabel,
} from "../utils/dashboardLogic";

interface HeadwayPageProps {
  data: DashboardData;
  filterTanggal: string;
  theme: ThemeMode;
}

export function HeadwayPage({
  data,
  filterTanggal,
  theme,
}: HeadwayPageProps) {
  const ppaList = useMemo(() => getDataPpaRecords(data), [data]);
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

      ppaList.forEach((item) => {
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
    }, [ppaList, operasionalRecords, masterRecords]);

  const [searchTgl, setSearchTgl] = useState(
    ppaList[0]?.tanggal || "2026-11-27"
  );
  const [searchLambung, setSearchLambung] = useState(
    ppaList[0]?.armada || "LB01"
  );
  const [searchRit, setSearchRit] = useState(ppaList[0]?.rit || "R01");
  const [searchPramudi, setSearchPramudi] = useState(() => {
    const initOp = findOperasionalRecord(operasionalRecords, {
      id_perjalanan: ppaList[0]?.id_perjalanan,
      tanggal: ppaList[0]?.tanggal || "2026-11-27",
      armada: ppaList[0]?.armada || "LB01",
      rit: ppaList[0]?.rit || "R01",
    });
    return initOp?.nama_pramudi || (ppaList[0]?.pramudi !== "-" ? ppaList[0]?.pramudi : "") || "";
  });
  const [pramudiSource, setPramudiSource] = useState(
    "Otomatis dari DATA_OPERASIONAL"
  );

  const [avgPeriode, setAvgPeriode] = useState<
    "SEMUA" | "HARI_INI" | "MINGGU" | "BULAN" | "TAHUN"
  >("SEMUA");
  const [avgTanggal, setAvgTanggal] = useState(
    filterTanggal || ppaList[0]?.tanggal || getTodayISO()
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
      ppaList.find((p) => p.headway_pos !== null) || ppaList[0];
    if (!firstValid) return;

    const currentValid = ppaList.some(
      (p) =>
        (!searchTgl || p.tanggal === searchTgl) &&
        (!searchLambung || String(p.armada).toUpperCase() === searchLambung) &&
        (!searchRit || String(p.rit).toUpperCase() === searchRit)
    );
    if (!currentValid || (searchPramudi && !sortedPramudis.includes(searchPramudi))) {
      const nextTgl = firstValid.tanggal || "";
      const nextArm = String(firstValid.armada || "").toUpperCase();
      const nextRit = String(firstValid.rit || "").toUpperCase();
      setSearchTgl(nextTgl);
      setSearchLambung(nextArm);
      setSearchRit(nextRit);
      const matchedOp = findOperasionalRecord(operasionalRecords, {
        id_perjalanan: firstValid.id_perjalanan,
        tanggal: nextTgl,
        armada: nextArm,
        rit: nextRit,
      });
      const nextPramudi =
        matchedOp?.nama_pramudi ||
        (firstValid.pramudi && firstValid.pramudi !== "-" ? firstValid.pramudi : "");
      setSearchPramudi(nextPramudi);
      setPramudiSource("Otomatis dari DATA_OPERASIONAL & Data_PPA");
    }
  }, [ppaList, operasionalRecords, sortedPramudis, searchTgl, searchLambung, searchRit, searchPramudi]);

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

    const matchedPpa =
      (candidateId
        ? ppaList.find((p) => {
            const pid = String(p.id_perjalanan || "").toUpperCase();
            return pid === candidateId.toUpperCase() || pid.split("-GANTI-")[0] === candidateId.toUpperCase();
          })
        : undefined) ||
      (opMatchesSelectedDate && matchedOp?.id_perjalanan
        ? ppaList.find(
            (p) =>
              String(p.id_perjalanan || "").toUpperCase() ===
              matchedOp.id_perjalanan.toUpperCase()
          )
        : undefined) ||
      ppaList.find(
        (p) =>
          (!searchTgl || p.tanggal === searchTgl) &&
          (!searchLambung ||
            String(p.armada).toUpperCase() === searchLambung) &&
          (!searchRit || String(p.rit).toUpperCase() === searchRit) &&
          (!searchPramudi ||
            String(p.pramudi || "").toUpperCase() ===
              searchPramudi.toUpperCase())
      ) ||
      ppaList.find(
        (p) =>
          (!searchTgl || p.tanggal === searchTgl) &&
          (!searchLambung ||
            String(p.armada).toUpperCase() === searchLambung) &&
          (!searchRit || String(p.rit).toUpperCase() === searchRit)
      );

    const finalPramudi =
      matchedOp?.nama_pramudi ||
      (matchedPpa?.pramudi && matchedPpa.pramudi !== "-" ? matchedPpa.pramudi : "") ||
      searchPramudi ||
      "-";

    const arahText = matchedPpa
      ? matchedPpa.arah
      : matchedMaster
        ? normalizeArahLabel(matchedMaster)
        : searchLambung
          ? normalizeArahLabel({ armada: searchLambung, rit: searchRit })
          : "-";

    return {
      headwayVal: matchedPpa?.headway_pos ?? null,
      posPpa: matchedPpa?.pos_ppa || "-",
      jamTibaPos: matchedPpa?.jam_tiba_pos || "-",
      finalPramudi,
      arahText,
      idPerjalanan:
        matchedOp?.id_perjalanan ||
        matchedPpa?.id_perjalanan ||
        (candidateId || "-"),
      posInfo: matchedPpa
        ? matchedPpa.keterangan || "Tercatat pada Data_PPA"
        : "Belum ada catatan pada Data_PPA",
    };
  }, [operasionalRecords, masterRecords, ppaList, searchTgl, searchLambung, searchRit, searchPramudi]);

  const { periodLabel, filtered, arah1, arah2, groupedList, chartConfig } =
    useMemo(() => {
      let pLabel = "Periode: Semua Data";
      if (avgPeriode === "HARI_INI") pLabel = `Periode: Tanggal ${avgTanggal}`;
      else if (avgPeriode === "MINGGU")
        pLabel = `Periode: Minggu ke-${avgMinggu} (${NAMA_BULAN[avgBulan]} ${avgTahun})`;
      else if (avgPeriode === "BULAN")
        pLabel = `Periode: ${NAMA_BULAN[avgBulan]} ${avgTahun}`;
      else if (avgPeriode === "TAHUN") pLabel = `Periode: Tahun ${avgTahun}`;

      const items = ppaList.filter((item) => {
        if (item.headway_pos === null) return false;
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

      const a1 = items.filter((i) => i.arah === "BUKATEJA - BULUPITU");
      const a2 = items.filter((i) => i.arah === "BULUPITU - BUKATEJA");

      const a1Hw = a1.length
        ? a1.reduce((s, x) => s + Number(x.headway_pos || 0), 0) / a1.length
        : 0;
      const a2Hw = a2.length
        ? a2.reduce((s, x) => s + Number(x.headway_pos || 0), 0) / a2.length
        : 0;

      const lambungLabels = Array.from(new Set(items.map((i) => i.armada))).sort();
      const d1 = lambungLabels.map((lb) => {
        const sub = items.filter(
          (i) => i.armada === lb && i.arah === "BUKATEJA - BULUPITU"
        );
        return sub.length
          ? Number(
              (
                sub.reduce((s, x) => s + Number(x.headway_pos || 0), 0) /
                sub.length
              ).toFixed(1)
            )
          : 0;
      });
      const d2 = lambungLabels.map((lb) => {
        const sub = items.filter(
          (i) => i.armada === lb && i.arah === "BULUPITU - BUKATEJA"
        );
        return sub.length
          ? Number(
              (
                sub.reduce((s, x) => s + Number(x.headway_pos || 0), 0) /
                sub.length
              ).toFixed(1)
            )
          : 0;
      });

      const cfg: ChartConfiguration = {
        type: "bar",
        data: {
          labels: lambungLabels,
          datasets: [
            {
              label: "BUKATEJA → BULUPITU (Menit)",
              data: d1,
              backgroundColor: "#0284c7",
              borderRadius: 6,
            },
            {
              label: "BULUPITU → BUKATEJA (Menit)",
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
          pos_ppa: string;
          count: number;
          sumHeadway: number;
        }
      > = {};

      items.forEach((item) => {
        const key = `${item.armada}|${item.pramudi}|${item.rit}|${item.arah}`;
        if (!groupMap[key]) {
          groupMap[key] = {
            armada: item.armada,
            pramudi: item.pramudi,
            rit: item.rit,
            arah: item.arah,
            pos_ppa: item.pos_ppa,
            count: 0,
            sumHeadway: 0,
          };
        }
        groupMap[key].count += 1;
        groupMap[key].sumHeadway += Number(item.headway_pos || 0);
      });

      const list = Object.values(groupMap).sort(
        (a, b) =>
          a.armada.localeCompare(b.armada) ||
          a.rit.localeCompare(b.rit) ||
          a.pramudi.localeCompare(b.pramudi)
      );

      return {
        periodLabel: pLabel,
        filtered: items,
        arah1: { count: a1.length, avgHw: a1Hw },
        arah2: { count: a2.length, avgHw: a2Hw },
        groupedList: list,
        chartConfig: cfg,
      };
    }, [
      ppaList,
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
              Pencarian Headway Armada Per Armada / Lambung
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mengambil data jarak antar-armada di Pos PPA dari Data_PPA dan mencocokkan Pramudi dari DATA_OPERASIONAL (ID_PERJALANAN, No. Lambung &amp; Rit).
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
            Sumber: Data_PPA &amp; DATA_OPERASIONAL
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="headwaySearchTanggal"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Tanggal
            </label>
            <select
              id="headwaySearchTanggal"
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
              htmlFor="headwaySearchLambung"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              No Lambung
            </label>
            <select
              id="headwaySearchLambung"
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
              htmlFor="headwaySearchRit"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Rit ke-
            </label>
            <select
              id="headwaySearchRit"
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
              htmlFor="headwaySearchPramudi"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Pramudi (Terisi Otomatis / Pilih)
            </label>
            <select
              id="headwaySearchPramudi"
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
              Headway Armada Hasil Pencarian
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {searchResult.headwayVal !== null
                ? `${searchResult.headwayVal.toLocaleString("id-ID")} Menit`
                : "Belum Tersedia"}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Pos PPA: {searchResult.posPpa} · Jam Tiba Pos: {searchResult.jamTibaPos}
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
              Status: {pramudiSource}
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
              Pantauan Pos PPA
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
              {searchResult.posPpa} ({searchResult.jamTibaPos})
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {searchResult.posInfo}
            </div>
          </div>
        </div>
      </div>

      {/* Average & Chart */}
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Rata-Rata Headway Armada per Rit, Lambung &amp; Arah
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evaluasi jarak antar-armada di Pos PPA (menit) per arah perjalanan berdasarkan periode waktu, No Lambung, dan Pramudi.
            </p>
          </div>
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            {periodLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label
              htmlFor="headwayAvgPeriodeSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Periode Waktu
            </label>
            <select
              id="headwayAvgPeriodeSelect"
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
                htmlFor="headwayAvgTanggalInput"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Tanggal
              </label>
              <input
                id="headwayAvgTanggalInput"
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
                htmlFor="headwayAvgMingguSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Minggu ke-
              </label>
              <select
                id="headwayAvgMingguSelect"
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
                htmlFor="headwayAvgBulanSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Bulan
              </label>
              <select
                id="headwayAvgBulanSelect"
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
                htmlFor="headwayAvgTahunSelect"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Tahun
              </label>
              <select
                id="headwayAvgTahunSelect"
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
              htmlFor="headwayAvgArahSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Filter Arah
            </label>
            <select
              id="headwayAvgArahSelect"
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
              htmlFor="headwayAvgLambungSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Filter No Lambung
            </label>
            <select
              id="headwayAvgLambungSelect"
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
              htmlFor="headwayAvgPramudiSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Filter Pramudi
            </label>
            <select
              id="headwayAvgPramudiSelect"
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
                {arah1.avgHw.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                Menit
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {arah1.count} Catatan Pos PPA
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
                {arah2.avgHw.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                Menit
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {arah2.count} Catatan Pos PPA
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Arah 2
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-3">
            Grafik Rata-Rata Headway Armada per Lambung &amp; Arah (Menit)
          </h4>
          {filtered.length > 0 ? (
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
            Rekap Rata-Rata Headway Armada per Rit, Lambung &amp; Arah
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
                <th className="py-2.5 px-4 font-semibold">Pos PPA</th>
                <th className="py-2.5 px-4 text-right font-semibold">Jumlah Trip</th>
                <th className="py-2.5 px-4 text-right font-semibold">
                  Rata-Rata Headway (Mnt)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
              {groupedList.length > 0 ? (
                groupedList.map((g) => {
                  const avgHw = Number((g.sumHeadway / g.count).toFixed(1));
                  return (
                    <tr key={`${g.armada}-${g.pramudi}-${g.rit}-${g.arah}`}>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {g.armada}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-indigo-700 dark:text-indigo-300">
                        {g.pramudi}
                      </td>
                      <td className="py-2.5 px-4">{g.rit}</td>
                      <td className="py-2.5 px-4">{g.arah}</td>
                      <td className="py-2.5 px-4">{g.pos_ppa || "-"}</td>
                      <td className="py-2.5 px-4 text-right">
                        {fmtNum(g.count)} Trip
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-bold ${
                          avgHw > 15
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {avgHw.toLocaleString("id-ID", {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}{" "}
                        mnt
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-5 text-center text-slate-500">
                    Belum ada data headway pada filter periode terpilih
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
