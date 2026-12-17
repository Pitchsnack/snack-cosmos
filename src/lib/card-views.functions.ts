/**
 * Browse investors and Browse listings: the cover pill's two numbers, and the record
 * of who opened a card. The browser never reads or writes the view tables itself.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { recordsView } from "@/lib/card-stats";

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

/** A card was opened (Split panel, pop-up or the listing's own page). Admin is never recorded. */
export const recordBrowseCardView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind, id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { roleOf } = await import("@/lib/plan-access.server");
    if (!recordsView(data.kind, await roleOf(context.userId))) return { counted: false };
    const { admin, recordCardView } = await import("@/lib/card-views.server");
    return { counted: await recordCardView(await admin(), data.kind, data.id, context.userId) };
  });
