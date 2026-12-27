import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { advisorContactPending } from "@/lib/pending-contact";
import {
  ROLE_PERMISSIONS,
  type AppRole,
  type Permission,
} from "@/lib/permissions";

export interface SessionContextDTO {
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    status: string;
    userType: string;
    title: string | null;
    organisation: string | null;
    bio: string | null;
    city: string | null;
    country: string | null;
    website: string | null;
    linkedin: string | null;
    phone: string | null;
    industryFocus: string | null;
    functionalExpertise: string | null;
    buyerType: string | null;
    experience: string | null;
    verified: boolean;
    plan: string | null;
    advisorView: boolean;
    advisorContactPending: boolean;
    accountRole: "seller" | "buyer" | "advisor" | "admin" | null;
    planInfo: { id: string; key: string; name: string; badgeStyle: string; ended: boolean; termEnd: string | null } | null;
    /** Set once the first-visit welcome/tour is done; empty = show it. */
    welcomeTourSeenAt: string | null;
  } | null;
  roles: AppRole[];
  tenants: Array<{
    tenantId: string;
    tenantName: string;
    tenantCode: string;
    workspaceType: string;
    isDefault: boolean;
  }>;
  activeWorkspace: {
    tenantId: string | null;
    tenantName: string | null;
    workspaceType: string | null;
    roleCode: AppRole | null;
  };
  permissions: Permission[];
}

