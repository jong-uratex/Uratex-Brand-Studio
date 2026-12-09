import React, { useEffect, useState } from "react";
import { Eye, Grid3X3, Lock, ZoomIn, ZoomOut } from "lucide-react";
import { LogoConfig, StudioBackdrop } from "../types/brand";
import { exportLogoAsset, formatBytes } from "../utils/assetExporter";
import { getFormatLabel, URATEX_COLORS } from "../utils/brandGuidelines";
import {
  computeLayoutMetrics,
  formatCustomText,
  OFFICIAL_URATEX_LOGO_URL,
} from "../utils/uratexLogoSvg";

interface ArtboardPreviewProps {
  config: LogoConfig;
  backdrop: StudioBackdrop;
  onBackdropChange: (backdrop: StudioBackdrop) => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  onSizeChange: (nextSize: number) => void;
}

const BACKDROP_OPTIONS: { id: StudioBackdrop; label: string }[] = [
  { id: "checker", label: "Checker" },
  { id: "white", label: "White" },
  { id: "slate", label: "Slate" },
  { id: "blue", label: "Blue" },
  { id: "dark", label: "Dark" },
];

type PreviewMode = "vector" | "converted";

export const ArtboardPreview: React.FC<ArtboardPreviewProps> = ({
  config,
  backdrop,
  onBackdropChange,
  showGuides,
  onToggleGuides,
  onSizeChange,
}) => {
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("vector");
  const [convertedUrl, setConvertedUrl] = useState<string | null>(null);
  const [convertedBytes, setConvertedBytes] = useState<number | null>(null);
  const [isConvertingPreview, setIsConvertingPreview] = useState<boolean>(false);

  // Real-time debounced format conversion for live output inspection & file size readout
  useEffect(() => {
    let cancelled = false;
    let activeObjectUrl: string | null = null;

    const timer = setTimeout(async () => {
      setIsConvertingPreview(true);
      try {
        // For huge sizes (>1024) in live preview, still compute exact format output cleanly
        const previewConfig: LogoConfig =
          previewMode === "converted" || config.size <= 1024
            ? config
            : { ...config, size: 1024 };

        const result = await exportLogoAsset(previewConfig);
        if (cancelled) return;

        setConvertedBytes(
          previewConfig.size === config.size ? result.byteSize : null
        );
        if (previewMode === "converted") {
          activeObjectUrl = URL.createObjectURL(result.blob);
          setConvertedUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return activeObjectUrl;
          });
        }
      } catch {
        if (!cancelled) setConvertedBytes(null);
      } finally {
        if (!cancelled) setIsConvertingPreview(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [config, previewMode]);

  useEffect(() => {
    return () => {
      if (convertedUrl) URL.revokeObjectURL(convertedUrl);
    };
  }, [convertedUrl]);

  const metrics = computeLayoutMetrics(config);
  const text = formatCustomText(config);
  const hasText = text.length > 0;

  const isDarkSurface =
    config.background === "uratex-blue" || config.background === "deep-navy";

  let effectiveBgHex: string | null = null;
  if (config.background === "white") effectiveBgHex = "#FFFFFF";
  else if (config.background === "soft-slate") effectiveBgHex = "#F1F5F9";
  else if (config.background === "uratex-blue")
    effectiveBgHex = URATEX_COLORS.primaryBlue;
  else if (config.background === "deep-navy")
    effectiveBgHex = URATEX_COLORS.deepNavy;
  else if (config.format === "jpg") effectiveBgHex = "#FFFFFF";

  const isMonochrome = config.variant === "monochrome";

  const wordmarkOnlyFill = isMonochrome
    ? isDarkSurface
      ? "#FFFFFF"
      : "#0F172A"
    : isDarkSurface
    ? "#FFFFFF"
    : URATEX_COLORS.primaryBlue;

  const { x, y, width, height } = metrics.logoBox;
  const cx = x + width / 2;
  const cy = y + height / 2;

  const stageBackdropClass =
    backdrop === "checker"
      ? "transparency-grid"
      : backdrop === "white"
      ? "bg-white"
      : backdrop === "slate"
      ? "bg-slate-200"
      : backdrop === "blue"
      ? "bg-[#004A99]"
      : "bg-slate-900";

  const dimensionLabel =
    config.format === "ico"
      ? "16–128 px Multi-ICO"
      : `${config.size} × ${config.size} px`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Preview Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-medium">
          <span className="inline-flex items-center gap-1 font-mono text-slate-900 font-semibold">
            <Lock className="w-3 h-3 text-[#004A99]" />
            1:1
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums">{dimensionLabel}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>{getFormatLabel(config.format)}</span>
          {convertedBytes !== null && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                {formatBytes(convertedBytes)}
              </span>
            </>
          )}
          {config.format === "jpg" && config.background === "transparent" && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-amber-700">Solid white applied for JPG</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setPreviewMode("vector")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                previewMode === "vector"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Live Vector
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("converted")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                previewMode === "converted"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {getFormatLabel(config.format)} Output
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleGuides}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showGuides
                ? "bg-[#004A99] text-white border-[#004A99]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>{showGuides ? "Hide Guides" : "Guides"}</span>
          </button>
        </div>
      </div>

      {/* Centered Strict 1:1 Square Artboard Stage */}
      <div className="p-5 sm:p-8 bg-slate-100/80 flex flex-col items-center justify-center min-h-[340px] sm:min-h-[450px] overflow-hidden">
        <div
          className="w-full flex items-center justify-center transition-transform duration-150 ease-out"
          style={{ transform: `scale(${previewZoom})` }}
        >
          <div
            className={`relative w-full max-w-[410px] aspect-square rounded-lg shadow-sm border border-slate-300/80 overflow-hidden transition-colors duration-150 ${stageBackdropClass}`}
          >
            {previewMode === "converted" && convertedUrl ? (
              <img
                src={convertedUrl}
                alt={`Converted 1:1 ${getFormatLabel(config.format)} output preview`}
                className="w-full h-full object-contain block select-none"
                style={{
                  imageRendering: config.size <= 64 ? "pixelated" : "auto",
                }}
              />
            ) : (
              <svg
                viewBox="0 0 1000 1000"
                className="w-full h-full block select-none"
                role="img"
                aria-label="Live 1:1 Uratex logo preview"
              >
                {effectiveBgHex && (
                  <rect
                    x={0}
                    y={0}
                    width={1000}
                    height={1000}
                    fill={effectiveBgHex}
                  />
                )}

                {/* Logo Mark */}
                {config.customMasterDataUrl ? (
                  <image
                    href={config.customMasterDataUrl}
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    preserveAspectRatio="xMidYMid meet"
                  />
                ) : config.variant === "wordmark-only" ? (
                  (() => {
                    const fontSize = Math.round(height * 0.72);
                    const regSize = Math.round(fontSize * 0.24);
                    const regX = Math.round(cx + width * 0.435);
                    const regY = Math.round(cy - fontSize * 0.24);
                    const underlineColor = isMonochrome
                      ? wordmarkOnlyFill
                      : isDarkSurface
                      ? "#FFFFFF"
                      : URATEX_COLORS.heritageRed;

                    return (
                      <g>
                        <text
                          x={cx}
                          y={Math.round(cy + fontSize * 0.28)}
                          textAnchor="middle"
                          fill={wordmarkOnlyFill}
                          fontFamily="'Plus Jakarta Sans', sans-serif"
                          fontWeight={800}
                          fontStyle="italic"
                          fontSize={fontSize}
                          letterSpacing={-4}
                        >
                          URATEX
                        </text>
                        {config.showRegisteredMark && (
                          <text
                            x={regX}
                            y={regY}
                            textAnchor="middle"
                            fill={wordmarkOnlyFill}
                            fontFamily="'DM Sans', sans-serif"
                            fontWeight={700}
                            fontSize={regSize}
                          >
                            ®
                          </text>
                        )}
                        <rect
                          x={Math.round(cx - width * 0.34)}
                          y={Math.round(cy + fontSize * 0.44)}
                          width={Math.round(width * 0.68)}
                          height={8}
                          rx={4}
                          fill={underlineColor}
                          opacity={0.92}
                        />
                      </g>
                    );
                  })()
                ) : (
                  <g>
                    {isMonochrome && (
                      <defs>
                        <filter
                          id="preview-uratex-mono"
                          colorInterpolationFilters="sRGB"
                        >
                          <feFlood
                            floodColor={isDarkSurface ? "#FFFFFF" : "#0F172A"}
                            result="flood"
                          />
                          <feComposite
                            in="flood"
                            in2="SourceAlpha"
                            operator="in"
                          />
                        </filter>
                      </defs>
                    )}
                    <image
                      href={OFFICIAL_URATEX_LOGO_URL}
                      x={x}
                      y={y}
                      width={width}
                      height={height}
                      preserveAspectRatio="xMidYMid meet"
                      filter={
                        isMonochrome ? "url(#preview-uratex-mono)" : undefined
                      }
                    />
                    {config.variant === "heritage-accent" && (
                      <rect
                        x={Math.round(cx - 72)}
                        y={y + height + 18}
                        width={144}
                        height={7}
                        rx={3.5}
                        fill={
                          isDarkSurface
                            ? "#FFFFFF"
                            : URATEX_COLORS.heritageRed
                        }
                      />
                    )}
                  </g>
                )}

                {/* Custom Brand-Compliant Text */}
                {hasText && metrics.textBaselineY !== null && (
                  <g>
                    {config.textPlacement === "cobrand-lockup" &&
                      metrics.clearGapZone && (
                        <line
                          x1={500 - 96}
                          y1={Math.round(
                            metrics.clearGapZone.y +
                              metrics.clearGapZone.height * 0.5
                          )}
                          x2={500 + 96}
                          y2={Math.round(
                            metrics.clearGapZone.y +
                              metrics.clearGapZone.height * 0.5
                          )}
                          stroke={config.textColor}
                          strokeWidth={3}
                          strokeLinecap="round"
                          opacity={0.55}
                        />
                      )}
                    <text
                      x={500}
                      y={metrics.textBaselineY}
                      textAnchor="middle"
                      fill={config.textColor}
                      fontFamily={`'${config.fontFamily}', sans-serif`}
                      fontWeight={700}
                      fontSize={Math.round(40 * config.textScale)}
                      letterSpacing={
                        config.textCase === "uppercase" ? 4.5 : 0.8
                      }
                    >
                      {text}
                    </text>
                  </g>
                )}

                {/* Non-exported Studio Guideline Overlay */}
                {showGuides && (
                  <g pointerEvents="none">
                    <rect
                      x={metrics.safeInset}
                      y={metrics.safeInset}
                      width={1000 - metrics.safeInset * 2}
                      height={1000 - metrics.safeInset * 2}
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth={2}
                      strokeDasharray="10 8"
                    />
                    <line
                      x1={500}
                      y1={0}
                      x2={500}
                      y2={1000}
                      stroke="#0284C7"
                      strokeWidth={1.25}
                      strokeDasharray="6 6"
                      opacity={0.45}
                    />
                    <line
                      x1={0}
                      y1={500}
                      x2={1000}
                      y2={500}
                      stroke="#0284C7"
                      strokeWidth={1.25}
                      strokeDasharray="6 6"
                      opacity={0.45}
                    />
                    <rect
                      x={x}
                      y={y}
                      width={width}
                      height={height}
                      fill="none"
                      stroke="#0EA5E9"
                      strokeWidth={1.75}
                      opacity={0.85}
                    />
                    {metrics.clearGapZone && (
                      <rect
                        x={metrics.safeInset}
                        y={metrics.clearGapZone.y}
                        width={1000 - metrics.safeInset * 2}
                        height={metrics.clearGapZone.height}
                        fill="#0284C7"
                        opacity={0.12}
                      />
                    )}
                    <text
                      x={metrics.safeInset + 12}
                      y={metrics.safeInset - 14}
                      fill="#0284C7"
                      fontFamily="'JetBrains Mono', monospace"
                      fontSize={22}
                      fontWeight={600}
                    >
                      SAFE MARGIN {Math.round(config.safeMarginRatio * 100)}%
                    </text>
                  </g>
                )}
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Dynamic Canvas Scale + Surface Proof Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 bg-white">
        {/* Dynamic Size & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Zoom out preview"
              onClick={() =>
                setPreviewZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))
              }
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 rounded-md cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewZoom(1)}
              className="px-2 py-1 text-xs font-mono text-slate-700 hover:text-slate-900 tabular-nums cursor-pointer"
              title="Reset canvas zoom"
            >
              {Math.round(previewZoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in preview"
              onClick={() =>
                setPreviewZoom((z) => Math.min(1.3, Number((z + 0.15).toFixed(2))))
              }
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 rounded-md cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {config.format !== "ico" && (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <span className="text-xs text-slate-500">Scale</span>
              <input
                type="range"
                aria-label="Dynamic 1:1 export dimension scale"
                min={64}
                max={2048}
                step={64}
                value={Math.min(2048, config.size)}
                onChange={(e) => onSizeChange(parseInt(e.target.value, 10))}
                className="w-24 accent-[#004A99]"
              />
              <span className="text-xs font-mono text-slate-600 tabular-nums">
                {config.size}px
              </span>
            </div>
          )}
        </div>

        {/* Backdrop Proof Switcher */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Eye className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden md:inline">Proof</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {BACKDROP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onBackdropChange(opt.id)}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  backdrop === opt.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {isConvertingPreview && previewMode === "converted" && (
            <span className="text-[11px] font-mono text-slate-400">
              Rendering…
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
