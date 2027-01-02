import { useMemo, useState } from "react";
import { useTranslation } from "@/i18n/language";
import { approvalDate } from "@/lib/approval-date";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Search, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectorArt } from "@/components/hidden-profile/bits";
import { assignApproval, listApprovals } from "@/lib/approvals.functions";
import { cn } from "@/lib/utils";
import { adminInvitations } from "@/lib/invitations.functions";
import { HistoryTab } from "@/components/reports/approvals-report-tabs";
import { useAdvisorQueue } from "@/components/reports/advisor-approvals";
import { businessDays } from "@/components/advisor/advisor-verification";
import { OneStepApprovals, useOneStepApprovals } from "@/components/approvals/one-step-approvals";
import { ContactRequests, useContactRequests } from "@/components/approvals/contact-requests";
import { NoCompanyData, useNoCompanyData } from "@/components/approvals/no-company-data";
import { requestText } from "@/i18n/requests";

export const Route = createFileRoute("/_authenticated/approvals/")({
  head: () => ({
    meta: [
      { title: "Approvals — Pitchsnack Admin" },
      { name: "description", content: "Review seller, buyer and advisor approvals and requests to PitchSnack." },
      {property:'og:title',content:'Approvals — PitchSnack Admin'},
      {property:'og:description',content:'Review seller, buyer and advisor approvals and requests to PitchSnack.'},
      {property:'og:type',content:'website'},
      {name:'twitter:card',content:'summary'},
    ],
  }),
  validateSearch: z.object({
    tab: z
      .enum([
        "listings",
        "buyers",
        "advisors",
        "requests",
        "reports",
        "invitations",
        "contacts",
        "history",
        "no-data",
      ])
      .optional(),
    adv: z.string().optional(),
    company: z.string().uuid().optional(),
  }),
  beforeLoad: ({ search }) => { if ((search as any).tab === "reports") throw redirect({ to: "/admin/paid-reports" }); },
  component: ApprovalsPage,
});

const days = (d?: string | null) => (d ? Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000)) : 0);
const ago = (d?: string | null) => {
  if (!d) return "—";
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 3_600_000);
  return h < 24 ? `${h}h waiting` : `${Math.floor(h / 24)}d waiting`;
};
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

const ACTION: Record<string, string> = {
  submit: "Submitted", resubmit: "Resubmitted", withdraw: "Withdrawn", approve: "Approved & published", request_changes: "Changes requested",
  reject: "Rejected", unpublish: "Unpublished", assign: "Assigned", verify: "Verified buyer", more_info: "More info requested", decline: "Declined",
};

