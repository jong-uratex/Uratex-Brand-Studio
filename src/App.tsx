import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { ArtboardPreview } from "./components/ArtboardPreview";
import { BrandGuidelinesPanel } from "./components/BrandGuidelinesPanel";
import { ExportMatrixPanel } from "./components/ExportMatrixPanel";
import {
  TourTarget,
  WalkthroughGuidePanel,
} from "./components/WalkthroughGuidePanel";
import {
  ApprovedFontFamily,
  CanvasBackground,
  ExportFormat,
  LogoConfig,
  PdfGuidelineProfile,
  StudioBackdrop,
  TextPlacement,
} from "./types/brand";
import {
  ALL_APPROVED_FONTS,
  BACKGROUND_OPTIONS,
  conformConfigToGuidelineProfile,
  DEFAULT_URATEX_GUIDELINE_PROFILE,
  evaluateBrandCompliance,
  EXPORT_FORMATS,
  getApprovedTextSwatches,
  getDefaultTextColorForBackground,
  getFormatLabel,
  LOGO_VARIANTS,
  sanitizeParsedPdfProfile,
  SQUARE_SIZE_PRESETS,
  SUGGESTED_TAGLINES,
} from "./utils/brandGuidelines";
import {
  exportLogoAsset,
  formatBytes,
  triggerBlobDownload,
} from "./utils/assetExporter";
import { buildSelfContainedUratexSvg } from "./utils/uratexLogoSvg";

type ActiveTab = "studio" | "guide" | "guidelines" | "matrix";

const TOUR_SEQUENCE: {
  id: TourTarget;
  stepLabel: string;
  title: string;
  description: string;
}[] = [
  {
    id: "policy",
    stepLabel: "Step 1 of 5",
    title: "Policy & PDF Upload",
    description:
      "Click Load PDF to extract brand rules from a guidelines PDF, or continue with the active Uratex Corporate Standard.",
  },
  {
    id: "format",
    stepLabel: "Step 2 of 5",
    title: "Format & 1:1 Square Size",
    description:
      "Pick PNG, SVG, JPG, WEBP, GIF, or Favicon (.ico) and choose a preset or custom square pixel size.",
  },
  {
    id: "text",
    stepLabel: "Step 3 of 5",
    title: "Custom Text & Clear-Space Guides",
    description:
      "Type a tagline or click a preset, pick placement and approved ink, and inspect safe margins with the Guides toggle.",
  },
  {
    id: "logo",
    stepLabel: "Step 4 of 5",
    title: "Logo Treatment & Surface",
    description:
      "Switch between Official Uratex Logo variants and select Transparent, White, Soft Canvas, Uratex Blue, or Deep Navy.",
  },
  {
    id: "export",
    stepLabel: "Step 5 of 5",
    title: "Validate & Export",
    description:
      "Ensure the validation bar shows Export Ready, preview Format Output if needed, and download your 1:1 asset.",
  },
];

