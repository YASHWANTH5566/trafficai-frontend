import { useState, useRef, useCallback } from "react";
import type { LaneName } from "../types/intersection";
import { LANES } from "../types/intersection";
import { apiUrl } from "../lib/apiConfig";

interface UploadScreenProps {
  onJobStarted: (jobId: string) => void;
}

const LANE_LABELS: Record<LaneName, string> = {
  north: "North", south: "South", east: "East", west: "West",
};

const LANE_ICONS: Record<LaneName, string> = {
  north: "↑", south: "↓", east: "→", west: "←",
};

export default function UploadScreen({ onJobStarted }: UploadScreenProps) {
  const [files, setFiles] = useState<Record<string, File | null>>({ north: null, south: null, east: null, west: null });
  const [dragging, setDragging] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const ready = LANES.every(l => files[l] !== null);

  const handleFile = useCallback((lane: string, file: File | null) => {
    if (file && !file.type.startsWith("video/") && !file.name.match(/\.(mp4|avi|mov|mkv|webm)$/i)) {
      setUploadError(`${lane}: please select a video file (.mp4, .avi, .mov, etc.)`);
      return;
    }
    setFiles(prev => ({ ...prev, [lane]: file }));
    setUploadError(null);
  }, []);

  const handleSubmit = async () => {
    if (!ready || uploading) return;
    setUploading(true);
    setUploadError(null);

    const form = new FormData();
    for (const lane of LANES) form.append(lane, files[lane]!);

    try {
      const res = await fetch(apiUrl("/api/analyze"), { method: "POST", body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || "Upload failed");
      }
      const { job_id } = await res.json();
      onJobStarted(job_id);
    } catch (e: any) {
      setUploadError(e.message ?? "Upload failed");
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-3xl">
        {/* Header */}
        <div className="text-center mb-10">
          <span className="font-mono text-xs tracking-[0.3em] text-accent uppercase">TrafficAI</span>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
            Intersection Analyzer
          </h1>
          <p className="mt-3 text-muted text-sm max-w-lg mx-auto">
            Upload one video per approach. The system detects and tracks vehicles, 
            simulates autonomous signal control, and returns annotated videos with 
            bounding boxes and a full traffic summary.
          </p>
        </div>

        {/* Upload grid */}
        <div className="grid grid-cols-2 gap-4">
          {LANES.map(lane => (
            <DropZone
              key={lane}
              lane={lane}
              label={LANE_LABELS[lane]}
              icon={LANE_ICONS[lane]}
              file={files[lane]}
              isDragging={dragging === lane}
              onFile={f => handleFile(lane, f)}
              onDragEnter={() => setDragging(lane)}
              onDragLeave={() => setDragging(null)}
            />
          ))}
        </div>

        {/* Error */}
        {uploadError && (
          <div className="mt-4 px-4 py-3 rounded-lg bg-signal-red/10 border border-signal-red/30 text-signal-red font-mono text-sm">
            {uploadError}
          </div>
        )}

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={!ready || uploading}
          className={`mt-6 w-full py-4 rounded-xl font-mono font-semibold text-sm tracking-wider uppercase transition-all duration-200 ${
            ready && !uploading
              ? "bg-signal-green text-black hover:brightness-110 cursor-pointer"
              : "bg-hairline text-faint cursor-not-allowed"
          }`}
        >
          {uploading
            ? "Uploading videos…"
            : ready
            ? "Analyze Intersection →"
            : `Select all 4 videos (${LANES.filter(l => files[l]).length}/4 ready)`}
        </button>

        <p className="mt-4 text-center text-faint text-xs font-mono">
          Supported formats: .mp4 .avi .mov .mkv .webm · Max 200MB per file
        </p>
      </div>
    </div>
  );
}

function DropZone({ lane, label, icon, file, isDragging, onFile, onDragEnter, onDragLeave }: {
  lane: string; label: string; icon: string; file: File | null;
  isDragging: boolean; onFile: (f: File | null) => void;
  onDragEnter: () => void; onDragLeave: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    onDragLeave();
    const f = e.dataTransfer.files[0] || null;
    onFile(f);
  };

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={e => { e.preventDefault(); onDragEnter(); }}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`relative cursor-pointer rounded-xl border-2 transition-all duration-200 p-5 flex flex-col items-center gap-3 min-h-[140px] justify-center
        ${file
          ? "border-signal-green bg-signal-green/5"
          : isDragging
          ? "border-accent bg-accent/5"
          : "border-hairline bg-panel hover:border-faint"
        }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="video/*,.mp4,.avi,.mov,.mkv,.webm"
        className="hidden"
        onChange={e => onFile(e.target.files?.[0] || null)}
      />
      <div className={`text-3xl font-mono ${file ? "text-signal-green" : "text-faint"}`}>
        {file ? "✓" : icon}
      </div>
      <div className="text-center">
        <div className={`font-mono font-semibold text-sm uppercase tracking-widest ${file ? "text-signal-green" : "text-ink"}`}>
          {label}
        </div>
        {file ? (
          <div className="mt-1 text-xs text-muted font-mono truncate max-w-[160px]">
            {file.name}
            <span className="text-faint ml-1">({(file.size / 1024 / 1024).toFixed(1)}MB)</span>
          </div>
        ) : (
          <div className="mt-1 text-xs text-faint">Drop video or click</div>
        )}
      </div>
      {file && (
        <button
          onClick={e => { e.stopPropagation(); onFile(null); }}
          className="absolute top-2 right-2 w-5 h-5 rounded-full bg-hairline text-faint text-xs hover:bg-signal-red hover:text-white transition-colors flex items-center justify-center"
        >
          ×
        </button>
      )}
    </div>
  );
}
