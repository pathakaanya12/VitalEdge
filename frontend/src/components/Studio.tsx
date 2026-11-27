import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Avatar, SidebarButton, Toast, useTheme } from "@figma/astraui";
import {
  Clock,
  Home,
  LogOut,
  type LucideIcon,
  ScanFace,
  Shield,
} from "lucide-react";
import { AnalysisView } from "./AnalysisView";
import { ProgressionView } from "./ProgressionView";
import { RecognitionView } from "./RecognitionView";
import { HistoryView } from "./HistoryView";
import { VitalEdgeMark } from "../landing/Header";
import { generateProgression, type AnalyzeResponse } from "../api/client";
import type { AuthUser } from "../api/auth";
import { AgeProgressIcon, ICON_STROKE } from "./icons";

/** Portaled sidebar tip Astra Tooltip clips/glitches inside overflow + blurred studio shell. */
function NavTooltip({ content, children }: { content: string; children: ReactNode }) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const tipId = useId();

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setCoords({ top: r.top + r.height / 2, left: r.right + 10 });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex"
        onMouseEnter={() => { place(); setOpen(true); }}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => { place(); setOpen(true); }}
        onBlur={() => setOpen(false)}
        aria-describedby={open ? tipId : undefined}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <div
            id={tipId}
            role="tooltip"
            className="pointer-events-none fixed z-[100] -translate-y-1/2 whitespace-nowrap rounded-corner-md bg-surface-dark px-3 py-1.5 text-label-sm shadow-float"
            style={{ top: coords.top, left: coords.left, color: "var(--on-brand)" }}
          >
            {content}
            <span
              aria-hidden
              className="absolute left-0 top-1/2 -translate-x-full -translate-y-1/2 border-4 border-transparent border-r-surface-dark"
            />
          </div>,
          document.body,
        )}
    </>
  );
}

export type StudioView = "analysis" | "progression" | "recognition" | "history";

interface ToastState {
  message: string;
  progress: number;
  variant: "default" | "success" | "error" | "warning";
  cancellable: boolean;
}

const NAV: { id: StudioView; label: string; icon: LucideIcon | typeof AgeProgressIcon }[] = [
  { id: "analysis", label: "Bio-Age Diagnostic", icon: ScanFace },
  { id: "recognition", label: "Face Recognition (ArcFace)", icon: Shield },
  { id: "history", label: "Session Archive", icon: Clock },
  { id: "progression", label: "Optional Age Progression", icon: AgeProgressIcon },
];

interface StudioProps {
  initialView?: string;
  initialPrompt?: string;
  initialUpload?: { image: string; name: string; file?: File; sessionId?: string };
  initialSessionId?: string;
  initialAnalysis?: AnalyzeResponse;
  initialProgressions?: Record<string, string>;
  initialAge?: number;
  user?: AuthUser | null;
  onHome?: () => void;
  onLogout?: () => void;
}

