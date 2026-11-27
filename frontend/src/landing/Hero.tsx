import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { Button, cn } from "@figma/astraui";
import { ArrowRight, ChevronDown, ScanFace, Shield } from "lucide-react";
import { CondensationGlass } from "./CondensationGlass";
import { VitalEdgeMark } from "./Header";
import { HERO_SLIDES, STYLE_CHIPS } from "./content";
import { EASE_OUT_EXPO, WordReveal } from "./motion";
import type { ScrollToHandler, StartHandler } from "./types";

const SLIDE_MS = 6500;

interface HeroProps {
  onStart: StartHandler;
  onNavigate: ScrollToHandler;
}

export function Hero({ onStart, onNavigate }: HeroProps) {
  const section = useRef<HTMLElement>(null);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const contentOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  useEffect(() => {
    if (paused) return;
    const id = window.setTimeout(() => setSlide((s) => (s + 1) % HERO_SLIDES.length), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [slide, paused]);

  const current = HERO_SLIDES[slide];

  return (
    <section
      ref={section}
      id="top"
      className="relative flex min-h-svh w-full flex-col overflow-hidden"
    >
      <div className="absolute inset-0">
        <AnimatePresence initial={false} mode="sync">
          <motion.img
            key={current.id}
            src={current.image}
            alt=""
            className="absolute inset-0 size-full object-cover object-center"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: "easeOut" }}
          />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/25 to-black/30" />
      </div>

      {/* Condensation over photo; UI sits above so nothing gets clipped/hidden */}
      <CondensationGlass className="absolute inset-0 z-[6]" brushCss={82} />

      <motion.div
        style={{ opacity: contentOpacity }}
        className="pointer-events-none relative z-20 mx-auto flex w-full max-w-page flex-1 flex-col items-center justify-center px-md pb-3xl pt-header text-center sm:px-xl sm:pb-4xl md:px-3xl [&_a]:pointer-events-auto [&_button]:pointer-events-auto"
      >
        <div className="flex w-full max-w-copy flex-col items-center gap-2xl sm:gap-3xl">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_OUT_EXPO, delay: 0.15 }}
          >
            <Button
              variant="neutral"
              onClick={() => onStart({ view: "analysis" })}
              iconStart={<VitalEdgeMark className="size-6" />}
              iconEnd={<ArrowRight size={18} />}
              className="gap-lg border-white/35 bg-white/15 px-xl py-md text-label-sm text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-md hover:border-white/55 hover:bg-white/20 sm:px-2xl sm:py-lg sm:text-label"
            >
              <span className="sm:hidden font-semibold">Open Studio</span>
              <span className="hidden sm:inline">Local FastAPI <span className="font-semibold">Open Studio</span></span>
            </Button>
          </motion.div>

          <div className="flex w-full flex-col items-center gap-lg sm:gap-xl">
            <h1
              className="w-full font-bold tracking-tight text-white text-balance"
              style={{
                fontSize: "clamp(2.25rem, 8vw, 4.5rem)",
                lineHeight: 1.05,
                textShadow: "0 2px 24px rgba(0,0,0,0.55), 0 0 2px rgba(0,0,0,0.4)",
              }}
            >
              <WordReveal text="VitalEdge" delay={0.35} />
            </h1>
            <p
              className="w-full font-semibold text-white text-balance"
              style={{
                fontSize: "clamp(1.05rem, 3.2vw, 1.75rem)",
                lineHeight: 1.35,
                textShadow: "0 1px 16px rgba(0,0,0,0.5)",
              }}
            >
              <WordReveal text="Face Analytics & Identity Verification" delay={0.55} />
            </p>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE_OUT_EXPO, delay: 0.9 }}
              className="w-full pt-md text-white/90"
              style={{
                fontSize: "clamp(0.95rem, 1.5vw, 1.125rem)",
                lineHeight: 1.65,
                textShadow: "0 1px 12px rgba(0,0,0,0.45)",
              }}
            >
              Estimate biological age, measure age acceleration, and verify identity across age gaps.
              Powered by your local VitalEdge backend.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_OUT_EXPO, delay: 1.1 }}
            className="w-full pt-lg"
          >
            <div className="flex w-full flex-col gap-xl sm:flex-row sm:justify-center">
              <Button
                variant="primary"
                iconStart={<ScanFace className="size-5" strokeWidth={1.5} absoluteStrokeWidth />}
                onClick={() => onStart({ view: "analysis" })}
                className="w-full justify-center gap-lg px-3xl py-xl text-label shadow-cta sm:w-auto"
              >
                Start Bio-Age Diagnostic
              </Button>
              <Button
                variant="neutral"
                iconStart={<Shield className="size-5" strokeWidth={1.5} absoluteStrokeWidth />}
                onClick={() => onStart({ view: "recognition" })}
                className="w-full justify-center gap-lg border-white/40 bg-white/15 px-3xl py-xl text-label text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-md hover:border-white/60 hover:bg-white/20 sm:w-auto"
              >
                Face Recognition
              </Button>
            </div>
          </motion.div>

          <motion.div
            className="flex w-full flex-wrap items-center justify-center gap-md pt-md"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.06, delayChildren: 1.25 } },
            }}
          >
            {STYLE_CHIPS.map((chip) => (
              <motion.div
                key={chip.label}
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.9, ease: EASE_OUT_EXPO },
                  },
                }}
                className="shrink-0"
              >
                <Button
                  variant="neutral"
                  onClick={() => onStart({ view: chip.view, prompt: chip.prompt })}
                  className={cn(
                    "justify-center whitespace-nowrap border-white/35 bg-white/12 px-2xl py-md text-label-sm text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-md",
                    "hover:border-brand-primary hover:bg-white/18 hover:text-brand-primary",
                  )}
                >
                  {chip.label}
                </Button>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 1.4, duration: 0.7, ease: EASE_OUT_EXPO }}
        className="absolute right-xl top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-sm rounded-corner-full border border-white/35 bg-white/15 p-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-md xl:flex"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        role="tablist"
        aria-label="Hero image"
      >
        {HERO_SLIDES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={i === slide}
            aria-label={s.label}
            onClick={() => setSlide(i)}
            className={cn(
              "relative size-10 overflow-hidden rounded-corner-full border-2 transition",
              i === slide ? "scale-105 border-white" : "border-transparent opacity-60 hover:opacity-100",
            )}
          >
            <img src={s.image} alt="" className="size-full object-cover" />
          </button>
        ))}
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 0.6 }}
        className="absolute inset-x-0 bottom-2xl z-20 flex justify-center md:bottom-3xl"
      >
        <button
          type="button"
          onClick={() => onNavigate("showcase")}
          aria-label="Scroll to showcase"
          className="text-white/60 transition hover:text-white"
        >
          <motion.span
            className="flex"
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <ChevronDown size={22} />
          </motion.span>
        </button>
      </motion.div>
    </section>
  );
}
