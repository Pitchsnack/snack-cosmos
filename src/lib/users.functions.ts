import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminInviteUserByEmail } from "./users.server";

async function requireControlOrTenantAdmin(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  userId: string,
  tenantId: string | null,
) {
  const { data } = await supabase
    .from("user_roles")
    .select("tenant_id, roles!inner(role_code)")
    .eq("user_id", userId);
  const rows = (data ?? []) as unknown as Array<{
    tenant_id: string | null;
    roles: { role_code: string } | { role_code: string }[] | null;
  }>;
  const codeOf = (r: { role_code: string } | { role_code: string }[] | null) =>
    Array.isArray(r) ? r[0]?.role_code : r?.role_code;
  const isControl = rows.some((r) => codeOf(r.roles) === "CONTROL");
  if (isControl) return;
  const isTenantAdmin =
    tenantId &&
    rows.some((r) => codeOf(r.roles) === "TENANT_ADMIN" && r.tenant_id === tenantId);
  if (!isTenantAdmin) throw new Error("Forbidden");
}

export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ tenantId: z.string().uuid().nullable().optional() }).parse(input ?? {}),
  )
  .handler(async ({ context, data }) => {
    await (await import("./plan-access.server")).requireAccountAdmin(context.userId);
    const { supabase } = context;
    if (data.tenantId) {
      const { data: rows, error } = await supabase
        .from("user_tenants")
        .select("users!inner(id,email,first_name,last_name,status,user_type,last_login_at,created_at,advisor_view,account_role)")
        .eq("tenant_id", data.tenantId);
      if (error) throw new Error(error.message);
      return withPlans(supabase, (rows ?? []).map((r) => r.users as any));
    }
    const { data: rows, error } = await supabase
      .from("users")
      .select("id,email,first_name,last_name,status,user_type,last_login_at,created_at,advisor_view,account_role")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return withPlans(supabase, rows ?? []);
  });

export const inviteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        email: z.string().email(),
        firstName: z.string().min(1).max(100).optional(),
        lastName: z.string().min(1).max(100).optional(),
        tenantId: z.string().uuid().nullable().optional(),
        roleCode: z
          .enum([
            "CONTROL","MASTER_AGENT","TENANT_ADMIN","TENANT_AGENT",
            "STARTUP_USER","INVESTOR_USER",
          ])
          .optional(),
        redirectTo: z.string().url(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await (await import("./plan-access.server")).requireAccountAdmin(context.userId);
    const { supabase, userId } = context;
    await requireControlOrTenantAdmin(supabase, userId, data.tenantId ?? null);

    const authUser = await adminInviteUserByEmail(data.email, data.redirectTo, {
      first_name: data.firstName,
      last_name: data.lastName,
      tenant_id: data.tenantId,
      role_code: data.roleCode,
    });
    if (!authUser) throw new Error("Invite failed");

    await supabase
      .from("users")
      .upsert(
        {
          id: authUser.id,
          email: data.email,
          first_name: data.firstName ?? null,
          last_name: data.lastName ?? null,
          status: "Pending",
          user_type: "Human",
          primary_tenant_id: data.tenantId ?? null,
        },
        { onConflict: "id" },
      );

    if (data.tenantId) {
      await supabase.from("user_tenants").upsert(
        { user_id: authUser.id, tenant_id: data.tenantId, workspace_type: "TENANT" },
        { onConflict: "user_id,tenant_id,workspace_type" },
      );
    }

    if (data.roleCode) {
      const { data: role } = await supabase
        .from("roles")
        .select("id")
        .eq("role_code", data.roleCode)
        .single();
      if (role) {
        await supabase
          .from("user_roles")
          .upsert(
            { user_id: authUser.id, role_id: role.id, tenant_id: data.tenantId ?? null },
            { onConflict: "user_id,role_id,tenant_id" },
          );
      }
    }

    await supabase.from("security_events").insert({
      user_id: userId,
      tenant_id: data.tenantId ?? null,
      event_type: "USER_INVITED",
      details: { invited: data.email, role: data.roleCode },
    });

    return { ok: true, userId: authUser.id };
  });

export const updateUserStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        targetUserId: z.string().uuid(),
        status: z.enum(["Pending","Active","Suspended","Locked","Archived","Deleted"]),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await (await import("./plan-access.server")).requireAccountAdmin(context.userId);
    const { supabase, userId } = context;
    await requireControlOrTenantAdmin(supabase, userId, null);
    const { error } = await supabase
      .from("users")
      .update({ status: data.status })
      .eq("id", data.targetUserId);
    if (error) throw new Error(error.message);
    await supabase.from("security_events").insert({
      user_id: userId,
      event_type: data.status === "Suspended" ? "ACCOUNT_SUSPENDED" : "ROLE_CHANGE",
      details: { targetUserId: data.targetUserId, newStatus: data.status },
    });
    return { ok: true };
  });