const DEFAULT_CONFIG: LogoConfig = {
  variant: "primary-oval",
  background: "transparent",
  size: 512,
  format: "png",
  customText: "",
  textPlacement: "bottom-tagline",
  textColor: "#004A99",
  textCase: "uppercase",
  textScale: 0.95,
  fontFamily: "Plus Jakarta Sans",
  showRegisteredMark: true,
  safeMarginRatio: 0.1,
  customMasterDataUrl: null,
  customMasterName: null,
};

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Unable to read PDF file."));
    };
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("studio");
  const [config, setConfig] = useState<LogoConfig>(DEFAULT_CONFIG);
  const [guidelineProfile, setGuidelineProfile] = useState<PdfGuidelineProfile>(
    DEFAULT_URATEX_GUIDELINE_PROFILE
  );
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isParsingPdf, setIsParsingPdf] = useState<boolean>(false);
  const [pdfParseError, setPdfParseError] = useState<string | null>(null);

  const [backdrop, setBackdrop] = useState<StudioBackdrop>("checker");
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [customSizeInput, setCustomSizeInput] = useState<string>("512");
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copiedSvg, setCopiedSvg] = useState<boolean>(false);
  const [lastExportNotice, setLastExportNotice] = useState<string | null>(null);
  const [activeTourStep, setActiveTourStep] = useState<TourTarget | null>(null);

  const openStudioTour = (target?: TourTarget, enableGuides?: boolean) => {
    setActiveTab("studio");
    if (enableGuides !== undefined) {
      setShowGuides(enableGuides);
    }
    if (target) {
      setActiveTourStep(target);
      setTimeout(() => {
        const el = document.getElementById(`studio-section-${target}`);
        el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 60);
    }
  };

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const compliance = useMemo(
    () => evaluateBrandCompliance(config, guidelineProfile),
    [config, guidelineProfile]
  );

  const approvedSwatches = useMemo(
    () =>
      getApprovedTextSwatches(
        config.background,
        config.format,
        guidelineProfile
      ),
    [config.background, config.format, guidelineProfile]
  );

  const syncBackdropToBackground = (bg: CanvasBackground) => {
    if (bg === "uratex-blue") setBackdrop("blue");
    else if (bg === "deep-navy") setBackdrop("dark");
    else if (bg === "white") setBackdrop("white");
    else if (bg === "soft-slate") setBackdrop("slate");
    else setBackdrop("checker");
  };

  const updateBackground = (bg: CanvasBackground) => {
    if (!guidelineProfile.allowedBackgrounds.includes(bg)) return;
    setConfig((prev) => {
      const nextSwatches = getApprovedTextSwatches(
        bg,
        prev.format,
        guidelineProfile
      );
      const isCurrentStillApproved = nextSwatches.some(
        (s) => s.hex.toLowerCase() === prev.textColor.toLowerCase()
      );
      return {
        ...prev,
        background: bg,
        textColor: isCurrentStillApproved
          ? prev.textColor
          : getDefaultTextColorForBackground(bg, guidelineProfile),
      };
    });
    syncBackdropToBackground(bg);
  };

  const updateFormat = (format: ExportFormat) => {
    setConfig((prev) => {
      const nextSwatches = getApprovedTextSwatches(
        prev.background,
        format,
        guidelineProfile
      );
      const isStillApproved = nextSwatches.some(
        (s) => s.hex.toLowerCase() === prev.textColor.toLowerCase()
      );
      const nextSize = format === "ico" && prev.size > 256 ? 64 : prev.size;
      if (nextSize !== prev.size) {
        setCustomSizeInput(String(nextSize));
      }
      return {
        ...prev,
        format,
        size: nextSize,
        textColor: isStillApproved
          ? prev.textColor
          : nextSwatches[0]?.hex ?? prev.textColor,
      };
    });
  };

  const handleSelectSize = (size: number) => {
    const maxAllowed = config.format === "ico" ? 256 : 4096;
    const clamped = Math.max(32, Math.min(maxAllowed, Math.round(size)));
    setConfig((prev) => ({ ...prev, size: clamped }));
    setCustomSizeInput(String(clamped));
  };

  const handleCustomSizeChange = (raw: string) => {
    setCustomSizeInput(raw);
    const parsed = parseInt(raw, 10);
    const maxAllowed = config.format === "ico" ? 256 : 4096;
    if (!Number.isNaN(parsed) && parsed >= 32 && parsed <= maxAllowed) {
      setConfig((prev) => ({ ...prev, size: parsed }));
    }
  };

  const handleCustomMasterUpload = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setConfig((prev) => ({
          ...prev,
          customMasterDataUrl: reader.result as string,
          customMasterName: file.name,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadBrandPdf = async (file: File) => {
    setPdfParseError(null);
    setIsParsingPdf(true);

    const nextPdfUrl = URL.createObjectURL(file);
    setPdfUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextPdfUrl;
    });

    try {
      const base64 = await readFileAsBase64(file);
      const response = await fetch("/api/guidelines/parse-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pdfBase64: base64,
          fileName: file.name,
        }),
      });

      const rawResponse = await response.text();
      let payload: Record<string, unknown> = {};
      if (rawResponse) {
        try {
          payload = JSON.parse(rawResponse) as Record<string, unknown>;
        } catch {
          setPdfParseError(
            "PDF analysis endpoint (/api/guidelines/parse-pdf) is unavailable on this host. Ensure Cloudflare Pages Functions and GEMINI_API_KEY are configured; your PDF is still open for side-by-side reference."
          );
          return;
        }
      }

      if (!response.ok) {
        const msg =
          typeof payload.error === "string"
            ? payload.error
            : `Failed to extract PDF rules (HTTP ${response.status}).`;
        setPdfParseError(msg);
        return;
      }

      const parsedProfile = sanitizeParsedPdfProfile(payload, file.name);
      setGuidelineProfile(parsedProfile);

      // Automatically restrict & conform controls (font, color, placement, background, margin, ®) to the PDF rules
      setConfig((prev) => {
        const conformed = conformConfigToGuidelineProfile(
          prev,
          parsedProfile
        );
        syncBackdropToBackground(conformed.background);
        return {
          ...conformed,
          // Keep user's text intact if they already typed something so length violations are visibly surfaced
          customText: prev.customText,
        };
      });
    } catch (err: unknown) {
      setPdfParseError(
        err instanceof Error
          ? err.message
          : "Network error while analyzing PDF guidelines."
      );
    } finally {
      setIsParsingPdf(false);
    }
  };

  const handleResetProfile = () => {
    setGuidelineProfile(DEFAULT_URATEX_GUIDELINE_PROFILE);
    setPdfParseError(null);
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }
  };

  const handleAutoConform = () => {
    setConfig((prev) => {
      const conformed = conformConfigToGuidelineProfile(prev, guidelineProfile);
      syncBackdropToBackground(conformed.background);
      setCustomSizeInput(String(conformed.size));
      return conformed;
    });
  };

  const handleReset = () => {
    const conformedDefault = conformConfigToGuidelineProfile(
      DEFAULT_CONFIG,
      guidelineProfile
    );
    setConfig(conformedDefault);
    setCustomSizeInput(String(conformedDefault.size));
    syncBackdropToBackground(conformedDefault.background);
    setShowGuides(false);
    setLastExportNotice(null);
  };

  const handleDownload = async () => {
    if (!compliance.canExport) return;
    setIsExporting(true);
    try {
      const result = await exportLogoAsset(config);
      triggerBlobDownload(result.blob, result.filename);
      setLastExportNotice(
        `Downloaded ${result.filename} (${formatBytes(result.byteSize)})`
      );
      setTimeout(() => setLastExportNotice(null), 4000);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopySvg = async () => {
    if (!compliance.canExport) return;
    try {
      const svg = await buildSelfContainedUratexSvg(config);
      await navigator.clipboard.writeText(svg);
      setCopiedSvg(true);
      setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const activeFormatSpec = EXPORT_FORMATS.find((f) => f.id === config.format);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones (Brand wordmark | Single-line nav links | 1 primary CTA) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab("studio")}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Uratex Brand Studio
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                activeTab === "studio"
                  ? "text-[#004A99] border-[#004A99]"
                  : "text-slate-600 border-transparent hover:text-slate-900"
              }`}
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("guide")}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                activeTab === "guide"
                  ? "text-[#004A99] border-[#004A99]"
                  : "text-slate-600 border-transparent hover:text-slate-900"
              }`}
            >
              How to Use
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("guidelines")}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                activeTab === "guidelines"
                  ? "text-[#004A99] border-[#004A99]"
                  : "text-slate-600 border-transparent hover:text-slate-900"
              }`}
            >
              Brand Guidelines
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("matrix")}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                activeTab === "matrix"
                  ? "text-[#004A99] border-[#004A99]"
                  : "text-slate-600 border-transparent hover:text-slate-900"
              }`}
            >
              Export Matrix
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={isExporting || !compliance.canExport}
              onClick={handleDownload}
              title={
                compliance.canExport
                  ? `Download 1:1 ${getFormatLabel(config.format)}`
                  : "Resolve brand guideline violations before exporting"
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#004A99] hover:bg-[#003B7A] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : !compliance.canExport ? (
                <Lock className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Download {getFormatLabel(config.format)}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === "studio" && (
          <div className="space-y-4">
            {activeTourStep &&
              (() => {
                const currentIdx = TOUR_SEQUENCE.findIndex(
                  (t) => t.id === activeTourStep
                );
                const tourItem = TOUR_SEQUENCE[currentIdx] ?? TOUR_SEQUENCE[0];
                return (
                  <div className="bg-white border border-[#004A99]/40 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#004A99]">
                        <span className="font-mono">{tourItem.stepLabel}</span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span>{tourItem.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {tourItem.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={currentIdx <= 0}
                        onClick={() =>
                          openStudioTour(
                            TOUR_SEQUENCE[currentIdx - 1].id,
                            TOUR_SEQUENCE[currentIdx - 1].id === "text"
                          )
                        }
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer"
                      >
                        Prev
                      </button>
                      {currentIdx < TOUR_SEQUENCE.length - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            openStudioTour(
                              TOUR_SEQUENCE[currentIdx + 1].id,
                              TOUR_SEQUENCE[currentIdx + 1].id === "text"
                            )
                          }
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#004A99] hover:bg-[#003B7A] rounded-lg cursor-pointer"
                        >
                          Next
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTourStep(null)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#004A99] hover:bg-[#003B7A] rounded-lg cursor-pointer"
                        >
                          Done
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Close guided tour"
                        onClick={() => setActiveTourStep(null)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })()}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Center Stage: 1:1 Live Artboard + Real-time Validation Bar */}
            <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
              <ArtboardPreview
                config={config}
                backdrop={backdrop}
                onBackdropChange={setBackdrop}
                showGuides={showGuides}
                onToggleGuides={() => setShowGuides((s) => !s)}
                onSizeChange={handleSelectSize}
              />

              {/* Real-Time Brand Guideline Validation Bar */}
              <div
                className={`border rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  compliance.canExport
                    ? "bg-white border-slate-200"
                    : "bg-red-50 border-red-200"
                }`}
              >
                <div className="flex items-start sm:items-center gap-2.5">
                  {compliance.canExport ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
                  )}
                  <div className="text-xs sm:text-sm text-slate-700">
                    <span
                      className={`font-semibold ${
                        compliance.canExport ? "text-slate-900" : "text-red-900"
                      }`}
                    >
                      {compliance.canExport
                        ? "PDF Guidelines Verified · Export Ready"
                        : "Export Locked · Brand Violation Detected"}
                    </span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-600">
                      Contrast {compliance.contrastRatio}:1
                    </span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-600">
                      Clear space {compliance.clearSpacePx} px
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {!compliance.canExport && (
                    <button
                      type="button"
                      onClick={handleAutoConform}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      Fix & Conform
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab("guidelines")}
                    className="text-xs font-medium text-[#004A99] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Audit Rules
                  </button>
                </div>
              </div>

              {lastExportNotice && (
                <div
                  role="status"
                  className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2"
                >
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="truncate">{lastExportNotice}</span>
                </div>
              )}
            </div>

            {/* Right Inspector Rail: Single Clean Surface with Hairline Dividers */}
            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {/* Active PDF Guideline Policy Bar */}
              <section
                id="studio-section-policy"
                className={`p-5 bg-slate-50/60 rounded-t-xl space-y-3 transition-shadow ${
                  activeTourStep === "policy"
                    ? "ring-2 ring-inset ring-[#004A99]"
                    : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#004A99]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {guidelineProfile.isCustomPdf
                          ? `Enforcing: ${guidelineProfile.sourceFileName}`
                          : "Enforcing: Uratex Brand Standard"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Fonts, colors, and text placement are strictly locked to
                      this policy.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0">
                    {isParsingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#004A99]" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-[#004A99]" />
                    )}
                    <span>{isParsingPdf ? "Parsing…" : "Load PDF"}</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={isParsingPdf}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadBrandPdf(file);
                        e.target.value = "";
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {pdfParseError && (
                  <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{pdfParseError}</span>
                  </div>
                )}

                {guidelineProfile.isCustomPdf && (
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Allowed: {guidelineProfile.allowedFonts.join(", ")} ·{" "}
                      {guidelineProfile.allowedTextColors.length} ink colors
                    </span>
                    <button
                      type="button"
                      onClick={handleResetProfile}
                      className="text-[#004A99] hover:underline cursor-pointer"
                    >
                      Reset Policy
                    </button>
                  </div>
                )}
              </section>

              {/* Section 1: Export Format & 1:1 Dimensions */}
              <section
                id="studio-section-format"
                className={`p-5 space-y-4 transition-shadow ${
                  activeTourStep === "format"
                    ? "ring-2 ring-inset ring-[#004A99]"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    01. File Format & 1:1 Dimensions
                  </h2>
                  <span className="text-xs font-mono text-slate-500">
                    Locked 1:1
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {EXPORT_FORMATS.map((fmt) => {
                    const active = config.format === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => updateFormat(fmt.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? "bg-[#004A99] text-white border-[#004A99]"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">
                          {fmt.label}
                        </div>
                        <div
                          className={`text-[11px] font-mono mt-0.5 ${
                            active ? "text-blue-100" : "text-slate-400"
                          }`}
                        >
                          .{fmt.ext}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeFormatSpec && (
                  <p className="text-xs text-slate-500">
                    {activeFormatSpec.summary}
                  </p>
                )}

                {/* Square Size Presets + Custom 1:1 Size */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="custom-square-size"
                      className="text-xs font-medium text-slate-700"
                    >
                      Output Size (Width = Height)
                    </label>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {config.format === "ico"
                        ? "Multi-size 16–128 px"
                        : `${config.size} × ${config.size} px`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {SQUARE_SIZE_PRESETS.map((preset) => {
                      const active = config.size === preset.size;
                      return (
                        <button
                          key={preset.size}
                          type="button"
                          disabled={
                            config.format === "ico" && preset.size > 256
                          }
                          onClick={() => handleSelectSize(preset.size)}
                          className={`min-h-[42px] px-2.5 py-1.5 rounded-lg border text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                            active
                              ? "border-[#004A99] bg-blue-50/70 text-[#004A99]"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <div className="text-xs font-mono font-semibold tabular-nums">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {preset.useCase}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      id="custom-square-size"
                      type="number"
                      min={32}
                      max={config.format === "ico" ? 256 : 4096}
                      step={16}
                      value={customSizeInput}
                      onChange={(e) => handleCustomSizeChange(e.target.value)}
                      className="w-28 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#004A99]"
                    />
                    <span className="text-xs text-slate-500">
                      Custom square px (32–
                      {config.format === "ico" ? "256" : "4096"})
                    </span>
                  </div>
                </div>
              </section>

              {/* Section 2: Add Brand-Restricted Text */}
              <section
                id="studio-section-text"
                className={`p-5 space-y-4 transition-shadow ${
                  activeTourStep === "text"
                    ? "ring-2 ring-inset ring-[#004A99]"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    02. Custom Text Lockup
                  </h2>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      config.customText.trim().length >
                      guidelineProfile.maxTextLength
                        ? "text-red-700 font-semibold"
                        : "text-slate-500"
                    }`}
                  >
                    {config.customText.trim().length}/
                    {guidelineProfile.maxTextLength}
                  </span>
                </div>

                <div>
                  <label htmlFor="brand-text-input" className="sr-only">
                    Add text on the logo
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="brand-text-input"
                      type="text"
                      maxLength={48}
                      value={config.customText}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          customText: e.target.value,
                        }))
                      }
                      placeholder="e.g. YOUR COMFORT PARTNER or CEBU SHOWROOM"
                      className={`flex-1 px-3 py-2.5 text-sm bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 placeholder:text-slate-400 ${
                        config.customText.trim().length >
                        guidelineProfile.maxTextLength
                          ? "border-red-400 focus:ring-red-600"
                          : "border-slate-200 focus:ring-[#004A99]"
                      }`}
                    />
                    {config.customText.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, customText: "" }))
                        }
                        className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Quick Approved Taglines */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {SUGGESTED_TAGLINES.filter(
                      (t) => t.length <= guidelineProfile.maxTextLength
                    ).map((tagline) => (
                      <button
                        key={tagline}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            customText: tagline,
                          }))
                        }
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/80 hover:text-slate-900 rounded-md transition-colors cursor-pointer"
                      >
                        {tagline}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Placement & PDF-Restricted Styling */}
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: "bottom-tagline", label: "Bottom" },
                        { id: "cobrand-lockup", label: "Divider" },
                        { id: "top-kicker", label: "Top Kicker" },
                      ] as { id: TextPlacement; label: string }[]
                    ).map((pos) => {
                      const allowed =
                        guidelineProfile.allowedPlacements.includes(pos.id);
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          disabled={!allowed}
                          title={
                            allowed
                              ? `Place text at ${pos.label}`
                              : `Locked by active PDF guidelines`
                          }
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              textPlacement: pos.id,
                            }))
                          }
                          className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                            config.textPlacement === pos.id
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {pos.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* PDF-Approved High-Contrast Text Swatches */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-700">
                      PDF Approved Ink
                    </span>
                    <div className="flex items-center gap-2">
                      {approvedSwatches.map((swatch) => {
                        const selected =
                          config.textColor.toLowerCase() ===
                          swatch.hex.toLowerCase();
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            title={`${swatch.label} (${swatch.hex})`}
                            aria-label={`Set text color to ${swatch.label}`}
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                textColor: swatch.hex,
                              }))
                            }
                            className={`w-7 h-7 rounded-md border flex items-center justify-center transition-transform cursor-pointer ${
                              selected
                                ? "ring-2 ring-offset-1 ring-[#004A99] border-slate-400 scale-105"
                                : "border-slate-300 hover:scale-105"
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          >
                            {selected && (
                              <Check
                                className={`w-3.5 h-3.5 ${
                                  swatch.hex.toUpperCase() === "#FFFFFF" ||
                                  swatch.hex.toUpperCase() === "#EBF3FC"
                                    ? "text-slate-900"
                                    : "text-white"
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* PDF-Restricted Font & Case Row */}
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="PDF approved font family"
                      value={config.fontFamily}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          fontFamily: e.target.value as ApprovedFontFamily,
                        }))
                      }
                      className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#004A99]"
                    >
                      {ALL_APPROVED_FONTS.map((f) => {
                        const allowed = guidelineProfile.allowedFonts.includes(
                          f.id
                        );
                        return (
                          <option key={f.id} value={f.id} disabled={!allowed}>
                            {allowed ? f.label : `${f.id} (PDF Locked)`}
                          </option>
                        );
                      })}
                    </select>

                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        disabled={
                          !guidelineProfile.allowedTextCases.includes(
                            "uppercase"
                          )
                        }
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            textCase: "uppercase",
                          }))
                        }
                        className={`text-xs font-medium rounded-md py-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                          config.textCase === "uppercase"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600"
                        }`}
                      >
                        CAPS
                      </button>
                      <button
                        type="button"
                        disabled={
                          !guidelineProfile.allowedTextCases.includes(
                            "titlecase"
                          )
                        }
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            textCase: "titlecase",
                          }))
                        }
                        className={`text-xs font-medium rounded-md py-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                          config.textCase === "titlecase"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600"
                        }`}
                      >
                        Title
                      </button>
                    </div>
                  </div>

                  {/* Brand-Constrained Scale Slider */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <label
                      htmlFor="text-scale-range"
                      className="text-xs text-slate-600 whitespace-nowrap"
                    >
                      Text Proportion
                    </label>
                    <input
                      id="text-scale-range"
                      type="range"
                      min={0.75}
                      max={1.15}
                      step={0.05}
                      value={config.textScale}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          textScale: parseFloat(e.target.value),
                        }))
                      }
                      className="flex-1 accent-[#004A99]"
                    />
                    <span className="text-xs font-mono text-slate-600 w-10 text-right tabular-nums">
                      {Math.round(config.textScale * 100)}%
                    </span>
                  </div>
                </div>
              </section>

              {/* Section 3: Logo Variant, Background & Safe Zone */}
              <section
                id="studio-section-logo"
                className={`p-5 space-y-4 transition-shadow ${
                  activeTourStep === "logo"
                    ? "ring-2 ring-inset ring-[#004A99]"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    03. Logo Mark & Surface
                  </h2>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* 4 Official Variants */}
                <div className="grid grid-cols-2 gap-2">
                  {LOGO_VARIANTS.map((v) => {
                    const active =
                      !config.customMasterDataUrl && config.variant === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            variant: v.id,
                            customMasterDataUrl: null,
                            customMasterName: null,
                          }))
                        }
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#004A99] bg-blue-50/70 text-[#004A99]"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className="text-xs font-semibold leading-snug">
                          {v.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* PDF-Restricted Canvas Surface Background */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-700">
                    Export Canvas Surface
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {BACKGROUND_OPTIONS.map((bg) => {
                      const allowed =
                        guidelineProfile.allowedBackgrounds.includes(bg.id);
                      const active = config.background === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          disabled={!allowed}
                          onClick={() => updateBackground(bg.id)}
                          title={
                            allowed
                              ? bg.label
                              : `${bg.label} disabled by PDF rules`
                          }
                          className={`p-1.5 rounded-lg border text-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer ${
                            active
                              ? "border-[#004A99] ring-1 ring-[#004A99]"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div
                            className={`h-6 w-full rounded border border-slate-200 ${
                              bg.id === "transparent" ? "transparency-grid" : ""
                            }`}
                            style={
                              bg.hex ? { backgroundColor: bg.hex } : undefined
                            }
                          />
                          <div className="mt-1 text-[10px] font-medium text-slate-600 truncate">
                            {bg.label.split(" ")[0]}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Safe Margin, ® Mark, & Optional Master Upload */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="safe-margin-range"
                      className="text-xs text-slate-600 whitespace-nowrap"
                    >
                      Clear Space (min{" "}
                      {Math.round(guidelineProfile.minSafeMarginRatio * 100)}%)
                    </label>
                    <input
                      id="safe-margin-range"
                      type="range"
                      min={guidelineProfile.minSafeMarginRatio}
                      max={0.18}
                      step={0.02}
                      value={config.safeMarginRatio}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          safeMarginRatio: parseFloat(e.target.value),
                        }))
                      }
                      className="flex-1 accent-[#004A99]"
                    />
                    <span className="text-xs font-mono text-slate-600 w-10 text-right tabular-nums">
                      {Math.round(config.safeMarginRatio * 100)}%
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.showRegisteredMark}
                        disabled={guidelineProfile.requireRegisteredMark}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            showRegisteredMark: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-[#004A99] focus:ring-[#004A99] disabled:opacity-60"
                      />
                      <span>
                        Include ® mark
                        {guidelineProfile.requireRegisteredMark
                          ? " (Required)"
                          : ""}
                      </span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#004A99] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {config.customMasterName
                          ? "Replace Master File"
                          : "Use Custom SVG/PNG"}
                      </span>
                      <input
                        type="file"
                        accept="image/svg+xml,image/png,image/webp"
                        onChange={handleCustomMasterUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </section>

              {/* Validation-Gated Export Footer */}
              <div
                id="studio-section-export"
                className={`p-5 bg-slate-50/70 rounded-b-xl space-y-3 transition-shadow ${
                  activeTourStep === "export"
                    ? "ring-2 ring-inset ring-[#004A99]"
                    : ""
                }`}
              >
                {!compliance.canExport && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-2">
                    <div className="text-xs font-semibold text-red-900 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span>Export blocked until PDF guidelines pass</span>
                    </div>
                    <ul className="space-y-1 text-[11px] text-red-800 list-disc list-inside">
                      {compliance.blockingReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={handleAutoConform}
                      className="w-full py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors cursor-pointer"
                    >
                      Auto-Conform Settings to PDF
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isExporting || !compliance.canExport}
                  onClick={handleDownload}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#004A99] hover:bg-[#003B7A] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                >
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : !compliance.canExport ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {compliance.canExport
                      ? `Export 1:1 ${getFormatLabel(config.format)} (${
                          config.format === "ico"
                            ? "Favicon .ico"
                            : `${config.size} × ${config.size} px`
                        })`
                      : "Export Locked by Brand Guidelines"}
                  </span>
                </button>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!compliance.canExport}
                    onClick={handleCopySvg}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedSvg ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>SVG Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>Copy SVG Code</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("matrix")}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                  >
                    Batch Download All
                  </button>
                </div>
              </div>
            </aside>
            </div>
          </div>
        )}

        {activeTab === "guide" && (
          <WalkthroughGuidePanel
            onOpenStudio={openStudioTour}
            onOpenGuidelines={() => setActiveTab("guidelines")}
            onOpenMatrix={() => setActiveTab("matrix")}
          />
        )}

        {activeTab === "guidelines" && (
          <BrandGuidelinesPanel
            compliance={compliance}
            profile={guidelineProfile}
            pdfUrl={pdfUrl}
            isParsingPdf={isParsingPdf}
            pdfError={pdfParseError}
            onUploadPdf={handleUploadBrandPdf}
            onResetProfile={handleResetProfile}
            onAutoConform={handleAutoConform}
          />
        )}

        {activeTab === "matrix" && (
          <ExportMatrixPanel
            config={config}
            compliance={compliance}
            onAutoConform={handleAutoConform}
            onSelectFormatAndSize={(format, size) => {
              updateFormat(format);
              handleSelectSize(size);
              setActiveTab("studio");
            }}
          />
        )}
      </main>
    </div>
  );
}
