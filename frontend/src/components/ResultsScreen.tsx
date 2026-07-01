import { useState } from "react";
import type { Job, LaneSummary } from "../types/intersection";
import { LANES } from "../types/intersection";
import { apiUrl } from "../lib/apiConfig";

interface ResultsScreenProps {
  job: Job;
  onReset: () => void;
}

const LANE_LABELS: Record<string, string> = {
  north: "North", south: "South", east: "East", west: "West"
};

export default function ResultsScreen({ job, onReset }: ResultsScreenProps) {
  const results = job.results!;
  const [activeVideo, setActiveVideo] = useState<string | null>(null);

  const totalVehicles = results.total_vehicles_processed;
  const duration = results.total_simulated_duration_s;
  const procTime = results.processing_wall_time_s;

  return (
    <div className="min-h-screen px-4 sm:px-8 py-8 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <span className="font-mono text-xs tracking-[0.3em] text-accent uppercase">TrafficAI</span>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Analysis Complete
          </h1>
          <p className="mt-1 text-muted text-sm">
            {totalVehicles.toLocaleString()} vehicles detected · {fmt(duration)} of footage · processed in {fmt(procTime)}
          </p>
        </div>
        <button
          onClick={onReset}
          className="font-mono text-xs text-muted hover:text-ink border border-hairline hover:border-faint px-4 py-2 rounded-lg transition-colors"
        >
          ← Analyze Again
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <SummaryCard label="Total Vehicles" value={totalVehicles.toLocaleString()} />
        <SummaryCard label="Footage Duration" value={fmt(duration)} />
        <SummaryCard label="Processing Time" value={fmt(procTime)} />
        <SummaryCard label="Avg Wait Time" value={`${results.overall_average_wait_s.toFixed(0)}s`} />
      </div>

      {/* Per-lane results */}
      <h2 className="font-mono text-xs uppercase tracking-widest text-muted mb-3">Lane Breakdown</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {LANES.map(lane => {
          const summary = results.lanes[lane];
          if (!summary) return null;
          return (
            <LaneCard
              key={lane}
              lane={lane}
              summary={summary}
              jobId={job.job_id}
              onPlayVideo={() => setActiveVideo(activeVideo === lane ? null : lane)}
              videoOpen={activeVideo === lane}
            />
          );
        })}
      </div>

      {/* Class breakdown table */}
      <ClassBreakdownTable results={results} />

      {/* Video modal */}
      {activeVideo && (
        <VideoModal
          lane={activeVideo}
          jobId={job.job_id}
          onClose={() => setActiveVideo(null)}
        />
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-panel border border-hairline rounded-xl p-4">
      <div className="font-mono text-[10px] uppercase tracking-wider text-faint">{label}</div>
      <div className="font-mono text-2xl font-bold text-ink mt-1 text-tabular">{value}</div>
    </div>
  );
}

function LaneCard({ lane, summary, jobId, onPlayVideo, videoOpen }: {
  lane: string; summary: LaneSummary; jobId: string;
  onPlayVideo: () => void; videoOpen: boolean;
}) {
  const greenPct = summary.total_green_time_s + summary.total_red_time_s > 0
    ? Math.round(summary.total_green_time_s / (summary.total_green_time_s + summary.total_red_time_s) * 100)
    : 0;

  return (
    <div className={`bg-panel border rounded-xl overflow-hidden transition-all duration-200 ${
      videoOpen ? "border-accent" : "border-hairline"
    }`}>
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-3">
          <span className="font-mono font-bold text-sm uppercase tracking-widest text-ink">
            {LANE_LABELS[lane]}
          </span>
          <span className="font-mono text-xl font-bold text-signal-green">
            {summary.total_vehicles}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs font-mono mb-3">
          <Stat label="Peak vehicles" value={String(summary.peak_vehicle_count)} />
          <Stat label="Avg vehicles/frame" value={summary.avg_vehicle_count.toFixed(1)} />
          <Stat label="Peak queue" value={`${summary.peak_queue_length_m.toFixed(0)}m`} />
          <Stat label="Avg density" value={`${summary.avg_density_pct.toFixed(0)}%`} />
          <Stat label="Green time" value={fmt(summary.total_green_time_s)} />
          <Stat label="Max wait" value={`${summary.max_waiting_time_s.toFixed(0)}s`} />
          {summary.emergency_events > 0 && (
            <Stat label="Emergency events" value={String(summary.emergency_events)} accent="red" />
          )}
        </div>

        {/* Green/red time bar */}
        <div className="mb-3">
          <div className="flex justify-between text-[10px] font-mono text-faint mb-1">
            <span>Signal Time</span>
            <span>{greenPct}% green</span>
          </div>
          <div className="h-1.5 bg-signal-red/40 rounded-full overflow-hidden">
            <div className="h-full bg-signal-green rounded-full" style={{ width: `${greenPct}%` }} />
          </div>
        </div>

        {/* Vehicle classes */}
        {Object.entries(summary.counts_by_class).length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {Object.entries(summary.counts_by_class).map(([cls, count]) => (
              <span key={cls} className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-hairline text-muted">
                {cls}: {count}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Video controls */}
      <div className="border-t border-hairline px-4 py-3 flex gap-2">
        <button
          onClick={onPlayVideo}
          className={`flex-1 text-xs font-mono uppercase tracking-wider py-2 rounded-lg transition-colors ${
            videoOpen
              ? "bg-accent/20 text-accent border border-accent/40"
              : "bg-hairline text-muted hover:text-ink hover:bg-faint/40"
          }`}
        >
          {videoOpen ? "▶ Viewing" : "▶ Play annotated"}
        </button>
        <a
          href={apiUrl(`/api/results/${jobId}/${lane}`)}
          download={`${lane}_annotated.mp4`}
          className="px-3 py-2 text-xs font-mono bg-hairline text-muted hover:text-ink hover:bg-faint/40 rounded-lg transition-colors"
          title="Download annotated video"
        >
          ↓
        </a>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: "red" }) {
  return (
    <div>
      <span className="text-faint">{label}: </span>
      <span className={accent === "red" ? "text-signal-red" : "text-ink"}>{value}</span>
    </div>
  );
}

function ClassBreakdownTable({ results }: { results: any }) {
  // Aggregate all classes across all lanes
  const allClasses = new Set<string>();
  for (const summary of Object.values(results.lanes) as LaneSummary[]) {
    Object.keys(summary.counts_by_class).forEach(c => allClasses.add(c));
  }
  if (allClasses.size === 0) return null;

  return (
    <div className="mb-8">
      <h2 className="font-mono text-xs uppercase tracking-widest text-muted mb-3">Vehicle Class Breakdown</h2>
      <div className="bg-panel border border-hairline rounded-xl overflow-hidden">
        <table className="w-full text-xs font-mono">
          <thead>
            <tr className="border-b border-hairline">
              <th className="text-left px-4 py-3 text-faint uppercase tracking-wider">Class</th>
              {LANES.map(l => (
                <th key={l} className="text-right px-4 py-3 text-faint uppercase tracking-wider">
                  {LANE_LABELS[l] ?? l}
                </th>
              ))}
              <th className="text-right px-4 py-3 text-accent uppercase tracking-wider">Total</th>
            </tr>
          </thead>
          <tbody>
            {[...allClasses].sort().map((cls, i) => {
              const rowTotal = LANES.reduce((sum, lane) => {
                return sum + (results.lanes[lane]?.counts_by_class[cls] ?? 0);
              }, 0);
              return (
                <tr key={cls} className={i % 2 === 0 ? "" : "bg-white/[0.01]"}>
                  <td className="px-4 py-2.5 text-ink capitalize">{cls.replace("_", " ")}</td>
                  {LANES.map(lane => (
                    <td key={lane} className="px-4 py-2.5 text-right text-muted tabular-nums">
                      {results.lanes[lane]?.counts_by_class[cls] ?? 0}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-right text-ink font-bold tabular-nums">{rowTotal}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function VideoModal({ lane, jobId, onClose }: { lane: string; jobId: string; onClose: () => void }) {
  const src = apiUrl(`/api/results/${jobId}/${lane}`);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-panel rounded-2xl border border-hairline overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-hairline">
          <span className="font-mono text-sm font-semibold uppercase tracking-widest text-ink">
            {LANE_LABELS[lane]} — Annotated Output
          </span>
          <div className="flex items-center gap-3">
            <a
              href={src}
              download={`${lane}_annotated.mp4`}
              className="font-mono text-xs text-muted hover:text-ink border border-hairline rounded-lg px-3 py-1.5 transition-colors"
            >
              ↓ Download
            </a>
            <button
              onClick={onClose}
              className="font-mono text-xs text-muted hover:text-ink border border-hairline rounded-lg px-3 py-1.5 transition-colors"
            >
              ✕ Close
            </button>
          </div>
        </div>
        <video
          src={src}
          controls
          autoPlay
          className="w-full bg-black"
          style={{ maxHeight: "70vh" }}
        />
      </div>
    </div>
  );
}

function fmt(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}
