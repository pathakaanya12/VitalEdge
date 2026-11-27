import { cn } from "@figma/astraui";
import { Reveal, WordReveal } from "./motion";

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "center" | "left";
}

/** Matches Pixlio SectionHeading: Reveal eyebrow/body + WordReveal title on scroll. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
}: SectionHeadingProps) {
  const centered = align === "center";
  return (
    <div
      className={cn(
        "flex max-w-lede flex-col gap-lg",
        centered && "mx-auto items-center text-center",
      )}
    >
      {eyebrow && (
        <Reveal>
          <p className="text-eyebrow font-semibold uppercase text-brand-primary">{eyebrow}</p>
        </Reveal>
      )}
      <h2 className="text-title font-semibold text-text-primary md:text-section text-balance">
        <WordReveal text={title} inView />
      </h2>
      {description && (
        <Reveal delay={0.15}>
          <p className="text-body text-text-secondary">{description}</p>
        </Reveal>
      )}
    </div>
  );
}
