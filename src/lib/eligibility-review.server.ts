/* eslint-disable @typescript-eslint/no-explicit-any -- rows from the untyped service client, as in the other server readers */
/**
 * Eligibility review by PitchSnack (server only). The three review tables have
 * no client policies, so every read and write goes through here after the
 * caller is checked. What each viewer receives is shaped here:
 *  - Control: everything.
 *  - The client (seller side): only a passed buyer's pill and note.
 *  - The buyer: their own status and question, never the note, the reviewer,
 *    the excluded terms or the real listing name.
 */
import {
  DEFAULT_CRITERIA,
  addBusinessDays,
  answerText,
  evaluateRules,
  ruleLabel,
  FUNDING,
  TAKEOVER,
  type BuyerFacts,
  type Contact,
  type Criteria,
  type EligibilityInfo,
  type ReviewStatus,
  type RuleCheck,
} from "./eligibility-review";

type Sb = any;
export async function admin(): Promise<Sb> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}
export async function isControl(sb: Sb, userId: string): Promise<boolean> {
  const { data } = await sb.rpc("is_control", { _user_id: userId });
  return data === true;
}
export async function requireControl(sb: Sb, userId: string) {
  if (!(await isControl(sb, userId))) throw new Error("Only PitchSnack can do this");
}

export function toCriteria(r: any): Criteria {
  if (!r) return { ...DEFAULT_CRITERIA };
  return {
    requireVerified: !!r.require_verified,
    buyerTypesOn: !!r.buyer_types_enabled,
    buyerTypes: r.buyer_types ?? [],
    minTicketOn: !!r.min_ticket_enabled,
    minTicketBand: r.min_ticket_band ?? null,
    geographyOn: !!r.geography_enabled,
    geographies: r.geographies ?? [],
    excludeOn: !!r.exclude_enabled,
    excludeTerms: r.exclude_terms ?? "",
    reviewerId: r.reviewer_member_id ?? null,
    answerDays: r.answer_days === 3 ? 3 : 5,
  };
}
export const clientKey = (kind: string, id: string) => `${kind}:${id}`;
/** A business's client: its client group, or the business itself when it has none. */
export function clientOf(s: {
  id: string;
  client_profile_kind?: string | null;
  client_profile_id?: string | null;
}) {
  return s.client_profile_kind && s.client_profile_id
    ? { kind: s.client_profile_kind, id: s.client_profile_id }
    : { kind: "seller", id: s.id };
}
export async function criteriaFor(sb: Sb, kind: string, id: string): Promise<Criteria> {
  const { data } = await sb
    .from("client_eligibility_criteria")
    .select("*")
    .eq("client_kind", kind)
    .eq("client_id", id)
    .maybeSingle();
  return toCriteria(data);
}
export async function clientName(
  sb: Sb,
  kind: string | null,
  id: string | null,
): Promise<string | null> {
  if (!kind || !id) return null;
  if (kind === "seller")
    return (
      (await sb.from("startups").select("startup_name").eq("id", id).maybeSingle()).data
        ?.startup_name ?? null
    );
  if (kind === "buyer")
    return (
      (await sb.from("investors").select("investor_name").eq("id", id).maybeSingle()).data
        ?.investor_name ?? null
    );
  return (
    (await sb.from("advisor_firms").select("name").eq("id", id).maybeSingle()).data?.name ?? null
  );
}
/** The reviewer: the one set in the criteria, else the client lead. */
export async function reviewerFor(
  sb: Sb,
  c: Criteria,
  kind: string,
  id: string,
): Promise<string | null> {
  if (c.reviewerId) return c.reviewerId;
  const { data } = await sb
    .from("team_client_leads")
    .select("member_id")
    .eq("client_kind", kind)
    .eq("client_id", id)
    .limit(1)
    .maybeSingle();
  return data?.member_id ?? null;
}

export type Listing = { hp: any; startup: any; on: boolean; client: { kind: string; id: string } };
export async function listingOf(sb: Sb, listingId: string): Promise<Listing | null> {
  const { data: hp } = await sb
    .from("hidden_profiles")
    .select("id, startup_id, ref_no, code_name, approval_status, live")
    .eq("id", listingId)
    .maybeSingle();
  if (!hp) return null;
  const { data: startup } = await sb
    .from("startups")
    .select(
      "id, startup_name, run_by, eligibility_review_enabled, client_profile_kind, client_profile_id",
    )
    .eq("id", hp.startup_id)
    .maybeSingle();
  if (!startup) return null;
  return {
    hp,
    startup,
    on: startup.eligibility_review_enabled === true && startup.run_by === "pitchsnack",
    client: clientOf(startup),
  };
}

