import { useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { Button, IconButton, cn } from "@figma/astraui";
import { ArrowRight, Menu, X } from "lucide-react";
import { NAV_LINKS } from "./content";
import type { NavLink, ScrollToHandler, StartHandler } from "./types";

/**
 * VitalEdge mosaic mark: 3×3 modular grid (Pixlio-inspired, original cell pattern).
 * Brand coral + ink navy; open center = scan window.
 */
const LOGO_CELLS = [
  "bg-brand-primary",
  "bg-brand-primary opacity-60",
  "bg-brand-primary",
  "bg-brand-primary opacity-45",
  "", // open center
  "bg-text-primary opacity-70",
  "bg-brand-primary",
  "bg-text-primary opacity-80",
  "bg-text-primary",
] as const;

export function VitalEdgeMark({
  className,
  badge = true,
}: {
  className?: string;
  badge?: boolean;
}) {
  void badge;
  return (
    <motion.span
      className={cn("grid size-7 shrink-0 grid-cols-3 gap-[3px]", className)}
      initial="hidden"
      animate="visible"
      whileHover="hover"
      variants={{
        visible: { transition: { staggerChildren: 0.04 } },
        hover: { transition: { staggerChildren: 0.03 } },
      }}
      role="img"
      aria-label="VitalEdge"
    >
      {LOGO_CELLS.map((cell, i) => (
        <motion.span
          key={i}
          className={cn("rounded-[2px]", cell)}
          variants={{
            hidden: { scale: 0, opacity: 0 },
            visible: {
              scale: 1,
              opacity: 1,
              transition: { type: "spring", stiffness: 400, damping: 18 },
            },
            hover: {
              scale: cell ? [1, 0.65, 1] : 1,
              transition: { duration: 0.35 },
            },
          }}
        />
      ))}
    </motion.span>
  );
}


export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <motion.div
      className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-brand-primary"
      style={{ scaleX }}
      aria-hidden
    />
  );
}

interface SiteHeaderProps {
  onStart: StartHandler;
  onNavigate: ScrollToHandler;
  links?: NavLink[];
  /** Highlights the link for the page you are on. */
  activeId?: string;
  /** "overlay" starts transparent with light text over a hero photo. */
  tone?: "overlay" | "solid";
}

export function SiteHeader({
  onStart,
  onNavigate,
  links = NAV_LINKS,
  activeId,
  tone = "overlay",
}: SiteHeaderProps) {
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => setSolid(y > 40));

  const light = tone === "overlay" && !solid && !menuOpen;
  const navText = light
    ? "text-on-brand hover:text-on-brand"
    : "text-text-primary hover:text-text-primary";

  const go = (id: string) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-colors duration-500",
        light
          ? "bg-transparent border-b border-transparent"
          : "bg-glass-strong backdrop-blur-glass border-b border-border-secondary",
      )}
    >
      {/* Nav is viewport-centered (absolute) so it shares the same center line as the hero. */}
      <div className="relative flex h-header w-full items-center px-xl md:px-3xl lg:px-4xl xl:px-5xl">
        <Button
          variant="subtle"
          onClick={() => go("top")}
          aria-label="VitalEdge home"
          className={cn("relative z-10 shrink-0 gap-lg px-0 text-title font-semibold", navText)}
          iconStart={<VitalEdgeMark className="size-8" />}
        >
          VitalEdge
        </Button>

        <nav
          className="pointer-events-none absolute inset-x-0 top-1/2 hidden -translate-y-1/2 justify-center lg:flex"
          aria-label="Primary"
          onMouseLeave={() => setHovered(null)}
        >
          <div className="pointer-events-auto flex items-center justify-center gap-md">
            {links.map((link) => (
              <span key={link.id} className="relative" onMouseEnter={() => setHovered(link.id)}>
                {hovered === link.id && (
                  <motion.span
                    layoutId="nav-hover"
                    className={cn(
                      "absolute inset-0 rounded-corner-full",
                      light ? "bg-glass-dark" : "bg-bg-hover",
                    )}
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <Button
                  variant="subtle"
                  onClick={() => go(link.id)}
                  aria-current={link.id === activeId ? "page" : undefined}
                  className={cn(
                    "relative px-2xl py-md text-label",
                    navText,
                    link.id === activeId && "font-semibold",
                  )}
                >
                  {link.label}
                </Button>
              </span>
            ))}
          </div>
        </nav>

        <div className="relative z-10 ml-auto flex shrink-0 items-center gap-lg">
          <Button
            variant="neutral"
            onClick={() => onStart({ view: "recognition" })}
            className={cn(
              "hidden px-2xl py-md text-label sm:inline-flex",
              light
                ? "border-glass-border text-on-brand hover:border-on-brand hover:text-on-brand"
                : "border-border-primary text-text-primary hover:border-brand-primary hover:text-brand-primary",
            )}
          >
            Recognition
          </Button>
          <Button
            variant="primary"
            iconEnd={<ArrowRight size={18} />}
            onClick={() => onStart({ view: "analysis" })}
            className="gap-md px-lg py-md text-label-sm shadow-cta sm:px-2xl sm:text-label"
          >
            <span className="sm:hidden">Studio</span>
            <span className="hidden sm:inline">Open Studio</span>
          </Button>
          <IconButton
            icon={menuOpen ? <X size={20} /> : <Menu size={20} />}
            variant="subtle"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className={cn("lg:hidden", navText)}
          />
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-border-secondary lg:hidden"
          >
            <div className="flex w-full flex-col gap-xs px-xl py-lg md:px-3xl lg:px-4xl xl:px-5xl">
              {links.map((link, i) => (
                <motion.div
                  key={link.id}
                  initial={{ x: -16, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.05 * i }}
                >
                  <Button
                    variant="subtle"
                    onClick={() => go(link.id)}
                    className="w-full justify-start px-md text-text-primary hover:text-brand-primary"
                  >
                    {link.label}
                  </Button>
                </motion.div>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
