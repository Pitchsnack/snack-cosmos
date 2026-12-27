import { PROFILE_COLUMNS } from "@/lib/profile-columns";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeSellerStep, laterKey, websiteFieldsAnswered, websiteDescriptionFieldsAnswered, founderContactComplete, sellerListingValid } from "./seller-wizard";
import { strengthRows } from './seller-strengths';
import { FounderStorySchema, composeFounderBio } from "./founder-story";
import type { SellerFounder } from "./seller-wizard";
import { needsSellerIdentityTour, sellerWordingChangedError } from './seller-listing-wording';
import { routeWizardTags, routeWizardText } from './bilingual-fields';
import { withAutomaticSellerListingText } from './seller-listing-text';
import { DescriptionStorySchema } from './description-story';

/** Read only completion readiness, through the setup's existing access gate. */
export const getSellerIdentityReadiness = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertCanSetup } = await import('./seller-setup.server');
    const sb = await admin();
    await assertCanSetup(sb, context.supabase, context.userId, data.id);
    const { data: row, error } = await sb.from('hidden_profiles').select('code_name,suggested_listing_name,headline,headline_th,description,description_th').eq('startup_id', data.id).maybeSingle();
    if (error) throw new Error(error.message);
    const { data: control, error: controlError } = await context.supabase.rpc('is_control', { _user_id: context.userId });
    if (controlError) throw new Error(controlError.message);
    return { missing: needsSellerIdentityTour(row, !!control) };
  });

/** Seller setup wizard on a real Draft business (read/write scoped to the caller's own business). */
async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export type SellerSetup = {
  identity: { lockedAt: string | null; name: string | null; reg: string | null; year: number | null };
  id: string; name: string; reg: string; web: string; year: string; city: string; rev: string | null; size: string | null;
  sector: string | null; pick: { type: string; kind?: string; own?: string } | null; licences: { category: string; name: string; number?: string | null }[]; iso: string[];
  role: "owner" | "family_owner" | "agent" | null; fromSignup: string[]; setupDoneAt: string | null; reached: string | null;
  addr: { street: string; unit: string; district: string; province: string; postal: string };
  tenantId: string;
  shortDescription: string; longDescription: string; productTags: string[]; marketTags: string[];
  shortDescriptionTh: string; longDescriptionTh: string; productTagsTh: string[]; marketTagsTh: string[];
  highlights: string[]; highlightsTh: string[];
  founders: SellerFounder[]; owner: { fullName: string; position: string };
  /** The profile's contact email and Contact number (About Company), shown under the first founder. */
  contact: { email: string; phone: string };
  /** The listing's answers (empty until the listing exists). */
  listing: { deal: string | null; stays: "yes" | "no" | null; months: number | null; price: number | null; name: string; headline: string; headlineTh: string; description: string; descriptionTh: string; descriptionStory: import('./description-story').DescriptionStory | null; descriptionStoryTh: import('./description-story').DescriptionStory | null; translations: import('./listing-text-translations').ListingTextTranslation[]; refNo: string; cover: string | null };
  registeredName: string;
  media: { logoPath: string | null; logoUrl: string | null; slots: { slot: number; path: string; url: string | null }[] };
};

const AddrInput = z.object({
  street: z.string().max(120), unit: z.string().max(120), district: z.string().max(80), province: z.string().max(80), postal: z.string().max(5),
});
type AddrT = z.infer<typeof AddrInput>;
function addrPatch(a: AddrT) {
  const tail = [a.province.trim(), a.postal.trim()].filter(Boolean).join(" ");
  const line = [a.unit.trim(), a.street.trim(), a.district.trim(), tail].filter(Boolean).join(", ");
  return {
    address_line1: a.street.trim() || null, address_line2: a.unit.trim() || null, address_city_district: a.district.trim() || null,
    address_province_state: a.province || null, postal_code: a.postal || null, business_address: line || null,
  };
}

