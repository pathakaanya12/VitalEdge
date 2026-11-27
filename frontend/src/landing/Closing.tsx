import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@figma/astraui";
import { ScanFace, Shield } from "lucide-react";
import { NAV_LINKS, SHOWCASE_ROWS } from "./content";
import { VitalEdgeMark } from "./Header";
import { Reveal, WordReveal } from "./motion";
import type { NavLink, ScrollToHandler, StartHandler } from "./types";

const FLOATERS = [
  { item: SHOWCASE_ROWS[0][0], className: "left-[4%] top-[12%] w-28 md:w-36 -rotate-6", delay: 0 },
  {
    item: SHOWCASE_ROWS[1][1],
    className: "left-[10%] bottom-[10%] w-24 md:w-32 rotate-3",
    delay: 0.8,
  },
  {
    item: SHOWCASE_ROWS[0][4],
    className: "right-[5%] top-[10%] w-24 md:w-32 rotate-6",
    delay: 0.4,
  },
  {
    item: SHOWCASE_ROWS[1][3],
    className: "right-[9%] bottom-[12%] w-28 md:w-36 -rotate-3",
    delay: 1.2,
  },
];

export function FinalCta({ onStart }: { onStart: StartHandler }) {
  return (
    <section className="px-xl py-3xl md:px-3xl md:py-4xl">
      <Reveal className="relative mx-auto flex max-w-page flex-col items-center gap-xl overflow-hidden rounded-corner-lg bg-surface-dark px-xl py-3xl text-center md:gap-2xl md:py-4xl">
        {FLOATERS.map(({ item, className, delay }) => (
          <motion.div
            key={item.title}
            aria-hidden
            className={`landing-card-glass absolute hidden aspect-[4/5] rounded-corner-lg opacity-85 sm:block ${className}`}
            animate={{ y: [0, -14, 0] }}
            transition={{ duration: 6, delay, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="size-full overflow-hidden rounded-[calc(var(--corner-lg,16px)-4px)]">
              <img src={item.image} alt="" className="size-full object-cover" />
            </div>
          </motion.div>
        ))}
        <p className="relative text-eyebrow font-semibold uppercase text-brand-primary">
          Instant Biometric Assessment
        </p>
        <h2 className="relative max-w-lede text-title text-on-brand md:text-display text-balance">
          <WordReveal text="Your biological facial report is seconds away." inView />
        </h2>
        <p className="relative max-w-copy text-body text-on-brand opacity-70">
          Runs against your local VitalEdge FastAPI backend. Portraits and embeddings stay on this machine.
        </p>
        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} className="relative flex w-full max-w-copy flex-col justify-center gap-md sm:w-auto sm:max-w-none sm:flex-row sm:flex-wrap">
          <Button
            variant="primary"
            iconStart={<ScanFace className="size-5" strokeWidth={1.5} absoluteStrokeWidth />}
            onClick={() => onStart({ view: "analysis" })}
            className="w-full justify-center shadow-cta sm:w-auto"
          >
            Start Bio-Age Scan
          </Button>
          <Button
            variant="neutral"
            iconStart={<Shield className="size-5" strokeWidth={1.5} absoluteStrokeWidth />}
            onClick={() => onStart({ view: "recognition" })}
            className="w-full justify-center bg-surface-bg text-brand-dark sm:w-auto"
          >
            Face Recognition
          </Button>
        </motion.div>
      </Reveal>
    </section>
  );
}

export function SiteFooter({
  onNavigate,
  links = NAV_LINKS,
}: {
  onNavigate: ScrollToHandler;
  links?: NavLink[];
}) {
  return (
    <footer id="footer" className="border-t border-border-primary/60 px-xl py-2xl md:px-3xl md:py-3xl">
      <div className="mx-auto flex max-w-page flex-col gap-xl md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-md">
          <span className="flex items-center gap-md text-heading font-semibold text-text-primary">
            <VitalEdgeMark /> VitalEdge
          </span>
          <p className="max-w-copy text-label-sm text-text-secondary">
            Face analytics, biological age estimation, and age-invariant identity verification.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-xs">
          {links.map((link) => (
            <Button
              key={link.id}
              variant="subtle"
              size="small"
              onClick={() => onNavigate(link.id)}
              className="px-md text-label-sm text-text-secondary hover:text-brand-primary"
            >
              {link.label}
            </Button>
          ))}
        </nav>
      </div>
      <div className="mx-auto mt-2xl flex max-w-page flex-col items-start gap-sm text-left text-video-title text-text-tertiary">
        <p>© {new Date().getFullYear()} VitalEdge. Face analytics & identity verification.</p>
        <p className="font-medium text-text-secondary">
          Made By{" "}
          <a
            href="https://github.com/pathakaanya12"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-secondary underline-offset-2 transition hover:text-brand-primary hover:underline"
          >
            Aanya Pathak
          </a>
        </p>
        <p className="flex flex-wrap items-center gap-x-lg gap-y-sm">
          <a
            href="https://github.com/pathakaanya12"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-secondary transition hover:text-brand-primary"
          >
            github.com/pathakaanya12
          </a>
          <a
            href="mailto:pathakaanya12@gmail.com"
            className="text-text-secondary transition hover:text-brand-primary"
          >
            pathakaanya12@gmail.com
          </a>
        </p>
      </div>
    </footer>
  );
}

/** Bottom-edge hover → spring pop-up CTA. */
export function FloatingPrompt({ onStart }: { onStart: StartHandler }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {/* Tall hit zone so moving to the bottom edge opens the bar */}
      <div className="pointer-events-auto w-full max-w-floating px-xl pb-xl pt-10 md:px-3xl">
        <AnimatePresence mode="wait">
          {open ? (
            <motion.div
              key="prompt"
              initial={{ y: 80, opacity: 0, scale: 0.94 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 64, opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 320, damping: 26, mass: 0.7 }}
              className="flex w-full items-center justify-between gap-md rounded-corner-full border border-border-primary bg-glass-strong p-sm pl-lg shadow-float backdrop-blur-glass"
            >
              <span className="truncate text-label-sm text-text-secondary">
                Ready to analyze a portrait with your local VitalEdge backend?
              </span>
              <Button
                variant="primary"
                iconStart={<VitalEdgeMark className="size-4" />}
                onClick={() => onStart({ view: "analysis" })}
                className="shrink-0 shadow-cta"
              >
                <span className="hidden sm:inline">Open Studio</span>
                <span className="sm:hidden">Open</span>
              </Button>
            </motion.div>
          ) : (
            <motion.button
              key="peek"
              type="button"
              aria-label="Open studio prompt"
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 8, opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setOpen(true)}
              className="mx-auto flex h-3 w-20 cursor-pointer items-center justify-center border-0 bg-transparent"
            >
              <span className="h-1 w-12 rounded-corner-full bg-border-primary transition group-hover:bg-brand-primary" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
