import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const Input = z.object({ kind: z.enum(["startup", "investor", "firm"]), id: z.string() });
async function admin(context: { supabase: SupabaseClient; userId: string }, extracting = true) {
  const [{ data: control }, { data: role }] = await Promise.all([
    context.supabase.rpc("is_control", { _user_id: context.userId }),
    context.supabase.rpc("account_role_of", { _uid: context.userId }),
  ]);
  if (!control || (extracting && role !== "admin")) throw new Error("Control Admin only");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { sb: supabaseAdmin, canExtract: role === "admin" };
}
export const getPublicationData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { sb, canExtract } = await admin(context, false);
    const { publicationData } = await import("./company-report-generation.server");
    const result = await publicationData(sb, data.kind === "firm" ? "advisor" : data.kind, data.id);
    const { data: buyer } =
      data.kind === "investor"
        ? await sb
            .from("buyer_profiles")
            .select("buyer_relation")
            .eq("investor_id", data.id)
            .maybeSingle()
        : { data: null };
    return { ...result, individual: buyer?.buyer_relation === "individual", canExtract };
  });
export const retryPublicationReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { sb } = await admin(context);
    const { publicationData, prepareStoredCompanyReports } =
      await import("./company-report-generation.server");
    const info = await publicationData(sb, data.kind === "firm" ? "advisor" : data.kind, data.id);
    if (!info.reg || !info.stored) throw new Error("No stored company data");
    if (data.kind !== "firm")
      await prepareStoredCompanyReports(
        context,
        sb,
        info.reg,
        data.kind === "startup" ? [data.id] : [],
        context.userId,
      );
    return { ok: true };
  });
