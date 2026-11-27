import { useEffect, useRef, useState } from "react";

type Drip = { x: number; y: number; speed: number; width: number; life: number };

/**
 * Merid-style condensation glass:
 * photographic droplet frost, soft wipe clear, gravity drips, slow re-fog.
 */
export function CondensationGlass({
  className,
  brushCss = 88,
}: {
  className?: string;
  brushCss?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wiping = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const drips = useRef<Drip[]>([]);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true, willReadFrequently: false });
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    let alive = true;
    let raf = 0;

    /** Hash noise 0..1 */
    const hash = (x: number, y: number) => {
      const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return n - Math.floor(n);
    };

    const paintBead = (x: number, y: number, r: number, alpha: number) => {
      const hx = x - r * 0.28;
      const hy = y - r * 0.34;
      const g = ctx.createRadialGradient(hx, hy, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${Math.min(0.98, alpha + 0.2)})`);
      g.addColorStop(0.25, `rgba(220,230,238,${alpha * 0.65})`);
      g.addColorStop(0.65, `rgba(150,168,182,${alpha * 0.25})`);
      g.addColorStop(1, "rgba(120,140,155,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.92, r, (Math.random() - 0.5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
      if (r > 1.4 * dpr) {
        ctx.fillStyle = `rgba(255,255,255,${0.45 + Math.random() * 0.35})`;
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(0.5, r * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const fillCondensation = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);

      // Bake frost at ~0.5 scale then upscale — dense Merid grain without jank
      const tw = Math.max(1, Math.floor(w * 0.5));
      const th = Math.max(1, Math.floor(h * 0.5));
      const off = document.createElement("canvas");
      off.width = tw;
      off.height = th;
      const octx = off.getContext("2d");
      if (!octx) return;
      const img = octx.createImageData(tw, th);
      const data = img.data;
      for (let y = 0; y < th; y++) {
        const rowT = y / th;
        for (let x = 0; x < tw; x++) {
          const i = (y * tw + x) * 4;
          const n1 = hash(x * 0.09, y * 0.09);
          const n2 = hash(x * 0.22 + 3.1, y * 0.22);
          const n3 = hash(x * 0.5, y * 0.5 + 1.7);
          const bead = n1 * 0.45 + n2 * 0.35 + n3 * 0.2;
          const base = 0.64 + rowT * 0.16;
          const a = Math.min(0.93, base + bead * 0.28);
          const cool = bead * 18;
          data[i] = 150 + cool;
          data[i + 1] = 164 + cool * 0.85;
          data[i + 2] = 176 + cool * 0.7;
          data[i + 3] = Math.floor(a * 255);
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, w, h);

      // Soft bloom
      ctx.fillStyle = "rgba(210, 220, 230, 0.12)";
      ctx.fillRect(0, 0, w, h);

      // Warm Merid light shafts
      const beam = ctx.createLinearGradient(w * 0.8, 0, w * 0.05, h);
      beam.addColorStop(0, "rgba(255, 210, 130, 0.16)");
      beam.addColorStop(0.35, "rgba(255, 195, 110, 0.05)");
      beam.addColorStop(1, "rgba(255, 195, 110, 0)");
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, h);

      // Macro droplets on top of grain
      const beads = Math.floor((w * h) / 1100);
      for (let i = 0; i < beads; i++) {
        paintBead(
          Math.random() * w,
          Math.random() * h,
          (1.1 + Math.random() * 3.8) * dpr,
          0.4 + Math.random() * 0.4,
        );
      }

      // Pre-carved gravity runs
      const streaks = Math.floor(w / 42);
      for (let i = 0; i < streaks; i++) {
        const x = Math.random() * w;
        const y0 = Math.random() * h * 0.35;
        const len = h * (0.22 + Math.random() * 0.5);
        const width = (0.9 + Math.random() * 2.6) * dpr;
        ctx.globalCompositeOperation = "destination-out";
        const clear = ctx.createLinearGradient(x, y0, x, y0 + len);
        clear.addColorStop(0, "rgba(0,0,0,0.04)");
        clear.addColorStop(0.3, "rgba(0,0,0,0.28)");
        clear.addColorStop(1, "rgba(0,0,0,0.05)");
        ctx.strokeStyle = clear;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.quadraticCurveTo(
          x + (Math.random() - 0.5) * 12 * dpr,
          y0 + len * 0.5,
          x + (Math.random() - 0.5) * 6 * dpr,
          y0 + len,
        );
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
        paintBead(x, y0 + len, width * 1.3, 0.5);
      }
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      drips.current = [];
      fillCondensation();
    };

    const local = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((cx - r.left) / Math.max(1, r.width)) * canvas.width,
        y: ((cy - r.top) / Math.max(1, r.height)) * canvas.height,
      };
    };

    const stampWipe = (sx: number, sy: number, r: number) => {
      ctx.globalCompositeOperation = "destination-out";
      // Crisp center, soft feather — Merid finger wipe
      const clear = ctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
      clear.addColorStop(0, "rgba(0,0,0,1)");
      clear.addColorStop(0.55, "rgba(0,0,0,0.75)");
      clear.addColorStop(0.85, "rgba(0,0,0,0.22)");
      clear.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = clear;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Organic edge bites
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = r * (0.5 + Math.random() * 0.45);
        const nr = r * (0.1 + Math.random() * 0.22);
        const nx = sx + Math.cos(ang) * dist;
        const ny = sy + Math.sin(ang) * dist;
        const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
        ng.addColorStop(0, "rgba(0,0,0,0.4)");
        ng.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const wipe = (x: number, y: number, from: { x: number; y: number } | null) => {
      const scale = canvas.width / Math.max(1, canvas.getBoundingClientRect().width);
      const radius = brushCss * scale;

      if (from) {
        const dx = x - from.x;
        const dy = y - from.y;
        const dist = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(dist / (radius * 0.22)));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const jx = (Math.random() - 0.5) * radius * 0.1;
          const jy = (Math.random() - 0.5) * radius * 0.1;
          stampWipe(from.x + dx * t + jx, from.y + dy * t + jy, radius * (0.9 + Math.random() * 0.15));
        }
        if (Math.random() < 0.4 && drips.current.length < 48) {
          drips.current.push({
            x: x + (Math.random() - 0.5) * radius * 0.35,
            y,
            speed: (1.4 + Math.random() * 2.8) * dpr,
            width: (1.4 + Math.random() * 3) * dpr,
            life: 50 + Math.random() * 80,
          });
        }
      } else {
        stampWipe(x, y, radius);
      }
    };

    const interactive = (t: EventTarget | null) => {
      if (!(t instanceof Element)) return false;
      return Boolean(
        t.closest("a,button,input,textarea,select,[role='button'],[data-no-wipe],[role='tablist'],header,nav"),
      );
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (interactive(e.target)) return;
      wiping.current = true;
      setHint(false);
      const p = local(e.clientX, e.clientY);
      last.current = p;
      wipe(p.x, p.y, null);
      try {
        host.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!wiping.current) return;
      const p = local(e.clientX, e.clientY);
      wipe(p.x, p.y, last.current);
      last.current = p;
      if (e.pointerType !== "mouse") e.preventDefault();
    };

    const onUp = (e?: PointerEvent) => {
      wiping.current = false;
      last.current = null;
      if (e) {
        try {
          host.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let lastFog = performance.now();
    const tick = (ts: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);

      if (drips.current.length) {
        ctx.globalCompositeOperation = "destination-out";
        const next: Drip[] = [];
        for (const d of drips.current) {
          const ny = d.y + d.speed;
          ctx.strokeStyle = "rgba(0,0,0,0.6)";
          ctx.lineWidth = d.width;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + (Math.random() - 0.5) * 0.5 * dpr, ny);
          ctx.stroke();
          d.y = ny;
          d.life -= 1;
          d.x += (Math.random() - 0.5) * 0.35 * dpr;
          if (d.life > 0 && d.y < canvas.height) next.push(d);
          else {
            const tip = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.width * 2.4);
            tip.addColorStop(0, "rgba(0,0,0,0.55)");
            tip.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = tip;
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.width * 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        drips.current = next;
        ctx.globalCompositeOperation = "source-over";
      }

      if (reduced || wiping.current) return;
      // Slightly faster re-fog, still short of the original aggressive rate
      if (ts - lastFog < 200) return;
      lastFog = ts;
      ctx.globalCompositeOperation = "source-over";
      for (let i = 0; i < 2; i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const r = Math.min(canvas.width, canvas.height) * (0.04 + Math.random() * 0.06);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(165,178,190,0.038)");
        g.addColorStop(1, "rgba(165,178,190,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(tick);

    // Listen on section so empty glass areas wipe; skip UI via interactive()
    const root = host.closest("section") ?? host.parentElement ?? host;
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove, { passive: false });
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    window.addEventListener("pointerup", onUp as EventListener);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      window.removeEventListener("pointerup", onUp as EventListener);
    };
  }, [brushCss]);

  return (
    <div
      ref={hostRef}
      className={className}
      aria-hidden
      style={{ touchAction: "none" }}
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full" />
      {hint && (
        <p className="pointer-events-none absolute bottom-[14%] left-1/2 z-[1] -translate-x-1/2 text-center text-[11px] tracking-[0.16em] text-white/45 uppercase">
          Drag to wipe
        </p>
      )}
    </div>
  );
}
