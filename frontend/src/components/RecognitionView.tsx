import { useEffect, useState } from "react";
import { Badge, Button, InputField, cn } from "@figma/astraui";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Fingerprint,
  RefreshCw,
  Shield,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  enrollFace,
  verifyFace,
  getEnrolledFaces,
  type VerifyResponse,
  type EnrolledFaceItem,
} from "../api/client";
import { PageHeader } from "./PageHeader";

type Tab = "verify" | "enroll" | "directory";

export function RecognitionView() {
  const [tab, setTab] = useState<Tab>("verify");

  // Verify State
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [verifyPreview, setVerifyPreview] = useState<string | null>(null);
  const [threshold, setThreshold] = useState<number>(0.5);
  const [verifying, setVerifying] = useState<boolean>(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Enroll State
  const [enrollFile, setEnrollFile] = useState<File | null>(null);
  const [enrollPreview, setEnrollPreview] = useState<string | null>(null);
  const [enrollName, setEnrollName] = useState<string>("");
  const [enrollAge, setEnrollAge] = useState<number>(25);
  const [enrolling, setEnrolling] = useState<boolean>(false);
  const [enrollSuccess, setEnrollSuccess] = useState<string | null>(null);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  // Directory State
  const [enrolledList, setEnrolledList] = useState<EnrolledFaceItem[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(false);

  const fetchDirectory = async () => {
    setLoadingList(true);
    try {
      const res = await getEnrolledFaces();
      setEnrolledList(res.items || []);
    } catch (err: any) {
      console.warn("Failed to load enrolled faces:", err);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (tab === "directory") fetchDirectory();
  }, [tab]);

  const handleVerifyUpload = (file: File) => {
    setVerifyFile(file);
    setVerifyPreview(URL.createObjectURL(file));
    setVerifyResult(null);
    setVerifyError(null);
  };

  const handleEnrollUpload = (file: File) => {
    setEnrollFile(file);
    setEnrollPreview(URL.createObjectURL(file));
    setEnrollSuccess(null);
    setEnrollError(null);
  };

  const executeVerify = async () => {
    if (!verifyFile) return;
    setVerifying(true);
    setVerifyError(null);
    setVerifyResult(null);

    try {
      const res = await verifyFace(verifyFile, verifyFile.name, threshold);
      setVerifyResult(res);
    } catch (err: any) {
      setVerifyError(err?.message || "Verification request failed.");
    } finally {
      setVerifying(false);
    }
  };

  const executeEnroll = async () => {
    if (!enrollFile || !enrollName.trim()) {
      setEnrollError("Please provide a name and a facial portrait.");
      return;
    }
    setEnrolling(true);
    setEnrollError(null);
    setEnrollSuccess(null);

    try {
      const res = await enrollFace(enrollFile, enrollFile.name, enrollName.trim(), enrollAge);
      if (res.success) {
        setEnrollSuccess(`Successfully enrolled ${res.name}! 512D ArcFace embedding stored in database.`);
        setEnrollName("");
        setEnrollFile(null);
        setEnrollPreview(null);
      }
    } catch (err: any) {
      setEnrollError(err?.message || "Enrollment failed.");
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <div className="flex flex-col gap-2xl sm:gap-3xl md:gap-4xl">
      <PageHeader
        eyebrow="Age-Invariant Verification"
        title="ArcFace 512D Recognition"
        description="Enroll identities, verify across age gaps with 512D cosine similarity embeddings stay local."
        aside={
          <div className="hidden text-right md:block">
            <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Engine</p>
            <p className="mt-xs text-label-sm text-text-secondary">ArcFace ResNet SQLite directory</p>
          </div>
        }
      />

      {/* Tab Switcher */}
      <div className="tabs-scroll -mx-md border-b border-border-secondary px-md sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => setTab("verify")}
          className={cn(
            "flex shrink-0 items-center gap-xs border-b-2 px-lg py-md text-label-sm font-semibold transition-colors sm:px-xl",
            tab === "verify"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          )}
        >
          <ShieldCheck size={16} className="shrink-0" />
          <span className="sm:hidden">Verify</span>
          <span className="hidden sm:inline">Verify Identity</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("enroll")}
          className={cn(
            "flex shrink-0 items-center gap-xs border-b-2 px-lg py-md text-label-sm font-semibold transition-colors sm:px-xl",
            tab === "enroll"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          )}
        >
          <UserPlus size={16} className="shrink-0" />
          <span className="sm:hidden">Enroll</span>
          <span className="hidden sm:inline">Enroll Profile</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("directory")}
          className={cn(
            "flex shrink-0 items-center gap-xs border-b-2 px-lg py-md text-label-sm font-semibold transition-colors sm:px-xl",
            tab === "directory"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          )}
        >
          <Users size={16} className="shrink-0" />
          <span className="sm:hidden">Directory</span>
          <span className="hidden sm:inline">Enrolled Directory</span>
        </button>
      </div>

      {/* Tab 1: Verify */}
      {tab === "verify" && (
        <section className="grid grid-cols-1 gap-lg sm:gap-xl lg:grid-cols-12 lg:gap-2xl">
          {/* Left: Input image & threshold */}
          <div className="studio-panel flex flex-col gap-lg rounded-corner-lg border border-border-primary/70 p-lg sm:gap-xl sm:p-xl lg:col-span-5">
            <div className="border-b border-border-secondary pb-md">
              <span className="text-label font-semibold text-text-primary">Query Portrait</span>
              <p className="text-video-title text-text-tertiary">Any age cosine match</p>
            </div>

            {verifyPreview ? (
              <div className="relative aspect-[4/3] overflow-hidden rounded-corner-md border border-border-primary">
                <img src={verifyPreview} alt="Query face" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => { setVerifyFile(null); setVerifyPreview(null); setVerifyResult(null); }}
                  className="absolute right-2 top-2 rounded-corner-full bg-surface-dark/70 px-sm py-1 text-video-title text-on-brand hover:bg-surface-dark"
                >
                  Change Photo
                </button>
              </div>
            ) : (
              <label className="group relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-md rounded-corner-md bg-surface-secondary-bg/80 p-xl text-center transition-colors hover:bg-brand-tint/25">
                <span aria-hidden className="pointer-events-none absolute left-3 top-3 size-4 border-l border-t border-text-primary/35" />
                <span aria-hidden className="pointer-events-none absolute right-3 top-3 size-4 border-r border-t border-text-primary/35" />
                <span aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-4 border-b border-l border-text-primary/35" />
                <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 size-4 border-b border-r border-text-primary/35" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleVerifyUpload(e.target.files[0])}
                />
                <Fingerprint className="size-8 text-brand-primary" strokeWidth={1.5} absoluteStrokeWidth />
                <div>
                  <p className="text-label font-semibold text-text-primary">
                    Drop query photo, or <span className="text-brand-primary underline-offset-2 group-hover:underline">browse</span>
                  </p>
                  <p className="mt-0.5 text-video-title text-text-secondary">
                    Current, aged, or past portrait
                  </p>
                </div>
              </label>
            )}

            {/* Cosine Similarity Threshold Slider */}
            <div className="flex flex-col gap-xs border-t border-border-secondary pt-lg">
              <div className="flex items-center justify-between text-label-sm">
                <span className="font-semibold text-text-primary">Cosine match threshold</span>
                <span className="font-bold text-brand-primary">{threshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.30"
                max="0.80"
                step="0.05"
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value))}
                className="w-full accent-brand-primary"
              />
              <span className="text-video-title text-text-secondary">
                Standard 0.50, better for 10 to 30 yr age gaps
              </span>
            </div>

            <Button
              variant="primary"
              disabled={!verifyFile || verifying}
              iconStart={verifying ? <RefreshCw className="animate-spin" size={16} strokeWidth={1.5} /> : <ShieldCheck size={16} strokeWidth={1.5} absoluteStrokeWidth />}
              onClick={executeVerify}
              className="w-full justify-center shadow-cta"
            >
              {verifying ? "Computing 512D cosine…" : "Verify identity"}
            </Button>

            {verifyError && (
              <div className="flex items-start gap-sm rounded-corner-md border border-danger/30 bg-danger/10 p-md text-label-sm text-danger">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{verifyError}</span>
              </div>
            )}
          </div>

          {/* Right: Verification Outcome */}
          <div className="flex flex-col gap-xl lg:col-span-7">
            {verifyResult ? (
              <div className="flex flex-col gap-xl studio-panel rounded-corner-lg border border-border-secondary p-xl md:p-3xl">
                <div className="flex items-center justify-between">
                  <span className="text-label font-bold text-text-primary">Verification Outcome</span>
                  <Badge
                    label={verifyResult.match_found ? "IDENTITY CONFIRMED" : "NO MATCH"}
                    variant={verifyResult.match_found ? "brand" : "neutral"}
                  />
                </div>

                {verifyResult.match_found ? (
                  <div className="flex flex-col gap-lg rounded-corner-md border border-brand-primary/30 bg-brand-tint/30 p-2xl">
                    <div className="flex items-center gap-md">
                      <span className="flex size-14 items-center justify-center rounded-corner-full bg-brand-primary text-on-brand shadow-cta">
                        <UserCheck size={28} />
                      </span>
                      <div>
                        <span className="text-video-title font-semibold uppercase tracking-wider text-text-secondary">
                          Matched Identity
                        </span>
                        <h3 className="text-display font-bold text-text-primary">
                          {verifyResult.matched_name || "Enrolled Subject"}
                        </h3>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-md border-t border-border-secondary pt-md">
                      <div>
                        <span className="text-video-title text-text-secondary">Match Confidence</span>
                        <p className="text-section font-bold text-brand-dark">
                          {verifyResult.confidence.toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <span className="text-video-title text-text-secondary">Cosine Similarity</span>
                        <p className="text-section font-bold text-brand-primary">
                          {verifyResult.similarity_score.toFixed(3)}
                        </p>
                      </div>
                    </div>

                    <p className="text-label-sm text-text-secondary">
                      {verifyResult.message}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-md rounded-corner-md border border-border-primary bg-bg-subtle p-3xl text-center">
                    <span className="flex size-14 items-center justify-center rounded-corner-full bg-surface-neutral text-text-secondary">
                      <XCircle size={28} />
                    </span>
                    <h4 className="text-heading font-semibold text-text-primary">No Matching Enrolled Identity</h4>
                    <p className="max-w-copy text-label-sm text-text-secondary">
                      {verifyResult.message || "The query face did not match any profile in the database above the specified cosine threshold."}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-md border-t border-border-secondary pt-md text-video-title text-text-secondary">
                  <span className="flex items-center gap-xs">
                    <CheckCircle2 size={13} className="text-brand-primary" /> 512D ArcFace ResNet
                  </span>
                  <span className="flex items-center gap-xs">
                    <Cpu size={13} className="text-brand-primary" /> Invariant to +30yr Aging
                  </span>
                </div>
              </div>
            ) : (
              <div className="studio-panel flex h-fit w-full flex-col gap-lg rounded-corner-lg border border-border-primary/70 p-lg sm:p-xl">
                <div className="flex items-start justify-between gap-md border-b border-border-secondary pb-md">
                  <div>
                    <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Match</p>
                    <h3 className="mt-xs text-heading font-semibold text-text-primary">Ready to verify</h3>
                  </div>
                  <Shield className="size-6 shrink-0 text-brand-primary" strokeWidth={1.5} absoluteStrokeWidth />
                </div>
                <ol className="flex flex-col gap-sm text-left">
                  {[
                    "Upload a query portrait (any age)",
                    "Set cosine similarity threshold",
                    "Verify against enrolled 512D ArcFace profiles",
                  ].map((step, i) => (
                    <li key={step} className="flex items-start gap-md text-label text-text-secondary">
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-corner-sm border border-border-primary text-video-title font-semibold text-text-primary">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="border-t border-border-secondary pt-md text-video-title text-text-tertiary">
                  Match score and identity card render here after verification.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Tab 2: Enroll */}
      {tab === "enroll" && (
        <section className="grid w-full grid-cols-1 gap-lg sm:gap-xl lg:grid-cols-12 lg:gap-2xl">
          <div className="studio-panel flex flex-col gap-lg rounded-corner-lg border border-border-primary/70 p-lg sm:gap-xl sm:p-xl lg:col-span-5">
            <div className="border-b border-border-secondary pb-md">
              <span className="text-label font-semibold text-text-primary">Enrollment Portrait</span>
              <p className="text-video-title text-text-tertiary">Capture embed register</p>
            </div>

            {enrollPreview ? (
              <div className="relative aspect-[4/3] overflow-hidden rounded-corner-md border border-border-primary">
                <img src={enrollPreview} alt="Enroll face" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => { setEnrollFile(null); setEnrollPreview(null); }}
                  className="absolute right-2 top-2 rounded-corner-full bg-surface-dark/70 px-sm py-1 text-video-title text-on-brand"
                >
                  Change Photo
                </button>
              </div>
            ) : (
              <label className="group relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-md rounded-corner-md bg-surface-secondary-bg/80 p-xl text-center transition-colors hover:bg-brand-tint/25">
                <span aria-hidden className="pointer-events-none absolute left-3 top-3 size-4 border-l border-t border-text-primary/35" />
                <span aria-hidden className="pointer-events-none absolute right-3 top-3 size-4 border-r border-t border-text-primary/35" />
                <span aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-4 border-b border-l border-text-primary/35" />
                <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 size-4 border-b border-r border-text-primary/35" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleEnrollUpload(e.target.files[0])}
                />
                <UserPlus className="size-8 text-brand-primary" strokeWidth={1.5} absoluteStrokeWidth />
                <div>
                  <p className="text-label font-semibold text-text-primary">
                    Drop enrollment portrait, or <span className="text-brand-primary underline-offset-2 group-hover:underline">browse</span>
                  </p>
                  <p className="mt-0.5 text-video-title text-text-secondary">
                    Frontal face ArcFace 512D embedding
                  </p>
                </div>
              </label>
            )}
          </div>

          <div className="studio-panel flex h-fit w-full flex-col gap-lg rounded-corner-lg border border-border-primary/70 p-lg sm:p-xl lg:col-span-7">
            <div className="flex items-start justify-between gap-md border-b border-border-secondary pb-md">
              <div>
                <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Profile</p>
                <h3 className="mt-xs text-heading font-semibold text-text-primary">Enroll identity</h3>
              </div>
              <Shield className="size-6 shrink-0 text-brand-primary" strokeWidth={1.5} absoluteStrokeWidth />
            </div>

            <p className="text-label text-text-secondary">
              Registers a permanent 512D ArcFace vector for age-invariant verification later.
            </p>

            <div className="flex flex-col gap-xs">
              <label className="text-label-sm font-semibold text-text-primary">Subject full name</label>
              <InputField
                aria-label="Subject Full Name"
                placeholder="e.g. Dr. John Doe"
                value={enrollName}
                onChange={setEnrollName}
              />
            </div>

            <div className="flex flex-col gap-md border-t border-border-secondary pt-lg sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col">
                <span className="text-label-sm font-semibold text-text-primary">Age at enrollment</span>
                <span className="text-video-title text-text-secondary">Stored with the embedding for audit</span>
              </div>
              <div className="flex shrink-0 items-center gap-xs self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setEnrollAge((a) => Math.max(1, a - 1))}
                  className="flex size-8 items-center justify-center rounded-corner-sm border border-border-primary bg-surface-bg font-bold text-text-primary hover:bg-surface-hover"
                >
                  -
                </button>
                <span className="min-w-10 text-center text-label font-bold text-brand-primary">
                  {enrollAge}
                </span>
                <button
                  type="button"
                  onClick={() => setEnrollAge((a) => Math.min(100, a + 1))}
                  className="flex size-8 items-center justify-center rounded-corner-sm border border-border-primary bg-surface-bg font-bold text-text-primary hover:bg-surface-hover"
                >
                  +
                </button>
                <span className="pl-xs text-label-sm text-text-secondary">yrs</span>
              </div>
            </div>

            <div className="flex flex-col gap-md border-t border-border-secondary pt-lg">
              <Button
                variant="primary"
                disabled={!enrollFile || !enrollName.trim() || enrolling}
                iconStart={enrolling ? <RefreshCw className="animate-spin" size={16} strokeWidth={1.5} /> : <UserPlus size={16} strokeWidth={1.5} absoluteStrokeWidth />}
                onClick={executeEnroll}
                className="w-full justify-center shadow-cta sm:w-auto"
              >
                {enrolling ? "Generating embedding…" : "Enroll face profile"}
              </Button>

              {enrollSuccess && (
                <div className="flex items-start gap-sm rounded-corner-md border border-brand-primary/30 bg-brand-tint/40 p-md text-label-sm text-brand-dark">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand-primary" />
                  <span>{enrollSuccess}</span>
                </div>
              )}

              {enrollError && (
                <div className="flex items-start gap-sm rounded-corner-md border border-danger/30 bg-danger/10 p-md text-label-sm text-danger">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{enrollError}</span>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Tab 3: Directory */}
      {tab === "directory" && (
        <section className="flex flex-col gap-lg">
          <div className="flex flex-wrap items-end justify-between gap-md border-b border-border-secondary pb-md">
            <div>
              <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Directory</p>
              <h3 className="mt-xs text-heading font-semibold text-text-primary">
                Enrolled identities
                <span className="ml-sm text-label font-medium text-text-tertiary">({enrolledList.length})</span>
              </h3>
            </div>
            <Button
              variant="subtle"
              size="small"
              iconStart={<RefreshCw size={14} strokeWidth={1.5} className={loadingList ? "animate-spin" : ""} />}
              onClick={fetchDirectory}
            >
              Refresh
            </Button>
          </div>

          {enrolledList.length > 0 ? (
            <div className="grid grid-cols-1 gap-md sm:grid-cols-2 lg:grid-cols-3">
              {enrolledList.map((item) => (
                <div
                  key={item.id}
                  className="studio-panel flex flex-col gap-md rounded-corner-lg border border-border-primary/70 p-lg"
                >
                  <div className="flex items-center gap-md">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-corner-sm border border-border-primary text-label-sm font-bold text-brand-primary">
                      {item.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <h4 className="truncate text-label font-semibold text-text-primary">{item.name}</h4>
                      <p className="text-video-title text-text-secondary">
                        Enrolled at {item.age_at_enrollment ?? "N/A"} yrs
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border-secondary pt-md text-video-title text-text-tertiary">
                    <span className="font-mono">ID {item.user_id.slice(0, 8)}…</span>
                    <span>{new Date(item.enrolled_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="studio-panel flex h-fit w-full flex-col gap-lg rounded-corner-lg border border-border-primary/70 p-lg sm:p-xl">
              <div className="flex items-start justify-between gap-md border-b border-border-secondary pb-md">
                <div>
                  <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Empty</p>
                  <h4 className="mt-xs text-heading font-semibold text-text-primary">No identities yet</h4>
                </div>
                <Users className="size-6 shrink-0 text-brand-primary" strokeWidth={1.5} absoluteStrokeWidth />
              </div>
              <ol className="flex flex-col gap-sm text-left">
                {[
                  "Open the Enroll tab",
                  "Add a frontal portrait + subject name",
                  "Profiles appear here for future verify matches",
                ].map((step, i) => (
                  <li key={step} className="flex items-start gap-md text-label text-text-secondary">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-corner-sm border border-border-primary text-video-title font-semibold text-text-primary">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="border-t border-border-secondary pt-md text-video-title text-text-tertiary">
                Local SQLite store embeddings stay on this machine.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