export function Studio({
  initialView = "analysis",
  initialUpload,
  initialSessionId,
  initialAnalysis,
  initialProgressions = {},
  initialAge = 28,
  user,
  onHome,
  onLogout,
}: StudioProps) {
  // VitalEdge is a light-only clinical palette
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    if (theme !== "light") setTheme("light");
  }, [theme, setTheme]);

  // Normalize initial view
  const resolveView = (v?: string): StudioView => {
    if (v === "progression" || v === "edit" || v === "create") return "progression";
    if (v === "recognition") return "recognition";
    if (v === "history" || v === "library") return "history";
    return "analysis";
  };

  const [view, setView] = useState<StudioView>(resolveView(initialView));
  const [currentPhoto, setCurrentPhoto] = useState<{ image: string; name: string } | null>(
    initialUpload ? { image: initialUpload.image, name: initialUpload.name } : null,
  );
  const [currentFile, setCurrentFile] = useState<File | null>(initialUpload?.file || null);
  const [sessionId, setSessionId] = useState<string | null>(
    initialSessionId || initialUpload?.sessionId || null,
  );
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(initialAnalysis || null);
  const [chronologicalAge, setChronologicalAge] = useState<number>(initialAge);
  const [progressions, setProgressions] = useState<Record<string, string>>(initialProgressions);
  const [generating, setGenerating] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const mainRef = useRef<HTMLElement>(null);
  const dismissTimer = useRef<number | null>(null);

  const clearToastTimer = () => {
    if (dismissTimer.current) window.clearTimeout(dismissTimer.current);
    dismissTimer.current = null;
  };
  useEffect(() => clearToastTimer, []);

  const flash = (message: string, variant: ToastState["variant"] = "success") => {
    clearToastTimer();
    setToast({ message, progress: 100, variant, cancellable: false });
    dismissTimer.current = window.setTimeout(() => setToast(null), 3500);
  };

  const goTo = useCallback((next: StudioView) => {
    setView(next);
    mainRef.current?.scrollTo({ top: 0 });
  }, []);

  const handlePhotoSelected = (photo: { image: string; name: string }, file: File | null) => {
    setCurrentPhoto(photo.image ? photo : null);
    setCurrentFile(file);
    if (!photo.image) {
      setAnalysis(null);
      setSessionId(null);
      setProgressions({});
    }
  };

  const handleAnalysisComplete = (res: AnalyzeResponse) => {
    setAnalysis(res);
    setSessionId(res.session_id);
    flash("Biomarker assessment complete! 468 landmarks & biological age calibrated.");
  };

  const runProgressionSynthesis = async (
    targetSessionId: string,
    modelChoice: string = "opencv",
    facialHair: string = "natural",
  ) => {
    setGenerating(true);
    flash("Generating +5 / +10 / +20 / +30 yr progression previews…", "default");

    try {
      const res = await generateProgression(targetSessionId, modelChoice, facialHair);
      if (res.progressions) {
        setProgressions(res.progressions);
        const used = res.model_used || modelChoice;
        if (modelChoice === "local_sd" && used !== "local_sd") {
          flash(`Local SD unavailable fell back to ${used}.`, "warning");
        } else {
          flash(`Progression ready (engine: ${used}).`);
        }
      }
    } catch (err: any) {
      console.error("Progression error:", err);
      flash(err?.message || "Failed to generate future progressions.", "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleLoadSessionFromHistory = (
    loadedSessionId: string,
    chronoAge: number,
    _bioAge: number,
  ) => {
    setSessionId(loadedSessionId);
    setChronologicalAge(chronoAge);
    setProgressions({});
    setCurrentPhoto({
      image: `/api/image/${encodeURIComponent(loadedSessionId)}`,
      name: `Session_${loadedSessionId.slice(0, 8)}`,
    });
    // History belongs to analysis do not auto-kick heavy progression jobs.
    setAnalysis({
      success: true,
      session_id: loadedSessionId,
      message: "Loaded from archive",
      face_detected: true,
      age_prediction: {
        biological_age: _bioAge,
        confidence: 0.85,
      },
      acceleration: {
        score: Math.round((_bioAge - chronoAge) * 10) / 10,
        status: _bioAge > chronoAge ? "Accelerated" : _bioAge < chronoAge ? "Decelerated" : "Normal",
        emoji: _bioAge > chronoAge ? "⚡" : "✅",
        color: "#888",
        interpretation: "Session restored from archive. Re-run analysis for full biomarkers.",
        percentile: 50,
        health_tips: [],
        biological_age: _bioAge,
        chronological_age: chronoAge,
      },
      image_filename: `Session_${loadedSessionId.slice(0, 8)}`,
    });
    goTo("analysis");
    flash("Archive session loaded into Bio-Age Diagnostic.");
  };

  const renderNavButtons = (prefix: string) => (
    <>
      {onHome && (
        <NavTooltip key={`${prefix}-home`} content="Return to Landing Page">
          <SidebarButton
            aria-label="Back to landing page"
            icon={<Home className="size-full" strokeWidth={ICON_STROKE} absoluteStrokeWidth />}
            onClick={onHome}
            className="text-[#9CA3AF] hover:text-text-primary"
          />
        </NavTooltip>
      )}
      {NAV.map(({ id, label, icon: Icon }) => (
        <NavTooltip key={`${prefix}-${id}`} content={label}>
          <SidebarButton
            aria-label={label}
            aria-current={view === id ? "page" : undefined}
            active={view === id}
            icon={<Icon className="size-full" strokeWidth={ICON_STROKE} absoluteStrokeWidth />}
            onClick={() => goTo(id)}
            className={
              view === id
                ? "text-text-primary"
                : "text-[#9CA3AF] hover:text-text-primary"
            }
          />
        </NavTooltip>
      ))}
    </>
  );

  return (
    <div className="studio-shell relative flex h-dvh overflow-hidden text-text-primary">
      {/* Desktop sidebar rail */}
      <nav
        aria-label="Studio"
        className="studio-chrome relative z-30 hidden h-full w-[60px] shrink-0 flex-col items-center border-r border-border-secondary py-4 text-[#9CA3AF] md:flex"
      >
        <div className="shrink-0">
          <VitalEdgeMark badge className="size-8" />
        </div>
        <div className="mt-5 flex w-full flex-col items-center gap-5 [&_svg]:stroke-[1.5] [&_svg]:text-[#9CA3AF]">
          {renderNavButtons("desk")}
        </div>
        <div className="mt-auto flex w-full flex-col items-center gap-sm">
          {onLogout && (
            <NavTooltip content={user ? `Sign out (${user.username})` : "Sign out"}>
              <SidebarButton
                aria-label="Sign out"
                icon={<LogOut className="size-full" strokeWidth={ICON_STROKE} absoluteStrokeWidth />}
                onClick={onLogout}
                className="text-[#9CA3AF] hover:text-text-primary"
              />
            </NavTooltip>
          )}
          <NavTooltip content={user ? `${user.username} ${user.role}` : "VitalEdge Studio"}>
            <span className="flex size-2 rounded-corner-full bg-brand-primary" />
          </NavTooltip>
          <Avatar type="image" src="/favicon.svg" size="medium" shape="circle" alt="VitalEdge" />
        </div>
      </nav>

      {/* Mobile top brand strip */}
      <div className="studio-chrome absolute inset-x-0 top-0 z-30 flex h-12 items-center justify-between border-b border-border-secondary px-md md:hidden">
        <button
          type="button"
          onClick={() => onHome?.()}
          className="flex items-center gap-sm text-label font-semibold text-text-primary"
          aria-label="VitalEdge home"
        >
          <VitalEdgeMark badge className="size-7" />
          VitalEdge Studio
        </button>
        <div className="flex items-center gap-sm">
          {user && (
            <span className="max-w-[7rem] truncate text-label-sm text-text-secondary">
              {user.username}
            </span>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex size-8 items-center justify-center rounded-corner-md text-[#9CA3AF] hover:text-text-primary"
              aria-label="Sign out"
            >
              <LogOut className="size-4" strokeWidth={ICON_STROKE} absoluteStrokeWidth />
            </button>
          )}
        </div>
      </div>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Studio mobile"
        className="studio-mobile-nav studio-chrome fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border-secondary px-sm pt-sm md:hidden [&_svg]:stroke-[1.5] [&_svg]:text-[#9CA3AF]"
      >
        {renderNavButtons("mob")}
      </nav>

      {/* Main Studio Viewport */}
      <main
        ref={mainRef}
        className="relative z-10 flex-1 overflow-y-auto pt-12 pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] md:pt-0 md:pb-0"
      >
        <div className="mx-auto w-full max-w-studio px-md py-lg sm:px-xl sm:py-xl md:px-2xl md:py-2xl xl:px-3xl">
          {view === "analysis" && (
            <AnalysisView
              currentPhoto={currentPhoto}
              currentFile={currentFile}
              analysis={analysis}
              chronologicalAge={chronologicalAge}
              onPhotoSelected={handlePhotoSelected}
              onAgeChange={setChronologicalAge}
              onAnalysisComplete={handleAnalysisComplete}
              onNavigateToProgression={() => goTo("progression")}
            />
          )}

          {view === "progression" && (
            <ProgressionView
              currentPhoto={currentPhoto}
              sessionId={sessionId}
              analysis={analysis}
              progressions={progressions}
              generating={generating}
              onGenerateProgression={runProgressionSynthesis}
              onNavigateToAnalysis={() => goTo("analysis")}
            />
          )}

          {view === "recognition" && <RecognitionView />}

          {view === "history" && (
            <HistoryView onLoadSession={handleLoadSessionFromHistory} />
          )}
        </div>
      </main>

      {/* Global Toast Notifications */}
      {toast && (
        <div className="pointer-events-none fixed bottom-2xl left-2xl right-2xl z-50 flex justify-end">
          <div className="pointer-events-auto">
            <Toast
              message={toast.message}
              progress={toast.progress}
              variant={toast.variant}
              onDismiss={() => {
                clearToastTimer();
                setToast(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
