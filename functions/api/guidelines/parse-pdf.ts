import { GoogleGenAI, Type } from "@google/genai";

interface CloudflareEnv {
  GEMINI_API_KEY?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: CloudflareEnv;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestPost(
  context: PagesFunctionContext
): Promise<Response> {
  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return jsonResponse(
        {
          error:
            "GEMINI_API_KEY is not configured in Cloudflare Pages environment variables.",
        },
        503
      );
    }

    const body = (await context.request.json()) as {
      pdfBase64?: string;
      fileName?: string;
    };

    if (!body.pdfBase64 || typeof body.pdfBase64 !== "string") {
      return jsonResponse({ error: "Missing PDF payload." }, 400);
    }

    const cleanedBase64 = body.pdfBase64.replace(
      /^data:application\/pdf;base64,/,
      ""
    );

    if (cleanedBase64.length > 20 * 1024 * 1024) {
      return jsonResponse(
        {
          error:
            "PDF file is too large. Please upload a PDF smaller than 15 MB.",
        },
        413
      );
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
      return jsonResponse(
        { error: "Model returned an empty response while parsing the PDF." },
        502
      );
    }

    const parsed = JSON.parse(rawText);
    return jsonResponse({
      ...parsed,
      sourceFileName: body.fileName || "brand-guidelines.pdf",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze PDF guidelines.";
    return jsonResponse({ error: message }, 500);
  }
}
