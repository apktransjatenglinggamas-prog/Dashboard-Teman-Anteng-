import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === "production";

function isAllowedGasUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    return (
      parsed.hostname === "script.google.com" ||
      parsed.hostname.endsWith(".googleusercontent.com")
    );
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Proxy endpoint for Teman Anteng Google Apps Script Web App
  app.get("/api/gas-proxy", async (req, res) => {
    const target = typeof req.query.target === "string" ? req.query.target.trim() : "";
    if (!target || !isAllowedGasUrl(target)) {
      res.status(400).json({
        status: "error",
        message: "URL Google Apps Script tidak valid. Gunakan endpoint HTTPS script.google.com.",
      });
      return;
    }
    if (/\/dev(?:$|\?)/i.test(target)) {
      res.status(400).json({
        status: "error",
        message: "URL masih berakhiran /dev (mode uji coba). Gunakan URL Web App berakhiran /exec dari Deploy > Manage deployments.",
      });
      return;
    }

    try {
      const targetUrl = new URL(target);
      for (const [key, value] of Object.entries(req.query)) {
        if (key === "target") continue;
        if (typeof value === "string" && value !== "") {
          targetUrl.searchParams.set(key, value);
        }
      }

      const upstream = await fetch(targetUrl.toString(), {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(45_000),
        headers: {
          Accept: "application/json",
        },
      });

      const rawText = await upstream.text();
      if (req.query.action === "syncNow") {
        sheetCache.clear();
        folderCache.clear();
      }
      try {
        const parsed = JSON.parse(rawText);
        res.status(upstream.ok ? 200 : upstream.status).json(parsed);
      } catch {
        const isLogin = upstream.url.includes("accounts.google.com") || /ServiceLogin|accounts\.google\.com/i.test(rawText);
        const isHtml = rawText.trim().startsWith("<");
        res.status(502).json({
          status: "error",
          message: isLogin
            ? "Google Apps Script meminta login Google. Ubah akses Web App menjadi Anyone (Siapa saja) lalu Deploy ulang."
            : isHtml
              ? "Google Apps Script mengembalikan halaman HTML (bukan JSON). Pastikan URL Web App berakhiran /exec, akses disetel Anyone (Siapa saja), dan sudah di-deploy ulang."
              : `Respon dari Google Apps Script bukan JSON yang valid (HTTP ${upstream.status}).`,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal terhubung ke endpoint Google Apps Script.";
      res.status(502).json({
        status: "error",
        message,
      });
    }
  });

  app.post("/api/gas-proxy", async (req, res) => {
    const target = typeof req.query.target === "string"
      ? req.query.target.trim()
      : typeof req.body?.target === "string"
        ? req.body.target.trim()
        : "";
    if (!target || !isAllowedGasUrl(target)) {
      res.status(400).json({
        status: "error",
        message: "URL Google Apps Script tidak valid. Gunakan endpoint HTTPS script.google.com.",
      });
      return;
    }
    if (/\/dev(?:$|\?)/i.test(target)) {
      res.status(400).json({
        status: "error",
        message: "URL masih berakhiran /dev (mode uji coba). Gunakan URL Web App berakhiran /exec dari Deploy > Manage deployments.",
      });
      return;
    }

    try {
      const payload = { ...(req.body || {}) };
      delete payload.target;
      const upstream = await fetch(target, {
        method: "POST",
        redirect: "follow",
        signal: AbortSignal.timeout(45_000),
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const rawText = await upstream.text();
      // Bust DB_OPERASIONAL cache after any write
      for (const k of Array.from(sheetCache.keys())) {
        if (k.startsWith(`${SHEET_IDS.DB_OPERASIONAL}|`) || k.includes("DATA_MANIFEST") || k.includes("DATA_OPERASIONAL")) {
          sheetCache.delete(k);
        }
      }
      folderCache.delete(FOLDER_IDS.DB_OPERASIONAL);
      try {
        const parsed = JSON.parse(rawText);
        res.status(upstream.ok ? 200 : upstream.status).json(parsed);
      } catch {
        const isLogin = upstream.url.includes("accounts.google.com") || /ServiceLogin|accounts\.google\.com/i.test(rawText);
        const isHtml = rawText.trim().startsWith("<");
        res.status(502).json({
          status: "error",
          message: isLogin
            ? "Google Apps Script meminta login Google (akses masih Only myself). Ubah Who has access menjadi Anyone (Siapa saja) lalu Deploy ulang."
            : isHtml
              ? "Google Apps Script mengembalikan halaman HTML (bukan JSON). Pastikan isi gas/OperasionalCode.gs (termasuk doPost) sudah disalin dan di-deploy sebagai Web App (Who has access: Anyone)."
              : `Respon dari Google Apps Script bukan JSON yang valid (HTTP ${upstream.status}).`,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal mengirim data ke endpoint Google Apps Script.";
      res.status(502).json({
        status: "error",
        message,
      });
    }
  });

  const SHEET_IDS = {
    MASTER_DB: "1YV4mBF9uswh2YC5ZLM5aMR_xHS1CzFhFaryTZ-xP8zA",
    DB_TIMER: "10OF6KcJimz2_4YuaK5_HfeUNVi7FbhQ_3yaQapUWv6k",
    DB_PPA: "1ltq9AaMp07cJxP9a5narcMZ0-pjor28sL2EWIiPJd5U",
    DB_PRAMUJASA: "1nDL-bJAXMTIwDfk1Uzed79J1Y0QlU14QBRUKGOGCdcg",
    DB_KASIR: "1csU-WshTDGXqjXjcQru-U2j5dwR9JtNbBKHLEqnBuzU",
    DB_OPERASIONAL: "1HjjitWcluc4A4_c_GJIk5UixdfVskB6cGK640RWSgPE",
  } as const;

  const FOLDER_IDS = {
    TIMER: "1wuNbQQTeAFdWP5qxva7-8pJ8bRdnY_Ft",
    PRAMUJASA: "1CJaFx8jYijN9S3hGkuVFqRJibW09Q_RP",
    PPT: "1JB6YRYp_kiy3z5Sqwhp7IVPLvJf97bdC",
    PPA: "12Lf1tvm4KwZXRc3JjPFWAFK3FMjY820-",
    KASIR: "1Ko3ak2y0Z37QjODRT-0jFGP9KbhQcZX8",
    LOST_FOUND: "1oMeBzywFwU0K-C-fAPlW4TNr2M6k2_oz",
    DB_OPERASIONAL: "1BFjIHX4Y3V9F-BqjpDrRZIFHNSJ21b-K",
    DB_ABSENSI: "1KbBfIfthyR4BzIK00ncigm_yAtg5LNxq",
  } as const;

  const TUKER_ROLE_FILE = path.resolve(__dirname, "data", "tuker_role.json");
  function loadLocalTukerRoles(): Record<string, string>[] {
    try {
      if (fs.existsSync(TUKER_ROLE_FILE)) {
        const raw = fs.readFileSync(TUKER_ROLE_FILE, "utf-8");
        return JSON.parse(raw);
      }
    } catch {
      // ignore
    }
    return [];
  }
  function saveLocalTukerRoles(roles: Record<string, string>[]) {
    try {
      const dir = path.dirname(TUKER_ROLE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(TUKER_ROLE_FILE, JSON.stringify(roles, null, 2), "utf-8");
    } catch {
      // ignore
    }
  }

  const sheetCache = new Map<string, { expiresAt: number; rows: Record<string, string>[] }>();
  const SHEET_CACHE_TTL_MS = 15_000;
  const folderCache = new Map<string, { expiresAt: number; files: { id: string; name: string }[] }>();
  const FOLDER_CACHE_TTL_MS = 30_000;

  function parseCsvText(txt: string): { headers: string[]; rows: Record<string, string>[] } {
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
    const rawHeaders = parseLine(lines[0]);
    const headers = rawHeaders.map((h) => h.trim().toUpperCase().replace(/\s+/g, "_"));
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
        if (collapsed && obj[collapsed] === undefined) {
          obj[collapsed] = val;
        }
      }
      if (hasVal) rows.push(obj);
    }
    return { headers, rows };
  }

  async function fetchSheetCsvRows(
    spreadsheetId: string,
    sheetName: string,
    requiredHeader: string,
    forceRefresh = false
  ): Promise<Record<string, string>[]> {
    const cacheKey = `${spreadsheetId}|${sheetName}`;
    const now = Date.now();
    const cached = sheetCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > now) {
      return cached.rows;
    }
    try {
      const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
      const res = await fetch(url, { method: "GET", redirect: "follow" });
      if (!res.ok) return [];
      const txt = await res.text();
      if (!txt || txt.trim().startsWith("<")) return [];
      const { headers, rows } = parseCsvText(txt);
      if (requiredHeader && !headers.includes(requiredHeader.toUpperCase())) {
        return [];
      }
      sheetCache.set(cacheKey, { expiresAt: now + SHEET_CACHE_TTL_MS, rows });
      return rows;
    } catch {
      return [];
    }
  }

  async function discoverSpreadsheetsInFolder(
    folderId: string,
    maxDepth = 3,
    forceRefresh = false
  ): Promise<{ id: string; name: string }[]> {
    if (!folderId) return [];
    const now = Date.now();
    const cached = folderCache.get(folderId);
    if (!forceRefresh && cached && cached.expiresAt > now) {
      return cached.files;
    }

    const found = new Map<string, string>();

    async function walk(fid: string, depth: number) {
      try {
        const res = await fetch(
          `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(fid)}`,
          { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15_000) }
        );
        if (!res.ok) return;
        const html = await res.text();
        const entryRe =
          /<div class="flip-entry" id="entry-([^"]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
        const subFolderIds: string[] = [];
        let m: RegExpExecArray | null;
        while ((m = entryRe.exec(html)) !== null) {
          const entryId = (m[1] || "").trim();
          const href = (m[2] || "").trim();
          const title = (m[3] || "").trim();
          if (href.includes("/drive/folders/")) {
            if (depth < maxDepth) {
              const fm = href.match(/\/folders\/([a-zA-Z0-9_-]+)/);
              subFolderIds.push(fm ? fm[1] : entryId);
            }
          } else if (href.includes("/spreadsheets/d/")) {
            const sm = href.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
            const sheetId = sm ? sm[1] : entryId;
            if (sheetId && !found.has(sheetId)) {
              found.set(sheetId, title);
            }
          }
        }
        if (subFolderIds.length > 0) {
          await Promise.all(subFolderIds.map((sfId) => walk(sfId, depth + 1)));
        }
      } catch {
        // Ignore individual subfolder failures
      }
    }

    await walk(folderId, 0);
    const files = Array.from(found.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    folderCache.set(folderId, { expiresAt: now + FOLDER_CACHE_TTL_MS, files });
    return files;
  }

  function filterFilesByDates(
    files: { id: string; name: string }[],
    dates: string[]
  ): { id: string; name: string }[] {
    if (!dates || dates.length === 0) return files;
    const ymSet = new Set(dates.map((d) => d.slice(0, 7).replace("-", "")).filter((ym) => /^\d{6}$/.test(ym)));
    if (ymSet.size === 0) return files;
    const filtered = files.filter((f) => {
      const m = f.name.match(/(20\d{4})/);
      return !m || ymSet.has(m[1]);
    });
    return filtered.length > 0 ? filtered : files;
  }

  async function fetchRowsFromFolderCandidates(
    folderId: string,
    candidateSheetNames: string[],
    requiredHeader: string,
    fallbackSheetId: string | undefined,
    dates: string[],
    forceRefresh = false
  ): Promise<Record<string, string>[]> {
    const discovered = await discoverSpreadsheetsInFolder(folderId, 3, forceRefresh);
    const targetFiles = filterFilesByDates(discovered, dates);
    if (targetFiles.length > 0) {
      const allParts = await Promise.all(
        targetFiles.map(async (f) => {
          for (const sheetName of candidateSheetNames) {
            const part = await fetchSheetCsvRows(f.id, sheetName, requiredHeader, forceRefresh);
            if (part.length > 0) return part;
          }
          return [];
        })
      );
      const merged = allParts.flat();
      if (merged.length > 0) return merged;
    }
    if (fallbackSheetId) {
      for (const sheetName of candidateSheetNames) {
        const part = await fetchSheetCsvRows(fallbackSheetId, sheetName, requiredHeader, forceRefresh);
        if (part.length > 0) return part;
      }
    }
    return [];
  }

  async function fetchRowsFromFolder(
    folderId: string,
    sheetName: string,
    requiredHeader: string,
    fallbackSheetId: string | undefined,
    dates: string[],
    forceRefresh = false
  ): Promise<Record<string, string>[]> {
    return fetchRowsFromFolderCandidates(folderId, [sheetName], requiredHeader, fallbackSheetId, dates, forceRefresh);
  }

  function parseCurrencyRp(val: string): number {
    const raw = String(val || "").trim();
    if (!raw) return 0;
    const cleaned = raw.replace(/rp/gi, "").replace(/\s+/g, "");
    if (/^-?\d{1,3}(?:[.,]\d{3})+$/.test(cleaned)) {
      const n = Number(cleaned.replace(/[.,]/g, ""));
      return Number.isNaN(n) ? 0 : n;
    }
    const digits = cleaned.replace(/[^\d-]/g, "");
    const n = Number(digits);
    return Number.isNaN(n) ? 0 : n;
  }

  function isAllowedDashboardRole(role: string): boolean {
    const norm = String(role || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    return norm === "KOORLAY" || norm === "KORLAY" || norm === "ADMINKANTOR" || norm === "ADMIN";
  }

  function normPool(val: string): string {
    const s = String(val || "").trim().toUpperCase();
    if (!s) return "";
    if (s === "BK" || s.includes("BUKATEJA")) return "BK";
    if (s === "BP" || s.includes("BULUPITU")) return "BP";
    return s;
  }

  function normDateStr(val: string): string {
    const s = String(val || "").trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const comp = s.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (comp) return `${comp[1]}-${comp[2]}-${comp[3]}`;
    const sl = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (sl) {
      const a = Number(sl[1]);
      const b = Number(sl[2]);
      // Google Sheets gviz CSV outputs M/D/YYYY unless day > 12
      if (a > 12) {
        return `${sl[3]}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`;
      }
      return `${sl[3]}-${String(a).padStart(2, "0")}-${String(b).padStart(2, "0")}`;
    }
    return "";
  }

  function normTime(val: string): string {
    const s = String(val || "").trim();
    const m = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
    if (!m) return "";
    let hh = Number(m[1]);
    const mm = m[2];
    const ap = (m[3] || "").toUpperCase();
    if (ap === "PM" && hh < 12) hh += 12;
    if (ap === "AM" && hh === 12) hh = 0;
    return `${String(hh).padStart(2, "0")}:${mm}`;
  }

  function parseMinutesFromText(val: string, maxReasonable = 480): number | null {
    const s = String(val || "").trim();
    if (!s || s === "-") return null;
    const mLead = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:menit|mnt|min|m)\b/i);
    if (mLead) {
      const n = parseFloat(mLead[1].replace(",", "."));
      return Number.isNaN(n) || n > maxReasonable ? null : n;
    }
    const mPure = s.match(/^(\d+(?:[.,]\d+)?)$/);
    if (mPure) {
      const n = parseFloat(mPure[1].replace(",", "."));
      return Number.isNaN(n) || n > maxReasonable ? null : n;
    }
    return null;
  }

  function extractDateFromId(idStr: string): string {
    const main = String(idStr || "").split("-GANTI-")[0] || "";
    const m = main.match(/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
  }

  function decodeLocPair(raw: string, k1: string, k2: string): Record<string, string> {
    const s = String(raw || "").trim();
    const out: Record<string, string> = { [k1]: "", [k2]: "" };
    if (!s) return out;
    if (s.includes("=")) {
      for (const part of s.split("|")) {
        const eqIdx = part.indexOf("=");
        if (eqIdx > 0) {
          const key = part.slice(0, eqIdx).trim().toUpperCase();
          const val = part.slice(eqIdx + 1).trim();
          if (key === k1 || key === k2) out[key] = val;
        }
      }
      return out;
    }
    out[k1] = s;
    out[k2] = s;
    return out;
  }

  function extractPpaSplit(rawIdPpa: string, ppaById: Record<string, string>) {
    const s = String(rawIdPpa || "").trim();
    if (!s || s === "-") {
      return { id_jompo: "", nama_jompo: "", id_pbg: "", nama_pbg: "" };
    }
    if (s.includes("JOMPO=") || s.includes("PBG=")) {
      const pair = decodeLocPair(s, "JOMPO", "PBG");
      return {
        id_jompo: pair.JOMPO,
        nama_jompo: pair.JOMPO ? ppaById[pair.JOMPO.toUpperCase()] || pair.JOMPO : "",
        id_pbg: pair.PBG,
        nama_pbg: pair.PBG ? ppaById[pair.PBG.toUpperCase()] || pair.PBG : "",
      };
    }
    const single = ppaById[s.toUpperCase()] || s;
    return { id_jompo: s, nama_jompo: single, id_pbg: s, nama_pbg: single };
  }

  function resolvePpaDisplay(rawIdPpa: string, ppaById: Record<string, string>): string {
    const s = String(rawIdPpa || "").trim();
    if (!s || s === "-") return s;
    if (s.includes("JOMPO=") || s.includes("PBG=")) {
      const sp = extractPpaSplit(s, ppaById);
      const parts: string[] = [];
      if (sp.nama_jompo) parts.push(`${sp.nama_jompo} (Jompo)`);
      if (sp.nama_pbg) parts.push(`${sp.nama_pbg} (Term. Pbg)`);
      return parts.length > 0 ? parts.join(" · ") : s;
    }
    return ppaById[s.toUpperCase()] || s;
  }

  function extractPptSplit(rawIdPpt: string, pptById: Record<string, string>) {
    const s = String(rawIdPpt || "").trim();
    if (!s || s === "-") {
      return { id_bp: "", nama_bp: "", id_bk: "", nama_bk: "" };
    }
    if (s.includes("BP=") || s.includes("BK=")) {
      const pair = decodeLocPair(s, "BP", "BK");
      return {
        id_bp: pair.BP,
        nama_bp: pair.BP ? pptById[pair.BP.toUpperCase()] || pair.BP : "",
        id_bk: pair.BK,
        nama_bk: pair.BK ? pptById[pair.BK.toUpperCase()] || pair.BK : "",
      };
    }
    const single = pptById[s.toUpperCase()] || s;
    return { id_bp: s, nama_bp: single, id_bk: s, nama_bk: single };
  }

  function resolvePptDisplay(rawIdPpt: string, pptById: Record<string, string>): string {
    const s = String(rawIdPpt || "").trim();
    if (!s || s === "-") return s;
    if (s.includes("BP=") || s.includes("BK=")) {
      const sp = extractPptSplit(s, pptById);
      const parts: string[] = [];
      if (sp.nama_bp) parts.push(`${sp.nama_bp} (Bulupitu)`);
      if (sp.nama_bk) parts.push(`${sp.nama_bk} (Bukateja)`);
      return parts.length > 0 ? parts.join(" · ") : s;
    }
    return pptById[s.toUpperCase()] || s;
  }

  function parseStationOfficersFromManifest(
    manifestRows: Array<{
      id_timer_shift1: string;
      id_timer_shift2: string;
      id_kasir_shift1: string;
      id_kasir_shift2: string;
      id_ppa_shift1: string;
      id_ppa_shift2: string;
      id_ppt_bulupitu?: string;
      id_ppt_bukateja?: string;
      id_ppt_shift1?: string;
      id_ppt_shift2?: string;
    }>
  ) {
    const out = {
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
    for (const r of manifestRows) {
      if (!out.timer_bp_s1 && !out.timer_bk_s1 && r.id_timer_shift1) {
        const tp1 = decodeLocPair(r.id_timer_shift1, "BP", "BK");
        out.timer_bp_s1 = tp1.BP;
        out.timer_bk_s1 = tp1.BK;
      }
      if (!out.timer_bp_s2 && !out.timer_bk_s2 && r.id_timer_shift2) {
        const tp2 = decodeLocPair(r.id_timer_shift2, "BP", "BK");
        out.timer_bp_s2 = tp2.BP;
        out.timer_bk_s2 = tp2.BK;
      }
      if (!out.kasir_bp_s1 && !out.kasir_bk_s1 && r.id_kasir_shift1) {
        const kp1 = decodeLocPair(r.id_kasir_shift1, "BP", "BK");
        out.kasir_bp_s1 = kp1.BP;
        out.kasir_bk_s1 = kp1.BK;
      }
      if (!out.kasir_bp_s2 && !out.kasir_bk_s2 && r.id_kasir_shift2) {
        const kp2 = decodeLocPair(r.id_kasir_shift2, "BP", "BK");
        out.kasir_bp_s2 = kp2.BP;
        out.kasir_bk_s2 = kp2.BK;
      }
      if (!out.ppa_jompo_s1 && !out.ppa_pbg_s1 && r.id_ppa_shift1) {
        const pp1 = decodeLocPair(r.id_ppa_shift1, "JOMPO", "PBG");
        out.ppa_jompo_s1 = pp1.JOMPO;
        out.ppa_pbg_s1 = pp1.PBG;
      }
      if (!out.ppa_jompo_s2 && !out.ppa_pbg_s2 && r.id_ppa_shift2) {
        const pp2 = decodeLocPair(r.id_ppa_shift2, "JOMPO", "PBG");
        out.ppa_jompo_s2 = pp2.JOMPO;
        out.ppa_pbg_s2 = pp2.PBG;
      }
      if (!out.ppt_bp_s1 && !out.ppt_bp_s2 && r.id_ppt_bulupitu) {
        const bpPair = decodeLocPair(r.id_ppt_bulupitu, "S1", "S2");
        out.ppt_bp_s1 = bpPair.S1;
        out.ppt_bp_s2 = bpPair.S2;
      }
      if (!out.ppt_bk_s1 && !out.ppt_bk_s2 && r.id_ppt_bukateja) {
        const bkPair = decodeLocPair(r.id_ppt_bukateja, "S1", "S2");
        out.ppt_bk_s1 = bkPair.S1;
        out.ppt_bk_s2 = bkPair.S2;
      }
      if (!out.ppt_bp_s1 && !out.ppt_bk_s1 && r.id_ppt_shift1) {
        const ppt1 = decodeLocPair(r.id_ppt_shift1, "BP", "BK");
        out.ppt_bp_s1 = ppt1.BP;
        out.ppt_bk_s1 = ppt1.BK;
      }
      if (!out.ppt_bp_s2 && !out.ppt_bk_s2 && r.id_ppt_shift2) {
        const ppt2 = decodeLocPair(r.id_ppt_shift2, "BP", "BK");
        out.ppt_bp_s2 = ppt2.BP;
        out.ppt_bk_s2 = ppt2.BK;
      }
    }
    return out;
  }

  // Server-side direct Google Sheets supplement for DETAIL_*, DATA_PRAMUJASA, DATA_PPA, DATA_TIMER, MASTER_*
  app.get("/api/sheets-supplement", async (req, res) => {
    try {
      const rawDates = typeof req.query.dates === "string" ? req.query.dates : "";
      const singleTanggal = typeof req.query.tanggal === "string" ? req.query.tanggal : "";
      const dateSet = new Set<string>();
      if (singleTanggal.trim()) {
        const cleanSingle = singleTanggal.trim().slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(cleanSingle)) dateSet.add(cleanSingle);
      } else if (rawDates.trim()) {
        for (const part of rawDates.split(",")) {
          const clean = part.trim().slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) dateSet.add(clean);
        }
      }
      const dates = Array.from(dateSet).sort().slice(-31);

      const pramujasaFiles = await discoverSpreadsheetsInFolder(FOLDER_IDS.PRAMUJASA, 2);

      const [
        masterHalteRows,
        masterRitRows,
        masterJadwalRows,
        masterPramudiRows,
        masterPramujasaRows,
        masterTimerRows,
        masterPpaRows,
        masterKasirRows,
        masterPptRows,
        masterPptAltRows,
        userLoginRows,
        operasionalRows,
        pramujasaRows,
        kasirRows,
        ppaRows,
        timerRows,
        pptRows,
        detailPptRows,
        lostFoundRows,
        absensiRows,
        tukerRoleRows,
      ] = await Promise.all([
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_HALTE", "ID_HALTE"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_RIT", "ID_RIT"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_JADWAL", "ID_JADWAL"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PRAMUDI", "ID_PRAMUDI"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PRAMUJASA", "ID_PRAMUJASA"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PETUGAS_TIMER", "ID_TIMER"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PETUGAS_PPA", "ID_PPA"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_KASIR", "ID_KASIR"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PETUGAS_PPT", "ID_PPT"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PPT", "ID_PPT"),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "USER_LOGIN", "USERNAME"),
        fetchRowsFromFolderCandidates(FOLDER_IDS.DB_OPERASIONAL, ["DATA_OPERASIONAL"], "ID_PERJALANAN", SHEET_IDS.DB_OPERASIONAL, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.PRAMUJASA, ["DATA_PRAMUJASA", "DB_PRAMUJASA", "PRAMUJASA"], "ID_PERJALANAN", SHEET_IDS.DB_PRAMUJASA, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.KASIR, ["DATA_KASIR", "DB_KASIR", "KASIR"], "ID_PERJALANAN", SHEET_IDS.DB_KASIR, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.PPA, ["DATA_PPA", "DB_PPA", "PPA"], "ID_PERJALANAN", SHEET_IDS.DB_PPA, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.TIMER, ["DATA_TIMER", "DB_TIMER", "TIMER"], "ID_PERJALANAN", SHEET_IDS.DB_TIMER, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.PPT, ["DATA_PPT", "DB_PPT", "PPT"], "ID_PPT_TRANSAKSI", undefined, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.PPT, ["DETAIL_PPT"], "ID_DETAIL", undefined, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.LOST_FOUND, ["DB_LOSTFOUND", "DATA_LOST_FOUND", "DB_LOST_FOUND", "LOST_FOUND", "LOSTFOUND"], "ID_BARANG", undefined, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.DB_ABSENSI, ["DAFTAR_HADIR", "DB_ABSENSI", "ABSENSI"], "ID_ABSEN", undefined, dates),
        fetchRowsFromFolderCandidates(FOLDER_IDS.DB_OPERASIONAL, ["DATA_TUKER_ROLE", "TUKER_ROLE", "TUKAR_ROLE"], "NO_TRANSAKSI", undefined, dates),
      ]);

      const detailDatesSet = new Set<string>(dates);
      if (detailDatesSet.size === 0) {
        const collectDateFromRows = (rows: Record<string, string>[]) => {
          for (const r of rows) {
            const d1 = normDateStr(r.TANGGAL_OPERASIONAL || r.TANGGAL || "");
            const d2 = extractDateFromId((r.ID_PERJALANAN || "").trim().toUpperCase());
            const d = d1 || d2;
            if (/^\d{4}-\d{2}-\d{2}$/.test(d)) detailDatesSet.add(d);
          }
        };
        collectDateFromRows(operasionalRows);
        collectDateFromRows(pramujasaRows);
        collectDateFromRows(kasirRows);
        collectDateFromRows(ppaRows);
        collectDateFromRows(timerRows);
        collectDateFromRows(pptRows);
        collectDateFromRows(detailPptRows);
      }
      const detailDates = Array.from(detailDatesSet).sort().slice(-31);

      const detailSheetsRows = await Promise.all(
        detailDates.map(async (dt) => {
          const ym = dt.slice(0, 7).replace("-", "");
          const detailSheet = `DETAIL_${dt.replace(/-/g, "")}`;
          const matchedFiles = pramujasaFiles.filter((f) => f.name.includes(ym));
          const candidates = matchedFiles.length > 0 ? matchedFiles : pramujasaFiles;
          if (candidates.length > 0) {
            const parts = await Promise.all(
              candidates.map((f) => fetchSheetCsvRows(f.id, detailSheet, "ID_DETAIL"))
            );
            const flat = parts.flat();
            if (flat.length > 0) return flat;
          }
          return fetchSheetCsvRows(SHEET_IDS.DB_PRAMUJASA, detailSheet, "ID_DETAIL");
        })
      );

      const buildIdx = (rows: Record<string, string>[], idKey: string, nameKey: string) => {
        const m: Record<string, string> = {};
        for (const r of rows) {
          const id = (r[idKey] || "").trim().toUpperCase();
          const nm = (r[nameKey] || "").trim();
          if (id && nm) m[id] = nm;
        }
        return m;
      };
      const pramudiById = buildIdx(masterPramudiRows, "ID_PRAMUDI", "NAMA_PRAMUDI");
      const pramujasaById = buildIdx(masterPramujasaRows, "ID_PRAMUJASA", "NAMA_PRAMUJASA");
      const timerById = buildIdx(masterTimerRows, "ID_TIMER", "NAMA_TIMER");
      const ppaById = buildIdx(masterPpaRows, "ID_PPA", "NAMA_PPA");
      const kasirById = buildIdx(masterKasirRows, "ID_KASIR", "NAMA_KASIR");
      const pptById: Record<string, string> = {
        ...pramujasaById,
        ...ppaById,
        ...timerById,
        ...buildIdx(masterPptAltRows, "ID_PPT", "NAMA_PPT"),
        ...buildIdx(masterPptRows, "ID_PPT", "NAMA_PPT"),
      };
      for (const u of userLoginRows) {
        const uRole = (u.ROLE || "").trim().toUpperCase();
        if (uRole.includes("PPT")) {
          const uid = (u.USERNAME || "").trim().toUpperCase();
          const unm = (u.NAMA || u.USERNAME || "").trim();
          if (uid && unm && !pptById[uid]) pptById[uid] = unm;
        }
      }
      for (const r of pptRows) {
        const pid = (r.ID_PPT || "").trim().toUpperCase();
        const pnm = (r.PETUGAS_PPT || r.NAMA_PPT || r.CREATED_BY || "").trim();
        if (pid && pnm && !pptById[pid]) pptById[pid] = pnm;
      }

      const masterPetugasList = (rows: Record<string, string>[], idKey: string, nameKey: string, roleLabel: string) =>
        rows
          .filter((r) => (r[idKey] || r[nameKey] || "").trim() !== "")
          .map((r) => ({
            id: (r[idKey] || r[nameKey] || "").trim(),
            nama: (r[nameKey] || r[idKey] || "").trim(),
            status: (r.STATUS || "AKTIF").trim().toUpperCase(),
            awal_operasional: normPool(r.AWAL_OPERASIONAL || r.AWAL_OPERSIONAL || ""),
            role_label: roleLabel,
          }));

      const operasionalByTrip: Record<string, {
        id_perjalanan: string;
        id_manifest: string;
        tanggal_operasional: string;
        id_koridor: string;
        id_armada: string;
        id_rit: string;
        pola_operasional: string;
        jam_berangkat: string;
        pramudi: string;
        nama_pramudi: string;
        pramujasa: string;
        timer: string;
        kasir: string;
        ppa: string;
        ppt: string;
        status_perjalanan: string;
        keterangan: string;
      }> = {};
      const dataOperasionalList: Array<{
        id_perjalanan: string;
        id_manifest: string;
        tanggal_operasional: string;
        id_koridor: string;
        id_jadwal: string;
        id_armada: string;
        id_rit: string;
        id_rit_harian: string;
        pola_operasional: string;
        jam_berangkat: string;
        id_pramudi: string;
        nama_pramudi: string;
        id_pramujasa: string;
        nama_pramujasa: string;
        id_timer: string;
        nama_timer: string;
        id_kasir: string;
        nama_kasir: string;
        id_ppa: string;
        nama_ppa: string;
        id_ppt: string;
        nama_ppt: string;
        id_ppt_bulupitu: string;
        id_ppt_bukateja: string;
        id_ppt_bp: string;
        nama_ppt_bp: string;
        id_ppt_bk: string;
        nama_ppt_bk: string;
        status_perjalanan: string;
        keterangan: string;
      }> = [];
      const opByBaseId = new Map<string, typeof operasionalByTrip[string]>();
      const opByDateArmRit = new Map<string, typeof operasionalByTrip[string]>();
      const opByArmRit = new Map<string, typeof operasionalByTrip[string]>();
      const seenOpIds = new Set<string>();

      for (const op of operasionalRows) {
        const idP = (op.ID_PERJALANAN || "").trim().toUpperCase();
        if (!idP || idP === "ID_PERJALANAN" || seenOpIds.has(idP)) continue;
        seenOpIds.add(idP);
        const dt = extractDateFromId(idP) || normDateStr(op.TANGGAL_OPERASIONAL || op.TANGGAL || "");
        if (dateSet.size > 0 && dt && !dateSet.has(dt)) continue;
        const mainIdOp = idP.split("-GANTI-")[0] || idP;
        const mArmOp = mainIdOp.match(/^KOR\d+-([A-Z0-9]+?)R\d+/);
        const mRitOp = mainIdOp.match(/(R\d+)/);
        const armOp = (op.ID_ARMADA || op.NO_LAMBUNG || op.ARMADA || (mArmOp ? mArmOp[1] : "") || "-").trim().toUpperCase();
        const ritOp = (op.ID_RIT || op.RIT || (mRitOp ? mRitOp[1] : "") || "-").trim().toUpperCase();
        const korOp = (op.ID_KORIDOR || "KOR01").trim().toUpperCase();
        const rawPr = (op.ID_PRAMUDI || op.PRAMUDI || "").trim();
        const rawPj = (op.ID_PRAMUJASA || op.PRAMUJASA || "").trim();
        const rawTm = (op.ID_TIMER || op.TIMER || "").trim();
        const rawKs = (op.ID_KASIR || op.KASIR || "").trim();
        const rawPp = (op.ID_PPA || op.PPA || "").trim();
        const rawPptBp = (op.ID_PPT_BULUPITU || "").trim();
        const rawPptBk = (op.ID_PPT_BUKATEJA || "").trim();
        const rawPptCombined =
          (op.ID_PPT || op.PPT || "").trim() ||
          (rawPptBp || rawPptBk ? `BP=${rawPptBp}|BK=${rawPptBk}` : "");
        const pptSplit =
          rawPptBp || rawPptBk
            ? {
                id_bp: rawPptBp,
                nama_bp: rawPptBp ? pptById[rawPptBp.toUpperCase()] || rawPptBp : "",
                id_bk: rawPptBk,
                nama_bk: rawPptBk ? pptById[rawPptBk.toUpperCase()] || rawPptBk : "",
              }
            : extractPptSplit(rawPptCombined, pptById);
        const namaPr = pramudiById[rawPr.toUpperCase()] || rawPr;
        const namaPj = pramujasaById[rawPj.toUpperCase()] || rawPj;
        const namaTm = timerById[rawTm.toUpperCase()] || rawTm;
        const namaKs = kasirById[rawKs.toUpperCase()] || rawKs;
        const namaPp = resolvePpaDisplay(rawPp, ppaById);
        const namaPpt = resolvePptDisplay(rawPptCombined, pptById);
        const jamBrg = normTime(op.JAM_BERANGKAT || "") || (op.JAM_BERANGKAT || "").trim();
        const idManifest = (op.ID_MANIFEST || "").trim();
        const polaOp = (op.POLA_OPERASIONAL || "").trim().toUpperCase();
        const statusOp = (op.STATUS_PERJALANAN || "TERJADWAL").trim().toUpperCase();
        const ketOp = (op.KETERANGAN || "").trim();

        const summaryObj = {
          id_perjalanan: idP,
          id_manifest: idManifest,
          tanggal_operasional: dt,
          id_koridor: korOp,
          id_armada: armOp,
          id_rit: ritOp,
          pola_operasional: polaOp,
          jam_berangkat: jamBrg,
          pramudi: namaPr,
          nama_pramudi: namaPr,
          pramujasa: namaPj,
          timer: namaTm,
          kasir: namaKs,
          ppa: namaPp,
          ppt: namaPpt,
          status_perjalanan: statusOp,
          keterangan: ketOp,
        };
        operasionalByTrip[idP] = summaryObj;
        if (mainIdOp && !opByBaseId.has(mainIdOp)) opByBaseId.set(mainIdOp, summaryObj);
        if (dt && armOp !== "-" && ritOp !== "-") {
          opByDateArmRit.set(`${dt}|${armOp}|${ritOp}`, summaryObj);
        }
        if (armOp !== "-" && ritOp !== "-") {
          opByArmRit.set(`${armOp}|${ritOp}`, summaryObj);
        }
        dataOperasionalList.push({
          id_perjalanan: idP,
          id_manifest: idManifest,
          tanggal_operasional: dt,
          id_koridor: korOp,
          id_jadwal: (op.ID_JADWAL || "").trim().toUpperCase(),
          id_armada: armOp,
          id_rit: ritOp,
          id_rit_harian: (op.ID_RIT_HARIAN || "").trim(),
          pola_operasional: polaOp,
          jam_berangkat: jamBrg,
          id_pramudi: rawPr,
          nama_pramudi: namaPr,
          id_pramujasa: rawPj,
          nama_pramujasa: namaPj,
          id_timer: rawTm,
          nama_timer: namaTm,
          id_kasir: rawKs,
          nama_kasir: namaKs,
          id_ppa: rawPp,
          nama_ppa: namaPp,
          id_ppt: rawPptCombined,
          nama_ppt: namaPpt,
          id_ppt_bulupitu: pptSplit.id_bp,
          id_ppt_bukateja: pptSplit.id_bk,
          id_ppt_bp: pptSplit.id_bp,
          nama_ppt_bp: pptSplit.nama_bp,
          id_ppt_bk: pptSplit.id_bk,
          nama_ppt_bk: pptSplit.nama_bk,
          status_perjalanan: statusOp,
          keterangan: ketOp,
        });
      }

      const halteNameById: Record<string, string> = {};
      const masterHalte: { id_halte: string; nama_halte: string }[] = [];
      for (const mh of masterHalteRows) {
        const idHl = (mh.ID_HALTE || "").trim().toUpperCase();
        const nmHl = (mh.NAMA_HALTE || "").trim();
        if (idHl && nmHl) {
          halteNameById[idHl] = nmHl;
          masterHalte.push({ id_halte: idHl, nama_halte: nmHl });
        }
      }

      const cats = ["UMUM", "PELAJAR", "BURUH", "LANSIA", "VETERAN", "DISABILITAS"] as const;
      const detailByTrip: Record<string, unknown[]> = {};
      const seenDetailIds = new Set<string>();

      for (const sheetRows of detailSheetsRows) {
        for (const r of sheetRows) {
          const idDetail = (r.ID_DETAIL || "").trim();
          if (!idDetail || idDetail.toUpperCase() === "ID_DETAIL") continue;
          if (seenDetailIds.has(idDetail)) continue;
          seenDetailIds.add(idDetail);

          const idPerjalanan = (r.ID_PERJALANAN || "").trim().toUpperCase();
          if (!idPerjalanan) continue;

          const idHalte = (r.ID_HALTE || r.ID_LOKASI || "").trim().toUpperCase();
          const namaHalte = (r.NAMA_HALTE || "").trim() || halteNameById[idHalte] || idHalte || "Halte";

          const tunaiKat: Record<string, number> = {};
          const nontunaiKat: Record<string, number> = {};
          const totalKat: Record<string, number> = {};
          for (const c of cats) {
            const tVal = Number(r[`TUNAI_${c}`] || 0) + Number(r[`MANUAL_${c}`] || 0);
            const ntVal = Number(r[`NONTUNAI_${c}`] || r[`NON_TUNAI_${c}`] || 0);
            tunaiKat[c] = Number.isNaN(tVal) ? 0 : tVal;
            nontunaiKat[c] = Number.isNaN(ntVal) ? 0 : ntVal;
            totalKat[c] = tunaiKat[c] + nontunaiKat[c];
          }
          const turun = Number(r.TOTAL_TURUN || r.TURUN || 0) || 0;

          if (!detailByTrip[idPerjalanan]) detailByTrip[idPerjalanan] = [];
          detailByTrip[idPerjalanan].push({
            id_halte: idHalte,
            halte: namaHalte,
            nama_halte: namaHalte,
            umum: totalKat.UMUM,
            pelajar: totalKat.PELAJAR,
            buruh: totalKat.BURUH,
            lansia: totalKat.LANSIA,
            veteran: totalKat.VETERAN,
            disabilitas: totalKat.DISABILITAS,
            turun,
            tunai_kat: tunaiKat,
            nontunai_kat: nontunaiKat,
          });
        }
      }

      const pramujasaByTrip: Record<string, {
        pramujasa: string;
        jam_tiba: string;
        pnp_naik: number;
        pnp_turun: number;
        tunai: number;
        nontunai: number;
        manual: number;
        ppt: number;
      }> = {};
      for (const r of pramujasaRows) {
        const idP = (r.ID_PERJALANAN || "").trim().toUpperCase();
        if (!idP || idP === "ID_PERJALANAN") continue;
        if (dateSet.size > 0) {
          const dt = normDateStr(r.TANGGAL || r.TANGGAL_OPERASIONAL || r.CREATED_AT || "") || extractDateFromId(idP);
          if (dt && !dateSet.has(dt)) continue;
        }
        const prev = pramujasaByTrip[idP] || {
          pramujasa: "",
          jam_tiba: "",
          pnp_naik: 0,
          pnp_turun: 0,
          tunai: 0,
          nontunai: 0,
          manual: 0,
          ppt: 0,
        };
        const pjName = (r.ID_PRAMUJASA || r.PRAMUJASA || r.CREATED_BY || "").trim();
        const jt = normTime(r.JAM_TIBA || "");
        pramujasaByTrip[idP] = {
          pramujasa: pjName && pjName !== "-" ? pjName : prev.pramujasa,
          jam_tiba: jt || prev.jam_tiba,
          pnp_naik: prev.pnp_naik + (Number(r.TOTAL_PNP_NAIK || 0) || 0),
          pnp_turun: prev.pnp_turun + (Number(r.TOTAL_PNP_TURUN || 0) || 0),
          tunai: prev.tunai + (Number(r.TOTAL_TUNAI || 0) || 0),
          nontunai: prev.nontunai + (Number(r.TOTAL_NON_TUNAI || r.TOTAL_NONTUNAI || 0) || 0),
          manual: prev.manual + (Number(r.TOTAL_MANUAL || 0) || 0),
          ppt: prev.ppt + (Number(r.TOTAL_PNP_PPT || r.TOTAL_PPT || 0) || 0),
        };
      }

      const kasirByTrip: Record<string, {
        kasir: string;
        pnp: number;
        pendapatan: number;
        ppt: number;
        tunai_kat: Record<string, number>;
        nontunai_kat: Record<string, number>;
        manual_kat: Record<string, number>;
        qris_kat: Record<string, number>;
        tap_kat: Record<string, number>;
        si_anteng_kat: Record<string, number>;
      }> = {};
      for (const r of kasirRows) {
        const idP = (r.ID_PERJALANAN || "").trim().toUpperCase();
        if (!idP || idP === "ID_PERJALANAN") continue;
        if (dateSet.size > 0) {
          const dt = normDateStr(r.TANGGAL || r.TANGGAL_OPERASIONAL || r.CREATED_AT || "") || extractDateFromId(idP);
          if (dt && !dateSet.has(dt)) continue;
        }
        if (!kasirByTrip[idP]) {
          kasirByTrip[idP] = {
            kasir: "",
            pnp: 0,
            pendapatan: 0,
            ppt: 0,
            tunai_kat: { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 },
            nontunai_kat: { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 },
            manual_kat: { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 },
            qris_kat: { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 },
            tap_kat: { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 },
            si_anteng_kat: { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 },
          };
        }
        const entry = kasirByTrip[idP];
        const ksName = (r.PETUGAS_KASIR || r.CREATED_BY || r.UPDATED_BY || "").trim();
        if (ksName && ksName !== "-") entry.kasir = ksName;
        entry.pnp += Number(r.TOTAL_PENUMPANG || 0) || 0;
        entry.pendapatan += parseCurrencyRp(r.TOTAL_PENDAPATAN_RP || r.TOTAL_PENDAPATAN || "");
        let rowPpt = Number(r.TOTAL_PPT_PNP || 0) || 0;
        for (const c of cats) {
          entry.tunai_kat[c] += Number(r[`TUNAI_${c}`] || 0) || 0;
          const qrisVal = Number(r[`QRIS_${c}`] || 0) || 0;
          const tapVal = Number(r[`TAP_${c}`] || r[`TAPPING_${c}`] || 0) || 0;
          const siaVal = Number(r[`SI_ANTENG_${c}`] || 0) || 0;
          entry.qris_kat[c] += qrisVal;
          entry.tap_kat[c] += tapVal;
          entry.si_anteng_kat[c] += siaVal;
          const legacyNt = r[`NONTUNAI_${c}`] || r[`NON_TUNAI_${c}`] || r[`NONTUNAI__${c}`];
          const splitNt = qrisVal + tapVal + siaVal;
          entry.nontunai_kat[c] += legacyNt !== undefined && legacyNt !== "" ? (Number(legacyNt) || 0) : splitNt;
          entry.manual_kat[c] += Number(r[`MANUAL_${c}`] || 0) || 0;
          if (!r.TOTAL_PPT_PNP) {
            rowPpt += Number(r[`PPT_${c}`] || 0) || 0;
          }
        }
        entry.ppt += rowPpt;
      }

      const timerByTrip: Record<string, {
        jadwal_berangkat: string;
        jam_berangkat_aktual: string;
        jam_tiba_aktual: string;
      }> = {};
      for (const r of timerRows) {
        const idP = (r.ID_PERJALANAN || "").trim().toUpperCase();
        if (!idP || idP === "ID_PERJALANAN") continue;
        if (dateSet.size > 0) {
          const dt = normDateStr(r.TANGGAL || r.TANGGAL_OPERASIONAL || "") || extractDateFromId(idP);
          if (dt && !dateSet.has(dt)) continue;
        }
        const prev = timerByTrip[idP] || {
          jadwal_berangkat: "",
          jam_berangkat_aktual: "",
          jam_tiba_aktual: "",
        };
        timerByTrip[idP] = {
          jadwal_berangkat: prev.jadwal_berangkat || normTime(r.JADWAL_BERANGKAT || r.JAM_JADWAL || ""),
          jam_berangkat_aktual: prev.jam_berangkat_aktual || normTime(r.JAM_BERANGKAT_AKTUAL || r.JAM_AKTUAL || ""),
          jam_tiba_aktual: prev.jam_tiba_aktual || normTime(r.JAM_TIBA_AKTUAL || ""),
        };
      }

      const jadwalMap = new Map<string, string>();
      for (const j of masterJadwalRows) {
        const arm = (j.ID_ARMADA || j.ARMADA || "").trim().toUpperCase();
        const rit = (j.ID_RIT || j.RIT || "").trim().toUpperCase();
        const jb = normTime(j.JAM_BERANGKAT || "");
        if (arm && rit && jb) jadwalMap.set(`${arm}|${rit}`, jb);
      }

      const masterRit = masterRitRows.map((m) => {
        const arm = (m.KODE_BUS || m.ARMADA || m.NO_LAMBUNG || "").trim().toUpperCase();
        const rit = (m.RIT || "").trim().toUpperCase();
        const rawArah = (m.ARAH || "").trim().toUpperCase();
        const termAwal = (m.TERMINAL_AWAL || (rawArah === "BP-BK" ? "BULUPITU" : "BUKATEJA")).trim().toUpperCase();
        const termAkhir = (m.TERMINAL_AKHIR || (termAwal === "BULUPITU" ? "BUKATEJA" : "BULUPITU")).trim().toUpperCase();
        return {
          tanggal: "",
          koridor: (m.ID_KORIDOR || "KOR01").trim().toUpperCase(),
          armada: arm,
          rit,
          pramudi: "",
          pramujasa: "",
          terminal_awal: termAwal,
          terminal_akhir: termAkhir,
          arah: `${termAwal} - ${termAkhir}`,
          jam_berangkat: jadwalMap.get(`${arm}|${rit}`) || "",
        };
      });

      const dataPpa = [];
      for (const r of ppaRows) {
        const idP = (r.ID_PERJALANAN || "").trim().toUpperCase();
        if (!idP || idP === "ID_PERJALANAN") continue;
        const ketRaw = (r.KETERANGAN || "").trim();
        if (ketRaw.toUpperCase().includes("BARIS CONTOH FORMAT") || idP.includes("CONTOH")) continue;
        const tgl = normDateStr(r.TANGGAL_OPERASIONAL || r.TANGGAL || "") || extractDateFromId(idP);
        if (dateSet.size > 0 && tgl && !dateSet.has(tgl)) continue;
        const mainId = idP.split("-GANTI-")[0] || idP;
        const mArm = mainId.match(/^KOR\d+-([A-Z0-9]+?)R\d+/);
        const mRit = mainId.match(/(R\d+)/);
        const arm = (r.NO_LAMBUNG || r.ID_ARMADA || r.ARMADA || (mArm ? mArm[1] : "") || "-").trim().toUpperCase();
        const rit = (r.RIT || r.ID_RIT || (mRit ? mRit[1] : "") || "-").trim().toUpperCase();
        const pos = (r.POS || r.LOKASI_POS_PPA || r.POS_PPA || "").trim();
        const rawArah = (r.ARAH || "").trim().toUpperCase();
        const arahFromPos =
          rawArah === "BP" || pos.includes("BP_BK")
            ? "BULUPITU - BUKATEJA"
            : rawArah === "BK" || pos.includes("BK_BP")
              ? "BUKATEJA - BULUPITU"
              : rawArah;
        const rawPrPpa = (r.PRAMUDI || r.NAMA_PRAMUDI || "").trim();
        const opMatch =
          operasionalByTrip[idP] ||
          opByBaseId.get(mainId) ||
          (tgl ? opByDateArmRit.get(`${tgl}|${arm}|${rit}`) : undefined) ||
          opByArmRit.get(`${arm}|${rit}`);
        const opPramudi = opMatch?.pramudi && opMatch.pramudi !== "-" ? opMatch.pramudi : "";
        const ppaPramudi = pramudiById[rawPrPpa.toUpperCase()] || rawPrPpa;
        const waktuMenitVal =
          parseMinutesFromText(r.WAKTU_TEMPUH_MENIT || r.WAKTU_TEMPUH_KE_POS || r.WAKTU_TEMPUH || r.WAKTU_TEMPUH_POS || "", 300) ??
          parseMinutesFromText(r.WAKTU_TEMPUH_TEKS || "", 300);
        dataPpa.push({
          id_perjalanan: idP,
          tanggal: tgl,
          koridor: (r.KORIDOR || "KOR01").trim().toUpperCase(),
          armada: arm,
          rit,
          pramudi: opPramudi || (ppaPramudi && ppaPramudi !== "-" ? ppaPramudi : "-"),
          arah: arahFromPos,
          pos_ppa: pos || "-",
          jam_tiba_pos: normTime(r.JAM_TIBA_POS || r.JAM_TIBA || "") || "-",
          waktu_tempuh_pos: waktuMenitVal,
          headway_pos: parseMinutesFromText(r.HEADWAY_MENIT || r.HEADWAY_POS || r.HEADWAY || "", 240),
          keterangan: ketRaw,
        });
      }

      const emptyKat = (): Record<string, number> => ({
        UMUM: 0,
        PELAJAR: 0,
        BURUH: 0,
        LANSIA: 0,
        VETERAN: 0,
        DISABILITAS: 0,
      });
      const detailPptByTrans = new Map<
        string,
        {
          tunai_kat: Record<string, number>;
          qris_kat: Record<string, number>;
          tap_kat: Record<string, number>;
          si_anteng_kat: Record<string, number>;
        }
      >();
      for (const r of detailPptRows) {
        const idDet = (r.ID_DETAIL || "").trim();
        if (!idDet || idDet.toUpperCase() === "ID_DETAIL") continue;
        const idTrans = (r.ID_PPT_TRANSAKSI || "").trim().toUpperCase();
        if (idTrans) {
          const acc = detailPptByTrans.get(idTrans) || {
            tunai_kat: emptyKat(),
            qris_kat: emptyKat(),
            tap_kat: emptyKat(),
            si_anteng_kat: emptyKat(),
          };
          for (const c of cats) {
            acc.tunai_kat[c] += Number(r[`TUNAI_${c}`] || 0) || 0;
            acc.qris_kat[c] += Number(r[`QRIS_${c}`] || 0) || 0;
            acc.tap_kat[c] += Number(r[`TAP_${c}`] || r[`TAPPING_${c}`] || 0) || 0;
            acc.si_anteng_kat[c] += Number(r[`SI_ANTENG_${c}`] || 0) || 0;
          }
          detailPptByTrans.set(idTrans, acc);
        }
      }

      const pptByTrip: Record<string, { ppt: string; pnp: number; pendapatan: number }> = {};
      const dataPpt: Array<{
        id_ppt_transaksi: string;
        id_perjalanan: string;
        tanggal: string;
        shift: string;
        id_ppt: string;
        nama_ppt: string;
        id_lokasi: string;
        nama_halte: string;
        halte: string;
        petugas_ppt: string;
        total_tunai: number;
        total_qris: number;
        total_tapping: number;
        total_si_anteng: number;
        total_non_tunai: number;
        total_penumpang: number;
        total_pendapatan: number;
        total_pendapatan_rp: number;
        tunai_kat?: Record<string, number>;
        qris_kat?: Record<string, number>;
        tap_kat?: Record<string, number>;
        si_anteng_kat?: Record<string, number>;
      }> = [];
      for (const r of pptRows) {
        const idTrans = (r.ID_PPT_TRANSAKSI || r.ID_TRANSAKSI || "").trim();
        if (!idTrans || idTrans.toUpperCase() === "ID_PPT_TRANSAKSI") continue;
        const idP = (r.ID_PERJALANAN || "").trim().toUpperCase();
        const tglPpt = normDateStr(r.TANGGAL || r.TANGGAL_OPERASIONAL || r.CREATED_AT || "") || (idP ? extractDateFromId(idP) : "");
        if (dateSet.size > 0 && tglPpt && !dateSet.has(tglPpt)) continue;
        const idPptVal = (r.ID_PPT || r.PETUGAS_PPT || r.CREATED_BY || "").trim();
        const ptName = (r.NAMA_PPT || r.PETUGAS_PPT || idPptVal || "").trim();
        const ptResolved = pptById[idPptVal.toUpperCase()] || pptById[ptName.toUpperCase()] || ptName;
        const totTunai = Number(r.TOTAL_TUNAI || 0) || 0;
        const totQris = Number(r.TOTAL_QRIS || 0) || 0;
        const totTap = Number(r.TOTAL_TAPPING || r.TOTAL_TAP || 0) || 0;
        const totSia = Number(r.TOTAL_SI_ANTENG || 0) || 0;
        const totNonTunai = Number(r.TOTAL_NON_TUNAI || r.TOTAL_NONTUNAI || totQris + totTap + totSia || 0) || 0;
        const totPnp = Number(r.TOTAL_PENUMPANG || r.TOTAL_PNP_PPT || r.TOTAL_PNP || totTunai + totNonTunai || 0) || 0;
        const totRev = parseCurrencyRp(r.TOTAL_PENDAPATAN_RP || r.TOTAL_PENDAPATAN || "");
        const detKat = detailPptByTrans.get(idTrans.toUpperCase());
        const namaHalte = (r.NAMA_HALTE || r.HALTE || r.ID_HALTE || r.LOKASI || "").trim();
        dataPpt.push({
          id_ppt_transaksi: idTrans,
          id_perjalanan: idP,
          tanggal: tglPpt,
          shift: (r.SHIFT || "").trim().toUpperCase(),
          id_ppt: idPptVal,
          nama_ppt: ptResolved,
          id_lokasi: (r.ID_LOKASI || r.ID_HALTE || "").trim().toUpperCase(),
          nama_halte: namaHalte,
          halte: namaHalte,
          petugas_ppt: ptResolved,
          total_tunai: totTunai,
          total_qris: totQris,
          total_tapping: totTap,
          total_si_anteng: totSia,
          total_non_tunai: totNonTunai,
          total_penumpang: totPnp,
          total_pendapatan: totRev,
          total_pendapatan_rp: totRev,
          ...(detKat
            ? {
                tunai_kat: detKat.tunai_kat,
                qris_kat: detKat.qris_kat,
                tap_kat: detKat.tap_kat,
                si_anteng_kat: detKat.si_anteng_kat,
              }
            : {}),
        });
        if (idP) {
          const prev = pptByTrip[idP] || { ppt: "", pnp: 0, pendapatan: 0 };
          pptByTrip[idP] = {
            ppt: ptResolved && ptResolved !== "-" ? ptResolved : prev.ppt,
            pnp: prev.pnp + totPnp,
            pendapatan: prev.pendapatan + totRev,
          };
        }
      }
      for (const r of detailPptRows) {
        const idDet = (r.ID_DETAIL || "").trim();
        if (!idDet || idDet.toUpperCase() === "ID_DETAIL") continue;
        const idP = (r.ID_PERJALANAN || "").trim().toUpperCase();
        if (!idP) continue;
        const tglDet = normDateStr(r.TANGGAL || r.TANGGAL_OPERASIONAL || r.CREATED_AT || "") || extractDateFromId(idP);
        if (dateSet.size > 0 && tglDet && !dateSet.has(tglDet)) continue;
        let detPnp = Number(r.TOTAL_PENUMPANG || r.TOTAL_PNP || 0) || 0;
        if (detPnp === 0) {
          for (const c of cats) {
            detPnp +=
              (Number(r[`TUNAI_${c}`] || 0) || 0) +
              (Number(r[`NONTUNAI_${c}`] || r[`NON_TUNAI_${c}`] || 0) || 0) +
              (Number(r[`QRIS_${c}`] || 0) || 0) +
              (Number(r[`TAP_${c}`] || r[`TAPPING_${c}`] || 0) || 0) +
              (Number(r[`MANUAL_${c}`] || 0) || 0) +
              (Number(r[`PPT_${c}`] || 0) || 0);
          }
        }
        const ptName = (r.PETUGAS_PPT || r.NAMA_PPT || r.ID_PPT || r.CREATED_BY || "").trim();
        const ptResolved = pptById[ptName.toUpperCase()] || ptName;
        if (!pptByTrip[idP] && (detPnp > 0 || ptResolved)) {
          pptByTrip[idP] = {
            ppt: ptResolved,
            pnp: detPnp,
            pendapatan: parseCurrencyRp(r.TOTAL_PENDAPATAN_RP || r.TOTAL_PENDAPATAN || ""),
          };
        }
      }

      const lostFoundItems = [];
      for (const r of lostFoundRows) {
        const idBarang = (r.ID_BARANG || r.ID_LOST_FOUND || "").trim();
        if (!idBarang || idBarang.toUpperCase() === "ID_BARANG") continue;
        const tglLf = normDateStr(r.TANGGAL || r.CREATED_AT || "");
        if (dateSet.size > 0 && tglLf && !dateSet.has(tglLf)) continue;
        lostFoundItems.push({
          id_barang: idBarang,
          tanggal: tglLf,
          jam: normTime(r.JAM || r.WAKTU || ""),
          armada: (r.ID_ARMADA || r.ARMADA || r.NO_LAMBUNG || "").trim().toUpperCase(),
          rit: (r.RIT || "").trim().toUpperCase(),
          nama_barang: (r.NAMA_BARANG || r.NMA_BARANG || r.BARANG || r.DESKRIPSI || "").trim(),
          kategori: (r.KATEGORI || "").trim(),
          ditemukan_oleh: (r.DITEMUKAN_OLEH || r.PELAPOR || r.PENERIMA || r.CREATED_BY || "").trim(),
          status: (r.STATUS || r.STATUS_BARANG || "DITEMUKAN").trim(),
        });
      }

      const absensiItems = [];
      for (const r of absensiRows) {
        const idAbsen = (r.ID_ABSEN || r.ID_ABEN || "").trim();
        if (!idAbsen || idAbsen.toUpperCase() === "ID_ABSEN") continue;
        const tglAbs = normDateStr(r.TANGGAL || r.CREATED_AT || "");
        if (dateSet.size > 0 && tglAbs && !dateSet.has(tglAbs)) continue;
        absensiItems.push({
          id_absen: idAbsen,
          tanggal: tglAbs,
          jam: normTime(r.JAM || r.WAKTU || ""),
          id_petugas: (r.ID_PETUGAS || r.USERNAME || "").trim().toUpperCase(),
          nama_petugas: (r.NAMA_PETUGAS || r.NAMA || "").trim(),
          role: (r.ROLE || r.JABATAN || "").trim().toUpperCase(),
          status_kehadiran: (r.STATUS_KEHADIRAN || r.STATUS || "HADIR").trim().toUpperCase(),
          keterangan: (r.KETERANGAN || "").trim(),
        });
      }

      const localRoles = loadLocalTukerRoles();
      const tukerRoleMap = new Map<string, Record<string, string>>();
      for (const r of tukerRoleRows) {
        const noTrx = (r.NO_TRANSAKSI || r.ID_TRANSAKSI || "").trim().toUpperCase();
        if (!noTrx || noTrx === "NO_TRANSAKSI") continue;
        const tglP = normDateStr(r.TANGGAL_PENGAJUAN || r.TANGGAL || "");
        tukerRoleMap.set(noTrx, {
          no_transaksi: noTrx,
          tanggal_pengajuan: tglP,
          pihak1_nama: (r.PIHAK1_NAMA || r.PIHAK_1_NAMA || r.PEMOHON || "").trim(),
          pihak1_jabatan: (r.PIHAK1_JABATAN || r.PIHAK_1_JABATAN || r.JABATAN_PEMOHON || "").trim(),
          pihak2_nama: (r.PIHAK2_NAMA || r.PIHAK_2_NAMA || r.PENGGANTI || "").trim(),
          pihak2_jabatan: (r.PIHAK2_JABATAN || r.PIHAK_2_JABATAN || r.JABATAN_PENGGANTI || "").trim(),
          jenis_penukaran: (r.JENIS_PENUKARAN || r.JENIS || "TUKAR SHIFT").trim().toUpperCase(),
          tgl_asal: normDateStr(r.TGL_ASAL || r.TANGGAL_ASAL || ""),
          waktu_asal: (r.WAKTU_ASAL || "").trim(),
          lambung_asal: (r.LAMBUNG_ASAL || "").trim().toUpperCase(),
          tgl_pengganti: normDateStr(r.TGL_PENGGANTI || r.TANGGAL_PENGGANTI || ""),
          waktu_pengganti: (r.WAKTU_PENGGANTI || "").trim(),
          lambung_pengganti: (r.LAMBUNG_PENGGANTI || "").trim().toUpperCase(),
          alasan: (r.ALASAN || r.KETERANGAN || "").trim(),
          status_persetujuan: (r.STATUS_PERSETUJUAN || r.STATUS || "DIAJUKAN").trim().toUpperCase(),
        });
      }
      for (const lr of localRoles) {
        const noTrx = String(lr.no_transaksi || "").trim().toUpperCase();
        if (noTrx) tukerRoleMap.set(noTrx, lr);
      }
      const dataTukerRole = Array.from(tukerRoleMap.values());

      res.json({
        status: "success",
        master_halte: masterHalte,
        master_rit: masterRit,
        master_petugas: {
          pramujasa: masterPetugasList(masterPramujasaRows, "ID_PRAMUJASA", "NAMA_PRAMUJASA", "Pramujasa"),
          timer: masterPetugasList(masterTimerRows, "ID_TIMER", "NAMA_TIMER", "Timer"),
          ppa: masterPetugasList(masterPpaRows, "ID_PPA", "NAMA_PPA", "PPA"),
        },
        data_operasional: dataOperasionalList,
        operasional_by_trip: operasionalByTrip,
        detail_by_trip: detailByTrip,
        pramujasa_by_trip: pramujasaByTrip,
        kasir_by_trip: kasirByTrip,
        timer_by_trip: timerByTrip,
        ppt_by_trip: pptByTrip,
        data_ppt: dataPpt,
        data_ppa: dataPpa,
        lost_found: lostFoundItems,
        absensi: { items: absensiItems },
        data_tuker_role: dataTukerRole,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat data spreadsheet.";
      res.status(500).json({ status: "error", message });
    }
  });

  app.get("/api/perubahan-tugas", (_req, res) => {
    try {
      const roles = loadLocalTukerRoles();
      res.json({ status: "success", data: roles });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat data perubahan tugas.";
      res.status(500).json({ status: "error", message });
    }
  });

  app.post("/api/perubahan-tugas", (req, res) => {
    try {
      const payload = req.body || {};
      const noTrx = String(payload.no_transaksi || "").trim().toUpperCase();
      if (!noTrx) {
        res.status(400).json({ status: "error", message: "no_transaksi wajib diisi." });
        return;
      }
      const existing = loadLocalTukerRoles();
      const updated = [payload, ...existing.filter((r) => String(r.no_transaksi || "").trim().toUpperCase() !== noTrx)];
      saveLocalTukerRoles(updated);
      res.json({ status: "success", message: "Pengajuan perubahan tugas berhasil disimpan.", data: payload });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menyimpan pengajuan perubahan tugas.";
      res.status(500).json({ status: "error", message });
    }
  });

  app.post("/api/auth-login", async (req, res) => {
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "").trim();
    if (!username || !password) {
      res.status(400).json({ status: "error", message: "Username dan password wajib diisi." });
      return;
    }
    try {
      const users = await fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "USER_LOGIN", "USERNAME", true);
      for (const u of users) {
        const rowUser = (u.USERNAME || "").trim();
        const rowPass = (u.PASSWORD || "").trim();
        const rowStatus = (u.STATUS || "").trim().toUpperCase();
        if (rowUser.toLowerCase() === username.toLowerCase()) {
          if (rowStatus && ["NONAKTIF", "INACTIVE", "0", "FALSE"].includes(rowStatus)) {
            res.status(403).json({ status: "error", message: "Akun tidak aktif. Hubungi admin." });
            return;
          }
          if (rowPass !== password) {
            res.status(401).json({ status: "error", message: "Password salah." });
            return;
          }
          const role = (u.ROLE || "").trim().toUpperCase();
          if (!isAllowedDashboardRole(role)) {
            res.status(403).json({
              status: "error",
              message: "Akses ditolak. Hanya akun KOORLAY atau ADMIN_KANTOR yang berhak mengakses Dashboard Teman Anteng.",
            });
            return;
          }
          res.json({
            status: "success",
            user: {
              username: rowUser,
              nama: (u.NAMA || rowUser).trim(),
              role,
            },
          });
          return;
        }
      }
      res.status(401).json({ status: "error", message: "Username tidak ditemukan di USER_LOGIN." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memverifikasi login.";
      res.status(500).json({ status: "error", message });
    }
  });

  app.get("/api/manifest-data", async (req, res) => {
    try {
      const filterTanggal = normDateStr(typeof req.query.tanggal === "string" ? req.query.tanggal : "");
      const forceRefresh = req.query.refresh === "1";

      const [
        rawArmada,
        rawJadwal,
        rawRit,
        rawPramudi,
        rawPramujasa,
        rawTimer,
        rawPpa,
        rawKasir,
        rawPpt,
        rawPptAlt,
        rawUserLogin,
        rawPptTrans,
        rawAdminKantor,
        rawKoorlay,
        rawManifest,
        rawOperasional,
      ] = await Promise.all([
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_ARMADA", "ID_ARMADA", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_JADWAL", "ID_JADWAL", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_RIT", "ID_RIT", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PRAMUDI", "ID_PRAMUDI", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PRAMUJASA", "ID_PRAMUJASA", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PETUGAS_TIMER", "ID_TIMER", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PETUGAS_PPA", "ID_PPA", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_KASIR", "ID_KASIR", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PETUGAS_PPT", "ID_PPT", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_PPT", "ID_PPT", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "USER_LOGIN", "USERNAME", forceRefresh),
        fetchRowsFromFolderCandidates(FOLDER_IDS.PPT, ["DATA_PPT", "DB_PPT", "PPT"], "ID_PPT_TRANSAKSI", undefined, filterTanggal ? [filterTanggal] : [], forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_ADMIN_KANTOR", "ID_ADMIN_KANTOR", forceRefresh),
        fetchSheetCsvRows(SHEET_IDS.MASTER_DB, "MASTER_KOORLAY", "ID_KOORLAY", forceRefresh),
        fetchRowsFromFolderCandidates(FOLDER_IDS.DB_OPERASIONAL, ["DATA_MANIFEST"], "ID_MANIFEST", SHEET_IDS.DB_OPERASIONAL, filterTanggal ? [filterTanggal] : [], forceRefresh),
        fetchRowsFromFolderCandidates(FOLDER_IDS.DB_OPERASIONAL, ["DATA_OPERASIONAL"], "ID_PERJALANAN", SHEET_IDS.DB_OPERASIONAL, filterTanggal ? [filterTanggal] : [], forceRefresh),
      ]);

      const fmtList = (rows: Record<string, string>[], idKey: string, nameKey: string, roleLabel?: string) =>
        rows
          .filter((r) => (r[idKey] || r[nameKey] || "").trim() !== "")
          .map((r) => ({
            id: (r[idKey] || r[nameKey] || "").trim(),
            nama: (r[nameKey] || r[idKey] || "").trim(),
            status: (r.STATUS || "AKTIF").trim().toUpperCase(),
            awal_operasional: normPool(r.AWAL_OPERASIONAL || r.AWAL_OPERSIONAL || ""),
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

      const pptMap = new Map<string, { id: string; nama: string; status: string; awal_operasional?: string; role_label?: string }>();
      const addPptOpt = (rawId: string, rawNama: string, rawStatus = "AKTIF", awalOp = "", roleLabel = "PPT") => {
        const id = rawId.trim();
        const nama = (rawNama || rawId).trim();
        if (!id) return;
        const k = id.toUpperCase();
        if (!pptMap.has(k)) {
          pptMap.set(k, {
            id,
            nama,
            status: rawStatus.trim().toUpperCase() || "AKTIF",
            ...(awalOp ? { awal_operasional: awalOp } : {}),
            role_label: roleLabel,
          });
        }
      };
      // PPT = seluruh Pramujasa, PPA, dan Timer (+ master PPT eksplisit bila ada)
      for (const item of pramujasa) addPptOpt(item.id, item.nama, item.status, item.awal_operasional || "", "Pramujasa");
      for (const item of ppa) addPptOpt(item.id, item.nama, item.status, item.awal_operasional || "", "PPA");
      for (const item of timer) addPptOpt(item.id, item.nama, item.status, item.awal_operasional || "", "Timer");
      for (const item of fmtList(rawPpt, "ID_PPT", "NAMA_PPT", "PPT")) addPptOpt(item.id, item.nama, item.status, item.awal_operasional || "", "PPT");
      for (const item of fmtList(rawPptAlt, "ID_PPT", "NAMA_PPT", "PPT")) addPptOpt(item.id, item.nama, item.status, item.awal_operasional || "", "PPT");
      for (const u of rawUserLogin) {
        if ((u.ROLE || "").toUpperCase().includes("PPT")) {
          addPptOpt(u.USERNAME || "", u.NAMA || u.USERNAME || "", u.STATUS || "AKTIF", "", "PPT");
        }
      }
      for (const pt of rawPptTrans) {
        const pid = (pt.ID_PPT || pt.PETUGAS_PPT || pt.CREATED_BY || "").trim();
        const pnm = (pt.NAMA_PPT || pt.PETUGAS_PPT || pid).trim();
        if (pid) addPptOpt(pid, pnm, "AKTIF", "", "PPT");
      }

      const prIdx = toIdx(pramudi);
      const pjIdx = toIdx(pramujasa);
      const tmIdx = toIdx(timer);
      const ppIdx = toIdx(ppa);
      const ksIdx = toIdx(kasir);

      const seenManifestIds = new Set<string>();
      const manifestRows = rawManifest
        .filter((r) => {
          const idM = (r.ID_MANIFEST || "").trim();
          if (!idM || idM.toUpperCase() === "ID_MANIFEST" || seenManifestIds.has(idM.toUpperCase())) return false;
          seenManifestIds.add(idM.toUpperCase());
          return true;
        })
        .map((r) => ({
          id_manifest: (r.ID_MANIFEST || "").trim(),
          tanggal_operasional: extractDateFromId(r.ID_MANIFEST || "") || normDateStr(r.TANGGAL_OPERASIONAL || ""),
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
          created_at: (r.CREATED_AT || "").trim(),
          update_at: (r.UPDATE_AT || "").trim(),
          created_by: (r.CREATED_BY || "").trim(),
          update_by: (r.UPDATE_BY || "").trim(),
          keterangan: (r.KETERANGAN || "").trim(),
        }))
        .filter((r) => !filterTanggal || r.tanggal_operasional === filterTanggal);

      for (const mr of manifestRows) {
        const bpPair = decodeLocPair(mr.id_ppt_bulupitu || "", "S1", "S2");
        const bkPair = decodeLocPair(mr.id_ppt_bukateja || "", "S1", "S2");
        const s1 = decodeLocPair(mr.id_ppt_shift1 || "", "BP", "BK");
        const s2 = decodeLocPair(mr.id_ppt_shift2 || "", "BP", "BK");
        for (const cand of [bpPair.S1, bpPair.S2, bkPair.S1, bkPair.S2, s1.BP, s1.BK, s2.BP, s2.BK]) {
          if (cand) addPptOpt(cand, cand);
        }
      }

      const ppt = Array.from(pptMap.values());
      const pptIdx = toIdx(ppt);

      const ritTerminals = new Map<string, { terminal_awal: string; terminal_akhir: string }>();
      for (const rm of rawRit) {
        const rArm = (rm.KODE_BUS || rm.ARMADA || rm.NO_LAMBUNG || rm.ID_ARMADA || "").trim().toUpperCase();
        const rRit = (rm.RIT || rm.ID_RIT || "").trim().toUpperCase();
        if (!rArm || !rRit) continue;
        const arah = (rm.ARAH || "").trim().toUpperCase();
        const termAwal = (
          rm.TERMINAL_AWAL ||
          (arah === "BP-BK" || arah === "BP_BK" ? "BULUPITU" : arah === "BK-BP" || arah === "BK_BP" ? "BUKATEJA" : "")
        ).trim().toUpperCase();
        const termAkhir = (
          rm.TERMINAL_AKHIR ||
          (termAwal === "BULUPITU" ? "BUKATEJA" : termAwal === "BUKATEJA" ? "BULUPITU" : "")
        ).trim().toUpperCase();
        if (termAwal) {
          ritTerminals.set(`${rArm}|${rRit}`, { terminal_awal: termAwal, terminal_akhir: termAkhir });
        }
      }

      const resolveTerm = (arm: string, rit: string) => {
        const hit = ritTerminals.get(`${arm}|${rit}`);
        if (hit) return hit;
        const armNum = parseInt(arm.replace(/\D/g, ""), 10) || 1;
        const ritNum = parseInt(rit.replace(/\D/g, ""), 10) || 1;
        const isOdd = ritNum % 2 === 1;
        const termAwal = armNum >= 8 && armNum <= 14 ? (isOdd ? "BULUPITU" : "BUKATEJA") : (isOdd ? "BUKATEJA" : "BULUPITU");
        return { terminal_awal: termAwal, terminal_akhir: termAwal === "BULUPITU" ? "BUKATEJA" : "BULUPITU" };
      };

      const seenOpIdsManifest = new Set<string>();
      const operasionalRows = rawOperasional
        .filter((r) => {
          const idP = (r.ID_PERJALANAN || "").trim().toUpperCase();
          if (!idP || idP === "ID_PERJALANAN" || seenOpIdsManifest.has(idP)) return false;
          seenOpIdsManifest.add(idP);
          return true;
        })
        .map((r) => {
          const opArm = (r.ID_ARMADA || "").trim().toUpperCase();
          const opRit = (r.ID_RIT || "").trim().toUpperCase();
          const term = resolveTerm(opArm, opRit);
          const idPr = (r.ID_PRAMUDI || "").trim();
          const idPj = (r.ID_PRAMUJASA || "").trim();
          const idTm = (r.ID_TIMER || "").trim();
          const idKs = (r.ID_KASIR || "").trim();
          const idPp = (r.ID_PPA || "").trim();
          const idPptBp = (r.ID_PPT_BULUPITU || "").trim();
          const idPptBk = (r.ID_PPT_BUKATEJA || "").trim();
          const idPpt =
            (r.ID_PPT || r.PPT || "").trim() ||
            (idPptBp || idPptBk ? `BP=${idPptBp}|BK=${idPptBk}` : "");
          const ppaSplit = extractPpaSplit(idPp, ppIdx);
          const pptSplit =
            idPptBp || idPptBk
              ? {
                  id_bp: idPptBp,
                  nama_bp: idPptBp ? pptIdx[idPptBp.toUpperCase()] || idPptBp : "",
                  id_bk: idPptBk,
                  nama_bk: idPptBk ? pptIdx[idPptBk.toUpperCase()] || idPptBk : "",
                }
              : extractPptSplit(idPpt, pptIdx);
          return {
            id_perjalanan: (r.ID_PERJALANAN || "").trim().toUpperCase(),
            id_manifest: (r.ID_MANIFEST || "").trim(),
            tanggal_operasional: extractDateFromId(r.ID_PERJALANAN || "") || normDateStr(r.TANGGAL_OPERASIONAL || ""),
            id_koridor: (r.ID_KORIDOR || "KOR01").trim().toUpperCase(),
            id_jadwal: (r.ID_JADWAL || "").trim().toUpperCase(),
            id_armada: opArm,
            id_rit: opRit,
            id_rit_harian: (r.ID_RIT_HARIAN || "").trim(),
            pola_operasional: (r.POLA_OPERASIONAL || "").trim().toUpperCase(),
            terminal_awal: term.terminal_awal,
            terminal_akhir: term.terminal_akhir,
            jam_berangkat: normTime(r.JAM_BERANGKAT || "") || (r.JAM_BERANGKAT || "").trim(),
            id_pramudi: idPr,
            nama_pramudi: prIdx[idPr.toUpperCase()] || idPr,
            id_pramujasa: idPj,
            nama_pramujasa: pjIdx[idPj.toUpperCase()] || idPj,
            id_timer: idTm,
            nama_timer: tmIdx[idTm.toUpperCase()] || idTm,
            id_kasir: idKs,
            nama_kasir: ksIdx[idKs.toUpperCase()] || idKs,
            id_ppa: idPp,
            nama_ppa: resolvePpaDisplay(idPp, ppIdx),
            id_ppa_jompo: ppaSplit.id_jompo,
            nama_ppa_jompo: ppaSplit.nama_jompo,
            id_ppa_purbalingga: ppaSplit.id_pbg,
            nama_ppa_purbalingga: ppaSplit.nama_pbg,
            id_ppt: idPpt,
            nama_ppt: resolvePptDisplay(idPpt, pptIdx),
            id_ppt_bulupitu: pptSplit.id_bp,
            id_ppt_bukateja: pptSplit.id_bk,
            id_ppt_bp: pptSplit.id_bp,
            nama_ppt_bp: pptSplit.nama_bp,
            id_ppt_bk: pptSplit.id_bk,
            nama_ppt_bk: pptSplit.nama_bk,
            status_perjalanan: (r.STATUS_PERJALANAN || "TERJADWAL").trim().toUpperCase(),
            keterangan: (r.KETERANGAN || "").trim(),
            created_at: (r.CREATED_AT || "").trim(),
            created_by: (r.CREATED_BY || "").trim(),
            updated_at: (r.UPDATED_AT || "").trim(),
            updated_by: (r.UPDATED_BY || "").trim(),
            status_ai: (r.STATUS_AI || "").trim(),
          };
        })
        .filter((r) => !filterTanggal || r.tanggal_operasional === filterTanggal);

      res.json({
        status: "success",
        data: {
          tanggal: filterTanggal,
          station_officers: parseStationOfficersFromManifest(manifestRows),
          masters: {
            armada: rawArmada
              .filter((r) => (r.ID_ARMADA || "").trim() !== "")
              .map((r) => ({
                id_armada: (r.ID_ARMADA || "").trim().toUpperCase(),
                nopol: (r.NOPOL || "").trim(),
                awal_operasional: (r.AWAL_OPERASIONAL || "").trim().toUpperCase(),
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
                jam_berangkat: normTime(r.JAM_BERANGKAT || "") || (r.JAM_BERANGKAT || "").trim(),
                shift: (r.SHIFT || "SHIFT_1").trim().toUpperCase(),
                status: (r.STATUS || "AKTIF").trim().toUpperCase(),
                no_rit_harian: (r.NO_RIT_HARIAN || "").trim(),
              })),
            rit: rawRit,
            pramudi,
            pramujasa,
            timer,
            ppa,
            kasir,
            ppt,
            admin_kantor: adminKantor,
            koorlay,
          },
          manifest_rows: manifestRows,
          operasional_rows: operasionalRows,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat data manifest.";
      res.status(500).json({ status: "error", message });
    }
  });


  app.get("/api/gas-script/:kind", (req, res) => {
    const kind = String(req.params.kind || "").toLowerCase();
    const isOp = kind === "operasional";
    const fileName = isOp ? "OperasionalCode.gs" : "Code.gs";
    const filePath = path.resolve(__dirname, "gas", fileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ status: "error", message: `File ${fileName} tidak ditemukan.` });
      return;
    }
    const content = fs.readFileSync(filePath, "utf8");
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    }
    res.send(content);
  });

  // Server-side Gemini AI management analysis endpoint
  app.post("/api/ai/analyze", async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        status: "error",
        message: "GEMINI_API_KEY belum tersedia di konfigurasi server.",
      });
      return;
    }

    const { prompt } = req.body as { prompt?: string };
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      res.status(400).json({
        status: "error",
        message: "Prompt analisa wajib diisi.",
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const candidateModels = ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-4-hydrogen"];
      let lastErr: unknown = null;
      let aiText = "";

      for (const m of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: m,
            contents: prompt.trim(),
            config: {
              systemInstruction:
                "Anda adalah analis senior manajemen transportasi publik BRT TransJateng (KOR01 Purwokerto - Purbalingga). Berikan analisis tajam berbasis data, ringkas, terstruktur, dan langsung dapat ditindaklanjuti dalam Bahasa Indonesia profesional.",
            },
          });
          if (response && response.text) {
            aiText = response.text;
            break;
          }
        } catch (e) {
          lastErr = e;
        }
      }

      if (!aiText && lastErr) {
        throw lastErr;
      }

      res.json({
        status: "success",
        analysis: aiText || "Tidak ada hasil analisa yang dikembalikan.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memproses analisa Gemini AI.";
      const is503 = /503|unavailable|high demand/i.test(message);
      res.status(is503 ? 503 : 500).json({
        status: "error",
        message: is503
          ? "Model AI sedang sibuk (503 Service Unavailable). Silakan klik tombol 'Analisa dengan Gemini AI' sekali lagi dalam beberapa detik."
          : message,
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Dashboard Teman Anteng server listening on port ${PORT}`);
  });
}

startServer();
