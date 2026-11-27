import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, cn } from "@figma/astraui";
import { USE_CASES } from "./content";
import { EASE_OUT_EXPO, Reveal } from "./motion";
import { SectionHeading } from "./SectionHeading";
import { CtaIcon, UseCasePreview, useCaseCta } from "./UseCasePreview";
import type { StartHandler } from "./types";

const ADVANCE_MS = 7000;

export function UseCases({ onStart }: { onStart: StartHandler }) {
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const current = USE_CASES[active];
  const cta = useCaseCta(current);
  const next = () => setActive((a) => (a + 1) % USE_CASES.length);

  return (
    <section id="use-cases" className="scroll-mt-header px-xl py-3xl md:px-3xl md:py-4xl">
      <div className="mx-auto flex max-w-page flex-col gap-2xl md:gap-3xl">
        <SectionHeading title="What can clinical facial analytics reveal?" />

        <div
          className="grid grid-cols-1 items-center gap-2xl lg:grid-cols-2 lg:gap-3xl"
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
        >
          <Reveal className="flex flex-col gap-xl">
            <div
              role="tablist"
              aria-label="Use cases"
              aria-orientation="vertical"
              className="landing-card-glass flex flex-col overflow-hidden rounded-corner-lg"
            >
              {USE_CASES.map((item, i) => {
                const selected = i === active;
                return (
                  <div
                    key={item.title}
                    role="tab"
                    tabIndex={selected ? 0 : -1}
                    aria-selected={selected}
                    onClick={() => setActive(i)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") setActive((i + 1) % USE_CASES.length);
                      else if (e.key === "ArrowUp")
                        setActive((i - 1 + USE_CASES.length) % USE_CASES.length);
                      else if (e.key === "Enter" || e.key === " ") setActive(i);
                      else return;
                      e.preventDefault();
                    }}
                    className={cn(
                      "relative cursor-pointer px-lg py-lg transition-colors duration-300 md:px-xl md:py-xl",
                      i > 0 && "border-t border-border-primary",
                      "focus-visible:outline-2 focus-visible:outline-brand-primary focus-visible:-outline-offset-2",
                      selected ? "bg-surface-bg/70" : "hover:bg-bg-faint/80",
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="usecase-bar"
                        className="absolute inset-y-0 left-0 w-0.5 bg-brand-primary"
                        transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      />
                    )}
                    <p
                      className={cn(
                        "text-heading font-medium transition-colors",
                        selected ? "text-text-primary" : "text-text-secondary",
                      )}
                    >
                      {item.title}
                    </p>
                    <AnimatePresence initial={false}>
                      {selected && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                          className="overflow-hidden"
                        >
                          <p className="pt-md text-label-sm text-text-secondary">{item.body}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    {selected && (
                      <motion.span
                        key={`progress-${active}-${hovering}`}
                        className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-brand-tint"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: hovering ? 0 : 1 }}
                        transition={{
                          duration: hovering ? 0.2 : ADVANCE_MS / 1000,
                          ease: "linear",
                        }}
                        onAnimationComplete={() => !hovering && next()}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <div>
              <Button
                variant="primary"
                iconStart={<CtaIcon name={cta.icon} />}
                onClick={() => onStart({ view: cta.view })}
                className="shadow-cta"
              >
                {cta.label}
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.15} className="relative">
            <div
              className="absolute -inset-xl -z-10 rounded-corner-lg bg-brand-tint opacity-60 blur-3xl"
              aria-hidden
            />
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -8 }}
                transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
                className="landing-card-glass overflow-hidden rounded-corner-lg"
              >
                <UseCasePreview item={current} />
              </motion.div>
            </AnimatePresence>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
