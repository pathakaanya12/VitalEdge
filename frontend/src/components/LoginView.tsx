import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Button, IconButton } from "@figma/astraui";
import { Lock, LogIn, User, X } from "lucide-react";
import { VitalEdgeMark } from "../landing/Header";
import { EASE_OUT_EXPO } from "../landing/motion";
import { login, type AuthUser } from "../api/auth";
import { ICON_STROKE } from "./icons";

interface LoginViewProps {
  open: boolean;
  onSuccess: (user: AuthUser) => void;
  onClose: () => void;
}

export function LoginView({ open, onSuccess, onClose }: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, busy, onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await login(username.trim(), password);
      onSuccess(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-md sm:p-xl" role="presentation">
          <motion.button
            type="button"
            aria-label="Dismiss sign-in"
            className="absolute inset-0 bg-black/50 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            onClick={() => {
              if (!busy) onClose();
            }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.75 }}
            className="relative z-10 w-full max-w-[26rem] overflow-hidden rounded-corner-lg border border-border-primary bg-glass-strong shadow-float backdrop-blur-glass"
          >
            {/* Soft brand wash same coral language as landing CTAs */}
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-brand-primary/15 blur-3xl"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-24 -left-10 size-40 rounded-full bg-brand-dark/10 blur-3xl"
            />

            <div className="relative border-b border-border-secondary px-xl pb-lg pt-xl sm:px-2xl sm:pt-2xl">
              <div className="absolute right-md top-md sm:right-lg sm:top-lg">
                <IconButton
                  aria-label="Close"
                  variant="subtle"
                  size="small"
                  disabled={busy}
                  onClick={onClose}
                  icon={<X className="size-4" strokeWidth={ICON_STROKE} absoluteStrokeWidth />}
                />
              </div>

              <motion.div
                className="flex flex-col items-center text-center"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE_OUT_EXPO, delay: 0.08 }}
              >
                <VitalEdgeMark badge className="mb-lg size-9" />
                <p className="text-eyebrow font-semibold uppercase tracking-[0.14em] text-brand-primary">
                  VitalEdge Studio
                </p>
                <h2
                  id={titleId}
                  className="mt-sm text-heading font-semibold tracking-tight text-text-primary sm:text-title"
                >
                  Sign in to continue
                </h2>
                <p className="mt-sm max-w-[20rem] text-label leading-relaxed text-text-secondary">
                  Local FastAPI access for bio-age, recognition, and archive tools.
                </p>
              </motion.div>
            </div>

            <form onSubmit={submit} className="relative flex flex-col gap-lg px-xl py-xl sm:px-2xl sm:pb-2xl">
              <label className="flex flex-col gap-sm">
                <span className="text-label-sm font-medium text-text-secondary">Username</span>
                <span className="relative flex items-center">
                  <User
                    className="pointer-events-none absolute left-md size-4 text-text-tertiary"
                    strokeWidth={ICON_STROKE}
                    absoluteStrokeWidth
                  />
                  <input
                    ref={inputRef}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username"
                    className="h-12 w-full rounded-corner-md border border-border-secondary bg-surface-bg/80 pl-3xl pr-md text-body text-text-primary outline-none transition-[border-color,box-shadow] placeholder:text-text-tertiary focus:border-brand-primary focus:shadow-[0_0_0_3px_rgba(213,89,72,0.15)]"
                    required
                  />
                </span>
              </label>

              <label className="flex flex-col gap-sm">
                <span className="text-label-sm font-medium text-text-secondary">Password</span>
                <span className="relative flex items-center">
                  <Lock
                    className="pointer-events-none absolute left-md size-4 text-text-tertiary"
                    strokeWidth={ICON_STROKE}
                    absoluteStrokeWidth
                  />
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-12 w-full rounded-corner-md border border-border-secondary bg-surface-bg/80 pl-3xl pr-md text-body text-text-primary outline-none transition-[border-color,box-shadow] placeholder:text-text-tertiary focus:border-brand-primary focus:shadow-[0_0_0_3px_rgba(213,89,72,0.15)]"
                    required
                  />
                </span>
              </label>

              {error && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-corner-md border border-danger/25 bg-danger/5 px-md py-sm text-label text-danger"
                  role="alert"
                >
                  {error}
                </motion.p>
              )}

              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="mt-sm">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={busy || !username.trim() || !password}
                  iconStart={<LogIn className="size-4" strokeWidth={ICON_STROKE} absoluteStrokeWidth />}
                  className="h-12 w-full justify-center shadow-cta"
                >
                  {busy ? "Signing in…" : "Open Studio"}
                </Button>
              </motion.div>

            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
