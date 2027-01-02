import { adminWaitingCount } from "@/lib/buy-orders.functions";
import { useApplicationsToCheck } from "@/components/businesses-wanted/bw-applications";
import { adminHelpCount } from "@/lib/admin-help.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { observePageReturn } from "@/lib/page-return";
import { useRouterState } from "@tanstack/react-router";
import { messagesBadgeCount } from "@/lib/messages.functions";
import { useServerFn } from "@tanstack/react-start";
import { pendingApprovalsCount } from "@/lib/approvals.functions";
import { paidReportsCount } from "@/lib/paid-reports.functions";
import { pipelineBadgeCount } from "@/lib/pipeline.functions";
import { advisorPipelineCount } from "@/lib/advisor-pipeline.functions";
import { invitationsBadgeCount } from "@/lib/invitations.functions";
import { usePersona } from "@/hooks/use-marketplace";
import { cn } from "@/lib/utils";
import { useBump } from "@/hooks/use-bump";

/**
 * Shared sidebar count badge (Admin › Approvals, Marketplace › Pipeline).
 * Expanded rows: pill pushed to the row's end, exactly like Admin's Approvals.
 * Collapsed icon rail: same colours as a small pill pinned to the icon.
 */
function CountPill({ count, collapsed }: { count: number; collapsed?: boolean }) {
  const label = count > 99 ? "99+" : String(count);
  if (collapsed) {
    return (
      <span
        data-mkt-badge
        data-rail
        data-count={label}
        className={cn(
          "absolute -right-0.5 top-0 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-accent px-1",
          "text-[9px] font-bold leading-none text-accent-foreground",
        )}
      >
        {label}
      </span>
    );
  }
  return (
    <span data-mkt-badge className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">
      {label}
    </span>
  );
}

/** Admin › Approvals — pending listings, buyer verifications and advisor profiles. */
export function ApprovalsBadge() {
  const fn = useServerFn(pendingApprovalsCount);
  const { data } = useQuery({ queryKey: ["approvals", "count"], queryFn: () => fn(), staleTime: 60_000 });
  if (!data) return null;
  return <span className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">{data > 9 ? "9+" : data}</span>;
}

/** Admin › Paid reports — companies with at least one order not yet authorised. */
export function PaidReportsBadge() {
  const fn = useServerFn(paidReportsCount);
  const { data } = useQuery({ queryKey: ["paid-reports-count"], queryFn: () => fn(), staleTime: 60_000 });
  if (!data) return null;
  return <span className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">{data > 9 ? "9+" : data}</span>;
}

/** Admin menu: User approval + Report approval counts for the Approvals row and its sub-rows. */
export function useAdminApprovalCounts(enabled = true) {
  const userFn = useServerFn(pendingApprovalsCount);
  const reportsFn = useServerFn(paidReportsCount);
  const { data: user = 0 } = useQuery({ queryKey: ["approvals", "count"], queryFn: () => userFn(), staleTime: 60_000, enabled });
  const { data: reports = 0 } = useQuery({ queryKey: ["paid-reports-count"], queryFn: () => reportsFn(), staleTime: 60_000, enabled });
  const adsFn = useServerFn(adminWaitingCount);
  const { data: adsData } = useQuery({ queryKey: ["buy-orders", "admin-waiting"], queryFn: () => adsFn(), staleTime: 60_000, enabled });
  const ads = adsData?.n ?? 0;
  return { user, reports, ads, total: user + reports + ads };
}

/** Count pill for the Admin sub-menu rows: amber, white on the open page, "9+" above 9, hidden at 0. */
export function AdminSubCount({ count }: { count: number }) {
  if (!count) return null;
  return <span className="pipeline-count-pill">{count > 9 ? "9+" : count}</span>;
}

