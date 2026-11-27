import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { Button } from "@figma/astraui";
import { ArrowRight, Clock, ScanFace, Shield } from "lucide-react";
import { AgeProgressIcon, ICON_STROKE } from "../components/icons";
import { FEATURES, type Feature } from "./content";
import { SectionHeading } from "./SectionHeading";
import type { StartHandler } from "./types";

const SCALE_STEP = 0.04;

function featureIcon(view: Feature["view"]): ReactNode {
  const cls = "size-4";
  if (view === "recognition") return <Shield className={cls} strokeWidth={ICON_STROKE} absoluteStrokeWidth />;
  if (view === "history") return <Clock className={cls} strokeWidth={ICON_STROKE} absoluteStrokeWidth />;
  if (view === "progression") return <AgeProgressIcon className={cls} strokeWidth={ICON_STROKE} />;
  return <ScanFace className={cls} strokeWidth={ICON_STROKE} absoluteStrokeWidth />;
}

function FeatureCard({
  feature,
  index,
  total,
  progress,
  onStart,
}: {
  feature: Feature;
  index: number;
  total: number;
  progress: MotionValue<number>;
  onStart: StartHandler;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  // Image settles from zoomed-in as the card arrives.
  const { scrollYProgress: arrive } = useScroll({
    target: wrapper,
    offset: ["start end", "start start"],
  });
  const imageScale = useTransform(arrive, [0, 1], [1.3, 1]);
  // Earlier cards shrink and dim as later ones stack on top of them.
  const targetScale = 1 - (total - 1 - index) * SCALE_STEP;
  const scale = useTransform(progress, [index / total, 1], [1, targetScale]);
  const dim = useTransform(progress, [index / total, 1], [0, (total - 1 - index) * 0.06]);

  const counter = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

  return (
    <div
      ref={wrapper}
      className={
        index === total - 1
          ? "relative flex items-start justify-center pb-2xl pt-xl md:pb-3xl md:pt-2xl"
          : "sticky top-0 flex min-h-[auto] items-start justify-center pt-lg sm:min-h-[60svh] sm:pt-xl md:min-h-[75svh] md:pt-2xl"
      }
    >
      <motion.article
        style={{ scale, top: `calc(${index} * var(--space-xl))` }}
        className="landing-stack-card relative grid w-full origin-top grid-cols-1 overflow-hidden rounded-corner-lg md:h-128 md:grid-cols-2"
      >
        <div className="relative z-[1] flex flex-col justify-center gap-md rounded-[calc(var(--corner-lg,16px)-4px)] bg-[#fefbf8] p-lg sm:gap-lg sm:p-xl md:gap-xl md:rounded-none md:rounded-l-[calc(var(--corner-lg,16px)-4px)] md:p-4xl">
          <p className="text-label-sm font-medium tabular-nums tracking-widest text-brand-primary">
            {counter}
          </p>
          <h3 className="text-title font-semibold text-text-primary md:text-section">
            {feature.title}
          </h3>
          <p className="line-clamp-3 text-body text-text-secondary md:line-clamp-none">
            {feature.body}
          </p>
          <div>
            <Button
              variant="primary"
              iconStart={featureIcon(feature.view)}
              iconEnd={<ArrowRight size={16} strokeWidth={ICON_STROKE} absoluteStrokeWidth />}
              onClick={() => onStart({ view: feature.view, prompt: feature.prompt })}
              className="shadow-cta"
            >
              {feature.cta}
            </Button>
          </div>
        </div>
        <div className="relative z-[1] h-48 overflow-hidden rounded-[calc(var(--corner-lg,16px)-4px)] md:h-full md:rounded-none md:rounded-r-[calc(var(--corner-lg,16px)-4px)]">
          <motion.img
            src={feature.image}
            alt={feature.title}
            loading="lazy"
            style={{ scale: imageScale, transformOrigin: "center top" }}
            className="size-full object-cover object-top"
          />
          <div className="photo-glass-sheen" aria-hidden />
        </div>
        {/* Soft stack dim on cards below — top card stays opaque so text never bleeds */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-[2] rounded-[inherit] bg-surface-dark"
          style={{ opacity: dim }}
          aria-hidden
        />
      </motion.article>
    </div>
  );
}

export function FeatureStack({ onStart }: { onStart: StartHandler }) {
  const container = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: container, offset: ["start start", "end end"] });

  return (
    <section id="features" className="scroll-mt-header px-xl pt-3xl pb-xl md:px-3xl md:pt-4xl md:pb-2xl">
      <div className="mx-auto max-w-page">
        <SectionHeading
          eyebrow="Diagnostic Architecture"
          title="Analyze, score, and forecast without leaving your local device"
          description="Six specialized biometric modules built on a shared clinical coordinate system, running securely on your local GPU hardware."
        />
        <div ref={container} className="relative mt-lg md:mt-xl">
          {FEATURES.map((feature, i) => (
            <FeatureCard
              key={feature.title}
              feature={feature}
              index={i}
              total={FEATURES.length}
              progress={scrollYProgress}
              onStart={onStart}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