export const assignRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        targetUserId: z.string().uuid(),
        roleCode: z.enum([
          "CONTROL","CONTROL_RESEARCH_AI","CONTROL_STARTUP_DISCOVERY_AI",
          "CONTROL_INVESTOR_DISCOVERY_AI","MASTER_AGENT","MASTER_AGENT_AI",
          "TENANT_ADMIN","TENANT_AGENT","TENANT_STARTUP_AI",
          "TENANT_INVESTOR_AI","TENANT_DEAL_AI","STARTUP_USER","INVESTOR_USER",
        ]),
        tenantId: z.string().uuid().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await (await import("./plan-access.server")).requireAccountAdmin(context.userId);
    const { supabase, userId } = context;
    await requireControlOrTenantAdmin(supabase, userId, data.tenantId ?? null);
    const { data: role } = await supabase
      .from("roles")
      .select("id")
      .eq("role_code", data.roleCode)
      .single();
    if (!role) throw new Error("Unknown role");
    const { error } = await supabase.from("user_roles").upsert(
      { user_id: data.targetUserId, role_id: role.id, tenant_id: data.tenantId ?? null },
      { onConflict: "user_id,role_id,tenant_id" },
    );
    if (error) throw new Error(error.message);
    await supabase.from("security_events").insert({
      user_id: userId,
      tenant_id: data.tenantId ?? null,
      event_type: "ROLE_CHANGE",
      details: { targetUserId: data.targetUserId, addedRole: data.roleCode },
    });
    return { ok: true };
  });

export const setAdvisorView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ targetUserId: z.string().uuid(), on: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    await (await import("./plan-access.server")).requireAccountAdmin(context.userId);
    const { supabase, userId } = context;
    await requireControlOrTenantAdmin(supabase, userId, null);
    const { error } = await supabase.from("users").update({ advisor_view: data.on }).eq("id", data.targetUserId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Permanently removes a soft-deleted account's sign-in so the email can register again.
export const permanentlyDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ targetUserId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    await (await import("./plan-access.server")).requireAccountAdmin(context.userId);
    const { supabase, userId } = context;
    const { data: isCtl } = await supabase.rpc("is_control", { _user_id: userId });
    if (!isCtl) throw new Error("Only Control admins can permanently delete accounts");
    if (data.targetUserId === userId) throw new Error("You cannot delete your own account");
    const { data: row } = await supabase
      .from("users").select("status").eq("id", data.targetUserId).maybeSingle();
    if (row?.status !== "Deleted") throw new Error("Set the status to Deleted first");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const uid = data.targetUserId;
    await supabaseAdmin.from("signup_answers").delete().eq("user_id", uid);
    // Keep activity history but unlink it from the account.
    for (const t of ["startup_activity", "investor_activity", "deal_activity", "deal_documents"] as const) {
      await supabaseAdmin.from(t as never).update({ created_by: null } as never).eq("created_by", uid);
    }
    const { error: rowErr } = await supabaseAdmin.from("users").delete().eq("id", uid);
    if (rowErr) {
      // Row is still referenced (e.g. owns records): keep it for history but release the email.
      await supabaseAdmin
        .from("users")
        .update({ email: `deleted+${uid}@invalid.local` } as never)
        .eq("id", uid);
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(uid);
    if (error && !/not found/i.test(error.message)) throw new Error(error.message);
    await supabase.from("security_events").insert({
      user_id: userId,
      event_type: "ROLE_CHANGE",
      details: { targetUserId: data.targetUserId, permanentlyDeleted: true },
    });
    return { ok: true };
  });

async function withPlans(supabase: any, rows: any[]) {
  const ids = rows.map((r) => r.id);
  if (!ids.length) return rows;
  const [{ data: subs }, { data: profs }] = await Promise.all([
    supabase.from("subscriptions").select("user_id, plan_id, status, term_end, manager_user_id, nda_credits, source, access_codes(code)").in("user_id", ids),
    supabase.from("user_profiles").select("user_id, organisation").in("user_id", ids),
  ]);
  // An ended free plan counts as no plan (listed under Plan to set, no "Plan ended" line).
  const sm = Object.fromEntries((subs ?? []).filter((x: any) => !(x.source === "access_code" && x.status === "ended")).map((x: any) => [x.user_id, x]));
  const om = Object.fromEntries((profs ?? []).map((x: any) => [x.user_id, x.organisation]));
  return rows.map((r) => ({ ...r, subscription: sm[r.id] ?? null, organisation: om[r.id] ?? null }));
}

