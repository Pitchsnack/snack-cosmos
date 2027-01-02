import type { CreditReport } from "./credit-risk";
import { computeValuation, readFilingInputs, DEFAULT_DISCOUNTS } from "./valuation";
import { normalise } from "./valuation-adjustments";
import type { StartupFinancials } from "./financials.functions";
import type { VerificationState } from "./company-verification";

export const REPORT_KEYS = [
  "verification",
  "pnl",
  "statements",
  "valuation",
  "shareholders",
  "risk",
  "credit",
] as const;
export type HubKey = (typeof REPORT_KEYS)[number];
export type HubMode = "buyer" | "seller" | "admin";
export type HubState = "shared" | "yours" | "plan" | "buy" | "on_order" | "asked";
export const HUB_LAUNCH = "2026-10-20T01:02:00Z";
export const hubIsNew = (now = Date.now()) =>
  now >= Date.parse(HUB_LAUNCH) && now < Date.parse(HUB_LAUNCH) + 30 * 86400000;
export const HUB_NAMES: Record<HubKey, string> = {
  verification: "Company verification",
  shareholders: "Shareholders",
  statements: "Financial statements",
  valuation: "Company valuation",
  pnl: "P&L analysis",
  risk: "Company risk",
  credit: "Credit risk",
};
export const HUB_THAI: Record<HubKey, string> = {
  verification: "ตรวจสอบบริษัท",
  shareholders: "ผู้ถือหุ้น",
  statements: "งบการเงิน",
  valuation: "มูลค่าบริษัท",
  pnl: "วิเคราะห์กำไรขาดทุน",
  risk: "ความเสี่ยงบริษัท",
  credit: "ความเสี่ยงเครดิต",
};
/** Existing Shareholders holders retain read access; new orders are unavailable. */
export function reportUnavailable(
  r: Pick<HubRow, "key" | "status" | "generatedAt" | "buyerState">,
  mode: HubMode,
): boolean {
  if (r.key !== "shareholders") return false;
  return !(mode === "admin"
    ? !!r.generatedAt || r.status === "ready"
    : r.status === "ready" && (mode !== "buyer" || ["yours", "shared"].includes(r.buyerState)));
}
export function sellerHubRoleAllowed(role: string | null) {
  return role === "seller" || role === "admin";
}
export function buyerReportState(o: {
  shared: boolean;
  yours: boolean;
  asked: boolean;
  ready: boolean;
  inPlan: boolean;
}): HubState {
  if (o.shared) return "shared";
  if (o.yours) return "yours";
  if (o.asked) return "asked";
  if (!o.ready) return "on_order";
  return o.inPlan ? "plan" : "buy";
}
export const accessibleCount = (rows: { buyerState: HubState }[]) =>
  rows.filter((r) => ["shared", "yours", "plan"].includes(r.buyerState)).length;
