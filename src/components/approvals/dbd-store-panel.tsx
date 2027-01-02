import { registerFailureText } from "@/lib/company-data-publishing";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Database, Loader2, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { RegisterConfirm } from "./register-confirm";
import { useRegisterDialogLayer } from "./use-register-dialog-layer";
import {
  deleteDbd,
  extractDbd,
  getDbdStore,
  saveManualDbd,
  retryStoredRegisterReports,
} from "@/lib/dbd-store.functions";
import { useDbdJobs } from "./use-dbd-jobs";
import { activeDbdJob, dbdJobText } from "@/lib/dbd-job";
import { isIncompleteText, storedOn } from "@/lib/dbd-fetch-result";
import type { DbdStoreState, StoreData } from "@/lib/dbd-store.server";

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Bangkok",
      })
    : "";

/**
 * Control Admin controls for the shared DBD store of one registration number:
 * Extract data (nothing is fetched on opening), Try again, Enter data by hand,
 * Refresh from the company register and Delete company register data — each with its confirm.
 */
export function DbdStorePanel({
  reg,
  initial,
  onChanged,
  sourceScreen = "reports_hub",
  advisor = false,
}: {
  reg: string | null;
  initial?: DbdStoreState;
  onChanged?: () => void;
  advisor?: boolean;
  sourceScreen?:
    | "approvals"
    | "reports_hub"
    | "paid_reports"
    | "paid_reports_bulk"
    | "advisor_registry";
}) {
  const qc = useQueryClient();
  const getFn = useServerFn(getDbdStore);
  const extractFn = useServerFn(extractDbd);
  const deleteFn = useServerFn(deleteDbd);
  const retryReportsFn = useServerFn(retryStoredRegisterReports);
  const jobs = useDbdJobs([reg]);
  const job = reg ? jobs.latest.get(reg) : undefined;
  const key = ["dbd-store", reg];
  const q = useQuery({
    queryKey: key,
    queryFn: () => getFn({ data: { reg } }),
    enabled: !!reg,
    initialData: initial ? { state: initial, data: null } : undefined,
    staleTime: 10_000,
  });
  const [confirm, setConfirm] = useState<null | "refresh" | "delete" | "replace_manual">(null);
  const [manual, setManual] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    failed: boolean;
    action?: "delete";
  } | null>(null);
  const done = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ["dbd-store"] });
    onChanged?.();
  };

  const extract = useMutation({
    mutationFn: (v: { refresh: boolean; replaceManual?: boolean }) =>
      extractFn({
        data: {
          reg: reg ?? "",
          refresh: v.refresh,
          replaceManual: !!v.replaceManual,
          sourceScreen,
        },
      }),
    onMutate: () => setFeedback(null),
    onSuccess: (r, v) => {
      if (r.ok && "queued" in r) {
        setFeedback(null);
        void jobs.refreshJobs();
        return;
      }
      if (r.ok) {
        const text = v.refresh
          ? "Refreshed from the company register. Analyst edits are kept on top."
          : "Company register data extracted and stored.";
        setFeedback({ text, failed: false });
      } else {
        const f = r as { error: string; kept?: boolean; missing?: string[] | null };
        const text = f.missing
          ? `${f.error}. Nothing was saved.${q.data?.state.retrievedAt ? ` The data stored on ${storedOn(q.data.state.retrievedAt)} is kept.` : ""}`
          : v.refresh && f.kept
            ? `${f.error}. The data stored before is kept.`
            : f.error;
        setFeedback({ text, failed: true });
      }
      done();
    },
    onError: (e) => {
      setFeedback({ text: (e as Error).message, failed: true });
      done();
    },
  });
  const retryReports = useMutation({
    mutationFn: () => retryReportsFn({ data: { reg: reg ?? "" } }),
    onSuccess: () => {
      setFeedback({ text: "Company reports updated.", failed: false });
      done();
      void jobs.refreshJobs();
    },
    onError: (e: Error) => setFeedback({ text: e.message, failed: true }),
  });
  const del = useMutation({
    mutationFn: () => deleteFn({ data: { reg: reg ?? "" } }),
    onMutate: () => setFeedback(null),
    onSuccess: () => {
      setFeedback({ text: "Company register data deleted.", failed: false });
      done();
    },
    onError: (e) => setFeedback({ text: (e as Error).message, failed: true, action: "delete" }),
  });

  if (!reg)
    return (
      <p className="mb-2.5 text-[12.5px] text-muted-foreground">
        No 13-digit registration number, so there is no company register data to extract.
      </p>
    );
  const s = q.data?.state ?? initial;
  const busy = extract.isPending || del.isPending || retryReports.isPending || activeDbdJob(job);

  return (
    <div
      className={`sticky top-0 z-10 mb-2.5 rounded-[10px] border border-border bg-card px-3.5 py-2.5 text-[13px] ${s?.status !== "stored" ? "company-data-notice" : ""}`}
      data-dbd-panel
    >
      {busy && (
        <p role="status" className="mb-2 flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {del.isPending
            ? "Deleting company register data…"
            : job
              ? dbdJobText(job)
              : "Queuing the company register extraction…"}
        </p>
      )}
      <fieldset disabled={busy} className="min-w-0 border-0 p-0">
        {s?.status === "stored" ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Database className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>
                {s.source === "manual" ? (
                  <>
                    Entered by hand {s.enteredBy ? `by ${s.enteredBy} ` : ""}on{" "}
                    {when(s.retrievedAt)} · Source: {s.sourceNote}
                  </>
                ) : (
                  <>Company register data fetched {when(s.retrievedAt)}</>
                )}
                {s.years.length ? ` · FY${s.years[0]}–${s.years[s.years.length - 1]}` : ""}
                {s.edits ? ` · ${s.edits} analyst edit${s.edits > 1 ? "s" : ""}` : ""}
              </span>
            </span>
            {s.source === "manual" ? (
              <>
                <Button
                  disabled={busy}
                  size="sm"
                  variant="outline"
                  className="h-8"
                  onClick={() => setManual(true)}
                >
                  <Pencil className="mr-1 h-3.5 w-3.5" />
                  Edit data
                </Button>
                <Button
                  disabled={busy}
                  size="sm"
                  variant="outline"
                  className="h-8"
                  onClick={() => setConfirm("replace_manual")}
                >
                  <RefreshCw className="mr-1 h-3.5 w-3.5" />
                  Extract data
                </Button>
              </>
            ) : (
              <Button
                disabled={busy}
                size="sm"
                variant="outline"
                className="h-8"
                onClick={() => setConfirm("refresh")}
              >
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
                Refresh from the company register
              </Button>
            )}
            <Button
              disabled={busy}
              size="sm"
              variant="outline"
              className="h-8 text-destructive"
              onClick={() => setConfirm("delete")}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Delete company register data
            </Button>
          </div>
        ) : s?.status === "failed" ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="flex-1 text-destructive">
              {isIncompleteText(s.lastError) ? (
                <>{registerFailureText(s.lastError ?? "")}. Nothing was saved.</>
              ) : (
                <>
                  Couldn't get the data from the company register:{" "}
                  {registerFailureText(s.lastError ?? "")}. Nothing was stored.
                </>
              )}
            </span>
            <Button
              disabled={busy}
              size="sm"
              className="h-8"
              onClick={() => extract.mutate({ refresh: false })}
            >
              Try again
            </Button>
            <Button
              disabled={busy}
              size="sm"
              variant="outline"
              className="h-8"
              onClick={() => setManual(true)}
            >
              Enter data by hand
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="flex-1">
              <b>Company data hasn't been extracted.</b>{" "}
              {advisor
                ? "Its registration details can't be checked until it is."
                : "No reports can be made until it is."}
            </span>
            <Button
              disabled={busy}
              size="sm"
              className="h-8"
              onClick={() => extract.mutate({ refresh: false })}
            >
              <Database className="mr-1 h-3.5 w-3.5" />
              Extract data
            </Button>
            <Button
              disabled={busy}
              size="sm"
              variant="outline"
              className="h-8"
              onClick={() => setManual(true)}
            >
              Enter data by hand
            </Button>
          </div>
        )}
      </fieldset>
      {(() => {
        const error = s?.lastError;
        const notice =
          feedback ??
          (job && !activeDbdJob(job)
            ? { text: dbdJobText(job), failed: job.status !== "complete" || !!job.report_error }
            : null) ??
          (error
            ? {
                failed: true,
                text: isIncompleteText(error)
                  ? `${error}. Nothing was saved.${s?.retrievedAt ? ` The data stored on ${storedOn(s.retrievedAt)} is kept.` : ""}`
                  : `Last refresh failed: ${error}`,
              }
            : null);
        return !busy && notice ? (
          <div
            role={notice.failed ? "alert" : "status"}
            className={`mt-2 ${notice.failed ? "text-destructive" : "text-foreground"}`}
          >
            <p>{registerFailureText(notice.text)}</p>
            {notice.failed && (
              <Button
                size="sm"
                className="mt-2 h-8"
                disabled={busy}
                onClick={() =>
                  feedback?.action === "delete"
                    ? setConfirm("delete")
                    : job?.report_error
                      ? retryReports.mutate()
                      : s?.source === "manual"
                      ? setConfirm("replace_manual")
                      : extract.mutate({ refresh: s?.status === "stored" })
                }
              >
                Try again
              </Button>
            )}
          </div>
        ) : null;
      })()}
      <RegisterConfirm
        open={!!confirm}
        title={
          confirm === "delete"
            ? "Delete company register data?"
            : confirm === "refresh"
              ? "Refresh from the company register?"
              : "Replace the data entered by hand?"
        }
        description={
          confirm === "delete"
            ? "This removes the stored company data and financial statements for this registration number, for every seller, buyer and advisor that uses it. Reports built from it go back to waiting. Analyst edits are kept."
            : confirm === "refresh"
              ? "PitchSnack fetches the data from the company register again and replaces what is stored. If the company register does not answer, the data stored now is kept. Analyst edits stay on top."
              : "PitchSnack fetches the data from the company register and replaces the figures entered by hand. If the company register does not answer, the figures entered by hand are kept."
        }
        action={
          confirm === "delete"
            ? "Delete company register data"
            : confirm === "refresh"
              ? "Refresh from the company register"
              : "Replace with company register data"
        }
        destructive={confirm === "delete"}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (busy) return;
          if (c === "delete") del.mutate();
          else extract.mutate({ refresh: true, replaceManual: c === "replace_manual" });
        }}
      />

      {manual && (
        <ManualDialog
          reg={reg}
          stored={s?.status === "stored" ? q.data?.data : null}
          hasDbd={s?.status === "stored" && s.source === "dbd"}
          onClose={() => setManual(false)}
          onSaved={() => {
            setFeedback({ text: "Data saved as entered by hand.", failed: false });
            done();
          }}
        />
      )}
    </div>
  );
}

