import { useEffect, useState } from "react";
import { Badge, Button, cn } from "@figma/astraui";
import { ArrowRight, Calendar, Clock, RefreshCw } from "lucide-react";
import { ICON_STROKE } from "./icons";
import { getHistory, type HistoryItem } from "../api/client";
import { PageHeader } from "./PageHeader";

interface HistoryViewProps {
  onLoadSession: (sessionId: string, chronoAge: number, bioAge: number) => void;
}

export function HistoryView({ onLoadSession }: HistoryViewProps) {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await getHistory(50);
      setHistory(res.items || []);
    } catch (err: any) {
      console.warn("Failed to fetch history:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  return (
    <div className="flex flex-col gap-2xl sm:gap-3xl md:gap-4xl">
      <PageHeader
        eyebrow="Session Archive"
        title="Past Analysis Sessions"
        description="Review biological age analyses stored in the local VitalEdge SQLite database."
      />

      <div className="flex items-center justify-between border-b border-border-secondary pb-md">
        <span className="text-label font-semibold text-text-primary">
          Recorded Clinical Scans ({history.length})
        </span>
        <Button
          variant="subtle"
          size="small"
          iconStart={<RefreshCw size={14} className={loading ? "animate-spin" : ""} />}
          onClick={fetchHistory}
        >
          Refresh Archive
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center p-4xl">
          <RefreshCw className="animate-spin text-brand-primary" size={28} />
        </div>
      ) : history.length > 0 ? (
        <div className="grid grid-cols-1 gap-md md:grid-cols-2 lg:grid-cols-3">
          {history.map((item) => {
            const isDecelerated = (item.biological_age ?? 0) <= (item.chronological_age ?? 0);
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-md rounded-corner-md border border-border-secondary bg-surface-bg p-xl shadow-sm transition-colors hover:border-brand-primary"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-xs text-video-title font-medium text-text-secondary">
                    <Calendar size={13} /> {new Date(item.created_at).toLocaleDateString()}
                  </span>
                  <Badge
                    label={item.acceleration_status || "Analyzed"}
                    variant={isDecelerated ? "brand" : "neutral"}
                  />
                </div>

                <div className="grid grid-cols-2 gap-sm border-y border-border-secondary py-md">
                  <div>
                    <span className="text-video-title text-text-secondary">Biological Age</span>
                    <p className="text-heading font-bold text-text-primary">
                      {item.biological_age?.toFixed(1) ?? "N/A"} <span className="text-label-sm font-normal text-text-secondary">yrs</span>
                    </p>
                  </div>
                  <div>
                    <span className="text-video-title text-text-secondary">Chronological</span>
                    <p className="text-heading font-bold text-text-primary">
                      {item.chronological_age?.toFixed(0) ?? "N/A"} <span className="text-label-sm font-normal text-text-secondary">yrs</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-video-title text-text-secondary">
                  <span>Session: {item.session_id.slice(0, 8)}…</span>
                  <span className={cn("font-semibold", isDecelerated ? "text-brand-primary" : "text-danger")}>
                    {item.age_acceleration >= 0 ? `+${item.age_acceleration.toFixed(1)}` : item.age_acceleration?.toFixed(1)} yrs
                  </span>
                </div>

                <Button
                  variant="subtle"
                  size="small"
                  iconEnd={<ArrowRight size={14} />}
                  onClick={() => onLoadSession(item.session_id, item.chronological_age, item.biological_age)}
                  className="w-full justify-between border border-border-secondary text-brand-dark hover:bg-brand-tint/30"
                >
                  Open in Diagnostic
                </Button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="studio-panel flex flex-col gap-xl rounded-corner-lg border border-border-primary/70 p-lg sm:p-xl md:p-2xl">
          <div className="flex items-start justify-between gap-md border-b border-border-secondary pb-md">
            <div>
              <p className="text-video-title font-medium uppercase tracking-[0.12em] text-text-tertiary">Archive</p>
              <h4 className="mt-xs text-heading font-semibold text-text-primary">No sessions yet</h4>
            </div>
            <Clock className="size-6 shrink-0 text-brand-primary" strokeWidth={ICON_STROKE} absoluteStrokeWidth />
          </div>
          <p className="max-w-copy text-label text-text-secondary">
            Completed bio-age scans land here with timestamps, chronological vs biological age, and acceleration status.
          </p>
          <p className="border-t border-border-secondary pt-md text-video-title text-text-tertiary">
            Run a diagnostic from Bio-Age to populate this archive.
          </p>
        </div>
      )}
    </div>
  );
}