const SetupFounder = z.object({
  id:z.string().uuid().optional(), full_name:z.string().max(255), position:z.string().max(255).nullable().optional(),
  email:z.string().max(200).optional(), phone:z.string().max(60).optional(),
  linkedin_url:z.string().max(2048).nullable().optional(), bio:z.string().max(5000).nullable().optional(),
  bio_story:FounderStorySchema.nullable().optional(), bio_th:z.string().max(5000).nullable().optional(),
  bio_story_th:FounderStorySchema.nullable().optional(), photo_url:z.string().max(2048).nullable().optional(),
});
const WebsiteInput = {
  shortDescription:z.string().max(500).optional(), longDescription:z.string().max(5000).optional(),
  productTags:z.array(z.string().min(1).max(50)).max(10).optional(), marketTags:z.array(z.string().min(1).max(50)).max(10).optional(),
  shortDescriptionTh:z.string().max(500).optional(), longDescriptionTh:z.string().max(5000).optional(),
  productTagsTh:z.array(z.string().min(1).max(50)).max(10).optional(), marketTagsTh:z.array(z.string().min(1).max(50)).max(10).optional(),
  founders:z.array(SetupFounder).max(20).optional(),
  highlights:z.array(z.string().trim().max(200)).max(4).optional(),
  highlightsTh:z.array(z.string().trim().max(200)).max(4).optional(),
};
async function saveWizardFounders(sb:any, id:string, userId:string, founders:z.infer<typeof SetupFounder>[]) {
  // Reuse Edit information's founder projection; never carry IDs between businesses.
  const {data:st,error:stError} = await sb.from("startups").select("tenant_id").eq("id",id).single();
  if(stError || !st) throw new Error(stError?.message ?? "Business unavailable");
  const {data:old,error:readError} = await sb.from("startup_founders").select("id,bio,bio_story,bio_th,bio_story_th").eq("startup_id",id).order("display_order");
  if(readError) throw new Error(readError.message);
  const ids = new Set((old ?? []).map((f:any) => f.id)); const keep = new Set<string>();
  for(const [i,f] of founders.entries()) {
    // Empty new cards are unsaved UI drafts; named founders use the existing private table.
    if(!f.full_name.trim()) continue;
    const patch:Record<string,unknown>={startup_id:id,tenant_id:st.tenant_id,full_name:f.full_name.trim(),position:f.position ?? null,linkedin_url:f.linkedin_url ?? null,
      photo_url:f.photo_url ?? null,display_order:i};
    const previous=old?.find((row:any)=>row.id===f.id) ?? (!f.id ? old?.[i] : null);
    const enText=f.bio_story?.mode === "lines" ? composeFounderBio(f.bio_story) : f.bio ?? null;
    const thText=f.bio_story_th?.mode === "lines" ? composeFounderBio(f.bio_story_th) : f.bio_th ?? null;
    const putStory=(target:"en"|"th",story:typeof f.bio_story|typeof f.bio_story_th,text:string|null)=>{
      const saved=story ? {...story,lang:target} : null;
      patch[target === "en" ? "bio" : "bio_th"]=saved?.mode === "lines" ? composeFounderBio(saved,target) : text;
      patch[target === "en" ? "bio_story" : "bio_story_th"]=saved;
    };
    if(enText !== (previous?.bio ?? null)) {
      const target=enText && /[\u0E00-\u0E7F]/.test(enText) ? "th" : "en";
      putStory(target,f.bio_story,enText);
    }
    if(thText !== (previous?.bio_th ?? null)) {
      const target=thText && !/[\u0E00-\u0E7F]/.test(thText) ? "en" : "th";
      putStory(target,f.bio_story_th,thText);
    }
    const existingId = f.id && ids.has(f.id) ? f.id : !f.id ? old?.[i]?.id : null;
    if(existingId) {const {error}=await sb.from("startup_founders").update(patch).eq("id",existingId).eq("startup_id",id);if(error) throw new Error(error.message);keep.add(existingId);}
    else {const {data:r,error}=await sb.from("startup_founders").insert(patch).select("id").single();if(error) throw new Error(error.message);if(r) keep.add(r.id);}
  }
  // The first founder's Email address and Phone are the profile's own contact email and Contact number (About Company).
  const lead = founders[0];
  if(lead && (lead.email !== undefined || lead.phone !== undefined)) {
    const c:Record<string,string|null> = {};
    if(lead.email !== undefined) c.email = lead.email.trim() || null;
    if(lead.phone !== undefined) c.contact_number = lead.phone.trim() || null;
    const {error} = await sb.from("startups").update(c).eq("id",id); if(error) throw new Error(error.message);
  }
  const remove=(old ?? []).map((f:any)=>f.id).filter((id:string)=>!keep.has(id));
  if(remove.length) {const {error}=await sb.from("startup_founders").delete().eq("startup_id",id).in("id",remove);if(error) throw new Error(error.message);}
}
function websitePatch(data:Record<string,unknown>,current:Record<string,unknown>={}) {
  const out:Record<string,unknown>={};
  const textPairs=[
    ["shortDescription","shortDescriptionTh","short_description","short_description_th"],
    ["longDescription","longDescriptionTh","long_description","long_description_th"],
  ] as const;
  for(const [enKey,thKey,enCol,thCol] of textPairs) {
    const routed=routeWizardText(
      {en:(current[enCol] as string|null|undefined) ?? null,th:(current[thCol] as string|null|undefined) ?? null},
      {en:data[enKey] as string|null|undefined,th:data[thKey] as string|null|undefined},
    );
    if(routed.en !== undefined) out[enCol]=routed.en;
    if(routed.th !== undefined) out[thCol]=routed.th;
  }
  const tagPairs=[["productTags","productTagsTh","product_tags","product_tags_th"],["marketTags","marketTagsTh","market_tags","market_tags_th"]] as const;
  for(const [enKey,thKey,enCol,thCol] of tagPairs) {
    const routed=routeWizardTags(
      {en:(current[enCol] as string[]|null|undefined) ?? [],th:(current[thCol] as string[]|null|undefined) ?? []},
      {en:data[enKey] as string[]|undefined,th:data[thKey] as string[]|undefined},
    );
    if(routed.en !== undefined) out[enCol]=routed.en;
    if(routed.th !== undefined) out[thCol]=routed.th;
  }
  return out;
}

