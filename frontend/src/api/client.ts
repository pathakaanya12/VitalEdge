/**
 * VitalEdge — API Client
 * Connects the VitalEdge frontend to the FastAPI backend (http://127.0.0.1:8000).
 */

import { authHeaders, notifyAuthExpired } from "./auth";

export interface AgePredictionResult {
  biological_age: number;
  confidence: number;
  age_range_low?: number;
  age_range_high?: number;
  model_used?: string;
}

export interface AccelerationZone {
  label: string;
  range: [number, number];
  color: string;
}

export interface GaugeData {
  raw_score: number;
  clamped_score: number;
  gauge_value: number;
  min: number;
  max: number;
  zones: AccelerationZone[];
}

export interface AccelerationResult {
  score: number;
  status: string;
  emoji: string;
  color: string;
  interpretation: string;
  severity?: string;
  percentile: number;
  health_tips: string[];
  biological_age: number;
  chronological_age: number;
  gauge_data?: GaugeData;
}

export interface FacialFeatures {
  wrinkle_scores?: {
    forehead: number;
    left_eye_corner: number;
    right_eye_corner: number;
    nasolabial_left: number;
    nasolabial_right: number;
    mouth_area: number;
  };
  skin_texture?: {
    left_cheek_roughness: number;
    right_cheek_roughness: number;
    overall_roughness: number;
  };
  facial_proportions?: {
    eye_distance_ratio: number;
    face_aspect_ratio: number;
    lower_face_ratio: number;
    interpupillary_px: number;
  };
  eye_features?: {
    left_eye_openness: number;
    right_eye_openness: number;
    eye_asymmetry: number;
  };
  symmetry_score?: number;
  skin_tone?: {
    uniformity: number;
    brightness: number;
  };
  overall_wrinkle_index?: number;
  landmarks?: number[][];
  bbox?: number[];
}

export interface AnalyzeResponse {
  success: boolean;
  session_id: string;
  message: string;
  face_detected: boolean;
  age_prediction?: AgePredictionResult;
  acceleration?: AccelerationResult;
  facial_features?: FacialFeatures;
  image_filename: string;
}

export interface ProgressionResult {
  session_id: string;
  progressions: Record<string, string>; // "5yr", "10yr", "20yr", "30yr"
  current_age: number;
  status: string;
  model_used: string;
}

export interface HealthResponse {
  status: string;
  version: string;
  model_loaded: boolean;
}

// In dev with Vite proxy, '/api' routes straight to http://127.0.0.1:8000
const API_BASE = "";

async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, {
    ...init,
    headers: authHeaders(init?.headers),
  });
  if (res.status === 401) {
    notifyAuthExpired();
    throw new Error("Session expired. Please sign in again.");
  }
  return res;
}

/**
 * Health check to verify FastAPI backend is reachable.
 */
export async function checkBackendHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) {
    throw new Error(`Backend returned status ${res.status}`);
  }
  return res.json();
}

/** Backend validates by filename extension — never strip .jpg/.png before upload. */
function uploadFilename(file: File | Blob, fileName?: string): string {
  if (file instanceof File && /\.(jpe?g|png|webp)$/i.test(file.name)) {
    return file.name;
  }
  const raw = (fileName || (file instanceof File ? file.name : "portrait")).trim();
  if (/\.(jpe?g|png|webp)$/i.test(raw)) return raw;
  const mime = file.type || "image/jpeg";
  const ext = mime.includes("png") ? ".png" : mime.includes("webp") ? ".webp" : ".jpg";
  return `${raw.replace(/\.[^.]+$/, "") || "portrait"}${ext}`;
}

/**
 * Analyze a portrait: detects face, computes biological age, acceleration, and biomarkers.
 */
export async function analyzeFace(
  file: File | Blob,
  fileName: string,
  chronologicalAge: number,
): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append("file", file, uploadFilename(file, fileName));
  formData.append("chronological_age", String(chronologicalAge));

  const res = await apiFetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await readApiError(res, `Analysis failed with status ${res.status}`));
  }

  return res.json();
}

