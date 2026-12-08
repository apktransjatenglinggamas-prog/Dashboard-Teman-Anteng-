import React, { useMemo, useState } from "react";

export interface DbPramujasaRow {
  ID_DETAIL?: string;
  ID_PRAMUJASA_TRANSAKSI?: string;
  TANGGAL: string;
  KORIDOR?: string;
  ID_PERJALANAN?: string;
  ID_ARMADA: string;
  RIT: string;
  SHIFT?: string;
  ID_LOKASI: string;
  NAMA_HALTE?: string;
  JAM_TIBA?: string;
  TUNAI_UMUM?: number | string;
  TUNAI_BURUH?: number | string;
  TUNAI_PELAJAR?: number | string;
  TUNAI_LANSIA?: number | string;
  TUNAI_DISABILITAS?: number | string;
  TUNAI_VETERAN?: number | string;
  NONTUNAI_UMUM?: number | string;
  NONTUNAI_BURUH?: number | string;
  NONTUNAI_PELAJAR?: number | string;
  NONTUNAI_LANSIA?: number | string;
  NONTUNAI_DISABILITAS?: number | string;
  NONTUNAI_VETERAN?: number | string;
  MANUAL_UMUM?: number | string;
  MANUAL_BURUH?: number | string;
  MANUAL_PELAJAR?: number | string;
  MANUAL_LANSIA?: number | string;
  MANUAL_DISABILITAS?: number | string;
  MANUAL_VETERAN?: number | string;
  PPT_UMUM?: number | string;
  PPT_BURUH?: number | string;
  PPT_PELAJAR?: number | string;
  PPT_LANSIA?: number | string;
  PPT_DISABILITAS?: number | string;
  PPT_VETERAN?: number | string;
  TOTAL_TUNAI?: number | string;
  TOTAL_NON_TUNAI?: number | string;
  TOTAL_MANUAL?: number | string;
  TOTAL_PPT?: number | string;
  TOTAL_PNP_NAIK?: number | string;
  TOTAL_PNP_PPT?: number | string;
  TOTAL_PNP_TURUN?: number | string;
  TOTAL_PNP_TRANSIT?: number | string;
  TOTAL_PENDAPATAN_RP?: number | string;
  KATEGORI_PENUMPANG?: string;
  ARAH?: string;
  UMUM?: number | string;
  PELAJAR?: number | string;
  BURUH?: number | string;
  VETERAN?: number | string;
  DISABILITAS?: number | string;
  LANSIA?: number | string;
}

export interface MasterRitItem {
  RIT: string;
  ARAH?: string;
  ASAL?: string;
  TUJUAN?: string;
}

interface HalteTemplateItem {
  idHalte: string;
  namaHalte: string;
}

// Urutan halte persis seperti baris 11..34 di REKAP PENUMPANG PERHALTE.xlsx (Arah Berangkat / Genap)
const HALTE_GENAP_TEMPLATE: HalteTemplateItem[] = [
  { idHalte: "HT01", namaHalte: "TERMINAL BULUPITU" },
  { idHalte: "HT02", namaHalte: "SPBU CANDIMAS" },
  { idHalte: "HT03", namaHalte: "DEPO PELITA" },
  { idHalte: "HT04", namaHalte: "SMP N 1 SOKARAJA" },
  { idHalte: "HT05", namaHalte: "SIMPANG 4 (KLENTENG) 1" },
  { idHalte: "HT06", namaHalte: "SMA N 1 SOKARAJA 1" },
  { idHalte: "HT07", namaHalte: "BULOG 1" },
  { idHalte: "HT08", namaHalte: "BANJARSARI KIDUL 1" },
  { idHalte: "HT09", namaHalte: "TERMINAL JOMPO" },
  { idHalte: "HT10", namaHalte: "FAKULTAS TEKNIK UNSOED 1" },
  { idHalte: "HT11", namaHalte: "SMP 2 KALIMANAH 1" },
  { idHalte: "HT12", namaHalte: "SELABAYA 1" },
  { idHalte: "HT13", namaHalte: "SMK YPT 1 " },
  { idHalte: "HT14", namaHalte: "TERMINAL PURBALINGGA" },
  { idHalte: "HT15", namaHalte: "INDOKORES" },
  { idHalte: "HT16", namaHalte: "TAMAN USMAN JANATIN" },
  { idHalte: "HT17", namaHalte: "PMI PURBALINGGA 1" },
  { idHalte: "HT18", namaHalte: "SMP N 2 PURBALINGGA 1" },
  { idHalte: "HT19", namaHalte: "MAN PURBALINGGA 1" },
  { idHalte: "HT20", namaHalte: "KEDUNG MENJANGAN 1" },
  { idHalte: "HT21", namaHalte: "SIMPANG 3 BOJONG 1" },
  { idHalte: "HT22", namaHalte: "VICTORIA 1" },
  { idHalte: "HT23", namaHalte: "SMA N 1 BUKATEJA 1" },
  { idHalte: "HT24", namaHalte: "TERMINAL BUKATEJA" },
];