const ListingInput = z.object({
  deal: z.enum(["Full acquisition", "Majority stake (above 51%)", "Minority stake (below 49%)"]).nullable(),
  stays: z.enum(["yes", "no"]).nullable(),
  months: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(9), z.literal(12), z.literal(18), z.literal(24)]).nullable(),
  price: z.number().int().positive().max(999_999_999_999).nullable(),
  /** Sent only once it passed the name checks. */
  name: z.string().trim().max(255).nullable(),
  headline: z.string().max(2000).optional(),
  headlineTh: z.string().max(2000).optional(),
  description: z.string().max(420).optional(),
  descriptionTh: z.string().max(420).optional(),
  descriptionStory: DescriptionStorySchema.nullable().optional(),
  descriptionStoryTh: DescriptionStorySchema.nullable().optional(),
  listingTextTranslations: z.array(z.object({ field: z.enum(['headline','description']), target: z.enum(['en','th']), source: z.string().max(420) })).max(4).optional(),
});

/** The listing questions save to the business's listing (made here if it isn't there yet), as the seller. */
async function saveListingAnswers(userSb: any, startupId: string, userId: string, l?: z.infer<typeof ListingInput>, strengths?: {highlights?:string[];highlightsTh?:string[]}) {
  const { data: cur, error: readError } = await userSb.from("hidden_profiles").select("id,code_name,suggested_listing_name,headline,headline_th,description,description_th,description_story,description_story_th,listing_text_translations,highlights,highlights_th,highlight_translations").eq("startup_id", startupId).maybeSingle();
  if(readError) throw new Error(readError.message);
  const patch: Record<string, unknown> = l ? {
    deal_type: l.deal, owner_stays: l.stays, handover_months: l.stays === "yes" ? l.months ?? 6 : null,
    asking_price_thb: l.price, updated_by: userId, identity_notice_count: 0,
  } : {updated_by:userId, identity_notice_count: 0};
  if (l) {
    const { data: control, error: controlError } = await userSb.rpc('is_control', { _user_id: userId });
    if (controlError) throw new Error(controlError.message);
    const nameField = control ? 'code_name' : 'suggested_listing_name';
    // Older callers send name:null and no identity twins: keep their saved wording untouched.
    if (l.name !== null) patch[nameField] = l.name;
    const headline=routeWizardText(
      {en:cur?.headline ?? null,th:cur?.headline_th ?? null},
      {en:l.headline === undefined ? undefined : l.headline.trim(),th:l.headlineTh === undefined ? undefined : l.headlineTh.trim()},
    );
    const description=routeWizardText(
      {en:cur?.description ?? null,th:cur?.description_th ?? null},
      {en:l.description === undefined ? undefined : l.description.trim(),th:l.descriptionTh === undefined ? undefined : l.descriptionTh.trim()},
    );
    const { resolveSellerListingTextSave } = await import('./seller-listing-save.server');
    const texts = await resolveSellerListingTextSave(cur, {
      headline: headline.en, headlineTh: headline.th, description: description.en, descriptionTh: description.th,
      descriptionStory: l.descriptionStory, descriptionStoryTh: l.descriptionStoryTh,
    });
    patch.headline = texts.headline;
    patch.headline_th = texts.headlineTh;
    patch.description = texts.description;
    patch.description_th = texts.descriptionTh;
    if (texts.stories) {
      patch.description_story = texts.stories.en;
      patch.description_story_th = texts.stories.th;
    }
    patch.listing_text_translations = texts.translations;
    for (const [field, kind] of [[nameField, 'name'], ['headline', 'headline'], ['headline_th', 'headline']] as const) {
      if (patch[field] === undefined) continue;
      const error = sellerWordingChangedError(patch[field] as string | null, cur?.[field], kind);
      if (error) throw new Error(error);
    }
  }
  if (strengths?.highlights !== undefined || strengths?.highlightsTh !== undefined) {
    const { planHighlightSave } = await import("./highlight-translations");
    const { resolveHighlightPlan } = await import("./highlight-translations.server");
    const resolved = await resolveHighlightPlan(planHighlightSave(
      { en: cur?.highlights, th: cur?.highlights_th, translations: cur?.highlight_translations },
      { en: strengths.highlights, th: strengths.highlightsTh },
    ));
    patch.highlights = resolved.en;
    patch.highlights_th = resolved.th;
    patch.highlight_translations = resolved.translations;
  }
  if (!cur) {
    const { data: st, error: startupError } = await userSb.from("startups").select("tenant_id, city").eq("id", startupId).single();
    if(startupError || !st) throw new Error(startupError?.message ?? 'Business unavailable');
    const { error } = await userSb.from("hidden_profiles").insert({
      startup_id: startupId, tenant_id: st.tenant_id, region: st.city ?? null, open_to: ["Private equity", "Family office", "Corporate"], nda_approver: "admin",
      created_by: userId, ...patch,
    });
    if (error) throw new Error(/code_name/.test(error.message) ? "NAME_TAKEN: That listing name is already used by another listing" : error.message);
    return;
  }
  const { error } = await userSb.from("hidden_profiles").update(patch).eq("startup_id", startupId);
  if (error) throw new Error(/code_name/.test(error.message) ? "NAME_TAKEN: That listing name is already used by another listing" : error.message);
}

