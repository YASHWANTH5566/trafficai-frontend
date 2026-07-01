import { useState } from "react";
import UploadScreen from "./components/UploadScreen";
import ProcessingScreen from "./components/ProcessingScreen";
import ResultsScreen from "./components/ResultsScreen";
import { useJobPoller } from "./hooks/useJobPoller";

type AppView = "upload" | "processing" | "results";

export default function App() {
  const [view, setView] = useState<AppView>("upload");
  const [jobId, setJobId] = useState<string | null>(null);
  const { job, error } = useJobPoller(jobId);

  const handleJobStarted = (id: string) => {
    setJobId(id);
    setView("processing");
  };

  const handleReset = () => {
    setJobId(null);
    setView("upload");
  };

  // Auto-advance from processing to results when job finishes
  if (view === "processing" && job?.status === "done") {
    setView("results");
  }

  return (
    <div className="min-h-screen">
      {view === "upload" && (
        <UploadScreen onJobStarted={handleJobStarted} />
      )}

      {view === "processing" && job && (
        <ProcessingScreen job={job} />
      )}

      {view === "processing" && !job && (
        <div className="min-h-screen flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-muted">
            <div className="w-8 h-8 border-2 border-hairline border-t-accent rounded-full animate-spin" />
            <p className="font-mono text-sm">Starting analysis job…</p>
          </div>
        </div>
      )}

      {view === "processing" && job?.status === "error" && (
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-signal-red font-mono mb-4">
              Job failed: {job.error_message ?? "Unknown error"}
            </p>
            <button onClick={handleReset} className="font-mono text-sm text-muted underline">
              Try again
            </button>
          </div>
        </div>
      )}

      {view === "results" && job?.results && (
        <ResultsScreen job={job} onReset={handleReset} />
      )}

      {error && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-signal-red/10 border border-signal-red/30 text-signal-red font-mono text-xs px-4 py-2 rounded-lg">
          {error}
        </div>
      )}
    </div>
  );
}
