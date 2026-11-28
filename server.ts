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
    const target = typeof req.query.target === "string" ? req.query.target : "";
    if (!target || !isAllowedGasUrl(target)) {
      res.status(400).json({
        status: "error",
        message: "URL Google Apps Script tidak valid. Gunakan endpoint HTTPS script.google.com.",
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
        headers: {
          Accept: "application/json",
        },
      });

      const rawText = await upstream.text();
      try {
        const parsed = JSON.parse(rawText);
        res.status(upstream.ok ? 200 : upstream.status).json(parsed);
      } catch {
        res.status(502).json({
          status: "error",
          message: "Respon dari Google Apps Script bukan JSON yang valid.",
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

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt.trim(),
        config: {
          systemInstruction:
            "Anda adalah analis senior manajemen transportasi publik BRT TransJateng (KOR01 Purwokerto - Purbalingga). Berikan analisis tajam berbasis data, ringkas, terstruktur, dan langsung dapat ditindaklanjuti dalam Bahasa Indonesia profesional.",
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      res.json({
        status: "success",
        analysis: response.text ?? "Tidak ada hasil analisa yang dikembalikan.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memproses analisa Gemini AI.";
      res.status(500).json({
        status: "error",
        message,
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