export const getSellerSetup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<SellerSetup> => {
    const { assertCanSetup } = await import("./seller-setup.server");
    const sb = await admin();
    await assertCanSetup(sb, context.supabase, context.userId, data.id);
    const [{ data: s }, { data: o }, { data: hp }, { data: med }, {data:founders}] = await Promise.all([
      sb.from("startups").select(PROFILE_COLUMNS.startups).eq("id", data.id).single(),
      sb.from("startup_ownership").select("seller_relation").eq("startup_id", data.id).maybeSingle(),
      sb.from("hidden_profiles").select("deal_type, owner_stays, handover_months, asking_price, asking_price_thb, code_name, suggested_listing_name, headline, headline_th, description, description_th, description_story, description_story_th, listing_text_translations, ref_no, cover_art, highlights, highlights_th").eq("startup_id", data.id).maybeSingle(),
      sb.from("startup_media").select("slot, image_url").eq("startup_id", data.id).order("slot"),
      sb.from("startup_founders").select("id,full_name,position,linkedin_url,bio,bio_story,bio_th,bio_story_th,photo_url").eq("startup_id",data.id).order("display_order"),
    ]);
    if (!s) throw new Error("Business unavailable");
    const { data: control, error: controlError } = await context.supabase.rpc('is_control', { _user_id: context.userId });
    if (controlError) throw new Error(controlError.message);
    const [{data:ownerRow},{data:ownerProfile}] = await Promise.all([sb.from("users").select("first_name,last_name").eq("id",s.created_by ?? context.userId).maybeSingle(),sb.from("user_profiles").select("title").eq("user_id",s.created_by ?? context.userId).maybeSingle()]);
    const paths = [s.logo_url, ...(med ?? []).map((m: any) => m.image_url)].filter((x: any): x is string => !!x && !/^https?:/.test(x));
    const signed = new Map<string, string>();
    if (paths.length) {
      const { data: su } = await sb.storage.from("startup-media").createSignedUrls(paths, 3600);
      for (const x of su ?? []) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl);
    }
    const { thbOf } = await import("./asking-price");
    const DEALS = ["Full acquisition", "Majority stake (above 51%)", "Minority stake (below 49%)"];
    return {
      id: s.id, name: s.startup_name ?? "", reg: s.registered_number ?? "", web: s.website_url ?? "",
      registeredName: s.registered_name ?? '',
      year: s.year_founded ? String(s.year_founded) : "", city: s.city ?? "", rev: s.last_year_revenue ?? null,
      size: s.company_size ?? null, sector: s.sector ?? null, pick: (s.sector_pick ?? null) as { type: string; kind?: string; own?: string } | null, licences: s.regulatory_licenses ?? [], iso: s.iso_standards ?? [],
      addr: { street: s.address_line1 ?? "", unit: s.address_line2 ?? "", district: s.address_city_district ?? "", province: s.address_province_state ?? s.city ?? "", postal: s.postal_code ?? "" },
      role: o?.seller_relation ?? null, fromSignup: s.setup_from_signup ?? [], setupDoneAt: s.setup_done_at ?? null, reached: normalizeSellerStep(s.setup_reached),
      tenantId: s.tenant_id,
      identity: { lockedAt: (s.reg_locked_at ?? null) as string | null, name: s.startup_name ?? null, reg: s.registered_number ?? null, year: s.year_founded ?? null },
      shortDescription:s.short_description ?? "",longDescription:s.long_description ?? "",productTags:s.product_tags ?? [],marketTags:s.market_tags ?? [],
      shortDescriptionTh:s.short_description_th ?? "",longDescriptionTh:s.long_description_th ?? "",productTagsTh:s.product_tags_th ?? [],marketTagsTh:s.market_tags_th ?? [],
      highlights:strengthRows(hp?.highlights),highlightsTh:strengthRows(hp?.highlights_th),
      founders:(founders ?? []).map((f:any,i:number) => ({ ...f, email: i === 0 ? s.email ?? "" : "", phone: i === 0 ? s.contact_number ?? "" : "" })),contact:{email:s.email ?? "",phone:s.contact_number ?? ""},owner:{fullName:[ownerRow?.first_name,ownerRow?.last_name].filter(Boolean).join(" "),position:ownerProfile?.title ?? ""},
      listing: {
        deal: DEALS.includes(hp?.deal_type) ? hp.deal_type : null, stays: hp?.owner_stays ?? null, months: hp?.handover_months ?? null,
        price: thbOf(hp), name: (control ? hp?.code_name : hp?.suggested_listing_name) ?? '',
        headline: hp?.headline ?? '', headlineTh: hp?.headline_th ?? '', description: hp?.description ?? '', descriptionTh: hp?.description_th ?? '',
        descriptionStory: hp?.description_story ?? null, descriptionStoryTh: hp?.description_story_th ?? null,
        translations: hp?.listing_text_translations ?? [], refNo: hp?.ref_no ?? '', cover: hp?.cover_art ?? null,
      },
      media: {
        logoPath: s.logo_url ?? null, logoUrl: s.logo_url ? signed.get(s.logo_url) ?? (/^https?:/.test(s.logo_url) ? s.logo_url : null) : null,
        slots: (med ?? []).map((m: any) => ({ slot: m.slot, path: m.image_url, url: signed.get(m.image_url) ?? null })),
      },
    };
  });