type Year = Record<string, string>;
const FIGS: [string, string, "income" | "position" | "cash_flow", string][] = [
  ["revenue", "Revenue", "income", "total_revenue"],
  ["costOfSales", "Cost of sales", "income", "cost_of_goods_sold"],
  ["grossProfit", "Gross profit", "income", "gross_profit_loss"],
  ["operatingExpenses", "Operating expenses", "income", "selling_admin_expenses"],
  ["ebitda", "EBITDA", "income", "ebitda"],
  ["netProfit", "Net profit", "income", "net_profit_loss"],
  ["totalAssets", "Total assets", "position", "total_assets"],
  ["currentAssets", "Current assets", "position", "total_current_assets"],
  ["totalLiabilities", "Total liabilities", "position", "total_liabilities"],
  ["currentLiabilities", "Current liabilities", "position", "total_current_liabilities"],
  ["equity", "Equity", "position", "equity"],
  ["cash", "Cash", "cash_flow", "cf_cash_end"],
];

function ManualDialog({
  reg,
  stored,
  hasDbd,
  onClose,
  onSaved,
}: {
  reg: string;
  stored: StoreData | null;
  hasDbd: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const saveFn = useServerFn(saveManualDbd);
  const layer = useRegisterDialogLayer(true);
  const [error, setError] = useState<string | null>(null);
  const info = stored?.info ?? {};
  const [tab, setTab] = useState<"company" | "figures">("company");
  const [co, setCo] = useState({
    nameTh: String(info.legal_name_th ?? ""),
    nameEn: String(info.legal_name_en ?? ""),
    registeredOn: String(info.registration_date ?? ""),
    status: String(info.legal_entity_status_th ?? ""),
    capital: info.registered_capital_thb != null ? String(info.registered_capital_thb) : "",
    address: String(info.head_office_address_th ?? ""),
    directors: (stored?.directors ?? []).join("\n"),
  });
  const thisYear = new Date().getFullYear() - 1;
  const [years, setYears] = useState<Year[]>(() => {
    const sts = stored?.statements ?? [];
    if (!sts.length) return [{ year: String(thisYear) }];
    return sts
      .slice()
      .sort((a, b) => b.fiscal_year - a.fiscal_year)
      .map((st) => {
        const y: Year = { year: String(st.fiscal_year) };
        for (const [k, , part, code] of FIGS) {
          const row = (st[part] ?? []).find(
            (r: { item_code: string; amount: number | null }) => r.item_code === code,
          );
          if (row?.amount != null) y[k] = String(row.amount);
        }
        return y;
      });
  });
  const [source, setSource] = useState(stored && !hasDbd ? "" : "");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const n = (v: string | undefined) => {
    const t = (v ?? "").replace(/,/g, "").trim();
    if (!t) return null;
    const x = Number(t);
    return Number.isFinite(x) ? x : null;
  };
  const save = useMutation({
    mutationFn: (replaceDbd: boolean) =>
      saveFn({
        data: {
          reg,
          replaceDbd,
          form: {
            source,
            company: {
              nameTh: co.nameTh || null,
              nameEn: co.nameEn || null,
              registeredOn: co.registeredOn || "",
              status: co.status || null,
              capital: n(co.capital),
              address: co.address || null,
              directors: co.directors
                .split("\n")
                .map((d: string) => d.trim())
                .filter(Boolean),
            },
            years: years
              .filter((y) => /^\d{4}$/.test(y.year ?? ""))
              .map((y) => ({
                year: Number(y.year),
                ...Object.fromEntries(FIGS.map(([k]) => [k, n(y[k])])),
              })),
          },
        },
      }),
    onSuccess: (r) => {
      if (!r.ok) {
        if (/Confirm to replace/.test(r.error)) setConfirmReplace(true);
        else setError(r.error);
        return;
      }
      toast.success("Data saved as entered by hand.");
      onSaved();
      onClose();
    },
    onError: (e) => setError((e as Error).message),
  });
  const submit = () => {
    if (source.trim().length < 2) {
      setError("Say where the figures come from (Source).");
      return;
    }
    if (hasDbd) {
      setConfirmReplace(true);
      return;
    }
    save.mutate(false);
  };
  const field = (
    label: string,
    v: string,
    set: (x: string) => void,
    props: Record<string, unknown> = {},
  ) => (
    <label className="grid gap-1 text-[12.5px] font-medium">
      {label}
      <Input value={v} onChange={(e) => set(e.target.value)} {...props} />
    </label>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        layer={layer}
        className="max-h-[90vh] max-w-[720px] overflow-y-auto"
      >
        <DialogTitle>Enter data by hand · {reg}</DialogTitle>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-1 border-b border-border" role="tablist">
          {(["company", "figures"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`-mb-px rounded-t-md border px-3 py-1.5 text-[13px] font-semibold ${tab === t ? "border-border border-b-background bg-background" : "border-transparent text-muted-foreground"}`}
            >
              {t === "company" ? "Company" : "Financial figures"}
            </button>
          ))}
        </div>
        {tab === "company" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {field("Company name (Thai)", co.nameTh, (x) => setCo({ ...co, nameTh: x }))}
            {field("Company name (English)", co.nameEn, (x) => setCo({ ...co, nameEn: x }))}
            {field("Registered on", co.registeredOn, (x) => setCo({ ...co, registeredOn: x }), {
              type: "date",
            })}
            {field("Status", co.status, (x) => setCo({ ...co, status: x }))}
            {field("Registered capital (baht)", co.capital, (x) => setCo({ ...co, capital: x }), {
              inputMode: "decimal",
            })}
            {field("Address", co.address, (x) => setCo({ ...co, address: x }))}
            <label className="grid gap-1 text-[12.5px] font-medium sm:col-span-2">
              Directors (one per line)
              <textarea
                className="min-h-[72px] rounded-md border border-input bg-background px-3 py-2 text-[13px]"
                value={co.directors}
                onChange={(e) => setCo({ ...co, directors: e.target.value })}
              />
            </label>
          </div>
        ) : (
          <div className="grid gap-3">
            {years.map((y, i) => (
              <fieldset key={i} className="rounded-lg border border-border p-3">
                <div className="mb-2 flex items-center gap-2">
                  <label className="text-[12.5px] font-medium">Year</label>
                  <Input
                    className="h-8 w-24"
                    value={y.year ?? ""}
                    onChange={(e) =>
                      setYears(years.map((x, j) => (j === i ? { ...x, year: e.target.value } : x)))
                    }
                    inputMode="numeric"
                  />
                  {years.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto h-8"
                      onClick={() => setYears(years.filter((_, j) => j !== i))}
                    >
                      Remove year
                    </Button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {FIGS.map(([k, label]) =>
                    field(
                      `${label} (baht)`,
                      y[k] ?? "",
                      (x) => setYears(years.map((v, j) => (j === i ? { ...v, [k]: x } : v))),
                      { inputMode: "decimal", key: k },
                    ),
                  )}
                </div>
              </fieldset>
            ))}
            {years.length < 10 && (
              <Button
                size="sm"
                variant="outline"
                className="w-fit"
                onClick={() =>
                  setYears([
                    ...years,
                    { year: String(Number(years[years.length - 1]?.year ?? thisYear) - 1) },
                  ])
                }
              >
                Add a year
              </Button>
            )}
          </div>
        )}
        <label className="grid gap-1 text-[12.5px] font-medium">
          Source (required)
          <Input
            placeholder="e.g. Audited accounts FY2024 sent by the seller"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save data"}
          </Button>
        </div>
        <RegisterConfirm
          open={confirmReplace}
          title="Replace the company register data?"
          description="The data fetched from the company register will be replaced with what you entered by hand, marked as entered by hand with your source."
          action="Replace with my data"
          destructive
          onClose={() => setConfirmReplace(false)}
          onConfirm={() => {
            setConfirmReplace(false);
            save.mutate(true);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
