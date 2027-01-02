import { registerFailureText } from "@/lib/company-data-publishing";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listNoCompanyData, type NoCompanyDataRow } from "@/lib/no-company-data.functions";
import { extractDbd } from "@/lib/dbd-store.functions";
import { activeDbdJob } from "@/lib/dbd-job";
import { useDbdJobs } from "./use-dbd-jobs";
export function useNoCompanyData(before?: string) {
  const fn = useServerFn(listNoCompanyData);
  return useQuery({
    queryKey: ["no-company-data", before],
    queryFn: () => fn({ data: { before } }),
    staleTime: 15000,
  });
}
export function NoCompanyData() {
  const [pages, setPages] = useState<(string | undefined)[]>([undefined]);
  const q = useNoCompanyData(pages[pages.length - 1]);
  return (
    <section>
      <h2 className="text-xl font-semibold">No company data</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Confirmed companies with a Thai registration number and no stored data.
      </p>
      {q.error ? (
        <p role="alert">{q.error.message}</p>
      ) : q.isPending ? (
        <p>Loading…</p>
      ) : !q.data.total ? (
        <p>Every confirmed company has its data.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr>
                  {["Company", "Type", "Registration number", "Confirmed", ""].map((label, i) => (
                    <th key={i} className="p-3 text-left text-muted-foreground">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.data.rows.map((row) => (
                  <CompanyRow key={`${row.kind}:${row.id}`} row={row} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              variant="outline"
              disabled={pages.length === 1}
              onClick={() => setPages((current) => current.slice(0, -1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={!q.data.next}
              onClick={() => setPages((current) => [...current, q.data.next ?? undefined])}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
function CompanyRow({ row }: { row: NoCompanyDataRow }) {
  const fn = useServerFn(extractDbd),
    qc = useQueryClient();
  const jobs = useDbdJobs([row.reg]),
    job = jobs.latest.get(row.reg);
  const action = useMutation({
    mutationFn: () =>
      fn({
        data: { reg: row.reg, refresh: false, replaceManual: false, sourceScreen: "approvals" },
      }),
    onSuccess: async () => {
      await jobs.refreshJobs();
      await qc.invalidateQueries({ queryKey: ["no-company-data"] });
    },
  });
  const running = action.isPending || activeDbdJob(job);
  const error =
    action.error?.message ??
    (action.data && !action.data.ok ? action.data.error : null) ??
    (["failed", "incomplete"].includes(job?.status ?? "") ? job?.error_message : null);
  const correction =
    row.kind === "startup" ? (
      <Link to="/startups" search={{ view: "split", selected: row.id, checkNumber: row.id }}>
        Check number
      </Link>
    ) : row.kind === "investor" ? (
      <Link to="/investors" search={{ view: "split", selected: row.id, checkNumber: row.id }}>
        Check number
      </Link>
    ) : (
      <Link to="/advisors" search={{ view: "split", selected: row.id, checkNumber: row.id }}>
        Check number
      </Link>
    );
  return (
    <tr className="border-t border-border">
      <td className="p-3">
        <b className="block">{row.name}</b>
        <span className="text-muted-foreground">{row.ref}</span>
      </td>
      <td className="p-3">
        {row.kind === "startup" ? "Seller" : row.kind === "investor" ? "Buyer" : "Advisor"}
      </td>
      <td className="p-3">
        {row.reg}
        {!row.valid && <p className="text-destructive">Not a valid number</p>}
      </td>
      <td className="p-3 whitespace-nowrap">
        {row.confirmed
          ? new Date(row.confirmed).toLocaleDateString("en-GB", {
              timeZone: "Asia/Bangkok",
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "—"}
      </td>
      <td className="p-3">
        {!row.valid ? (
          <Button variant="outline" asChild>
            {correction}
          </Button>
        ) : running ? (
          <span className="flex items-center gap-2">
            <Loader2 size={15} className="animate-spin" />
            Extracting…
          </span>
        ) : (
          <>
            {error && (
              <p role="alert" className="mb-2 text-destructive">
                {registerFailureText(error)}
              </p>
            )}
            <Button onClick={() => action.mutate()}>{error ? "Try again" : "Extract data"}</Button>
          </>
        )}
      </td>
    </tr>
  );
}
