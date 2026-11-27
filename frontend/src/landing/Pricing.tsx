import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Badge, Button, SwitchField, cn } from "@figma/astraui";
import { Check } from "lucide-react";
import { PLANS } from "./content";
import { Reveal, Stagger, StaggerItem } from "./motion";
import { SectionHeading } from "./SectionHeading";
import type { StartHandler } from "./types";

const YEARLY_DISCOUNT = 0.8;

export function Pricing({ onStart }: { onStart: StartHandler }) {
  const [yearly, setYearly] = useState(false);

  return (
    <section id="pricing" className="scroll-mt-header px-xl py-5xl md:px-3xl">
      <div className="mx-auto flex max-w-page flex-col items-center gap-3xl">
        <SectionHeading
          eyebrow="Access Tiers"
          title="Start free locally. Expand for clinical practice."
          description="Every plan includes the complete 468 landmark analyzer and local private patient storage. Zero subscriptions required for personal use."
        />
        <Reveal delay={0.1}>
          <SwitchField
            label="Yearly billing"
            description="Save 20% when you pay annually"
            defaultSelected={false}
            onChange={setYearly}
          />
        </Reveal>

        <Stagger className="grid w-full grid-cols-1 gap-xl md:grid-cols-3" stagger={0.12}>
          {PLANS.map((plan) => {
            const price = yearly ? plan.monthly * YEARLY_DISCOUNT : plan.monthly;
            const label = price === 0 ? "$0" : `$${price % 1 === 0 ? price : price.toFixed(2)}`;
            return (
              <StaggerItem key={plan.name} className="h-full">
                <motion.div
                  whileHover={{ y: -8 }}
                  transition={{ type: "spring", stiffness: 300, damping: 22 }}
                  className={cn(
                    "relative flex h-full flex-col gap-2xl rounded-corner-lg bg-surface-bg p-2xl transition-shadow duration-300 hover:shadow-float",
                    plan.featured
                      ? "border-2 border-brand-primary"
                      : "border border-border-secondary",
                  )}
                >
                  <div className="flex items-center justify-between gap-md">
                    <p className="text-heading font-semibold text-text-primary">{plan.name}</p>
                    {plan.featured && <Badge label="Most popular" variant="brand" />}
                  </div>
                  <div className="flex items-end gap-xs">
                    <span className="relative overflow-hidden text-display text-text-primary">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={label}
                          className="inline-block tabular-nums"
                          initial={{ y: "100%", opacity: 0 }}
                          animate={{ y: "0%", opacity: 1 }}
                          exit={{ y: "-100%", opacity: 0 }}
                          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        >
                          {label}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                    <span className="pb-sm text-label-sm text-text-secondary">/ month</span>
                  </div>
                  <p className="text-label-sm text-text-secondary">{plan.blurb}</p>
                  <ul className="flex flex-1 flex-col gap-md">
                    {plan.perks.map((perk) => (
                      <li
                        key={perk}
                        className="flex items-center gap-md text-label-sm text-text-primary"
                      >
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-corner-full bg-brand-tint text-brand-primary">
                          <Check size={12} strokeWidth={3} />
                        </span>
                        {perk}
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant={plan.featured ? "primary" : "neutral"}
                    onClick={() => onStart()}
                    className={cn("w-full", plan.featured && "shadow-cta")}
                  >
                    {plan.cta}
                  </Button>
                </motion.div>
              </StaggerItem>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}