// Urutan halte persis seperti baris 46..89 di REKAP PENUMPANG PERHALTE.xlsx (Arah Pulang / Ganjil)
const HALTE_GANJIL_TEMPLATE: HalteTemplateItem[] = [
  { idHalte: "HT24", namaHalte: "TERMINAL BUKATEJA" },
  { idHalte: "HT25", namaHalte: "SMA N 1 BUKATEJA 2" },
  { idHalte: "HT26", namaHalte: "VICOTRIA 2" },
  { idHalte: "HT27", namaHalte: "SIMPANG 3 BOJONG 2" },
  { idHalte: "HT28", namaHalte: "KEDUNG MENJANGAN 2" },
  { idHalte: "HT29", namaHalte: "MAN PURBALINGGA 2" },
  { idHalte: "HT30", namaHalte: "SMP N 2 PURBALINGGA 2" },
  { idHalte: "HT31", namaHalte: "PMI PURBALINGGA 2" },
  { idHalte: "HT32", namaHalte: "SIMPANG 3 YURO" },
  { idHalte: "HT33", namaHalte: "TERMINAL PURBALINGGA" },
  { idHalte: "HT34", namaHalte: "SMK YPT 2" },
  { idHalte: "HT35", namaHalte: "SELABAYA" },
  { idHalte: "HT36", namaHalte: "SMP 2 KALIMANAH 2" },
  { idHalte: "HT37", namaHalte: "FAKULTAS TEKNIK UNSOED 2" },
  { idHalte: "HT38", namaHalte: "TERMINAL JOMPO" },
  { idHalte: "HT39", namaHalte: "AKPER YAKPERMAS" },
  { idHalte: "HT40", namaHalte: "BANJARSARI KIDUL 2" },
  { idHalte: "HT41", namaHalte: "BULOG" },
  { idHalte: "HT42", namaHalte: "SMA N 1 SOKARAJA 2" },
  { idHalte: "HT43", namaHalte: "SIMPANG 4 (KLENTHENG) 2" },
  { idHalte: "HT44", namaHalte: "KANTOR POS SOKARAJA" },
  { idHalte: "HT45", namaHalte: "SMP N 2 SOKARAJA" },
  { idHalte: "HT46", namaHalte: "FIKES UMP" },
  { idHalte: "HT47", namaHalte: "RS. ORTHOPEDI" },
  { idHalte: "HT48", namaHalte: "RS. MARGONO SOEKARJO" },
  { idHalte: "HT49", namaHalte: "SIMPANG 4 PANCURAWIS" },
  { idHalte: "HT50", namaHalte: "SIMPANG 4 KARANGBAWANG 1" },
  { idHalte: "HT51", namaHalte: "ANDHANG PANGRENAN 1 " },
  { idHalte: "HT52", namaHalte: "BIOSKOP RAJAWALI 1" },
  { idHalte: "HT53", namaHalte: "BANK MANDIRI 1" },
  { idHalte: "HT54", namaHalte: "RADIO RRI" },
  { idHalte: "HT55", namaHalte: "SMP N 1 PURWOKERTO" },
  { idHalte: "HT56", namaHalte: "PRATISTHA HARSA" },
  { idHalte: "HT57", namaHalte: "PASAR PON" },
  { idHalte: "HT58", namaHalte: "PASAR MANIS" },
  { idHalte: "HT59", namaHalte: "SMP BRUDERAN" },
  { idHalte: "HT60", namaHalte: "SMA N 1 PURWOKERTO" },
  { idHalte: "HT61", namaHalte: "SMK N 2 PURWOKERTO" },
  { idHalte: "HT62", namaHalte: "PASAR WAGE 1" },
  { idHalte: "HT63", namaHalte: "PASAR WAGE 2" },
  { idHalte: "HT64", namaHalte: "BIOSKOP RAJAWALI 2" },
  { idHalte: "HT65", namaHalte: "ANDHANG PANGRENAN 2 " },
  { idHalte: "HT66", namaHalte: "SIMPANG 4 KARANGBAWANG 2" },
  { idHalte: "HT01", namaHalte: "TERMINAL BULUPITU" },
];

const RIT_OPTIONS = ["R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08"];
const LAMBUNG_OPTIONS = [
  "LB01",
  "LB02",
  "LB03",
  "LB04",
  "LB05",
  "LB06",
  "LB07",
  "LB08",
  "LB09",
  "LB10",
  "LB11",
  "LB12",
  "LB13",
  "LB14",
  "LBC01",
];

interface RekapPenumpangPerHalteProps {
  rows: DbPramujasaRow[];
  masterRit?: MasterRitItem[];
  koridorDefault?: string;
  initialTanggal?: string;
  onRefresh?: () => Promise<void> | void;
  isLoading?: boolean;
}

export function formatLambung(value: string): string {
  const clean = value.trim().toUpperCase().replace(/\s+/g, "");
  if (!clean) return "";
  if (/^LBC\d+$/.test(clean)) return `LBC${clean.slice(3).padStart(2, "0")}`;
  if (/^LB\d+$/.test(clean)) return `LB${clean.slice(2).padStart(2, "0")}`;
  if (/^\d+$/.test(clean)) return `LB${clean.padStart(2, "0")}`;
  return clean;
}

