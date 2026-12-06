import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { requestAiManagementAnalysis } from "../services/api";
import type { DashboardData } from "../types/dashboard";
import { fmtNum, fmtRp } from "../utils/dashboardLogic";

interface AiAnalisaPageProps {
  data: DashboardData;
}

type AnalisaMode =
  | "korelasi_headway_pnp"
  | "track_pendapatan"
  | "kendala_armada"
  | "penumpang_load_factor"
  | "perbandingan_periode"
  | "proyeksi_pnp_pendapatan";

interface AnalisaOption {
  id: AnalisaMode;
  label: string;
  shortDesc: string;
}

const ANALISA_OPTIONS: AnalisaOption[] = [
  {
    id: "korelasi_headway_pnp",
    label: "Korelasi Waktu Tempuh, Kecepatan & Headway vs Penumpang per Lambung",
    shortDesc:
      "Menganalisa korelasi waktu tempuh, kecepatan rata-rata, dan headway dengan bus di depannya yang menyebabkan naik-turunnya total penumpang per lambung.",
  },
  {
    id: "track_pendapatan",
    label: "Track Pendapatan per Pramujasa & per Lambung",
    shortDesc:
      "Memantau track pendapatan per pramujasa dan per lambung sebagai bahan evaluasi dan kebijakan operasional.",
  },
  {
    id: "kendala_armada",
    label: "Analisa Kerusakan & Rangkuman Kendala Armada",
    shortDesc:
      "Menganalisa terhadap kerusakan armada yang terjadi dan rangkuman kendala armada beserta analisanya.",
  },
  {
    id: "penumpang_load_factor",
    label: "Analisa Total Penumpang & Tren Naik-Turun Load Factor",
    shortDesc:
      "Menganalisa total penumpang dan tren naik-turunnya load factor pada koridor.",
  },
  {
    id: "perbandingan_periode",
    label: "Perbandingan Hari, Minggu & Bulan Berikutnya vs Periode Sama",
    shortDesc:
      "Menganalisa penumpang hari berikutnya, minggu berikutnya, dan bulan berikutnya dengan perbandingan hari yang sama, minggu yang sama, dan bulan yang sama.",
  },
  {
    id: "proyeksi_pnp_pendapatan",
    label: "Perkiraan Total Penumpang & Pendapatan (Hari, Minggu, Bulan, Tahun)",
    shortDesc:
      "Memperkirakan total penumpang dan total pendapatan yang akan diperoleh pada hari, minggu, bulan, dan tahun ke depan.",
  },
];