export function hubNdaActive(
  p: { status: string; nda_approved_at: string | null; nda_expires_at: string | null },
  now = Date.now(),
) {
  return (
    !!p.nda_approved_at &&
    !["declined", "withdrawn", "revoked", "ended"].includes(p.status) &&
    Date.parse(
      p.nda_expires_at ?? new Date(Date.parse(p.nda_approved_at) + 730 * 86400000).toISOString(),
    ) > now
  );
}
export type Audience = {
  pipelineId: string;
  buyerId: string;
  name: string;
  sub: string;
  ref: string | null;
  contact: string | null;
  state: "shared" | "yours" | "asked";
  at: string;
  openedAt: string | null;
};
export type HubRow = {
  key: HubKey;
  planKey: string;
  years: number;
  name: string;
  status: "ready" | "in_progress" | "not_ordered";
  generatedAt: string | null;
  authorisedAt: string | null;
  readyBy: string | null;
  orderId: string | null;
  paidAt: string | null;
  price: number | null;
  paidAmount: number | null;
  buyerState: HubState;
  openedAt: string | null;
  askedAt: string | null;
  declinedAt: string | null;
  inPlan: boolean;
  left: number | null;
  total: number | null;
  included: boolean;
  audience: Audience[];
  freePeriod?: boolean;
  freeUntil?: string | null;
  orderAmount?: number | null;
  priceType?: string;
  group?: ReportGroup;
  unlimited?: boolean;
  quarterStart?: string | null;
};
export type ReportGroup = "plan" | "control" | "corporate";
/** Allowance line: Control says "Free for Control"; plans and corporate plans say "Free with your plan"; Unlimited shows no count. */
export function planFreeText(
  r: {
    group?: ReportGroup | string | null;
    unlimited?: boolean | null;
    left: number | null;
    total: number | null;
  },
  c: (en: string, th: string) => string,
) {
  const head =
    r.group === "control"
      ? c("Free for Control", "ฟรีสำหรับ Control")
      : c("Free with your plan", "ฟรีตามแพ็กเกจของท่าน");
  return r.unlimited
    ? `${head} · ${c("no limit", "ไม่จำกัด")}`
    : `${head} · ${c(`${r.left ?? 0} of ${r.total ?? 0} left this quarter`, `เหลือ ${r.left ?? 0} จาก ${r.total ?? 0} ไตรมาสนี้`)}`;
}
/** The unopened report card's allowance sentence. Control has no plan, so it reads "Free for Control" instead of "Included in your plan". */
export function planCardText(
  r: {
    group?: ReportGroup | string | null;
    inPlan: boolean;
    unlimited?: boolean | null;
    left: number | null;
    total: number | null;
  },
  c: (en: string, th: string) => string,
) {
  const ctl = r.group === "control";
  if (!r.inPlan)
    return ctl
      ? c("Not free for Control.", "ไม่ฟรีสำหรับ Control")
      : c("Not included in your plan.", "ไม่รวมในแพ็กเกจ");
  const head = ctl
    ? c("Free for Control", "ฟรีสำหรับ Control")
    : c("Included in your plan", "รวมในแพ็กเกจ");
  return r.unlimited
    ? `${head}: ${c("no limit.", "ไม่จำกัด")}`
    : `${head}: ${c(`${r.left ?? 0} of ${r.total ?? 0} left this quarter.`, `เหลือ ${r.left ?? 0} จาก ${r.total ?? 0} รอบนี้`)}`;
}
export function sellerInitialHubReport(rows: HubRow[], oneBuyer: boolean): HubKey {
  const requested = rows.find((r) => r.audience.some((a) => a.state === "asked"));
  if (requested) return requested.key;
  const ready = oneBuyer
    ? rows.find((r) => r.status === "ready")
    : [...rows]
        .filter((r) => r.status === "ready")
        .sort((a, b) => String(b.authorisedAt).localeCompare(String(a.authorisedAt)))[0];
  return (ready ?? rows[0])?.key ?? "verification";
}

export type HubData = {
  /** 'buyer' = a seller's Buyer report on the deal's buyer company (same hub, seller's own access). */
  subject?: "seller" | "buyer";
  /** Buyer report only: the buyer has no 13-digit company record to make reports from. */
  noRecord?: "firm" | "individual" | null;
  buyerHasReadyReport?: boolean;
  noRecordQuotes?: Partial<Record<HubKey, { inPlan: boolean; price: number | null }>>;
  mode: HubMode;
  companyId: string;
  pipelineId: string | null;
  /** The deal's listing name (startups.startup_name), not the register's legal name. */
  listingName?: string;
  company: string;
  companyTh: string | null;
  code: string | null;
  ref: string | null;
  registration: string | null;
  sector: string | null;
  province: string | null;
  companyStatus: string | null;
  fiscalYear: number | null;
  owner: string | null;
  runBy: string | null;
  buyer: {
    id: string;
    name: string;
    sub: string;
    ref: string | null;
    contact: string | null;
  } | null;
  ndaAt: string | null;
  step: number;
  stepName: string;
  /** Before any open LOI: the unnumbered commercial-discussion stage. */
  discussionStage?: boolean;
  rows: HubRow[];
  count: number;
  waiting: number;
  fresh: boolean;
  planName?: string | null;
};
export type ShareholderContent = {
  capital: number | null;
  shares: number | null;
  par: number | null;
  fullyPaid: boolean | null;
  thaiPct: number | null;
  ultimateOwner: string | null;
  ultimatePct: number | null;
  holders: {
    name: string;
    registration: string | null;
    role: string | null;
    type: string;
    nationality: string;
    shares: number | null;
    pct: number;
  }[];
  chains: { description: string; effective: string }[];
  notes: { title: string; text: string }[];
  sources: string[];
  filedOn: string | null;
  checkedOn: string | null;
};
export type HubContent = {
  financials?: StartupFinancials;
  valuation?: HubValuation;
  verification?: VerificationState;
  shareholders?: ShareholderContent;
  credit?: CreditReport;
};
export type HubValuation = {
  match: import("./peer-comparables").PeerMatchResult;
  peerSet: import("./peer-comparables").PeerSetDetail;
  selection: import("./startup-peers.functions").StartupPeerSelection;
  adjustments: import("./valuation-adjustments.functions").ValuationAdjustmentsPayload;
};

