import { REKAP_CATEGORIES } from "../data/demoData";
import type {
  CategoryKey,
  DashboardData,
  DataManifestRow,
  ManifestBundle,
  MasterOption,
  StationOfficersConfig,
  UserSession,
} from "../types/dashboard";
import { normalizeApiPayload } from "../utils/dashboardLogic";

const SHEET_IDS_CLIENT = {
  MASTER_DB: "1YV4mBF9uswh2YC5ZLM5aMR_xHS1CzFhFaryTZ-xP8zA",
  DB_OPERASIONAL: "1HjjitWcluc4A4_c_GJIk5UixdfVskB6cGK640RWSgPE",
  DB_PRAMUJASA: "18hJbl_pU9j2VPt3whlo8fF46DWmlUg51ovAizE5wkiA",
} as const;

export function isAllowedDashboardRole(role?: string): boolean {
  const norm = String(role || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return norm === "KOORLAY" || norm === "KORLAY" || norm === "ADMINKANTOR" || norm === "ADMIN";
}

export function getGasEndpointValidationError(rawUrl: string): string | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return "URL Endpoint Google Apps Script masih kosong.";
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return "URL Google Apps Script harus menggunakan https://.";
    }
    const isScriptHost = parsed.hostname === "script.google.com";
    const isGucHost = parsed.hostname.endsWith(".googleusercontent.com");
    if (!isScriptHost && !isGucHost) {
      return "URL tidak valid. Pastikan memakai URL Web App Google Apps Script (https://script.google.com/macros/s/.../exec).";
    }
    if (isScriptHost && /\/dev$/i.test(parsed.pathname)) {
      return "URL masih berakhiran /dev (mode uji coba yang memerlukan login Google). Gunakan URL Web App berakhiran /exec dari menu Deploy > Manage deployments.";
    }
    if (isScriptHost && !parsed.pathname.includes("/macros/")) {
      return "Gunakan URL Web App hasil Deploy (https://script.google.com/macros/s/.../exec), bukan URL editor Google Apps Script.";
    }
    return null;
  } catch {
    return "Format URL Endpoint Google Apps Script tidak valid.";
  }
}

export function isValidGasEndpoint(rawUrl: string): boolean {
  return getGasEndpointValidationError(rawUrl) === null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function safeParseJsonResponse<T = any>(
  res: Response
): Promise<{ ok: boolean; status: number; data: T | null; isHtml: boolean; rawText: string }> {
  const rawText = await res.text();
  const trimmed = rawText.trim();
  const isHtml =
    trimmed.startsWith("<") ||
    /^<!doctype/i.test(trimmed) ||
    /^<html/i.test(trimmed);

  if (!trimmed || isHtml) {
    return { ok: res.ok, status: res.status, data: null, isHtml: true, rawText: trimmed };
  }
  try {
    const data = JSON.parse(trimmed) as T;
    return { ok: res.ok, status: res.status, data, isHtml: false, rawText: trimmed };
  } catch {
    return { ok: res.ok, status: res.status, data: null, isHtml: false, rawText: trimmed };
  }
}

function parseCsvWithHeadersClient(txt: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const lines = txt.split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const parseLine = (line: string): string[] => {
    const cols: string[] = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === "," && !inQ) {
        cols.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    cols.push(cur);
    return cols;
  };
  const headers = parseLine(lines[0]).map((h) =>
    h.trim().toUpperCase().replace(/\s+/g, "_")
  );
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i]);
    const obj: Record<string, string> = {};
    let hasVal = false;
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      const val = (cols[c] ?? "").trim();
      if (val) hasVal = true;
      obj[key] = val;
      const collapsed = key.replace(/_+/g, "_");
      if (collapsed && obj[collapsed] === undefined) obj[collapsed] = val;
    }
    if (hasVal) rows.push(obj);
  }
  return { headers, rows };
}

async function fetchSheetCsvClient(
  spreadsheetId: string,
  sheetName: string,
  requiredHeader?: string
): Promise<Record<string, string>[]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) return [];
    const txt = await res.text();
    if (!txt || txt.trim().startsWith("<")) return [];
    const { headers, rows } = parseCsvWithHeadersClient(txt);
    if (requiredHeader && !headers.includes(requiredHeader.toUpperCase())) {
      return [];
    }
    return rows;
  } catch {
    return [];
  }
}