/** Marketplace › Pipeline — Pending approval count + Tracking count on My Pipeline. */
export function PipelineCountBadge({ collapsed = false }: { collapsed?: boolean }) {
  const { persona } = usePersona();
  const fn = useServerFn(pipelineBadgeCount);
  // Own light count query; cached 60s, refreshed on focus and whenever ["pipeline"] is invalidated.
  const { data: base } = useQuery({ queryKey: ["pipeline", "count", persona], queryFn: () => fn({ data: { as: persona } }), staleTime: 60_000, refetchOnWindowFocus: true });
  // Businesses Wanted applications waiting on a buyer (or PitchSnack Control) add to the count.
  const apps = useApplicationsToCheck(persona === "buyer");
  const n = (base ?? 0) + (persona === "buyer" ? apps : 0);
  if (!n) return null;
  return <CountPill count={n} collapsed={collapsed} />;
}

/** Advisor › My Pipeline — invitations plus deals across every client. */
export function AdvisorPipelineCountBadge({ collapsed = false }: { collapsed?: boolean }) {
  const fn = useServerFn(advisorPipelineCount);
  const { data: n } = useQuery({ queryKey: ["pipeline", "advisor-count"], queryFn: () => fn(), staleTime: 60_000, refetchOnWindowFocus: true });
  if (!n) return null;
  return <CountPill count={n} collapsed={collapsed} />;
}

/** Marketplace › Messages — visible-only polling; actions invalidate the existing messages key. */
export function MessagesCountBadge({ collapsed = false }: { collapsed?: boolean }) {
  const { persona } = usePersona();
  const fn = useServerFn(messagesBadgeCount);
  const qc = useQueryClient();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    const stop = observePageReturn(window, document, () => {
      void qc.invalidateQueries(
        { queryKey: ["messages", "count", persona] },
        { cancelRefetch: false },
      );
    });
    return () => {
      stop();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [qc, persona]);
  const active = useRouterState({ select: (s) => s.location.pathname === "/marketplace/messages" || s.location.pathname === "/advisor/messages" });
  const { data } = useQuery({
    queryKey: ["messages", "count", persona],
    queryFn: () => fn({ data: { as: persona } }),
    enabled: visible,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const n = data ?? 0;
  const bump = useBump(n);
  if (!n) return null;
  const label = n > 9 ? "9+" : String(n);
  const tone = active ? cn("bg-white", persona === "seller" ? "text-[#0E162F]" : persona === "advisor" ? "text-[#0F766E]" : "text-[#4338CA]") : "bg-[#F6A823] text-[#0E162F]";
  if (collapsed) {
    return (
      <span key={bump} data-mkt-badge data-rail className={cn("absolute -right-0.5 top-0 grid h-3.5 min-w-3.5 place-items-center rounded-full px-1 text-[9px] font-bold leading-none", bump && "mkt-bump", tone)}>
        {label}
      </span>
    );
  }
  return <span key={bump} data-mkt-badge className={cn("ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold", bump && "mkt-bump", tone)}>{label}</span>;
}

/** Invitations menu: buyer counts New invitations (indigo pill), hidden at 0. */
export function InvitationsCountBadge({ collapsed = false }: { collapsed?: boolean }) {
  const { persona } = usePersona();
  const fn = useServerFn(invitationsBadgeCount);
  const { data = 0 } = useQuery({ queryKey: ["invitations", "badge", persona], queryFn: () => fn(), enabled: persona === "buyer" || persona === "seller", refetchInterval: 60_000 });
  if ((persona !== "buyer" && persona !== "seller") || !data) return null;
  const label = data > 99 ? "99+" : String(data);
  // Buyer: New (indigo). Seller: Needs your review (amber).
  const tone = persona === "seller" ? "bg-[#F6A823] text-[#0E162F]" : "bg-[#4338CA] text-white";
  if (collapsed) return <span data-mkt-badge data-rail className={`absolute -right-0.5 top-0 grid h-3.5 min-w-3.5 place-items-center rounded-full px-1 text-[9px] font-bold leading-none ${tone}`}>{label}</span>;
  return <span data-mkt-badge className={`ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11.5px] font-bold ${tone}`}>{label}</span>;
}

export function AdminMessagesBadge() {
  const fn = useServerFn(adminHelpCount);
  const { data = 0 } = useQuery({ queryKey: ["messages", "admin-count"], queryFn: () => fn(), refetchInterval: 5000 });
  if (!data) return null;
  return <span data-mkt-badge className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">{data > 9 ? "9+" : data}</span>;
}