export const saveSellerSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: z.string().uuid(),
    ...WebsiteInput,
    role: z.enum(["owner", "family_owner", "agent"]).nullable(),
    name: z.string().max(255), reg: z.string().max(13), web: z.string().max(2048), year: z.string().max(4),
    city: z.string().max(100), rev: z.string().max(60).nullable(), size: z.string().max(30).nullable(), sector: z.string().max(100).nullable(),
    pick: z.object({ type: z.string().max(30), kind: z.string().max(30).optional(), own: z.string().trim().max(40).optional() }).nullable().optional(),
    licences: z.array(z.object({ category: z.string().max(40), name: z.string().max(160), number: z.string().max(120).nullable().optional() })).max(50),
    iso: z.array(z.string().max(80)).max(20),
    addr: AddrInput.optional(),
    done: z.boolean().optional(),
    prepareListing: z.boolean().optional(),
    reached: z.enum(["role", "name", "web", "year", "rev", "size", "sector", "lic", "photos", "deal", "handover", "price", "founded", "founder", "listing", "review"]).nullable().optional(),
    listing: ListingInput.optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertCanSetup } = await import("./seller-setup.server");
    const sb = await admin();
    await assertCanSetup(sb, context.supabase, context.userId, data.id);
    const y = /^\d{4}$/.test(data.year) ? Number(data.year) : null;
    const { data: currentTexts, error: currentTextsError } = await sb.from("startups").select("short_description,short_description_th,long_description,long_description_th,product_tags,product_tags_th,market_tags,market_tags_th,sector_pick").eq("id", data.id).single();
    if (currentTextsError) throw new Error(currentTextsError.message);
    const patch: Record<string, unknown> = {
      ...websitePatch(data,currentTexts),
      registered_number: data.reg || null, website_url: data.web.trim() || null, year_founded: y,
      city: data.city || null, headquarters: "Thailand", last_year_revenue: data.rev, company_size: data.size, sector: data.sector, sector_pick: data.pick ?? null,
      regulatory_licenses: data.licences, iso_standards: data.iso, updated_by: context.userId, updated_at: new Date().toISOString(),
    };
    if (data.pick !== undefined) {
      // Keep the Sector answer's two tags first; a changed answer swaps them, other tags stay.
      const { answerTagPatch } = await import("./sector-answer");
      const cur = currentTexts as Record<string, unknown>;
      const list = (k: string) => (Array.isArray(patch[k]) ? patch[k] : Array.isArray(cur[k]) ? cur[k] : []) as string[];
      Object.assign(patch, answerTagPatch({ sector_pick: cur.sector_pick, product_tags: list("product_tags"), product_tags_th: list("product_tags_th"), market_tags: list("market_tags"), market_tags_th: list("market_tags_th") }, data.pick));
    }
    {
      // Every English tag gets its Thai twin on save (typed Thai twins stay).
      const cur = currentTexts as Record<string, unknown>;
      const v = (k: string) => (patch[k] !== undefined ? patch[k] : cur[k]) as never;
      const { tagTwinPatch } = await import("./tag-twins.server");
      Object.assign(patch, await tagTwinPatch(
        { sector_pick: v("sector_pick"), product_tags: v("product_tags"), product_tags_th: v("product_tags_th"), market_tags: v("market_tags"), market_tags_th: v("market_tags_th") },
        cur as never,
      ));
    }
    if (data.addr) { Object.assign(patch, addrPatch(data.addr)); if (data.addr.province) patch.city = data.addr.province; }
    if (data.name.trim()) patch.startup_name = data.name.trim();
    if (data.done) patch.setup_done_at = new Date().toISOString();
    if (data.done && (!websiteFieldsAnswered(data as never) || !founderContactComplete(data.founders?.[0]))) throw new Error("Complete your business descriptions, product tags, three key business strengths and founder name, valid email address and phone number before finishing.");
    if (data.done) {
      const { data: existing, error: existingError } = await sb.from('startups').select('setup_done_at,registered_name').eq('id', data.id).single();
      if (existingError) throw new Error(existingError.message);
      // Existing completed businesses retain their registration guard and after-wizard flow.
      const listingCheck = withAutomaticSellerListingText({
        name: data.name, registeredName: existing?.registered_name, web: data.web, city: data.city, year: data.year, size: data.size, rev: data.rev, sector: data.sector,
        productTags: data.productTags, marketTags: data.marketTags, productTagsTh: data.productTagsTh, marketTagsTh: data.marketTagsTh, licences: data.licences, iso: data.iso, pick: data.pick,
        listingName: data.listing?.name ?? '', headline: data.listing?.headline, headlineTh: data.listing?.headlineTh, description: data.listing?.description, descriptionTh: data.listing?.descriptionTh,
        stays: data.listing?.stays, months: data.listing?.months,
      });
      if (!existing?.setup_done_at && !sellerListingValid({ ...listingCheck, nameOk: true })) throw new Error('Complete Listing name, Headline and Description within their limits before finishing.');
    }
    if (data.reached) {
      const { data: cur } = await sb.from("startups").select("setup_reached").eq("id", data.id).single();
      const key=laterKey(cur?.setup_reached,data.reached);
      if(key && key !== cur?.setup_reached) patch.setup_reached=key;
    }
    if (data.listing || data.highlights !== undefined || data.highlightsTh !== undefined) await saveListingAnswers(context.supabase, data.id, context.userId, data.listing, data);
    const lock = await (await import("./identity-lock.server")).guardLockedIdentity(sb, "startups", data.id, patch, context.userId);
    const { error } = await sb.from("startups").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    if(data.founders) await saveWizardFounders(sb,data.id,context.userId,data.founders);
    await lock.finish();
    if (data.role) await sb.from("startup_ownership").update({ seller_relation: data.role }).eq("startup_id", data.id);
    let automaticListing: Awaited<ReturnType<typeof import('./seller-listing-text.server').ensureAutomaticSellerListing>> = null;
    if (data.prepareListing || data.done) {
      const { data: control, error: controlError } = await context.supabase.rpc('is_control', { _user_id: context.userId });
      if (controlError) throw new Error(controlError.message);
      const { ensureAutomaticSellerListing } = await import('./seller-listing-text.server');
      automaticListing = await ensureAutomaticSellerListing(context.supabase, data.id, !!control, context.userId);
    }
    return { ok: true, listing: automaticListing ? {
      name: automaticListing.name, headline: automaticListing.headline, headlineTh: automaticListing.headlineTh,
      description: automaticListing.description, descriptionTh: automaticListing.descriptionTh,
      descriptionStory: automaticListing.descriptionStory, descriptionStoryTh: automaticListing.descriptionStoryTh,
      translations: automaticListing.translations,
    } : undefined };
  });

