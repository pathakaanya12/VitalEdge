export type StyleId =
  | "horizon5"
  | "horizon10"
  | "horizon20"
  | "horizon30"
  | "mesh"
  | "vector"
  | "upload";

/** Diagnostic modes that can be forecasted (uploads are user portraits, not a model mode). */
export type GenerativeStyleId = Exclude<StyleId, "upload">;

export interface StylePreset {
  id: StyleId;
  label: string;
  prompt: string;
  image: string;
}

export interface Creation {
  id: string;
  prompt: string;
  style: StyleId;
  model: string;
  aspect: string;
  image: string;
  createdAt: number;
  favorite: boolean;
  /** Tailwind filter classes from a diagnostic preset, if this is an edited copy. */
  filter?: string;
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080`;

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "horizon5",
    label: "+5 Yrs (Subtle)",
    prompt: "Subtle micro-expression definition, early collagen matrix remodeling, and preserved bone architecture (+5 years)",
    image: unsplash("photo-1539571696357-5a69c17a67c6"),
  },
  {
    id: "horizon10",
    label: "+10 Yrs (Maturation)",
    prompt: "Natural adult contour refinement, mature nasolabial angle, and slight periocular tissue settling (+10 years)",
    image: unsplash("photo-1544005313-94ddf0286df2"),
  },
  {
    id: "horizon20",
    label: "+20 Yrs (Distinguished)",
    prompt: "Distinguished salt-and-pepper temple silvering, deeper skin maturation, and bone density preservation (+20 years)",
    image: unsplash("photo-1506794778202-cad84cf45f1d"),
  },
  {
    id: "horizon30",
    label: "+30 Yrs (Senior Cohort)",
    prompt: "Full silver hair maturation, authentic cranial identity retention, and natural facial aging (+30 years)",
    image: unsplash("photo-1507003211169-0a1dd7228f2d"),
  },
  {
    id: "mesh",
    label: "468 Landmark Mesh",
    prompt: "Dense 3D wireframe mesh isolating 468 landmark coordinates across periorbital and nasolabial zones",
    image: unsplash("photo-1524504388940-b1c1722653e1"),
  },
  {
    id: "vector",
    label: "Deep Biometric Embedding",
    prompt: "InsightFace ResNet-50 deep vector measuring cellular tissue wear against clinical longevity cohorts",
    image: unsplash("photo-1500648767791-00dcc994a43e"),
  },
];

/** Extra portrait outputs per diagnostic mode. */
export const STYLE_VARIANTS: Record<GenerativeStyleId, string[]> = {
  horizon5: [
    unsplash("photo-1539571696357-5a69c17a67c6"),
    unsplash("photo-1517841905240-472988babdf9"),
    unsplash("photo-1524504388940-b1c1722653e1"),
  ],
  horizon10: [
    unsplash("photo-1544005313-94ddf0286df2"),
    unsplash("photo-1534528741775-53994a69daeb"),
    unsplash("photo-1519085360753-af0119f7cbe7"),
  ],
  horizon20: [
    unsplash("photo-1506794778202-cad84cf45f1d"),
    unsplash("photo-1500648767791-00dcc994a43e"),
    unsplash("photo-1522075469751-3a6694fb2f61"),
  ],
  horizon30: [
    unsplash("photo-1507003211169-0a1dd7228f2d"),
    unsplash("photo-1472099645785-5658abf4ff4e"),
    unsplash("photo-1548142813-c348350df52b"),
  ],
  mesh: [
    unsplash("photo-1524504388940-b1c1722653e1"),
    unsplash("photo-1544005313-94ddf0286df2"),
    unsplash("photo-1534528741775-53994a69daeb"),
  ],
  vector: [
    unsplash("photo-1500648767791-00dcc994a43e"),
    unsplash("photo-1506794778202-cad84cf45f1d"),
    unsplash("photo-1507003211169-0a1dd7228f2d"),
  ],
};

export const MODEL_OPTIONS = [
  { value: "realistic-vision-v6", label: "Realistic Vision V6 (Local CUDA)" },
  { value: "insightface-resnet", label: "InsightFace ResNet-50" },
  { value: "arcface-512d", label: "ArcFace 512D Embeddings" },
  { value: "facemesh-468", label: "MediaPipe 468 FaceMesh" },
];

export const ASPECT_OPTIONS = [
  { value: "4:5", label: "Portrait 4:5" },
  { value: "1:1", label: "Frontal Square 1:1" },
  { value: "3:2", label: "Clinical Profile 3:2" },
  { value: "16:9", label: "Comparative Wide 16:9" },
];

export const styleLabel = (id: StyleId) =>
  id === "upload" ? "Calibrated Upload" : (STYLE_PRESETS.find((s) => s.id === id)?.label ?? id);
export const modelLabel = (value: string) =>
  MODEL_OPTIONS.find((m) => m.value === value)?.label ?? value;

const MINUTE = 60_000;
const now = Date.now();

export const INITIAL_CREATIONS: Creation[] = [
  {
    id: "c-1",
    prompt: STYLE_PRESETS[3].prompt,
    style: "horizon30",
    model: "realistic-vision-v6",
    aspect: "4:5",
    image: STYLE_VARIANTS.horizon30[0],
    createdAt: now - 4 * MINUTE,
    favorite: true,
  },
  {
    id: "c-2",
    prompt: STYLE_PRESETS[2].prompt,
    style: "horizon20",
    model: "realistic-vision-v6",
    aspect: "4:5",
    image: STYLE_VARIANTS.horizon20[0],
    createdAt: now - 26 * MINUTE,
    favorite: false,
  },
  {
    id: "c-3",
    prompt: STYLE_PRESETS[4].prompt,
    style: "mesh",
    model: "facemesh-468",
    aspect: "4:5",
    image: STYLE_VARIANTS.mesh[0],
    createdAt: now - 58 * MINUTE,
    favorite: false,
  },
  {
    id: "c-4",
    prompt: STYLE_PRESETS[1].prompt,
    style: "horizon10",
    model: "realistic-vision-v6",
    aspect: "4:5",
    image: STYLE_VARIANTS.horizon10[0],
    createdAt: now - 3 * 60 * MINUTE,
    favorite: true,
  },
  {
    id: "c-5",
    prompt: STYLE_PRESETS[0].prompt,
    style: "horizon5",
    model: "realistic-vision-v6",
    aspect: "4:5",
    image: STYLE_VARIANTS.horizon5[0],
    createdAt: now - 26 * 60 * MINUTE,
    favorite: false,
  },
  {
    id: "c-6",
    prompt: STYLE_PRESETS[5].prompt,
    style: "vector",
    model: "insightface-resnet",
    aspect: "4:5",
    image: STYLE_VARIANTS.vector[0],
    createdAt: now - 50 * 60 * MINUTE,
    favorite: false,
  },
];

export const EDIT_PRESETS = [
  {
    value: "horizon5",
    label: "+5 Yrs Projection",
    description: "Subtle micro-expression maturation",
    filter: "contrast-105 saturate-98 brightness-102",
  },
  {
    value: "horizon10",
    label: "+10 Yrs Projection",
    description: "Mature adult contour and nasolabial angle",
    filter: "contrast-110 saturate-95 brightness-100",
  },
  {
    value: "horizon20",
    label: "+20 Yrs Projection",
    description: "Distinguished salt-and-pepper temple silvering",
    filter: "sepia-[.15] contrast-115 saturate-88",
  },
  {
    value: "horizon30",
    label: "+30 Yrs Projection",
    description: "Full silver hair maturation and bone structure fidelity",
    filter: "sepia-[.25] contrast-120 saturate-82",
  },
  {
    value: "mesh",
    label: "468 Landmark Mesh",
    description: "Sub-millimeter topological coordinate tracking",
    filter: "contrast-130 saturate-120 hue-rotate-15",
  },
  {
    value: "pace",
    label: "Longevity Pace Contrast",
    description: "Cellular density and tissue elasticity visualization",
    filter: "contrast-125 saturate-110 brightness-105",
  },
];

export function timeAgo(ts: number) {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.round(diff / MINUTE);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
