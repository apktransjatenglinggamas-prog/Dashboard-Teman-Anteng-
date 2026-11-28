import { useEffect, useMemo, useState } from "react";
import type { DashboardData } from "../types/dashboard";
import { fmtNum, getDataPpaRecords, getTodayISO } from "../utils/dashboardLogic";

interface PencarianPerjalananPageProps {
  data: DashboardData;
}

export function PencarianPerjalananPage({ data }: PencarianPerjalananPageProps) {
  const trips = data.rekonsiliasi?.per_perjalanan || [];
  const ppaRecords = useMemo(() => getDataPpaRecords(data), [data]);
  const allKendala = data.kendala_armada?.items || [];

  const { sortedDates, sortedKoridors, sortedLambungs, sortedRits } = useMemo(() => {
    const tanggalSet = new Set<string>([getTodayISO(), "2026-11-27"]);
    const koridorSet = new Set<string>(["KOR01"]);
    const lambungSet = new Set<string>([
      "LB01", "LB02", "LB03", "LB04", "LB05", "LB06",
      "LB07", "LB08", "LB09", "LB10", "LB11", "LB12",
    ]);
    const ritSet = new Set<string>(["R01", "R02", "R03", "R04", "R05", "R06"]);

    trips.forEach((t) => {
      if (t.tanggal) tanggalSet.add(t.tanggal);
      if (t.koridor) koridorSet.add(t.koridor);
      if (t.armada && t.armada !== "-") lambungSet.add(t.armada);
      if (t.rit && t.rit !== "-") ritSet.add(t.rit);
    });

    return {
      sortedDates: Array.from(tanggalSet).sort().reverse(),
      sortedKoridors: Array.from(koridorSet).sort(),
      sortedLambungs: Array.from(lambungSet).sort(),
      sortedRits: Array.from(ritSet).sort(),
    };
  }, [trips]);

  const [tanggal, setTanggal] = useState(trips[0]?.tanggal || "2026-11-27");
  const [koridor, setKoridor] = useState("KOR01");
  const [lambung, setLambung] = useState(trips[0]?.armada || "LB01");
  const [rit, setRit] = useState(trips[0]?.rit || "R01");

  useEffect(() => {
    if (trips[0]?.tanggal && !sortedDates.includes(tanggal)) {
      setTanggal(trips[0].tanggal);
    }
    if (trips[0]?.armada && !sortedLambungs.includes(lambung)) {
      setLambung(trips[0].armada);
    }
    if (trips[0]?.rit && !sortedRits.includes(rit)) {
      setRit(trips[0].rit);
    }
  }, [trips, sortedDates, sortedLambungs, sortedRits, tanggal, lambung, rit]);

  const isComplete = Boolean(tanggal && koridor && lambung && rit);
  const generatedId = isComplete
    ? `${koridor}-${lambung}${rit}${tanggal.replace(/-/g, "")}`
    : "-";

  const trip = useMemo(
    () =>
      isComplete
        ? trips.find(
            (t) =>
              String(t.id_perjalanan || "").toUpperCase() === generatedId.toUpperCase() ||
              (t.tanggal === tanggal &&
                t.koridor === koridor &&
                t.armada === lambung &&
                t.rit === rit)
          )
        : undefined,
    [isComplete, trips, generatedId, tanggal, koridor, lambung, rit]
  );

  const ppa = useMemo(
    () =>
      isComplete
        ? ppaRecords.find(
            (p) =>
              String(p.id_perjalanan || "").toUpperCase() === generatedId.toUpperCase() ||
              ((!p.tanggal || p.tanggal === tanggal) &&
                p.armada === lambung &&
                p.rit === rit)
          )
        : undefined,
    [isComplete, ppaRecords, generatedId, tanggal, lambung, rit]
  );

  const isBulupituStart = ["LB08", "LB09", "LB10", "LB11", "LB12"].includes(lambung);
  const termAwal = trip?.terminal_awal || (isBulupituStart ? "BULUPITU" : "BUKATEJA");
  const termAkhir =
    trip?.terminal_akhir || (termAwal === "BULUPITU" ? "BUKATEJA" : "BULUPITU");
  const jarakKm = trip?.jarak_km || (termAwal === "BULUPITU" ? 29 : 43);
  const waktuPos = trip?.waktu_tempuh_pos ?? ppa?.waktu_tempuh_pos ?? null;
  const waktuTotal = trip?.waktu_tempuh_total ?? waktuPos ?? null;
  const gasSpeed =
    trip?.kecepatan_rata_rata !== null &&
    trip?.kecepatan_rata_rata !== undefined &&
    Number(trip.kecepatan_rata_rata) > 0
      ? Number(trip.kecepatan_rata_rata).toFixed(1)
      : null;
  const kecepatan = gasSpeed
    ? `${gasSpeed} km/jam`
    : waktuPos && Number(waktuPos) > 0
      ? `${(jarakKm / (Number(waktuPos) / 60)).toFixed(1)} km/jam`
      : "-";
  const headwayVal =
    ppa && ppa.headway_pos !== null && ppa.headway_pos !== undefined
      ? ppa.headway_pos
      : trip?.headway_pos ?? null;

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
            ID_PERJALANAN: {generatedId}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              onChange={(e) => setTanggal(e.target.value)}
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
              onChange={(e) => setKoridor(e.target.value)}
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
              onChange={(e) => setLambung(e.target.value)}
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
              onChange={(e) => setRit(e.target.value)}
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
                {generatedId}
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
                  {trip?.jam_berangkat || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Jam Tiba Akhir</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {trip?.jam_tiba_akhir || "-"}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                Petugas Bertugas
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Pramujasa</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {trip?.pramujasa || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Pramudi</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {trip?.pramudi || "-"}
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
                  {waktuTotal !== null ? `${waktuTotal} Menit` : "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Tempuh Awal – Pos PPA</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {waktuPos !== null ? `${waktuPos} Menit` : "-"}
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
                  {trip?.pos_ppa || ppa?.pos_ppa || "-"}
                </span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Jam Tiba Pos PPA</span>
                <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                  {trip?.jam_tiba_pos || ppa?.jam_tiba_pos || "-"}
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
