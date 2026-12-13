import type { PipelineRow } from "./pipeline.functions";
import { currentStep, dealNextAction, isCommercialDiscussion, STEPS } from "./pipeline-state";

export const DEAL_STAGES = [
  ["nda", "NDA", "NDA"],
  ["neg", "Negotiate & Commercial Discussion", "เจรจาและการหารือเชิงพาณิชย์"],
  ["loi", "Letter of intent", "หนังสือแสดงเจตจำนง"],
  ["support", "Deal Support", "ผู้ดูแลดีล"],
  ["valuation", "Independent valuation", "การประเมินมูลค่าอิสระ"],
  ["legal", "Legal", "กฎหมาย"],
  ["payment", "Payment", "การชำระเงิน"],
] as const;
export type DealStage = (typeof DEAL_STAGES)[number][0];
export const DEAL_SEARCH_DELAY = 250;
export function dealStage(p: PipelineRow): DealStage {
  if (isCommercialDiscussion(p)) return "neg";
  return DEAL_STAGES.find((s) => s[1] === STEPS[currentStep(p)])?.[0] ?? "nda";
}
/** Only card-visible DTO fields; never inspect parties, private messages or profile payloads. */
export function dealSearchFields(p: PipelineRow, seller: boolean, thai: (s: string) => string) {
  const stage = DEAL_STAGES.find((s) => s[0] === dealStage(p));
  return [
    p.counterparty.name,
    p.counterparty.sub,
    p.ownCompanyName,
    p.listingRef,
    ...(stage ? [stage[1], stage[2]] : []),
    dealNextAction(p, seller, (s) => s),
    dealNextAction(p, seller, thai, true),
  ].filter((s): s is string => !!s);
}
export function searchDeals(
  rows: readonly PipelineRow[],
  query: string,
  seller: boolean,
  thai: (s: string) => string,
) {
  const q = query.trim().toLocaleLowerCase();
  return q
    ? rows.filter((p) =>
        dealSearchFields(p, seller, thai).some((s) => s.toLocaleLowerCase().includes(q)),
      )
    : [...rows];
}
export function dealStageCounts(rows: readonly PipelineRow[]) {
  return Object.fromEntries(
    DEAL_STAGES.map(([key]) => [key, rows.filter((p) => dealStage(p) === key).length]),
  ) as Record<DealStage, number>;
}
export function dealPageSize(view: "grid" | "list") {
  return view === "grid" ? 12 : 10;
}
