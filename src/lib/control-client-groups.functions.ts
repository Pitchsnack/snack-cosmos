/* eslint-disable @typescript-eslint/no-explicit-any -- generated RPCs use nullable cross-profile arguments */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const kind = z.enum(["seller", "buyer", "advisor"]);
export const getControlClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    (await import("./control-client-groups.server")).loadClientWorkspace(context),
  );
/** My Company needs the authorized inventory before optional counts, contacts and pictures. */
export const getControlMyCompanyClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    (await import("./control-client-groups.server")).loadClientWorkspace(context, false, true),
  );
export const saveControlClientChoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        clientMode: z.enum(["all", "none", "client"]),
        clientKind: kind.nullable(),
        clientId: z.string().uuid().nullable(),
        memberMode: z.enum(["everyone", "member"]),
        memberId: z.string().uuid().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const h = await import("./control-client-groups.server");
    await h.requireControl(context);
    const dto = await h.loadClientWorkspace(context);
    if (data.memberId && !dto.members.some((m) => m.id === data.memberId))
      throw new Error("Choose an active team member");
    if (
      data.clientMode === "client" &&
      !dto.groups.some(
        (g) =>
          g.root.kind === data.clientKind &&
          g.root.id === data.clientId &&
          (data.memberMode === "everyone" || g.leadId === data.memberId),
      )
    )
      throw new Error("Choose a client in this workspace");
    const { error } = await context.supabase.from("control_workspace_preferences").upsert({
      user_id: context.userId,
      client_mode: data.clientMode,
      client_kind: data.clientKind,
      client_id: data.clientId,
      member_mode: data.memberMode,
      member_id: data.memberId,
      initialized: true,
    });
    if (error) throw new Error("Could not save your choice");
    return { ok: true };
  });
export const prepareControlClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ newClient: z.boolean(), kind }).parse(d))
  .handler(async ({ data, context }) => {
    const h = await import("./control-client-groups.server");
    await h.requireControl(context);
    const dto = await h.loadClientWorkspace(context);
    const token = crypto.randomUUID();
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
    const { data: old } = await sb
      .from("control_workspace_preferences")
      .select("pending_origins")
      .eq("user_id", context.userId)
      .maybeSingle();
    const { error } = await context.supabase.from("control_workspace_preferences").upsert({
      user_id: context.userId,
      pending_origins: {
        ...(old?.pending_origins ?? {}),
        [token]: {
          ...dto.choice,
          workspaceId: dto.workspaceId ?? null,
          newClient: data.newClient,
          kind: data.kind,
          at: new Date().toISOString(),
        },
      },
      creation_mode: "join",
    });
    if (error) throw new Error("Could not prepare the client");
    return { ok: true, token };
  });
export const assignControlClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        kind,
        id: z.string().uuid(),
        targetKind: kind.nullable(),
        targetId: z.string().uuid().nullable(),
        newClient: z.boolean().optional(),
        replacementKind: kind.nullable().optional(),
        replacementId: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await (await import("./control-client-groups.server")).requireControl(context);
    const { error } = await (context.supabase as any).rpc("control_group_assign", {
      _kind: data.kind,
      _id: data.id,
      _target_kind: data.targetKind,
      _target_id: data.targetId,
      _new: data.newClient ?? false,
      _replacement_kind: data.replacementKind ?? null,
      _replacement_id: data.replacementId ?? null,
    });
    if (error)
      throw new Error(
        error.message.includes("replacement") || error.message.includes("new client profile")
          ? "Choose the new client profile"
          : "Could not move this profile",
      );
    return { ok: true };
  });
export const setControlClientLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ kind, id: z.string().uuid(), memberId: z.string().uuid().nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await (await import("./control-client-groups.server")).requireControl(context);
    const { error } = await (context.supabase as any).rpc("control_group_lead", {
      _kind: data.kind,
      _id: data.id,
      _member: data.memberId,
    });
    if (error) throw new Error("Could not save the client lead");
    return { ok: true };
  });
