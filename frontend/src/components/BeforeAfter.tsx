import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Badge, cn } from "@figma/astraui";
import { ChevronsLeftRight } from "lucide-react";
import { animate } from "motion/react";

interface BeforeAfterProps {
  image: string;
  /** Optional distinct after image (e.g. real AI-generated aged face). */
  afterImage?: string;
  alt: string;
  /** Tailwind filter classes applied to the "after" layer. */
  afterFilter?: string;
  /** Filter already baked into the source, so "before" shows the true original. */
  baseFilter?: string;
  /** Custom badge labels. */
  beforeLabel?: string;
  afterLabel?: string;
  /** Aspect ratio / sizing classes for the frame. */
  frameClassName?: string;
  /** Sweep the handle across on mount to hint that it's draggable. */
  sweep?: boolean;
}

export function BeforeAfter({
  image,
  afterImage,
  alt,
  afterFilter = "",
  baseFilter,
  beforeLabel = "Original",
  afterLabel = "Forecasted",
  frameClassName = "aspect-[4/5] sm:aspect-[4/3]",
  sweep = false,
}: BeforeAfterProps) {
  // position = split from left: left of handle = before, right = after.
  const [position, setPosition] = useState(sweep ? 12 : 50);
  const frame = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  useEffect(() => {
    setPosition(sweep ? 12 : 50);
  }, [image, afterImage, sweep]);

  useEffect(() => {
    if (!sweep) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPosition(50);
      return;
    }
    const controls = animate(12, 50, {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
      delay: 0.3,
      onUpdate: setPosition,
    });
    return () => controls.stop();
  }, [sweep, image, afterImage]);

  const updateFromPointer = useCallback((clientX: number) => {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.min(100, Math.max(0, pct)));
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) updateFromPointer(e.clientX);
  };
  const onPointerUp = () => {
    dragging.current = false;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === "ArrowLeft") setPosition((p) => Math.max(0, p - step));
    else if (e.key === "ArrowRight") setPosition((p) => Math.min(100, p + step));
    else if (e.key === "Home") setPosition(0);
    else if (e.key === "End") setPosition(100);
    else return;
    e.preventDefault();
  };

  // object-contain = full photo fits (cover was cropping head/shoulders)
  const imgCls = "absolute inset-0 size-full object-contain object-center";

  return (
    <div
      ref={frame}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className={cn(
        "relative w-full select-none touch-none overflow-hidden rounded-corner-lg bg-bg-subtle cursor-ew-resize",
        frameClassName,
      )}
    >
      <img
        src={image}
        alt={`${alt} (before)`}
        draggable={false}
        className={cn(imgCls, "bg-bg-subtle", baseFilter)}
      />
      {/* Opaque clip layer so letterbox doesn't show the other image underneath */}
      <div
        className="absolute inset-0 overflow-hidden bg-bg-subtle"
        style={{ clipPath: `inset(0 0 0 ${position}%)` }}
      >
        <img
          src={afterImage || image}
          alt={`${alt} (after)`}
          draggable={false}
          className={cn(imgCls, "bg-bg-subtle", afterFilter)}
        />
      </div>

      <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[46%]">
        <Badge label={beforeLabel} />
      </div>
      <div className="pointer-events-none absolute right-3 top-3 z-10 max-w-[46%] text-right">
        <Badge label={afterLabel} variant="brand" />
      </div>

      <div
        className="pointer-events-none absolute inset-y-0 z-10 -translate-x-1/2 flex items-center"
        style={{ left: `${position}%` }}
      >
        <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-surface-bg" />
        <div
          role="slider"
          tabIndex={0}
          aria-label="Compare before and after"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position)}
          aria-valuetext={`${Math.round(position)}% baseline on left`}
          onKeyDown={onKeyDown}
          className="pointer-events-auto relative flex size-10 items-center justify-center rounded-corner-full bg-surface-bg text-text-primary shadow-float focus-visible:outline-2 focus-visible:outline-brand-primary focus-visible:outline-offset-2"
        >
          <ChevronsLeftRight size={16} />
        </div>
      </div>
    </div>
  );
}
