import type { NavLink } from "./types";

const img = (id: string, w = 1080) =>
  `https://images.unsplash.com/${id}?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=${w}`;

export const NAV_LINKS: NavLink[] = [
  { id: "showcase", label: "Capabilities" },
  { id: "use-cases", label: "Use Cases" },
  { id: "features", label: "Studio Tools" },
];

export const HERO_SLIDES = [
  {
    id: "bio-age",
    label: "Biological Age Estimation",
    image: img("photo-1517841905240-472988babdf9", 2000),
    prompt: "Estimate biological age from a frontal portrait using InsightFace",
  },
  {
    id: "facemesh-468",
    label: "468 Landmark Face Mesh",
    image: img("photo-1534528741775-53994a69daeb", 2000),
    prompt: "Map 468 MediaPipe landmarks for dermal biomarkers",
  },
  {
    id: "arcface",
    label: "Age-Invariant Recognition",
    image: img("photo-1500648767791-00dcc994a43e", 2000),
    prompt: "Verify identity across age gaps with ArcFace 512D embeddings",
  },
];

export const STYLE_CHIPS = [
  { label: "Bio-Age Scan", prompt: "Run biological age & acceleration analysis", view: "analysis" as const },
  { label: "Face Recognition", prompt: "Enroll or verify with ArcFace", view: "recognition" as const },
  { label: "Clinical Archive", prompt: "Browse past analysis sessions", view: "history" as const },
  { label: "Age Progression", prompt: "Optional +5 to +30 year preview", view: "progression" as const },
];

export interface ShowcaseItem {
  title: string;
  kind: "Image" | "Video";
  image: string;
  prompt: string;
  wide?: boolean;
}

export const SHOWCASE_ROWS: ShowcaseItem[][] = [
  [
    {
      title: "Biological Age Report",
      kind: "Image",
      image: img("photo-1517841905240-472988babdf9"),
      prompt: "InsightFace genderage model with calibrated youth-bias correction",
    },
    {
      title: "468 Landmark Mesh",
      kind: "Image",
      image: img("photo-1534528741775-53994a69daeb"),
      prompt: "MediaPipe FaceMesh topological map for feature extraction",
    },
    {
      title: "Acceleration Gauge",
      kind: "Image",
      image: img("photo-1500648767791-00dcc994a43e"),
      prompt: "Biological − chronological age → Accelerated / Normal / Decelerated",
    },
    {
      title: "Wrinkle Biomarkers",
      kind: "Image",
      image: img("photo-1548142813-c348350df52b"),
      prompt: "Forehead, crow's feet, and nasolabial fold severity scores",
    },
    {
      title: "ArcFace Enrollment",
      kind: "Image",
      image: img("photo-1506794778202-cad84cf45f1d"),
      prompt: "Store a 512-dim L2-normalized embedding for later verification",
    },
    {
      title: "Identity Match",
      kind: "Image",
      image: img("photo-1524504388940-b1c1722653e1"),
      prompt: "Cosine similarity match across significant age gaps",
    },
    {
      title: "Session Archive",
      kind: "Image",
      image: img("photo-1472099645785-5658abf4ff4e"),
      prompt: "Local SQLite history of past diagnostic sessions",
    },
  ],
  [
    {
      title: "Skin Texture Map",
      kind: "Image",
      image: img("photo-1519085360753-af0119f7cbe7"),
      prompt: "OpenCV epidermal roughness and uniformity metrics",
    },
    {
      title: "Symmetry Score",
      kind: "Image",
      image: img("photo-1522075469751-3a6694fb2f61"),
      prompt: "Bilateral facial balance used as a vitality signal",
    },
    {
      title: "Optional Progression",
      kind: "Image",
      image: img("photo-1507003211169-0a1dd7228f2d"),
      prompt: "Landmark-guided +5 / +10 / +20 / +30 year previews (CPU OpenCV)",
      wide: true,
    },
    {
      title: "On-Device Privacy",
      kind: "Image",
      image: img("photo-1580489944761-15a19d654956"),
      prompt: "Inference stays on your machine FastAPI + ONNX Runtime",
    },
    {
      title: "Live Verify Flow",
      kind: "Image",
      image: img("photo-1539571696357-5a69c17a67c6"),
      prompt: "Upload a current photo and match against enrolled profiles",
    },
  ],
];

export type UseCasePreviewKind = "bioage" | "recognition" | "biomarkers" | "privacy" | "forecast";

