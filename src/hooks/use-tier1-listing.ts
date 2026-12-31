import { useListingEligibility } from "@/components/eligibility/eligibility-ui";

/** Presentation only; callers opt out for seller previews and approved/private views. */
export function useTier1Listing(id: string, enabled = true) {
  const query = useListingEligibility(enabled);
  return enabled && query.data?.[id]?.on === true;
}
