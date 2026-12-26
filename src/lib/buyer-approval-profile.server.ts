import { PROFILE_COLUMNS } from "./profile-columns";
/* eslint-disable @typescript-eslint/no-explicit-any -- service rows span the full generated buyer schema */
/**
 * One-step buyer approval storage. Every ordinary and Control-added profile is
 * a buyer_profiles row keyed by its own id and linked to one investor. The
 * caller must already have authorized access (or be Admin in review handlers).
 */
export type BuyerApprovalProfile = {
  p: any;
  investor: any;
  investorId: string;
  extra: boolean;
  /** Control-added profiles use investor_id; a buyer's primary profile uses user_id. */
  key: string;
  /** The person notified about the review. */
  subjectUserId: string;
};

function record(p: any, investor: any): BuyerApprovalProfile {
  const extra = p.is_primary === false;
  return {
    p,
    investor,
    investorId: p.investor_id,
    extra,
    key: extra ? p.investor_id : p.user_id,
    subjectUserId: p.user_id,
  };
}

export async function findBuyerApprovalProfile(
  sb: any,
  id: string,
): Promise<BuyerApprovalProfile | null> {
  // Control-added profiles retain their established investor-id approval key.
  const { data: byInvestor, error: investorLookupError } = await sb
    .from("buyer_profiles")
    .select(`*, investors(${PROFILE_COLUMNS.investors})`)
    .eq("investor_id", id)
    .maybeSingle();
  if (investorLookupError) throw new Error(investorLookupError.message);
  if (byInvestor) return record(byInvestor, byInvestor.investors);

  // Primary buyer profiles retain their user-id approval key.
  const { data: primary, error } = await sb
    .from("buyer_profiles")
    .select(`*, investors(${PROFILE_COLUMNS.investors})`)
    .eq("user_id", id)
    .eq("is_primary", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return primary ? record(primary, primary.investors) : null;
}

/** All Control-added profiles, optionally restricted to their current approval states. */
export async function listAdminExtraBuyerApprovals(sb: any, states?: string[]) {
  let query = sb.from("buyer_profiles").select(`*, investors(${PROFILE_COLUMNS.investors})`).eq("is_primary", false);
  if (states?.length) query = query.in("approval_status", states);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((p: any) => record(p, p.investors));
}

/** Update exactly one existing buyer profile; no row or account is created. */
export async function updateBuyerApprovalProfile(
  sb: any,
  profile: Pick<BuyerApprovalProfile, "p">,
  patch: Record<string, unknown>,
) {
  const { error } = await sb.from("buyer_profiles").update(patch).eq("id", profile.p.id);
  if (error) throw new Error(error.message);
}