export function AiAnalisaPage({ data }: AiAnalisaPageProps) {
  const [selectedMode, setSelectedMode] = useState<AnalisaMode>("korelasi_headway_pnp");

  type PeriodeWaktu = "harian" | "mingguan" | "bulanan" | "tahunan" | "custom";
  const [periodeWaktu, setPeriodeWaktu] = useState<PeriodeWaktu>("harian");
  const [customRange, setCustomRange] = useState({ start: "2026-11-01", end: "2026-11-30" });

  const periodeLabelMap: Record<PeriodeWaktu, string> = {
    harian: "Harian (Hari Ini / Tanggal Dipilih)",
    mingguan: "Mingguan (7 Hari Terakhir)",
    bulanan: "Bulanan (30 Hari / Bulan Berjalan)",
    tahunan: "Tahunan (Akumulasi Tahun Berjalan)",
    custom: `Rentang Kustom (${customRange.start} s.d. ${customRange.end})`,
  };

  const kpi = data.kpi;
  const kendala = data.kendala_armada?.items || [];
  const lostFound = data.lost_found?.items || [];
  const pnp = kpi.total_penumpang_kasir || kpi.total_penumpang_pramujasa || 0;
  const rev = kpi.total_pendapatan || 0;
  const waktu = kpi.rata_rata_waktu_tempuh_pos || 0;
  const kecepatan = kpi.kecepatan_rata_rata_kmj || 0;
  const headway = kpi.rata_rata_headway_pos || 0;

  const activeOption =
    ANALISA_OPTIONS.find((opt) => opt.id === selectedMode) || ANALISA_OPTIONS[0];

  const kendalaRingkas =
    kendala
      .map((k) => `${k.armada || "-"}: ${k.jenis_kendala || "-"} - ${k.keterangan || "-"}`)
      .join("; ") || "tidak ada";

  const autoSummary = useMemo(() => {
    const base = [
      `• Periode Analisa: ${periodeLabelMap[periodeWaktu]}`,
      `• Penumpang & Pendapatan: Tercatat ${fmtNum(pnp)} penumpang dengan estimasi pendapatan ${fmtRp(rev)}.`,
      `• Ketepatan Waktu & Headway: Rata-rata waktu tempuh ke Pos PPA ${waktu} menit, kecepatan rata-rata ${kecepatan} km/jam, dan headway ${headway} menit.`,
      `• Kendala & Barang Tertinggal: Terdapat ${kendala.length} catatan kendala armada dan ${lostFound.length} catatan barang tertinggal.`,
    ];
    switch (selectedMode) {
      case "korelasi_headway_pnp":
        base.push(`• Fokus Analisa: Korelasi waktu tempuh (${waktu} mnt), kecepatan (${kecepatan} km/j), dan headway (${headway} mnt) dengan bus di depannya terhadap naik-turunnya penumpang per lambung.`);
        break;
      case "track_pendapatan":
        base.push(`• Fokus Analisa: Track pendapatan per pramujasa dan per lambung bus.`);
        break;
      case "kendala_armada":
        base.push(`• Fokus Analisa: Kerusakan armada dan rangkuman kendala (${kendala.length} catatan).`);
        break;
      case "penumpang_load_factor":
        base.push(`• Fokus Analisa: Total penumpang (${fmtNum(pnp)}) dan tren load factor.`);
        break;
      case "perbandingan_periode":
        base.push(`• Fokus Analisa: Perbandingan hari, minggu, dan bulan berikutnya vs hari, minggu, dan bulan yang sama.`);
        break;
      case "proyeksi_pnp_pendapatan":
        base.push(`• Fokus Analisa: Perkiraan total penumpang dan pendapatan untuk harian, mingguan, bulanan, dan tahunan.`);
        break;
    }
    return base.join("\n");
  }, [selectedMode, periodeWaktu, pnp, rev, waktu, kecepatan, headway, kendala.length, lostFound.length]);

  const defaultPrompt = useMemo(() => {
    const dataBlock = `Anda adalah konsultan operasional transportasi publik (BRT TransJateng KOR01 Purwokerto-Purbalingga).
Parameter & Ruang Lingkup Analisa:
- Periode Waktu Analisa: ${periodeLabelMap[periodeWaktu]}
- Total Penumpang (${periodeLabelMap[periodeWaktu]}): ${fmtNum(pnp)}
- Total Pendapatan (${periodeLabelMap[periodeWaktu]}): ${fmtRp(rev)}
- Rata-rata Waktu Tempuh ke Pos PPA: ${waktu} menit
- Kecepatan Rata-rata Koridor: ${kecepatan} km/jam
- Rata-rata Headway Pos PPA: ${headway} menit
- Jumlah Kendala Armada: ${kendala.length} (${kendalaRingkas})
- Jumlah Barang Tertinggal: ${lostFound.length}`;

    switch (selectedMode) {
      case "korelasi_headway_pnp":
        return `${dataBlock}

Analisislah korelasi antara waktu tempuh, kecepatan rata-rata, dan headway dengan bus di depannya yang menyebabkan naik turunnya total penumpang per lambung.
Susun rekomendasi manajemen dengan format:
1. Analisa Korelasi Waktu Tempuh, Kecepatan & Headway terhadap Penumpang per Lambung
2. Identifikasi Kesenjangan Jarak / Interval antar Bus (Bunching & Gap)
3. Rekomendasi Kebijakan Pengaturan Waktu & Jadwal (Dispatching)
4. Indikator Keberhasilan (KPI) Operasional`;

      case "track_pendapatan":
        return `${dataBlock}

Analisislah track pendapatan per pramujasa dan per lambung bus.
Susun rekomendasi manajemen dengan format:
1. Evaluasi Track Pendapatan per Pramujasa & per Lambung
2. Analisa Variansi & Ketimpangan Perolehan Pendapatan
3. Rekomendasi Kebijakan Rotasi Kru & Pengawasan Penyetoran
4. Indikator Keberhasilan (KPI) Keuangan & Penyetoran`;

      case "kendala_armada":
        return `${dataBlock}

Lakukan analisa terhadap kerusakan armada yang terjadi dan susun rangkuman kendala armada beserta analisanya.
Susun rekomendasi manajemen dengan format:
1. Rangkuman & Klasifikasi Kerusakan / Kendala Armada
2. Analisa Akar Masalah & Dampak terhadap Pelayanan Koridor
3. Rekomendasi Kebijakan Perawatan Preventif & Armada Cadangan
4. Indikator Keberhasilan (KPI) Keandalan Armada (Availability)`;

      case "penumpang_load_factor":
        return `${dataBlock}

Analisislah total penumpang dan tren naik turunnya load factor pada koridor.
Susun rekomendasi manajemen dengan format:
1. Analisa Total Penumpang & Tren Load Factor
2. Identifikasi Jam Sibuk (Peak Hours) vs Jam Sepang (Off-Peak)
3. Rekomendasi Kebijakan Kapasitas, Frekuensi & Headway Layanan
4. Indikator Keberhasilan (KPI) Keterisian Penumpang`;

      case "perbandingan_periode":
        return `${dataBlock}

Analisislah penumpang hari berikutnya, minggu berikutnya, dan bulan berikutnya dengan perbandingan hari yang sama, minggu yang sama, dan bulan yang sama.
Susun rekomendasi manajemen dengan format:
1. Analisa Perbandingan Hari Berikutnya vs Hari yang Sama (Day-over-Day)
2. Analisa Perbandingan Minggu Berikutnya vs Minggu yang Sama (Week-over-Week)
3. Analisa Perbandingan Bulan Berikutnya vs Bulan yang Sama (Month-over-Month)
4. Rekomendasi Kebijakan Penyesuaian Kapasitas & Layanan Berkala`;

      case "proyeksi_pnp_pendapatan":
        return `${dataBlock}

Buatlah perkiraan (proyeksi) total penumpang dan total pendapatan yang akan diperoleh pada:
- Hari ke depan
- Minggu ke depan
- Bulan ke depan
- Tahun ke depan
Sertakan asumsi, faktor pendorong, dan skenario pertumbuhan.
Susun rekomendasi manajemen dengan format:
1. Perkiraan Total Penumpang & Pendapatan (Harian, Mingguan, Bulanan, Tahunan)
2. Asumsi Dasar, Faktor Pertumbuhan & Skenario Proyeksi
3. Rekomendasi Kebijakan Anggaran, Operasional & Pengembangan Pendapatan
4. Indikator Keberhasilan (KPI) Proyeksi & Evaluasi Target`;
    }
  }, [selectedMode, pnp, rev, waktu, kecepatan, headway, kendala.length, kendalaRingkas, lostFound.length]);

  const [promptText, setPromptText] = useState(defaultPrompt);
  const [aiResult, setAiResult] = useState("");
  const [aiError, setAiError] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPromptText(defaultPrompt);
  }, [defaultPrompt]);

  async function handleRunGeminiAnalysis() {
    setAiError("");
    setLoadingAi(true);
    try {
      const analysis = await requestAiManagementAnalysis(promptText);
      setAiResult(analysis);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Gagal memproses analisa AI."
      );
    } finally {
      setLoadingAi(false);
    }
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Analisa AI &amp; Rekomendasi Keputusan Manajemen
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Meringkas metrik penumpang, pendapatan, waktu tempuh, kecepatan, headway, kendala, dan barang tertinggal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunGeminiAnalysis}
              disabled={loadingAi}
              className="px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {loadingAi
                  ? "Menyusun Analisa AI..."
                  : "Analisa dengan Gemini AI"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Prompt AI</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Pilihan Periode Waktu & Topik Analisa AI */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="periodeWaktuSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Periode Waktu Analisa
            </label>
            <select
              id="periodeWaktuSelect"
              value={periodeWaktu}
              onChange={(e) => setPeriodeWaktu(e.target.value as PeriodeWaktu)}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
            >
              <option value="harian">Harian (Hari Ini / Tanggal Dipilih)</option>
              <option value="mingguan">Mingguan (7 Hari Terakhir)</option>
              <option value="bulanan">Bulanan (30 Hari / Bulan Berjalan)</option>
              <option value="tahunan">Tahunan (Akumulasi Tahun Berjalan)</option>
              <option value="custom">Rentang Kustom...</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="analisaModeSelect"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Pilih Fokus Analisa Kebijakan &amp; Manajemen
            </label>
            <select
              id="analisaModeSelect"
              value={selectedMode}
              onChange={(e) => setSelectedMode(e.target.value as AnalisaMode)}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
            >
              {ANALISA_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {periodeWaktu === "custom" && (
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Rentang Tanggal:</span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customRange.start}
                onChange={(e) => setCustomRange((prev) => ({ ...prev, start: e.target.value }))}
                className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#090d16] text-slate-900 dark:text-white"
              />
              <span>s.d.</span>
              <input
                type="date"
                value={customRange.end}
                onChange={(e) => setCustomRange((prev) => ({ ...prev, end: e.target.value }))}
                className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#090d16] text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}

        {/* Ringkasan Otomatis */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
          {autoSummary}
        </div>

        {aiError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
          >
            {aiError}
          </div>
        )}

        {aiResult && (
          <div className="p-4 rounded-xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800/60 space-y-2">
            <div className="text-xs font-bold text-sky-800 dark:text-sky-300">
              Rekomendasi Manajemen (Gemini AI)
            </div>
            <div className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
              {aiResult}
            </div>
          </div>
        )}

        {/* Prompt Terstruktur */}
        <div>
          <label
            htmlFor="aiPromptBox"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Prompt Siap Kirim ke AI (untuk Keputusan Manajemen)
          </label>
          <textarea
            id="aiPromptBox"
            rows={10}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            className="w-full p-3 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          />
        </div>
      </div>
    </div>
  );
}
