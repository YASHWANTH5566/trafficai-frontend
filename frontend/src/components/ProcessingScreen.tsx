import type { Job } from "../types/intersection";
import { LANES } from "../types/intersection";

interface ProcessingScreenProps {
  job: Job;
}

const LANE_LABELS: Record<string, string> = {
  north: "North", south: "South", east: "East", west: "West"
};

export default function ProcessingScreen({ job }: ProcessingScreenProps) {
  const overall = Math.round(job.overall_progress_pct);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="text-center mb-10">
          <span className="font-mono text-xs tracking-[0.3em] text-accent uppercase">TrafficAI</span>
          <h2 className="mt-2 text-2xl font-extrabold text-ink">Analyzing intersection…</h2>
          <p className="mt-2 text-muted text-sm">
            Processing lanes sequentially — YOLO detection + ByteTrack on each frame.
            This takes a few minutes on CPU.
          </p>
        </div>

        {/* Overall progress ring */}
        <div className="flex justify-center mb-8">
          <div className="relative w-28 h-28">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="#232A36" strokeWidth="8" />
              <circle
                cx="50" cy="50" r="42" fill="none"
                stroke="#2ECC71" strokeWidth="8"
                strokeDasharray={`${2 * Math.PI * 42}`}
                strokeDashoffset={`${2 * Math.PI * 42 * (1 - overall / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center flex-col">
              <span className="font-mono text-2xl font-bold text-ink">{overall}%</span>
              <span className="font-mono text-[10px] text-muted uppercase tracking-wider">Overall</span>
            </div>
          </div>
        </div>

        {/* Per-lane progress bars */}
        <div className="space-y-3">
          {LANES.map((lane, i) => {
            const prog = job.lane_progress[lane];
            const pct = prog ? Math.round(prog.progress_pct) : 0;
            const isActive = job.current_lane === lane;
            const isDone = prog?.status === "done";
            const isError = prog?.status === "error";

            return (
              <div key={lane} className={`bg-panel rounded-xl border p-4 transition-all duration-300 ${
                isActive ? "border-accent" : isDone ? "border-signal-green/40" : "border-hairline"
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {isDone ? (
                      <span className="text-signal-green text-sm">✓</span>
                    ) : isError ? (
                      <span className="text-signal-red text-sm">✗</span>
                    ) : isActive ? (
                      <span className="w-2 h-2 rounded-full bg-accent animate-pulse_slow" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-faint" />
                    )}
                    <span className="font-mono text-sm font-semibold uppercase tracking-wider text-ink">
                      {LANE_LABELS[lane]}
                    </span>
                    {isActive && (
                      <span className="text-[10px] font-mono text-accent uppercase tracking-wider">
                        processing
                      </span>
                    )}
                  </div>
                  <span className={`font-mono text-sm ${isDone ? "text-signal-green" : "text-muted"}`}>
                    {isDone ? "done" : isError ? "error" : `${pct}%`}
                  </span>
                </div>
                <div className="h-1.5 bg-hairline rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isDone ? "bg-signal-green" : isError ? "bg-signal-red" : isActive ? "bg-accent" : "bg-faint"
                    }`}
                    style={{ width: `${isDone ? 100 : pct}%` }}
                  />
                </div>
                {isError && prog?.error_message && (
                  <p className="mt-1 text-xs text-signal-red font-mono">{prog.error_message}</p>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-6 text-center text-faint text-xs font-mono">
          Job ID: {job.job_id.slice(0, 8)}…
        </p>
      </div>
    </div>
  );
}