export type Buyer = {
  investorId: string | null;
  name: string;
  type: string;
  ref: string | null;
  facts: BuyerFacts;
  dealTypes?: string[];
  contact: Contact;
};
/** The buyer's own profile facts the must-pass rules read, and their contact details. */
export async function buyerOf(sb: Sb, userId: string, investorId?: string | null): Promise<Buyer> {
  let bq = sb
    .from("buyer_profiles")
    .select("user_id, investor_id, ref_no, contact_number, people, sectors, legal_name, deal_types")
    .eq("user_id", userId);
  bq = investorId ? bq.eq("investor_id", investorId) : bq.order("is_primary", { ascending: false });
  const [{ data: bps }, { data: u }] = await Promise.all([
    bq.limit(1),
    sb.from("users").select("first_name, last_name, email").eq("id", userId).maybeSingle(),
  ]);
  const bp = (bps ?? [])[0] ?? null;
  const inv = investorId ?? bp?.investor_id ?? null;
  const { data: i } = inv
    ? await sb
        .from("investors")
        .select(
          "id, investor_name, legal_name, english_name, thai_name, firm_name, investor_type, acts_for_types, ticket_band, country, preferred_industries, investment_focus",
        )
        .eq("id", inv)
        .maybeSingle()
    : { data: null };
  let verified = false;
  if (inv) {
    const { data: ver } = await sb.rpc("investor_is_verified", { _ids: [inv] });
    verified = (ver as any[] | null)?.[0]?.verified === true;
  }
  if (!verified) {
    const { data: uv } = await sb
      .from("user_verifications")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    verified = !!uv;
  }
  const { typeName } = await import("./investor-bands");
  const person = Array.isArray(bp?.people) ? bp.people[0] : null;
  return {
    investorId: inv,
    name: i?.investor_name || i?.legal_name || bp?.legal_name || "Buyer",
    type: typeName(i?.investor_type, i?.acts_for_types),
    ref: bp?.ref_no ?? null,
    dealTypes: Array.isArray(bp?.deal_types) ? bp.deal_types : [],
    facts: {
      verified,
      type: i?.investor_type ?? null,
      actsFor: i?.acts_for_types ?? [],
      ticketBand: i?.ticket_band ?? null,
      country: i?.country ?? null,
      names: [
        i?.investor_name,
        i?.legal_name,
        i?.english_name,
        i?.thai_name,
        i?.firm_name,
        bp?.legal_name,
      ],
      sectors: [
        ...(i?.preferred_industries ?? []),
        ...(i?.investment_focus ?? []),
        ...(bp?.sectors ?? []),
      ],
    },
    contact: {
      name: [u?.first_name, u?.last_name].filter(Boolean).join(" ") || person?.name || "",
      role: person?.role ?? "",
      email: u?.email ?? person?.email ?? "",
      phone: bp?.contact_number ?? person?.phone ?? "",
    },
  };
}
export function checksFor(c: Criteria, b: Buyer): RuleCheck[] {
  return evaluateRules(c, b.facts);
}

const teamName = async (sb: Sb, id: string | null) =>
  id
    ? ((await sb.from("team_members").select("name").eq("id", id).maybeSingle()).data?.name ?? null)
    : null;

