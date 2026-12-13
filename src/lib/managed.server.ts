/**
 * "Managed by PitchSnack": a company in the Control tenant that only Admin
 * accounts own. Worked out live from ownership, so a handover to a seller,
 * buyer or advisor account turns it off by itself. Only the boolean ever
 * leaves the server.
 */
type Sb = any;

let controlId: string | null | undefined;
export async function controlTenantId(sb: Sb): Promise<string | null> {
  if (controlId !== undefined) return controlId;
  const { data } = await sb.from("tenants").select("id").ilike("tenant_code", "control").maybeSingle();
  controlId = (data?.id as string | undefined) ?? null;
  return controlId;
}

/** Of these users, PitchSnack staff: Control members (is_control), never account_role alone. */
export async function adminUserIds(sb: Sb, userIds: (string | null | undefined)[]): Promise<Set<string>> {
  return (await import("./control-clients.server")).controlUserIds(sb, userIds);
}

/** Of these users, anyone whose own details must never reach a counterparty: Control staff or any Admin account. */
export async function maskedContactIds(sb: Sb, userIds: (string | null | undefined)[]): Promise<Set<string>> {
  const ids = [...new Set(userIds.filter(Boolean) as string[])];
  if (!ids.length) return new Set();
  const [staff, { data }] = await Promise.all([adminUserIds(sb, ids), sb.from("users").select("id, account_role").in("id", ids)]);
  for (const u of data ?? []) if (u.account_role === "admin") staff.add(u.id as string);
  return staff;
}

/** Businesses managed by PitchSnack: Admin's Ownership says Managed by PitchSnack (Control clients only). */
export async function managedStartupIds(sb: Sb, startupIds: string[]): Promise<Set<string>> {
  return (await import("./control-clients.server")).controlClientStartupIds(sb, startupIds);
}

/** Investor profiles managed by PitchSnack (Control clients only). */
export async function managedInvestorIds(sb: Sb, investorIds: string[]): Promise<Set<string>> {
  return (await import("./control-clients.server")).controlClientInvestorIds(sb, investorIds);
}

/** Firm profiles managed by PitchSnack: owned by an Admin account. */
export async function managedFirmIds(sb: Sb, firms: { id: string; owner_user_id?: string | null }[]): Promise<Set<string>> {
  const admins = await adminUserIds(sb, firms.map((f) => f.owner_user_id));
  return new Set(firms.filter((f) => f.owner_user_id && admins.has(f.owner_user_id)).map((f) => f.id));
}