function ApprovalsPage() {
  const { t, language } = useTranslation();
  const s = Route.useSearch();
  const tab = s.tab ?? "listings";
  const navigate = Route.useNavigate();
  const fn = useServerFn(listApprovals);
  const assignFn = useServerFn(assignApproval);
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["approvals", "list"], queryFn: () => fn() });
  const assign = useMutation({
    mutationFn: (v: { kind: "listing" | "buyer"; id: string }) => assignFn({ data: v }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["approvals"] }); toast.success("Assigned to you"); },
    onError: (e) => toast.error((e as Error).message),
  });
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("oldest");

  const listings = useMemo(() => {
    let l = (data?.listings ?? []) as any[];
    if (status === "waiting") l = l.filter((x) => x.approval_status === "in_review" && !x.has_live);
    if (status === "edits") l = l.filter((x) => x.approval_status === "in_review" && x.has_live);
    if (status === "changes") l = l.filter((x) => x.approval_status === "changes_requested");
    if (type !== "all") l = l.filter((x) => typeOf(x) === type);
    if (q) l = l.filter((x) => `${x.code_name} ${x.ref_no} ${x.startups?.startup_name} ${data?.emails?.[x.submitted_by] ?? ""}`.toLowerCase().includes(q.toLowerCase()));
    if (sort === "newest") l = [...l].reverse();
    if (sort === "mine") l = l.filter((x) => x.assignee_id === data?.me);
    return l;
  }, [data, status, type, q, sort]);
  const waitingOnSellers = (data?.listings ?? []).filter((x: any) => x.approval_status === "changes_requested").length;
  const buyers = ((data?.buyers ?? []) as any[]).filter((b) => (status === "waiting" ? b.status === "pending" : true))
    .filter((b) => !q || `${b.company_name} ${b.work_email}`.toLowerCase().includes(q.toLowerCase()));
  const oldest = Math.max(0, ...[...(data?.listings ?? []), ...(data?.buyers ?? [])].map((x: any) => days(x.submitted_at)));
  const names = (data?.names ?? {}) as Record<string, string>;
  const listingsWaiting = (data?.listings ?? []).filter((x: any) => x.approval_status === "in_review").length;
  const profilesWaiting = (((data as any)?.profiles ?? []) as any[]).filter((p: any) => p.approval_status === "in_review").length;
  const buyersWaiting = (data?.buyers ?? []).filter((b: any) => b.status === "pending").length;
  const advQ = useAdvisorQueue();
  const advPending = advQ.pending.length;
  const advOldest = Math.max(0, ...advQ.pending.map((f) => businessDays(f.v.requestedAt)));
  const oneStep = useOneStepApprovals();
  const noCompanyData = useNoCompanyData();
  const requests = useContactRequests();
  const newRequests = requests.data?.filter(r => r.status === "new").length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" /> {t("Approvals & alerts")}</div>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">{t("Approvals")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{requestText("Sellers, buyers and advisors waiting for a decision, and requests to PitchSnack.", language)}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => toast.info("Alert settings are coming soon.")}>Alert settings</Button>
      </div>

      <div role="tablist" className="flex flex-wrap gap-1 border-b border-border">
        {(
          [
            ["listings", "Sellers", oneStep.data?.sellers.length ?? 0],
            ["buyers", "Buyers", oneStep.data?.buyers.length ?? 0],
            ["advisors", "Advisors", oneStep.data?.advisors.length ?? 0],
            ["requests", "Requests", newRequests],
            ["invitations", "Invitations", null],
            ["history", "History", null],
            ...(noCompanyData.data
              ? [["no-data", "No company data", noCompanyData.data.total] as const]
              : []),
          ] as const
        ).map(([k, label, n]) => (
          <Button variant="unstyled" size="unstyled" key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => navigate({ search: { tab: k } })}
            className={cn("-mb-px flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-[13px] font-semibold", tab === k ? "border-accent text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {k === "requests" ? requestText(label, language) : t(label)}{n !== null && <span className={cn("rounded-full px-[7px] py-px text-[10.5px] font-bold", tab === k ? "bg-help-soft text-help-ink" : "bg-muted text-muted-foreground")}>{n}</span>}
          </Button>
        ))}
      </div>

      {tab === "listings" ? (
        <OneStepApprovals key="sellers" kind="seller" />
      ) : tab === "buyers" ? (
        <OneStepApprovals key="buyers" kind="buyer" />
      ) : tab === "advisors" ? (
        <OneStepApprovals key="advisors" kind="advisor" openId={s.adv} onOpen={(id) => navigate({ search: { tab: "advisors", adv: id } })} />
      ) : tab === "requests" ? (
        <ContactRequests />
      ) : (tab === "invitations" || tab === "contacts") ? (
        <InvitationsTab />
      ) : tab === "no-data" ? (
        <NoCompanyData />
      ) : error ? (
        <p className="text-sm text-destructive">{(error as Error).message}</p>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="overflow-x-auto border border-border bg-card rounded-lg"><table className="os-history"><thead><tr>{["When", "Decision", "Listing / Buyer / Advisor", "By"].map(label => <th key={label}>{t(label)}</th>)}</tr></thead><tbody>{(oneStep.data?.history ?? []).filter((e: any) => ["approve", "reject", "decline", "request_changes"].includes(e.action)).map((e: any) => {
          const kind = e.item_type === "listing" ? "seller" : e.item_type === "advisor" ? "advisor" : "buyer";
          const info = kind === "seller" ? (data as any)?.startupInfo?.[e.startup_id] : kind === "buyer" ? (data as any)?.buyerInfo?.[e.item_id] : null;
          return <tr key={e.id}><td>{approvalDate(e.created_at, language)}</td><td>{t(e.action === "approve" ? "Verified and published" : e.action === "request_changes" ? "Changes requested" : "Declined")}</td><td>{e.subject_name ?? e.item_id}</td><td>{names[e.actor_id] ?? e.actor_name ?? "—"}</td></tr>;
        })}</tbody></table></div>
      )}
    </div>
  );
}

/** Read-only list of every Connect invitation, newest first. */
function InvitationsTab() {
  const fn = useServerFn(adminInvitations);
  const { data = [], isLoading } = useQuery({ queryKey: ["admin-invitations"], queryFn: () => fn() });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!data.length) return <p className="text-sm text-muted-foreground">No invitations yet.</p>;
  return (
    <div className="overflow-hidden rounded-[12px] border border-border bg-card">
      <table className="w-full text-[14px]">
        <thead className="bg-muted/50 text-left text-[12px] uppercase tracking-wide text-muted-foreground">
          <tr><th className="px-4 py-2.5">Listing</th><th className="px-4 py-2.5">Investor</th><th className="px-4 py-2.5">Sent</th><th className="px-4 py-2.5">Status</th></tr>
        </thead>
        <tbody>
          {data.map((r) => (
            <tr key={r.id} className="border-t border-border">
              <td className="px-4 py-2.5 font-medium">{r.listing}</td>
              <td className="px-4 py-2.5">{r.investor}</td>
              <td className="px-4 py-2.5">{new Date(r.sentAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
              <td className="px-4 py-2.5">{r.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function typeOf(l: any) { return /startup/i.test(l.startups?.company_type ?? "") ? "Startup" : "Business"; }
function QueueChip({ l }: { l: any }) {
  const [label, tone] = l.approval_status === "changes_requested" ? ["Changes requested", "bg-purple-500/15 text-purple-700"]
    : l.has_live ? ["Live · edits pending", "bg-blue-500/15 text-blue-700"] : ["In review", "bg-amber-500/15 text-amber-800"];
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold", tone)}>{label}</span>;
}
export function StatusPill({ s }: { s: string }) {
  const tone = /Changes|More info|Resubmitted/.test(s) ? "bg-amber-500/15 text-amber-800" : /Live|Verified|Approved/.test(s) ? "bg-emerald-500/15 text-emerald-700" : /Reject|Declin/.test(s) ? "bg-red-500/15 text-red-700" : "bg-blue-500/15 text-blue-700";
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold", tone)}>{s}</span>;
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-[14px] border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>{head.map((h, i) => <th key={i} className="p-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function EmptyRow({ cols, text }: { cols: number; text: string }) {
  return <tr><td colSpan={cols} className="p-8 text-center text-muted-foreground">{text}</td></tr>;
}
