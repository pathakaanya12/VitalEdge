import { useCallback, useEffect, useRef } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * Inertia scrolling for marketing pages (skipped when the user prefers reduced motion).
 * Returns a `scrollTo(id)` helper that offsets for the fixed header.
 */
export function useSmoothScroll() {
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const instance = new Lenis({ autoRaf: true, lerp: 0.09, wheelMultiplier: 0.95 });
    lenis.current = instance;
    return () => {
      instance.destroy();
      lenis.current = null;
    };
  }, []);

  return useCallback((id: string) => {
    if (id === "top") {
      if (lenis.current) lenis.current.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: "smooth" });
      return true;
    }
    const el = document.getElementById(id);
    if (!el) return false;
    const header =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) ||
      0;
    if (lenis.current) lenis.current.scrollTo(el, { offset: -header, duration: 1.4 });
    else el.scrollIntoView({ behavior: "smooth" });
    return true;
  }, []);
}