/** Every plan, for Admin › Users and the plan strip (values live in the plans table). */
export const listPlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("plans").select("*").order("role").order("sort");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/** Admin › Users: one role per account and its plan. Only Control admins. */
export const setUserAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    targetUserId: z.string().uuid(),
    role: z.enum(["seller", "buyer", "advisor", "admin"]),
    planId: z.string().uuid().nullable(),
    managerUserId: z.string().uuid().nullable().optional(),
    ndaCredits: z.number().int().min(0).max(10000).optional(),
    makeNormal: z.boolean().optional(),
  }).parse(input))
  .handler(async ({ context, data }) => {
    await (await import("./plan-access.server")).requireAccountAdmin(context.userId);
    const { supabase, userId } = context;
    const { data: isCtl } = await supabase.rpc("is_control", { _user_id: userId });
    if (!isCtl) throw new Error("Only admins can change roles and plans");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: before } = await sb.from("users").select("account_role").eq("id", data.targetUserId).maybeSingle();
    // Corporate plans: only a Control Admin account puts an account on one or takes it off, through admin_set_corporate_plan.
    // The database refuses every other write that moves an account onto or off a corporate plan, and any account on the Control row.
    const { data: target } = data.planId ? await sb.from("plans").select("id, role").eq("id", data.planId).maybeSingle() : { data: null };
    if (target?.role === "control") throw new Error("No account can be put on the Control settings");
    const { data: curSub } = await sb.from("subscriptions").select("plans(role)").eq("user_id", data.targetUserId).maybeSingle();
    const wasCorporate = (curSub as any)?.plans?.role === "corporate";
    if (target?.role === "corporate" || wasCorporate) {
      const { data: adminOk } = await supabase.rpc("report_control_account", { _uid: userId });
      if (!adminOk) throw new Error("Only an Admin can put an account on a corporate plan or take it off");
    }
    if (target?.role === "corporate") {
      if (data.role !== "seller" && data.role !== "buyer") throw new Error("A corporate plan is for a seller or buyer account");
      const { error: re } = await sb.from("users").update({ account_role: data.role }).eq("id", data.targetUserId);
      if (re) throw new Error(re.message);
      const { error: ce } = await supabase.rpc("admin_set_corporate_plan", { _target: data.targetUserId, _plan: data.planId! });
      if (ce) throw new Error(ce.message);
      await supabase.from("security_events").insert({ user_id: userId, event_type: "ROLE_CHANGE", details: { targetUserId: data.targetUserId, accountRole: data.role, planId: data.planId } });
      return { ok: true };
    }
    if (wasCorporate) {
      const { error: ce } = await supabase.rpc("admin_set_corporate_plan", { _target: data.targetUserId, _plan: null as unknown as string });
      if (ce) throw new Error(ce.message);
    }
    const { data: was } = await sb.from("subscriptions").select("plan_id, status, source").eq("user_id", data.targetUserId).maybeSingle();
    const freeRunning = was?.source === "access_code" && was.status === "active";
    // Admin ends a running free plan at once (no reminder, end email or notice) on another plan, "make normal", or a role change.
    const endFree = freeRunning && (data.makeNormal || data.planId !== was.plan_id || before?.account_role !== data.role);
    const now = new Date().toISOString();
    const freeClosed = endFree ? { source: null, free_end_seen_at: now, free_end_email_sent_at: now, free_reminder_sent_at: now, free_ended_on: null } : {};
    const { error } = await sb.from("users").update({ account_role: data.role }).eq("id", data.targetUserId);
    if (error) throw new Error(error.message);
    if (data.role === "admin" || !data.planId) {
      await sb.from("subscriptions").delete().eq("user_id", data.targetUserId);
    } else {
      const { data: plan } = await sb.from("plans").select("id, role, term_months").eq("id", data.planId).single();
      if (!plan || plan.role !== data.role) throw new Error("That plan is for another role");
      const { data: cur } = await sb.from("subscriptions").select("plan_id, status").eq("user_id", data.targetUserId).maybeSingle();
      const fresh = !cur || cur.plan_id !== plan.id || cur.status === "ended" || endFree;
      const end = new Date(); end.setMonth(end.getMonth() + plan.term_months);
      await sb.from("subscriptions").upsert({
        user_id: data.targetUserId, plan_id: plan.id, status: "active", manager_user_id: data.managerUserId ?? null,
        ...(data.ndaCredits != null ? { nda_credits: data.ndaCredits } : {}),
        ...(fresh ? { term_start: new Date().toISOString(), term_end: end.toISOString() } : {}), ...freeClosed, ...(endFree ? { price_paid_thb: null } : {}), updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
    }
    await supabase.from("security_events").insert({ user_id: userId, event_type: "ROLE_CHANGE", details: { targetUserId: data.targetUserId, accountRole: data.role, planId: data.planId } });
    return { ok: true };
  });