async function readApiError(res: Response, fallback: string): Promise<string> {
  const errorText = await res.text();
  if (!errorText) return fallback;
  try {
    const parsed = JSON.parse(errorText);
    if (typeof parsed?.detail === "string") return parsed.detail;
    if (Array.isArray(parsed?.detail)) {
      return parsed.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join("; ");
    }
  } catch {
    /* plain text */
  }
  return errorText;
}

/**
 * Generate future face progressions (+5, +10, +20, +30 yrs) for an existing session.
 */
export async function generateProgression(
  sessionId: string,
  model: string = "opencv",
  facialHair: string = "natural",
): Promise<ProgressionResult> {
  const url = `${API_BASE}/api/progression/${encodeURIComponent(sessionId)}?model=${encodeURIComponent(model)}&facial_hair=${encodeURIComponent(facialHair)}`;
  const res = await apiFetch(url);

  if (!res.ok) {
    throw new Error(await readApiError(res, `Progression generation failed with status ${res.status}`));
  }

  return res.json();
}

export interface HistoryItem {
  id: number;
  session_id: string;
  chronological_age: number;
  biological_age: number;
  age_acceleration: number;
  acceleration_status: string;
  created_at: string;
}

export interface HistoryResponse {
  total: number;
  items: HistoryItem[];
}

export interface EnrollResponse {
  success: boolean;
  user_id: string;
  name: string;
  age_at_enrollment?: number;
  message: string;
}

export interface VerifyResponse {
  match_found: boolean;
  confidence: number;
  similarity_score: number;
  matched_user_id?: string;
  matched_name?: string;
  matched_age_at_enrollment?: number;
  matched_enrolled_at?: string;
  message: string;
}

export interface EnrolledFaceItem {
  id: number;
  user_id: string;
  name: string;
  age_at_enrollment?: number;
  enrolled_at: string;
}

export interface EnrolledListResponse {
  total: number;
  items: EnrolledFaceItem[];
}

/**
 * Enroll a face into ArcFace 512D database.
 */
export async function enrollFace(
  file: File | Blob,
  fileName: string,
  name: string,
  age: number,
): Promise<EnrollResponse> {
  const formData = new FormData();
  formData.append("file", file, uploadFilename(file, fileName));
  formData.append("name", name);
  formData.append("age", String(age));

  const res = await apiFetch(`${API_BASE}/api/recognition/enroll`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await readApiError(res, `Enrollment failed with status ${res.status}`));
  }

  return res.json();
}

/**
 * Verify a facial photo against all enrolled ArcFace identities.
 */
export async function verifyFace(
  file: File | Blob,
  fileName: string,
  threshold: number = 0.5,
): Promise<VerifyResponse> {
  const formData = new FormData();
  formData.append("file", file, uploadFilename(file, fileName));
  formData.append("threshold", String(threshold));

  const res = await apiFetch(`${API_BASE}/api/recognition/verify`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await readApiError(res, `Verification failed with status ${res.status}`));
  }

  return res.json();
}

/**
 * Fetch all enrolled face profiles.
 */
export async function getEnrolledFaces(): Promise<EnrolledListResponse> {
  const res = await apiFetch(`${API_BASE}/api/recognition/enrolled`);
  if (!res.ok) {
    throw new Error(`Failed to fetch enrolled faces with status ${res.status}`);
  }
  return res.json();
}

/**
 * Fetch past clinical analysis sessions.
 */
export async function getHistory(limit: number = 20): Promise<HistoryResponse> {
  const res = await apiFetch(`${API_BASE}/api/history?limit=${limit}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch history with status ${res.status}`);
  }
  return res.json();
}

/**
 * Get direct progression image URL.
 */
export function getProgressionImageUrl(sessionId: string, years: number | string): string {
  return `${API_BASE}/api/progression/image/${encodeURIComponent(sessionId)}/${years}`;
}

/**
 * Get direct original uploaded image URL.
 */
export function getOriginalImageUrl(sessionId: string): string {
  return `${API_BASE}/api/image/${encodeURIComponent(sessionId)}`;
}
