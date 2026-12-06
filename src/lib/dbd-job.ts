export type DbdJob = {
  id: string;
  registration_number: string;
  status: "queued" | "running" | "complete" | "incomplete" | "failed";
  current_step: "info" | "position" | "income" | "ratios";
  total_calls: number;
  error_message: string | null;
  missing_parts: string[] | null;
  report_error: string | null;
  finished_at: string | null;
  created_at: string;
};
export const activeDbdJob = (job?: DbdJob) => job?.status === "queued" || job?.status === "running";
export function dbdJobText(job: DbdJob) {
  if (activeDbdJob(job))
    return job.status === "queued"
      ? "Queued for the company register. You can close this and come back."
      : "Getting the company register data. This can take a few minutes. You can close this and come back.";
  if (job.report_error) return job.report_error;
  if (job.status === "complete") return "Company register data stored. Reports updated.";
  return `${job.error_message ?? "The company register did not answer."} Nothing was saved; previous stored data is kept.`;
}
