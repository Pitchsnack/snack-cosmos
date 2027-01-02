import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDbdJobs } from "@/lib/dbd-store.functions";
import { activeDbdJob, type DbdJob } from "@/lib/dbd-job";

/** Read-only polling. The queue executes entirely through the authenticated database scheduler. */
export function useDbdJobs(registrations: (string | null | undefined)[]) {
  const fn = useServerFn(getDbdJobs);
  const qc = useQueryClient();
  const regs = [
    ...new Set(registrations.filter((r): r is string => !!r && /^\d{13}$/.test(r))),
  ].sort();
  const q = useQuery({
    queryKey: ["dbd-jobs", regs],
    queryFn: () => fn({ data: { regs } }),
    enabled: !!regs.length,
    refetchInterval: (query) => (query.state.data?.some(activeDbdJob) ? 2500 : false),
  });
  const latest = new Map<string, DbdJob>();
  for (const j of q.data ?? [])
    if (!latest.has(j.registration_number)) latest.set(j.registration_number, j);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const job of q.data ?? []) {
      if (activeDbdJob(job) || !job.finished_at || seen.current.has(job.id)) continue;
      seen.current.add(job.id);
      for (const key of [
        "dbd-store",
        "paid-reports",
        "report-orders",
        "reports-hub",
        "financials",
        "startup-financials",
        "company-info-th",
        "advisors-admin",
        "company-verification",
        "reg-review",
        "approvals",
        "publication-data",
        "one-step-approvals",
        "no-company-data",
      ])
        void qc.invalidateQueries({ queryKey: [key] });
    }
  }, [q.data, qc]);
  return { latest, refreshJobs: () => qc.invalidateQueries({ queryKey: ["dbd-jobs"] }) };
}
