/**
 * Browse investors and Browse listings: the cover pill's two numbers, and the record
 * of who opened a card. The browser never reads or writes the view tables itself.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { NO_OPENS, keepsOpens, recordsView } from "@/lib/card-stats";

const kind = z.enum(["investor", "listing"]);
const surface = z.enum(["teaser", "listing", "profile"]);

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
 * recorded, except a Control person, whose opens are recorded and counted like anyone's.
 */
export const recordBrowseCardView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ kind, id: z.string().uuid(), surface: surface.optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { roleOf } = await import("@/lib/plan-access.server");
    const role = await roleOf(context.userId);
    const { admin, isControl, recordCardView, viewerGroup } =
      await import("@/lib/card-views.server");
    const sb = await admin();
    const counts = recordsView(data.kind, role);
    const control = !counts && role === "admin" && (await isControl(sb, context.userId));
    if (!keepsOpens(data.kind, role, control)) return { counted: false, recorded: false };
    // Kept for Pipeline › Overview's counts: the page, the viewer's kind and country, never who.
    let country: string | null = null;
    try {
      const { getRequestHeader } = await import("@tanstack/react-start/server");
      const code = getRequestHeader("cf-ipcountry")?.toUpperCase() ?? "";
      country = /^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1" ? code : null;
    } catch {
      country = null;
    }
    const r = await recordCardView(sb, data.kind, data.id, context.userId, control, {
      ...(data.surface ? { surface: data.surface } : {}),
      group: control ? null : await viewerGroup(sb, data.kind, context.userId),
      country,
    });
    return { counted: r.first, recorded: r.recorded };
  });

/** The card was closed: adds the seconds it was open to today's view. Counts nobody who is not recorded. */
export const recordBrowseCardTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        kind,
        id: z.string().uuid(),
        surface: surface.optional(),
        seconds: z.number().min(1).max(86_400),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { admin, addCardTime } = await import("@/lib/card-views.server");
    await addCardTime(
      await admin(),
      data.kind,
      data.id,
      context.userId,
      data.surface,
      data.seconds,
    );
    return { ok: true };
  });
