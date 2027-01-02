import type { HubMode, HubRow } from "./reports-hub";
/** Special-report access rules are deliberately unchanged. */
export function orderedReportPending(
  row: Pick<HubRow, "key" | "status" | "orderId" | "buyerState">,
  mode: HubMode,
) {
  if (["verification", "credit", "shareholders"].includes(row.key) || row.status === "ready")
    return false;
  return mode === "buyer" ? row.buyerState === "yours" : mode === "seller" && !!row.orderId;
}
export function reportCounts(rows: HubRow[], mode: HubMode) {
  return {
    unlocked: rows.filter(
      (row) =>
        row.status === "ready" &&
        (mode !== "buyer" || ["shared", "yours"].includes(row.buyerState)),
    ).length,
    preparing: rows.filter((row) => orderedReportPending(row, mode)).length,
  };
}
