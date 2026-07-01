// Batch job types - replaces the old live-dashboard intersection types

export type LaneName = "north" | "south" | "east" | "west";
export const LANES: LaneName[] = ["north", "south", "east", "west"];

export type JobStatus = "queued" | "processing" | "done" | "error";

export interface LaneProgress {
  lane: string;
  status: JobStatus;
  frames_processed: number;
  total_frames: number;
  progress_pct: number;
  error_message?: string | null;
}

export interface LaneSummary {
  lane: string;
  total_vehicles: number;
  counts_by_class: Record<string, number>;
  peak_vehicle_count: number;
  avg_vehicle_count: number;
  peak_queue_length_m: number;
  avg_queue_length_m: number;
  peak_density_pct: number;
  avg_density_pct: number;
  total_green_time_s: number;
  total_red_time_s: number;
  max_waiting_time_s: number;
  average_priority_score: number;
  emergency_events: number;
  video_duration_s: number;
  frames_processed: number;
  output_video_path: string | null;
}

export interface SignalEvent {
  timestamp_s: number;
  lane: string;
  signal: string;
  reason: string;
  priority_score: number;
}

export interface JobResults {
  lanes: Record<string, LaneSummary>;
  signal_timeline: SignalEvent[];
  total_vehicles_processed: number;
  total_simulated_duration_s: number;
  overall_average_wait_s: number;
  processing_wall_time_s: number;
}

export interface Job {
  job_id: string;
  status: JobStatus;
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
  current_lane: string | null;
  lane_progress: Record<string, LaneProgress>;
  overall_progress_pct: number;
  results: JobResults | null;
  error_message: string | null;
}
