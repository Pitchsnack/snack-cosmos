import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aumRange, ticketRange, type BuyerOrg, type BuyerProfile, type PublicBuyer } from "@/lib/buyer-profile";

/**
 * Buyer investor profile (My Company in the Buyer view). Private data lives in
 * buyer_profiles (+ the profile's investor_profile_verifications entry); the public record is
 * derived here and is the only shape ever sent to sellers.
 */

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

const BIRDS = ["Heron", "Kestrel", "Falcon", "Osprey", "Egret", "Ibis", "Harrier", "Merlin", "Swift", "Crane", "Tern", "Condor"];
function codeFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `Investor ${BIRDS[h % BIRDS.length]}`;
}

async function ensure(userId: string): Promise<BuyerProfile> {
  const sb = await admin();
  const { data } = await sb.from("buyer_profiles").select("*").eq("user_id", userId).eq("is_primary", true).maybeSingle();
  if (data) return data;
  const { data: made, error } = await sb.from("buyer_profiles").insert({ user_id: userId, code_name: "" }).select("*").single();
  if (error) throw new Error(error.message);
  return made;
}

export const getMyBuyerProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await admin();
    const profile = await ensure(context.userId);
    const invId = (profile as any).investor_id as string | null;
    const [{ data: bv }, { data: deals }, { data: inv }] = await Promise.all([
      (await import("./profile-verification.server")).verificationByUser(sb, context.userId, "company_name, buyer_type, website, registration_no, status, work_email").then((data: any) => ({ data })),
      sb.from("deal_pipelines").select("nda_approved_at, loi_sent_at").eq("buyer_user_id", context.userId),
      invId ? sb.from("investors").select("investor_name, investor_type, website_url, registration_no, ticket_band, preferred_stages, preferred_industries").eq("id", invId).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    // Firm details come from the linked Investors Directory row (single source); verification is only a fallback before linking.
    const org: BuyerOrg = {
      name: inv?.investor_name ?? bv?.company_name ?? null,
      type: inv ? inv.investor_type ?? null : bv?.buyer_type ?? null,
      website: inv ? inv.website_url ?? null : bv?.website ?? null,
      registrationNo: inv ? inv.registration_no ?? null : bv?.registration_no ?? null,
      verified: bv?.status === "verified",
      ndas: (deals ?? []).filter((d: any) => d.nda_approved_at).length,
      lois: (deals ?? []).filter((d: any) => d.loi_sent_at).length,
    };
    const mandate = inv ? { ticket_band: inv.ticket_band ?? null, investor_type: inv.investor_type ?? null, preferred_stages: inv.preferred_stages ?? [], preferred_industries: inv.preferred_industries ?? [] } : null;
    return { profile: { ...profile, mandate }, org };
  });

const Person = z.object({ name: z.string().max(120), role: z.string().max(120).default(""), email: z.string().max(200).default(""), phone: z.string().max(60).default("") });
const Holding = z.object({ name: z.string().max(160), note: z.string().max(200).default("") });
const txt = (n: number) => z.string().max(n).nullable().optional();
const Patch = z.object({
  headline: txt(140), description: txt(600), legal_name: txt(200), address: txt(1000), city: txt(120), country: txt(120),
  logo_url: txt(1000), private_description: txt(1000), aum_exact: txt(120), ticket_exact: txt(120),
  ticket_min: z.number().min(0).nullable().optional(), ticket_max: z.number().min(0).nullable().optional(), aum_value: z.number().min(0).nullable().optional(),
  track_record: txt(1000), decision_process: txt(1000), target_size: txt(200), geography: txt(300),
  sectors: z.array(z.string().max(60)).max(20).optional(), stages: z.array(z.string().max(60)).max(12).optional(),
  deal_types: z.array(z.string().max(60)).max(12).optional(),
  people: z.array(Person).max(20).optional(), portfolio: z.array(Holding).max(50).optional(),
});

