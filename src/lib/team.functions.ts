import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const optionalText = z.string().max(500).nullable().optional();
const contactInput = z.object({
  team: z.string().min(1).max(200),
  name: optionalText,
  position: optionalText,
  email: z.string().min(3).max(320),
  phone: optionalText,
  address: optionalText,
});
const memberInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(200),
  position: z.string().min(1).max(200),
  workEmail: z.string().min(3).max(320),
  workPhone: optionalText,
  role: z.enum(["firm_admin", "deal_lead", "viewer"]),
});

export const getTeamWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await import("./team.server")).loadTeam(context));

export const saveTeamContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => contactInput.parse(input))
  .handler(async ({ data, context }) => (await import("./team.server")).saveContact(context, data));

export const saveTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => memberInput.parse(input))
  .handler(async ({ data, context }) => (await import("./team.server")).saveMember(context, data));

export const assignTeamLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        clients: z
          .array(z.object({ kind: z.enum(["seller", "buyer", "advisor"]), id: z.string().uuid() }))
          .min(1)
          .max(5000),
        memberId: z.string().uuid().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => (await import("./team.server")).assignLeads(context, data));

export const retireTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        reassign: z.boolean(),
        replacementId: z.string().uuid().nullable(),
        makeViewer: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) =>
    (await import("./team.server")).retireMember(context, data),
  );

export const getPitchSnackTeamContact = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Forbidden");
    const { data: me } = await context.supabase
      .from("users")
      .select("account_role,advisor_view")
      .eq("id", userId)
      .maybeSingle();
    if (!me?.account_role || (!me.advisor_view && !["seller", "buyer", "admin"].includes(me.account_role)))
      throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return (await import("./team-contact.server")).controlTeamContact(supabaseAdmin);
  });
