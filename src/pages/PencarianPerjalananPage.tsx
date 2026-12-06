import { useEffect, useMemo, useRef, useState } from "react";
import type { DashboardData } from "../types/dashboard";
import {
  findOperasionalRecord,
  fmtNum,
  getDataOperasionalRecords,
  getDataPpaRecords,
  getTodayISO,
} from "../utils/dashboardLogic";

interface PencarianPerjalananPageProps {
  data: DashboardData;
}

function parseMinutesHHMM(val?: string | null): number | null {
  const s = String(val || "").trim();
  const m = s.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (Number.isNaN(hh) || Number.isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

function parseFlexibleMinutes(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") return Number.isNaN(val) ? null : val;
  const s = String(val).trim();
  if (!s || s === "-" || s.toUpperCase() === "NULL") return null;

  const mJamMenit = s.match(
    /^(\d+(?:[.,]\d+)?)\s*jam(?:\s*(\d+(?:[.,]\d+)?)\s*(?:menit|mnt|min|m)?)?$/i
  );
  if (mJamMenit) {
    const jVal = parseFloat(mJamMenit[1].replace(",", "."));
    const mVal = mJamMenit[2] ? parseFloat(mJamMenit[2].replace(",", ".")) : 0;
    if (!Number.isNaN(jVal) && !Number.isNaN(mVal)) {
      return Math.round((jVal * 60 + mVal) * 10) / 10;
    }
  }

  const mDur = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (mDur) {
    const hh = parseInt(mDur[1], 10);
    const mm = parseInt(mDur[2], 10);
    const ss = mDur[3] ? parseInt(mDur[3], 10) : 0;
    if (!Number.isNaN(hh) && !Number.isNaN(mm) && !Number.isNaN(ss) && mm < 60 && ss < 60) {
      return Math.round((hh * 60 + mm + ss / 60) * 10) / 10;
    }
  }

  const sNorm = s.replace(/,/g, ".");
  const mNum = sNorm.match(/^([+-]?\d+(?:\.\d+)?)(?:\s*(?:menit|mnt|min|m))?$/i);
  if (mNum) {
    const n = parseFloat(mNum[1]);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

function pickFirstFlexibleMinutes(
  obj: Record<string, unknown> | undefined,
  keys: string[]
): number | null {
  if (!obj) return null;
  for (let i = 0; i < keys.length; i++) {
    const parsed = parseFlexibleMinutes(obj[keys[i]]);
    if (parsed !== null) return parsed;
  }
  return null;
}

function formatDurasiJamMenit(menit?: number | null): string {
  if (menit === null || menit === undefined || Number.isNaN(Number(menit))) {
    return "-";
  }
  const totalMenit = Math.round(Number(menit));
  if (totalMenit < 0) return "-";
  if (totalMenit < 60) {
    return `${totalMenit} menit`;
  }
  const jam = Math.floor(totalMenit / 60);
  const sisaMenit = totalMenit % 60;
  return sisaMenit > 0 ? `${jam} jam ${sisaMenit} menit` : `${jam} jam`;
}

function getMasterJarakKm(
  armada: string,
  rit: string,
  termAwal: string,
  tripJarak?: number
): number {
  if (tripJarak && Number(tripJarak) > 0) return Number(tripJarak);
  const arm = String(armada || "").toUpperCase();
  const ritNum = Number(String(rit || "").replace(/\D/g, "") || 0);
  const isBpStartBus = [
    "LB08",
    "LB09",
    "LB10",
    "LB11",
    "LB12",
    "LB13",
    "LB14",
  ].some((prefix) => arm.startsWith(prefix));
  if (ritNum > 0) {
    const isEvenRit = ritNum % 2 === 0;
    if (isBpStartBus) {
      return isEvenRit ? 43 : 29;
    }
    return isEvenRit ? 29 : 43;
  }
  return termAwal === "BULUPITU" ? 29 : 43;
}

export function PencarianPerjalananPage({ data }: PencarianPerjalananPageProps) {
  const trips = data.rekonsiliasi?.per_perjalanan || [];
  const ppaRecords = useMemo(() => getDataPpaRecords(data), [data]);
  const operasionalRecords = useMemo(() => getDataOperasionalRecords(data), [data]);
  const allKendala = data.kendala_armada?.items || [];

  const { sortedDates, sortedKoridors, sortedLambungs, sortedRits, sortedPramudis } = useMemo(() => {
    const tanggalSet = new Set<string>([getTodayISO(), "2026-11-27"]);
    const koridorSet = new Set<string>(["KOR01"]);
    const lambungSet = new Set<string>([
      "LB01", "LB02", "LB03", "LB04", "LB05", "LB06",
      "LB07", "LB08", "LB09", "LB10", "LB11", "LB12",
      "LB13", "LB14", "LBC01",
    ]);
    const ritSet = new Set<string>(["R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08"]);
    const pramudiSet = new Set<string>();

    trips.forEach((t) => {
      if (t.tanggal) tanggalSet.add(t.tanggal);
      if (t.koridor) koridorSet.add(t.koridor);
      if (t.armada && t.armada !== "-") lambungSet.add(t.armada);
      if (t.rit && t.rit !== "-") ritSet.add(t.rit);
      const pr = String(t.pramudi || "").trim();
      if (pr && pr !== "-" && pr.toUpperCase() !== "BELUM_TERDATA") pramudiSet.add(pr);
    });

    operasionalRecords.forEach((op) => {
      if (op.tanggal_operasional) tanggalSet.add(op.tanggal_operasional);
      if (op.id_koridor) koridorSet.add(op.id_koridor);
      if (op.id_armada && op.id_armada !== "-") lambungSet.add(op.id_armada);
      if (op.id_rit && op.id_rit !== "-") ritSet.add(op.id_rit);
      const pr = String(op.nama_pramudi || "").trim();
      if (pr && pr !== "-" && pr.toUpperCase() !== "BELUM_TERDATA") pramudiSet.add(pr);
    });

    return {
      sortedDates: Array.from(tanggalSet).sort().reverse(),
      sortedKoridors: Array.from(koridorSet).sort(),
      sortedLambungs: Array.from(lambungSet).sort(),
      sortedRits: Array.from(ritSet).sort(),
      sortedPramudis: Array.from(pramudiSet).sort(),
    };
  }, [trips, operasionalRecords]);

  const [tanggal, setTanggal] = useState(trips[0]?.tanggal || getTodayISO());
  const [koridor, setKoridor] = useState(trips[0]?.koridor || "KOR01");
  const [lambung, setLambung] = useState(trips[0]?.armada || "LB01");
  const [rit, setRit] = useState(trips[0]?.rit || "R01");
  const [searchPramudi, setSearchPramudi] = useState("");
  const userChangedRef = useRef(false);

  useEffect(() => {
    if (trips.length === 0) return;
    const first = trips[0];
    if (!userChangedRef.current) {
      const currentMatched = trips.some(
        (t) =>
          (t.tanggal === tanggal &&
            t.koridor === koridor &&
            t.armada === lambung &&
            t.rit === rit) ||
          String(t.id_perjalanan || "").toUpperCase() ===
            `${koridor}-${lambung}${rit}${tanggal.replace(/-/g, "")}`.toUpperCase()
      );
      if (!currentMatched && first) {
        if (first.tanggal) setTanggal(first.tanggal);
        if (first.koridor) setKoridor(first.koridor);
        if (first.armada && first.armada !== "-") setLambung(first.armada);
        if (first.rit && first.rit !== "-") setRit(first.rit);
        return;
      }
    }
    if (first?.tanggal && !sortedDates.includes(tanggal)) {
      setTanggal(first.tanggal);
    }
    if (first?.armada && !sortedLambungs.includes(lambung)) {
      setLambung(first.armada);
    }
    if (first?.rit && !sortedRits.includes(rit)) {
      setRit(first.rit);
    }
  }, [trips, sortedDates, sortedLambungs, sortedRits, tanggal, koridor, lambung, rit]);

  const isComplete = Boolean(tanggal && koridor && lambung && rit);
  const generatedId = isComplete
    ? `${koridor}-${lambung}${rit}${tanggal.replace(/-/g, "")}`
    : "-";

  const trip = useMemo(() => {
    if (!isComplete) return undefined;
    const targetUpper = generatedId.toUpperCase();
    return (
      trips.find(
        (t) => String(t.id_perjalanan || "").toUpperCase() === targetUpper
      ) ||
      trips.find(
        (t) =>
          t.tanggal === tanggal &&
          t.koridor === koridor &&
          t.armada === lambung &&
          t.rit === rit
      )
    );
  }, [isComplete, trips, generatedId, tanggal, koridor, lambung, rit]);

  const effectiveTripId = String(trip?.id_perjalanan || generatedId).toUpperCase();

  const matchedOperasional = useMemo(() => {
    if (!isComplete) return undefined;
    return findOperasionalRecord(operasionalRecords, {
      id_perjalanan: effectiveTripId,
      tanggal,
      armada: lambung,
      rit,
    });
  }, [isComplete, operasionalRecords, effectiveTripId, tanggal, lambung, rit]);

  const resolvedPramudi = useMemo(() => {
    const opPr = String(matchedOperasional?.nama_pramudi || "").trim();
    if (opPr && opPr !== "-" && opPr.toUpperCase() !== "BELUM_TERDATA") return opPr;
    const trPr = String(trip?.pramudi || "").trim();
    if (trPr && trPr !== "-" && trPr.toUpperCase() !== "BELUM_TERDATA") return trPr;
    return "-";
  }, [matchedOperasional, trip]);

  useEffect(() => {
    setSearchPramudi(resolvedPramudi !== "-" ? resolvedPramudi : "");
  }, [resolvedPramudi]);

  function handleSearchPramudiChange(nextPramudi: string) {
    userChangedRef.current = true;
    setSearchPramudi(nextPramudi);
    if (!nextPramudi) return;

    const currentMatches =
      matchedOperasional &&
      String(matchedOperasional.nama_pramudi || "").trim().toUpperCase() ===
        nextPramudi.toUpperCase();
    if (currentMatches) return;

    const opHit =
      findOperasionalRecord(operasionalRecords, {
        tanggal,
        pramudi: nextPramudi,
      }) ||
      findOperasionalRecord(operasionalRecords, {
        pramudi: nextPramudi,
      });

    if (opHit) {
      if (opHit.tanggal_operasional) setTanggal(opHit.tanggal_operasional);
      if (opHit.id_koridor) setKoridor(opHit.id_koridor);
      if (opHit.id_armada && opHit.id_armada !== "-") setLambung(opHit.id_armada);
      if (opHit.id_rit && opHit.id_rit !== "-") setRit(opHit.id_rit);
    } else {
      const tripHit =
        trips.find(
          (t) =>
            String(t.pramudi || "").trim().toUpperCase() === nextPramudi.toUpperCase() &&
            (!tanggal || t.tanggal === tanggal)
        ) ||
        trips.find(
          (t) => String(t.pramudi || "").trim().toUpperCase() === nextPramudi.toUpperCase()
        );
      if (tripHit) {
        if (tripHit.tanggal) setTanggal(tripHit.tanggal);
        if (tripHit.koridor) setKoridor(tripHit.koridor);
        if (tripHit.armada && tripHit.armada !== "-") setLambung(tripHit.armada);
        if (tripHit.rit && tripHit.rit !== "-") setRit(tripHit.rit);
      }
    }
  }

  const ppa = useMemo(() => {
    if (!isComplete) return undefined;
    return (
      ppaRecords.find(
        (p) => String(p.id_perjalanan || "").toUpperCase() === effectiveTripId
      ) ||
      ppaRecords.find(
        (p) => String(p.id_perjalanan || "").toUpperCase() === generatedId.toUpperCase()
      ) ||
      ppaRecords.find(
        (p) =>
          (!p.tanggal || p.tanggal === tanggal) &&
          p.armada === lambung &&
          p.rit === rit
      )
    );
  }, [isComplete, ppaRecords, effectiveTripId, generatedId, tanggal, lambung, rit]);

  const isBulupituStart = [
    "LB08",
    "LB09",
    "LB10",
    "LB11",
    "LB12",
    "LB13",
    "LB14",
  ].includes(lambung);
  const termAwal = trip?.terminal_awal || (isBulupituStart ? "BULUPITU" : "BUKATEJA");
  const termAkhir =
    trip?.terminal_akhir || (termAwal === "BULUPITU" ? "BUKATEJA" : "BULUPITU");
  const jarakKm = getMasterJarakKm(lambung, rit, termAwal, trip?.jarak_km);

  const timerExact = data.timer_by_trip?.[effectiveTripId];
  const pjExact = data.pramujasa_by_trip?.[effectiveTripId];
  const jamBerangkatTimer =
    timerExact?.jam_berangkat_aktual ||
    trip?.jam_berangkat_timer ||
    trip?.jam_berangkat_aktual ||
    "";
  const jamBerangkatAktual = jamBerangkatTimer || trip?.jam_berangkat || "";
  const jamTibaPramujasa =
    pjExact?.jam_tiba || trip?.jam_tiba_pramujasa || "";

  const berangkatMin = parseMinutesHHMM(jamBerangkatTimer);
  const tibaPramujasaMin = parseMinutesHHMM(jamTibaPramujasa);
  const waktuTempuhHitung =
    berangkatMin !== null && tibaPramujasaMin !== null && tibaPramujasaMin >= berangkatMin
      ? tibaPramujasaMin - berangkatMin
      : null;

  const rawPpaMatch = useMemo(() => {
    if (!isComplete) return undefined;
    const anyData = data as unknown as Record<string, unknown>;
    const rawLists: Record<string, unknown>[] = [
      ...(Array.isArray(data.data_ppa)
        ? (data.data_ppa as unknown as Record<string, unknown>[])
        : []),
      ...(Array.isArray(anyData.Data_PPA)
        ? (anyData.Data_PPA as Record<string, unknown>[])
        : []),
      ...(Array.isArray(data.ketepatan_waktu?.ppa_records)
        ? (data.ketepatan_waktu.ppa_records as unknown as Record<string, unknown>[])
        : []),
    ];
    const targetEff = effectiveTripId.toUpperCase();
    const targetGen = generatedId.toUpperCase();
    return (
      rawLists.find((r) => {
        const rid = String(r.id_perjalanan || r.ID_PERJALANAN || "").trim().toUpperCase();
        return rid === targetEff || rid === targetGen || rid.split("-GANTI-")[0] === targetEff;
      }) ||
      rawLists.find((r) => {
        const rTgl = String(r.tanggal || r.TANGGAL || "").slice(0, 10);
        const rArm = String(r.armada || r.ARMADA || r.NO_LAMBUNG || "").trim().toUpperCase();
        const rRit = String(r.rit || r.RIT || "").trim().toUpperCase();
        return (!rTgl || rTgl === tanggal) && rArm === lambung && rRit === rit;
      })
    );
  }, [isComplete, data, effectiveTripId, generatedId, tanggal, lambung, rit]);

  const rawWaktuPosFromPpa = pickFirstFlexibleMinutes(rawPpaMatch, [
    "waktu_tempuh_pos",
    "WAKTU_TEMPUH_POS",
    "waktu_tempuh",
    "WAKTU_TEMPUH",
    "waktu_tempuh_pos_ppa",
    "WAKTU_TEMPUH_POS_PPA",
    "tempuh_pos_ppa",
    "TEMPUH_POS_PPA",
    "tempuh_pos",
    "TEMPUH_POS",
    "durasi_pos",
    "DURASI_POS",
  ]);
  const ppaWaktuPos = parseFlexibleMinutes(ppa?.waktu_tempuh_pos);
  const tripWaktuPos = parseFlexibleMinutes(trip?.waktu_tempuh_pos);
  const jamTibaPosStr = ppa?.jam_tiba_pos || trip?.jam_tiba_pos || "";
  const tibaPosMin = parseMinutesHHMM(jamTibaPosStr);
  const waktuPosHitung =
    berangkatMin !== null && tibaPosMin !== null && tibaPosMin >= berangkatMin
      ? tibaPosMin - berangkatMin
      : null;

  const waktuPos =
    (rawWaktuPosFromPpa !== null && rawWaktuPosFromPpa > 0 ? rawWaktuPosFromPpa : null) ??
    (ppaWaktuPos !== null && ppaWaktuPos > 0 ? ppaWaktuPos : null) ??
    (tripWaktuPos !== null && tripWaktuPos > 0 ? tripWaktuPos : null) ??
    waktuPosHitung ??
    rawWaktuPosFromPpa ??
    ppaWaktuPos ??
    tripWaktuPos ??
    null;

  const waktuTotal = waktuTempuhHitung ?? trip?.waktu_tempuh_total ?? null;
  const menitUntukKecepatan =
    waktuTotal !== null && Number(waktuTotal) > 0
      ? Number(waktuTotal)
      : waktuPos !== null && Number(waktuPos) > 0
        ? Number(waktuPos)
        : null;
  const gasSpeed =
    trip?.kecepatan_rata_rata !== null &&
    trip?.kecepatan_rata_rata !== undefined &&
    Number(trip.kecepatan_rata_rata) > 0
      ? Number(trip.kecepatan_rata_rata).toFixed(1)
      : null;
  const kecepatan =
    menitUntukKecepatan !== null && jarakKm > 0
      ? `${(jarakKm / (menitUntukKecepatan / 60)).toFixed(1)} km/jam`
      : gasSpeed
        ? `${gasSpeed} km/jam`
        : "-";

  const rawHeadwayFromPpa = pickFirstFlexibleMinutes(rawPpaMatch, [
    "headway_pos",
    "HEADWAY_POS",
    "headway",
    "HEADWAY",
    "headway_lambung_depan",
    "HEADWAY_LAMBUNG_DEPAN",
    "headway_pos_ppa",
    "HEADWAY_POS_PPA",
    "headway_menit",
    "HEADWAY_MENIT",
  ]);
  const ppaHeadway = parseFlexibleMinutes(ppa?.headway_pos);
  const tripHeadway = parseFlexibleMinutes(trip?.headway_pos);
  const headwayVal =
    rawHeadwayFromPpa ??
    ppaHeadway ??
    tripHeadway ??
    null;

  const detailHalte = Array.isArray(trip?.detail_halte) ? trip.detail_halte : [];
  const totalNaik =
    detailHalte.length > 0
      ? detailHalte.reduce(
          (sum, h) =>
            sum +
            Number(h.umum || 0) +
            Number(h.pelajar || 0) +
            Number(h.buruh || 0) +
            Number(h.lansia || 0) +
            Number(h.veteran || 0) +
            Number(h.disabilitas || 0),
          0
        )
      : Number(trip?.penumpang_pramujasa || trip?.penumpang_kasir || 0);

  const totalTurun =
    detailHalte.length > 0
      ? detailHalte.reduce((sum, h) => sum + Number(h.turun || 0), 0)
      : Number(trip?.penumpang_turun || 0);

  const ketList: string[] = [];
  if (Array.isArray(trip?.keterangan_list)) ketList.push(...trip.keterangan_list);
  if (trip?.keterangan) ketList.push(trip.keterangan);
  if (ppa?.keterangan) ketList.push(ppa.keterangan);

  const kendalaTrip = isComplete
    ? allKendala.filter(
        (k) =>
          String(k.id_perjalanan || "").toUpperCase() === effectiveTripId ||
          String(k.id_perjalanan || "").toUpperCase() === generatedId.toUpperCase() ||
          (k.armada === lambung &&
            (!k.tanggal || String(k.tanggal).indexOf(tanggal) === 0))
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Filter Pencarian ID Perjalanan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih Tanggal, Koridor, No Lambung, dan Rit ke- untuk menampilkan rincian operasional lengkap.
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">
            ID_PERJALANAN: {effectiveTripId}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label
              htmlFor="searchDropdownTanggal"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Tanggal
            </label>
            <select
              id="searchDropdownTanggal"
              value={tanggal}
              onChange={(e) => {
                userChangedRef.current = true;
                setTanggal(e.target.value);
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
              htmlFor="searchDropdownKoridor"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Koridor
            </label>
            <select
              id="searchDropdownKoridor"
              value={koridor}
              onChange={(e) => {
                userChangedRef.current = true;
                setKoridor(e.target.value);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">-- Pilih Koridor --</option>
              {sortedKoridors.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="searchDropdownLambung"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              No Lambung
            </label>
            <select
              id="searchDropdownLambung"
              value={lambung}
              onChange={(e) => {
                userChangedRef.current = true;
                setLambung(e.target.value);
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
              htmlFor="searchDropdownRit"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Rit ke-
            </label>
            <select
              id="searchDropdownRit"
              value={rit}
              onChange={(e) => {
                userChangedRef.current = true;
                setRit(e.target.value);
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
              htmlFor="searchDropdownPramudi"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Pramudi (DATA_OPERASIONAL)
            </label>
            <select
              id="searchDropdownPramudi"
              value={searchPramudi}
              onChange={(e) => handleSearchPramudiChange(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
            >
              <option value="">-- Cari / Pilih Pramudi --</option>
              {sortedPramudis.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {!isComplete ? (
        <div className="bg-white dark:bg-[#111827] p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          Lengkapi keempat pilihan dropdown (Tanggal, Koridor, No Lambung, dan Rit ke-) untuk menampilkan ID Perjalanan dan detail data perjalanan.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Banner ID Perjalanan */}
          <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-sky-300 dark:border-sky-500/40 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                ID Perjalanan Terpilih
              </div>
              <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-1">
                {effectiveTripId}
              </div>
            </div>
            <div
              className={`text-xs px-3 py-1.5 rounded-lg border font-semibold ${
                trip
                  ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                  : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
              }`}
            >
              {trip
                ? "Data Perjalanan Ditemukan"
                : "ID Dibentuk (Belum Ada Catatan Trip)"}
            </div>
          </div>

          {/* 4 Kartu Detail */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                Terminal &amp; Jam Perjalanan
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Terminal Awal</span>
                <span className="font-bold text-slate-900 dark:text-white">{termAwal}</span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Terminal Akhir</span>
                <span className="font-bold text-slate-900 dark:text-white">{termAkhir}</span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Jam Berangkat</span>
                <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                  {jamBerangkatAktual || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Jam Tiba Akhir</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {jamTibaPramujasa || "-"}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                  Petugas Bertugas
                </div>
                {(trip?.status_perjalanan || matchedOperasional?.status_perjalanan) && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      (trip?.status_perjalanan || matchedOperasional?.status_perjalanan) === "BATAL"
                        ? "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300"
                        : (trip?.status_perjalanan || matchedOperasional?.status_perjalanan) === "DIALIHKAN"
                          ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {trip?.status_perjalanan || matchedOperasional?.status_perjalanan}
                  </span>
                )}
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Pramudi</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {resolvedPramudi}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Pramujasa</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {(trip?.pramujasa && trip.pramujasa !== "-" ? trip.pramujasa : matchedOperasional?.nama_pramujasa) || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Timer / Kasir / PPA</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300 text-right">
                  {(trip?.timer && trip.timer !== "-" ? trip.timer : matchedOperasional?.nama_timer) || "-"} · {(trip?.kasir && trip.kasir !== "-" ? trip.kasir : matchedOperasional?.nama_kasir) || "-"} · {(trip?.ppa && trip.ppa !== "-" ? trip.ppa : matchedOperasional?.nama_ppa) || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">PPT (Penjual Tiket)</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300 text-right">
                  {(trip?.ppt && trip.ppt !== "-" ? trip.ppt : matchedOperasional?.nama_ppt) || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Shift</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {trip?.shift || "-"}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Kecepatan &amp; Waktu Tempuh
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Kecepatan Rata-Rata</span>
                <span className="font-bold text-sky-700 dark:text-sky-400 tabular-nums">
                  {kecepatan}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Tempuh Awal – Akhir</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatDurasiJamMenit(waktuTotal)}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Tempuh Awal – Pos PPA</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatDurasiJamMenit(waktuPos)}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                Pantauan Pos PPA &amp; Headway
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Lokasi Pos PPA</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {ppa?.pos_ppa || trip?.pos_ppa || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Jam Tiba Pos PPA</span>
                <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                  {ppa?.jam_tiba_pos || trip?.jam_tiba_pos || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Headway Lambung Depan</span>
                <span className="font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {headwayVal !== null ? `${headwayVal} Menit` : "-"}
                </span>
              </div>
            </div>
          </div>

          {/* Penumpang Naik per Halte & Kategori */}
          <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Penumpang Naik per Halte &amp; per Kategori
              </h3>
              <span className="text-xs font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
                Total Naik: {fmtNum(totalNaik)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Halte</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Umum</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Pelajar</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Buruh</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Lansia</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Veteran</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Disabilitas</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Total Naik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
                  {detailHalte.length > 0 ? (
                    detailHalte.map((h) => {
                      const subNaik =
                        Number(h.umum || 0) +
                        Number(h.pelajar || 0) +
                        Number(h.buruh || 0) +
                        Number(h.lansia || 0) +
                        Number(h.veteran || 0) +
                        Number(h.disabilitas || 0);
                      return (
                        <tr key={h.halte}>
                          <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                            {h.halte || "-"}
                          </td>
                          <td className="py-2.5 px-4 text-right">{fmtNum(h.umum)}</td>
                          <td className="py-2.5 px-4 text-right">{fmtNum(h.pelajar)}</td>
                          <td className="py-2.5 px-4 text-right">{fmtNum(h.buruh)}</td>
                          <td className="py-2.5 px-4 text-right">{fmtNum(h.lansia)}</td>
                          <td className="py-2.5 px-4 text-right">{fmtNum(h.veteran)}</td>
                          <td className="py-2.5 px-4 text-right">{fmtNum(h.disabilitas)}</td>
                          <td className="py-2.5 px-4 text-right font-bold text-sky-700 dark:text-sky-400">
                            {fmtNum(subNaik)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-4 px-4 text-center text-slate-500">
                        {totalNaik > 0
                          ? `Total penumpang naik tercatat ${fmtNum(totalNaik)} (rincian per halte belum tersedia pada payload ini)`
                          : "Tidak ada data penumpang naik untuk ID Perjalanan ini"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Penumpang Turun per Halte */}
          <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Penumpang Turun per Halte
              </h3>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                Total Turun: {fmtNum(totalTurun)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 w-12 font-semibold">No</th>
                    <th className="py-2.5 px-4 font-semibold">Halte</th>
                    <th className="py-2.5 px-4 text-right font-semibold">
                      Jumlah Penumpang Turun
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 tabular-nums">
                  {detailHalte.length > 0 ? (
                    detailHalte.map((h, idx) => (
                      <tr key={h.halte}>
                        <td className="py-2.5 px-4 text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                          {h.halte || "-"}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400">
                          {fmtNum(h.turun)} Penumpang
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-4 px-4 text-center text-slate-500">
                        {totalTurun > 0
                          ? `Total penumpang turun tercatat ${fmtNum(totalTurun)} (rincian per halte belum tersedia pada payload ini)`
                          : "Tidak ada data penumpang turun untuk ID Perjalanan ini"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Keterangan & Kendala */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Keterangan Operasional (PPA / Timer / Pramujasa)
                </h3>
              </div>
              <div className="p-4 space-y-2 text-xs">
                {ketList.length > 0 ? (
                  ketList.map((txt, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b1120] text-slate-800 dark:text-slate-200"
                    >
                      {txt}
                    </div>
                  ))
                ) : (
                  <div className="py-3 text-center text-slate-500">
                    Tidak ada catatan/keterangan khusus pada perjalanan ini.
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Kendala Armada
                </h3>
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                  {kendalaTrip.length} Kendala
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Jenis Kendala</th>
                      <th className="py-2.5 px-4 font-semibold">Prioritas</th>
                      <th className="py-2.5 px-4 font-semibold">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                    {kendalaTrip.length > 0 ? (
                      kendalaTrip.map((k, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                            {k.jenis_kendala || "-"}
                          </td>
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
                        <td colSpan={3} className="py-4 text-center text-slate-500">
                          Tidak ada kendala armada pada perjalanan ini
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
