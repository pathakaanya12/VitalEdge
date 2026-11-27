import { useEffect, useRef, useState } from "react";
import { animate, useInView } from "motion/react";
import { ScanFace } from "lucide-react";
import { ICON_STROKE } from "../components/icons";
import { MODELS, STATS } from "./content";
import { Stagger, StaggerItem } from "./motion";
import { SectionHeading } from "./SectionHeading";

function CountUp({ value, decimals, suffix }: { value: number; decimals: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, {
      duration: 1.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: setDisplay,
    });
    return () => controls.stop();
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export function Proof() {
  return (
    <section id="models" className="scroll-mt-header flex flex-col gap-2xl pt-2xl pb-3xl md:gap-3xl md:pt-3xl md:pb-4xl">
      <div className="px-xl md:px-3xl">
        <SectionHeading
          eyebrow="Clinical Technology Stack"
          title="Models that power the VitalEdge studio"
          description="InsightFace, MediaPipe, ArcFace, and OpenCV run through your local FastAPI + ONNX Runtime stack no cloud SaaS required."
        />
      </div>

      <div className="relative flex overflow-hidden border-y border-border-primary bg-white/50 py-2xl">
        <div className="flex w-max animate-marquee-slow items-center gap-3xl pr-3xl">
          {[...MODELS, ...MODELS].map((model, i) => (
            <span
              key={`${model}-${i}`}
              aria-hidden={i >= MODELS.length || undefined}
              className="flex shrink-0 items-center gap-3xl text-title font-semibold text-text-primary md:text-section"
            >
              {model}
              <ScanFace className="size-5 text-brand-primary" strokeWidth={ICON_STROKE} absoluteStrokeWidth />
            </span>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-brand-tertiary to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-brand-tertiary to-transparent" />
      </div>

      <Stagger className="mx-auto grid w-full max-w-page grid-cols-2 gap-xl px-xl md:grid-cols-4 md:px-3xl">
        {STATS.map((stat) => (
          <StaggerItem
            key={stat.label}
            className="landing-card-glass flex flex-col gap-xs rounded-corner-lg p-2xl"
          >
            <span className="text-section font-semibold text-text-primary">
              <CountUp value={stat.value} decimals={stat.decimals} suffix={stat.suffix} />
            </span>
            <span className="text-label-sm text-text-secondary">{stat.label}</span>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
