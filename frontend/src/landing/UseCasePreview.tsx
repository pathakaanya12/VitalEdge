import type { ReactNode } from "react";
import { Badge, cn } from "@figma/astraui";
import { Lock, ScanFace, Shield, ShieldCheck } from "lucide-react";
import { BeforeAfter } from "../components/BeforeAfter";
import { AgeProgressIcon, ICON_STROKE } from "../components/icons";
import type { UseCase } from "./content";

function Frame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative aspect-[4/3] w-full overflow-hidden rounded-[calc(var(--corner-lg,16px)-6px)] bg-bg-subtle",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Bio-age: chrono vs bio report overlay on a dedicated demo portrait. */
function BioAgePreview({ image }: { image: string }) {
  return (
    <Frame>
      <img src={image} alt="" className="absolute inset-0 size-full object-cover object-[center_15%]" />
      <div className="photo-glass-sheen" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 via-black/25 to-transparent px-lg pb-lg pt-4xl text-on-brand">
        <div className="landing-chip-glass rounded-corner-lg px-md py-md text-text-primary">
          <p className="text-label-sm text-text-secondary">Biological age report</p>
          <div className="mt-sm flex flex-wrap items-end gap-lg">
            <div>
              <p className="text-label-sm text-text-secondary">Chronological</p>
              <p className="text-title font-semibold tabular-nums">28 yr</p>
            </div>
            <div>
              <p className="text-label-sm text-text-secondary">Biological</p>
              <p className="text-title font-semibold tabular-nums text-brand-primary">19.5 yr</p>
            </div>
            <span className="rounded-corner-full bg-brand-primary px-md py-1 text-video-title font-semibold text-white">
              Decelerated −8.5
            </span>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/** Recognition: same subject young vs mildly aged identity still obvious. */
function RecognitionPreview({ enroll, verify }: { enroll: string; verify: string }) {
  return (
    <Frame className="grid grid-cols-2 gap-px bg-white/40">
      <div className="relative min-h-0 overflow-hidden bg-bg-subtle">
        <img src={enroll} alt="" className="absolute inset-0 size-full object-cover object-[center_18%]" />
        <div className="photo-glass-sheen" aria-hidden />
        <div className="absolute left-3 top-3">
          <span className="landing-chip-glass rounded-corner-full px-md py-1 text-video-title font-semibold text-text-primary">
            Enrolled
          </span>
        </div>
      </div>
      <div className="relative min-h-0 overflow-hidden bg-bg-subtle">
        <img src={verify} alt="" className="absolute inset-0 size-full object-cover object-[center_18%]" />
        <div className="photo-glass-sheen" aria-hidden />
        <div className="absolute right-3 top-3">
          <span className="rounded-corner-full border border-white/50 bg-brand-primary/90 px-md py-1 text-video-title font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-md">
            Probe +20 years
          </span>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-md">
        <span className="landing-chip-glass inline-flex max-w-full items-center gap-sm rounded-corner-full px-lg py-sm text-label-sm font-semibold text-text-primary">
          <ShieldCheck size={16} className="shrink-0 text-brand-primary" />
          ArcFace match 0.87
        </span>
      </div>
    </Frame>
  );
}

/** Dermal biomarkers: mesh baked into image (MediaPipe-aligned); slim metric strip. */
function BiomarkerPreview({ image }: { image: string }) {
  const rows = [
    { label: "Smoothness", value: "High" },
    { label: "Symmetry", value: "0.91" },
    { label: "Texture", value: "0.88" },
    { label: "Eye open", value: "0.94" },
  ];
  return (
    <Frame>
      <img src={image} alt="" className="absolute inset-0 size-full object-cover object-center" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-sm pb-sm pt-lg">
        <p className="mb-0.5 text-[10px] font-medium text-on-brand/80">MediaPipe dermal read</p>
        <div className="grid grid-cols-4 gap-xs">
          {rows.map((r) => (
            <div
              key={r.label}
              className="landing-chip-glass rounded-corner-sm px-xs py-0.5 text-center text-text-primary"
            >
              <p className="truncate text-[9px] leading-tight text-text-secondary">{r.label}</p>
              <p className="text-[12px] font-semibold leading-tight tabular-nums text-brand-primary">{r.value}</p>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/** Local private: readable copy, no word-stack. */
function PrivacyPreview({ image }: { image: string }) {
  return (
    <Frame>
      <img src={image} alt="" className="absolute inset-0 size-full object-cover object-[center_20%]" />
      <div className="absolute inset-0 bg-black/45" />
      <div className="absolute inset-0 flex items-center justify-center p-lg sm:p-xl">
        <div className="landing-glass w-full max-w-panel rounded-corner-lg border border-border-primary px-lg py-xl text-center text-text-primary">
          <Lock size={24} className="mx-auto text-brand-primary" />
          <p className="mt-md text-heading font-semibold">Stays on this machine</p>
          <ul className="mt-md space-y-xs text-left text-label-sm text-text-secondary">
            <li>FastAPI + ONNX Runtime locally</li>
            <li>No SaaS upload of portraits</li>
            <li>Embeddings never leave your GPU</li>
          </ul>
          <div className="mt-lg flex flex-wrap justify-center gap-sm">
            <Badge label="Local only" variant="brand" />
            <Badge label="ONNX" />
            <Badge label="No cloud" />
          </div>
        </div>
      </div>
    </Frame>
  );
}

export function UseCasePreview({ item }: { item: UseCase }) {
  switch (item.preview) {
    case "forecast":
      return (
        <BeforeAfter
          image={item.image}
          afterImage={item.afterImage}
          alt={item.title}
          beforeLabel={item.beforeLabel}
          afterLabel={item.afterLabel}
          frameClassName="aspect-[4/3]"
          sweep
        />
      );
    case "recognition":
      return <RecognitionPreview enroll={item.image} verify={item.afterImage || item.image} />;
    case "biomarkers":
      return <BiomarkerPreview image={item.image} />;
    case "privacy":
      return <PrivacyPreview image={item.image} />;
    case "bioage":
    default:
      return <BioAgePreview image={item.image} />;
  }
}

export function useCaseCta(item: UseCase): {
  label: string;
  view: "analysis" | "recognition" | "progression" | "history";
  icon: "activity" | "shield" | "scan" | "lock";
} {
  switch (item.preview) {
    case "recognition":
      return { label: "Open Face Recognition", view: "recognition", icon: "shield" };
    case "biomarkers":
      return { label: "Inspect Biomarkers", view: "analysis", icon: "scan" };
    case "privacy":
      return { label: "Run Local Analysis", view: "analysis", icon: "lock" };
    case "forecast":
      return { label: "Preview Age Progression", view: "progression", icon: "activity" };
    default:
      return { label: "Launch Biomarker Diagnostic", view: "analysis", icon: "activity" };
  }
}

export function CtaIcon({ name }: { name: ReturnType<typeof useCaseCta>["icon"] }) {
  const cls = "size-5";
  if (name === "shield") return <Shield className={cls} strokeWidth={ICON_STROKE} absoluteStrokeWidth />;
  if (name === "scan") return <ScanFace className={cls} strokeWidth={ICON_STROKE} absoluteStrokeWidth />;
  if (name === "lock") return <Lock className={cls} strokeWidth={ICON_STROKE} absoluteStrokeWidth />;
  return <AgeProgressIcon className={cls} strokeWidth={ICON_STROKE} />;
}
