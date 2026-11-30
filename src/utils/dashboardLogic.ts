import { REKAP_CATEGORIES, REKAP_TARIF } from "../data/demoData";
import type {
  CategoryKey,
  DashboardData,
  DataPpaRecord,
  EnrichedTripMetrics,
  HalteDetail,
  MasterRitRecord,
  TripBreakdown,
  TripRecord,
} from "../types/dashboard";

export function fmtNum(v: unknown): string {
  return Number(v || 0).toLocaleString("id-ID");
}

export function fmtRp(v: unknown): string {
  return "Rp " + Number(v || 0).toLocaleString("id-ID");
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizeShiftLabel(val: unknown): string {
  return String(val || "").toUpperCase().replace(/_/g, " ").trim();
}

function isRealPramudi(val: unknown): boolean {
  const s = String(val || "").trim().toUpperCase();
  return Boolean(s && s !== "-" && s !== "BELUM_TERDATA");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeApiPayload(raw: any, fallbackTanggal?: string): DashboardData {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawDataPpa: any[] =
    raw?.data_ppa || raw?.Data_PPA || raw?.ketepatan_waktu?.ppa_records || [];

  // Index PPA records so trip rows without pos/jam_tiba/waktu/headway are enriched cleanly
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ppaById = new Map<string, any>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ppaByKey = new Map<string, any>();
  rawDataPpa.forEach((p) => {
    const id = String(p.id_perjalanan || p.ID_PERJALANAN || "").toUpperCase();
    const tgl = String(p.tanggal || p.TANGGAL || "").slice(0, 10);
    const arm = String(p.armada || p.NO_LAMBUNG || "").toUpperCase();
    const rit = String(p.rit || p.RIT || "").toUpperCase();
    if (id) ppaById.set(id, p);
    if (tgl && arm && rit) ppaByKey.set(`${tgl}|${arm}|${rit}`, p);
  });

  const halteNameById = new Map<string, string>([
    ["HT01", "Term. Bulupitu"],
    ["HT02", "SPBU candimas"],
    ["HT03", "DEPO PELITA"],
    ["HT04", "SMP N 1 SKJ"],
    ["HT05", "KLENTENG 1"],
    ["HT06", "SMA N 1 SKJ 1"],
    ["HT07", "BULOG 1"],
    ["HT08", "BANJARSARI 1"],
    ["HT09", "JOMPO"],
    ["HT10", "FT UNSUD 1"],
    ["HT11", "SMP 2 KLMANAH 1"],
    ["HT12", "SELABAYA 1"],
    ["HT13", "SMK YPT 1"],
    ["HT14", "Term. PURBALINGGA"],
    ["HT15", "INDOKORES"],
    ["HT16", "USMAN JANATIN"],
    ["HT17", "PMI PBG"],
    ["HT18", "SMP 2 PBG 1"],
    ["HT19", "MAN PBG 1"],
    ["HT20", "KD MENJANGAN 1"],
    ["HT21", "BOJONG 1"],
    ["HT22", "VICTORIA"],
    ["HT23", "SMA Bukateja 1"],
    ["HT24", "Term. Bukateja"],
    ["HT25", "SMA Bukateja 2"],
    ["HT26", "VICTORIA 2"],
    ["HT27", "BOJONG 2"],
    ["HT28", "KD MENJANGAN 2"],
    ["HT29", "MAN PBG 2"],
    ["HT30", "SMP 2 PBG 2"],
    ["HT31", "YURO"],
    ["HT32", "Term. PURBALINGGA"],
    ["HT33", "SMK YPT 2"],
    ["HT34", "SELABAYA 2"],
    ["HT35", "SMP 2 KLMANAH 2"],
    ["HT36", "FT UNSUD 2"],
    ["HT37", "JOMPO"],
    ["HT38", "AKPER YAKPERMAS"],
    ["HT39", "BANJARSARI 2"],
    ["HT40", "BULOG 2"],
    ["HT41", "SMA N 1 SKJ 2"],
    ["HT42", "KLENTENG 2"],
    ["HT43", "KANTOR POS SKJ"],
    ["HT44", "SMP 2 SKJ"],
    ["HT45", "UMP"],
    ["HT46", "RS ORTHOPEDI"],
    ["HT47", "RS MARGONO"],
    ["HT48", "PANCURAWIS"],
    ["HT49", "KR BAWANG 1"],
    ["HT50", "ANDHANG 1"],
    ["HT51", "BIOSKOP RAJAWALI 1"],
    ["HT52", "BANK MANDIRI 1"],
    ["HT53", "RADIO RRI"],
    ["HT54", "SMP N 1 PWT"],
    ["HT55", "PRATISTHA HARSA"],
    ["HT56", "PASAR PON"],
    ["HT57", "PASAR MANIS"],
    ["HT58", "SMP BRUDERAN"],
    ["HT59", "SMA N 1 PWT"],
    ["HT60", "SMK N 2 PWT"],
    ["HT61", "KOMBAS"],
    ["HT62", "PASAR WAGE"],
    ["HT63", "BIOSKOP RAJAWALI 2"],
    ["HT64", "ANDHANG 2"],
    ["HT65", "KR BAWANG 2"],
    ["HT66", "Term. Bulupitu"],
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawMasterHalte: any[] = raw?.master_halte || raw?.db_master?.master_halte || [];
  rawMasterHalte.forEach((mh) => {
    const idHl = String(mh.id_halte || mh.ID_HALTE || mh.kode_halte || mh.KODE_HALTE || mh.id_lokasi || mh.ID_LOKASI || "").trim().toUpperCase();
    const nmHl = String(mh.nama_halte || mh.NAMA_HALTE || mh.halte || mh.HALTE || mh.nama_lokasi || mh.NAMA_LOKASI || "").trim();
    if (idHl && nmHl) halteNameById.set(idHl, nmHl);
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const resolveHalteLabel = (h: any, fallbackLabel: string): string => {
    const nama = String(h?.nama_halte || h?.NAMA_HALTE || h?.halte_nama || h?.HALTE_NAMA || "").trim();
    if (nama) {
      return halteNameById.get(nama.toUpperCase()) || nama;
    }
    const rawId = String(h?.id_halte || h?.ID_HALTE || "").trim();
    const rawHalte = String(h?.halte || h?.HALTE || h?.nama || h?.NAMA || "").trim();
    if (rawHalte) {
      return halteNameById.get(rawHalte.toUpperCase()) || rawHalte;
    }
    if (rawId) {
      return halteNameById.get(rawId.toUpperCase()) || rawId;
    }
    return fallbackLabel;
  };

  const trips: TripRecord[] = (raw?.rekonsiliasi?.per_perjalanan as TripRecord[]) || [];
  const enrichedTrips: TripRecord[] = trips.map((t) => {
    const idStr = String(t.id_perjalanan || "");
    const armada = String(t.armada || "-").toUpperCase();
    const mainIdPart = idStr.split("-GANTI-")[0] || idStr;
    const ritMatch = mainIdPart.match(/(R\d+)/i);
    const korMatch = mainIdPart.match(/^(KOR\d+)/i);
    const dateMatch = mainIdPart.match(/(\d{4})(\d{2})(\d{2})$/);
    const extractedDate = dateMatch ? `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` : "";
    const rit = String(t.rit || (ritMatch ? ritMatch[1] : "-")).toUpperCase();
    const koridor = String(t.koridor || (korMatch ? korMatch[1] : "KOR01")).toUpperCase();
    const validFallbackDate =
      fallbackTanggal && fallbackTanggal !== "SEMUA" ? fallbackTanggal : "";
    const tanggal = String(t.tanggal || extractedDate || validFallbackDate || "").slice(0, 10);
    const isBulupituStart =
      armada.startsWith("LB08") ||
      armada.startsWith("LB09") ||
      armada.startsWith("LB10") ||
      armada.startsWith("LB11") ||
      armada.startsWith("LB12") ||
      armada.startsWith("LB13") ||
      armada.startsWith("LB14");
    const terminalAwal = String(
      t.terminal_awal || (isBulupituStart ? "BULUPITU" : "BUKATEJA")
    ).toUpperCase();
    const terminalAkhir = String(
      t.terminal_akhir || (terminalAwal === "BULUPITU" ? "BUKATEJA" : "BULUPITU")
    ).toUpperCase();
    const jarakKm = Number(t.jarak_km || (terminalAwal === "BULUPITU" ? 29 : 43));

    const matchedPpa =
      (idStr ? ppaById.get(idStr.toUpperCase()) : undefined) ||
      (tanggal ? ppaByKey.get(`${tanggal}|${armada}|${rit}`) : undefined);

    const posPpa =
      t.pos_ppa || matchedPpa?.pos_ppa || matchedPpa?.pos || matchedPpa?.POS || undefined;
    const jamTibaPos =
      t.jam_tiba_pos ||
      matchedPpa?.jam_tiba_pos ||
      matchedPpa?.jam_tiba ||
      matchedPpa?.JAM_TIBA ||
      undefined;
    const waktuPos =
      t.waktu_tempuh_pos !== undefined && t.waktu_tempuh_pos !== null
        ? Number(t.waktu_tempuh_pos)
        : matchedPpa?.waktu_tempuh_pos !== undefined && matchedPpa?.waktu_tempuh_pos !== null
          ? Number(matchedPpa.waktu_tempuh_pos)
          : null;
    const rawMatchedHeadway =
      matchedPpa?.headway_pos ??
      matchedPpa?.HEADWAY_POS ??
      matchedPpa?.HEADWAY ??
      matchedPpa?.headway;
    const headwayPos =
      t.headway_pos !== undefined && t.headway_pos !== null
        ? Number(t.headway_pos)
        : rawMatchedHeadway !== undefined &&
            rawMatchedHeadway !== null &&
            rawMatchedHeadway !== "" &&
            !Number.isNaN(Number(rawMatchedHeadway))
          ? Number(rawMatchedHeadway)
          : null;

    // === PERBAIKAN RINCIAN KATEGORI (1): normalisasi key kategori di detail_halte ===
    // API bisa mengirim UMUM / umum / Umum, PELAJAR / pelajar, dst.
    // Sebelumnya hanya ...h yang dipakai, sehingga key huruf besar jadi tidak terbaca
    // dan semua kategori dianggap 0 lalu jatuh ke UMUM.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pickCat = (h: any, key: string): number => {
      const lower = key.toLowerCase();
      const titled = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
      const v = h?.[key] ?? h?.[lower] ?? h?.[titled];
      return Number(v || 0);
    };

    let detailHalte: HalteDetail[] = Array.isArray(t.detail_halte)
      ? t.detail_halte.map((h) => {
          const label = resolveHalteLabel(h, "Halte");
          return {
            ...h,
            halte: label,
            nama_halte: label,
            umum: pickCat(h, "UMUM"),
            pelajar: pickCat(h, "PELAJAR"),
            buruh: pickCat(h, "BURUH"),
            lansia: pickCat(h, "LANSIA"),
            veteran: pickCat(h, "VETERAN"),
            disabilitas: pickCat(h, "DISABILITAS"),
          };
        })
      : [];
    if (detailHalte.length === 0) {
      const pnpTrip = Number(t.penumpang_pramujasa || t.penumpang_kasir || 0);
      const turunTrip = Number(t.penumpang_turun || pnpTrip);
      // === PERBAIKAN RINCIAN KATEGORI (2): halte dummy JANGAN isi kategori ===
      // Sebelumnya dummy ini mengisi umum = pnpTrip, sehingga extractTripBreakdown
      // selalu mengira semua penumpang adalah UMUM dan tidak pernah memakai
      // distribusi kategori_penumpang dari API.
      // Sekarang kategori dummy dikosongkan (0), total penumpang disimpan di
      // field penumpang / total_naik agar perhitungan top_halte tetap jalan.
      detailHalte = [
        {
          halte: terminalAwal || "Halte Utama",
          nama_halte: terminalAwal || "Halte Utama",
          umum: 0,
          pelajar: 0,
          buruh: 0,
          lansia: 0,
          veteran: 0,
          disabilitas: 0,
          turun: 0,
          // @ts-expect-error - field bantu agar top_halte tetap bisa menghitung naik
          penumpang: pnpTrip,
          // @ts-expect-error - field bantu agar top_halte tetap bisa menghitung naik
          total_naik: pnpTrip,
        },
        ...(turunTrip > 0
          ? [
              {
                halte: terminalAkhir || "Halte Tujuan",
                nama_halte: terminalAkhir || "Halte Tujuan",
                umum: 0,
                pelajar: 0,
                buruh: 0,
                lansia: 0,
                veteran: 0,
                disabilitas: 0,
                turun: turunTrip,
              },
            ]
          : []),
      ];
    }

    return {
      ...t,
      tanggal,
      koridor,
      armada,
      rit,
      terminal_awal: terminalAwal,
      terminal_akhir: terminalAkhir,
      pos_ppa: posPpa,
      jam_tiba_pos: jamTibaPos,
      waktu_tempuh_pos: waktuPos,
      headway_pos: headwayPos,
      penumpang_turun: Number(t.penumpang_turun || 0),
      jarak_km: jarakKm,
      detail_halte: detailHalte,
    };
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawMasterRit: any[] = raw?.master_rit || raw?.db_master?.master_rit || [];
  const normalizedMasterRit: MasterRitRecord[] =
    rawMasterRit.length > 0
      ? rawMasterRit.map((m) => ({
          tanggal: String(m.tanggal || m.TANGGAL || "").slice(0, 10),
          koridor: String(m.koridor || m.KORIDOR || "KOR01").toUpperCase(),
          armada: String(m.armada || m.NO_LAMBUNG || m.lambung || "").toUpperCase(),
          rit: String(m.rit || m.RIT || "").toUpperCase(),
          pramudi: String(m.pramudi || m.PRAMUDI || m.nama_pramudi || "").trim(),
          pramujasa: String(m.pramujasa || m.PRAMUJASA || "").trim(),
          terminal_awal: String(m.terminal_awal || m.TERMINAL_AWAL || "").toUpperCase(),
          terminal_akhir: String(m.terminal_akhir || m.TERMINAL_AKHIR || "").toUpperCase(),
          arah: String(m.arah || m.ARAH || ""),
          jam_berangkat: String(m.jam_berangkat || m.JAM_BERANGKAT || ""),
        }))
      : [];

  const rawMetode = raw?.penumpang_dan_pendapatan?.metode_pembayaran || {};
  const rawKat = raw?.penumpang_dan_pendapatan?.kategori_penumpang || {};
  const sumRawKat =
    Number(rawKat.UMUM || 0) +
    Number(rawKat.PELAJAR || 0) +
    Number(rawKat.BURUH || 0) +
    Number(rawKat.LANSIA || 0) +
    Number(rawKat.VETERAN || 0) +
    Number(rawKat.DISABILITAS || 0);

  let finalUmum = Number(rawKat.UMUM || 0);
  const finalPelajar = Number(rawKat.PELAJAR || 0);
  const finalBuruh = Number(rawKat.BURUH || 0);
  const finalLansia = Number(rawKat.LANSIA || 0);
  const finalVeteran = Number(rawKat.VETERAN || 0);
  const finalDisabilitas = Number(rawKat.DISABILITAS || 0);

  if (sumRawKat === 0) {
    const totalPnpFallback =
      Number(raw?.kpi?.total_penumpang_kasir || 0) ||
      Number(raw?.kpi?.total_penumpang_pramujasa || 0) ||
      enrichedTrips.reduce((acc, tr) => acc + Number(tr.penumpang_pramujasa || tr.penumpang_kasir || 0), 0);
    if (totalPnpFallback > 0) {
      finalUmum = totalPnpFallback;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawTopHalte: any[] = Array.isArray(raw?.penumpang_dan_pendapatan?.top_halte)
    ? raw.penumpang_dan_pendapatan.top_halte
    : [];
  const topHalteAgg: Record<string, number> = {};
  rawTopHalte.forEach((h) => {
    const label = resolveHalteLabel(h, "");
    const count = Number(
      h?.penumpang ??
        h?.total_penumpang ??
        h?.total_naik ??
        h?.naik ??
        h?.jumlah ??
        h?.total ??
        0
    );
    if (label && count > 0) {
      topHalteAgg[label] = (topHalteAgg[label] || 0) + count;
    }
  });
  let topHalte = Object.entries(topHalteAgg)
    .map(([halte, penumpang]) => ({ halte, nama_halte: halte, penumpang }))
    .sort((a, b) => b.penumpang - a.penumpang);

  if (topHalte.length === 0) {
    const halteMap: Record<string, number> = {};
    enrichedTrips.forEach((tr) => {
      const hList = Array.isArray(tr.detail_halte) ? tr.detail_halte : [];
      hList.forEach((h) => {
        const name = resolveHalteLabel(h, "Halte Utama");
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
          halteMap[name] = (halteMap[name] || 0) + cnt;
        }
      });
    });
    topHalte = Object.entries(halteMap)
      .map(([halte, penumpang]) => ({ halte, nama_halte: halte, penumpang }))
      .sort((a, b) => b.penumpang - a.penumpang);
  }

  return {
    meta: {
      perusahaan: String(raw?.meta?.perusahaan || "BRT TRANSJATENG"),
      koridor: String(raw?.meta?.koridor || "PURWOKERTO-PURBALINGGA"),
      filter_tanggal: String(raw?.meta?.filter_tanggal || fallbackTanggal || "SEMUA"),
      filter_shift: String(raw?.meta?.filter_shift || "SEMUA"),
    },
    target: {
      penumpang_harian: Number(raw?.target?.penumpang_harian || 5000),
      pendapatan_harian: Number(raw?.target?.pendapatan_harian || 1200000),
      kapasitas_bus: Number(raw?.target?.kapasitas_bus || 40),
    },
    master_rit: normalizedMasterRit,
    kpi: {
      total_perjalanan: Number(raw?.kpi?.total_perjalanan ?? enrichedTrips.length),
      total_penumpang_kasir: Number(raw?.kpi?.total_penumpang_kasir || 0),
      total_penumpang_pramujasa: Number(raw?.kpi?.total_penumpang_pramujasa || 0),
      total_pendapatan: Number(raw?.kpi?.total_pendapatan || 0),
      rata_rata_waktu_tempuh_pos: Number(raw?.kpi?.rata_rata_waktu_tempuh_pos || 0),
      kecepatan_rata_rata_kmj: Number(raw?.kpi?.kecepatan_rata_rata_kmj || 0),
      rata_rata_headway_pos: Number(raw?.kpi?.rata_rata_headway_pos || 0),
      total_kendala: Number(raw?.kpi?.total_kendala || 0),
      total_lost_found: Number(raw?.kpi?.total_lost_found || 0),
      lost_found_di_kantor: Number(raw?.kpi?.lost_found_di_kantor || 0),
    },
    penumpang_dan_pendapatan: {
      metode_pembayaran: {
        TUNAI: Number(rawMetode.TUNAI || 0),
        NONTUNAI: Number(rawMetode.NONTUNAI || 0),
        MANUAL: Number(rawMetode.MANUAL || 0),
        PPT: Number(rawMetode.PPT || 0),
      },
      kategori_penumpang: {
        UMUM: finalUmum,
        PELAJAR: finalPelajar,
        BURUH: finalBuruh,
        LANSIA: finalLansia,
        VETERAN: finalVeteran,
        DISABILITAS: finalDisabilitas,
      },
      top_halte: topHalte,
    },
    rekonsiliasi: {
      ...(raw?.rekonsiliasi || {}),
      per_perjalanan: enrichedTrips,
    },
    data_ppa: rawDataPpa,
    ketepatan_waktu: {
      ...(raw?.ketepatan_waktu || {}),
      ppa_records: Array.isArray(raw?.ketepatan_waktu?.ppa_records)
        ? raw.ketepatan_waktu.ppa_records
        : rawDataPpa,
    },
    kendala_armada: {
      ...(raw?.kendala_armada || {}),
      items: Array.isArray(raw?.kendala_armada?.items) ? raw.kendala_armada.items : [],
    },
    lost_found: {
      ...(raw?.lost_found || {}),
      items: Array.isArray(raw?.lost_found?.items) ? raw.lost_found.items : [],
    },
  };
}

export function getMasterRitRecords(data: DashboardData): MasterRitRecord[] {
  if (Array.isArray(data.master_rit) && data.master_rit.length > 0) {
    return data.master_rit;
  }
  const trips = data.rekonsiliasi?.per_perjalanan || [];
  return trips.map((t) => ({
    tanggal: t.tanggal || "",
    koridor: t.koridor || "KOR01",
    armada: t.armada || "-",
    rit: t.rit || "-",
    pramudi: t.pramudi || "-",
    pramujasa: t.pramujasa || "-",
    terminal_awal: t.terminal_awal || "",
    terminal_akhir: t.terminal_akhir || "",
    arah: t.arah || "",
    jam_berangkat: t.jam_berangkat || "",
  }));
}

export function normalizeArahLabel(item: {
  arah?: string;
  terminal_awal?: string;
  terminal_akhir?: string;
  armada?: string;
  rit?: string;
}): string {
  const rawArah = String(item?.arah || "").toUpperCase().trim();
  if (rawArah.includes("BUKATEJA") && rawArah.includes("BULUPITU")) {
    return rawArah.indexOf("BUKATEJA") < rawArah.indexOf("BULUPITU")
      ? "BUKATEJA - BULUPITU"
      : "BULUPITU - BUKATEJA";
  }
  const awal = String(item?.terminal_awal || "").toUpperCase().trim();
  const akhir = String(item?.terminal_akhir || "").toUpperCase().trim();
  if (awal && akhir) return `${awal} - ${akhir}`;

  const armada = String(item?.armada || "").toUpperCase();
  const rit = String(item?.rit || "").toUpperCase();
  const ritNum = Number(rit.replace(/\D/g, "") || 1);
  const isBulupituStart = ["LB08", "LB09", "LB10", "LB11", "LB12"].includes(armada);
  const evenRit = ritNum % 2 === 0;
  if (isBulupituStart) {
    return evenRit ? "BUKATEJA - BULUPITU" : "BULUPITU - BUKATEJA";
  }
  return evenRit ? "BULUPITU - BUKATEJA" : "BUKATEJA - BULUPITU";
}

export function computeTripMetrics(
  trip: TripRecord,
  masterRecords: MasterRitRecord[]
): EnrichedTripMetrics {
  const master =
    masterRecords.find(
      (m) =>
        m.tanggal === trip.tanggal &&
        String(m.armada).toUpperCase() === String(trip.armada).toUpperCase() &&
        String(m.rit).toUpperCase() === String(trip.rit).toUpperCase()
    ) ||
    masterRecords.find(
      (m) =>
        String(m.armada).toUpperCase() === String(trip.armada).toUpperCase() &&
        String(m.rit).toUpperCase() === String(trip.rit).toUpperCase()
    );

  const pramudi = isRealPramudi(master?.pramudi)
    ? String(master?.pramudi).trim()
    : trip.pramudi || master?.pramudi || "-";
  const arah = normalizeArahLabel({
    arah: (master && master.arah) || trip.arah,
    terminal_awal: (master && master.terminal_awal) || trip.terminal_awal,
    terminal_akhir: (master && master.terminal_akhir) || trip.terminal_akhir,
    armada: trip.armada,
    rit: trip.rit,
  });
  const jamBerangkat = (master && master.jam_berangkat) || trip.jam_berangkat || "-";
  const waktuPos =
    trip.waktu_tempuh_pos !== null && trip.waktu_tempuh_pos !== undefined
      ? Number(trip.waktu_tempuh_pos)
      : Number(trip.waktu_tempuh_total ?? 0);
  const waktuTotal =
    trip.waktu_tempuh_total !== null && trip.waktu_tempuh_total !== undefined
      ? Number(trip.waktu_tempuh_total)
      : waktuPos;
  const jarakKm = Number(trip.jarak_km || (arah.startsWith("BULUPITU") ? 29 : 43));
  const efektifMenit = waktuPos > 0 ? waktuPos : waktuTotal;
  const gasSpeed =
    trip.kecepatan_rata_rata !== null &&
    trip.kecepatan_rata_rata !== undefined &&
    Number(trip.kecepatan_rata_rata) > 0
      ? Number(Number(trip.kecepatan_rata_rata).toFixed(1))
      : null;
  const kecepatanKmh =
    gasSpeed ?? (efektifMenit > 0 ? Number((jarakKm / (efektifMenit / 60)).toFixed(1)) : 0);

  return {
    ...trip,
    pramudi,
    arah,
    jamBerangkat,
    waktuPos,
    waktuTotal,
    jarakKm,
    kecepatanKmh,
    matchedMaster: Boolean(master && isRealPramudi(master.pramudi)),
  };
}

export function getDataPpaRecords(data: DashboardData): DataPpaRecord[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyData = data as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawPpa: any[] =
    (Array.isArray(data.data_ppa) && data.data_ppa.length ? data.data_ppa : null) ||
    (Array.isArray(anyData.Data_PPA) && anyData.Data_PPA.length ? anyData.Data_PPA : null) ||
    (data.ketepatan_waktu?.ppa_records?.length ? data.ketepatan_waktu.ppa_records : null) ||
    [];

  const trips = data.rekonsiliasi?.per_perjalanan || [];
  const masterRecords = getMasterRitRecords(data);
  const sourceList = rawPpa.length > 0 ? rawPpa : trips;

  return sourceList.map((rec) => {
    const idStr = String(rec.id_perjalanan || rec.ID_PERJALANAN || "");
    const mainIdPart = idStr.split("-GANTI-")[0] || idStr;
    const ritMatch = mainIdPart.match(/(R\d+)/i);
    const korMatch = mainIdPart.match(/^(KOR\d+)/i);
    const dateMatch = mainIdPart.match(/(\d{4})(\d{2})(\d{2})$/);
    const extractedDate = dateMatch ? `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` : "";

    const tanggal = String(rec.tanggal || rec.TANGGAL || extractedDate || "").slice(0, 10);
    const koridor = String(
      rec.koridor || rec.KORIDOR || (korMatch ? korMatch[1] : "KOR01")
    ).toUpperCase();
    const armada = String(
      rec.armada || rec.NO_LAMBUNG || rec.lambung || "-"
    ).toUpperCase();
    const rit = String(
      rec.rit || rec.RIT || (ritMatch ? ritMatch[1] : "-")
    ).toUpperCase();

    const master =
      masterRecords.find(
        (m) =>
          m.tanggal === tanggal &&
          String(m.armada).toUpperCase() === armada &&
          String(m.rit).toUpperCase() === rit
      ) ||
      masterRecords.find(
        (m) => String(m.armada).toUpperCase() === armada && String(m.rit).toUpperCase() === rit
      );

    const tripMatch = trips.find(
      (t) =>
        (idStr && String(t.id_perjalanan || "").toUpperCase() === idStr.toUpperCase()) ||
        (t.tanggal === tanggal &&
          String(t.armada).toUpperCase() === armada &&
          String(t.rit).toUpperCase() === rit)
    );

    const candidatePramudi =
      rec.pramudi || rec.PRAMUDI || rec.nama_pramudi || tripMatch?.pramudi || master?.pramudi;
    const pramudi = String(candidatePramudi || "-").trim();

    const arah = normalizeArahLabel(
      rec.arah || rec.ARAH || (rec.terminal_awal && rec.terminal_akhir)
        ? {
            arah: rec.arah || rec.ARAH,
            terminal_awal: rec.terminal_awal || rec.TERMINAL_AWAL,
            terminal_akhir: rec.terminal_akhir || rec.TERMINAL_AKHIR,
            armada,
            rit,
          }
        : tripMatch || master || { armada, rit }
    );

    const rawHeadway =
      rec.headway_pos ??
      rec.HEADWAY_POS ??
      rec.HEADWAY ??
      rec.headway ??
      tripMatch?.headway_pos ??
      null;
    const headwayVal =
      rawHeadway !== null && rawHeadway !== "" && !Number.isNaN(Number(rawHeadway))
        ? Number(rawHeadway)
        : null;

    const rawWaktuPos = rec.waktu_tempuh_pos ?? tripMatch?.waktu_tempuh_pos ?? null;
    const waktuPosVal =
      rawWaktuPos !== null && rawWaktuPos !== "" && !Number.isNaN(Number(rawWaktuPos))
        ? Number(rawWaktuPos)
        : null;

    return {
      id_perjalanan:
        idStr ||
        (tanggal && armada !== "-" && rit !== "-"
          ? `${koridor}-${armada}${rit}${tanggal.replace(/-/g, "")}`
          : "-"),
      tanggal,
      koridor,
      armada,
      rit,
      pramudi,
      arah,
      pos_ppa: rec.pos_ppa || rec.pos || rec.POS || tripMatch?.pos_ppa || "-",
      jam_tiba_pos:
        rec.jam_tiba_pos || rec.jam_tiba || rec.JAM_TIBA || tripMatch?.jam_tiba_pos || "-",
      headway_pos: headwayVal,
      waktu_tempuh_pos: waktuPosVal,
      keterangan: rec.keterangan || rec.KETERANGAN || "",
    };
  });
}

export function extractTripBreakdown(
  trip: TripRecord,
  globalDist?: DashboardData["penumpang_dan_pendapatan"]
): TripBreakdown {
  const totalPnp = Number(trip.penumpang_kasir || trip.penumpang_pramujasa || 0);
  const totalRev = Number(trip.pendapatan || 0);
  const mr = trip.metode_rincian || {};

  let pnpTunaiMurni = Number(mr.tunai ?? trip.pnp_tunai ?? 0);
  let pnpManual = Number(mr.manual ?? trip.pnp_manual ?? 0);
  let pnpPpt = Number(mr.ppt ?? trip.pnp_ppt ?? 0);
  let pnpNonTunai = Number(mr.nontunai ?? trip.pnp_nontunai ?? 0);

  if (pnpTunaiMurni + pnpManual + pnpPpt + pnpNonTunai === 0 && totalPnp > 0) {
    const gm = globalDist?.metode_pembayaran;
    const gmTunai = Number(gm?.TUNAI || 0);
    const gmManual = Number(gm?.MANUAL || 0);
    const gmPpt = Number(gm?.PPT || 0);
    const gmNonTunai = Number(gm?.NONTUNAI || 0);
    const gmTotal = gmTunai + gmManual + gmPpt + gmNonTunai;

    if (gmTotal > 0) {
      pnpManual = Math.round((gmManual / gmTotal) * totalPnp);
      pnpPpt = Math.round((gmPpt / gmTotal) * totalPnp);
      pnpNonTunai = Math.round((gmNonTunai / gmTotal) * totalPnp);
      pnpTunaiMurni = Math.max(0, totalPnp - pnpManual - pnpPpt - pnpNonTunai);
    } else {
      pnpTunaiMurni = totalPnp;
    }
  }

  const pnpTunaiGabungan = pnpTunaiMurni + pnpManual + pnpPpt;
  const sumAllPnp = pnpTunaiGabungan + pnpNonTunai || 1;

  const revTunaiGabungan =
    mr.rev_tunai !== undefined
      ? Number(mr.rev_tunai)
      : Math.round((pnpTunaiGabungan / sumAllPnp) * totalRev);
  const revNonTunai =
    mr.rev_nontunai !== undefined
      ? Number(mr.rev_nontunai)
      : Math.max(0, totalRev - revTunaiGabungan);

  const katTunai: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };
  const katNonTunai: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };

  // === PERBAIKAN RINCIAN KATEGORI (3): kategori_rincian juga dibuat case-insensitive ===
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pickKategoriRincian = (obj: any, c: CategoryKey): number => {
    if (!obj) return 0;
    const lower = c.toLowerCase();
    const titled = c.charAt(0).toUpperCase() + c.slice(1).toLowerCase();
    return Number(obj[c] ?? obj[lower] ?? obj[titled] ?? 0);
  };

  if (trip.kategori_rincian?.tunai || trip.kategori_rincian?.nontunai) {
    REKAP_CATEGORIES.forEach((c) => {
      katTunai[c] = pickKategoriRincian(trip.kategori_rincian?.tunai, c);
      katNonTunai[c] = pickKategoriRincian(trip.kategori_rincian?.nontunai, c);
    });
  } else {
    const detailHalte = Array.isArray(trip.detail_halte) ? trip.detail_halte : [];
    const rawCat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };
    detailHalte.forEach((h) => {
      rawCat.UMUM += Number(h.umum || 0);
      rawCat.PELAJAR += Number(h.pelajar || 0);
      rawCat.BURUH += Number(h.buruh || 0);
      rawCat.LANSIA += Number(h.lansia || 0);
      rawCat.VETERAN += Number(h.veteran || 0);
      rawCat.DISABILITAS += Number(h.disabilitas || 0);
    });
    let sumRaw = REKAP_CATEGORIES.reduce((s, c) => s + rawCat[c], 0);
    // === PERBAIKAN RINCIAN KATEGORI (4): pakai distribusi global DULU, baru fallback UMUM ===
    // Sebelumnya: kalau sumRaw === 0 langsung rawCat.UMUM = totalPnp,
    // sehingga cabang globalDist.kategori_penumpang di bawah tidak pernah jalan (dead code).
    // Sekarang: kalau detail_halte tidak punya kategori, pakai proporsi
    // kategori_penumpang dari API. Hanya kalau itu juga kosong, baru ke UMUM.
    if (sumRaw === 0 && totalPnp > 0) {
      if (globalDist?.kategori_penumpang) {
        const gk = globalDist.kategori_penumpang;
        const sumGk = REKAP_CATEGORIES.reduce((s, c) => s + Number(gk[c] || 0), 0);
        if (sumGk > 0) {
          REKAP_CATEGORIES.forEach((c) => {
            rawCat[c] = Number(gk[c] || 0);
          });
          sumRaw = sumGk;
        }
      }
      if (sumRaw === 0) {
        rawCat.UMUM = totalPnp;
        sumRaw = totalPnp;
      }
    }
    if (sumRaw > 0) {
      REKAP_CATEGORIES.forEach((c) => {
        const share = rawCat[c] / sumRaw;
        katTunai[c] = Math.round(pnpTunaiGabungan * share);
        katNonTunai[c] = Math.round(pnpNonTunai * share);
      });
    } else if (globalDist?.kategori_penumpang) {
      const gk = globalDist.kategori_penumpang;
      const sumGk = REKAP_CATEGORIES.reduce((s, c) => s + Number(gk[c] || 0), 0);
      if (sumGk > 0) {
        let remTunai = pnpTunaiGabungan;
        let remNonTunai = pnpNonTunai;
        REKAP_CATEGORIES.forEach((c, idx) => {
          if (idx === REKAP_CATEGORIES.length - 1) {
            katTunai[c] = Math.max(0, remTunai);
            katNonTunai[c] = Math.max(0, remNonTunai);
          } else {
            const share = Number(gk[c] || 0) / sumGk;
            const tVal = Math.min(remTunai, Math.round(pnpTunaiGabungan * share));
            const nVal = Math.min(remNonTunai, Math.round(pnpNonTunai * share));
            katTunai[c] = tVal;
            katNonTunai[c] = nVal;
            remTunai -= tVal;
            remNonTunai -= nVal;
          }
        });
      } else {
        katTunai.UMUM = pnpTunaiGabungan;
        katNonTunai.UMUM = pnpNonTunai;
      }
    } else {
      katTunai.UMUM = pnpTunaiGabungan;
      katNonTunai.UMUM = pnpNonTunai;
    }
  }

  return {
    tanggal: trip.tanggal || getTodayISO(),
    pnpTunaiMurni,
    pnpManual,
    pnpPpt,
    pnpTunaiGabungan,
    pnpNonTunai,
    revTunaiGabungan,
    revNonTunai,
    katTunai,
    katNonTunai,
  };
}

export function getFilteredMetricFromBreakdown(
  bd: TripBreakdown,
  metode: "ALL" | "TUNAI" | "NONTUNAI"
) {
  let pnp = 0;
  let rev = 0;
  const katPnp: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };
  const katRev: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };

  if (metode === "TUNAI") {
    pnp = bd.pnpTunaiGabungan;
    rev = bd.revTunaiGabungan;
    REKAP_CATEGORIES.forEach((c) => {
      katPnp[c] = bd.katTunai[c];
    });
  } else if (metode === "NONTUNAI") {
    pnp = bd.pnpNonTunai;
    rev = bd.revNonTunai;
    REKAP_CATEGORIES.forEach((c) => {
      katPnp[c] = bd.katNonTunai[c];
    });
  } else {
    pnp = bd.pnpTunaiGabungan + bd.pnpNonTunai;
    rev = bd.revTunaiGabungan + bd.revNonTunai;
    REKAP_CATEGORIES.forEach((c) => {
      katPnp[c] = bd.katTunai[c] + bd.katNonTunai[c];
    });
  }

  const weightedSum = REKAP_CATEGORIES.reduce(
    (s, c) => s + katPnp[c] * (REKAP_TARIF[c] || 0),
    0
  );
  REKAP_CATEGORIES.forEach((c) => {
    if (weightedSum > 0 && rev > 0) {
      katRev[c] = Math.round(((katPnp[c] * (REKAP_TARIF[c] || 0)) / weightedSum) * rev);
    } else {
      katRev[c] = katPnp[c] * (REKAP_TARIF[c] || 0);
    }
  });

  return { pnp, rev, katPnp, katRev };
}

export function getTripPassengerCount(
  t: TripRecord,
  entityType: "pramujasa" | "pramudi" | "armada"
): number {
  if (entityType === "pramujasa") {
    return Number(t.penumpang_pramujasa ?? t.penumpang_kasir ?? 0);
  }
  return Number(t.penumpang_kasir || t.penumpang_pramujasa || 0);
}