export interface UseCase {
  title: string;
  body: string;
  preview: UseCasePreviewKind;
  /** Primary portrait for this card */
  image: string;
  /** Second image when needed (recognition probe / forecast after) */
  afterImage?: string;
  beforeLabel?: string;
  afterLabel?: string;
}

/** Each option gets a matching demo forecast is not used on every card. */
export const USE_CASES: UseCase[] = [
  {
    title: "Estimate Biological Age",
    body: "Upload a frontal portrait, enter chronological age, and get a calibrated biological age plus an Age Acceleration Score with health tips.",
    preview: "bioage",
    // Same subject family as showcase “Biological Age Report” (not the old reused portrait)
    image: img("photo-1517841905240-472988babdf9"),
  },
  {
    title: "Age-Invariant Face Recognition",
    body: "Enroll once with ArcFace 512D embeddings, then verify the same person later even when facial aging has changed appearance.",
    preview: "recognition",
    // Same subject: young enroll + aged probe (visible 10 to 20yr cues, identity kept)
    image: "/samples/woman_0.png",
    afterImage: "/samples/woman_20.png",
  },
  {
    title: "Dermal Biomarker Breakdown",
    body: "Inspect wrinkle severity, skin texture, eye openness, and facial symmetry extracted via MediaPipe landmarks and OpenCV.",
    preview: "biomarkers",
    image: "/samples/dermal-mesh-v8.jpg",
  },
  {
    title: "Local Private Analysis",
    body: "Designed for local FastAPI + ONNX Runtime. Portraits and embeddings stay on your machine no SaaS signup required.",
    preview: "privacy",
    image: img("photo-1539571696357-5a69c17a67c6"),
  },
];

export interface Feature {
  title: string;
  body: string;
  image: string;
  cta: string;
  view: "analysis" | "progression" | "recognition" | "history";
  prompt?: string;
}

export const FEATURES: Feature[] = [
  {
    title: "Biological Age Diagnostic",
    body: "InsightFace + MediaPipe extract landmarks and estimate biological age, then compute acceleration status against your chronological age.",
    image: img("photo-1517841905240-472988babdf9", 1600),
    cta: "Open Diagnostic",
    view: "analysis",
  },
  {
    title: "Age Acceleration Gauge",
    body: "See whether aging is Accelerated, Normal, or Decelerated, with interpretation text and personalized recommendations.",
    image: img("photo-1500648767791-00dcc994a43e", 1600),
    cta: "View Acceleration",
    view: "analysis",
  },
  {
    title: "ArcFace Recognition",
    body: "Enroll profiles and verify identity with cosine similarity against stored 512-dimensional embeddings.",
    image: img("photo-1506794778202-cad84cf45f1d", 1600),
    cta: "Enroll & Verify",
    view: "recognition",
  },
  {
    title: "Clinical Archive",
    body: "Browse past SQLite sessions chronological age, biological age, acceleration score, and status.",
    image: img("photo-1534528741775-53994a69daeb", 1600),
    cta: "Open Archive",
    view: "history",
  },
  {
    title: "Optional Face Progression",
    body: "After analysis, preview landmark-guided aging at +5, +10, +20, and +30 years. Defaults to the offline OpenCV engine.",
    image: img("photo-1507003211169-0a1dd7228f2d", 1600),
    cta: "Preview Progression",
    view: "progression",
  },
];

export const MODELS = [
  "InsightFace buffalo_l",
  "MediaPipe 468 FaceMesh",
  "ArcFace 512D Embeddings",
  "OpenCV Feature Analyzer",
  "ONNX Runtime (CPU)",
  "FastAPI + SQLite",
];

export const STATS = [
  { value: 468, decimals: 0, suffix: "", label: "Facial landmarks tracked" },
  { value: 512, decimals: 0, suffix: "D", label: "ArcFace embedding size" },
  { value: 3, decimals: 0, suffix: "", label: "Core analytics modules" },
  { value: 100, decimals: 0, suffix: "%", label: "Local on-device pipeline" },
];

/** Kept for type compatibility Landing no longer shows pricing. */
export const PLANS = [
  {
    name: "Local Studio",
    monthly: 0,
    blurb: "Runs with your VitalEdge FastAPI backend on this machine.",
    perks: [
      "Biological age & acceleration",
      "ArcFace enroll + verify",
      "Session history archive",
      "Optional OpenCV progression",
    ],
    cta: "Open Studio",
  },
];
