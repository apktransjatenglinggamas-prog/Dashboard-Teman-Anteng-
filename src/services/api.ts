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

export async function fetchDashboardFromGas(
  apiUrl: string,
  tanggal: string,
  shift: string
): Promise<DashboardData> {
  const params: Record<string, string> = {
    action: "dashboard.get",
  };
  if (tanggal) params.tanggal = tanggal;
  if (shift) params.shift = shift;

  const json = await fetchGasJson(apiUrl, params);
  if (json && json.status === "success" && json.data) {
    return normalizeApiPayload(json.data, tanggal || "SEMUA");
  }
  throw new Error(json?.message || "Respon API tidak sesuai");
}

export async function fetchDualScopeDashboardFromGas(
  apiUrl: string,
  tanggal: string,
  shift: string
): Promise<{ daily: DashboardData; full: DashboardData }> {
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
