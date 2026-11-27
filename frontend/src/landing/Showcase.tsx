import { motion } from "motion/react";
import { cn } from "@figma/astraui";
import { Play } from "lucide-react";
import { SHOWCASE_ROWS, type ShowcaseItem } from "./content";
import { EASE_OUT_EXPO } from "./motion";
import { SectionHeading } from "./SectionHeading";
import type { StartHandler } from "./types";

function ShowcaseCard({
  item,
  hidden,
  onStart,
}: {
  item: ShowcaseItem;
  hidden: boolean;
  onStart: StartHandler;
}) {
  const open = () => onStart({ prompt: item.prompt });
  return (
    <div
      role="button"
      tabIndex={hidden ? -1 : 0}
      aria-hidden={hidden || undefined}
      aria-label={`Open Studio ${item.title}`}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      }}
      className={cn(
        "landing-card-glass group/card shrink-0 cursor-pointer rounded-corner-lg",
        "transition-[transform,box-shadow] duration-500 ease-out-expo hover:-translate-y-xs hover:shadow-float",
        "focus-visible:outline-2 focus-visible:outline-brand-primary focus-visible:outline-offset-2",
        item.wide ? "w-96 md:w-120" : "w-52 md:w-60",
      )}
    >
      <div className="relative h-64 overflow-hidden rounded-[calc(var(--corner-lg,16px)-4px)] bg-bg-subtle md:h-72">
        <img
          src={item.image}
          alt={hidden ? "" : item.title}
          loading="lazy"
          className="size-full object-cover transition-transform duration-700 ease-out-expo group-hover/card:scale-110"
        />
        <div className="photo-glass-sheen" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-90" />
        {item.kind === "Video" && (
          <span className="landing-chip-glass absolute right-lg top-lg flex size-9 items-center justify-center rounded-corner-full text-text-primary">
            <Play size={16} />
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-sm p-lg">
          <span className="rounded-corner-full bg-surface-bg px-md py-1 text-video-title font-semibold text-text-primary">
            {item.kind}
          </span>
          <p className="text-label font-semibold text-on-brand drop-shadow-sm">{item.title}</p>
        </div>
      </div>
    </div>
  );
}

function MarqueeRow({
  items,
  reverse,
  onStart,
}: {
  items: ShowcaseItem[];
  reverse?: boolean;
  onStart: StartHandler;
}) {
  return (
    <motion.div
      className="group/row flex overflow-hidden"
      initial={{ opacity: 0, x: reverse ? 120 : -120 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 1.2, ease: EASE_OUT_EXPO }}
    >
      <div
        className={cn(
          "flex w-max gap-xl pr-xl group-hover/row:[animation-play-state:paused]",
          reverse ? "animate-marquee-reverse" : "animate-marquee",
        )}
      >
        {[...items, ...items].map((item, i) => (
          <ShowcaseCard
            key={`${item.title}-${i}`}
            item={item}
            hidden={i >= items.length}
            onStart={onStart}
          />
        ))}
      </div>
    </motion.div>
  );
}

export function Showcase({ onStart }: { onStart: StartHandler }) {
  return (
    <section id="showcase" className="relative flex scroll-mt-header flex-col gap-2xl pt-5xl pb-4xl md:gap-3xl md:pt-5xl md:pb-5xl">
      <div className="px-xl md:px-3xl">
        <SectionHeading
          title="What VitalEdge actually does"
          description="Biological age estimation, dermal biomarkers, age acceleration scoring, and ArcFace identity verification all wired to your local FastAPI backend."
        />
      </div>

      <div className="relative flex flex-col gap-xl">
        {SHOWCASE_ROWS.map((row, i) => (
          <MarqueeRow key={i} items={row} reverse={i % 2 === 1} onStart={onStart} />
        ))}
      </div>
    </section>
  );
}
