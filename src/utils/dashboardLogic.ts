import { REKAP_CATEGORIES, REKAP_TARIF } from "../data/demoData";
import type {
  CategoryKey,
  DashboardData,
  DataOperasionalRow,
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
  const rawOperasional: any[] =
    raw?.data_operasional || raw?.Data_Operasional || raw?.operasional_rows || [];
  const normalizedOperasional: DataOperasionalRow[] = Array.isArray(rawOperasional)
    ? rawOperasional
        .filter((o) => String(o?.id_perjalanan || o?.ID_PERJALANAN || "").trim() !== "")
        .map((o) => {
          const idP = String(o?.id_perjalanan || o?.ID_PERJALANAN || "").trim().toUpperCase();
          const mainP = idP.split("-GANTI-")[0] || idP;
          const mDate = mainP.match(/(\d{4})(\d{2})(\d{2})$/);
          const extractedDt = mDate ? `${mDate[1]}-${mDate[2]}-${mDate[3]}` : "";
          const mArm = mainP.match(/^KOR\d+-([A-Z0-9]+?)R\d+/);
          const mRit = mainP.match(/(R\d+)/);
          const tglOp = String(
            o?.tanggal_operasional || o?.TANGGAL_OPERASIONAL || o?.tanggal || o?.TANGGAL || extractedDt || ""
          ).slice(0, 10);
          const armOp = String(
            o?.id_armada || o?.ID_ARMADA || o?.armada || o?.NO_LAMBUNG || (mArm ? mArm[1] : "") || "-"
          ).trim().toUpperCase();
          const ritOp = String(
            o?.id_rit || o?.ID_RIT || o?.rit || o?.RIT || (mRit ? mRit[1] : "") || "-"
          ).trim().toUpperCase();
          const namaPr = String(
            o?.nama_pramudi || o?.NAMA_PRAMUDI || o?.pramudi || o?.PRAMUDI || o?.id_pramudi || o?.ID_PRAMUDI || ""
          ).trim();
          return {
            id_perjalanan: idP,
            id_manifest: String(o?.id_manifest || o?.ID_MANIFEST || "").trim(),
            tanggal_operasional: tglOp,
            id_koridor: String(o?.id_koridor || o?.ID_KORIDOR || o?.koridor || "KOR01").trim().toUpperCase(),
            id_jadwal: String(o?.id_jadwal || o?.ID_JADWAL || "").trim().toUpperCase(),
            id_armada: armOp,
            id_rit: ritOp,
            id_rit_harian: String(o?.id_rit_harian || o?.ID_RIT_HARIAN || "").trim(),
            pola_operasional: String(o?.pola_operasional || o?.POLA_OPERASIONAL || "").trim().toUpperCase(),
            terminal_awal: String(o?.terminal_awal || o?.TERMINAL_AWAL || "").trim().toUpperCase(),
            terminal_akhir: String(o?.terminal_akhir || o?.TERMINAL_AKHIR || "").trim().toUpperCase(),
            jam_berangkat: String(o?.jam_berangkat || o?.JAM_BERANGKAT || "").trim(),
            id_pramudi: String(o?.id_pramudi || o?.ID_PRAMUDI || "").trim(),
            nama_pramudi: namaPr,
            id_pramujasa: String(o?.id_pramujasa || o?.ID_PRAMUJASA || "").trim(),
            nama_pramujasa: String(o?.nama_pramujasa || o?.NAMA_PRAMUJASA || o?.pramujasa || "").trim(),
            id_timer: String(o?.id_timer || o?.ID_TIMER || "").trim(),
            nama_timer: String(o?.nama_timer || o?.NAMA_TIMER || o?.timer || "").trim(),
            id_kasir: String(o?.id_kasir || o?.ID_KASIR || "").trim(),
            nama_kasir: String(o?.nama_kasir || o?.NAMA_KASIR || o?.kasir || "").trim(),
            id_ppa: String(o?.id_ppa || o?.ID_PPA || "").trim(),
            nama_ppa: String(o?.nama_ppa || o?.NAMA_PPA || o?.ppa || "").trim(),
            id_ppt: String(o?.id_ppt || o?.ID_PPT || "").trim(),
            nama_ppt: String(o?.nama_ppt || o?.NAMA_PPT || o?.ppt || "").trim(),
            status_perjalanan: String(o?.status_perjalanan || o?.STATUS_PERJALANAN || "TERJADWAL").trim().toUpperCase(),
            keterangan: String(o?.keterangan || o?.KETERANGAN || "").trim(),
          };
        })
    : [];

  const opById = new Map<string, DataOperasionalRow>();
  const opByDateKey = new Map<string, DataOperasionalRow>();
  const opByArmRit = new Map<string, DataOperasionalRow>();
  normalizedOperasional.forEach((op) => {
    const idUpper = op.id_perjalanan.toUpperCase();
    const baseId = idUpper.split("-GANTI-")[0] || idUpper;
    if (idUpper) opById.set(idUpper, op);
    if (baseId && !opById.has(baseId)) opById.set(baseId, op);
    if (op.tanggal_operasional && op.id_armada && op.id_rit) {
      opByDateKey.set(`${op.tanggal_operasional}|${op.id_armada}|${op.id_rit}`, op);
    }
    if (op.id_armada && op.id_rit) {
      opByArmRit.set(`${op.id_armada}|${op.id_rit}`, op);
    }
  });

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
      t.headway_pos !== undefined && t.headway_pos !== null && Number(t.headway_pos) <= 240
        ? Number(t.headway_pos)
        : rawMatchedHeadway !== undefined &&
            rawMatchedHeadway !== null &&
            rawMatchedHeadway !== "" &&
            !Number.isNaN(Number(rawMatchedHeadway)) &&
            Number(rawMatchedHeadway) <= 240
          ? Number(rawMatchedHeadway)
          : null;

    const detailHalte: HalteDetail[] = Array.isArray(t.detail_halte)
      ? t.detail_halte
          .filter((h: any) => !h?.is_synthetic)
          .map((h: any) => {
            const label = resolveHalteLabel(h, "Halte");
            const pickH = (k: string) => {
              const l = k.toLowerCase();
              const u = k.toUpperCase();
              const tt = k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
              return Number(h?.[u] ?? h?.[l] ?? h?.[tt] ?? 0);
            };
            return {
              ...h,
              halte: label,
              nama_halte: label,
              umum: pickH("UMUM"),
              pelajar: pickH("PELAJAR"),
              buruh: pickH("BURUH"),
              lansia: pickH("LANSIA"),
              veteran: pickH("VETERAN"),
              disabilitas: pickH("DISABILITAS"),
              turun: Number(h?.turun ?? h?.TURUN ?? h?.total_turun ?? h?.TURUN_PNP ?? 0),
            };
          })
      : [];

    const matchedOp =
      (idStr ? opById.get(idStr.toUpperCase()) || opById.get(mainIdPart.toUpperCase()) : undefined) ||
      (tanggal ? opByDateKey.get(`${tanggal}|${armada}|${rit}`) : undefined) ||
      opByArmRit.get(`${armada}|${rit}`);

    const resolvedPramudi = isRealPramudi(matchedOp?.nama_pramudi)
      ? String(matchedOp?.nama_pramudi).trim()
      : isRealPramudi(t.pramudi)
        ? String(t.pramudi).trim()
        : t.pramudi || "-";

    const resolvedPpt =
      t.ppt && t.ppt !== "-"
        ? String(t.ppt).trim()
        : matchedOp?.nama_ppt && matchedOp.nama_ppt !== "-"
          ? String(matchedOp.nama_ppt).trim()
          : t.ppt || "-";

    return {
      ...t,
      tanggal,
      koridor,
      armada,
      rit,
      pramudi: resolvedPramudi,
      ppt: resolvedPpt,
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
          koridor: String(m.koridor || m.KORIDOR || m.ID_KORIDOR || "KOR01").toUpperCase(),
          armada: String(m.armada || m.KODE_BUS || m.NO_LAMBUNG || m.lambung || "").toUpperCase(),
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
  const pickRawCat = (key: string) => {
    const l = key.toLowerCase();
    const u = key.toUpperCase();
    const t = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
    return Number(
      rawKat[u] ??
      rawKat[l] ??
      rawKat[t] ??
      raw?.kategori_penumpang?.[u] ??
      raw?.kategori_penumpang?.[l] ??
      0
    );
  };
  let finalUmum = pickRawCat("UMUM");
  let finalPelajar = pickRawCat("PELAJAR");
  let finalBuruh = pickRawCat("BURUH");
  let finalLansia = pickRawCat("LANSIA");
  let finalVeteran = pickRawCat("VETERAN");
  let finalDisabilitas = pickRawCat("DISABILITAS");
  let sumRawKat =
    finalUmum +
    finalPelajar +
    finalBuruh +
    finalLansia +
    finalVeteran +
    finalDisabilitas;
  const nonUmumRaw =
    finalPelajar + finalBuruh + finalLansia + finalVeteran + finalDisabilitas;

  if (sumRawKat === 0 || nonUmumRaw === 0) {
    const aggCat: Record<string, number> = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    enrichedTrips.forEach((tr) => {
      const kr = tr.kategori_rincian;
      const krNonUmum = kr
        ? (["PELAJAR", "BURUH", "LANSIA", "VETERAN", "DISABILITAS"] as CategoryKey[]).reduce(
            (s, c) => s + Number(kr.tunai?.[c] || 0) + Number(kr.nontunai?.[c] || 0),
            0
          )
        : 0;
      const krSum = kr
        ? REKAP_CATEGORIES.reduce(
            (s, c) => s + Number(kr.tunai?.[c] || 0) + Number(kr.nontunai?.[c] || 0),
            0
          )
        : 0;

      const hList = Array.isArray(tr.detail_halte) ? tr.detail_halte : [];
      const dhSum = hList.reduce(
        (s, h) =>
          s +
          Number(h?.umum || 0) +
          Number(h?.pelajar || 0) +
          Number(h?.buruh || 0) +
          Number(h?.lansia || 0) +
          Number(h?.veteran || 0) +
          Number(h?.disabilitas || 0),
        0
      );

      if (krSum > 0 && (krNonUmum > 0 || dhSum === 0)) {
        REKAP_CATEGORIES.forEach((c) => {
          aggCat[c] += Number(kr?.tunai?.[c] || 0) + Number(kr?.nontunai?.[c] || 0);
        });
      } else {
        hList.forEach((h: any) => {
          aggCat.UMUM += Number(h?.umum || 0);
          aggCat.PELAJAR += Number(h?.pelajar || 0);
          aggCat.BURUH += Number(h?.buruh || 0);
          aggCat.LANSIA += Number(h?.lansia || 0);
          aggCat.VETERAN += Number(h?.veteran || 0);
          aggCat.DISABILITAS += Number(h?.disabilitas || 0);
        });
      }
    });
    const sumAgg = REKAP_CATEGORIES.reduce((s, c) => s + aggCat[c], 0);
    const nonUmumAgg =
      aggCat.PELAJAR + aggCat.BURUH + aggCat.LANSIA + aggCat.VETERAN + aggCat.DISABILITAS;
    if (sumAgg > 0 && (sumRawKat === 0 || nonUmumAgg > 0)) {
      finalUmum = aggCat.UMUM;
      finalPelajar = aggCat.PELAJAR;
      finalBuruh = aggCat.BURUH;
      finalLansia = aggCat.LANSIA;
      finalVeteran = aggCat.VETERAN;
      finalDisabilitas = aggCat.DISABILITAS;
      sumRawKat = sumAgg;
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
    data_operasional: normalizedOperasional,
    timer_by_trip: raw?.timer_by_trip || undefined,
    pramujasa_by_trip: raw?.pramujasa_by_trip || undefined,
    ppt_by_trip: raw?.ppt_by_trip || undefined,
    data_ppt: Array.isArray(raw?.data_ppt) ? raw.data_ppt : undefined,
    master_petugas: raw?.master_petugas || undefined,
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
  if (rawArah === "BK-BP" || rawArah === "BK_BP") return "BUKATEJA - BULUPITU";
  if (rawArah === "BP-BK" || rawArah === "BP_BK") return "BULUPITU - BUKATEJA";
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

export function getDataOperasionalRecords(data: DashboardData): DataOperasionalRow[] {
  if (Array.isArray(data.data_operasional) && data.data_operasional.length > 0) {
    return data.data_operasional;
  }
  const trips = data.rekonsiliasi?.per_perjalanan || [];
  return trips.map((t) => ({
    id_perjalanan: String(t.id_perjalanan || "").toUpperCase(),
    id_manifest: String(t.id_manifest || ""),
    tanggal_operasional: String(t.tanggal || "").slice(0, 10),
    id_koridor: String(t.koridor || "KOR01").toUpperCase(),
    id_jadwal: "",
    id_armada: String(t.armada || "-").toUpperCase(),
    id_rit: String(t.rit || "-").toUpperCase(),
    id_rit_harian: "",
    pola_operasional: String(t.pola_operasional || "").toUpperCase(),
    terminal_awal: String(t.terminal_awal || "").toUpperCase(),
    terminal_akhir: String(t.terminal_akhir || "").toUpperCase(),
    jam_berangkat: String(t.jam_berangkat || ""),
    id_pramudi: "",
    nama_pramudi: isRealPramudi(t.pramudi) ? String(t.pramudi).trim() : "",
    id_pramujasa: "",
    nama_pramujasa: t.pramujasa && t.pramujasa !== "-" ? String(t.pramujasa).trim() : "",
    id_timer: "",
    nama_timer: t.timer && t.timer !== "-" ? String(t.timer).trim() : "",
    id_kasir: "",
    nama_kasir: t.kasir && t.kasir !== "-" ? String(t.kasir).trim() : "",
    id_ppa: "",
    nama_ppa: t.ppa && t.ppa !== "-" ? String(t.ppa).trim() : "",
    id_ppt: "",
    nama_ppt: t.ppt && t.ppt !== "-" ? String(t.ppt).trim() : "",
    status_perjalanan: String(t.status_perjalanan || "TERJADWAL").toUpperCase(),
    keterangan: String(t.keterangan || ""),
  }));
}

export function findOperasionalRecord(
  operasionalRecords: DataOperasionalRow[],
  query: {
    id_perjalanan?: string;
    tanggal?: string;
    armada?: string;
    rit?: string;
    pramudi?: string;
  }
): DataOperasionalRow | undefined {
  if (!Array.isArray(operasionalRecords) || operasionalRecords.length === 0) {
    return undefined;
  }
  const qId = String(query.id_perjalanan || "").trim().toUpperCase();
  const qBaseId = qId.split("-GANTI-")[0] || qId;
  const qTgl = String(query.tanggal || "").trim().slice(0, 10);
  const qArm = String(query.armada || "").trim().toUpperCase();
  const qRit = String(query.rit || "").trim().toUpperCase();
  const qPr = String(query.pramudi || "").trim().toUpperCase();

  const matchesPramudi = (op: DataOperasionalRow) =>
    !qPr || String(op.nama_pramudi || "").trim().toUpperCase() === qPr;

  // 1) Exact / base ID_PERJALANAN match
  if (qId && qId !== "-") {
    const byId =
      operasionalRecords.find(
        (op) =>
          (op.id_perjalanan.toUpperCase() === qId ||
            op.id_perjalanan.toUpperCase().split("-GANTI-")[0] === qBaseId) &&
          matchesPramudi(op)
      ) ||
      operasionalRecords.find(
        (op) =>
          op.id_perjalanan.toUpperCase() === qId ||
          op.id_perjalanan.toUpperCase().split("-GANTI-")[0] === qBaseId
      );
    if (byId) return byId;
  }

  // 2) Exact (Tanggal + No. Lambung + Rit) match
  if (qArm && qArm !== "-" && qRit && qRit !== "-") {
    if (qTgl) {
      const byDateArmRit =
        operasionalRecords.find(
          (op) =>
            op.tanggal_operasional === qTgl &&
            op.id_armada.toUpperCase() === qArm &&
            op.id_rit.toUpperCase() === qRit &&
            matchesPramudi(op)
        ) ||
        operasionalRecords.find(
          (op) =>
            op.tanggal_operasional === qTgl &&
            op.id_armada.toUpperCase() === qArm &&
            op.id_rit.toUpperCase() === qRit
        );
      if (byDateArmRit) return byDateArmRit;
    }

    // 3) Fallback (No. Lambung + Rit)
    const byArmRit =
      operasionalRecords.find(
        (op) =>
          op.id_armada.toUpperCase() === qArm &&
          op.id_rit.toUpperCase() === qRit &&
          matchesPramudi(op)
      ) ||
      operasionalRecords.find(
        (op) =>
          op.id_armada.toUpperCase() === qArm &&
          op.id_rit.toUpperCase() === qRit
      );
    if (byArmRit) return byArmRit;
  }

  // 4) Match by Pramudi (with optional tanggal / armada / rit)
  if (qPr) {
    return (
      operasionalRecords.find(
        (op) =>
          matchesPramudi(op) &&
          (!qTgl || op.tanggal_operasional === qTgl) &&
          (!qArm || qArm === "-" || op.id_armada.toUpperCase() === qArm) &&
          (!qRit || qRit === "-" || op.id_rit.toUpperCase() === qRit)
      ) ||
      operasionalRecords.find(
        (op) =>
          matchesPramudi(op) &&
          (!qTgl || op.tanggal_operasional === qTgl)
      ) ||
      operasionalRecords.find((op) => matchesPramudi(op))
    );
  }

  // 5) Fallback (Tanggal + No. Lambung) or (No. Lambung)
  if (qArm && qArm !== "-") {
    return (
      (qTgl
        ? operasionalRecords.find(
            (op) => op.tanggal_operasional === qTgl && op.id_armada.toUpperCase() === qArm
          )
        : undefined) ||
      operasionalRecords.find((op) => op.id_armada.toUpperCase() === qArm)
    );
  }

  return undefined;
}

export function resolvePramudiFromOperasional(
  operasionalRecords: DataOperasionalRow[],
  query: {
    id_perjalanan?: string;
    tanggal?: string;
    armada?: string;
    rit?: string;
    fallback?: unknown;
  }
): string {
  const op = findOperasionalRecord(operasionalRecords, {
    id_perjalanan: query.id_perjalanan,
    tanggal: query.tanggal,
    armada: query.armada,
    rit: query.rit,
  });
  if (op && isRealPramudi(op.nama_pramudi)) {
    return op.nama_pramudi.trim();
  }
  if (isRealPramudi(query.fallback)) {
    return String(query.fallback).trim();
  }
  return "-";
}

export function computeTripMetrics(
  trip: TripRecord,
  masterRecords: MasterRitRecord[],
  operasionalRecords: DataOperasionalRow[] = []
): EnrichedTripMetrics {
  const opMatch = findOperasionalRecord(operasionalRecords, {
    id_perjalanan: trip.id_perjalanan,
    tanggal: trip.tanggal,
    armada: trip.armada,
    rit: trip.rit,
  });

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

  const pramudi = isRealPramudi(opMatch?.nama_pramudi)
    ? String(opMatch?.nama_pramudi).trim()
    : isRealPramudi(trip.pramudi)
      ? String(trip.pramudi).trim()
      : isRealPramudi(master?.pramudi)
        ? String(master?.pramudi).trim()
        : "-";
  const arah = normalizeArahLabel({
    arah: (master && master.arah) || trip.arah,
    terminal_awal: (master && master.terminal_awal) || trip.terminal_awal,
    terminal_akhir: (master && master.terminal_akhir) || trip.terminal_akhir,
    armada: trip.armada,
    rit: trip.rit,
  });
  const jamBerangkat = (master && master.jam_berangkat) || opMatch?.jam_berangkat || trip.jam_berangkat || "-";
  const waktuPos =
    trip.waktu_tempuh_pos !== null && trip.waktu_tempuh_pos !== undefined
      ? Number(trip.waktu_tempuh_pos)
      : 0;
  const parseMin = (v?: string | null) => {
    const m = String(v || "").trim().match(/(\d{1,2}):(\d{2})/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const brgTimerMin = parseMin(trip.jam_berangkat_timer || trip.jam_berangkat_aktual);
  const tibaPjMin = parseMin(trip.jam_tiba_pramujasa);
  const calcPjTimer =
    brgTimerMin !== null && tibaPjMin !== null && tibaPjMin >= brgTimerMin
      ? tibaPjMin - brgTimerMin
      : null;
  const waktuTotal =
    calcPjTimer !== null
      ? calcPjTimer
      : trip.waktu_tempuh_total !== null && trip.waktu_tempuh_total !== undefined
        ? Number(trip.waktu_tempuh_total)
        : 0;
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
    matchedMaster: Boolean(
      (opMatch && isRealPramudi(opMatch.nama_pramudi)) ||
        (master && isRealPramudi(master.pramudi))
    ),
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
  const operasionalRecords = getDataOperasionalRecords(data);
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

    const opMatch = findOperasionalRecord(operasionalRecords, {
      id_perjalanan: idStr,
      tanggal,
      armada,
      rit,
    });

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

    const candidatePramudi = isRealPramudi(opMatch?.nama_pramudi)
      ? opMatch?.nama_pramudi
      : isRealPramudi(rec.pramudi || rec.PRAMUDI || rec.nama_pramudi)
        ? rec.pramudi || rec.PRAMUDI || rec.nama_pramudi
        : isRealPramudi(tripMatch?.pramudi)
          ? tripMatch?.pramudi
          : master?.pramudi;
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

  const detailHalte = Array.isArray(trip.detail_halte)
    ? trip.detail_halte.filter((h) => !h.is_synthetic)
    : [];
  const dhHasMethodSplit = detailHalte.some((h) => Boolean(h.tunai_kat || h.nontunai_kat));
  const dhCat: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };
  const dhTunai: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };
  const dhNonTunai: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };
  detailHalte.forEach((h) => {
    dhCat.UMUM += Number(h.umum || 0);
    dhCat.PELAJAR += Number(h.pelajar || 0);
    dhCat.BURUH += Number(h.buruh || 0);
    dhCat.LANSIA += Number(h.lansia || 0);
    dhCat.VETERAN += Number(h.veteran || 0);
    dhCat.DISABILITAS += Number(h.disabilitas || 0);
    if (h.tunai_kat || h.nontunai_kat) {
      REKAP_CATEGORIES.forEach((c) => {
        dhTunai[c] += Number(h.tunai_kat?.[c] || 0);
        dhNonTunai[c] += Number(h.nontunai_kat?.[c] || 0);
      });
    }
  });
  const dhSum = REKAP_CATEGORIES.reduce((s, c) => s + dhCat[c], 0);
  const dhNonUmum =
    dhCat.PELAJAR + dhCat.BURUH + dhCat.LANSIA + dhCat.VETERAN + dhCat.DISABILITAS;

  const kr = trip.kategori_rincian;
  const krSum = kr
    ? REKAP_CATEGORIES.reduce(
        (s, c) => s + Number(kr.tunai?.[c] || 0) + Number(kr.nontunai?.[c] || 0),
        0
      )
    : 0;
  const krNonUmum = kr
    ? (["PELAJAR", "BURUH", "LANSIA", "VETERAN", "DISABILITAS"] as CategoryKey[]).reduce(
        (s, c) => s + Number(kr.tunai?.[c] || 0) + Number(kr.nontunai?.[c] || 0),
        0
      )
    : 0;

  if (krSum > 0 && (krNonUmum > 0 || dhNonUmum === 0)) {
    REKAP_CATEGORIES.forEach((c) => {
      katTunai[c] = Number(kr?.tunai?.[c] || 0);
      katNonTunai[c] = Number(kr?.nontunai?.[c] || 0);
    });
  } else if (dhHasMethodSplit && dhSum > 0) {
    REKAP_CATEGORIES.forEach((c) => {
      katTunai[c] = dhTunai[c];
      katNonTunai[c] = dhNonTunai[c];
    });
  } else if (dhSum > 0) {
    let remTunai = pnpTunaiGabungan;
    let remNonTunai = pnpNonTunai;
    REKAP_CATEGORIES.forEach((c, idx) => {
      if (idx === REKAP_CATEGORIES.length - 1) {
        katTunai[c] = Math.max(0, remTunai);
        katNonTunai[c] = Math.max(0, remNonTunai);
      } else {
        const share = dhCat[c] / dhSum;
        const tVal = Math.min(remTunai, Math.round(pnpTunaiGabungan * share));
        const nVal = Math.min(remNonTunai, Math.round(pnpNonTunai * share));
        katTunai[c] = tVal;
        katNonTunai[c] = nVal;
        remTunai -= tVal;
        remNonTunai -= nVal;
      }
    });
  } else if (globalDist?.kategori_penumpang) {
    const gk = globalDist.kategori_penumpang;
    const sumGk = REKAP_CATEGORIES.reduce((s, c) => s + Number(gk[c] || 0), 0);
    const nonUmumGk =
      Number(gk.PELAJAR || 0) +
      Number(gk.BURUH || 0) +
      Number(gk.LANSIA || 0) +
      Number(gk.VETERAN || 0) +
      Number(gk.DISABILITAS || 0);
    if (sumGk > 0 && nonUmumGk > 0) {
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
