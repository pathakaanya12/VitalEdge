import type { AnalyzeResponse, ProgressionResult } from "../api/client";

export interface StartOptions {
  prompt?: string;
  view?: "analysis" | "progression" | "recognition" | "history";
  model?: string;
  aspect?: string;
  /** A photo uploaded on the AI Photo Editor page. */
  upload?: { image: string; name: string; file?: File; sessionId?: string };
  /** Edit preset and extra direction picked before entering the studio. */
  preset?: string;
  note?: string;
  sessionId?: string;
  analysis?: AnalyzeResponse;
  chronologicalAge?: number;
  progressions?: Record<string, string>;
}

export interface NavLink {
  id: string;
  label: string;
}

export type StartHandler = (options?: StartOptions) => void;
export type ScrollToHandler = (id: string) => void;