export function formatRit(value: string): string {
  const clean = value.trim().toUpperCase().replace(/\s+/g, "");
  if (!clean) return "";
  if (/^R\d+$/.test(clean)) return `R${clean.slice(1).padStart(2, "0")}`;
  if (/^\d+$/.test(clean)) return `R${clean.padStart(2, "0")}`;
  return clean;
}

export function normalizeDateKey(value: string): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const dmy = raw.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const digits = raw.replace(/\D+/g, "");
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  }
  return raw;
}

export function generateIdPerjalanan(params: {
  koridor?: string;
  noLambung: string;
  ritKe: string;
  tanggal: string;
}): string {
  const koridor = (params.koridor || "KOR01").trim().toUpperCase();
  const lambung = formatLambung(params.noLambung);
  const rit = formatRit(params.ritKe);
  const tgl = normalizeDateKey(params.tanggal).replace(/[^0-9]/g, "");
  if (!lambung || !rit || !tgl) return "";
  return `${koridor}-${lambung}${rit}${tgl}`;
}

function toNumber(val: number | string | undefined | null): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const s = val.trim();
    if (!s || s.toUpperCase().includes("#ERROR") || s === "-") return 0;
    const normalized = s
      .replace(/Rp/gi, "")
      .replace(/\s+/g, "")
      .replace(/\.(?=\d{3}(\D|$))/g, "")
      .replace(",", ".");
    const num = Number(normalized);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

