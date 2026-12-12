import type { PipelineRow } from "@/lib/pipeline.functions";
import { discussionNextAction, EMPTY_DISCUSSION_DONE } from "./pipeline-discussion";

export const STEPS = [
  "NDA",
  "Letter of intent",
  "Deal Support",
  "Independent valuation",
  "Legal",
  "Payment",
] as const;

export function isCommercialDiscussion(
  p: Pick<PipelineRow, "ndaApprovedAt" | "loiSentAt" | "loiAcceptedAt">,
) {
  return !!p.ndaApprovedAt && !p.loiSentAt && !p.loiAcceptedAt;
}

/** Convert a pre-six-step stored/display index without changing the saved withdrawal record. */
export function displayStepFromLegacy(step: number) {
  return step <= 0 ? 0 : step === 1 ? 1 : Math.max(1, Math.min(5, step - 1));
}

export function stepDates(p: PipelineRow) {
  const latest = (values: (string | null | undefined)[]) =>
    values
      .filter((x): x is string => !!x)
      .sort()
      .at(-1) ?? null;
  const w = p.workflow;
  return [
    p.ndaApprovedAt,
    p.loiAcceptedAt,
    w?.supportAt ?? null,
    latest([w?.receipts?.buyer?.at, w?.receipts?.seller?.at]),
    w?.spaSignedAt ?? w?.spaDraftedAt ?? null,
    p.paymentAt ??
      (w?.payment?.buyer && w.payment.seller ? latest([w.payment.buyer, w.payment.seller]) : null),
  ];
}

/** Display index only: saved milestones and withdrawal step numbers are never rewritten. */
export function currentStep(p: PipelineRow) {
  if (!p.ndaApprovedAt) return 0;
  if (p.loiAcceptedAt) {
    if (p.paymentAt) return 5;
    return 2;
  }
  return p.loiSentAt ? 1 : 0;
}

export function dealStageChip(p: PipelineRow, t: (s: string) => string) {
  if (isCommercialDiscussion(p)) return t("Negotiate & Commercial Discussion");
  const step = currentStep(p);
  return `${t("Step")} ${step + 1} · ${t(STEPS[step])}`;
}

export function isPending(p: PipelineRow) {
  return !p.ndaApprovedAt || (!!p.loiSentAt && !p.loiAcceptedAt);
}

/** The same next-action sentence on List and Grid cards. */
export function dealNextAction(
  p: PipelineRow,
  seller: boolean,
  t: (s: string) => string,
  thai = false,
): string {
  if (isCommercialDiscussion(p)) {
    const c = (en: string, th: string) => (thai ? th : en);
    return discussionNextAction(
      seller,
      p.discussion?.done ?? EMPTY_DISCUSSION_DONE,
      p.counterparty.name,
      p.parties?.buyerOrg ?? p.counterparty.name,
      c,
    );
  }
  if (p.loiAcceptedAt) return t("LOI accepted · next: optional steps, then payment");
  const w = waitState(p, seller);
  const other = seller ? t("the buyer") : t("the seller");
  return `${t("waiting on")} ${w.onYou ? t("you") : other}: ${t(w.what)}`;
}

/** Who the Tracking card is waiting on, and for what. */
export function waitState(p: PipelineRow, seller: boolean): { onYou: boolean; what: string } {
  if (!p.ndaApprovedAt)
    return {
      onYou: seller,
      what: seller ? "approve or decline the NDA request" : "approve your NDA request",
    };
  if (p.paymentAt) return { onYou: false, what: "deal completed" };
  if (p.loiAcceptedAt)
    return {
      onYou: !p.workflow?.payment?.[seller ? "seller" : "buyer"],
      what: p.workflow?.payment?.[seller ? "seller" : "buyer"]
        ? "payment confirmation"
        : "confirm payment",
    };
  if (!p.loiSentAt) return { onYou: false, what: "next: a letter of intent, from either side" };
  const mine = (p.loiFrom ?? "buyer") === (seller ? "seller" : "buyer");
  if (p.loiChangesRequestedAt)
    return {
      onYou: mine,
      what: mine
        ? "accept the revised letter of intent"
        : "decision on the revised letter of intent",
    };
  return {
    onYou: !mine,
    what: mine ? "decision on your letter of intent" : "review the letter of intent",
  };
}

/** Pipeline menu badge = cards waiting on you (plus NDA requests for sellers). */
export function waitingOnYouCount(rows: PipelineRow[], seller: boolean) {
  return rows.filter((p) => (p.ndaApprovedAt ? waitState(p, seller).onYou : seller)).length;
}
