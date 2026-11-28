import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { requestAiManagementAnalysis } from "../services/api";
import type { DashboardData } from "../types/dashboard";
import { fmtNum, fmtRp } from "../utils/dashboardLogic";

interface AiAnalisaPageProps {
  data: DashboardData;
}

export function AiAnalisaPage({ data }: AiAnalisaPageProps) {
  const kpi = data.kpi;
  const kendala = data.kendala_armada?.items || [];
  const lostFound = data.lost_found?.items || [];
  const pnp = kpi.total_penumpang_kasir || kpi.total_penumpang_pramujasa || 0;
  const rev = kpi.total_pendapatan || 0;
  const waktu = kpi.rata_rata_waktu_tempuh_pos || 0;
  const kecepatan = kpi.kecepatan_rata_rata_kmj || 0;
  const headway = kpi.rata_rata_headway_pos || 0;

  const autoSummary = useMemo(
    () =>
      [
        `• Penumpang & Pendapatan: Tercatat ${fmtNum(pnp)} penumpang dengan estimasi pendapatan ${fmtRp(rev)}.`,
        `• Ketepatan Waktu & Headway: Rata-rata waktu tempuh ke Pos PPA ${waktu} menit, kecepatan rata-rata ${kecepatan} km/jam, dan headway ${headway} menit.`,
        `• Kendala & Barang Tertinggal: Terdapat ${kendala.length} catatan kendala armada dan ${lostFound.length} catatan barang tertinggal.`,
      ].join("\n"),
    [pnp, rev, waktu, kecepatan, headway, kendala.length, lostFound.length]
  );

  const defaultPrompt = useMemo(
    () =>
      `Anda adalah konsultan operasional transportasi publik (BRT TransJateng KOR01 Purwokerto-Purbalingga).
Analisislah ringkasan data operasional berikut dan berikan 5 rekomendasi keputusan manajemen yang konkret, terukur, dan prioritas:

- Total Penumpang: ${fmtNum(pnp)}
- Total Pendapatan: ${fmtRp(rev)}
- Rata-rata Waktu Tempuh ke Pos PPA: ${waktu} menit
- Kecepatan Rata-rata Koridor: ${kecepatan} km/jam
- Rata-rata Headway Pos PPA: ${headway} menit
- Jumlah Kendala Armada: ${kendala.length} (${
        kendala
          .map((k) => `${k.armada}: ${k.jenis_kendala} - ${k.keterangan}`)
          .join("; ") || "tidak ada"
      })
- Jumlah Barang Tertinggal: ${lostFound.length}

Susun jawaban dalam format:
1. Diagnosis Kondisi Operasional
2. Risiko Utama Jika Tidak Ditangani
3. Rekomendasi Keputusan Manajemen (Jangka Pendek & Menengah)
4. Indikator Keberhasilan (KPI) yang Dipantau`,
    [pnp, rev, waktu, kecepatan, headway, kendala, lostFound.length]
  );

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
