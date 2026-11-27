import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Badge, Button, InputField, Tooltip, cn } from "@figma/astraui";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  HeartPulse,
  Lightbulb,
  RefreshCw,
  Scale,
  ScanFace,
  X,
} from "lucide-react";
import { analyzeFace, type AnalyzeResponse } from "../api/client";
import { PageHeader } from "./PageHeader";

/** Same male subject age progression not mixed Unsplash faces. */
const BENCHMARK_SAMPLES = [
  { name: "Male subject baseline", url: "/samples/before.jpg", age: 25 },
  { name: "Male subject +10 years", url: "/samples/after_10.jpg", age: 35 },
  { name: "Male subject +20 years", url: "/samples/after_20.jpg", age: 45 },
  { name: "Male subject +30 years", url: "/samples/after_30.jpg", age: 55 },
];

interface AnalysisViewProps {
  currentPhoto: { image: string; name: string } | null;
  currentFile: File | null;
  analysis: AnalyzeResponse | null;
  chronologicalAge: number;
  onPhotoSelected: (photo: { image: string; name: string }, file: File | null) => void;
  onAgeChange: (age: number) => void;
  onAnalysisComplete: (res: AnalyzeResponse) => void;
  onNavigateToProgression: () => void;
}

export function AnalysisView({
  currentPhoto,
  currentFile,
  analysis,
  chronologicalAge,
  onPhotoSelected,
  onAgeChange,
  onAnalysisComplete,
  onNavigateToProgression,
}: AnalysisViewProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [step, setStep] = useState(0);

  const STEPS = [
    "Ingesting portrait & verifying optical resolution…",
    "Detecting 468 landmark coordinates (MediaPipe FaceMesh)…",
    "Extracting deep dermal biomarkers & biological age…",
    "Calibrating longitudinal age acceleration pace…",
  ];

  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file (JPG, PNG, or WebP).");
      return;
    }
    setError(null);
    const photoData = {
      image: URL.createObjectURL(file),
      name: file.name.replace(/\.[^.]+$/, ""),
    };
    onPhotoSelected(photoData, file);
    await triggerAnalysis(file, photoData.name, chronologicalAge);
  };

  const handleSampleSelect = async (sample: typeof BENCHMARK_SAMPLES[0]) => {
    try {
      setError(null);
      setAnalyzing(true);
      setStep(0);
      onAgeChange(sample.age);
      const resp = await fetch(sample.url);
      const blob = await resp.blob();
      const ext = sample.url.endsWith(".png") ? "png" : "jpg";
      const mime = blob.type || (ext === "png" ? "image/png" : "image/jpeg");
      const file = new File([blob], `${sample.name}.${ext}`, { type: mime });
      const photoData = { image: sample.url, name: sample.name };
      onPhotoSelected(photoData, file);
      await triggerAnalysis(file, sample.name, sample.age);
    } catch (err: any) {
      setAnalyzing(false);
      setError("Failed to load sample image.");
    }
  };

  const triggerAnalysis = async (file: File, name: string, age: number) => {
    setAnalyzing(true);
    setStep(0);
    const timer = setInterval(() => {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
    }, 600);

    try {
      // Pass file.name (with extension) UI display name may have extension stripped.
      const res = await analyzeFace(file, file instanceof File ? file.name : `${name}.jpg`, age);
      clearInterval(timer);
      if (!res.success) {
        setError(res.message || "No face detected. Please ensure a clear frontal portrait.");
        setAnalyzing(false);
        return;
      }
      onAnalysisComplete(res);
      setAnalyzing(false);
    } catch (err: any) {
      clearInterval(timer);
      setAnalyzing(false);
      console.warn("Backend error:", err);
      setError(
        err?.message?.includes("Failed to fetch")
          ? "VitalEdge backend is offline. Start it with run_backend.bat (http://127.0.0.1:8000), then keep this Vite app on port 5173."
          : err?.message || "Analysis request failed."
      );
    }
  };

  const agePred = analysis?.age_prediction;
  const accel = analysis?.acceleration;
  const features = analysis?.facial_features;
  const bioAge = agePred?.biological_age ?? chronologicalAge;
  const score = accel?.score ?? 0;
  const isDecelerated = bioAge <= chronologicalAge;

  return (
    <div className="flex flex-col gap-xl sm:gap-2xl md:gap-3xl">
      <PageHeader
        eyebrow="VitalEdge Diagnostic"
        title="Biological Age & Facial Biomarkers"
        description="Frontal portrait in → MediaPipe landmarks, InsightFace bio-age, and Age Acceleration Score out."
        aside={
          <div className="hidden text-right md:block">
            <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Pipeline</p>
            <p className="mt-xs text-label-sm text-text-secondary">MediaPipe 468 InsightFace ArcFace</p>
          </div>
        }
      />

      {/* Top Section: Upload / Ingestion & Subject Controls */}
      <section className="grid grid-cols-1 gap-lg sm:gap-xl lg:grid-cols-12 lg:gap-2xl">
        {/* Left: Portrait Upload & Preview */}
        <div className="studio-panel flex flex-col gap-lg rounded-corner-lg border border-border-primary/70 p-lg sm:gap-xl sm:p-xl lg:col-span-5">
          <div className="flex items-center justify-between gap-md border-b border-border-secondary pb-md">
            <div>
              <span className="text-label font-semibold text-text-primary">Subject Portrait</span>
              <p className="text-video-title text-text-tertiary">Capture ingest calibrate</p>
            </div>
            {currentPhoto && (
              <Button
                variant="subtle"
                size="small"
                iconStart={<X size={14} />}
                onClick={() => onPhotoSelected({ image: "", name: "" }, null)}
                className="text-text-secondary hover:text-danger"
              >
                Clear
              </Button>
            )}
          </div>

          {currentPhoto?.image ? (
            <div className="relative aspect-[4/3] overflow-hidden rounded-corner-md border border-border-primary bg-bg-subtle">
              <img
                src={currentPhoto.image}
                alt={currentPhoto.name}
                className="size-full object-cover"
              />
              {analyzing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-dark/70 p-lg text-center backdrop-blur-sm">
                  <RefreshCw size={28} className="animate-spin text-brand-primary mb-md" />
                  <p className="text-label font-semibold text-on-brand">{STEPS[step]}</p>
                  <p className="text-video-title text-on-brand/70 mt-xs">Running MediaPipe 468 & InsightFace</p>
                </div>
              )}
            </div>
          ) : (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files?.[0]) handleFileUpload(e.dataTransfer.files[0]);
              }}
              onClick={() => document.getElementById("portrait-input")?.click()}
              className={cn(
                "group relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-md rounded-corner-md bg-surface-secondary-bg/80 p-xl text-center transition-colors",
                dragging
                  ? "bg-brand-tint/50 ring-1 ring-brand-primary"
                  : "hover:bg-brand-tint/25"
              )}
            >
              {/* Clinical frame corners */}
              <span aria-hidden className="pointer-events-none absolute left-3 top-3 size-4 border-l border-t border-text-primary/35" />
              <span aria-hidden className="pointer-events-none absolute right-3 top-3 size-4 border-r border-t border-text-primary/35" />
              <span aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-4 border-b border-l border-text-primary/35" />
              <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 size-4 border-b border-r border-text-primary/35" />
              <input
                id="portrait-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
                }}
              />
              <ScanFace className="size-8 text-brand-primary" strokeWidth={1.5} absoluteStrokeWidth />
              <div>
                <p className="text-label font-semibold text-text-primary">
                  Drop frontal portrait, or <span className="text-brand-primary underline-offset-2 group-hover:underline">browse</span>
                </p>
                <p className="mt-0.5 text-video-title text-text-secondary">
                  Neutral expression JPG / PNG / WebP
                </p>
              </div>
            </div>
          )}

          {/* Chronological Age Baseline Input */}
          <div className="flex flex-col gap-md border-t border-border-secondary pt-lg sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col">
              <span className="flex items-center gap-xs text-label-sm font-semibold text-text-primary">
                <Clock size={14} className="shrink-0 text-brand-primary" strokeWidth={1.5} /> Chronological age
              </span>
              <span className="text-video-title text-text-secondary">
                Calendar age used for acceleration score
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-xs self-end sm:self-auto">
              <button
                type="button"
                onClick={() => onAgeChange(Math.max(1, chronologicalAge - 1))}
                className="flex size-8 items-center justify-center rounded-corner-sm border border-border-primary bg-surface-bg font-bold text-text-primary hover:bg-surface-hover"
              >
                -
              </button>
              <span className="min-w-10 text-center text-label font-bold text-brand-primary">
                {chronologicalAge}
              </span>
              <button
                type="button"
                onClick={() => onAgeChange(Math.min(100, chronologicalAge + 1))}
                className="flex size-8 items-center justify-center rounded-corner-sm border border-border-primary bg-surface-bg font-bold text-text-primary hover:bg-surface-hover"
              >
                +
              </button>
              <span className="pl-xs text-label-sm text-text-secondary">yrs</span>
            </div>
          </div>

          {/* Re-analyze Button if photo is present */}
          {currentPhoto?.image && currentFile && (
            <Button
              variant="neutral"
              size="small"
              iconStart={<RefreshCw size={14} className={analyzing ? "animate-spin" : ""} />}
              disabled={analyzing}
              onClick={() => triggerAnalysis(currentFile, currentPhoto.name, chronologicalAge)}
              className="w-full"
            >
              {analyzing ? "Running Diagnostic…" : "Re-Calculate Biological Age"}
            </Button>
          )}

          {/* Benchmark Presets */}
          <div className="flex flex-col gap-sm">
            <span className="text-video-title font-medium text-text-secondary">
              Or load a benchmark test cohort:
            </span>
            <div className="grid grid-cols-2 gap-sm sm:grid-cols-4">
              {BENCHMARK_SAMPLES.map((sample) => (
                <div
                  key={sample.name}
                  onClick={() => handleSampleSelect(sample)}
                  className="group relative aspect-square cursor-pointer overflow-hidden rounded-corner-sm border border-border-secondary hover:border-brand-primary"
                >
                  <img src={sample.url} alt={sample.name} className="size-full object-cover transition-transform group-hover:scale-105" />
                  <span className="absolute inset-x-0 bottom-0 bg-surface-dark/70 px-xs py-0.5 text-center text-[10px] font-medium text-on-brand truncate">
                    {sample.age}y
                  </span>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-sm rounded-corner-md border border-danger/30 bg-danger/10 p-md text-label-sm text-danger">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Right: Biological Report / Results */}
        <div className="flex flex-col gap-xl lg:col-span-7">
          {analysis?.age_prediction ? (
            <div className="flex flex-col gap-xl">
              {/* Top 4 Metrics Cards */}
              <div className="grid grid-cols-2 gap-md sm:grid-cols-4">
                <div className="flex flex-col rounded-corner-md border border-border-secondary bg-surface-bg p-lg shadow-sm">
                  <span className="flex items-center gap-xs text-video-title font-medium text-text-secondary">
                    <Activity size={13} className="text-brand-primary" /> Biological Age
                  </span>
                  <p className="mt-xs text-display font-bold text-text-primary">
                    {bioAge.toFixed(1)} <span className="text-label-sm font-normal text-text-secondary">yrs</span>
                  </p>
                  <span className={cn("text-video-title font-semibold mt-auto", isDecelerated ? "text-brand-primary" : "text-danger")}>
                    {Math.abs(bioAge - chronologicalAge).toFixed(1)} yrs {isDecelerated ? "younger" : "older"}
                  </span>
                </div>

                <div className="flex flex-col rounded-corner-md border border-border-secondary bg-surface-bg p-lg shadow-sm">
                  <span className="flex items-center gap-xs text-video-title font-medium text-text-secondary">
                    <Clock size={13} className="text-text-secondary" /> Chronological
                  </span>
                  <p className="mt-xs text-display font-bold text-text-primary">
                    {chronologicalAge} <span className="text-label-sm font-normal text-text-secondary">yrs</span>
                  </p>
                  <span className="text-video-title text-text-secondary mt-auto">Calendar Baseline</span>
                </div>

                <div className="flex flex-col rounded-corner-md border border-border-secondary bg-surface-bg p-lg shadow-sm">
                  <span className="flex items-center gap-xs text-video-title font-medium text-text-secondary">
                    <HeartPulse size={13} className="text-brand-primary" /> Acceleration
                  </span>
                  <p className="mt-xs text-display font-bold text-brand-primary">
                    {score >= 0 ? `+${score.toFixed(1)}` : score.toFixed(1)}
                  </p>
                  <span className="text-video-title text-text-secondary mt-auto">
                    {accel?.percentile ? `${accel.percentile}th percentile` : "Calibrated pace"}
                  </span>
                </div>

                <div className="flex flex-col rounded-corner-md border border-border-secondary bg-surface-bg p-lg shadow-sm">
                  <span className="flex items-center gap-xs text-video-title font-medium text-text-secondary">
                    <Scale size={13} className="text-text-secondary" /> Status
                  </span>
                  <div className="mt-xs">
                    <Badge
                      label={`${accel?.emoji || "✅"} ${accel?.status || "Normal"}`}
                      variant={isDecelerated ? "brand" : "neutral"}
                    />
                  </div>
                  <span className="text-video-title text-text-secondary mt-auto">
                    Confidence: {Math.round((agePred.confidence || 0.88) * 100)}%
                  </span>
                </div>
              </div>

              {/* Acceleration Pace Interpretation & 95% Confidence Bounds */}
              <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
                <div className="flex flex-col justify-between rounded-corner-md border border-border-secondary bg-surface-bg p-lg">
                  <div>
                    <span className="text-label-sm font-semibold text-text-primary">Aging Pace Assessment</span>
                    <p className="text-label text-text-secondary mt-xs">
                      {accel?.interpretation || "Facial dermal metrics indicate a well-maintained biological age relative to chronological baseline."}
                    </p>
                  </div>
                  <div className="mt-md flex items-center gap-md border-t border-border-secondary pt-sm text-video-title text-text-secondary">
                    <span className="flex items-center gap-xs">
                      <CheckCircle2 size={13} className="text-brand-primary" /> 468 Topological Points
                    </span>
                    <span className="flex items-center gap-xs">
                      <Cpu size={13} className="text-brand-primary" /> On-Device InsightFace
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-corner-md border border-border-secondary bg-surface-bg p-lg">
                  <div>
                    <span className="text-label-sm font-semibold text-text-primary">Prediction Bounds</span>
                    <p className="text-section font-bold text-brand-dark mt-xs">
                      {(agePred.age_range_low ?? bioAge - 2.5).toFixed(1)} to {(agePred.age_range_high ?? bioAge + 2.5).toFixed(1)}{" "}
                      <span className="text-label-sm font-normal text-text-secondary">yrs</span>
                    </p>
                    <p className="text-video-title text-text-secondary mt-0.5">
                      Plausibility band from the calibrated age predictor.
                    </p>
                  </div>
                  <div className="mt-md flex items-center justify-between border-t border-border-secondary pt-sm text-video-title text-text-secondary">
                    <span>Engine: {agePred.model_used || "InsightFace GenderAge"}</span>
                    <span className="font-semibold text-brand-primary">
                      {Math.round((agePred.confidence || 0.85) * 100)}% conf.
                    </span>
                  </div>
                </div>
              </div>

              {/* Dermal Biomarkers & Wrinkle Breakdown */}
              <div className="flex flex-col gap-md rounded-corner-md border border-border-secondary bg-surface-bg p-xl">
                <span className="text-label font-semibold text-text-primary">Dermal Biomarker Matrix</span>
                <div className="grid grid-cols-2 gap-lg sm:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-video-title text-text-secondary">Forehead Wrinkle Index</span>
                    <span className="text-label font-bold text-text-primary">
                      {((features?.wrinkle_scores?.forehead ?? 0.15) * 100).toFixed(0)} / 100
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-corner-full bg-bg-subtle">
                      <div className="h-full bg-brand-primary" style={{ width: `${Math.min(100, (features?.wrinkle_scores?.forehead ?? 0.15) * 100)}%` }} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-video-title text-text-secondary">Crow's Feet (Periorbital)</span>
                    <span className="text-label font-bold text-text-primary">
                      {((features?.wrinkle_scores?.left_eye_corner ?? 0.18) * 100).toFixed(0)} / 100
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-corner-full bg-bg-subtle">
                      <div className="h-full bg-brand-primary" style={{ width: `${Math.min(100, (features?.wrinkle_scores?.left_eye_corner ?? 0.18) * 100)}%` }} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-video-title text-text-secondary">Nasolabial Fold Depth</span>
                    <span className="text-label font-bold text-text-primary">
                      {((features?.wrinkle_scores?.nasolabial_left ?? 0.22) * 100).toFixed(0)} / 100
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-corner-full bg-bg-subtle">
                      <div className="h-full bg-brand-primary" style={{ width: `${Math.min(100, (features?.wrinkle_scores?.nasolabial_left ?? 0.22) * 100)}%` }} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-video-title text-text-secondary">Skin Uniformity</span>
                    <span className="text-label font-bold text-text-primary">
                      {((features?.skin_tone?.uniformity ?? 0.85) * 100).toFixed(0)}%
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-corner-full bg-bg-subtle">
                      <div className="h-full bg-brand-primary" style={{ width: `${Math.min(100, (features?.skin_tone?.uniformity ?? 0.85) * 100)}%` }} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-video-title text-text-secondary">Eye Openness Symmetry</span>
                    <span className="text-label font-bold text-text-primary">
                      {((features?.eye_features?.left_eye_openness ?? 0.92) * 100).toFixed(0)}%
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-corner-full bg-bg-subtle">
                      <div className="h-full bg-brand-primary" style={{ width: `${Math.min(100, (features?.eye_features?.left_eye_openness ?? 0.92) * 100)}%` }} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-video-title text-text-secondary">Cranial Symmetry</span>
                    <span className="text-label font-bold text-text-primary">
                      {((features?.symmetry_score ?? 0.94) * 100).toFixed(0)}%
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-corner-full bg-bg-subtle">
                      <div className="h-full bg-brand-primary" style={{ width: `${Math.min(100, (features?.symmetry_score ?? 0.94) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Personalized Health Recommendations */}
              {accel?.health_tips && accel.health_tips.length > 0 && (
                <div className="flex flex-col gap-md rounded-corner-md border border-border-secondary bg-surface-bg p-xl">
                  <span className="flex items-center gap-xs text-label font-semibold text-text-primary">
                    <Lightbulb size={16} className="text-brand-primary" /> Personalized Longevity Recommendations
                  </span>
                  <div className="grid grid-cols-1 gap-sm sm:grid-cols-2">
                    {accel.health_tips.map((tip, idx) => (
                      <div key={idx} className="flex items-start gap-xs rounded-corner-sm bg-surface-secondary-bg p-md text-label-sm text-text-secondary">
                        <span className="text-brand-primary">💡</span>
                        <span>{tip}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-between gap-md rounded-corner-lg bg-brand-primary p-xl text-on-brand shadow-cta">
                <div>
                  <h3 className="text-section font-bold text-on-brand">Optional: Age Progression Preview</h3>
                  <p className="text-label-sm text-on-brand/90 mt-0.5">
                    Generate landmark-guided +5 / +10 / +20 / +30 year previews (defaults to offline OpenCV).
                  </p>
                </div>
                <Button
                  variant="neutral"
                  size="medium"
                  iconEnd={<ArrowRight size={16} />}
                  onClick={onNavigateToProgression}
                  className="shrink-0 bg-surface-bg text-brand-dark hover:bg-surface-hover font-semibold"
                >
                  Open Progression →
                </Button>
              </div>
            </div>
          ) : (
            <div className="studio-panel flex h-fit w-full flex-col gap-lg rounded-corner-lg border border-border-primary/70 p-lg sm:p-xl">
              <div className="flex items-start justify-between gap-md border-b border-border-secondary pb-md">
                <div>
                  <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Report</p>
                  <h3 className="mt-xs text-heading font-semibold text-text-primary">Awaiting subject</h3>
                </div>
                <ScanFace className="size-6 shrink-0 text-brand-primary" strokeWidth={1.5} absoluteStrokeWidth />
              </div>
              <ol className="flex flex-col gap-sm text-left">
                {[
                  "Load a frontal portrait or pick a benchmark cohort",
                  "Confirm chronological age baseline",
                  "Run diagnostic bio-age, acceleration, dermal matrix",
                ].map((step, i) => (
                  <li key={step} className="flex items-start gap-md text-label text-text-secondary">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-corner-sm border border-border-primary text-video-title font-semibold text-text-primary">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="border-t border-border-secondary pt-md text-video-title text-text-tertiary">
                Output appears here once landmarks and InsightFace age are calibrated.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
