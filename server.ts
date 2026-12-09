import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === "production";

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/guidelines/parse-pdf", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            "GEMINI_API_KEY is not configured in Settings > Secrets. Add an API key to parse custom PDF guidelines.",
        });
        return;
      }

      const { pdfBase64, fileName } = req.body as {
        pdfBase64?: string;
        fileName?: string;
      };

      if (!pdfBase64 || typeof pdfBase64 !== "string") {
        res.status(400).json({ error: "Missing PDF payload." });
        return;
      }

      const cleanedBase64 = pdfBase64.replace(
        /^data:application\/pdf;base64,/,
        ""
      );

      if (cleanedBase64.length > 20 * 1024 * 1024) {
        res.status(413).json({
          error: "PDF file is too large. Please upload a PDF smaller than 15 MB.",
        });
        return;
      }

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
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: "application/pdf",
                data: cleanedBase64,
              },
            },
            {
              text:
                "Analyze this brand guidelines PDF and extract exact logo customization constraints for a 1:1 square logo customizer. " +
                "Map typography constraints to allowedFonts (pick from: 'Plus Jakarta Sans', 'DM Sans', 'Manrope', 'Outfit' — prefer those closest to the PDF's sans-serif rules, plus capture rawFontNames found in the PDF). " +
                "Extract allowedTextColors as valid 6-digit hex codes with human labels (at least 1 approved hex color, default corporate colors if light/dark variants exist). " +
                "Map allowedBackgrounds from: 'transparent', 'white', 'soft-slate', 'uratex-blue', 'deep-navy'. " +
                "Map allowedPlacements from: 'bottom-tagline', 'top-kicker', 'cobrand-lockup'. " +
                "Map allowedTextCases from: 'uppercase', 'titlecase'. " +
                "Set maxTextLength (between 12 and 40), minSafeMarginRatio (between 0.08 and 0.16), minContrastRatio (between 3.0 and 7.0, default 4.5), and requireRegisteredMark (boolean). " +
                "Also return 3 to 5 concise extractedRules items summarizing the PDF's actual logo, color, typography, clear-space, and prohibited-use rules.",
            },
          ],
        },
        config: {
          systemInstruction:
            "You are a brand identity compliance parser. Return strictly valid JSON adhering to the schema. Never invent rules absent from the PDF when concrete values exist in the document.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              brandName: { type: Type.STRING },
              documentTitle: { type: Type.STRING },
              rawFontNames: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              allowedFonts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              allowedTextColors: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    hex: { type: Type.STRING },
                    label: { type: Type.STRING },
                  },
                  required: ["hex", "label"],
                },
              },
              allowedBackgrounds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              allowedPlacements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              allowedTextCases: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              maxTextLength: { type: Type.INTEGER },
              minSafeMarginRatio: { type: Type.NUMBER },
              minContrastRatio: { type: Type.NUMBER },
              requireRegisteredMark: { type: Type.BOOLEAN },
              extractedRules: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    title: { type: Type.STRING },
                    summary: { type: Type.STRING },
                  },
                  required: ["code", "title", "summary"],
                },
              },
            },
            required: [
              "brandName",
              "documentTitle",
              "allowedFonts",
              "allowedTextColors",
              "allowedBackgrounds",
              "allowedPlacements",
              "allowedTextCases",
              "maxTextLength",
              "minSafeMarginRatio",
              "minContrastRatio",
              "requireRegisteredMark",
              "extractedRules",
            ],
          },
        },
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({
          error: "Model returned an empty response while parsing the PDF.",
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        ...parsed,
        sourceFileName: fileName || "brand-guidelines.pdf",
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to analyze PDF guidelines.";
      res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Uratex Brand Studio server running on http://0.0.0.0:${PORT}`);
  });
}

createServer();
