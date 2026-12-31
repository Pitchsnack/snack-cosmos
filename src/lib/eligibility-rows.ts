/**
 * NDA Invitations: adds this viewer's eligibility reviews to the list the page
 * already holds. The server decides what `data` contains (Control: open
 * reviews; the client: passed buyers only; the buyer: their own), so this only
 * shapes rows and never widens what anyone sees.
 */
import type { BuyerInvitation, SellerInvitation } from "./invitations.functions";
import type { EligibilityInfo } from "./eligibility-review";

export type EligibilityRowsData = {
  control: boolean;
  rows: EligibilityInfo[];
  byPipeline: Record<string, EligibilityInfo>;
  listingIds: Record<string, string>;
};
type Row = BuyerInvitation | SellerInvitation;

export function mergeEligibility(
  base: Row[],
  data: EligibilityRowsData | undefined,
  seller: boolean,
): Row[] {
  if (!data) return base;
  const out: Row[] = base.map((r) => {
    const e = r.pipelineId ? data.byPipeline[r.pipelineId] : undefined;
    return e ? { ...r, eligibility: e } : r;
  });
  for (const e of data.rows) {
    const common = {
      id: e.id,
      sentAt: e.sentAt,
      viewedAt: null,
      choiceAt: null,
      closedAt: e.status === "declined" ? e.decidedAt : null,
      closedReason: null,
      ndaAt: e.sentAt,
      approvedAt: null,
      pipelineId: null,
      inviteCount: 1,
      firstDeclinedAt: null,
      eligibility: e,
    };
    if (seller) {
      // Only Control ever receives these.
      if (!e.control) continue;
      out.push({
        ...common,
        investorId: "",
        origin: "received",
        status: e.status === "pending" ? "waiting" : "viewed",
        declinedAt: null,
        listingName: e.control.listingName,
        listingRef: e.control.listingRef,
        companyName: e.control.clientName,
        investor: null,
        investorName: null,
      });
    } else {
      if (!e.buyer) continue;
      out.push({
        ...common,
        listingId: data.listingIds[e.id] ?? "",
        origin: "sent",
        status:
          e.status === "declined" ? "declined" : e.status === "more_info" ? "viewed" : "waiting",
        name: e.buyer.listingName,
        refNo: e.buyer.listingRef,
        companyName: null,
        buyerOrg: null,
        teaser: null,
      });
    }
  }
  return out;
}
/** A row that is an eligibility review and not an NDA yet. */
export const isReviewRow = (r: Pick<Row, "eligibility" | "pipelineId">) =>
  !!r.eligibility && !r.pipelineId;