export const saveMyBuyerProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Patch.parse(d))
  .handler(async ({ data, context }) => {
    await ensure(context.userId);
    const sb = await admin();
    const { error } = await sb.from("buyer_profiles").update({ ...data, updated_at: new Date().toISOString() }).eq("user_id", context.userId).eq("is_primary", true);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setBuyerListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ status: z.enum(["live", "paused"]), id: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { resolveBuyer } = await import("./buyer-investor.functions");
    const r = await resolveBuyer(context.userId, data.id);
    if (r.directory && r.extra) throw new Error("This profile isn't yours.");
    const p = r.p;
    if (data.status === "live") {
      const sb0 = await admin();
      const { data: inv } = r.investorId
        ? await sb0.from("investors").select("investor_name, investor_type, ticket_band, preferred_stages, preferred_industries, setup_done_at").eq("id", r.investorId).maybeSingle()
        : { data: null };
      const { showsStages } = await import("@/lib/investor-bands");
      const missing = [
        !inv?.setup_done_at && "finish setup",
        !inv?.investor_name?.trim() && "company name",
        !inv?.ticket_band && "average investment",
        !p.deal_types.length && "deal types",
        showsStages(inv?.investor_type) && !(inv?.preferred_stages ?? []).length && "stages",
        !(inv?.preferred_industries ?? []).length && "industries",
      ].filter(Boolean);
      if (missing.length) throw new Error(`Add ${missing.join(", ")} before publishing.`);
    }
    const sb = await admin();
    const now = new Date().toISOString();
    const { updateBuyerApprovalProfile } = await import("./buyer-approval-profile.server");
    const target = { p, investorId: r.investorId, extra: r.extra };
    const key = r.extra ? r.investorId : r.bpUser ?? context.userId;
    // Going live needs Admin approval: unapproved profiles are sent to Approvals instead.
    if (data.status === "live" && (p as any).approval_status !== "approved") {
      if ((p as any).approval_status === "in_review") return { ok: true, submitted: true };
      await updateBuyerApprovalProfile(sb, target, { approval_status: "in_review", submitted_at: now, decision_note: null, updated_at: now });
      const { captureIdentityBaseline } = await import("./identity-review.server");
      await captureIdentityBaseline(sb, "buyer", key);
      await sb.from("approval_events").insert({ item_type: "buyer_profile", item_id: key, subject_user_id: r.bpUser ?? context.userId, action: (p as any).approval_status === "draft" ? "submit" : "resubmit", actor_id: context.userId });
      return { ok: true, submitted: true };
    }
    const patch: Record<string, unknown> = { status: data.status, updated_at: now };
    if (data.status === "live" && !p.live_since) patch.live_since = now;
    await updateBuyerApprovalProfile(sb, target, patch);
    return { ok: true, submitted: false };
  });

export const withdrawBuyerProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await admin();
    const { data: p } = await sb.from("buyer_profiles").select("user_id, approval_status").eq("user_id", context.userId).eq("is_primary", true).maybeSingle();
    if (p?.approval_status !== "in_review") return { ok: true };
    await sb.from("buyer_profiles").update({ approval_status: "draft", submitted_at: null }).eq("user_id", p.user_id).eq("is_primary", true);
    await sb.from("approval_events").insert({ item_type: "buyer_profile", item_id: p.user_id, subject_user_id: context.userId, action: "withdraw", actor_id: context.userId });
    return { ok: true };
  });

/** Public record only — what sellers may see before approving the buyer's NDA. */
export function toPublic(p: BuyerProfile, bv: { company_name?: string | null; buyer_type?: string | null; status?: string | null } | null): PublicBuyer {
  return {
    id: p.investor_id ?? p.user_id,
    refNo: p.ref_no,
    codeName: bv?.buyer_type || "Investor",
    name: null, // never before an approved NDA
    type: bv?.buyer_type ?? null,
    city: p.city, country: p.country,
    headline: p.headline, description: p.description, descriptionTh: p.description_th,
    ticket: ticketRange(p.ticket_min, p.ticket_max),
    aum: aumRange(p.aum_value),
    sectors: p.sectors, stages: p.stages, dealTypes: p.deal_types,
    verified: bv?.status === "verified",
    proofOfFunds: !!p.pof_verified_at,
    status: p.status, liveSince: p.live_since,
  };
}

export const listPublicBuyers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const sb = await admin();
    // One-step approval: only verified AND approved profiles are public.
    const { data: rows } = await sb.from("buyer_profiles").select("*").eq("status", "live").eq("approval_status", "approved").order("live_since", { ascending: false }).limit(200);
    const invIds = (rows ?? []).map((r: any) => r.investor_id).filter(Boolean);
    const { data: bvs } = invIds.length
      ? await sb.from("investor_profile_verifications").select("user_id, investor_id, company_name, buyer_type, status").in("investor_id", invIds)
      : { data: [] };
    const byId = new Map((bvs ?? []).map((b: any) => [b.investor_id, b]));
    const { data: invs } = invIds.length
      ? await sb.from("investors").select("id, investor_type").in("id", invIds)
      : { data: [] };
    const typeById = new Map((invs ?? []).map((i: any) => [i.id, i.investor_type]));
    return (rows ?? []).map((r: any) => {
      const bv = (byId.get(r.investor_id) as any) ?? null;
      const t = r.investor_id ? typeById.get(r.investor_id) ?? null : bv?.buyer_type ?? null;
      return toPublic(r, { ...(bv ?? {}), buyer_type: t });
    }).filter((b: any) => b.verified);
  });
