export type ClientKind = "seller" | "buyer" | "advisor";
export type ClientProfile = {
  id: string;
  kind: ClientKind;
  name: string;
  ref: string;
  rootKind: ClientKind | null;
  rootId: string | null;
  since: string | null;
  live: boolean;
  updatedAt: string;
  workspaceId: string | null;
  registration: string | null;
  registrationChecked?: boolean;
  email: string | null;
  contact: string | null;
  phone?: string | null;
  contactRole?: string | null;
  type?: string | null;
  logoUrl?: string | null;
  sector: string | null;
  hq: string | null;
};
export type ClientMember = { id: string; name: string; role: string; email: string; count: number };
export type ClientGroup = {
  key: string;
  root: ClientProfile;
  profiles: ClientProfile[];
  leadId: string | null;
  deals: number;
  unread: number;
};
export type ClientChoice = {
  clientMode: "all" | "none" | "client";
  clientKind: ClientKind | null;
  clientId: string | null;
  memberMode: "everyone" | "member";
  memberId: string | null;
};
export type ClientWorkspace = {
  workspaceId?: string | null;
  workspaceNames?: Record<string, string>;
  profiles: ClientProfile[];
  groups: ClientGroup[];
  members: ClientMember[];
  choice: ClientChoice;
  admin: boolean;
};
export const profileKey = (kind: ClientKind, id: string) => `${kind}:${id}`;
export const rootKey = (p: ClientProfile) =>
  p.rootKind && p.rootId ? profileKey(p.rootKind, p.rootId) : null;
export const isClientRoot = (p: ClientProfile) => p.rootKind === p.kind && p.rootId === p.id;
export function buildClientGroups(
  profiles: ClientProfile[],
  leads: { kind: ClientKind; id: string; memberId: string | null }[],
): ClientGroup[] {
  return profiles
    .filter(isClientRoot)
    .map((root) => ({
      key: profileKey(root.kind, root.id),
      root,
      profiles: profiles.filter((p) => rootKey(p) === profileKey(root.kind, root.id)),
      leadId: leads.find((l) => l.kind === root.kind && l.id === root.id)?.memberId ?? null,
      deals: 0,
      unread: 0,
    }))
    .sort((a, b) => a.root.name.localeCompare(b.root.name));
}
export function memberGroups(groups: ClientGroup[], choice: ClientChoice) {
  return choice.memberMode === "everyone"
    ? groups
    : groups.filter((g) => !!choice.memberId && g.leadId === choice.memberId);
}
export function selectedProfiles(
  profiles: ClientProfile[],
  groups: ClientGroup[],
  choice: ClientChoice,
) {
  const allowed = new Set(memberGroups(groups, choice).map((g) => g.key));
  return profiles.filter((p) => {
    const key = rootKey(p);
    if (choice.memberMode === "member" && (!key || !allowed.has(key))) return false;
    if (choice.clientMode === "none") return !key;
    if (choice.clientMode === "client")
      return (
        key ===
        (choice.clientKind && choice.clientId ? profileKey(choice.clientKind, choice.clientId) : "")
      );
    return true;
  });
}
export function companySections(
  profiles: ClientProfile[],
  groups: ClientGroup[],
  kind: ClientKind,
) {
  const mine = profiles.filter((p) => p.kind === kind),
    missing = mine.filter((p) => !rootKey(p));
  const many = groups
    .map((g) => ({ ...g, profiles: mine.filter((p) => rootKey(p) === g.key) }))
    .filter((g) => g.profiles.length >= 2);
  const other = mine.filter((p) => !!rootKey(p) && !many.some((g) => g.key === rootKey(p)));
  return { missing, many, other };
}
/** Businesses, investors and advisors in a set of profiles, for the Client box lines. */
export function kindCounts(profiles: ClientProfile[]) {
  const n = (kind: ClientKind) => profiles.filter((p) => p.kind === kind).length;
  return { seller: n("seller"), buyer: n("buyer"), advisor: n("advisor") };
}
/** Profiles that belong to no client: the Client box's "No client yet" line. */
export const unassignedProfiles = (profiles: ClientProfile[]) =>
  profiles.filter((p) => !rootKey(p));
export const EMPTY_CHOICE: ClientChoice = {
  clientMode: "all",
  clientKind: null,
  clientId: null,
  memberMode: "everyone",
  memberId: null,
};

/** Group edits never refetch authentication or unrelated settings. */
export const controlClientQueryAffected = (key: readonly unknown[]) =>
  typeof key[0] === "string" &&
  /^(control-|pipeline|messages|startups|hidden-profiles|buyer-|advisor-|investor|seller-|marketplace-contacts|team-contact|my-|review-alert)/.test(
    key[0],
  );