function parseLooseNum(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const s = val.trim();
    if (!s || s === "-" || s.toUpperCase().includes("#ERROR")) return 0;
    const n = Number(
      s
        .replace(/Rp/gi, "")
        .replace(/\s+/g, "")
        .replace(/\.(?=\d{3}(\D|$))/g, "")
        .replace(",", ".")
    );
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function sumDetailCategory(
  row: Record<string, string>,
  suffix: "UMUM" | "BURUH" | "PELAJAR" | "LANSIA" | "DISABILITAS" | "VETERAN"
): number {
  const prefixes = ["TUNAI_", "NONTUNAI_", "NON_TUNAI_", "MANUAL_", "PPT_"];
  let total = 0;
  for (const p of prefixes) {
    const k = `${p}${suffix}`;
    if (row[k] !== undefined) {
      total += parseLooseNum(row[k]);
    }
  }
  return total;
}

async function fetchPramujasaDetailRowsDirectClient(
  tanggal: string
): Promise<Record<string, unknown>[]> {
  const compactDate = String(tanggal || "").replace(/\D+/g, "");
  const candidateSheets: string[] = [];

  if (compactDate.length === 8) {
    candidateSheets.push(`DETAIL_${compactDate}`);
  }
  candidateSheets.push("DETAIL_20261207", "DETAIL_20261205", "DETAIL_20121202", "DATA_PRAMUJASA");

  const uniqueSheets = Array.from(new Set(candidateSheets));
  const collected: Record<string, unknown>[] = [];
  const seenKeys = new Set<string>();

  for (const sheetName of uniqueSheets) {
    const rows = await fetchSheetCsvClient(SHEET_IDS_CLIENT.DB_PRAMUJASA, sheetName);
    if (rows.length === 0) continue;

    for (const r of rows) {
      const idDetail = (r.ID_DETAIL || r.ID_PRAMUJASA_TRANSAKSI || "").trim();
      const idPerjalanan = (r.ID_PERJALANAN || "").trim();
      const idHalte = (r.ID_HALTE || r.ID_LOKASI || "").trim();
      const tglRow = (r.TANGGAL || "").trim();
      if (!idHalte && !idPerjalanan) continue;

      const dedupKey = `${sheetName}|${idDetail}|${idPerjalanan}|${idHalte}|${tglRow}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      collected.push({
        ...r,
        ID_DETAIL: idDetail,
        ID_PRAMUJASA_TRANSAKSI: (r.ID_PRAMUJASA_TRANSAKSI || idDetail).trim(),
        TANGGAL: tglRow,
        KORIDOR: (r.KORIDOR || "KOR01").trim(),
        ID_PERJALANAN: idPerjalanan,
        ID_ARMADA: (r.ID_ARMADA || "").trim(),
        RIT: (r.RIT || "").trim(),
        SHIFT: (r.SHIFT || "").trim(),
        ID_LOKASI: idHalte,
        ID_HALTE: idHalte,
        NAMA_HALTE: (r.NAMA_HALTE || "").trim(),
        JAM_TIBA: (r.JAM_TIBA || "").trim(),
        TOTAL_TUNAI: parseLooseNum(r.TOTAL_TUNAI),
        TOTAL_NON_TUNAI: parseLooseNum(r.TOTAL_NON_TUNAI ?? r.TOTAL_NONTUNAI),
        TOTAL_MANUAL: parseLooseNum(r.TOTAL_MANUAL),
        TOTAL_PPT: parseLooseNum(r.TOTAL_PPT),
        TOTAL_PNP_NAIK: parseLooseNum(r.TOTAL_NAIK ?? r.TOTAL_PNP_NAIK),
        TOTAL_PNP_PPT: parseLooseNum(r.TOTAL_PPT ?? r.TOTAL_PNP_PPT),
        TOTAL_PNP_TURUN: parseLooseNum(r.TOTAL_TURUN ?? r.TOTAL_PNP_TURUN),
        TOTAL_PNP_TRANSIT: parseLooseNum(r.TOTAL_TRANSIT ?? r.TOTAL_PNP_TRANSIT),
        TOTAL_PENDAPATAN_RP: r.TOTAL_PENDAPATAN_RP || "0",
        UMUM: sumDetailCategory(r, "UMUM"),
        BURUH: sumDetailCategory(r, "BURUH"),
        PELAJAR: sumDetailCategory(r, "PELAJAR"),
        LANSIA: sumDetailCategory(r, "LANSIA"),
        DISABILITAS: sumDetailCategory(r, "DISABILITAS"),
        VETERAN: sumDetailCategory(r, "VETERAN"),
      });
    }
  }

  return collected;
}

async function fetchGasJson(apiUrl: string, params: Record<string, string>) {
  const validationErr = getGasEndpointValidationError(apiUrl);
  if (validationErr) {
    throw new Error(validationErr);
  }
  const qs = new URLSearchParams(params).toString();
  const directUrl = `${apiUrl.trim()}?${qs}`;

  let gasReturnedHtml = false;
  let lastDetail = "";

  try {
    const directRes = await fetch(directUrl, { method: "GET" });
    const parsed = await safeParseJsonResponse(directRes);
    if (parsed.data) return parsed.data;
    if (parsed.isHtml) gasReturnedHtml = true;
    else lastDetail = `HTTP ${directRes.status}`;
  } catch (err) {
    lastDetail = err instanceof Error ? err.message : String(err);
  }

  try {
    const proxyParams = new URLSearchParams({ target: apiUrl.trim(), ...params }).toString();
    const proxyRes = await fetch(`/api/gas-proxy?${proxyParams}`, { method: "GET" });
    const parsed = await safeParseJsonResponse(proxyRes);
    if (parsed.data) return parsed.data;
    if (parsed.isHtml) gasReturnedHtml = true;
  } catch (err) {
    if (!lastDetail) lastDetail = err instanceof Error ? err.message : String(err);
  }

  if (gasReturnedHtml) {
    throw new Error(
      "Endpoint mengembalikan HTML (bukan JSON). Pastikan URL Web App berakhiran /exec, akses disetel ke Anyone (Siapa saja), dan sudah di-deploy ulang."
    );
  }
  throw new Error(
    `Gagal terhubung ke Endpoint Google Apps Script${lastDetail ? ` (${lastDetail})` : ""}. Pastikan URL Web App berakhiran /exec dan akses disetel ke Anyone (Siapa saja).`
  );
}

async function postGasJson(apiUrl: string, payload: Record<string, unknown>) {
  const validationErr = getGasEndpointValidationError(apiUrl);
  if (validationErr) {
    throw new Error(validationErr);
  }

  let sawHtmlFromGas = false;
  let htmlReason = "";
  let proxyErrorMsg = "";
  let proxyUnavailable = false;
  let directErrorMsg = "";

  // 1) Try local/Node Express proxy
  try {
    const proxyRes = await fetch("/api/gas-proxy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: apiUrl.trim(), ...payload }),
    });
    const parsed = await safeParseJsonResponse(proxyRes);
    if (parsed.data) {
      const msg = String(parsed.data?.message || "");
      if (proxyRes.status === 502 && /bukan JSON|login Google|HTML/i.test(msg)) {
        sawHtmlFromGas = true;
        htmlReason = msg;
      } else if (proxyRes.status >= 500) {
        proxyErrorMsg = msg || `Proxy HTTP ${proxyRes.status}`;
      } else {
        return parsed.data;
      }
    } else if (parsed.isHtml && proxyRes.status === 200) {
      // Static hosting / Vite SPA fallback returned index.html instead of backend proxy
      proxyUnavailable = true;
    } else {
      proxyErrorMsg = parsed.isHtml
        ? `Endpoint proxy /api/gas-proxy mengembalikan HTML (HTTP ${proxyRes.status})`
        : `Proxy HTTP ${proxyRes.status}`;
    }
  } catch (err) {
    proxyErrorMsg = err instanceof Error ? err.message : String(err);
  }

  // 2) Fallback: Direct POST to Google Apps Script using minimal CORS-simple text/plain request
  try {
    const directRes = await fetch(apiUrl.trim(), {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(payload),
    });
    const parsed = await safeParseJsonResponse(directRes);
    if (parsed.data) return parsed.data;
    if (parsed.isHtml) {
      sawHtmlFromGas = true;
    } else {
      directErrorMsg = `HTTP ${directRes.status}`;
    }
  } catch (err) {
    directErrorMsg = err instanceof Error ? err.message : String(err);
  }

  if (sawHtmlFromGas) {
    throw new Error(
      htmlReason ||
        "Google Apps Script mengembalikan halaman HTML (bukan JSON). Pastikan isi terbaru gas/OperasionalCode.gs atau gas/Code.gs (termasuk doPost) sudah di-deploy ulang sebagai New version dengan Who has access: Anyone (Siapa saja)."
    );
  }
  const detail = proxyUnavailable
    ? directErrorMsg || "Apps Script tidak merespons POST (cek apakah doPost sudah terpasang & Deploy > New version dengan Who has access: Anyone)"
    : proxyErrorMsg || directErrorMsg;
  throw new Error(
    `Gagal mengirim data ke Google Apps Script (${detail}). Pastikan sudah Deploy > New version di Google Apps Script dengan akses 'Anyone (Siapa saja)' dan URL Web App berakhiran /exec.`
  );
}

export async function pingOperasionalGas(
  apiUrl: string
): Promise<{ ok: boolean; message: string }> {
  const validationErr = getGasEndpointValidationError(apiUrl);
  if (validationErr) {
    return { ok: false, message: validationErr };
  }
  try {
    const getJson = await fetchGasJson(apiUrl, { action: "ping" });
    if (!getJson || getJson.status !== "success") {
      return {
        ok: false,
        message: String(
          getJson?.message ||
            "Endpoint GET merespons tetapi action ping belum dikenali. Pastikan menggunakan gas/OperasionalCode.gs."
        ),
      };
    }
    const postJson = await postGasJson(apiUrl, { action: "ping" });
    const postMsg = String(postJson?.message || "");
    if (postJson?.status === "success" || /Action POST tidak dikenal/i.test(postMsg)) {
      return {
        ok: true,
        message: "Koneksi GET & POST ke Apps Script DB_OPERASIONAL siap digunakan.",
      };
    }
    return {
      ok: false,
      message: postMsg || "Endpoint GET aktif tetapi uji POST gagal.",
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Gagal menguji koneksi ke Apps Script DB_OPERASIONAL.",
    };
  }
}

export async function authenticateWithGas(
  apiUrl: string,
  username: string,
  password: string
): Promise<UserSession> {
  let json: { status?: string; user?: UserSession; message?: string } | null = null;
  try {
    json = await fetchGasJson(apiUrl, {
      action: "auth.login",
      username,
      password,
    });
  } catch {
    json = null;
  }

  if (!json || (!json.user && !json.message)) {
    try {
      const fallbackRes = await fetch("/api/auth-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const parsed = await safeParseJsonResponse<{
        status?: string;
        user?: UserSession;
        message?: string;
      }>(fallbackRes);
      if (parsed.data) {
        json = parsed.data;
      }
    } catch {
      json = null;
    }
  }

  // Direct Google Sheets CSV USER_LOGIN fallback (works even if backend /api/* is unavailable)
  if (!json || (!json.user && !json.message)) {
    const users = await fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "USER_LOGIN");
    for (const u of users) {
      const rowUser = (u.USERNAME || "").trim();
      const rowPass = (u.PASSWORD || "").trim();
      const rowStatus = (u.STATUS || "").trim().toUpperCase();
      if (rowUser.toLowerCase() === username.toLowerCase()) {
        if (rowStatus && ["NONAKTIF", "INACTIVE", "0", "FALSE"].includes(rowStatus)) {
          throw new Error("Akun tidak aktif. Hubungi admin.");
        }
        if (rowPass !== password) {
          throw new Error("Password salah.");
        }
        const role = (u.ROLE || "").trim().toUpperCase();
        if (!isAllowedDashboardRole(role)) {
          throw new Error(
            `Akses ditolak. Akun dengan peran ${role || "USER"} tidak berhak mengakses Dashboard Teman Anteng (khusus KOORLAY & ADMIN_KANTOR).`
          );
        }
        return {
          username: rowUser,
          nama: (u.NAMA || rowUser).trim(),
          role,
        };
      }
    }
    if (users.length > 0) {
      throw new Error("Username tidak ditemukan di USER_LOGIN.");
    }
  }

  if (json && json.status === "success" && json.user) {
    if (!isAllowedDashboardRole(json.user.role)) {
      throw new Error(
        `Akses ditolak. Akun dengan peran ${json.user.role || "USER"} tidak berhak mengakses Dashboard Teman Anteng (khusus KOORLAY & ADMIN_KANTOR).`
      );
    }
    return json.user as UserSession;
  }
  throw new Error(json?.message || "Username atau password salah.");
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

function toMinHHMM(hhmm?: string): number | null {
  const m = String(hhmm || "").trim().match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function extractDateFromTripId(idStr?: string): string {
  const main = String(idStr || "").split("-GANTI-")[0] || "";
  const m = main.match(/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function payloadNeedsSheetsSupplement(_data: any): boolean {
  return true;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function enrichFromServerSheets(data: any, tanggal: string) {
  if (!data.rekonsiliasi) data.rekonsiliasi = { per_perjalanan: [] };
  const existingTrips = Array.isArray(data.rekonsiliasi.per_perjalanan)
    ? data.rekonsiliasi.per_perjalanan
    : [];

  const qsObj: Record<string, string> = {};
  if (tanggal) {
    const cleanTgl = tanggal.slice(0, 10);
    qsObj.tanggal = cleanTgl;
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleanTgl)) qsObj.dates = cleanTgl;
  }
  const qs = new URLSearchParams(qsObj).toString();

  const res = await fetch(`/api/sheets-supplement${qs ? `?${qs}` : ""}`, { method: "GET" });
  if (!res.ok) return;
  const parsedSup = await safeParseJsonResponse(res);
  const sup = parsedSup.data;
  if (!sup || sup.status !== "success") return;

  if (Array.isArray(sup.master_halte) && sup.master_halte.length > 0) {
    data.master_halte = sup.master_halte;
  }
  if ((!Array.isArray(data.master_rit) || data.master_rit.length === 0) && Array.isArray(sup.master_rit)) {
    data.master_rit = sup.master_rit;
  }

  // Index master_rit for terminal_awal/terminal_akhir/jam_berangkat enrichment
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const masterRitMap = new Map<string, any>();
  if (Array.isArray(sup.master_rit)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sup.master_rit.forEach((m: any) => {
      const k = `${String(m.armada || "").toUpperCase()}|${String(m.rit || "").toUpperCase()}`;
      masterRitMap.set(k, m);
    });
  }

  // Index data_ppa from sheets
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ppaByTrip = new Map<string, any>();
  if (Array.isArray(sup.data_ppa) && sup.data_ppa.length > 0) {
    data.data_ppa = sup.data_ppa;
    if (!data.ketepatan_waktu) data.ketepatan_waktu = {};
    data.ketepatan_waktu.ppa_records = sup.data_ppa;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sup.data_ppa.forEach((p: any) => {
      const id = String(p.id_perjalanan || "").toUpperCase();
      if (id) ppaByTrip.set(id, p);
    });
  }

  if (Array.isArray(sup.data_operasional) && sup.data_operasional.length > 0) {
    data.data_operasional = sup.data_operasional;
  }
  if (sup.timer_by_trip && typeof sup.timer_by_trip === "object") {
    data.timer_by_trip = sup.timer_by_trip;
  }
  if (sup.pramujasa_by_trip && typeof sup.pramujasa_by_trip === "object") {
    data.pramujasa_by_trip = sup.pramujasa_by_trip;
  }
  if (sup.ppt_by_trip && typeof sup.ppt_by_trip === "object") {
    data.ppt_by_trip = sup.ppt_by_trip;
  }
  if (Array.isArray(sup.data_ppt) && sup.data_ppt.length > 0) {
    data.data_ppt = sup.data_ppt;
  }
  if (sup.master_petugas && typeof sup.master_petugas === "object") {
    data.master_petugas = sup.master_petugas;
  }

  const detailByTrip = sup.detail_by_trip || {};
  const operasionalByTrip = sup.operasional_by_trip || {};
  const pramujasaByTrip = sup.pramujasa_by_trip || {};
  const pptByTrip = sup.ppt_by_trip || {};
  const kasirByTrip = sup.kasir_by_trip || {};
  const timerByTrip = sup.timer_by_trip || {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const opByBaseId = new Map<string, any>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const opByDateArmRit = new Map<string, any>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const opByArmRit = new Map<string, any>();
  const rawOpList = Array.isArray(sup.data_operasional)
    ? sup.data_operasional
    : Object.values(operasionalByTrip);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawOpList.forEach((opRow: any) => {
    const idO = String(opRow?.id_perjalanan || "").trim().toUpperCase();
    const baseO = idO.split("-GANTI-")[0] || idO;
    const tglO = String(opRow?.tanggal_operasional || extractDateFromTripId(idO) || "").slice(0, 10);
    const armO = String(opRow?.id_armada || "").trim().toUpperCase();
    const ritO = String(opRow?.id_rit || "").trim().toUpperCase();
    if (baseO && !opByBaseId.has(baseO)) opByBaseId.set(baseO, opRow);
    if (tglO && armO && armO !== "-" && ritO && ritO !== "-") {
      opByDateArmRit.set(`${tglO}|${armO}|${ritO}`, opRow);
    }
    if (armO && armO !== "-" && ritO && ritO !== "-") {
      opByArmRit.set(`${armO}|${ritO}`, opRow);
    }
  });

  // Merge trips from folders that might not yet exist in GAS DATA_ANALYTICS
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const trips: any[] = [...existingTrips];
  const seenTripIds = new Set<string>(
    trips.map((tr) => String(tr?.id_perjalanan || "").trim().toUpperCase()).filter(Boolean)
  );
  const targetDateNorm = tanggal ? tanggal.slice(0, 10) : "";
  const extraIds = new Set<string>([
    ...Object.keys(operasionalByTrip),
    ...Object.keys(timerByTrip),
    ...Object.keys(pramujasaByTrip),
    ...Object.keys(pptByTrip),
    ...Object.keys(kasirByTrip),
    ...Array.from(ppaByTrip.keys()),
    ...Object.keys(detailByTrip),
  ]);
  for (const rawExtraId of extraIds) {
    const idKey = String(rawExtraId || "").trim().toUpperCase();
    if (!idKey || seenTripIds.has(idKey)) continue;
    const tglExtra = extractDateFromTripId(idKey);
    if (targetDateNorm && tglExtra && tglExtra !== targetDateNorm) continue;
    const mainId = idKey.split("-GANTI-")[0] || idKey;
    const mArm = mainId.match(/^KOR\d+-([A-Z0-9]+?)R\d+/);
    const mRit = mainId.match(/(R\d+)/);
    const arm = mArm ? mArm[1] : "-";
    const rit = mRit ? mRit[1] : "-";
    const ritNum = Number(rit.replace(/\D/g, "")) || 1;
    seenTripIds.add(idKey);
    trips.push({
      id_perjalanan: idKey,
      tanggal: tglExtra || targetDateNorm,
      koridor: "KOR01",
      armada: arm,
      rit,
      shift: ritNum >= 5 ? "SHIFT 2" : "SHIFT 1",
      penumpang_kasir: 0,
      penumpang_pramujasa: 0,
      pendapatan_kasir: 0,
      pnp_turun: 0,
    });
  }

  const metodeTotal = { TUNAI: 0, NONTUNAI: 0, MANUAL: 0, PPT: 0 };
  const katTotal: Record<CategoryKey, number> = {
    UMUM: 0,
    PELAJAR: 0,
    BURUH: 0,
    LANSIA: 0,
    VETERAN: 0,
    DISABILITAS: 0,
  };
  const halteTotals: Record<string, number> = {};

  let sumWaktuPos = 0;
  let cntWaktuPos = 0;
  let sumHeadway = 0;
  let cntHeadway = 0;
  let sumSpeed = 0;
  let cntSpeed = 0;
  let totalPnpKasirAll = 0;
  let totalPnpPramujasaAll = 0;
  let totalRevKasirAll = 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data.rekonsiliasi.per_perjalanan = trips.map((tr: any) => {
    const idKey = String(tr?.id_perjalanan || "").trim().toUpperCase();
    const mainIdKey = idKey.split("-GANTI-")[0] || idKey;
    const arm = String(tr?.armada || "").toUpperCase();
    const rit = String(tr?.rit || "").toUpperCase();
    const tglTrip = String(tr?.tanggal || extractDateFromTripId(idKey) || "").slice(0, 10);
    const op =
      operasionalByTrip[idKey] ||
      opByBaseId.get(mainIdKey) ||
      (tglTrip && arm && rit ? opByDateArmRit.get(`${tglTrip}|${arm}|${rit}`) : undefined) ||
      (arm && rit ? opByArmRit.get(`${arm}|${rit}`) : undefined);
    const pj = pramujasaByTrip[idKey];
    const ppt = pptByTrip[idKey];
    const ks = kasirByTrip[idKey];
    const tm = timerByTrip[idKey];
    const ppa = ppaByTrip.get(idKey);
    const mRit = masterRitMap.get(`${arm}|${rit}`);

    const detailList =
      Array.isArray(tr?.detail_halte) && tr.detail_halte.length > 0
        ? tr.detail_halte
        : Array.isArray(detailByTrip[idKey])
          ? detailByTrip[idKey]
          : [];

    const tunaiKat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };
    const nontunaiKat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };
    const manualKat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };
    const tunaiPureKat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };
    const qrisKat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };
    const tapKat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };
    const siAntengKat: Record<CategoryKey, number> = {
      UMUM: 0,
      PELAJAR: 0,
      BURUH: 0,
      LANSIA: 0,
      VETERAN: 0,
      DISABILITAS: 0,
    };

    let detailTotalNaik = 0;
    let detailHasMethodSplit = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    detailList.forEach((h: any) => {
      const hName = String(h.nama_halte || h.halte || "Halte").trim();
      const hNaik =
        Number(h.umum || 0) +
        Number(h.pelajar || 0) +
        Number(h.buruh || 0) +
        Number(h.lansia || 0) +
        Number(h.veteran || 0) +
        Number(h.disabilitas || 0);
      const hTurun = Number(h.turun || 0);
      detailTotalNaik += hNaik;
      if (hName && hNaik + hTurun > 0) {
        halteTotals[hName] = (halteTotals[hName] || 0) + hNaik + hTurun;
      }
      if (h.tunai_kat || h.nontunai_kat) {
        detailHasMethodSplit = true;
        REKAP_CATEGORIES.forEach((c) => {
          tunaiKat[c] += Number(h.tunai_kat?.[c] || 0);
          nontunaiKat[c] += Number(h.nontunai_kat?.[c] || 0);
        });
      }
    });

    if (ks) {
      REKAP_CATEGORIES.forEach((c) => {
        manualKat[c] = Number(ks.manual_kat?.[c] || 0);
        tunaiPureKat[c] = Number(ks.tunai_kat?.[c] || 0);
        qrisKat[c] = Number(ks.qris_kat?.[c] || 0);
        tapKat[c] = Number(ks.tap_kat?.[c] || 0);
        siAntengKat[c] = Number(ks.si_anteng_kat?.[c] || 0);
      });
    }

    // If detail rows lacked separate tunai_kat/nontunai_kat, check kasir_by_trip
    if (!detailHasMethodSplit && ks) {
      REKAP_CATEGORIES.forEach((c) => {
        tunaiKat[c] = Number(ks.tunai_kat?.[c] || 0) + Number(ks.manual_kat?.[c] || 0);
        nontunaiKat[c] = Number(ks.nontunai_kat?.[c] || 0);
      });
    }

    const sumKatSplit = REKAP_CATEGORIES.reduce((s, c) => s + tunaiKat[c] + nontunaiKat[c], 0);
    const hasChannelDetails =
      sumKatSplit > 0 ||
      REKAP_CATEGORIES.some(
        (c) =>
          manualKat[c] > 0 ||
          tunaiPureKat[c] > 0 ||
          qrisKat[c] > 0 ||
          tapKat[c] > 0 ||
          siAntengKat[c] > 0
      );
    if (sumKatSplit > 0) {
      REKAP_CATEGORIES.forEach((c) => {
        katTotal[c] += tunaiKat[c] + nontunaiKat[c];
      });
    } else if (detailTotalNaik > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      detailList.forEach((h: any) => {
        katTotal.UMUM += Number(h.umum || 0);
        katTotal.PELAJAR += Number(h.pelajar || 0);
        katTotal.BURUH += Number(h.buruh || 0);
        katTotal.LANSIA += Number(h.lansia || 0);
        katTotal.VETERAN += Number(h.veteran || 0);
        katTotal.DISABILITAS += Number(h.disabilitas || 0);
      });
    }

    const pjTunai = Number(pj?.tunai ?? tr?.pnp_tunai ?? 0);
    const pjNonTunai = Number(pj?.nontunai ?? tr?.pnp_nontunai ?? 0);
    const pjManual = Number(pj?.manual ?? tr?.pnp_manual ?? 0);
    const pptPnp = Number(
      ppt?.pnp_ppt ?? ks?.ppt ?? pj?.ppt ?? tr?.metode_rincian?.ppt ?? tr?.pnp_ppt ?? 0
    );
    const useTunai =
      pj && pjTunai + pjNonTunai + pjManual > 0
        ? pjTunai
        : Number(
            ks?.tunai ??
              tr?.metode_rincian?.tunai ??
              tr?.pnp_tunai ??
              tr?.penumpang_pramujasa ??
              tr?.penumpang_kasir ??
              0
          );
    const useNonTunai =
      pj && pjTunai + pjNonTunai + pjManual > 0
        ? pjNonTunai
        : Number(ks?.nontunai ?? tr?.metode_rincian?.nontunai ?? tr?.pnp_nontunai ?? 0);
    const useManual =
      pj && pjTunai + pjNonTunai + pjManual > 0
        ? pjManual
        : Number(ks?.manual ?? tr?.metode_rincian?.manual ?? tr?.pnp_manual ?? 0);

    metodeTotal.TUNAI += useTunai;
    metodeTotal.NONTUNAI += useNonTunai;
    metodeTotal.MANUAL += useManual;
    metodeTotal.PPT += pptPnp;

    const termAwal = mRit?.terminal_awal || tr.terminal_awal;
    const termAkhir = mRit?.terminal_akhir || tr.terminal_akhir;
    const arah = mRit?.arah || tr.arah;
    const jarakKm = termAwal === "BULUPITU" ? 29 : termAwal === "BUKATEJA" ? 43 : Number(tr.jarak_km || 43);

    const jamBerangkatTimer =
      tm?.jam_berangkat_aktual ||
      tr.jam_berangkat_timer ||
      tr.jam_berangkat_aktual ||
      "";
    const jamTibaPj = pj?.jam_tiba || tr.jam_tiba_pramujasa || "";
    const bMin = toMinHHMM(jamBerangkatTimer);
    const tMin = toMinHHMM(jamTibaPj);
    const waktuTotal =
      bMin !== null && tMin !== null && tMin >= bMin
        ? tMin - bMin
        : tr.waktu_tempuh_total ?? null;

    const waktuPos =
      ppa?.waktu_tempuh_pos !== undefined && ppa?.waktu_tempuh_pos !== null
        ? ppa.waktu_tempuh_pos
        : tr.waktu_tempuh_pos !== undefined && tr.waktu_tempuh_pos !== null && Number(tr.waktu_tempuh_pos) < 300
          ? Number(tr.waktu_tempuh_pos)
          : null;

    const headwayPos =
      ppa?.headway_pos !== undefined
        ? ppa.headway_pos
        : tr.headway_pos !== undefined && tr.headway_pos !== null && Number(tr.headway_pos) < 240
          ? Number(tr.headway_pos)
          : null;

    const effMin = waktuTotal && waktuTotal > 0 ? waktuTotal : waktuPos && waktuPos > 0 ? waktuPos : null;
    const speed = effMin ? Math.round((jarakKm / (effMin / 60)) * 10) / 10 : null;

    if (waktuPos !== null && waktuPos > 0) {
      sumWaktuPos += waktuPos;
      cntWaktuPos++;
    }
    if (headwayPos !== null && headwayPos >= 0) {
      sumHeadway += headwayPos;
      cntHeadway++;
    }
    if (speed !== null && speed > 0) {
      sumSpeed += speed;
      cntSpeed++;
    }

    const opPramudiName = String(op?.nama_pramudi || op?.pramudi || "").trim();
    const isOpPramudiReal =
      Boolean(opPramudiName) &&
      opPramudiName !== "-" &&
      opPramudiName.toUpperCase() !== "BELUM_TERDATA";
    const resolvedPramudi = isOpPramudiReal
      ? opPramudiName
      : tr.pramudi && tr.pramudi !== "BELUM_TERDATA" && tr.pramudi !== "-"
        ? tr.pramudi
        : "BELUM_TERDATA";
    const opPramujasaName = String(op?.nama_pramujasa || op?.pramujasa || "").trim();
    const resolvedPramujasa =
      tr.pramujasa && tr.pramujasa !== "-"
        ? tr.pramujasa
        : opPramujasaName || pj?.pramujasa || tr.pramujasa || "-";
    const opKasirName = String(op?.nama_kasir || op?.kasir || "").trim();
    const resolvedKasir =
      tr.kasir && tr.kasir !== "-"
        ? tr.kasir
        : opKasirName || ks?.kasir || tr.kasir || "-";
    const opTimerName = String(op?.nama_timer || op?.timer || "").trim();
    const resolvedTimer =
      tr.timer && tr.timer !== "-"
        ? tr.timer
        : opTimerName || "-";
    const opPpaName = String(op?.nama_ppa || op?.ppa || "").trim();
    const resolvedPpa =
      tr.ppa && tr.ppa !== "-"
        ? tr.ppa
        : opPpaName || "-";
    const opPptName = String(op?.nama_ppt || op?.ppt || "").trim();
    const resolvedPpt =
      tr.ppt && tr.ppt !== "-"
        ? tr.ppt
        : opPptName || ppt?.ppt || "-";

    const resolvedPnpKasir =
      ks && Number(ks.pnp || 0) > 0
        ? Number(ks.pnp)
        : Number(tr.penumpang_kasir || 0);
    const resolvedPnpPramujasa =
      pj && Number(pj.pnp_naik || 0) > 0
        ? Number(pj.pnp_naik)
        : Number(tr.penumpang_pramujasa || 0);
    const resolvedRevKasir =
      ks && Number(ks.pendapatan || 0) > 0
        ? Number(ks.pendapatan)
        : Number(tr.pendapatan || tr.pendapatan_kasir || 0);
    const resolvedPnpTurun =
      pj && Number(pj.pnp_turun || 0) > 0
        ? Number(pj.pnp_turun)
        : Number(tr.pnp_turun || 0);

    totalPnpKasirAll += resolvedPnpKasir;
    totalPnpPramujasaAll += resolvedPnpPramujasa;
    totalRevKasirAll += resolvedRevKasir;

    return {
      ...tr,
      pramudi: resolvedPramudi,
      pramujasa: resolvedPramujasa,
      kasir: resolvedKasir,
      timer: resolvedTimer,
      ppa: resolvedPpa,
      ppt: resolvedPpt,
      id_manifest: tr.id_manifest || op?.id_manifest || "",
      pola_operasional: tr.pola_operasional || op?.pola_operasional || "",
      status_perjalanan: op?.status_perjalanan || tr.status_perjalanan || "TERJADWAL",
      terminal_awal: termAwal,
      terminal_akhir: termAkhir,
      arah,
      jarak_km: jarakKm,
      jam_berangkat: jamBerangkatTimer || op?.jam_berangkat || mRit?.jam_berangkat || tr.jam_berangkat,
      jam_berangkat_timer: jamBerangkatTimer,
      jam_berangkat_aktual: jamBerangkatTimer,
      jam_tiba_akhir: jamTibaPj || tr.jam_tiba_akhir,
      jam_tiba_pramujasa: jamTibaPj,
      waktu_tempuh_total: waktuTotal,
      pos_ppa: ppa?.pos_ppa || tr.pos_ppa,
      jam_tiba_pos: ppa?.jam_tiba_pos || tr.jam_tiba_pos,
      waktu_tempuh_pos: waktuPos,
      headway_pos: headwayPos,
      kecepatan_rata_rata: speed ?? tr.kecepatan_rata_rata,
      penumpang_kasir: resolvedPnpKasir,
      penumpang_pramujasa: resolvedPnpPramujasa,
      pendapatan: resolvedRevKasir,
      pendapatan_kasir: resolvedRevKasir,
      pnp_turun: resolvedPnpTurun,
      pnp_tunai: useTunai,
      pnp_manual: useManual,
      pnp_ppt: pptPnp,
      pnp_nontunai: useNonTunai,
      metode_rincian: {
        ...(tr.metode_rincian || {}),
        tunai: useTunai,
        manual: useManual,
        ppt: pptPnp,
        nontunai: useNonTunai,
      },
      ...(hasChannelDetails
        ? {
            kategori_rincian: {
              tunai: tunaiKat,
              nontunai: nontunaiKat,
              manual_kat: manualKat,
              tunai_kat: tunaiPureKat,
              qris_kat: qrisKat,
              tap_kat: tapKat,
              si_anteng_kat: siAntengKat,
            },
          }
        : {}),
      detail_halte: detailList,
    };
  });

  if (!data.penumpang_dan_pendapatan) data.penumpang_dan_pendapatan = {};
  if (metodeTotal.TUNAI + metodeTotal.NONTUNAI + metodeTotal.MANUAL + metodeTotal.PPT > 0) {
    data.penumpang_dan_pendapatan.metode_pembayaran = metodeTotal;
  }
  const katSumAll = REKAP_CATEGORIES.reduce((s, c) => s + katTotal[c], 0);
  if (katSumAll > 0) {
    data.penumpang_dan_pendapatan.kategori_penumpang = katTotal;
  }
  const topHalte = Object.entries(halteTotals)
    .map(([halte, penumpang]) => ({ halte, nama_halte: halte, penumpang }))
    .sort((a, b) => b.penumpang - a.penumpang);
  if (topHalte.length > 0) {
    data.penumpang_dan_pendapatan.top_halte = topHalte;
  }

  if (Array.isArray(sup.lost_found) && sup.lost_found.length > 0) {
    if (!data.lost_found) data.lost_found = { items: [] };
    data.lost_found.items = sup.lost_found;
  }

  if (data.kpi) {
    if (data.rekonsiliasi.per_perjalanan.length > 0) {
      data.kpi.total_perjalanan = data.rekonsiliasi.per_perjalanan.length;
    }
    if (totalPnpKasirAll > 0) {
      data.kpi.total_penumpang_kasir = totalPnpKasirAll;
    }
    if (totalPnpPramujasaAll > 0) {
      data.kpi.total_penumpang_pramujasa = totalPnpPramujasaAll;
    }
    if (totalRevKasirAll > 0) {
      data.kpi.total_pendapatan = totalRevKasirAll;
    }
    if (Array.isArray(sup.lost_found) && sup.lost_found.length > 0) {
      data.kpi.total_lost_found = sup.lost_found.length;
      data.kpi.lost_found_di_kantor = sup.lost_found.filter((lf: { status?: string }) =>
        String(lf.status || "").toUpperCase().includes("KANTOR")
      ).length;
    }
    if (cntWaktuPos > 0) {
      data.kpi.rata_rata_waktu_tempuh_pos = Math.round((sumWaktuPos / cntWaktuPos) * 10) / 10;
    }
    if (cntHeadway > 0) {
      data.kpi.rata_rata_headway_pos = Math.round((sumHeadway / cntHeadway) * 10) / 10;
    } else if (Number(data.kpi.rata_rata_headway_pos || 0) > 1000) {
      data.kpi.rata_rata_headway_pos = 0;
    }
    if (cntSpeed > 0) {
      data.kpi.kecepatan_rata_rata_kmj = Math.round((sumSpeed / cntSpeed) * 10) / 10;
    }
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

    if (payloadNeedsSheetsSupplement(json.data)) {
      try {
        await enrichFromServerSheets(json.data, tanggal);
      } catch {
        // Ignore supplement failures; fall back cleanly to GAS payload
      }
    }

    const normalized = normalizeApiPayload(json.data, tanggal || "SEMUA");

    const existingDetailRows = Array.isArray(
      (json.data as Record<string, unknown>)?.detailRows
    )
      ? ((json.data as Record<string, unknown>).detailRows as Record<string, unknown>[])
      : [];

    let detailRows = existingDetailRows;
    if (detailRows.length === 0) {
      try {
        detailRows = await fetchPramujasaDetailRowsDirectClient(tanggal);
      } catch {
        detailRows = [];
      }
    }

    return {
      ...(normalized as object),
      detailRows,
    } as unknown as DashboardData;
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

  const parsed = await safeParseJsonResponse<{
    status?: string;
    analysis?: string;
    message?: string;
  }>(res);
  const json = parsed.data;

  if (!res.ok || !json || json.status !== "success") {
    throw new Error(
      json?.message ||
        (parsed.isHtml
          ? "Endpoint analisa AI backend tidak aktif pada URL ini."
          : "Gagal menghasilkan analisa AI.")
    );
  }
  return json.analysis || "";
}

function decodeLocPairClient(raw: string, k1: string, k2: string): Record<string, string> {
  const s = String(raw || "").trim();
  const out: Record<string, string> = { [k1]: "", [k2]: "" };
  if (!s) return out;
  if (s.includes("=")) {
    for (const part of s.split("|")) {
      const idx = part.indexOf("=");
      if (idx > 0) {
        const key = part.slice(0, idx).trim().toUpperCase();
        const val = part.slice(idx + 1).trim();
        if (key === k1 || key === k2) out[key] = val;
      }
    }
    return out;
  }
  out[k1] = s;
  out[k2] = s;
  return out;
}

export function parseStationOfficersFromManifest(
  rows: DataManifestRow[]
): StationOfficersConfig {
  const out: StationOfficersConfig = {
    timer_bp_s1: "",
    timer_bp_s2: "",
    timer_bk_s1: "",
    timer_bk_s2: "",
    kasir_bp_s1: "",
    kasir_bp_s2: "",
    kasir_bk_s1: "",
    kasir_bk_s2: "",
    ppa_jompo_s1: "",
    ppa_jompo_s2: "",
    ppa_pbg_s1: "",
    ppa_pbg_s2: "",
    ppt_bp_s1: "",
    ppt_bp_s2: "",
    ppt_bk_s1: "",
    ppt_bk_s2: "",
  };
  for (const r of rows) {
    if (!out.timer_bp_s1 && !out.timer_bk_s1 && r.id_timer_shift1) {
      const tp1 = decodeLocPairClient(r.id_timer_shift1, "BP", "BK");
      out.timer_bp_s1 = tp1.BP;
      out.timer_bk_s1 = tp1.BK;
    }
    if (!out.timer_bp_s2 && !out.timer_bk_s2 && r.id_timer_shift2) {
      const tp2 = decodeLocPairClient(r.id_timer_shift2, "BP", "BK");
      out.timer_bp_s2 = tp2.BP;
      out.timer_bk_s2 = tp2.BK;
    }
    if (!out.kasir_bp_s1 && !out.kasir_bk_s1 && r.id_kasir_shift1) {
      const kp1 = decodeLocPairClient(r.id_kasir_shift1, "BP", "BK");
      out.kasir_bp_s1 = kp1.BP;
      out.kasir_bk_s1 = kp1.BK;
    }
    if (!out.kasir_bp_s2 && !out.kasir_bk_s2 && r.id_kasir_shift2) {
      const kp2 = decodeLocPairClient(r.id_kasir_shift2, "BP", "BK");
      out.kasir_bp_s2 = kp2.BP;
      out.kasir_bk_s2 = kp2.BK;
    }
    if (!out.ppa_jompo_s1 && !out.ppa_pbg_s1 && r.id_ppa_shift1) {
      const pp1 = decodeLocPairClient(r.id_ppa_shift1, "JOMPO", "PBG");
      out.ppa_jompo_s1 = pp1.JOMPO;
      out.ppa_pbg_s1 = pp1.PBG;
    }
    if (!out.ppa_jompo_s2 && !out.ppa_pbg_s2 && r.id_ppa_shift2) {
      const pp2 = decodeLocPairClient(r.id_ppa_shift2, "JOMPO", "PBG");
      out.ppa_jompo_s2 = pp2.JOMPO;
      out.ppa_pbg_s2 = pp2.PBG;
    }
    if (!out.ppt_bp_s1 && !out.ppt_bp_s2 && r.id_ppt_bulupitu) {
      const bpPair = decodeLocPairClient(r.id_ppt_bulupitu, "S1", "S2");
      out.ppt_bp_s1 = bpPair.S1;
      out.ppt_bp_s2 = bpPair.S2;
    }
    if (!out.ppt_bk_s1 && !out.ppt_bk_s2 && r.id_ppt_bukateja) {
      const bkPair = decodeLocPairClient(r.id_ppt_bukateja, "S1", "S2");
      out.ppt_bk_s1 = bkPair.S1;
      out.ppt_bk_s2 = bkPair.S2;
    }
    if (!out.ppt_bp_s1 && !out.ppt_bk_s1 && r.id_ppt_shift1) {
      const pt1 = decodeLocPairClient(r.id_ppt_shift1, "BP", "BK");
      out.ppt_bp_s1 = pt1.BP;
      out.ppt_bk_s1 = pt1.BK;
    }
    if (!out.ppt_bp_s2 && !out.ppt_bk_s2 && r.id_ppt_shift2) {
      const pt2 = decodeLocPairClient(r.id_ppt_shift2, "BP", "BK");
      out.ppt_bp_s2 = pt2.BP;
      out.ppt_bk_s2 = pt2.BK;
    }
  }
  return out;
}

function normPoolClient(val: string): string {
  const s = String(val || "").trim().toUpperCase();
  if (!s) return "";
  if (s === "BK" || s.includes("BUKATEJA")) return "BK";
  if (s === "BP" || s.includes("BULUPITU")) return "BP";
  return s;
}

function normDateClient(val: string): string {
  const s = String(val || "").trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const comp = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (comp) return `${comp[1]}-${comp[2]}-${comp[3]}`;
  const sl = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (sl) {
    const a = Number(sl[1]);
    const b = Number(sl[2]);
    if (a > 12) {
      return `${sl[3]}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`;
    }
    return `${sl[3]}-${String(a).padStart(2, "0")}-${String(b).padStart(2, "0")}`;
  }
  return "";
}

function normTimeClient(val: string): string {
  const m = String(val || "").trim().match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
  if (!m) return "";
  let hh = Number(m[1]);
  const mm = m[2];
  const ap = (m[3] || "").toUpperCase();
  if (ap === "PM" && hh < 12) hh += 12;
  if (ap === "AM" && hh === 12) hh = 0;
  return `${String(hh).padStart(2, "0")}:${mm}`;
}

async function fetchManifestBundleDirectClient(tanggal: string): Promise<ManifestBundle> {
  const [
    rawArmada,
    rawJadwal,
    rawRit,
    rawPramudi,
    rawPramujasa,
    rawTimer,
    rawPpa,
    rawPetugasPpt,
    rawPptAlt,
    rawUsers,
    rawKasir,
    rawAdminKantor,
    rawKoorlay,
    rawManifest,
    rawOperasional,
  ] = await Promise.all([
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_ARMADA", "ID_ARMADA"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_JADWAL", "ID_JADWAL"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_RIT", "RIT"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_PRAMUDI", "ID_PRAMUDI"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_PRAMUJASA", "ID_PRAMUJASA"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_PETUGAS_TIMER", "ID_TIMER"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_PETUGAS_PPA", "ID_PPA"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_PETUGAS_PPT", "ID_PPT"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_PPT", "ID_PPT"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "USER_LOGIN", "USERNAME"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_KASIR", "ID_KASIR"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_ADMIN_KANTOR", "ID_ADMIN_KANTOR"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.MASTER_DB, "MASTER_KOORLAY", "ID_KOORLAY"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.DB_OPERASIONAL, "DATA_MANIFEST", "ID_MANIFEST"),
    fetchSheetCsvClient(SHEET_IDS_CLIENT.DB_OPERASIONAL, "DATA_OPERASIONAL", "ID_PERJALANAN"),
  ]);

  const fmtList = (rows: Record<string, string>[], idKey: string, nameKey: string, roleLabel?: string) =>
    rows
      .filter((r) => (r[idKey] || r[nameKey] || "").trim() !== "")
      .map((r) => ({
        id: (r[idKey] || r[nameKey] || "").trim(),
        nama: (r[nameKey] || r[idKey] || "").trim(),
        status: (r.STATUS || "AKTIF").trim().toUpperCase(),
        awal_operasional: normPoolClient(r.AWAL_OPERASIONAL || r.AWAL_OPERSIONAL || ""),
        ...(roleLabel ? { role_label: roleLabel } : {}),
      }));

  const toIdx = (list: { id: string; nama: string }[]) => {
    const m: Record<string, string> = {};
    for (const item of list) m[item.id.toUpperCase()] = item.nama;
    return m;
  };

  const pramudi = fmtList(rawPramudi, "ID_PRAMUDI", "NAMA_PRAMUDI", "Pramudi");
  const pramujasa = fmtList(rawPramujasa, "ID_PRAMUJASA", "NAMA_PRAMUJASA", "Pramujasa");
  const timer = fmtList(rawTimer, "ID_TIMER", "NAMA_TIMER", "Timer");
  const ppa = fmtList(rawPpa, "ID_PPA", "NAMA_PPA", "PPA");
  const kasir = fmtList(rawKasir, "ID_KASIR", "NAMA_KASIR", "Kasir");
  const adminKantor = fmtList(rawAdminKantor, "ID_ADMIN_KANTOR", "NAMA_ADMIN_KANTOR", "Admin Kantor");
  const koorlay = fmtList(rawKoorlay, "ID_KOORLAY", "NAMA_KOORLAY", "Koorlay");

  const pptSeen = new Set<string>();
  const ppt: MasterOption[] = [];
  const pushPpt = (item: MasterOption) => {
    const k = item.id.toUpperCase();
    if (!k || pptSeen.has(k)) return;
    pptSeen.add(k);
    ppt.push(item);
  };
  // PPT = seluruh Pramujasa, PPA, dan Timer (+ master PPT eksplisit bila ada)
  for (const item of pramujasa) pushPpt({ ...item, role_label: "Pramujasa" });
  for (const item of ppa) pushPpt({ ...item, role_label: "PPA" });
  for (const item of timer) pushPpt({ ...item, role_label: "Timer" });
  for (const item of fmtList(rawPetugasPpt, "ID_PPT", "NAMA_PPT", "PPT")) pushPpt(item);
  for (const item of fmtList(rawPptAlt, "ID_PPT", "NAMA_PPT", "PPT")) pushPpt(item);
  for (const u of rawUsers) {
    const role = (u.ROLE || "").trim().toUpperCase();
    if (!role.includes("PPT")) continue;
    const idU = (u.ID_PETUGAS || u.ID_PPT || u.USERNAME || "").trim();
    const nmU = (u.NAMA || idU).trim();
    if (!idU) continue;
    pushPpt({
      id: idU,
      nama: nmU,
      status: (u.STATUS || "AKTIF").trim().toUpperCase(),
      role_label: "PPT",
    });
  }

  const prIdx = toIdx(pramudi);
  const pjIdx = toIdx(pramujasa);
  const tmIdx = toIdx(timer);
  const ppIdx = toIdx(ppa);
  const ptIdx = toIdx(ppt);
  const ksIdx = toIdx(kasir);

  const filterTanggal = normDateClient(tanggal);
  const manifestRows: DataManifestRow[] = rawManifest
    .filter((r) => (r.ID_MANIFEST || "").trim() !== "" && (r.ID_MANIFEST || "").toUpperCase() !== "ID_MANIFEST")
    .map((r) => ({
      id_manifest: (r.ID_MANIFEST || "").trim(),
      tanggal_operasional: extractDateFromTripId(r.ID_MANIFEST || "") || normDateClient(r.TANGGAL_OPERASIONAL || ""),
      id_koridor: (r.ID_KORIDOR || "KOR01").trim().toUpperCase(),
      id_armada: (r.ID_ARMADA || "").trim().toUpperCase(),
      pola_operasional: (r.POLA_OPERASIONAL || "REGULER").trim().toUpperCase(),
      id_pramudi: (r.ID_PRAMUDI || "").trim(),
      id_timer_shift1: (r.ID_TIMER_SHIFT1 || "").trim(),
      id_timer_shift2: (r.ID_TIMER_SHIFT2 || "").trim(),
      id_pramujasa_shift1: (r.ID_PRAMUJASA_SHIFT1 || "").trim(),
      id_pramujasa_shift2: (r.ID_PRAMUJASA_SHIFT2 || "").trim(),
      id_kasir_shift1: (r.ID_KASIR_SHIFT1 || "").trim(),
      id_kasir_shift2: (r.ID_KASIR_SHIFT2 || "").trim(),
      id_ppa_shift1: (r.ID_PPA_SHIFT1 || "").trim(),
      id_ppa_shift2: (r.ID_PPA_SHIFT2 || "").trim(),
      id_ppt_bulupitu: (r.ID_PPT_BULUPITU || "").trim(),
      id_ppt_bukateja: (r.ID_PPT_BUKATEJA || "").trim(),
      id_ppt_shift1: (r.ID_PPT_SHIFT1 || "").trim(),
      id_ppt_shift2: (r.ID_PPT_SHIFT2 || "").trim(),
      status_generate: (r.STATUS_GENERATE || "").trim(),
      status_operasional: (r.STATUS_OPERASIONAL || "").trim(),
      keterangan: (r.KETERANGAN || "").trim(),
    }))
    .filter((r) => !filterTanggal || r.tanggal_operasional === filterTanggal);

  const operasionalRows = rawOperasional
    .filter((r) => (r.ID_PERJALANAN || "").trim() !== "" && (r.ID_PERJALANAN || "").toUpperCase() !== "ID_PERJALANAN")
    .map((r) => {
      const idPr = (r.ID_PRAMUDI || "").trim();
      const idPj = (r.ID_PRAMUJASA || "").trim();
      const idTm = (r.ID_TIMER || "").trim();
      const idKs = (r.ID_KASIR || "").trim();
      const idPp = (r.ID_PPA || "").trim();
      const idPptBp = (r.ID_PPT_BULUPITU || "").trim();
      const idPptBk = (r.ID_PPT_BUKATEJA || "").trim();
      const idPt =
        (r.ID_PPT || r.PPT || "").trim() ||
        (idPptBp || idPptBk ? `BP=${idPptBp}|BK=${idPptBk}` : "");
      const ppPair = decodeLocPairClient(idPp, "JOMPO", "PBG");
      const namaJompo = ppPair.JOMPO ? ppIdx[ppPair.JOMPO.toUpperCase()] || ppPair.JOMPO : "";
      const namaPbg = ppPair.PBG ? ppIdx[ppPair.PBG.toUpperCase()] || ppPair.PBG : "";
      const namaPpa =
        idPp.includes("JOMPO=") || idPp.includes("PBG=")
          ? [namaJompo ? `${namaJompo} (Jompo)` : "", namaPbg ? `${namaPbg} (Term. Pbg)` : ""].filter(Boolean).join(" · ")
          : ppIdx[idPp.toUpperCase()] || idPp;
      const ptPair =
        idPptBp || idPptBk
          ? { BP: idPptBp, BK: idPptBk }
          : decodeLocPairClient(idPt, "BP", "BK");
      const namaPtBp = ptPair.BP ? ptIdx[ptPair.BP.toUpperCase()] || ptPair.BP : "";
      const namaPtBk = ptPair.BK ? ptIdx[ptPair.BK.toUpperCase()] || ptPair.BK : "";
      const namaPpt =
        idPt.includes("BP=") || idPt.includes("BK=")
          ? [namaPtBp ? `${namaPtBp} (Bulupitu)` : "", namaPtBk ? `${namaPtBk} (Bukateja)` : ""].filter(Boolean).join(" · ")
          : ptIdx[idPt.toUpperCase()] || idPt;
      return {
        id_perjalanan: (r.ID_PERJALANAN || "").trim().toUpperCase(),
        id_manifest: (r.ID_MANIFEST || "").trim(),
        tanggal_operasional: extractDateFromTripId(r.ID_PERJALANAN || "") || normDateClient(r.TANGGAL_OPERASIONAL || ""),
        id_koridor: (r.ID_KORIDOR || "KOR01").trim().toUpperCase(),
        id_jadwal: (r.ID_JADWAL || "").trim().toUpperCase(),
        id_armada: (r.ID_ARMADA || "").trim().toUpperCase(),
        id_rit: (r.ID_RIT || "").trim().toUpperCase(),
        id_rit_harian: (r.ID_RIT_HARIAN || "").trim(),
        pola_operasional: (r.POLA_OPERASIONAL || "").trim().toUpperCase(),
        jam_berangkat: normTimeClient(r.JAM_BERANGKAT || "") || (r.JAM_BERANGKAT || "").trim(),
        id_pramudi: idPr,
        nama_pramudi: prIdx[idPr.toUpperCase()] || idPr,
        id_pramujasa: idPj,
        nama_pramujasa: pjIdx[idPj.toUpperCase()] || idPj,
        id_timer: idTm,
        nama_timer: tmIdx[idTm.toUpperCase()] || idTm,
        id_kasir: idKs,
        nama_kasir: ksIdx[idKs.toUpperCase()] || idKs,
        id_ppa: idPp,
        nama_ppa: namaPpa,
        id_ppa_jompo: ppPair.JOMPO,
        nama_ppa_jompo: namaJompo,
        id_ppa_purbalingga: ppPair.PBG,
        nama_ppa_purbalingga: namaPbg,
        id_ppt: idPt,
        nama_ppt: namaPpt,
        id_ppt_bulupitu: ptPair.BP,
        id_ppt_bukateja: ptPair.BK,
        id_ppt_bp: ptPair.BP,
        nama_ppt_bp: namaPtBp,
        id_ppt_bk: ptPair.BK,
        nama_ppt_bk: namaPtBk,
        status_perjalanan: (r.STATUS_PERJALANAN || "TERJADWAL").trim().toUpperCase(),
        keterangan: (r.KETERANGAN || "").trim(),
      };
    })
    .filter((r) => !filterTanggal || r.tanggal_operasional === filterTanggal);

  return {
    tanggal: filterTanggal,
    station_officers: parseStationOfficersFromManifest(manifestRows),
    masters: {
      armada: rawArmada
        .filter((r) => (r.ID_ARMADA || "").trim() !== "")
        .map((r) => ({
          id_armada: (r.ID_ARMADA || "").trim().toUpperCase(),
          nopol: (r.NOPOL || "").trim(),
          awal_operasional: normPoolClient(r.AWAL_OPERASIONAL || ""),
          status_armada: (r.STATUS_ARMADA || "").trim().toUpperCase(),
          status_operasi: (r.STATUS_OPERASI || "").trim().toUpperCase(),
        })),
      jadwal: rawJadwal
        .filter((r) => (r.ID_JADWAL || "").trim() !== "")
        .map((r) => ({
          id_jadwal: (r.ID_JADWAL || "").trim().toUpperCase(),
          id_koridor: (r.ID_KORIDOR || "KOR01").trim().toUpperCase(),
          id_armada: (r.ID_ARMADA || "").trim().toUpperCase(),
          id_rit: (r.ID_RIT || "").trim().toUpperCase(),
          pola_operasional: (r.POLA_OPERASIONAL || "REGULER").trim().toUpperCase(),
          jam_berangkat: normTimeClient(r.JAM_BERANGKAT || "") || (r.JAM_BERANGKAT || "").trim(),
          shift: (r.SHIFT || "SHIFT_1").trim().toUpperCase(),
          status: (r.STATUS || "AKTIF").trim().toUpperCase(),
          no_rit_harian: (r.NO_RIT_HARIAN || "").trim(),
        })),
      rit: rawRit,
      pramudi,
      pramujasa,
      timer,
      ppa,
      ppt,
      kasir,
      admin_kantor: adminKantor,
      koorlay,
    },
    manifest_rows: manifestRows,
    operasional_rows: operasionalRows,
  };
}

export async function fetchManifestBundle(
  apiUrl: string,
  tanggal: string,
  forceRefresh = false
): Promise<ManifestBundle> {
  const qs = new URLSearchParams({
    ...(tanggal ? { tanggal } : {}),
    ...(forceRefresh ? { refresh: "1" } : {}),
  }).toString();

  // 1) Try backend /api/manifest-data
  try {
    const res = await fetch(`/api/manifest-data?${qs}`, { method: "GET" });
    const parsed = await safeParseJsonResponse<{ status?: string; data?: ManifestBundle; message?: string }>(res);
    if (res.ok && parsed.data?.status === "success" && parsed.data.data) {
      const bundle = parsed.data.data;
      if (!bundle.station_officers) {
        bundle.station_officers = parseStationOfficersFromManifest(bundle.manifest_rows || []);
      }
      return bundle;
    }
  } catch {
    // Fall through to GAS / Google Sheets fallback
  }

  // 2) Fallback to GAS manifest.get
  try {
    const gasRes = await fetchGasJson(apiUrl, {
      action: "manifest.get",
      ...(tanggal ? { tanggal } : {}),
    });
    if (gasRes?.status === "success" && gasRes.data) {
      const bundle = gasRes.data as ManifestBundle;
      if (!bundle.station_officers) {
        bundle.station_officers = parseStationOfficersFromManifest(bundle.manifest_rows || []);
      }
      return bundle;
    }
  } catch {
    // Fall through to direct Google Sheets CSV fallback
  }

  // 3) Direct browser Google Sheets CSV fallback
  const directBundle = await fetchManifestBundleDirectClient(tanggal);
  if (directBundle.masters.armada.length > 0 || directBundle.masters.pramudi.length > 0) {
    return directBundle;
  }

  throw new Error("Gagal memuat data manifest dari server maupun Google Sheets.");
}

export async function saveManifestAndGenerate(
  apiUrl: string,
  payload: {
    auth: UserSession;
    tanggal: string;
    pola_operasional: string;
    id_koridor?: string;
    created_by: string;
    station_officers: StationOfficersConfig;
    entries: Partial<DataManifestRow>[];
  }
): Promise<{
  message: string;
  data?: {
    manifest_count: number;
    operasional_count: number;
  };
}> {
  const json = await postGasJson(apiUrl, {
    action: "manifest.save",
    ...payload,
  });
  if (json && json.status === "success") {
    return { message: json.message || "Manifest & DATA_OPERASIONAL berhasil digenerate.", data: json.data };
  }
  const msg = String(json?.message || "Gagal menyimpan manifest.");
  if (/tidak dikenal|unknown/i.test(msg)) {
    throw new Error(
      "Endpoint Google Apps Script belum memiliki fungsi manifest.save. Paste file gas/OperasionalCode.gs ke Extensions > Apps Script di spreadsheet DB_OPERASIONAL lalu Deploy > New deployment (akses: Anyone) dan tempel URL-nya di Tab 3 (Endpoint DB_OPERASIONAL)."
    );
  }
  throw new Error(msg);
}

export async function updateRitStatusOnGas(
  apiUrl: string,
  payload: {
    auth: UserSession;
    tanggal: string;
    id_armada: string;
    mode: "SINGLE" | "FROM_RIT";
    id_perjalanan?: string;
    id_rit?: string;
    status_perjalanan: "TERJADWAL" | "BATAL" | "DIALIHKAN";
    armada_pengganti?: string;
    keterangan: string;
    updated_by: string;
  }
): Promise<{ message: string }> {
  const json = await postGasJson(apiUrl, {
    action: "manifest.updateRitStatus",
    ...payload,
  });
  if (json && json.status === "success") {
    return { message: json.message || "Status rit berhasil diperbarui." };
  }
  const msg = String(json?.message || "Gagal memperbarui status rit.");
  if (/tidak dikenal|unknown/i.test(msg)) {
    throw new Error(
      "Endpoint Google Apps Script belum memiliki fungsi manifest.updateRitStatus. Deploy gas/OperasionalCode.gs di spreadsheet DB_OPERASIONAL lalu tempel URL-nya di Tab 3."
    );
  }
  throw new Error(msg);
}