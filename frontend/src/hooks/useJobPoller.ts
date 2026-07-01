import { useEffect, useRef, useState } from "react";
import type { Job } from "../types/intersection";
import { apiUrl } from "../lib/apiConfig";

/** Polls /api/jobs/{job_id} at 2Hz until the job reaches done/error, then stops. */
export function useJobPoller(jobId: string | null) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!jobId) { setJob(null); setError(null); return; }

    const poll = async () => {
      try {
        const res = await fetch(apiUrl(`/api/jobs/${jobId}`));
        if (!res.ok) { setError(`Server error: ${res.status}`); return; }
        const data: Job = await res.json();
        setJob(data);
        if (data.status === "done" || data.status === "error") {
          if (intervalRef.current) clearInterval(intervalRef.current);
        }
      } catch (e) {
        setError("Network error while polling job");
      }
    };

    poll();
    intervalRef.current = setInterval(poll, 500);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [jobId]);

  return { job, error };
}
