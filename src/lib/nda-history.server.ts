/* eslint-disable @typescript-eslint/no-explicit-any -- private pipeline rows */
import type { NdaHistoryFields, NdaHistoryEvent } from "./invitations.functions";
import { readListBatches } from "./list-batch.server";
export async function ndaHistories(sb: any, pipes: any[]) {
  const events = await readListBatches(
    pipes.map((p) => p?.id),
    (ids) =>
      sb
        .from("deal_pipeline_events")
        .select("id,pipeline_id,event,created_at", { count: "exact" })
        .in("pipeline_id", ids)
        .in("event", ["nda_requested", "nda_approved", "nda_declined", "nda_withdrawn"]),
    "NDA history could not be loaded",
  );
  const out: Record<string, { event: string; at: string }[]> = {};
  for (const e of events) (out[e.pipeline_id] ??= []).push({ event: e.event, at: e.created_at });
  for (const history of Object.values(out))
    history.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return out;
}

export function ndaHistory(
  inv: { withdrawn_at?: string | null },
  pipe: {
    nda_requested_at?: string | null;
    nda_approved_at?: string | null;
    nda_expires_at?: string | null;
    status?: string;
    updated_at?: string | null;
  } | null,
  events: NdaHistoryEvent[],
): NdaHistoryFields {
  const history = events.map((e) => ({ ...e }));
  if (pipe?.nda_requested_at && !history.some((e: NdaHistoryEvent) => e.event === "nda_requested"))
    history.push({ event: "nda_requested", at: pipe.nda_requested_at });
  if (pipe?.nda_approved_at && !history.some((e: NdaHistoryEvent) => e.event === "nda_approved"))
    history.push({ event: "nda_approved", at: pipe.nda_approved_at });
  history.sort((a: NdaHistoryEvent, b: NdaHistoryEvent) => Date.parse(a.at) - Date.parse(b.at));
  const withdrawal = history.filter((e: NdaHistoryEvent) => e.event === "nda_withdrawn").at(-1);
  return {
    history,
    withdrawnAt:
      inv.withdrawn_at ??
      (pipe?.status === "withdrawn" ? (withdrawal?.at ?? pipe.updated_at) : null),
    withdrawnSide: inv.withdrawn_at ? "seller" : pipe?.status === "withdrawn" ? "buyer" : null,
    expiresAt: pipe?.nda_expires_at ?? null,
  };
}