/** + Add My Business for a seller account: makes the business from the wizard's answers. */
export const createMyBusiness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    ...WebsiteInput,
    role: z.enum(["owner", "family_owner", "agent"]).nullable(),
    name: z.string().trim().min(1).max(255), reg: z.string().max(13), web: z.string().max(2048), year: z.string().max(4),
    city: z.string().max(100), rev: z.string().max(60).nullable(), size: z.string().max(30).nullable(), sector: z.string().max(100).nullable(),
    pick: z.object({ type: z.string().max(30), kind: z.string().max(30).optional(), own: z.string().trim().max(40).optional() }).nullable().optional(),
    licences: z.array(z.object({ category: z.string().max(40), name: z.string().max(160), number: z.string().max(120).nullable().optional() })).max(50),
    iso: z.array(z.string().max(80)).max(20),
    addr: AddrInput.optional(),
    listing: ListingInput.optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { createSellerBusiness, sellerTenant } = await import("./seller-setup.server");
    const sb = await admin();
    if (!(await sellerTenant(sb, context.userId))) throw new Error("Only seller accounts can add a business here.");
    const listingCheck = withAutomaticSellerListingText({
      name: data.name, web: data.web, city: data.city, year: data.year, size: data.size, rev: data.rev, sector: data.sector,
      productTags: data.productTags, marketTags: data.marketTags, productTagsTh: data.productTagsTh, marketTagsTh: data.marketTagsTh, licences: data.licences, iso: data.iso, pick: data.pick,
      listingName: data.listing?.name ?? '', headline: data.listing?.headline, headlineTh: data.listing?.headlineTh, description: data.listing?.description, descriptionTh: data.listing?.descriptionTh,
        stays: data.listing?.stays, months: data.listing?.months,
    });
    if (!sellerListingValid({ ...listingCheck, nameOk: true })) throw new Error('Complete Listing name, Headline and Description before finishing.');
    const id = await createSellerBusiness(sb, context.userId, {
      name: data.name, relation: data.role, website: data.web.trim() || null, year: /^\d{4}$/.test(data.year) ? Number(data.year) : null,
      size: data.size, regNo: data.reg || null, city: data.city || null, revenue: data.rev, sector: data.sector,
      licences: data.licences, iso: data.iso, setupDone: true,
    });
    if (data.addr) await sb.from("startups").update({ ...addrPatch(data.addr), ...(data.addr.province ? { city: data.addr.province } : {}) }).eq("id", id);
    // The Sector answer is saved with its two tags first in the four tag lists.
    const { answerTagPatch } = await import("./sector-answer");
    const web = websitePatch(data) as Record<string, unknown>;
    const tagRow = { sector_pick: null, product_tags: (web.product_tags as string[]) ?? [], product_tags_th: (web.product_tags_th as string[]) ?? [], market_tags: (web.market_tags as string[]) ?? [], market_tags_th: (web.market_tags_th as string[]) ?? [] };
    const {error:websiteError}=await sb.from('startups').update({ ...web, sector_pick: data.pick ?? null, ...(data.pick ? answerTagPatch(tagRow, data.pick) : {}) }).eq('id',id);
    if(websiteError) throw new Error(websiteError.message);
    if(data.founders) await saveWizardFounders(sb,id,context.userId,data.founders);
    if (data.listing || data.highlights !== undefined || data.highlightsTh !== undefined) await saveListingAnswers(context.supabase, id, context.userId, data.listing, data);
    const { data: control, error: controlError } = await context.supabase.rpc('is_control', { _user_id: context.userId });
    if (controlError) throw new Error(controlError.message);
    const { ensureAutomaticSellerListing } = await import('./seller-listing-text.server');
    await ensureAutomaticSellerListing(context.supabase, id, !!control, context.userId);
    return { id };
  });

