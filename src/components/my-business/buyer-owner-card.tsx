import { StandardInvestorCard } from "@/components/marketplace/standard-investor-card";
import { OwnerInvestorRow } from "@/components/marketplace/owner-list-rows";
import { useBuyerInvestor } from "@/components/my-business/buyer-private-view";
import { useManagedIds } from "@/hooks/use-managed-ids";
import { bandText, sortActsFor, typeName } from "@/lib/investor-bands";
import { buyerOwnerStatus } from "@/lib/owner-status";
import type { BuyerOrg, BuyerProfile } from "@/lib/buyer-profile";
import type { PublicInvestor } from "@/lib/investor-browse";
import type { Data } from "@/components/my-business/buyer-investor-edit";

type BuyerWithPublished = BuyerProfile & {
  approval_status?: string | null;
  published_listing_name?: string | null;
  published_headline?: string | null;
  published_headline_th?: string | null;
};

/** Owner preview of the same public DTO sellers receive, but from the latest authorised draft. */
export function buyerOwnerInvestor(p: BuyerProfile, org: BuyerOrg, d?: Data, managed = false): PublicInvestor {
  const iv = d?.investor;
  const bp = d?.buyer;
  const old = p as BuyerWithPublished;
  const relation = bp?.relation ?? null;
  const actsFor = relation === "agent" ? sortActsFor(iv?.acts_for_types ?? []) : [];
  const type = org.type ?? iv?.investor_type ?? null;
  const approval = bp?.approval_status ?? old.approval_status;
  const pendingEdits = p.status === "live" && (approval === "in_review" || approval === "changes_requested");
  const adminWant = bp?.published_headline || old.published_headline || null;
  const ownWant = bp?.suggested_headline || p.suggested_headline || null;
  const adminWantTh = bp?.published_headline_th || old.published_headline_th || null;
  const ownWantTh = bp?.suggested_headline_th || p.suggested_headline_th || null;
  const publishedHeadline = (pendingEdits ? ownWant || adminWant : adminWant || ownWant) || null;
  const publishedHeadlineTh = (pendingEdits ? ownWantTh || adminWantTh : adminWantTh || ownWantTh) || null;
  return {
    id: iv?.id ?? p.user_id,
    refNo: p.ref_no || bp?.ref_no || "",
    codeName: typeName(type, actsFor),
    publishedListingName: (pendingEdits ? bp?.suggested_listing_name || bp?.published_listing_name || old.published_listing_name : bp?.published_listing_name || old.published_listing_name || bp?.suggested_listing_name) || null,
    publishedHeadline,
    publishedHeadlineTh,
    name: null,
    type,
    city: p.city ?? iv?.city ?? null,
    country: p.country ?? iv?.country ?? null,
    description: p.description,
    descriptionTh: p.description_th,
    sectors: iv?.preferred_industries ?? p.sectors,
    stages: iv?.preferred_stages ?? p.stages,
    dealTypes: bp?.deal_types ?? p.deal_types,
    geography: p.geography || (iv?.investment_focus_raw ?? []).join(", ") || null,
    verified: org.verified,
    proofOfFunds: !!p.pof_verified_at,
    aumBand: iv?.aum_band ?? null,
    ticketBand: iv?.ticket_band ?? null,
    revBand: iv?.revenue_min_band ?? null,
    relation,
    actsFor,
    aumLabel: bandText(iv?.aum_band),
    ticketLabel: bandText(iv?.ticket_band),
    revLabel: bandText(iv?.revenue_min_band),
    managed,
  };
}

/** Exclusive view: the buyer's own saved identity, as a seller's watchlist shows it after an NDA. */
export function buyerOwnerPrivate(d: Data) {
  const iv = d.investor;
  return {
    investor_name: iv.investor_name, investor_type: iv.investor_type, acts_for_types: iv.acts_for_types, country: iv.country, city: iv.city,
    website_url: iv.website_url, linkedin_url: null, email: null, year_founded: iv.year_founded ?? null,
    aum: iv.aum, min_ticket_size: iv.min_ticket_size, max_ticket_size: iv.max_ticket_size, revenue_min_m: null, revenue_max_m: null,
    short_description: iv.short_description, long_description: null, private_description: d.buyer.private_description, private_description_th: d.buyer.private_description_th,
    keywords: iv.keywords ?? [], investment_focus: iv.investment_focus, preferred_stages: iv.preferred_stages, preferred_industries: iv.preferred_industries,
    logo_signed_url: iv.logo_signed_url, aum_band: iv.aum_band, ticket_band: iv.ticket_band, revenue_min_band: iv.revenue_min_band,
    people: [], media: iv.media.map((m) => ({ slot: m.slot, image_signed_url: m.url })), linked_startups: [],
  };
}

export function BuyerOwnerCard({ p, org, d, managed = false, selected, onClick, className, exclusive = false }: {
  p: BuyerProfile;
  org: BuyerOrg;
  d?: Data;
  managed?: boolean;
  selected?: boolean;
  onClick: () => void;
  className?: string;
  exclusive?: boolean;
}) {
  return <StandardInvestorCard i={buyerOwnerInvestor(p, org, d, managed)} privateData={exclusive && d ? buyerOwnerPrivate(d) : null} ownerStatus={buyerOwnerStatus({ ...p, approval_status: d?.buyer.approval_status ?? (p as BuyerWithPublished).approval_status }, !!(d?.investor as { setup_done_at?: string | null } | undefined)?.setup_done_at)}
    selected={selected} onClick={onClick} className={className} />;
}

export function BuyerOwnerListRow({ p, org, d, managed = false, onOpen }: {
  p: BuyerProfile;
  org: BuyerOrg;
  d?: Data;
  managed?: boolean;
  onOpen: () => void;
}) {
  return <OwnerInvestorRow i={buyerOwnerInvestor(p, org, d, managed)} name={d?.investor.investor_name || org.name} logo={d?.investor.logo_signed_url} status={buyerOwnerStatus({ ...p, approval_status: d?.buyer.approval_status ?? (p as BuyerWithPublished).approval_status }, !!(d?.investor as { setup_done_at?: string | null } | undefined)?.setup_done_at)} onOpen={onOpen} />;
}

/** Hook boundary shared by the primary buyer profile and Control's authorised extra profiles. */
export function BuyerOwnerCardData({ p, org, d, mode, selected = false, onClick, className, exclusive = false }: {
  p: BuyerProfile;
  org: BuyerOrg;
  d?: Data;
  mode: "grid" | "split" | "list";
  selected?: boolean;
  onClick: () => void;
  className?: string;
  exclusive?: boolean;
}) {
  const own = useBuyerInvestor();
  const data = d ?? own.data;
  const id = data?.investor.id;
  const managedIds = useManagedIds("investor", [id]);
  const managed = managedIds.has(id ?? "");
  return mode === "list"
    ? <BuyerOwnerListRow p={p} org={org} d={data} managed={managed} onOpen={onClick} />
    : <BuyerOwnerCard p={p} org={org} d={data} managed={managed} selected={selected} onClick={onClick} className={className} exclusive={exclusive} />;
}
