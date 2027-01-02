import type { HubKey } from "./reports-hub";
import { isCreditReport } from "./credit-risk";
type Generated = {
  generated_at?: string | null;
  authorised_at?: string | null;
  delivered_at?: string | null;
  content?: unknown;
};
type Verification = { status?: string | null; checked_at?: string | null };
type Filing = { retrieved_at?: string | null; created_at?: string | null };
/** One readiness/date projection; callers retain their own queries and access checks. */
export function reportReadiness(
  key: HubKey,
  record: Generated | null | undefined,
  order: Generated | null | undefined,
  verification: Verification | null | undefined,
  filings: Filing[],
  financialOrder?: Generated | null,
) {
  let authorised = record?.authorised_at ?? order?.delivered_at ?? null;
  let generated = record?.generated_at ?? order?.generated_at ?? null;
  let ready = !!authorised;
  if (key === "verification") {
    authorised = ["certified", "needs_fix"].includes(verification?.status ?? "")
      ? (verification?.checked_at ?? null)
      : null;
    generated = authorised;
    ready = !!authorised;
  }
  if (key === "credit") {
    const made = isCreditReport(record?.content);
    generated = made ? (record?.generated_at ?? order?.generated_at ?? null) : null;
    authorised = made ? (authorised ?? generated) : null;
    ready = made;
  }
  if (key === "statements" && !generated)
    generated =
      filings
        .map((f) => f.retrieved_at ?? f.created_at)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;
  if (key === "pnl" && !order && !record) {
    generated = financialOrder?.generated_at ?? null;
    authorised = financialOrder?.delivered_at ?? null;
    ready = !!authorised;
  }
  return { ready, generated, authorised };
}
