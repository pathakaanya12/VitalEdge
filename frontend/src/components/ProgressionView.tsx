import { useState } from "react";
import { Button, RadioGroup, TextareaField, cn } from "@figma/astraui";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Eye,
  Grid,
  RefreshCw,
  Sliders,
} from "lucide-react";
import { BeforeAfter } from "./BeforeAfter";
import { AgeProgressIcon, ICON_STROKE } from "./icons";
import { PageHeader } from "./PageHeader";
import type { AnalyzeResponse } from "../api/client";

interface ProgressionViewProps {
  currentPhoto: { image: string; name: string } | null;
  sessionId: string | null;
  analysis: AnalyzeResponse | null;
  progressions: Record<string, string>;
  generating: boolean;
  onGenerateProgression: (sessionId: string, model: string, facialHair: string) => void;
  onNavigateToAnalysis: () => void;
}

const HORIZONS = [
  { key: "5yr", label: "+5 Yrs Projection", desc: "Subtle micro-expression definition, early collagen matrix remodeling" },
  { key: "10yr", label: "+10 Yrs Projection", desc: "Natural adult contour refinement, mature nasolabial angle" },
  { key: "20yr", label: "+20 Yrs Projection", desc: "Distinguished salt-and-pepper temple silvering, deeper skin maturation" },
  { key: "30yr", label: "+30 Yrs Projection", desc: "Full natural silver hair maturation, authentic cranial bone structure" },
];

const FACIAL_HAIR_OPTIONS = [
  { value: "natural", label: "Natural Graying (Salt & Pepper Temples)" },
  { value: "mustache", label: "Neat Trimmed Mustache" },
  { value: "clean_shaven", label: "Clean Shaven" },
];