export function valuationCanGenerate(content: HubContent): boolean {
  const f = content.financials,
    v = content.valuation;
  if (!f || !v || !f.years.length) return false;
  const peers =
    v.selection.basis === "chosen" && v.selection.peers.length
      ? v.selection.peers
      : v.peerSet.peers;
  const inputs = readFilingInputs(f.years.at(-1), f.income, f.position, f.cashFlow, f.ratios);
  const n = normalise(
    v.adjustments.adjustments,
    v.adjustments.settings,
    inputs.netProfit,
    inputs.revenue,
  );
  const result = computeValuation(
    inputs,
    peers,
    DEFAULT_DISCOUNTS,
    n.applied
      ? { netProfit: n.normalisedNetProfit, revenue: n.normalisedRevenue, applied: true }
      : undefined,
  );
  return result.methods.some((m) => m.status === "usable" || m.status === "low confidence");
}

/** Prices in every report list read "{price} THB"; no price reads "—". */
export const thb = (x: number | null | undefined) =>
  x == null ? "—" : `${x.toLocaleString("en-US")} THB`;
/** The right-hand label in the buyer's Reports pop-up, from the account's own counts (plan, corporate plan or Control). */
export type BuyerFreeLabel =
  | { kind: "unlocked" }
  | { kind: "free" }
  | { kind: "unlimited" }
  | { kind: "left"; left: number; total: number }
  | { kind: "used"; price: number | null }
  | { kind: "price"; price: number | null }
  | { kind: "today" };
export function buyerFreeLabel(
  r: Pick<HubRow, "buyerState" | "freePeriod" | "unlimited" | "left" | "total" | "price">,
): BuyerFreeLabel {
  if (r.buyerState === "yours") return { kind: "unlocked" };
  if (r.buyerState === "shared" || r.buyerState === "asked") return { kind: "today" };
  if (r.freePeriod) return { kind: "free" };
  if (r.unlimited) return { kind: "unlimited" };
  const n = r.total ?? 0,
    left = r.left ?? 0;
  if (n > 0 && left > 0) return { kind: "left", left, total: n };
  if (n > 0) return { kind: "used", price: r.price };
  return { kind: "price", price: r.price };
}
/** The one line under the buyer's list: shown only when some report is free as a buyer (a number above 0, or Unlimited). Dates are Bangkok calendar days. */
export function freeQuarterLine(
  rows: Pick<HubRow, "unlimited" | "total" | "group" | "quarterStart">[],
): { group: ReportGroup; start: string; end: string; reset: string } | null {
  if (!rows.some((r) => r.unlimited || (r.total ?? 0) > 0)) return null;
  const r = rows.find((r) => r.quarterStart) ?? rows[0];
  if (!r?.quarterStart) return null;
  const b = new Date(Date.parse(r.quarterStart) + 7 * 3600000);
  const y = b.getUTCFullYear(),
    m = b.getUTCMonth(),
    d = b.getUTCDate();
  const iso = (t: number) => new Date(t - 7 * 3600000 + 12 * 3600000).toISOString();
  const start = Date.UTC(y, m, d),
    reset = Date.UTC(y, m + 3, d),
    end = reset - 86400000;
  return {
    group: (r.group ?? "plan") as ReportGroup,
    start: iso(start),
    end: iso(end),
    reset: iso(reset),
  };
}
