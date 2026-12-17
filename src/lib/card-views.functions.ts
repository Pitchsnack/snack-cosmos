/**
 * Browse investors and Browse listings: the cover pill's two numbers, and the record
 * of who opened a card. The browser never reads or writes the view tables itself.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { NO_OPENS, keepsOpens, recordsView } from "@/lib/card-stats";

const kind = z.enum(["investor", "listing"]);

/** { [card id]: { views, connected } } for the page's cards. No names or ids of people. */
export const getBrowseCardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireRole } = await import("@/lib/plan-access.server");
    // The same people who may open the page (Admin always passes).
    await requireRole(context.userId, [data.kind === "investor" ? "seller" : "buyer"]);
    const { admin, browseCardStats } = await import("@/lib/card-views.server");
    return browseCardStats(await admin(), data.kind);
  });

/**
 * The signed-in person's own opens, for the grey "already opened" cards and the
 * "Not viewed yet" chip. Never anyone else's; Admin is not recorded, so gets none.
 */
export const getMyCardOpens = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireRole } = await import("@/lib/plan-access.server");
    const role = await requireRole(context.userId, [data.kind === "investor" ? "seller" : "buyer"]);
    const { admin, isControl, myCardOpens } = await import("@/lib/card-views.server");
    const sb = await admin();
    const control = role === "admin" && (await isControl(sb, context.userId));
    if (!keepsOpens(data.kind, role, control)) return NO_OPENS;
    return { tracked: true, opens: await myCardOpens(sb, data.kind, context.userId) };
  });

/**
 * A card was opened (Split panel, pop-up or the listing's own page). Admin is never
 * recorded; a Control person's open is kept for their own grey cards but never counted.
 */
export const recordBrowseCardView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind, id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { roleOf } = await import("@/lib/plan-access.server");
    const role = await roleOf(context.userId);
    const { admin, isControl, recordCardView } = await import("@/lib/card-views.server");
    const sb = await admin();
    const counts = recordsView(data.kind, role);
    const control = !counts && role === "admin" && (await isControl(sb, context.userId));
    if (!keepsOpens(data.kind, role, control)) return { counted: false, recorded: false };
    const r = await recordCardView(sb, data.kind, data.id, context.userId);
    return { counted: counts && r.first, recorded: r.recorded };
  });