export function ProgressionView({
  currentPhoto,
  sessionId,
  analysis,
  progressions,
  generating,
  onGenerateProgression,
  onNavigateToAnalysis,
}: ProgressionViewProps) {
  const [selectedHorizon, setSelectedHorizon] = useState<string>("20yr");
  const [facialHair, setFacialHair] = useState<string>("natural");
  const [engineModel, setEngineModel] = useState<string>("opencv");
  const [viewMode, setViewMode] = useState<"slider" | "grid">("slider");

  // Projection labels use chronological age (what user entered), not biological age.
  // Old bug: Baseline 28y but +30 showed 71y because it used bioAge≈41.
  const chronoAge = analysis?.acceleration?.chronological_age ?? 28;
  const hasProgressions = Object.keys(progressions).length > 0;

  const currentHorizonInfo = HORIZONS.find((h) => h.key === selectedHorizon) ?? HORIZONS[2];
  const targetAgeIncrement = parseInt(selectedHorizon.replace("yr", ""), 10);
  const projectedTargetAge = Math.round(chronoAge + targetAgeIncrement);
  const activeAfterImage = progressions[selectedHorizon];

  const handleDownload = (imageUrl: string, label: string) => {
    const a = document.createElement("a");
    a.href = imageUrl;
    a.download = `VitalEdge_${currentPhoto?.name || "Subject"}_${label}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="flex flex-col gap-2xl sm:gap-3xl md:gap-4xl">
      <PageHeader
        eyebrow="Optional Module"
        title="Age Progression Preview (+5 to +30 Years)"
        description="After a bio-age analysis, generate landmark-guided aging previews. OpenCV is the reliable offline default; GPU diffusion engines are optional if installed."
      />

      {currentPhoto?.image ? (
        <section className="grid grid-cols-1 gap-xl sm:gap-2xl xl:grid-cols-12">
          {/* Main Visualizer (Slider or 4-Grid) */}
          <div className="flex flex-col gap-xl studio-panel rounded-corner-lg border border-border-secondary p-lg sm:p-xl md:p-3xl xl:col-span-8">
            {/* View Switcher & Context */}
            <div className="flex flex-col gap-md border-b border-border-secondary pb-md sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col gap-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-md">
                <span className="text-label font-semibold text-text-primary">
                  <span className="sm:hidden">{viewMode === "slider" ? "Before / After" : "4-Stage Grid"}</span>
                  <span className="hidden sm:inline">{viewMode === "slider" ? "Interactive Before / After Sweep" : "4-Stage Comparative Grid"}</span>
                </span>
                <span className="w-fit rounded-corner-full bg-brand-tint px-md py-xs text-video-title font-bold text-brand-dark">
                  Target Age: ~{projectedTargetAge} yrs (+{targetAgeIncrement} yrs)
                </span>
              </div>

              <div className="flex items-center gap-xs rounded-corner-full border border-border-secondary bg-surface-secondary-bg p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("slider")}
                  className={cn(
                    "flex items-center gap-xs rounded-corner-full px-md py-xs text-label-sm font-medium transition-colors",
                    viewMode === "slider"
                      ? "bg-brand-primary text-on-brand shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  <Sliders size={14} /> Slider
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={cn(
                    "flex items-center gap-xs rounded-corner-full px-md py-xs text-label-sm font-medium transition-colors",
                    viewMode === "grid"
                      ? "bg-brand-primary text-on-brand shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  <Grid size={14} /> 4-Grid View
                </button>
              </div>
            </div>

            {/* Display Component */}
            {viewMode === "slider" ? (
              <div className="flex flex-col gap-md">
                <BeforeAfter
                  image={progressions["0yr"] || currentPhoto.image}
                  afterImage={activeAfterImage}
                  alt={`${currentPhoto.name} future face`}
                  beforeLabel={`Baseline (${chronoAge}y)`}
                  afterLabel={activeAfterImage ? `${currentHorizonInfo.label} (${projectedTargetAge}y)` : `${currentHorizonInfo.label} (Pending GPU)`}
                  frameClassName="aspect-[3/4] min-h-[260px] max-h-[min(70vh,820px)] sm:min-h-[360px] md:min-h-[420px] md:max-h-[min(80vh,820px)]"
                />

                {activeAfterImage && (
                  <div className="flex items-center justify-between text-label-sm text-text-secondary">
                    <span>Drag slider to reveal future biological projection</span>
                    <Button
                      variant="subtle"
                      size="small"
                      iconStart={<Download size={14} />}
                      onClick={() => handleDownload(activeAfterImage, currentHorizonInfo.label)}
                    >
                      Download {currentHorizonInfo.label}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-md">
                {HORIZONS.map((h) => {
                  const img = progressions[h.key];
                  const stageYrs = parseInt(h.key.replace("yr", ""), 10);
                  const targetAge = Math.round(chronoAge + stageYrs);
                  return (
                    <div
                      key={h.key}
                      onClick={() => { setSelectedHorizon(h.key); setViewMode("slider"); }}
                      className={cn(
                        "group relative flex aspect-[3/4] cursor-pointer flex-col overflow-hidden rounded-corner-md border-2 transition-colors",
                        selectedHorizon === h.key
                          ? "border-brand-primary"
                          : "border-border-secondary hover:border-brand-primary"
                      )}
                    >
                      {img ? (
                        <img
                          src={img}
                          alt={h.label}
                          className="size-full object-contain bg-bg-subtle"
                        />
                      ) : (
                        <div className="flex size-full flex-col items-center justify-center bg-bg-subtle p-md text-center text-text-secondary">
                          <Clock size={20} className="mb-xs text-brand-primary" />
                          <span className="text-label-sm font-semibold">{h.label}</span>
                          <span className="text-video-title">Age ~{targetAge}y</span>
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-surface-dark/80 to-transparent p-sm text-on-brand">
                        <p className="text-label-sm font-bold">{h.label}</p>
                        <p className="text-video-title opacity-80">Projected Age: {targetAge} yrs</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Run Projections CTA Banner if not yet synthesized */}
            {!hasProgressions && sessionId && (
              <div className="flex flex-col gap-md rounded-corner-md border border-brand-primary/30 bg-brand-tint/30 p-lg">
                <div className="flex items-center gap-sm text-text-primary">
                  <AgeProgressIcon className="size-5 text-brand-primary" strokeWidth={ICON_STROKE} />
                  <span className="text-label font-bold">Ready to Generate Future Projections</span>
                </div>
                <p className="text-label-sm text-text-secondary">
                  Your local VitalEdge backend will generate 4 milestone previews (+5, +10, +20, +30 yrs) using the selected engine.
                </p>
                <div className="flex items-center gap-md">
                  <Button
                    variant="primary"
                    iconStart={generating ? <RefreshCw className="animate-spin" size={16} strokeWidth={ICON_STROKE} /> : <AgeProgressIcon className="size-4" strokeWidth={ICON_STROKE} />}
                    disabled={generating}
                    onClick={() => onGenerateProgression(sessionId, engineModel, facialHair)}
                    className="shadow-cta"
                  >
                    {generating ? "Synthesizing 4-Stage Projections…" : "Start Local GPU Synthesis"}
                  </Button>
                  <span className="text-video-title text-text-secondary">~6-12 sec on NVIDIA RTX GPU</span>
                </div>
              </div>
            )}
          </div>

          {/* Controls & Configuration Sidebar */}
          <div className="flex flex-col gap-2xl studio-panel rounded-corner-lg border border-border-secondary p-lg sm:p-xl md:p-3xl xl:col-span-4">
            <div className="flex flex-col gap-xs">
              <h3 className="text-heading font-semibold text-text-primary">Horizon Milestones</h3>
              <p className="text-label-sm text-text-secondary">
                Select a progression horizon to inspect in the slider.
              </p>
            </div>

            {/* Horizon Selection Buttons */}
            <div className="flex flex-col gap-sm">
              {HORIZONS.map((h) => {
                const isSelected = selectedHorizon === h.key;
                const stageYrs = parseInt(h.key.replace("yr", ""), 10);
                const targetAge = Math.round(chronoAge + stageYrs);
                const isGenerated = Boolean(progressions[h.key]);

                return (
                  <button
                    key={h.key}
                    type="button"
                    onClick={() => setSelectedHorizon(h.key)}
                    className={cn(
                      "flex flex-col gap-1 rounded-corner-md border p-md text-left transition-colors",
                      isSelected
                        ? "border-brand-primary bg-brand-tint/40 shadow-sm"
                        : "border-border-secondary hover:border-border-primary bg-surface-bg"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn("text-label-sm font-bold", isSelected ? "text-brand-dark" : "text-text-primary")}>
                        {h.label}
                      </span>
                      <span className={cn("rounded-corner-full px-sm py-0.5 text-video-title font-semibold", isGenerated ? "bg-brand-primary text-on-brand" : "bg-bg-subtle text-text-secondary")}>
                        ~{targetAge} yrs
                      </span>
                    </div>
                    <span className="text-video-title text-text-secondary">{h.desc}</span>
                  </button>
                );
              })}
            </div>

            {/* Facial Hair / Graying Style Selector */}
            <div className="flex flex-col gap-sm">
              <label className="text-label-sm font-semibold text-text-primary">
                Facial Hair / Maturation Pattern
              </label>
              <div className="flex flex-col gap-xs">
                {FACIAL_HAIR_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-corner-md border p-md text-label-sm transition-colors",
                      facialHair === opt.value
                        ? "border-brand-primary bg-brand-tint/30 text-text-primary font-semibold"
                        : "border-border-secondary hover:border-border-primary text-text-secondary"
                    )}
                  >
                    <span>{opt.label}</span>
                    <input
                      type="radio"
                      name="progression-facial-hair"
                      value={opt.value}
                      checked={facialHair === opt.value}
                      onChange={() => setFacialHair(opt.value)}
                      className="text-brand-primary"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Local Engine Selector */}
            <div className="flex flex-col gap-sm">
              <label className="text-label-sm font-semibold text-text-primary">
                Inference Engine
              </label>
              <select
                value={engineModel}
                onChange={(e) => setEngineModel(e.target.value)}
                className="rounded-corner-md border border-border-primary bg-surface-bg px-md py-sm text-label-sm text-text-primary"
              >
                <option value="opencv">OpenCV landmark morph (CPU recommended)</option>
                <option value="local_sd">Local Stable Diffusion (GPU optional)</option>
                <option value="ipcgans">IPCGAN ONNX (if installed)</option>
              </select>
            </div>

            {sessionId ? (
              <Button
                variant="primary"
                iconStart={generating ? <RefreshCw className="animate-spin" size={16} strokeWidth={ICON_STROKE} /> : <AgeProgressIcon className="size-4" strokeWidth={ICON_STROKE} />}
                disabled={generating}
                onClick={() => onGenerateProgression(sessionId, engineModel, facialHair)}
                className="mt-auto w-full shadow-cta"
              >
                {generating
                  ? engineModel === "local_sd"
                    ? "Running Local SD on GPU…"
                    : "Generating progressions…"
                  : hasProgressions
                  ? "Regenerate Previews"
                  : "Generate 4-Stage Previews"}
              </Button>
            ) : (
              <Button
                variant="neutral"
                onClick={onNavigateToAnalysis}
                className="mt-auto w-full"
              >
                ← Ingest Portrait First
              </Button>
            )}
          </div>
        </section>
      ) : (
        <div className="studio-panel flex flex-col gap-xl rounded-corner-lg border border-border-primary/70 p-lg sm:p-xl md:p-2xl">
          <div className="flex items-start justify-between gap-md border-b border-border-secondary pb-md">
            <div>
              <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Progression</p>
              <h3 className="mt-xs text-heading font-semibold text-text-primary">No subject loaded</h3>
            </div>
            <AgeProgressIcon className="size-6 shrink-0 text-brand-primary" strokeWidth={ICON_STROKE} />
          </div>
          <p className="max-w-copy text-label text-text-secondary">
            Run a bio-age diagnostic first. Progression previews need a calibrated session and frontal portrait.
          </p>
          <div className="border-t border-border-secondary pt-md">
            <Button variant="primary" onClick={onNavigateToAnalysis} className="shadow-cta">
              Open Bio-Age Diagnostic →
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
