/* eslint-disable @typescript-eslint/no-explicit-any -- service rows are projected to private Control DTOs */
import type {
  ClientChoice,
  ClientKind,
  ClientProfile,
  ClientWorkspace,
} from "./control-client-groups";
import {
  buildClientGroups,
  EMPTY_CHOICE,
  memberGroups,
  profileKey,
  selectedProfiles,
} from "./control-client-groups";
import { PICK_REJECTED } from "./control-pick";
type Context = { userId: string; supabase: any };
async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}
export async function requireControl(ctx: Context) {
  const { data, error } = await ctx.supabase.rpc("is_control", { _user_id: ctx.userId });
  if (error || data !== true) throw new Error("Forbidden");
}
export async function controlFor(userId: string) {
  const sb = await admin();
  const { data, error } = await sb.rpc("is_control", { _user_id: userId });
  if (error) throw new Error("Could not check workspace access");
  return data === true;
}
async function all(sb: any, table: string, columns: string, configure: (q: any) => any = (q) => q) {
  const out: any[] = [];
  for (let offset = 0; ; ) {
    const { data, error, count } = await configure(
      sb.from(table).select(columns, { count: "exact" }),
    )
      .order("id")
      .range(offset, offset + 999);
    if (error) throw new Error("Could not load client profiles");
    out.push(...(data ?? []));
    if (!(data ?? []).length) return out;
    offset += (data ?? []).length;
    if (typeof count === "number" && offset >= count) return out;
  }
}
export async function loadClientWorkspace(
  ctx: Context,
  includeCounts = true,
  lean = false,
): Promise<ClientWorkspace> {
  await requireControl(ctx);
  const sb = await admin();
  const first = await Promise.all([
    all(
      sb,
      "startups",
      "id,startup_name,registered_name,registered_number,created_at,updated_at,run_by,client_profile_kind,client_profile_id,client_started_at,tenant_id,email,contact_number,sector,city,company_type,logo_url,buyer_company_reg,buyer_company_ref",
      (q) =>
        q.eq("run_by", "pitchsnack").is("buyer_company_reg", null).is("buyer_company_ref", null),
    ),
    all(
      sb,
      "investors",
      "id,investor_name,legal_name,registration_no,created_at,updated_at,client_profile_kind,client_profile_id,client_started_at,tenant_id,email,country,investor_type,logo_url",
      (q) => q.eq("run_by", "pitchsnack"),
    ),
    all(
      sb,
      "advisor_firms",
      "id,name,legal_name,registration_no,ref_no,status,created_at,updated_at,client_profile_kind,client_profile_id,client_started_at,email,contact_name,contact_position,phone,city,firm_type,logo_path",
      (q) => q.eq("run_by", "pitchsnack"),
    ),
    all(sb, "team_members", "id,name,role,work_email", (q) =>
      q.eq("workspace_key", "control").is("removed_at", null),
    ),
  ]);
  const [s, i, a, m] = first as [any[], any[], any[], any[]];
  const [h, b, l, p, u, w] = await Promise.all([
    s.length
      ? all(sb, "hidden_profiles", "id,startup_id,ref_no,approval_status,live", (q) =>
          q.in(
            "startup_id",
            s.map((r) => r.id),
          ),
        )
      : [],
    i.length
      ? all(sb, "buyer_profiles", "id,investor_id,ref_no,status,contact_number,people", (q) =>
          q.in(
            "investor_id",
            i.map((r) => r.id),
          ),
        )
      : [],
    sb
      .from("team_client_leads")
      .select("client_kind,client_id,member_id")
      .eq("workspace_key", "control"),
    sb.from("control_workspace_preferences").select("*").eq("user_id", ctx.userId).maybeSingle(),
    sb.from("users").select("email,account_role").eq("id", ctx.userId).single(),
    sb.from("workspace_context").select("active_tenant_id").eq("user_id", ctx.userId).maybeSingle(),
  ]);
  const workspace =
    w.data?.active_tenant_id && w.data.active_tenant_id !== "9df87a29-e8ef-4dbc-9c63-28410d45b985"
      ? w.data.active_tenant_id
      : null;
  const founders =
    !lean && s.length
      ? await all(sb, "startup_founders", "id,startup_id,full_name,position,created_at", (q) =>
          q.in(
            "startup_id",
            s.map((r) => r.id),
          ),
        )
      : [];
  const contactFor = (r: any, kind: ClientKind) =>
    kind === "seller"
      ? [...founders]
          .filter((x) => x.startup_id === r.id)
          .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""))[0]
      : kind === "buyer"
        ? b.find((x) => x.investor_id === r.id)?.people?.[0]
        : null;
  const project = (r: any, kind: ClientKind): ClientProfile => ({
    id: r.id,
    kind,
    name:
      (
        r.registered_name ||
        r.legal_name ||
        r.startup_name ||
        r.investor_name ||
        r.name ||
        ""
      ).trim() ||
      (kind === "seller"
        ? h.find((x: any) => x.startup_id === r.id)?.ref_no
        : kind === "buyer"
          ? b.find((x: any) => x.investor_id === r.id)?.ref_no
          : r.ref_no) ||
      "Not added",
    ref:
      kind === "seller"
        ? (h.find((x: any) => x.startup_id === r.id)?.ref_no ?? "")
        : kind === "buyer"
          ? (b.find((x: any) => x.investor_id === r.id)?.ref_no ?? "")
          : (r.ref_no ?? ""),
    rootKind: r.client_profile_kind ?? null,
    rootId: r.client_profile_id ?? null,
    since: r.client_started_at ?? null,
    live:
      kind === "seller"
        ? !!h.find((x: any) => x.startup_id === r.id)?.live ||
          h.find((x: any) => x.startup_id === r.id)?.approval_status === "live"
        : kind === "buyer"
          ? b.find((x: any) => x.investor_id === r.id)?.status === "live"
          : r.status === "live",
    updatedAt: r.updated_at,
    workspaceId: r.tenant_id ?? null,
    registration: r.registered_number ?? r.registration_no ?? null,
    email: r.email ?? null,
    contact: r.contact_name ?? contactFor(r, kind)?.full_name ?? contactFor(r, kind)?.name ?? null,
    phone:
      kind === "buyer"
        ? (b.find((x: any) => x.investor_id === r.id)?.contact_number ?? null)
        : (r.contact_number ?? r.phone ?? null),
    contactRole:
      r.contact_position ?? contactFor(r, kind)?.position ?? contactFor(r, kind)?.role ?? null,
    sector: r.sector ?? null,
    hq: r.city ?? r.country ?? null,
    type: r.company_type ?? r.investor_type ?? r.firm_type ?? null,
  });
  const profiles = [
    ...s.map((r: any) => project(r, "seller")),
    ...i.map((r: any) => project(r, "buyer")),
    ...a.map((r: any) => project(r, "advisor")),
  ];
  const roots = profiles.filter((p) => p.rootKind === p.kind && p.rootId === p.id);
  const logoPaths = new Map<string, string>();
  for (const root of roots) {
    const raw = (root.kind === "seller" ? s : root.kind === "buyer" ? i : a).find(
      (r: any) => r.id === root.id,
    );
    const path = raw?.logo_url ?? raw?.logo_path;
    if (path) logoPaths.set(profileKey(root.kind, root.id), path);
  }
  const { signPipelineLogos, pipelineLogoUrl } = await import("./pipeline-logo.server");
  const signed =
    !lean && logoPaths.size
      ? await signPipelineLogos(sb.storage.from("startup-media"), [...logoPaths.values()])
      : {};
  for (const root of roots)
    root.logoUrl = pipelineLogoUrl(logoPaths.get(profileKey(root.kind, root.id)) ?? null, signed);
  const workspaceNames: Record<string, string> = {};
  if (includeCounts) {
    const tenantIds = [
      ...new Set(roots.map((p) => p.workspaceId).filter((id): id is string => !!id)),
    ];
    if (tenantIds.length) {
      const names = await all(sb, "tenants", "id,tenant_name", (q) => q.in("id", tenantIds));
      for (const name of names) workspaceNames[name.id] = name.tenant_name;
    }
    const numbers = [...new Set(roots.map((p) => p.registration).filter((n): n is string => !!n))];
    const known = new Set<string>();
    for (let offset = 0; numbers.length; ) {
      const { data, error } = await sb
        .from("dbd_company_records")
        .select("registration_number")
        .in("registration_number", numbers)
        .order("registration_number")
        .range(offset, offset + 999);
      if (error) throw new Error("Could not load the company register check");
      if (!data?.length) break;
      for (const row of data) known.add(row.registration_number);
      offset += data.length;
    }
    for (const root of roots)
      root.registrationChecked = !!root.registration && known.has(root.registration);
  }
  const groups = buildClientGroups(
    profiles,
    (l.data ?? []).map((x: any) => ({
      kind: x.client_kind,
      id: x.client_id,
      memberId: x.member_id,
    })),
  );
  const isAdmin = u.data?.account_role === "admin";
  const matches = m.filter((x: any) => x.work_email.toLowerCase() === u.data?.email?.toLowerCase());
  const saved = p.data;
  // A request that names its own pick is answered for that pick or refused, never for the saved one.
  const pickRequest = await import("./control-pick.server");
  const requested = await pickRequest.requestedPick();
  const refuse = () => {
    throw new Error(PICK_REJECTED);
  };
  const choice: ClientChoice = requested
    ? { ...requested }
    : saved?.initialized
    ? {
        clientMode: saved.client_mode,
        clientKind: saved.client_kind,
        clientId: saved.client_id,
        memberMode: saved.member_mode,
        memberId: saved.member_id,
      }
    : {
        ...EMPTY_CHOICE,
        memberMode: isAdmin ? "everyone" : "member",
        memberId: matches.length === 1 ? matches[0].id : null,
      };
  if (choice.memberId && !m.some((x: any) => x.id === choice.memberId)) {
    if (requested) refuse();
    choice.memberId = null;
  }
  const visibleProfiles = profiles.filter(
    (x) => !workspace || x.kind === "advisor" || x.workspaceId === workspace,
  );
  const workspaceGroups = groups
    .filter((g) =>
      visibleProfiles.some((x) => x.rootKind === g.root.kind && x.rootId === g.root.id),
    )
    .map((g) => ({
      ...g,
      profiles: g.profiles.filter((x) =>
        visibleProfiles.some((p) => p.kind === x.kind && p.id === x.id),
      ),
    }));
  if (
    choice.clientMode === "client" &&
    !memberGroups(workspaceGroups, choice).some(
      (g) => g.root.id === choice.clientId && g.root.kind === choice.clientKind,
    )
  ) {
    if (requested) refuse();
    choice.clientMode = "all";
    choice.clientKind = null;
    choice.clientId = null;
  }
  if (!requested) await pickRequest.noteUsedPick(choice);
  const members = m.map((x: any) => ({
    id: x.id,
    name: x.name,
    role: x.role,
    email: x.work_email,
    count: workspaceGroups.filter((g) => g.leadId === x.id).length,
  }));
  if (includeCounts) {
    const { data: totals, error: countError } = await ctx.supabase.rpc("control_group_counts", {
      _sellers: visibleProfiles.filter((p) => p.kind === "seller").map((p) => p.id),
      _buyers: visibleProfiles.filter((p) => p.kind === "buyer").map((p) => p.id),
      _advisors: visibleProfiles.filter((p) => p.kind === "advisor").map((p) => p.id),
    });
    if (countError) throw new Error("Could not load client counts");
    const extra = await (
      await import("./control-client-message-counts.server")
    ).extraClientUnread(sb, ctx.userId, visibleProfiles);
    for (const group of workspaceGroups) {
      group.deals = Number(totals?.[group.key]?.deals ?? 0);
      group.unread = Number(totals?.[group.key]?.unread ?? 0) + (extra[group.key] ?? 0);
    }
  }
  return {
    workspaceNames,
    workspaceId: workspace,
    profiles: visibleProfiles,
    groups: workspaceGroups,
    members,
    choice,
    admin: isAdmin,
  };
}
export async function scopeControlProfiles(
  userId: string,
  kind: ClientKind,
  ids: string[],
): Promise<string[]> {
  if (!(await controlFor(userId))) return ids;
  const sb = await admin();
  const dto = await loadClientWorkspace({ userId, supabase: sb }, false, true);
  const eligible = new Set(
    selectedProfiles(dto.profiles, dto.groups, dto.choice)
      .filter((p) => p.kind === kind)
      .map((p) => p.id),
  );
  return ids.filter((id) => eligible.has(id));
}
export async function controlInventoryIds(
  userId: string,
  kind: ClientKind,
): Promise<string[] | null> {
  if (!(await controlFor(userId))) return null;
  const sb = await admin();
  const dto = await loadClientWorkspace({ userId, supabase: sb }, false, true);
  return selectedProfiles(dto.profiles, dto.groups, dto.choice)
    .filter((p) => p.kind === kind)
    .map((p) => p.id);
}
export async function projectPipelineClients(
  ctx: Context,
  rows: any[],
  side: "seller" | "buyer",
  prepared?: ClientWorkspace,
) {
  if (!(await controlFor(ctx.userId))) return rows;
  const dto = prepared ?? (await loadClientWorkspace(ctx, false));
  for (const r of rows) {
    const p = dto.profiles.find(
      (p) => p.kind === side && p.id === (side === "seller" ? r.startupId : r.ownClient?.id),
    );
    const g = p?.rootId
      ? dto.groups.find((g) => g.root.id === p.rootId && g.root.kind === p.rootKind)
      : null;
    if (g) {
      r.ownClient = { id: g.key, ref: g.root.ref, logoUrl: g.root.logoUrl ?? null };
      r.ownClientName = g.root.name;
    } else if (p) {
      r.ownClient = null;
    }
  }
  return rows;
}
export async function captureClientOrigin(
  ctx: Context,
  kind: ClientKind,
  id: string,
  token?: string,
) {
  if (!(await controlFor(ctx.userId))) return;
  const dto = await loadClientWorkspace(ctx);
  const sb = await admin();
  const { data: p } = await sb
    .from("control_workspace_preferences")
    .select("pending_origins,creation_mode")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  const held = token ? p?.pending_origins?.[token] : null;
  if (token && (!held || held.kind !== kind))
    throw new Error("The client opening choice is no longer valid");
  const origin = {
    ...(held ?? dto.choice),
    newClient: held?.newClient ?? false,
    kind,
    id,
    token: token ?? null,
  };
  const { error } = await sb.from("control_workspace_preferences").upsert({
    user_id: ctx.userId,
    pending_origins: { ...(p?.pending_origins ?? {}), [profileKey(kind, id)]: origin },
    creation_mode: "join",
  });
  if (error) throw new Error("Could not retain the client choice");
}
export async function finishClientOrigin(ctx: Context, kind: ClientKind, id: string) {
  if (!(await controlFor(ctx.userId))) return;
  const sb = await admin();
  const { data: p } = await sb
    .from("control_workspace_preferences")
    .select("pending_origins")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  const key = profileKey(kind, id);
  const o = p?.pending_origins?.[key];
  if (!o) return;
  if (o.newClient || o.clientMode === "client") {
    const { error } = await ctx.supabase.rpc("control_group_assign", {
      _kind: kind,
      _id: id,
      _new: !!o.newClient,
      _target_kind: o.newClient ? kind : o.clientKind,
      _target_id: o.newClient ? id : o.clientId,
    });
    if (error) throw new Error("Could not save the client grouping");
  }
  const dto = await loadClientWorkspace(ctx, false);
  const profile = dto.profiles.find((p) => p.kind === kind && p.id === id);
  const group = dto.groups.find(
    (g) =>
      g.root.id === (o.newClient ? id : o.clientId) &&
      g.root.kind === (o.newClient ? kind : o.clientKind),
  );
  const origins = { ...p.pending_origins };
  delete origins[key];
  if (o.token) delete origins[o.token];
  const values: any = { pending_origins: origins };
  if (o.newClient)
    Object.assign(values, {
      client_mode: "client",
      client_kind: kind,
      client_id: id,
      member_mode: "everyone",
      member_id: null,
      initialized: true,
    });
  const { error } = await sb
    .from("control_workspace_preferences")
    .update(values)
    .eq("user_id", ctx.userId);
  if (error) throw new Error("Could not save the client choice");
  return {
    newClient: !!o.newClient,
    profileName: profile?.name ?? "",
    clientName: group?.root.name ?? null,
  };
}

/** Resolve the original server-held workspace before creating anything. */
export async function creationWorkspace(
  ctx: Context,
  token: string | undefined,
  kind: ClientKind,
  requested: string | null,
): Promise<string | null> {
  if (!token) return requested;
  await requireControl(ctx);
  const sb = await admin();
  const { data, error } = await sb
    .from("control_workspace_preferences")
    .select("pending_origins")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  const held = data?.pending_origins?.[token];
  if (error || !held || held.kind !== kind)
    throw new Error("The client opening choice is no longer valid");
  return held.workspaceId ?? null;
}