/** Everything Control reads about one expression of interest. */
export async function controlInfo(sb: Sb, r: any): Promise<EligibilityInfo> {
  const [{ data: hp }, { data: st }, buyer, c, reviewer, client] = await Promise.all([
    sb.from("hidden_profiles").select("ref_no").eq("id", r.hidden_profile_id).maybeSingle(),
    sb.from("startups").select("startup_name").eq("id", r.startup_id).maybeSingle(),
    buyerOf(sb, r.buyer_user_id, r.investor_id),
    criteriaFor(sb, r.client_kind ?? "seller", r.client_id ?? r.startup_id),
    teamName(sb, r.reviewer_member_id),
    clientName(sb, r.client_kind, r.client_id),
  ]);
  const other = r.alt_contact as Contact | null;
  return {
    id: r.id,
    ref: r.ref_no,
    status: r.status as ReviewStatus,
    sentAt: r.submitted_at,
    decidedAt: r.decided_at ?? null,
    control: {
      buyerName: buyer.name,
      buyerType: buyer.type,
      investorRef: buyer.ref,
      listingName: st?.startup_name ?? "Listing",
      listingRef: hp?.ref_no ?? null,
      clientName: client,
      dueAt: r.due_at,
      pausedAt: r.paused_at ?? null,
      days: r.answer_days ?? 5,
      checks: ((r.auto_checks ?? []) as RuleCheck[]).map((x) => ({
        label: ruleLabel(x.key, c),
        ok: x.ok,
      })),
      takeover: answerText(TAKEOVER, r.takeover),
      funding: answerText(FUNDING, r.funding),
      contact: other ?? buyer.contact,
      otherContact: !!other,
      question: r.question_text ?? null,
      note: r.client_note ?? null,
      reviewer,
      pipelineId: r.pipeline_id ?? null,
    },
  };
}
/** The buyer's own view: status and question only, with the hidden listing name. */
export async function buyerInfo(sb: Sb, r: any): Promise<EligibilityInfo> {
  const { data: hp } = await sb
    .from("hidden_profiles")
    .select("ref_no, code_name")
    .eq("id", r.hidden_profile_id)
    .maybeSingle();
  return {
    id: r.id,
    ref: r.ref_no,
    status: r.status as ReviewStatus,
    sentAt: r.submitted_at,
    decidedAt: r.decided_at ?? null,
    buyer: {
      question: r.status === "more_info" ? (r.question_text ?? null) : null,
      days: r.answer_days ?? 5,
      listingName: hp?.code_name || hp?.ref_no || "Listing",
      listingRef: hp?.ref_no ?? null,
    },
  };
}
/** The client's view of a passed buyer: the pill and the note, nothing else. */
export async function clientInfo(sb: Sb, r: any): Promise<EligibilityInfo> {
  return {
    id: r.id,
    ref: r.ref_no,
    status: "passed",
    sentAt: r.decided_at ?? r.submitted_at,
    decidedAt: r.decided_at ?? null,
    client: { note: r.client_note ?? null, reviewer: await teamName(sb, r.reviewer_member_id) },
  };
}

/** Startups whose eligibility reviews the caller may see as a seller-side viewer. */
async function sellerScope(sb: Sb, userId: string): Promise<string[]> {
  const { sellerStartupIdsFor } = await import("./control-clients.server");
  const { scopeStartupIds } = await import("./workspace-scope.server");
  return scopeStartupIds(userId, await sellerStartupIdsFor(sb, userId));
}

export type SellerSide = {
  control: boolean;
  open: EligibilityInfo[];
  byPipeline: Record<string, EligibilityInfo>;
};
/**
 * Seller side of NDA Invitations. Only Control receives pending and more-info
 * reviews; everyone else receives nothing but passed buyers, and declined
 * reviews are returned to no seller-side viewer at all.
 */
export async function sellerSide(userId: string): Promise<SellerSide> {
  const sb = await admin();
  const control = await isControl(sb, userId);
  const ids = await sellerScope(sb, userId);
  if (!ids.length) return { control, open: [], byPipeline: {} };
  const statuses = control ? ["pending", "more_info", "passed"] : ["passed"];
  const { data } = await sb
    .from("eligibility_reviews")
    .select("*")
    .in("startup_id", ids)
    .in("status", statuses)
    .order("submitted_at", { ascending: true });
  const open: EligibilityInfo[] = [];
  const byPipeline: Record<string, EligibilityInfo> = {};
  for (const r of (data ?? []) as any[]) {
    if (r.status === "passed") {
      if (r.pipeline_id)
        byPipeline[r.pipeline_id] = control ? await controlInfo(sb, r) : await clientInfo(sb, r);
    } else if (control) open.push(await controlInfo(sb, r));
  }
  return { control, open, byPipeline };
}
/** How many reviews wait for Control (never counted for anyone else). */
export async function waitingForControl(userId: string): Promise<number> {
  const sb = await admin();
  if (!(await isControl(sb, userId))) return 0;
  const ids = await sellerScope(sb, userId);
  if (!ids.length) return 0;
  const { count } = await sb
    .from("eligibility_reviews")
    .select("id", { count: "exact", head: true })
    .in("startup_id", ids)
    .eq("status", "pending");
  return count ?? 0;
}

export type BuyerSide = {
  rows: EligibilityInfo[];
  byPipeline: Record<string, EligibilityInfo>;
  listingIds: Record<string, string>;
};
/** The buyer's own expressions of interest. */
export async function buyerSide(userId: string): Promise<BuyerSide> {
  const sb = await admin();
  const { data } = await sb
    .from("eligibility_reviews")
    .select("*")
    .eq("buyer_user_id", userId)
    .order("submitted_at", { ascending: false });
  const rows: EligibilityInfo[] = [];
  const byPipeline: Record<string, EligibilityInfo> = {};
  const listingIds: Record<string, string> = {};
  for (const r of (data ?? []) as any[]) {
    const info = await buyerInfo(sb, r);
    listingIds[r.id] = r.hidden_profile_id;
    if (r.status === "passed" && r.pipeline_id) byPipeline[r.pipeline_id] = info;
    else rows.push(info);
  }
  return { rows, byPipeline, listingIds };
}

export { addBusinessDays };