export const getSessionContext = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SessionContextDTO> => {
    const { supabase, userId } = context;

    const [{ data: userRow }, { data: rolesRows }, { data: tenantsRows }, { data: ctxRow }] =
      await Promise.all([
        supabase
          .from("users")
          .select("id,email,first_name,last_name,status,user_type,primary_tenant_id,advisor_view,account_role")
          .eq("id", userId)
          .maybeSingle(),
        supabase
          .from("user_roles")
          .select("tenant_id, roles!inner(role_code)")
          .eq("user_id", userId),
        supabase
          .from("user_tenants")
          .select("tenant_id, workspace_type, is_default, tenants!inner(tenant_name, tenant_code)")
          .eq("user_id", userId),
        supabase
          .from("workspace_context")
          .select("active_tenant_id, active_workspace_type, roles(role_code)")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);

    const roles: AppRole[] = (rolesRows ?? [])
      .map((r) => (r.roles as unknown as { role_code: AppRole } | null)?.role_code)
      .filter((r): r is AppRole => Boolean(r));

    const tenants = (tenantsRows ?? []).map((t) => {
      const tnt = t.tenants as unknown as { tenant_name: string; tenant_code: string };
      return {
        tenantId: t.tenant_id as string,
        tenantName: tnt.tenant_name,
        tenantCode: tnt.tenant_code,
        workspaceType: t.workspace_type as string,
        isDefault: Boolean(t.is_default),
      };
    });

    // The tenant coded "control" is the platform view, not a workspace: treat it as no tenant (all users).
    const CONTROL_TENANT_ID = "9df87a29-e8ef-4dbc-9c63-28410d45b985";
    const rawActive = ctxRow?.active_tenant_id ?? null;
    const activeTenantId = rawActive === CONTROL_TENANT_ID ? null : rawActive;
    let activeTenantName = tenants.find((t) => t.tenantId === activeTenantId)?.tenantName ?? null;
    // Control can switch without membership; read the saved tenant through the caller's RLS.
    if (activeTenantId && !activeTenantName) {
      const { data: savedTenant, error } = await supabase
        .from("tenants")
        .select("tenant_name")
        .eq("id", activeTenantId)
        .maybeSingle();
      if (error) throw new Error("Couldn't load the saved workspace.");
      activeTenantName = savedTenant?.tenant_name ?? null;
    }
    const activeRoleCode =
      (ctxRow?.roles as unknown as { role_code: AppRole } | null)?.role_code ?? null;

    const planTenant = activeTenantId ?? (userRow?.primary_tenant_id as string | null) ?? tenants[0]?.tenantId ?? null;
    const [{ data: prof }, { data: ver }, { data: sub }, { data: mySub }, { data: advisorFirms, error: advisorError }] = await Promise.all([
      supabase.from("user_profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("user_verifications").select("user_id").eq("user_id", userId).maybeSingle(),
      planTenant
        ? supabase.from("tenant_subscription").select("subscription_plan").eq("tenant_id", planTenant).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from("subscriptions").select("status, term_end, source, plans(id, key, name, badge_style)").eq("user_id", userId).maybeSingle(),
      supabase.from("advisor_firms").select("advisor_verification, verification_reason, verified_at").eq("owner_user_id", userId),
    ]);
    if (advisorError) throw new Error("Couldn't read account verification status.");
    const advisorPending = !(advisorFirms ?? []).some((firm) => Boolean(firm.verified_at))
      && (advisorFirms ?? []).some(advisorContactPending);
    const sp = (mySub as any)?.source === "access_code" && (mySub as any)?.status === "ended" ? null : (mySub as any)?.plans;
    const planInfo = sp ? { id: sp.id, key: sp.key, name: sp.name, badgeStyle: sp.badge_style, ended: (mySub as any).status === "ended" || !!((mySub as any).term_end && new Date((mySub as any).term_end) < new Date()), termEnd: (mySub as any).term_end ?? null } : null;
    const plan = (sub as { subscription_plan?: string } | null)?.subscription_plan ?? null;

    const permissionSet = new Set<Permission>();
    for (const r of roles) {
      for (const p of ROLE_PERMISSIONS[r] ?? []) permissionSet.add(p);
    }

    return {
      user: userRow
        ? {
            id: userRow.id as string,
            email: userRow.email as string,
            firstName: (userRow.first_name as string | null) ?? null,
            lastName: (userRow.last_name as string | null) ?? null,
            status: userRow.status as string,
            userType: userRow.user_type as string,
            title: prof?.title ?? null,
            organisation: prof?.organisation ?? null,
            bio: prof?.bio ?? null,
            city: prof?.city ?? null,
            country: prof?.country ?? null,
            website: prof?.website ?? null,
            linkedin: prof?.linkedin ?? null,
            phone: prof?.phone ?? null,
            industryFocus: prof?.industry_focus ?? null,
            functionalExpertise: prof?.functional_expertise ?? null,
            buyerType: prof?.buyer_type ?? null,
            experience: prof?.experience ?? null,
            verified: Boolean(ver),
            plan: plan && !/^free$/i.test(plan) ? plan : null,
            advisorView: Boolean((userRow as { advisor_view?: boolean }).advisor_view),
            advisorContactPending: advisorPending,
            accountRole: ((userRow as { account_role?: string }).account_role ?? null) as any,
            planInfo,
            welcomeTourSeenAt: (prof as { welcome_tour_seen_at?: string | null } | null)?.welcome_tour_seen_at ?? null,
          }
        : null,
      roles,
      tenants,
      activeWorkspace: {
        tenantId: activeTenantId,
        tenantName: activeTenantName,
        workspaceType: (ctxRow?.active_workspace_type as string | null) ?? null,
        roleCode: activeRoleCode,
      },
      permissions: Array.from(permissionSet),
    };
  });

export const switchWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        tenantId: z.string().uuid().nullable(),
        workspaceType: z
          .enum(["CONTROL", "MASTER_AGENT", "TENANT", "STARTUP", "INVESTOR"])
          .nullable(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;

    if (data.tenantId) {
      const { data: membership } = await supabase
        .from("user_tenants")
        .select("id")
        .eq("user_id", userId)
        .eq("tenant_id", data.tenantId)
        .maybeSingle();

      const { data: control } = await supabase
        .from("user_roles")
        .select("id, roles!inner(role_code)")
        .eq("user_id", userId);
      const isControl = (control ?? []).some(
        (r) =>
          (r.roles as unknown as { role_code: string } | null)?.role_code === "CONTROL",
      );
      if (!membership && !isControl) {
        throw new Error("Forbidden: not a member of this workspace");
      }
    }

    const { error } = await supabase
      .from("workspace_context")
      .upsert(
        {
          user_id: userId,
          active_tenant_id: data.tenantId,
          active_workspace_type: data.workspaceType,
        },
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);

    await supabase.from("security_events").insert({
      user_id: userId,
      tenant_id: data.tenantId,
      event_type: "WORKSPACE_SWITCH",
      details: { tenantId: data.tenantId, workspaceType: data.workspaceType },
    });

    return { ok: true };
  });

/** Marks the caller's own first-visit welcome as seen (only when empty). */
export const markWelcomeTourSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any).rpc("mark_welcome_tour_seen");
    if (error) throw new Error("Couldn't save");
    return { at: (data as string | null) ?? new Date().toISOString() };
  });