/** Sellers who signed up before Drafts were made at sign-up: make it now from their answers. */
export const ensureMySellerDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { ensureSellerDraftFromSignup } = await import("./seller-setup.server");
    const sb = await admin();
    const { data: a } = await sb.from("signup_answers").select("*").eq("user_id", context.userId).maybeSingle();
    if (!a || a.role !== "seller" || !a.done_at) return { id: null as string | null };
    return { id: await ensureSellerDraftFromSignup(sb, context.userId, a) };
  });

/** Auto-fill after the seller wizard: writes what the website reader found into empty fields only, then the Public headline. */
export const applySellerEnrich = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: z.string().uuid(),
    r: z.object({
      registeredName: z.string().max(255).optional().nullable(), yearFounded: z.number().int().min(1800).max(2100).optional().nullable(),
      email: z.string().max(255).optional().nullable(), city: z.string().max(100).optional().nullable(), linkedinUrl: z.string().max(2048).optional().nullable(),
      shortDescription: z.string().max(600).optional().nullable(), longDescription: z.string().max(3000).optional().nullable(),
      productTags: z.array(z.string().max(80)).max(10).optional().nullable(), marketTags: z.array(z.string().max(80)).max(10).optional().nullable(),
      isoStandards: z.array(z.string().max(80)).max(20).optional().nullable(),
      regulatoryLicenses: z.array(z.object({ category: z.string().max(40), name: z.string().max(160) })).max(20).optional().nullable(),
      founders: z.array(z.object({ full_name: z.string().max(160), position: z.string().max(160).optional().nullable(), linkedin_url: z.string().max(2048).optional().nullable() })).max(10).optional().nullable(),
    }),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertCanSetup } = await import("./seller-setup.server");
    const sb = await admin();
    await assertCanSetup(sb, context.supabase, context.userId, data.id);
    const { data: s } = await sb.from("startups").select(PROFILE_COLUMNS.startups).eq("id", data.id).single();
    const r = data.r;
    const empty = (v: unknown) => v == null || (typeof v === "string" ? !v.trim() : Array.isArray(v) ? v.length === 0 : false);
    const patch: Record<string, unknown> = {};
    const put = (col: string, v: unknown) => { if (!empty(v) && empty(s[col])) patch[col] = v; };
    put("registered_name", r.registeredName?.trim()); put("year_founded", r.yearFounded); put("email", r.email?.trim());
    put("city", r.city?.trim()); put("linkedin_url", r.linkedinUrl?.trim());
    const websiteDone=websiteDescriptionFieldsAnswered({shortDescription:s.short_description,longDescription:s.long_description,productTags:s.product_tags,shortDescriptionTh:s.short_description_th,longDescriptionTh:s.long_description_th,productTagsTh:s.product_tags_th} as never);
    if(!websiteDone) {
      put("short_description", r.shortDescription?.trim()); put("long_description", r.longDescription?.trim());
      put("product_tags", r.productTags?.slice(0, 5)); put("market_tags", r.marketTags?.slice(0, 5));
    }
    // Licences and standards add to the wizard's answers, never replace them.
    if (r.isoStandards?.length) { const cur: string[] = s.iso_standards ?? []; const add = r.isoStandards.filter((x) => !cur.includes(x)); if (add.length) patch.iso_standards = [...cur, ...add]; }
    if (r.regulatoryLicenses?.length) {
      const cur: { name: string }[] = s.regulatory_licenses ?? [];
      const add = r.regulatoryLicenses.filter((x) => !cur.some((c) => c.name.toLowerCase() === x.name.toLowerCase()));
      if (add.length) patch.regulatory_licenses = [...cur, ...add];
    }
    let found = Object.keys(patch).length;
    if (found) {
      patch.updated_by = context.userId; patch.updated_at = new Date().toISOString();
      const { error } = await sb.from("startups").update(patch).eq("id", data.id);
      if (error) throw new Error(error.message);
    }
    if (r.founders?.length) {
      const { count } = await sb.from("startup_founders").select("id", { count: "exact", head: true }).eq("startup_id", data.id);
      if (!count) {
        const { error } = await sb.from("startup_founders").insert(r.founders.filter((f) => f.full_name.trim()).map((f) => ({
          startup_id: data.id, tenant_id: s.tenant_id, full_name: f.full_name.trim(), position: f.position ?? null, linkedin_url: f.linkedin_url ?? null,
        })));
        if (!error) found += 1;
      }
    }
    // Listing identity is seller-written; website enrichment never supplies it.
    return { found };
  });

