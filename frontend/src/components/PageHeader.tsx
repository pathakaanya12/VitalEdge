import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  aside?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, aside }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-lg border-b border-border-secondary pb-xl sm:gap-xl sm:pb-2xl md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 flex-col gap-sm">
        <p className="text-eyebrow font-semibold uppercase tracking-[0.14em] text-brand-primary">
          {eyebrow}
        </p>
        <h1 className="max-w-lede text-title font-semibold tracking-tight text-text-primary text-balance sm:text-section md:text-display">
          {title}
        </h1>
        <p className="max-w-copy text-label leading-relaxed text-text-secondary sm:text-body">
          {description}
        </p>
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}