function escapeHtml(val: string | number): string {
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface RitMetric {
  umum: number;
  pelajar: number;
  buruh: number;
  veteran: number;
  disabilitas: number;
  lansia: number;
  transit: number;
  turun: number;
  reguler: number;
  eTicketing: number;
}

function emptyMetric(): RitMetric {
  return {
    umum: 0,
    pelajar: 0,
    buruh: 0,
    veteran: 0,
    disabilitas: 0,
    lansia: 0,
    transit: 0,
    turun: 0,
    reguler: 0,
    eTicketing: 0,
  };
}

function extractCategories(row: DbPramujasaRow) {
  const hasDetailCols =
    row.TUNAI_UMUM !== undefined ||
    row.NONTUNAI_UMUM !== undefined ||
    row.MANUAL_UMUM !== undefined ||
    row.PPT_UMUM !== undefined;

  if (hasDetailCols) {
    const umum =
      toNumber(row.TUNAI_UMUM) +
      toNumber(row.NONTUNAI_UMUM) +
      toNumber(row.MANUAL_UMUM) +
      toNumber(row.PPT_UMUM);
    const pelajar =
      toNumber(row.TUNAI_PELAJAR) +
      toNumber(row.NONTUNAI_PELAJAR) +
      toNumber(row.MANUAL_PELAJAR) +
      toNumber(row.PPT_PELAJAR);
    const buruh =
      toNumber(row.TUNAI_BURUH) +
      toNumber(row.NONTUNAI_BURUH) +
      toNumber(row.MANUAL_BURUH) +
      toNumber(row.PPT_BURUH);
    const veteran =
      toNumber(row.TUNAI_VETERAN) +
      toNumber(row.NONTUNAI_VETERAN) +
      toNumber(row.MANUAL_VETERAN) +
      toNumber(row.PPT_VETERAN);
    const disabilitas =
      toNumber(row.TUNAI_DISABILITAS) +
      toNumber(row.NONTUNAI_DISABILITAS) +
      toNumber(row.MANUAL_DISABILITAS) +
      toNumber(row.PPT_DISABILITAS);
    const lansia =
      toNumber(row.TUNAI_LANSIA) +
      toNumber(row.NONTUNAI_LANSIA) +
      toNumber(row.MANUAL_LANSIA) +
      toNumber(row.PPT_LANSIA);
    return { umum, pelajar, buruh, veteran, disabilitas, lansia };
  }

  const hasSummaryCols =
    row.UMUM !== undefined ||
    row.PELAJAR !== undefined ||
    row.BURUH !== undefined ||
    row.VETERAN !== undefined ||
    row.DISABILITAS !== undefined ||
    row.LANSIA !== undefined;

  if (hasSummaryCols) {
    return {
      umum: toNumber(row.UMUM),
      pelajar: toNumber(row.PELAJAR),
      buruh: toNumber(row.BURUH),
      veteran: toNumber(row.VETERAN),
      disabilitas: toNumber(row.DISABILITAS),
      lansia: toNumber(row.LANSIA),
    };
  }

  const naik =
    toNumber(row.TOTAL_PNP_NAIK) ||
    toNumber(row.TOTAL_TUNAI) +
      toNumber(row.TOTAL_NON_TUNAI) +
      toNumber(row.TOTAL_MANUAL) +
      toNumber(row.TOTAL_PPT ?? row.TOTAL_PNP_PPT);

  const kat = (row.KATEGORI_PENUMPANG || "UMUM").trim().toUpperCase();
  return {
    umum:
      !kat.includes("PELAJAR") &&
      !kat.includes("BURUH") &&
      !kat.includes("VETERAN") &&
      !kat.includes("DISABILITAS") &&
      !kat.includes("LANSIA")
        ? naik
        : 0,
    pelajar: kat.includes("PELAJAR") ? naik : 0,
    buruh: kat.includes("BURUH") ? naik : 0,
    veteran: kat.includes("VETERAN") ? naik : 0,
    disabilitas: kat.includes("DISABILITAS") ? naik : 0,
    lansia: kat.includes("LANSIA") ? naik : 0,
  };
}

interface PreviewHalteRow {
  idHalte: string;
  namaHalte: string;
  arah: string;
  umum: number;
  pelajar: number;
  buruh: number;
  veteran: number;
  disabilitas: number;
  lansia: number;
  transit: number;
  totalReguler: number;
  totalETicketing: number;
  totalNaik: number;
  totalTurun: number;
}

export const RekapPenumpangPerHalte: React.FC<RekapPenumpangPerHalteProps> = ({
  rows,
  koridorDefault = "KOR01",
  initialTanggal = "2026-12-07",
  onRefresh,
  isLoading = false,
}) => {
  const [tanggal, setTanggal] = useState(() => normalizeDateKey(initialTanggal));
  const [ritKe, setRitKe] = useState("");
  const [noLambung, setNoLambung] = useState("");
  const [arahFilter, setArahFilter] = useState("");

  const generatedId = useMemo(
    () =>
      generateIdPerjalanan({
        koridor: koridorDefault,
        noLambung,
        ritKe,
        tanggal,
      }),
    [koridorDefault, noLambung, ritKe, tanggal]
  );

  // Deduplikasi transaksi berdasarkan ID_DETAIL agar tidak terhitung ganda
  const deduplicatedRows = useMemo(() => {
    const seen = new Set<string>();
    const out: DbPramujasaRow[] = [];
    rows.forEach((r, idx) => {
      const key = r.ID_DETAIL
        ? `DTL|${r.ID_DETAIL}`
        : `${r.ID_PRAMUJASA_TRANSAKSI || idx}|${r.ID_PERJALANAN || ""}|${r.ID_LOKASI || ""}|${normalizeDateKey(r.TANGGAL || "")}|${r.TOTAL_PNP_NAIK || 0}|${r.TOTAL_PNP_TURUN || 0}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(r);
      }
    });
    return out;
  }, [rows]);

  // Filter data sesuai Tanggal, No. Lambung, Rit-ke (default semua R01-R08)
  const filteredRows = useMemo(() => {
    const normTgl = normalizeDateKey(tanggal);
    const normLb = formatLambung(noLambung);
    const normRit = formatRit(ritKe);

    return deduplicatedRows.filter((row) => {
      const rTgl = normalizeDateKey(row.TANGGAL || "");
      const rLb = formatLambung(row.ID_ARMADA || "");
      const rRit = formatRit(row.RIT || "");
      if (rRit && !RIT_OPTIONS.includes(rRit)) return false;
      if (normTgl && rTgl !== normTgl) return false;
      if (normLb && rLb !== normLb) return false;
      if (normRit && rRit !== normRit) return false;
      return true;
    });
  }, [deduplicatedRows, tanggal, noLambung, ritKe]);

  // Agregasi per (ID_HALTE + RIT) untuk pembentukan tabel Excel 61 kolom persis template
  const matrixByHalteRit = useMemo(() => {
    const map = new Map<string, RitMetric>();
    filteredRows.forEach((row) => {
      const idHalte = (row.ID_LOKASI || "").trim().toUpperCase();
      const rit = formatRit(row.RIT || "");
      if (!idHalte || !rit) return;
      const key = `${idHalte}|${rit}`;
      const curr = map.get(key) || emptyMetric();
      const cats = extractCategories(row);

      curr.umum += cats.umum;
      curr.pelajar += cats.pelajar;
      curr.buruh += cats.buruh;
      curr.veteran += cats.veteran;
      curr.disabilitas += cats.disabilitas;
      curr.lansia += cats.lansia;
      curr.transit += toNumber(row.TOTAL_PNP_TRANSIT);
      curr.turun += toNumber(row.TOTAL_PNP_TURUN);
      curr.reguler += toNumber(row.TOTAL_TUNAI) + toNumber(row.TOTAL_MANUAL);
      curr.eTicketing += toNumber(row.TOTAL_NON_TUNAI);

      map.set(key, curr);
    });
    return map;
  }, [filteredRows]);

  // Data preview di layar dashboard
  const previewRows = useMemo<PreviewHalteRow[]>(() => {
    const qArah = arahFilter.trim().toLowerCase();
    const list: PreviewHalteRow[] = [];

    const appendBlock = (
      items: HalteTemplateItem[],
      rits: string[],
      arahLabel: string
    ) => {
      items.forEach((h) => {
        if (qArah && !arahLabel.toLowerCase().includes(qArah)) return;
        let umum = 0,
          pelajar = 0,
          buruh = 0,
          veteran = 0,
          disabilitas = 0,
          lansia = 0,
          transit = 0,
          reguler = 0,
          eTicketing = 0,
          turun = 0;

        rits.forEach((r) => {
          const m = matrixByHalteRit.get(`${h.idHalte}|${r}`);
          if (!m) return;
          umum += m.umum;
          pelajar += m.pelajar;
          buruh += m.buruh;
          veteran += m.veteran;
          disabilitas += m.disabilitas;
          lansia += m.lansia;
          transit += m.transit;
          reguler += m.reguler;
          eTicketing += m.eTicketing;
          turun += m.turun;
        });

        const totalNaik =
          umum + pelajar + buruh + veteran + disabilitas + lansia;

        list.push({
          idHalte: h.idHalte,
          namaHalte: h.namaHalte.trim(),
          arah: arahLabel,
          umum,
          pelajar,
          buruh,
          veteran,
          disabilitas,
          lansia,
          transit,
          totalReguler: reguler,
          totalETicketing: eTicketing,
          totalNaik,
          totalTurun: turun,
        });
      });
    };

    appendBlock(
      HALTE_GENAP_TEMPLATE,
      ["R02", "R04", "R06", "R08"],
      "BERANGKAT (GENAP)"
    );
    appendBlock(
      HALTE_GANJIL_TEMPLATE,
      ["R01", "R03", "R05", "R07"],
      "PULANG (GANJIL)"
    );

    return list;
  }, [matrixByHalteRit, arahFilter]);

  const totals = useMemo(() => {
    return previewRows.reduce(
      (acc, r) => {
        if (r.totalNaik > 0 || r.totalTurun > 0) acc.halteAktif += 1;
        acc.naik += r.totalNaik;
        acc.turun += r.totalTurun;
        acc.reguler += r.totalReguler;
        acc.eTicketing += r.totalETicketing;
        return acc;
      },
      { halteAktif: 0, naik: 0, turun: 0, reguler: 0, eTicketing: 0 }
    );
  }, [previewRows]);

  // Export Excel persis 100% struktur, kolom (A..BI), rumus SUM/OB/%LF, dan layout REKAP PENUMPANG PERHALTE.xlsx
  function handleExportExcel() {
    const colLetters = (idx1Based: number): string => {
      let n = idx1Based;
      let s = "";
      while (n > 0) {
        const mod = (n - 1) % 26;
        s = String.fromCharCode(65 + mod) + s;
        n = Math.floor((n - 1) / 26);
      }
      return s;
    };

    const buildBlockHeader = (
      rits: [string, string, string, string],
      transitLabels: [string, string, string, string],
      ritTitles: [string, string, string, string]
    ) => {
      const catGroups = [
        "UMUM",
        "PELAJAR",
        "BURUH",
        "VETERAN",
        "DISABILITAS",
        "LANSIA",
        "TRANSIT",
        "PENUMPANG TURUN",
      ];

      const row1 = `
        <tr>
          <th rowspan="5" style="background:#D9E1F2;border:1px solid #000;">ID_PERJALANAN</th>
          <th rowspan="5" style="background:#D9E1F2;border:1px solid #000;">ID_HALTE</th>
          <th rowspan="5" style="background:#D9E1F2;border:1px solid #000;">NAMA HALTE</th>
          ${catGroups
            .map(
              (g, idx) =>
                `<th colspan="5" rowspan="3" style="background:${
                  idx === 6 ? "#00B050" : idx === 7 ? "#FCE4D6" : "#D9E1F2"
                };border:1px solid #000;">${g}</th>`
            )
            .join("")}
          <th rowspan="5" style="background:#EDEDED;border:1px solid #000;">JUMLAH TOTAL REGULER</th>
          <th rowspan="5" style="background:#EDEDED;border:1px solid #000;">JUMLAH TOTAL E-TICKETING</th>
          <th rowspan="5" style="background:#D9E1F2;border:1px solid #000;">JUMLAH TOTAL NAIK</th>
          <th rowspan="5" style="background:#FCE4D6;border:1px solid #000;">JUMLAH TOTAL TURUN</th>
          ${ritTitles
            .map(
              (rt) =>
                `<th colspan="3" rowspan="3" style="background:#FFFF00;border:1px solid #000;">${rt}</th>`
            )
            .join("")}
          <th rowspan="5" style="background:#00B050;border:1px solid #000;">RATA - RATA OB</th>
          <th rowspan="5" style="background:#00B050;border:1px solid #000;">RATA - RATA LF</th>
        </tr>
        <tr></tr>
        <tr></tr>
        <tr>
          ${catGroups
            .map(
              () => `
            <th colspan="2" style="background:#D9E1F2;border:1px solid #000;">SHIFT I</th>
            <th colspan="2" style="background:#D9E1F2;border:1px solid #000;">SHIFT II</th>
            <th rowspan="2" style="background:#D9E1F2;border:1px solid #000;">JUMLAH</th>`
            )
            .join("")}
          ${ritTitles
            .map(
              () => `
            <th rowspan="2" style="background:#FFFF00;border:1px solid #000;">PNP / HALTE</th>
            <th rowspan="2" style="background:#FFFF00;border:1px solid #000;">OB</th>
            <th rowspan="2" style="background:#FFFF00;border:1px solid #000;">% LF</th>`
            )
            .join("")}
        </tr>
        <tr>
          ${catGroups
            .map((_, idx) => {
              const labels = idx === 6 ? transitLabels : rits;
              return labels
                .map(
                  (lbl) =>
                    `<th style="background:#D9E1F2;border:1px solid #000;">${lbl}</th>`
                )
                .join("");
            })
            .join("")}
        </tr>
      `;
      return row1;
    };

    const buildDataRows = (
      items: HalteTemplateItem[],
      rits: [string, string, string, string],
      startExcelRow: number
    ) => {
      return items
        .map((h, i) => {
          const r = startExcelRow + i;
          const prev = r - 1;
          const mList = rits.map(
            (rit) => matrixByHalteRit.get(`${h.idHalte}|${rit}`) || emptyMetric()
          );

          const totalReguler = mList.reduce((s, m) => s + m.reguler, 0);
          const totalETicketing = mList.reduce((s, m) => s + m.eTicketing, 0);

          const ob1 =
            i === 0 ? `=AV${r}` : `=AW${prev}+AV${r}-AM${r}`;
          const ob2 =
            i === 0 ? `=AY${r}` : `=AZ${prev}+AY${r}-AN${r}`;
          const ob3 =
            i === 0 ? `=BB${r}` : `=BC${prev}+BB${r}-AO${r}`;
          const ob4 =
            i === 0 ? `=BE${r}` : `=BF${prev}+BE${r}-AP${r}`;

          const catCells = (
            vals: [number, number, number, number],
            sumFormula: string
          ) => `
            <td style="border:1px solid #000;text-align:center;">${vals[0]}</td>
            <td style="border:1px solid #000;text-align:center;">${vals[1]}</td>
            <td style="border:1px solid #000;text-align:center;">${vals[2]}</td>
            <td style="border:1px solid #000;text-align:center;">${vals[3]}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:bold;">${sumFormula}</td>
          `;

          return `
            <tr>
              <td style="border:1px solid #000;text-align:center;">${escapeHtml(
                generatedId || ""
              )}</td>
              <td style="border:1px solid #000;text-align:center;">${escapeHtml(
                h.idHalte
              )}</td>
              <td style="border:1px solid #000;">${escapeHtml(h.namaHalte)}</td>
              ${catCells(
                [mList[0].umum, mList[1].umum, mList[2].umum, mList[3].umum],
                `=SUM(D${r}:G${r})`
              )}
              ${catCells(
                [
                  mList[0].pelajar,
                  mList[1].pelajar,
                  mList[2].pelajar,
                  mList[3].pelajar,
                ],
                `=SUM(I${r}:L${r})`
              )}
              ${catCells(
                [mList[0].buruh, mList[1].buruh, mList[2].buruh, mList[3].buruh],
                `=SUM(N${r}:Q${r})`
              )}
              ${catCells(
                [
                  mList[0].veteran,
                  mList[1].veteran,
                  mList[2].veteran,
                  mList[3].veteran,
                ],
                `=SUM(S${r}:V${r})`
              )}
              ${catCells(
                [
                  mList[0].disabilitas,
                  mList[1].disabilitas,
                  mList[2].disabilitas,
                  mList[3].disabilitas,
                ],
                `=SUM(X${r}:AA${r})`
              )}
              ${catCells(
                [
                  mList[0].lansia,
                  mList[1].lansia,
                  mList[2].lansia,
                  mList[3].lansia,
                ],
                `=SUM(AC${r}:AF${r})`
              )}
              ${catCells(
                [
                  mList[0].transit,
                  mList[1].transit,
                  mList[2].transit,
                  mList[3].transit,
                ],
                `=SUM(AH${r}:AK${r})`
              )}
              ${catCells(
                [mList[0].turun, mList[1].turun, mList[2].turun, mList[3].turun],
                `=SUM(AM${r}:AP${r})`
              )}
              <td style="border:1px solid #000;text-align:center;">${totalReguler}</td>
              <td style="border:1px solid #000;text-align:center;">${totalETicketing}</td>
              <td style="border:1px solid #000;text-align:center;font-weight:bold;">=H${r}+M${r}+R${r}+W${r}+AB${r}+AG${r}</td>
              <td style="border:1px solid #000;text-align:center;">=AL${r}+AR${r}+AS${r}</td>
              <td style="border:1px solid #000;text-align:center;">=AQ${r}</td>
              <td style="border:1px solid #000;text-align:center;">=D${r}+I${r}+N${r}+S${r}+X${r}+AC${r}+AH${r}</td>
              <td style="border:1px solid #000;text-align:center;">${ob1}</td>
              <td style="border:1px solid #000;text-align:center;">=AW${r}/40*100%</td>
              <td style="border:1px solid #000;text-align:center;">=E${r}+J${r}+O${r}+T${r}+Y${r}+AD${r}+AI${r}</td>
              <td style="border:1px solid #000;text-align:center;">${ob2}</td>
              <td style="border:1px solid #000;text-align:center;">=AZ${r}/40*100%</td>
              <td style="border:1px solid #000;text-align:center;">=F${r}+K${r}+P${r}+U${r}+Z${r}+AE${r}+AJ${r}</td>
              <td style="border:1px solid #000;text-align:center;">${ob3}</td>
              <td style="border:1px solid #000;text-align:center;">=BC${r}/40*100%</td>
              <td style="border:1px solid #000;text-align:center;">=G${r}+L${r}+Q${r}+V${r}+AA${r}+AF${r}+AK${r}</td>
              <td style="border:1px solid #000;text-align:center;">${ob4}</td>
              <td style="border:1px solid #000;text-align:center;">=BF${r}/40*100%</td>
              <td style="border:1px solid #000;text-align:center;">=AVERAGE(AW${r},AZ${r},BC${r},BF${r})</td>
              <td style="border:1px solid #000;text-align:center;">=AVERAGE(AX${r},BA${r},BD${r},BG${r})</td>
            </tr>
          `;
        })
        .join("");
    };

    const buildSubtotalRow = (
      label: string,
      fromRow: number,
      toRow: number,
      avgFromRow: number,
      avgToRow: number,
      bgHex = "#FFFFFF"
    ) => {
      const cells: string[] = [];
      for (let col = 4; col <= 61; col++) {
        const letCol = colLetters(col);
        const formula =
          col <= 47
            ? `=SUM(${letCol}${fromRow}:${letCol}${toRow})`
            : `=AVERAGE(${letCol}${avgFromRow}:${letCol}${avgToRow})`;
        cells.push(
          `<td style="border:1px solid #000;text-align:center;font-weight:bold;background:${bgHex};">${formula}</td>`
        );
      }
      return `
        <tr>
          <td colspan="3" style="border:1px solid #000;text-align:center;font-weight:bold;background:${bgHex};">${label}</td>
          ${cells.join("")}
        </tr>
      `;
    };

    const buildGrandTotalRow = (
      rowGenapSub: number,
      rowGanjilSub: number
    ) => {
      const cells: string[] = [];
      for (let col = 4; col <= 61; col++) {
        const letCol = colLetters(col);
        const formula =
          col <= 47 ? `=${letCol}${rowGenapSub}+${letCol}${rowGanjilSub}` : "";
        cells.push(
          `<td style="border:1px solid #000;text-align:center;font-weight:bold;background:#00B0F0;">${formula}</td>`
        );
      }
      return `
        <tr>
          <td colspan="3" style="border:1px solid #000;text-align:center;font-weight:bold;background:#00B0F0;">GRAND TOTAL HARIAN (R01 s/d R08)</td>
          ${cells.join("")}
        </tr>
      `;
    };

    // Baris Excel persis mengikuti template:
    // Row 1..5: Judul & Info
    // Row 6..10: Header Blok 1 (Berangkat Genap R02, R04, R06, R08)
    // Row 11..34: 24 Halte Berangkat (HT01..HT24)
    // Row 35: Spasi
    // Row 36: Subtotal Berangkat Genap
    // Row 37..40: Spasi
    // Row 41..45: Header Blok 2 (Pulang Ganjil R01, R03, R05, R07)
    // Row 46..89: 44 Halte Pulang (HT24..HT66..HT01)
    // Row 90: Spasi
    // Row 91: Subtotal Pulang Ganjil
    // Row 92: Grand Total (D36+D91)
    const emptyRow = `<tr><td colspan="61">&nbsp;</td></tr>`;

    const htmlTable = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <style>
          table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 10pt; }
          th, td { mso-number-format:General; }
        </style>
      </head>
      <body>
        <table>
          <tr><th colspan="61" style="font-size:14pt;text-align:left;">REKAPITULASI PENUMPANG PERHALTE — TANGGAL ${escapeHtml(
            normalizeDateKey(tanggal) || "HARIAN"
          )} (${escapeHtml(formatLambung(noLambung) || "SEMUA ARMADA")} | ${escapeHtml(
      formatRit(ritKe) || "R01 s/d R08"
    )})</th></tr>
          ${emptyRow}
          ${emptyRow}
          ${emptyRow}
          ${emptyRow}
          ${buildBlockHeader(
            ["R02", "R04", "R06", "R08"],
            ["II", "IV", "VI", "VIII"],
            ["RIT 2", "RIT 4", "RIT 6", "RIT 8"]
          )}
          ${buildDataRows(HALTE_GENAP_TEMPLATE, ["R02", "R04", "R06", "R08"], 11)}
          ${emptyRow}
          ${buildSubtotalRow("TOTAL BERANGKAT (GENAP)", 11, 34, 11, 34)}
          ${emptyRow}
          ${emptyRow}
          ${emptyRow}
          ${emptyRow}
          ${buildBlockHeader(
            ["R01", "R03", "R05", "R07"],
            ["R01", "R03", "R05", "R07"],
            ["RIT 1", "RIT 3", "RIT 5", "RIT 7"]
          )}
          ${buildDataRows(HALTE_GANJIL_TEMPLATE, ["R01", "R03", "R05", "R07"], 46)}
          ${emptyRow}
          ${buildSubtotalRow("TOTAL PULANG (GANJIL)", 46, 89, 66, 89)}
          ${buildGrandTotalRow(36, 91)}
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([htmlTable], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp =
      generatedId ||
      `${normalizeDateKey(tanggal) || "HARIAN"}_${formatLambung(noLambung) || "ALL"}_${
        formatRit(ritKe) || "R01-R08"
      }`;
    link.href = url;
    link.download = `REKAP PENUMPANG PERHALTE_${stamp}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4 text-slate-100">
      {/* Filter & Aksi */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              REKAP PENUMPANG PERHALTE (FORMAT TEMPLATE R01 s/d R08)
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              Transaksi Unik: {deduplicatedRows.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="rounded-lg border border-emerald-700/80 bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30"
            >
              Export Excel (Format Template)
            </button>
            {onRefresh && (
              <button
                type="button"
                onClick={() => onRefresh()}
                disabled={isLoading}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
              >
                {isLoading ? "Memuat..." : "Tarik Data"}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Tanggal</label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(normalizeDateKey(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Rit-ke</label>
            <select
              value={ritKe}
              onChange={(e) => setRitKe(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">Semua Rit (R01 s/d R08)</option>
              {RIT_OPTIONS.map((rit) => (
                <option key={rit} value={rit}>
                  {rit}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">No. Lambung</label>
            <select
              value={noLambung}
              onChange={(e) => setNoLambung(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">Semua No. Lambung</option>
              {LAMBUNG_OPTIONS.map((lb) => (
                <option key={lb} value={lb}>
                  {lb}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Arah Perjalanan
            </label>
            <input
              type="text"
              value={arahFilter}
              onChange={(e) => setArahFilter(e.target.value)}
              placeholder="Semua arah..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Cakupan Export
            </label>
            <input
              type="text"
              readOnly
              value={generatedId || "HARIAN (R01 s/d R08)"}
              className="w-full rounded-lg border border-sky-800/70 bg-slate-950 px-3 py-2 font-mono text-sm font-semibold text-sky-300 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="text-xs text-slate-400">Halte Aktif / Baris Template</div>
          <div className="mt-1 text-xl font-bold text-white">
            {totals.halteAktif} / {previewRows.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="text-xs text-slate-400">Jumlah Total Naik</div>
          <div className="mt-1 text-xl font-bold text-emerald-400">{totals.naik}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="text-xs text-slate-400">Jumlah Total Turun</div>
          <div className="mt-1 text-xl font-bold text-white">{totals.turun}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="text-xs text-slate-400">Total Reguler</div>
          <div className="mt-1 text-xl font-bold text-white">{totals.reguler}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="text-xs text-slate-400">Total E-Ticketing</div>
          <div className="mt-1 text-xl font-bold text-white">{totals.eTicketing}</div>
        </div>
      </div>

      {/* Tabel Preview */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/90">
        <table className="min-w-full border-collapse text-left text-xs text-slate-200">
          <thead className="border-b border-slate-800 bg-slate-900 text-slate-300">
            <tr>
              <th className="px-3 py-2.5 font-semibold">ID_HALTE</th>
              <th className="px-3 py-2.5 font-semibold">NAMA HALTE</th>
              <th className="px-3 py-2.5 font-semibold">ARAH</th>
              <th className="px-3 py-2.5 font-semibold">UMUM</th>
              <th className="px-3 py-2.5 font-semibold">PELAJAR</th>
              <th className="px-3 py-2.5 font-semibold">BURUH</th>
              <th className="px-3 py-2.5 font-semibold">VETERAN</th>
              <th className="px-3 py-2.5 font-semibold">DISABILITAS</th>
              <th className="px-3 py-2.5 font-semibold">LANSIA</th>
              <th className="px-3 py-2.5 font-semibold">TRANSIT</th>
              <th className="px-3 py-2.5 font-semibold">TOTAL REGULER</th>
              <th className="px-3 py-2.5 font-semibold">TOTAL E-TICKETING</th>
              <th className="px-3 py-2.5 font-semibold">TOTAL NAIK</th>
              <th className="px-3 py-2.5 font-semibold">TOTAL TURUN</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {previewRows.map((r, idx) => (
              <tr
                key={`${r.arah}-${r.idHalte}-${idx}`}
                className={
                  r.totalNaik > 0 || r.totalTurun > 0
                    ? "bg-slate-900/40 hover:bg-slate-900/80"
                    : "opacity-60 hover:bg-slate-900/40"
                }
              >
                <td className="px-3 py-2.5 font-semibold text-white">{r.idHalte}</td>
                <td className="px-3 py-2.5">{r.namaHalte}</td>
                <td className="px-3 py-2.5 text-sky-300">{r.arah}</td>
                <td className="px-3 py-2.5">{r.umum}</td>
                <td className="px-3 py-2.5">{r.pelajar}</td>
                <td className="px-3 py-2.5">{r.buruh}</td>
                <td className="px-3 py-2.5">{r.veteran}</td>
                <td className="px-3 py-2.5">{r.disabilitas}</td>
                <td className="px-3 py-2.5">{r.lansia}</td>
                <td className="px-3 py-2.5">{r.transit}</td>
                <td className="px-3 py-2.5">{r.totalReguler}</td>
                <td className="px-3 py-2.5">{r.totalETicketing}</td>
                <td className="px-3 py-2.5 font-semibold text-emerald-400">
                  {r.totalNaik}
                </td>
                <td className="px-3 py-2.5">{r.totalTurun}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};