/**
 * + Add My Business: makes an empty Draft business on the server (no name, setup not done,
 * no sign-up answers) and returns its id; the caller then opens the seller wizard on it.
 * Seller accounts: their own business (one-company rule). Admin: in the active workspace, owned by Admin.
 */
export const addDraftBusiness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tenantId: z.string().uuid().nullable().optional(), originToken: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const sb = await admin();
    const { roleOf } = await import("./plan-access.server");
    const role = await roleOf(context.userId);
    if (role !== "admin") {
      const { createSellerBusiness, sellerTenant } = await import("./seller-setup.server");
      if (!(await sellerTenant(sb, context.userId))) throw new Error("Only seller accounts can add a business here.");
      const id = await createSellerBusiness(sb, context.userId, { name: "", relation: null, fromSignup: [], setupDone: false });
      await (await import("./control-client-groups.server")).captureClientOrigin(context, "seller", id, data.originToken);
      return { id };
    }
    // Admin: the active workspace (else its primary one), checked as the caller.
    let tenantId = await (await import("./control-client-groups.server")).creationWorkspace(context,data.originToken,"seller",data.tenantId??null);
    const CONTROL = "9df87a29-e8ef-4dbc-9c63-28410d45b985";
    if (!tenantId || tenantId === CONTROL) {
      // Control view: default to the primary workspace, else the default/first real one.
      const { data: u } = await sb.from("users").select("primary_tenant_id").eq("id", context.userId).maybeSingle();
      tenantId = u?.primary_tenant_id && u.primary_tenant_id !== CONTROL ? u.primary_tenant_id : null;
      if (!tenantId) {
        const { data: ts } = await sb.from("user_tenants").select("tenant_id, is_default").eq("user_id", context.userId).neq("tenant_id", CONTROL).order("is_default", { ascending: false }).limit(1);
        tenantId = ts?.[0]?.tenant_id ?? null;
      }
    }
    if (!tenantId) throw new Error("Choose a workspace first.");
    const { data: ok } = await context.supabase.rpc("can_manage_startup", { _user_id: context.userId, _tenant_id: tenantId });
    if (!ok) throw new Error("You can't add a business in this workspace.");
    const { data: cfg } = await sb.from("default_intake_settings").select("default_startup_intake_ai_agent_id").eq("tenant_id", tenantId).maybeSingle();
    let ai = cfg?.default_startup_intake_ai_agent_id as string | undefined;
    if (!ai) { const { data: a } = await sb.from("ai_agents").select("id").eq("tenant_id", tenantId).limit(1).maybeSingle(); ai = a?.id; }
    const { data: me } = await sb.from("users").select("email").eq("id", context.userId).maybeSingle();
    const { createdRunBy } = await import("./managed-create.server");
    const runBy = await createdRunBy(context.supabase, context.userId, role);
    const { data: st, error } = await sb.from("startups").insert({
      ...(runBy ?? {}),
      tenant_id: tenantId, startup_name: null, status: "Draft", visibility: "Tenant", company_type: "SME", email: me?.email || null,
      headquarters: "Thailand", regulatory_licenses: [], iso_standards: [], setup_from_signup: [], setup_done_at: null,
      created_by: context.userId, updated_by: context.userId,
    }).select("id").single();
    if (error) throw new Error(error.message);
    const id = st.id as string;
    const undo = async (msg: string) => { await sb.from("startups").delete().eq("id", id); throw new Error(msg); };
    const r1 = await sb.from("startup_ownership").insert({ startup_id: id, tenant_id: tenantId, owning_agent_user_id: context.userId, seller_relation: null });
    if (r1.error) await undo(r1.error.message);
    if (ai) { const r2 = await sb.from("startup_ai_ownership").insert({ startup_id: id, tenant_id: tenantId, owning_ai_agent_id: ai }); if (r2.error) await undo(r2.error.message); }
    await sb.from("startup_activity").insert({ startup_id: id, tenant_id: tenantId, activity_type: "STARTUP_CREATED", activity_details: { name: null, by: "admin" }, created_by: context.userId });
    await (await import("./control-client-groups.server")).captureClientOrigin(context, "seller", id, data.originToken);
      return { id };
  });
