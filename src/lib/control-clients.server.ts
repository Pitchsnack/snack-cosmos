/* eslint-disable @typescript-eslint/no-explicit-any -- service-client rows are projected into ids */
/**
 * Control clients: a company or investor profile is a Control client only when
 * Admin's Ownership marks it Managed by PitchSnack (run_by = 'pitchsnack').
 * Hidden companies made for buyer reports never count. PitchSnack staff means
 * is_control, never account_role alone. A startup_ownership agent only acts for
 * Control clients; founder-run businesses belong to their startup_users.
 */
type Sb = any;

export function isControlClientStartup(
  row:
    | {
        run_by?: string | null;
        buyer_company_reg?: string | null;
        buyer_company_ref?: string | null;
      }
    | null
    | undefined,
) {
  return !!row && row.run_by === "pitchsnack" && !row.buyer_company_reg && !row.buyer_company_ref;
}
export function isControlClientInvestor(row: { run_by?: string | null } | null | undefined) {
  return !!row && row.run_by === "pitchsnack";
}

export async function controlClientStartupIds(
  sb: Sb,
  startupIds: (string | null | undefined)[],
): Promise<Set<string>> {
  const ids = [...new Set(startupIds.filter(Boolean) as string[])];
  if (!ids.length) return new Set();
  const { data } = await sb
    .from("startups")
    .select("id,run_by,buyer_company_reg,buyer_company_ref")
    .in("id", ids);
  return new Set((data ?? []).filter(isControlClientStartup).map((r: any) => r.id as string));
}

export async function controlClientInvestorIds(
  sb: Sb,
  investorIds: (string | null | undefined)[],
): Promise<Set<string>> {
  const ids = [...new Set(investorIds.filter(Boolean) as string[])];
  if (!ids.length) return new Set();
  const { data } = await sb.from("investors").select("id,run_by").in("id", ids);
  return new Set((data ?? []).filter(isControlClientInvestor).map((r: any) => r.id as string));
}

/** Of these users, the ones in Control (PitchSnack staff). */
export async function controlUserIds(
  sb: Sb,
  userIds: (string | null | undefined)[],
): Promise<Set<string>> {
  const ids = [...new Set(userIds.filter(Boolean) as string[])];
  const out = new Set<string>();
  await Promise.all(
    ids.map(async (id) => {
      const { data, error } = await sb.rpc("is_control", { _user_id: id });
      if (error) throw new Error("Could not verify the managed contact");
      if (data === true) out.add(id);
    }),
  );
  return out;
}

/** Businesses the user acts for as a seller: own memberships, plus ownership-agent rows only on Control clients. */
export async function sellerStartupIdsFor(sb: Sb, userId: string): Promise<string[]> {
  const [{ data: su }, { data: own }] = await Promise.all([
    sb.from("startup_users").select("startup_id").eq("user_id", userId),
    sb.from("startup_ownership").select("startup_id").eq("owning_agent_user_id", userId),
  ]);
  const ownIds = (own ?? []).map((r: any) => r.startup_id as string);
  const ctl = await controlClientStartupIds(sb, ownIds);
  return [
    ...new Set([
      ...(su ?? []).map((r: any) => r.startup_id as string),
      ...ownIds.filter((id: string) => ctl.has(id)),
    ]),
  ];
}

/** People who receive a business's NDA requests/alerts: its members; ownership agents only for Control clients. */
export async function sellerRecipientIds(sb: Sb, startupId: string): Promise<string[]> {
  const [{ data: su }, { data: own }, ctl] = await Promise.all([
    sb.from("startup_users").select("user_id").eq("startup_id", startupId),
    sb.from("startup_ownership").select("owning_agent_user_id").eq("startup_id", startupId),
    controlClientStartupIds(sb, [startupId]),
  ]);
  const agents = ctl.has(startupId) ? (own ?? []).map((o: any) => o.owning_agent_user_id) : [];
  return [
    ...new Set([...(su ?? []).map((x: any) => x.user_id), ...agents].filter(Boolean)),
  ] as string[];
}

/** Pure pick of the seller-side person a counterparty sees. */
export function pickSellerContact(input: {
  control: boolean;
  agent: string | null | undefined;
  members: { user_id: string; role?: string | null; created_at?: string | null }[];
  createdBy?: string | null;
}): string | null {
  if (input.control) return input.agent ?? input.createdBy ?? null;
  const sorted = [...input.members].sort((a, b) =>
    (a.created_at ?? "").localeCompare(b.created_at ?? ""),
  );
  const founder = sorted.find((m) => (m.role ?? "").toLowerCase() === "founder") ?? sorted[0];
  // No founder: the agent/creator (an admin) is masked to the team contact by callers.
  return founder?.user_id ?? input.agent ?? input.createdBy ?? null;
}

/** startup id → the person the other side of a deal sees. */
export async function sellerContactPeople(
  sb: Sb,
  startupIds: string[],
): Promise<Record<string, string | null>> {
  const ids = [...new Set(startupIds.filter(Boolean))];
  if (!ids.length) return {};
  const [{ data: sts }, { data: own }, { data: su }] = await Promise.all([
    sb
      .from("startups")
      .select("id,run_by,buyer_company_reg,buyer_company_ref,created_by")
      .in("id", ids),
    sb.from("startup_ownership").select("startup_id,owning_agent_user_id").in("startup_id", ids),
    sb.from("startup_users").select("startup_id,user_id,role,created_at").in("startup_id", ids),
  ]);
  const out: Record<string, string | null> = {};
  for (const s of sts ?? []) {
    out[s.id] = pickSellerContact({
      control: isControlClientStartup(s),
      agent: (own ?? []).find((o: any) => o.startup_id === s.id)?.owning_agent_user_id,
      members: (su ?? []).filter((m: any) => m.startup_id === s.id),
      createdBy: s.created_by,
    });
  }
  return out;
}
