import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { BrandComplianceReport, PdfGuidelineProfile } from "../types/brand";

interface BrandGuidelinesPanelProps {
  compliance: BrandComplianceReport;
  profile: PdfGuidelineProfile;
  pdfUrl: string | null;
  isParsingPdf: boolean;
  pdfError: string | null;
  onUploadPdf: (file: File) => void;
  onResetProfile: () => void;
  onAutoConform: () => void;
}

export const BrandGuidelinesPanel: React.FC<BrandGuidelinesPanelProps> = ({
  compliance,
  profile,
  pdfUrl,
  isParsingPdf,
  pdfError,
  onUploadPdf,
  onResetProfile,
  onAutoConform,
}) => {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [showPdfPreview, setShowPdfPreview] = useState<boolean>(true);

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowPdfPreview(true);
    onUploadPdf(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-[#004A99] mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {profile.isCustomPdf
                ? `Active PDF Policy · ${profile.sourceFileName}`
                : "Default Corporate Policy · Uratex Standard"}
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {profile.documentTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Upload your brand guidelines PDF to automatically extract typography,
            color swatches, clear-space ratios, and positioning restrictions. The
            logo editor strictly validates every rule before export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#004A99] hover:bg-[#003B7A] rounded-lg transition-colors cursor-pointer whitespace-nowrap">
            {isParsingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>
              {isParsingPdf
                ? "Extracting PDF Rules…"
                : profile.isCustomPdf
                ? "Upload New Brand PDF"
                : "Upload Brand PDF"}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={isParsingPdf}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {profile.isCustomPdf && (
            <button
              type="button"
              onClick={onResetProfile}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Uratex Defaults</span>
            </button>
          )}
        </div>
      </div>

      {pdfError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-900 rounded-xl px-5 py-4 text-sm flex items-start gap-3"
        >
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Unable to parse uploaded PDF</div>
            <div className="text-xs text-red-800 mt-0.5">{pdfError}</div>
          </div>
        </div>
      )}

      {/* Active Enforced Parameters Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-4">
          Extracted Validation Constraints
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500">Allowed Fonts</div>
            <div className="mt-1 font-medium text-slate-900">
              {profile.allowedFonts.join(", ")}
            </div>
            {profile.rawFontNames.length > 0 && (
              <div className="mt-1 text-[11px] text-slate-500">
                PDF spec: {profile.rawFontNames.slice(0, 3).join(", ")}
              </div>
            )}
          </div>

          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500">Text Positioning & Case</div>
            <div className="mt-1 font-medium text-slate-900">
              {profile.allowedPlacements.join(", ")}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 font-mono">
              Max {profile.maxTextLength} chars ·{" "}
              {profile.allowedTextCases.join(" / ")}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500">Clear Space & Contrast</div>
            <div className="mt-1 font-medium text-slate-900 font-mono">
              ≥ {Math.round(profile.minSafeMarginRatio * 100)}% margin · ≥{" "}
              {profile.minContrastRatio}:1
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Strict 1:1 square aspect lock
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500">Surfaces & Trademark</div>
            <div className="mt-1 font-medium text-slate-900">
              {profile.allowedBackgrounds.length} approved surfaces
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {profile.requireRegisteredMark
                ? "® symbol mandatory"
                : "® symbol optional"}
            </div>
          </div>
        </div>
      </div>

      {/* Optional Embedded PDF Reference Viewer */}
      {pdfUrl && showPdfPreview && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <FileText className="w-4 h-4 text-[#004A99]" />
              <span className="truncate max-w-md">
                {profile.sourceFileName || "Uploaded Brand PDF"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPdfPreview(false)}
              aria-label="Hide PDF preview"
              className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <iframe
            src={pdfUrl}
            title="Uploaded Brand Guidelines PDF"
            className="w-full h-[500px] bg-slate-100"
          />
        </div>
      )}

      {/* Brand Guideline Rule Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {profile.extractedRules.map((section) => (
          <div
            key={section.code + section.title}
            className="bg-white border border-slate-200 rounded-xl p-6"
          >
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#004A99]">
                {section.code}.
              </span>
              <h3 className="text-base font-semibold text-slate-900">
                {section.title}
              </h3>
            </div>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              {section.summary}
            </p>
          </div>
        ))}
      </div>

      {/* Approved Swatch Palette */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-slate-900">
            Approved PDF Color Palette
          </h3>
          <span className="text-xs text-slate-500">
            Click any swatch to copy hex
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
          {profile.allowedTextColors.map((swatch) => {
            const isCopied = copiedHex === swatch.hex;
            return (
              <button
                key={swatch.hex}
                type="button"
                onClick={() => handleCopyHex(swatch.hex)}
                className="group text-left bg-slate-50 border border-slate-200 rounded-lg overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
              >
                <div
                  className="h-14 w-full border-b border-slate-200"
                  style={{ backgroundColor: swatch.hex }}
                />
                <div className="p-3">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {swatch.label}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{isCopied ? "Copied" : swatch.hex}</span>
                    {isCopied ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Configuration Audit */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-semibold text-slate-900">
            Current Artwork Validation Audit
          </h3>
          <div className="flex items-center gap-3">
            {!compliance.canExport && (
              <button
                type="button"
                onClick={onAutoConform}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#004A99] hover:bg-[#003B7A] rounded-lg cursor-pointer"
              >
                Auto-Conform to PDF
              </button>
            )}
            <span
              className={`text-xs font-medium ${
                compliance.canExport ? "text-emerald-700" : "text-red-700"
              }`}
            >
              {compliance.canExport
                ? "All validation gates passed · Export unlocked"
                : `${compliance.blockingReasons.length} violation(s) blocking export`}
            </span>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {compliance.checks.map((check) => (
            <div
              key={check.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
            >
              <div className="flex items-center gap-2.5 font-medium text-slate-900">
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs ${
                    check.passed
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {check.passed ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                </span>
                <span>{check.label}</span>
              </div>
              <span
                className={`text-xs font-mono pl-7 sm:pl-0 ${
                  check.passed ? "text-slate-500" : "text-red-700"
                }`}
              >
                {check.detail}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
