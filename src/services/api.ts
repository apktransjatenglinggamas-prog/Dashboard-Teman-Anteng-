import type { DashboardData, UserSession } from "../types/dashboard";
import { normalizeApiPayload } from "../utils/dashboardLogic";

async function fetchGasJson(apiUrl: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  const directUrl = `${apiUrl}?${qs}`;

  try {
    const directRes = await fetch(directUrl, { method: "GET" });
    if (directRes.ok) {
      return await directRes.json();
    }
  } catch {
    // Fall back to server proxy if direct CORS or network fails
  }

  const proxyParams = new URLSearchParams({ target: apiUrl, ...params }).toString();
  const proxyRes = await fetch(`/api/gas-proxy?${proxyParams}`, { method: "GET" });
  return await proxyRes.json();
}

export async function authenticateWithGas(
  apiUrl: string,
  username: string,
  password: string
): Promise<UserSession> {
  const json = await fetchGasJson(apiUrl, {
    action: "auth.login",
    username,
    password,
  });

  if (json && json.status === "success" && json.user) {
    return json.user as UserSession;
  }
  if (json && json.status === "error") {
    throw new Error(json.message || "Username atau password salah.");
  }
  return {
    username,
    nama: username.toUpperCase(),
    role: "SPV",
  };
}

export async function syncDashboardNowOnGas(
  apiUrl: string,
  tanggal?: string
): Promise<boolean> {
  try {
    const params: Record<string, string> = { action: "syncNow" };
    if (tanggal) params.tanggal = tanggal;
    const json = await fetchGasJson(apiUrl, params);
    return Boolean(json && json.status === "success");
  } catch {
    return false;
  }
}

export async function fetchDetailHalteFromGas(
  apiUrl: string,
  tanggal: string
): Promise<{
  per_perjalanan: Record<string, unknown[]> | null;
  rekap_halte: unknown[] | null;
} | null> {
  if (!tanggal) return null;
  try {
    const json = await fetchGasJson(apiUrl, {
      action: "getDetailHalte",
      tanggal,
    });
    if (json && json.status === "success" && json.data) {
      return {
        per_perjalanan: (json.data.per_perjalanan || null) as Record<string, unknown[]> | null,
        rekap_halte: Array.isArray(json.data.rekap_halte) ? json.data.rekap_halte : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchDashboardFromGas(
  apiUrl: string,
  tanggal: string,
  shift: string
): Promise<DashboardData> {
  const params: Record<string, string> = {
    action: "getDashboardData",
  };
  if (tanggal) params.tanggal = tanggal;
  if (shift) params.shift = shift;

  let json = await fetchGasJson(apiUrl, params);
  if (
    (!json || json.status !== "success" || !json.data) &&
    /tidak dikenal|unknown/i.test(String(json?.message || ""))
  ) {
    const legacyParams: Record<string, string> = {
      action: "dashboard.get",
    };
    if (tanggal) legacyParams.tanggal = tanggal;
    if (shift) legacyParams.shift = shift;
    json = await fetchGasJson(apiUrl, legacyParams);
  }

  if (json && json.status === "success" && json.data) {
    if (tanggal && Array.isArray(json.data?.rekonsiliasi?.per_perjalanan)) {
      const hasAnyRealDetail = json.data.rekonsiliasi.per_perjalanan.some(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (tr: any) => Array.isArray(tr?.detail_halte) && tr.detail_halte.length > 0
      );
      const hasTopHalte =
        Array.isArray(json.data?.penumpang_dan_pendapatan?.top_halte) &&
        json.data.penumpang_dan_pendapatan.top_halte.length > 0;
      if (!hasAnyRealDetail || !hasTopHalte) {
        const detailRes = await fetchDetailHalteFromGas(apiUrl, tanggal);
        if (detailRes) {
          if (!hasAnyRealDetail && detailRes.per_perjalanan) {
            const halteMap = detailRes.per_perjalanan;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            json.data.rekonsiliasi.per_perjalanan = json.data.rekonsiliasi.per_perjalanan.map((tr: any) => {
              const idKey = String(tr?.id_perjalanan || "").toUpperCase();
              if (idKey && Array.isArray(halteMap[idKey]) && halteMap[idKey].length > 0) {
                return { ...tr, detail_halte: halteMap[idKey] };
              }
              return tr;
            });
          }
          if (!hasTopHalte && detailRes.rekap_halte && detailRes.rekap_halte.length > 0) {
            if (!json.data.penumpang_dan_pendapatan) {
              json.data.penumpang_dan_pendapatan = {};
            }
            json.data.penumpang_dan_pendapatan.top_halte = detailRes.rekap_halte;
          }
        }
      }
    }
    return normalizeApiPayload(json.data, tanggal || "SEMUA");
  }
  throw new Error(json?.message || "Respon API tidak sesuai");
}

export async function fetchDualScopeDashboardFromGas(
  apiUrl: string,
  tanggal: string,
  shift: string,
  options?: { forceSync?: boolean }
): Promise<{ daily: DashboardData; full: DashboardData }> {
  if (options?.forceSync) {
    await syncDashboardNowOnGas(apiUrl, tanggal);
  }

  if (!tanggal) {
    const all = await fetchDashboardFromGas(apiUrl, "", shift);
    return { daily: all, full: all };
  }

  const [daily, full] = await Promise.all([
    fetchDashboardFromGas(apiUrl, tanggal, shift),
    fetchDashboardFromGas(apiUrl, "", shift),
  ]);

  return { daily, full };
}

export async function requestAiManagementAnalysis(prompt: string): Promise<string> {
  const res = await fetch("/api/ai/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  const json = (await res.json()) as {
    status?: string;
    analysis?: string;
    message?: string;
  };

  if (!res.ok || json.status !== "success") {
    throw new Error(json.message || "Gagal menghasilkan analisa AI.");
  }
  return json.analysis || "";
}
