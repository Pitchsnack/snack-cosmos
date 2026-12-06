import { Loader2 } from "lucide-react";
import { activeDbdJob, dbdJobText } from "@/lib/dbd-job";
import { useDbdJobs } from "./use-dbd-jobs";

export function RegisterJobStatus({ reg }: { reg: string | null | undefined }) {
  const { latest } = useDbdJobs([reg]);
  const job = reg ? latest.get(reg) : undefined;
  if (!job) return null;
  const failed = job.status === "failed" || job.status === "incomplete" || !!job.report_error;
  return (
    <p
      role={failed ? "alert" : "status"}
      className={`my-2 flex items-center gap-2 text-sm ${failed ? "text-destructive" : "text-muted-foreground"}`}
    >
      {activeDbdJob(job) && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
      {dbdJobText(job)}
    </p>
  );
}
