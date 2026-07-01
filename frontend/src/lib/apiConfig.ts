/**
 * Backend base URL.
 *
 * Local dev: leave VITE_API_BASE_URL unset — Vite's proxy routes /api to
 * localhost:7860 automatically (see vite.config.ts).
 *
 * Production (Vercel → HF Space): set VITE_API_BASE_URL to your Space URL,
 * e.g. https://dev-73-trafficai-backend.hf.space
 */
export const API_BASE_URL: string = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}
