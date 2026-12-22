/**
 * Pipeline › Overview: the Interest counts for the caller's own clients, and each person's
 * own "Remove from Alert" choices. Deals, invitations and messages come from the functions
 * the other Pipeline pages already use.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const side = z.enum(["seller", "buyer"]);
const key = z.string().regex(/^(age|nda|loi):[0-9a-f-]{36}(:\d{1,4})?$/);

/** Counts only, per own client: no viewer, name or account ever leaves the server. */
export const getOverviewInterest = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ as: side, days: z.union([z.literal(7), z.literal(30), z.literal(90)]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { requireRole } = await import("@/lib/plan-access.server");
    await requireRole(context.userId, [data.as]);
    const { sellerInterest, buyerInterest } = await import("@/lib/pipeline-overview.server");
    return data.as === "seller"
      ? sellerInterest(context.userId, data.days)
      : buyerInterest(context.userId, data.days);
  });

/** The signed-in person's own removals on this tab. */
export const listAlertRemovals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ as: side }).parse(d))
  .handler(async ({ data, context }): Promise<string[]> => {
    const { data: rows, error } = await context.supabase
      .from("pipeline_alert_dismissals")
      .select("item_key")
      .eq("user_id", context.userId)
      .eq("side", data.as)
      .order("created_at")
      .limit(1000);
    if (error) throw new Error("Could not load your Alert choices");
    return (rows ?? []).map((r) => r.item_key);
  });

/** Remove items from Alert, or put them back. Own rows only (row-level rules enforce it too). */
export const setAlertRemovals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ as: side, keys: z.array(key).min(1).max(200), removed: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.removed) {
      const { error } = await context.supabase.from("pipeline_alert_dismissals").upsert(
        data.keys.map((item_key) => ({ user_id: context.userId, side: data.as, item_key })),
        { onConflict: "user_id,side,item_key", ignoreDuplicates: true },
      );
      if (error) throw new Error("Could not save your Alert choice");
    } else {
      const { error } = await context.supabase
        .from("pipeline_alert_dismissals")
        .delete()
        .eq("user_id", context.userId)
        .eq("side", data.as)
        .in("item_key", data.keys);
      if (error) throw new Error("Could not save your Alert choice");
    }
    return { ok: true };
  });
