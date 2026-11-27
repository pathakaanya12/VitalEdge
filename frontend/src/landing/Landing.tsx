import { FinalCta, FloatingPrompt, SiteFooter } from "./Closing";
import { FeatureStack } from "./FeatureStack";
import { ScrollProgress, SiteHeader } from "./Header";
import { Hero } from "./Hero";
import { Proof } from "./Proof";
import { Showcase } from "./Showcase";
import type { StartHandler } from "./types";
import { UseCases } from "./UseCases";
import { useSmoothScroll } from "./useSmoothScroll";

export function Landing({
  onStart,
  onOpenAnalysis,
}: {
  onStart: StartHandler;
  onOpenAnalysis: () => void;
}) {
  const smoothScrollTo = useSmoothScroll();

  const scrollTo = (id: string) => {
    if (id === "biomarkers" || id === "photo-editor") onOpenAnalysis();
    else smoothScrollTo(id);
  };

  return (
    <div className="relative bg-brand-tertiary text-text-primary [background-image:radial-gradient(ellipse_65%_40%_at_80%_0%,rgba(213,89,72,0.07),transparent_55%),radial-gradient(ellipse_50%_35%_at_10%_60%,rgba(8,24,34,0.04),transparent_50%)]">
      <ScrollProgress />
      <SiteHeader onStart={onStart} onNavigate={scrollTo} />
      <main>
        <Hero onStart={onStart} onNavigate={scrollTo} />
        <div className="landing-body-glass">
          <Showcase onStart={onStart} />
          <UseCases onStart={onStart} />
          <FeatureStack onStart={onStart} />
          <Proof />
          <FinalCta onStart={onStart} />
          <SiteFooter onNavigate={scrollTo} />
        </div>
      </main>
      <FloatingPrompt onStart={onStart} />
    </div>
  );
}
