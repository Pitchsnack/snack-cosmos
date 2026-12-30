import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { optionalCompanyName } from "./company-name";
import { FounderStorySchema, composeFounderBio, type FounderStory } from "@/lib/founder-story";
import { orphanedStartupMediaPaths } from "@/lib/media/startup-media-sync";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  ISO_STANDARDS,
  LICENCE_CATEGORIES,
  parseLicences,
  type RegulatoryLicence,
} from "@/lib/compliance";

const STATUSES = [
  "Draft","Active","Fundraising","Due Diligence","Portfolio","Exited",
] as const;
const VISIBILITIES = ["Private","Tenant","Shared","Archived"] as const;
const STAGES = ["Pre-Seed","Seed","Series A","Series B","Series C","Growth","Other","Inactive"] as const;


export type StartupStatus = (typeof STATUSES)[number];
export type StartupVisibility = (typeof VISIBILITIES)[number];
export type InvestmentStage = (typeof STAGES)[number];

const BUCKET = "startup-media";
const SIGN_TTL = 3600;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Storage RLS on `startup-media` casts folder segment 2 to uuid, so any path
 * shaped `<tenant>/draft-xxx/<file>` makes the whole signing batch fail.
 * Filter those out so one legacy row can't blank every logo in a list.
 */
function isSignablePath(path: string): boolean {
  const parts = path.split("/");
  return parts.length >= 3 && UUID_RE.test(parts[0]) && UUID_RE.test(parts[1]);
}

/**
 * Move a `draft-…` upload into the real startup folder so RLS/signing works.
 * The user-scoped client cannot move objects out of a `draft-…` folder (the
 * storage policies cast that segment to uuid), so the move runs with the
 * privileged client — only ever for a startup row the caller just wrote.
 */
async function relocateDraftPath(
  path: string | null | undefined,
  tenantId: string,
  startupId: string,
): Promise<string | null> {
  if (!path) return path ?? null;
  const parts = path.split("/");
  if (parts.length < 3 || !parts[1].startsWith("draft-")) return path;
  const target = `${tenantId}/${startupId}/${parts.slice(2).join("/")}`;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.storage.from(BUCKET).move(path, target);
  if (error) return path;
  return target;
}


async function signPath(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  path: string | null | undefined,
): Promise<string | null> {
  if (!path || !isSignablePath(path)) return null;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGN_TTL);
  return data?.signedUrl ?? null;
}

async function signMany(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  paths: string[],
): Promise<Record<string, string>> {
  const usable = paths.filter(isSignablePath);
  if (usable.length === 0) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(usable, SIGN_TTL);
  const map: Record<string, string> = {};
  (data ?? []).forEach((d) => {
    if (d.path && d.signedUrl) map[d.path] = d.signedUrl;
  });
  return map;
}


/** Logo + slot-1 tile paths for list rows, signed in one batched call. */
async function signListMedia(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  list: Array<{ id: string; logo_url: string | null }>,
): Promise<{ tileBySid: Record<string, string>; signed: Record<string, string> }> {
  const logoPaths = list.map((r) => r.logo_url).filter((p): p is string => !!p);
  const ids = list.map((r) => r.id);
  const tileBySid: Record<string, string> = {};
  if (ids.length > 0) {
    const { data: mediaRows } = await supabase
      .from("startup_media")
      .select("startup_id, image_url")
      .in("startup_id", ids)
      .eq("slot", 1);
    for (const m of (mediaRows ?? []) as Array<{ startup_id: string; image_url: string }>) {
      if (m.image_url && !tileBySid[m.startup_id]) tileBySid[m.startup_id] = m.image_url;
    }
  }
  const signed = await signMany(supabase, [...logoPaths, ...Object.values(tileBySid)]);
  return { tileBySid, signed };
}

/**
 * Signs list-card media for the given startups. Rows are re-read with the
 * caller's own client, so RLS decides which startups (and paths) are signable.
 */
export const signStartupListMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase.from("startups").select("id, logo_url").in("id", data.ids);
    if (error) throw new Error(error.message);
    const list = (rows ?? []) as Array<{ id: string; logo_url: string | null }>;
    const { tileBySid, signed } = await signListMedia(supabase, list);
    return {
      ttlSeconds: SIGN_TTL,
      items: list.map((r) => ({
        id: r.id,
        logo: r.logo_url ? (signed[r.logo_url] ?? null) : null,
        tile: tileBySid[r.id] ? (signed[tileBySid[r.id]] ?? null) : null,
      })),
    };
  });

export interface StartupRow {
  id: string;
  tenant_id: string;
  startup_name: string;
  
  website_url: string | null;
  linkedin_url: string | null;
  city: string | null;
  sector: string | null;
  business_model: string | null;
  short_description: string | null;
  long_description: string | null;
  status: StartupStatus;
  visibility: StartupVisibility;
  created_at: string;
  updated_at: string;
  logo_url: string | null;
  company_type: string | null;
  company_type_source?: string | null;
  business_address: string | null;
  address_line1?: string | null; address_line2?: string | null; address_city_district?: string | null; address_province_state?: string | null; postal_code?: string | null;
  registered_name: string | null;
  thai_name?: string | null; english_name?: string | null;
  registered_number: string | null;
  reg_locked_at?: string | null;
  company_size: string | null;
  last_year_revenue: string | null;
  year_founded: number | null;
  email: string | null;
  headquarters: string | null;
  region: string | null;
  investment_stage: InvestmentStage | null;
  product_tags: string[];
  market_tags: string[];
  short_description_th?: string | null; long_description_th?: string | null;
  product_tags_th?: string[] | null; market_tags_th?: string[] | null;
  regulatory_licenses?: RegulatoryLicence[];
  iso_standards?: string[];
  url_key: string | null;
  source_global_id: string | null;
  imported_at: string | null;
}

export interface StartupListItem extends StartupRow {
  tenant_name: string | null;
  logo_signed_url: string | null;
  tile_image_signed_url: string | null;
  owning_agent: { id: string; email: string; name: string | null } | null;
  owning_ai_agent: { id: string; email: string; name: string | null } | null;
  related_investors: Array<{ id: string; name: string }>;
  founder_names: string[];
  setup_profile: { deal_type: string | null; owner_stays: string | null; headline: string | null; headline_th: string | null } | null;
}

export interface StartupFounder {
  id: string;
  full_name: string;
  position: string | null;
  linkedin_url: string | null;
  bio: string | null;
  bio_story?: FounderStory | null;
  bio_th?: string | null;
  bio_story_th?: FounderStory | null;
  photo_url: string | null;
  display_order: number;
}
export interface StartupMediaItem {
  id: string;
  slot: 1 | 2 | 3;
  image_path: string;
  image_signed_url: string | null;
  caption: string | null;
}
export interface StartupInvestorLink {
  id: string;
  investor_id: string;
  investor_name: string;
  logo_url: string | null;
  logo_signed_url: string | null;
}

export interface StartupDetail extends StartupRow {
  tenant_name: string | null;
  logo_signed_url: string | null;
  media: StartupMediaItem[];
  founders: StartupFounder[];
  investors: StartupInvestorLink[];
}

async function logActivity(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  startupId: string,
  tenantId: string,
  userId: string,
  type: string,
  details: Record<string, unknown> = {},
) {
  await supabase.from("startup_activity").insert({
    startup_id: startupId,
    tenant_id: tenantId,
    activity_type: type,
    activity_details: details,
    created_by: userId,
  });
  await supabase.from("audit_logs").insert({
    tenant_id: tenantId,
    entity_type: "startup",
    entity_id: startupId,
    action: type,
    performed_by: userId,
    new_value: details,
  });
}

const SELECT_LIST = `
  id, tenant_id, startup_name, website_url, city, sector, business_model,
  short_description, long_description, short_description_th, long_description_th, status, visibility, created_at, updated_at,
   logo_url, company_type, company_type_source, business_address, address_line1, address_line2, address_city_district, address_province_state, postal_code, registered_name, registered_number, reg_locked_at, company_size, last_year_revenue,
  year_founded, email, headquarters, region, investment_stage,
  product_tags, market_tags, product_tags_th, market_tags_th, url_key, source_global_id, imported_at,
  tenants!inner(tenant_name),
  startup_ownership(owning_agent_user_id, users:owning_agent_user_id(id,email,first_name,last_name)),
  startup_ai_ownership(owning_ai_agent_id, users:owning_ai_agent_id(id,email,first_name,last_name)),
   startup_investors(id, investors:investor_id(id, investor_name)),
  startup_founders(full_name),
  hidden_profiles(deal_type, owner_stays, headline, headline_th)
`;

const ListInput = z.object({
  search: z.string().optional(),
  stage: z.string().optional(),
  sector: z.string().optional(),
  businessModel: z.string().optional(),
  headquarters: z.string().optional(),
  companyType: z.string().optional(),
  productTag: z.string().optional(),
  marketTag: z.string().optional(),
  sort: z.enum(["updated_desc","created_desc","name_asc","name_desc"]).default("updated_desc"),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(24),
}).partial().extend({
  sort: z.enum(["updated_desc","created_desc","name_asc","name_desc"]).default("updated_desc"),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(24),
  /**
   * "directory" = Startup Directory read model. Private (founder-owned,
   * unpublished) records are excluded at query level, never merely hidden
   * after render. "workspace" = My Startups / internal reads, unfiltered.
   * The creation-origin contract does not exist, so directory reads fail
   * closed on every Private record.
   */
  scope: z.enum(["workspace", "directory"]).default("workspace"),
  /**
   * Preview-only allowlist of logical startup refs that a non-persistent,
   * session-scoped preview publication has activated. Empty in production
   * modes; never treated as persistent publication.
   */
  allowPrivateRefs: z.array(z.string().uuid()).max(200).default([]),
  /** Restrict to specific startup ids (Admin listing review). */
  ids: z.array(z.string().uuid()).max(50).optional(),
  /** Return rows without signed media URLs; the caller signs them later via signStartupListMedia. */
  deferMedia: z.boolean().default(false),
});

export const listStartups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => ListInput.parse(input ?? {}))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    let q = supabase.from("startups").select(SELECT_LIST, { count: "exact" });

    if (data.scope === "directory") {
      const allowed = data.allowPrivateRefs ?? [];
      if (allowed.length > 0) {
        q = q.or(`visibility.neq.Private,id.in.(${allowed.join(",")})`);
      } else {
        q = q.neq("visibility", "Private");
      }
    }

    if (data.search?.trim()) {
      const s = data.search.trim().replace(/[%_\\]/g, (m) => "\\" + m).replace(/"/g, '\\"');
      const p = `"%${s}%"`;
      q = q.or(
        `startup_name.ilike.${p},short_description.ilike.${p},headquarters.ilike.${p}`,
      );
    }
    if (data.stage) q = q.eq("investment_stage", data.stage);
    if (data.sector) q = q.eq("sector", data.sector);
    if (data.businessModel) q = q.eq("business_model", data.businessModel);
    if (data.headquarters) q = q.eq("headquarters", data.headquarters);
    if (data.companyType) q = q.eq("company_type", data.companyType);
    if (data.productTag) q = q.contains("product_tags", [data.productTag]);
    if (data.marketTag) q = q.contains("market_tags", [data.marketTag]);
    if (data.ids?.length) q = q.in("id", data.ids);
    if (data.scope === "workspace") {
      const { activeWorkspaceId } = await import("@/lib/workspace-scope.server");
      const { controlInventoryIds } = await import("./control-client-groups.server");
      const [ws, groupScope] = await Promise.all([
        activeWorkspaceId(context.userId),
        controlInventoryIds(context.userId, "seller"),
      ]);
      if (ws) q = q.eq("tenant_id", ws);
      if (groupScope) q = q.in("id", groupScope.length ? groupScope : ["00000000-0000-0000-0000-000000000000"]);
    }

    switch (data.sort) {
      case "created_desc": q = q.order("created_at", { ascending: false }); break;
      case "name_asc": q = q.order("startup_name", { ascending: true }); break;
      case "name_desc": q = q.order("startup_name", { ascending: false }); break;
      default: q = q.order("updated_at", { ascending: false });
    }

    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;
    q = q.range(from, to);

    const { data: rows, error, count } = await q;
    if (error) throw new Error(error.message);

    type EmbeddedUser = { id: string; email: string; first_name: string | null; last_name: string | null } | null;
    type OwnEmbed = { owning_agent_user_id: string; users: EmbeddedUser };
    type AiOwnEmbed = { owning_ai_agent_id: string; users: EmbeddedUser };

    /** PostgREST returns to-one embeds as an object and to-many as an array. Accept both. */
    const firstEmbed = <E,>(v: E | E[] | null | undefined): E | null =>
      Array.isArray(v) ? (v[0] ?? null) : (v ?? null);

    const list = (rows ?? []) as unknown as Array<
      StartupRow & {
        tenants: { tenant_name: string } | null;
        startup_ownership: OwnEmbed | OwnEmbed[] | null;
        startup_ai_ownership: AiOwnEmbed | AiOwnEmbed[] | null;
        startup_investors: Array<{
          id: string;
          investors: { id: string; investor_name: string } | null;
        }>;
        startup_founders: Array<{ full_name: string | null }> | null;
        hidden_profiles: { deal_type: string | null; owner_stays: string | null; headline: string | null; headline_th: string | null } | Array<{ deal_type: string | null; owner_stays: string | null; headline: string | null; headline_th: string | null }> | null;
      }
    >;


    const { tileBySid, signed } = data.deferMedia
      ? { tileBySid: {} as Record<string, string>, signed: {} as Record<string, string> }
      : await signListMedia(supabase, list);

    const items: StartupListItem[] = list.map((r) => {
      const own = firstEmbed(r.startup_ownership)?.users ?? null;
      const aiOwn = firstEmbed(r.startup_ai_ownership)?.users ?? null;

      const tilePath = tileBySid[r.id];
      const related_investors = (r.startup_investors ?? [])
        .map((l) => l.investors)
        .filter((v): v is { id: string; investor_name: string } => !!v)
        .map((v) => ({ id: v.id, name: v.investor_name }));
      return {
        ...r,
        product_tags: r.product_tags ?? [],
        market_tags: r.market_tags ?? [],
        tenant_name: r.tenants?.tenant_name ?? null,
        logo_signed_url: r.logo_url ? (signed[r.logo_url] ?? null) : null,
        tile_image_signed_url: tilePath ? (signed[tilePath] ?? null) : null,
        owning_agent: own ? { id: own.id, email: own.email, name: [own.first_name, own.last_name].filter(Boolean).join(" ") || null } : null,
        owning_ai_agent: aiOwn ? { id: aiOwn.id, email: aiOwn.email, name: [aiOwn.first_name, aiOwn.last_name].filter(Boolean).join(" ") || null } : null,
        related_investors,
        founder_names: (r.startup_founders ?? []).map((f) => f.full_name?.trim() ?? "").filter(Boolean),
        setup_profile: firstEmbed(r.hidden_profiles) ?? null,
      };
    });

    return { items, total: count ?? items.length, page: data.page, pageSize: data.pageSize };
  });

interface AssignmentRow {
  users: { id: string; email: string; first_name: string | null; last_name: string | null } | null;
  assigned_at: string;
}
interface UserAssignmentRow {
  id: string;
  user_id: string;
  role: string | null;
  created_at: string;
  users: { id: string; email: string; first_name: string | null; last_name: string | null } | null;
}

export const getStartup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("startups")
      .select(`
        id, tenant_id, startup_name, website_url, linkedin_url, city, sector, sector_pick, business_model,
        short_description, long_description, status, visibility, created_at, updated_at,
         logo_url, company_type, company_type_source, business_address, address_line1, address_line2, address_city_district, address_province_state, postal_code, registered_name, registered_number, reg_locked_at, company_size, last_year_revenue,
  year_founded, email, headquarters, region, investment_stage,
        product_tags, market_tags, regulatory_licenses, iso_standards, url_key, source_global_id, imported_at,
        short_description_th, long_description_th, product_tags_th, market_tags_th, thai_name, english_name,
        tenants!inner(tenant_name),
        startup_ownership(owning_agent_user_id, assigned_at, users:owning_agent_user_id(id,email,first_name,last_name)),
        startup_ai_ownership(owning_ai_agent_id, assigned_at, users:owning_ai_agent_id(id,email,first_name,last_name)),
        startup_users(id, user_id, role, created_at, users:user_id(id,email,first_name,last_name)),
        startup_media(id, slot, image_url, caption),
        startup_founders(id, full_name, position, linkedin_url, bio, bio_story, bio_th, bio_story_th, photo_url, display_order),
        startup_investors(id, investor_id, investors:investor_id(id, investor_name, website_url, logo_url))
      `)
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Not found");

    const r = row as unknown as StartupRow & {
      tenants: { tenant_name: string };
      startup_media: Array<{ id: string; slot: number; image_url: string; caption: string | null }>;
      startup_founders: StartupFounder[];
      startup_investors: Array<{ id: string; investor_id: string; investors: { id: string; investor_name: string; website_url: string | null; logo_url: string | null } | null }>;
    };

    const mediaPaths = (r.startup_media ?? []).map((m) => m.image_url).filter(Boolean);
    const investorLogoPaths = (r.startup_investors ?? [])
      .map((l) => l.investors?.logo_url ?? null)
      .filter((p): p is string => !!p);
    const allPaths = [r.logo_url, ...mediaPaths, ...investorLogoPaths].filter((p): p is string => !!p);
    const signed = await signMany(supabase, allPaths);

    const media: StartupMediaItem[] = (r.startup_media ?? [])
      .sort((a, b) => a.slot - b.slot)
      .map((m) => ({
        id: m.id,
        slot: m.slot as 1 | 2 | 3,
        image_path: m.image_url,
        image_signed_url: signed[m.image_url] ?? null,
        caption: m.caption,
      }));

    const founders: StartupFounder[] = (r.startup_founders ?? []).sort(
      (a, b) => a.display_order - b.display_order,
    );

    const investors: StartupInvestorLink[] = (r.startup_investors ?? []).map((l) => ({
      id: l.id,
      investor_id: l.investor_id,
      investor_name: l.investors?.investor_name ?? "(unknown)",
      logo_url: l.investors?.logo_url ?? null,
      logo_signed_url: l.investors?.logo_url ? (signed[l.investors.logo_url] ?? null) : null,
    }));

    return {
      ...r,
      product_tags: r.product_tags ?? [],
      market_tags: r.market_tags ?? [],
      regulatory_licenses: parseLicences((r as unknown as Record<string, unknown>).regulatory_licenses),
      iso_standards: ((r as unknown as Record<string, unknown>).iso_standards as string[] | null) ?? [],
      tenant_name: r.tenants.tenant_name,
      logo_signed_url: r.logo_url ? (signed[r.logo_url] ?? null) : null,
      media,
      founders,
      investors,
      // pass-throughs used by existing ownership/users components
      startup_ownership: ((row as Record<string, unknown>).startup_ownership ?? []) as AssignmentRow[],
      startup_ai_ownership: ((row as Record<string, unknown>).startup_ai_ownership ?? []) as AssignmentRow[],
      startup_users: ((row as Record<string, unknown>).startup_users ?? []) as UserAssignmentRow[],
    };
  });

export const getStartupActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ startupId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("startup_activity")
      .select("id, activity_type, activity_details, created_at, created_by, users:created_by(email)")
      .eq("startup_id", data.startupId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const getStartupAuditLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ startupId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("audit_logs")
      .select("id, action, new_value, old_value, created_at, performed_by")
      .eq("entity_type", "startup")
      .eq("entity_id", data.startupId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const TagArray = z.array(z.string().min(1).max(50)).max(10).default([]);
const FounderInput = z.object({
  id: z.string().uuid().optional(),
  full_name: z.string().min(1).max(255),
  position: z.string().max(255).nullable().optional(),
  linkedin_url: z.string().max(2048).nullable().optional(),
  bio: z.string().max(5000).nullable().optional(),
  bio_story: FounderStorySchema.nullable().optional(),
  bio_th: z.string().max(5000).nullable().optional(),
  bio_story_th: FounderStorySchema.nullable().optional(),
  photo_url: z.string().max(2048).nullable().optional(),
  display_order: z.number().int().default(0),
});
const MediaInput = z.object({
  slot: z.number().int().min(1).max(3),
  image_path: z.string().min(1).max(1024),
  caption: z.string().max(500).nullable().optional(),
});

/** Business Address parts (private like Business Address); business_address keeps the one-line form. */
function addrCols(a?: { street: string; unit: string; district: string; province: string; postal: string }) {
  if (!a) return {};
  const tail = [a.province.trim(), a.postal.trim()].filter(Boolean).join(" ");
  const line = [a.unit.trim(), a.street.trim(), a.district.trim(), tail].filter(Boolean).join(", ");
  return {
    address_line1: a.street.trim() || null, address_line2: a.unit.trim() || null, address_city_district: a.district.trim() || null,
    address_province_state: a.province.trim() || null, postal_code: a.postal.trim() || null, business_address: line || null,
  };
}

const ProfileFields = {
  logoPath: z.string().max(1024).nullable().optional(),
  companyType: z.enum(["SME", "Corporate Enterprise", "Individual"]).nullable().optional(),
  companyTypeReset: z.boolean().optional(),
  businessAddress: z.string().max(1000).nullable().optional(),
  contactNumber: z.string().trim().max(60).nullable().optional(),
  address: z.object({
    street: z.string().max(120), unit: z.string().max(120), district: z.string().max(80), province: z.string().max(80), postal: z.string().max(12),
  }).optional(),
  registeredName: z.string().max(255).nullable().optional(),
  thaiName: optionalCompanyName, englishName: optionalCompanyName,
  registeredNumber: z.string().max(64).nullable().optional(),
  companySize: z.string().max(100).nullable().optional(),
  lastYearRevenue: z.string().max(100).nullable().optional(),
  yearFounded: z
    .number()
    .int()
    .min(1800)
    .refine((y) => y <= new Date().getFullYear(), { message: "Year cannot be in the future" })
    .nullable()
    .optional(),
  email: z.string().email().max(255).nullable().optional().or(z.literal("")),
  headquarters: z.string().max(255).nullable().optional(),
  region: z.enum(["APAC","EMEA","LATAM","NA"]).nullable().optional().or(z.literal("")),
  linkedinUrl: z.string().max(2048).nullable().optional().or(z.literal("")),
  investmentStage: z.enum(STAGES).nullable().optional(),
  productTags: TagArray.optional(),
  marketTags: TagArray.optional(),
  productTagsTh: TagArray.optional(),
  marketTagsTh: TagArray.optional(),
  shortDescriptionTh: z.string().max(500).nullable().optional(),
  longDescriptionTh: z.string().max(5000).nullable().optional(),
  regulatoryLicenses: z
    .array(
      z.object({
        category: z.enum(LICENCE_CATEGORIES),
        name: z.string().min(1).max(160),
        number: z.string().max(120).nullable().optional(),
      }),
    )
    .max(50)
    .optional(),
  isoStandards: z.array(z.string().min(1).max(80)).max(20).optional(),
  founders: z.array(FounderInput).max(20).optional(),
  investorIds: z.array(z.string().uuid()).max(50).optional(),
  media: z.array(MediaInput).max(3).optional(),
};

const CreateInput = z.object({
  tenantId: z.string().uuid(),
  startupName: z.string().min(1).max(255),
  sellerRelation: z.enum(["owner", "family_owner", "agent"]).nullable().optional(),
  websiteUrl: z.string().max(2048).optional().nullable().or(z.literal("")),
  city: z.string().max(100).optional().nullable(),
  sector: z.string().max(100).nullable().optional(),
  businessModel: z.string().max(60).nullable().optional(),
  shortDescription: z.string().max(500).optional().nullable(),
  longDescription: z.string().max(5000).optional().nullable(),
  status: z.enum(STATUSES).default("Draft"),
  visibility: z.enum(VISIBILITIES).default("Tenant"),
  owningAgentUserId: z.string().uuid(),
  owningAiAgentId: z.string().uuid(),
  ...ProfileFields,
});

function emptyToNull<T>(v: T | "" | null | undefined): T | null {
  if (v === "" || v === undefined) return null;
  return v as T | null;
}

async function syncFounders(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  startupId: string,
  tenantId: string,
  founders: z.infer<typeof FounderInput>[],
) {
  await supabase.from("startup_founders").delete().eq("startup_id", startupId);
  if (founders.length === 0) return;
  const rows = founders.map((f, i) => ({
    startup_id: startupId,
    tenant_id: tenantId,
    full_name: f.full_name,
    position: f.position ?? null,
    linkedin_url: f.linkedin_url ?? null,
    bio: f.bio_story?.mode === "lines" ? composeFounderBio(f.bio_story) : f.bio ?? null,
    bio_story: f.bio_story ?? null,
    bio_th: f.bio_story_th?.mode === "lines" ? composeFounderBio(f.bio_story_th) : f.bio_th ?? null,
    bio_story_th: f.bio_story_th ?? null,
    photo_url: f.photo_url ?? null,
    display_order: f.display_order ?? i,
  }));
  const { error } = await supabase.from("startup_founders").insert(rows);
  if (error) throw new Error("Founders: " + error.message);
}

async function syncInvestors(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  startupId: string,
  tenantId: string,
  investorIds: string[],
) {
  await supabase.from("startup_investors").delete().eq("startup_id", startupId);
  if (investorIds.length === 0) return;
  const unique = Array.from(new Set(investorIds));
  const rows = unique.map((id) => ({ startup_id: startupId, tenant_id: tenantId, investor_id: id }));
  const { error } = await supabase.from("startup_investors").insert(rows);
  if (error) throw new Error("Investors: " + error.message);
}

async function syncMedia(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  startupId: string,
  tenantId: string,
  media: z.infer<typeof MediaInput>[],
) {
  // Read existing slots so we can delete orphaned storage objects for
  // removed-or-replaced slots (no rows = no orphans).
  const { data: existing } = await supabase
    .from("startup_media")
    .select("slot, image_url")
    .eq("startup_id", startupId);
  const orphanPaths = orphanedStartupMediaPaths(
    (existing ?? []) as Array<{ slot: number; image_url: string }>,
    media,
  );

  // Delete DB rows not in incoming list.
  const keepSlots = media.map((m) => m.slot);
  const delQ = supabase.from("startup_media").delete().eq("startup_id", startupId);
  if (keepSlots.length > 0) {
    await delQ.not("slot", "in", `(${keepSlots.join(",")})`);
  } else {
    await delQ;
  }
  for (const m of media) {
    const { error } = await supabase
      .from("startup_media")
      .upsert(
        {
          startup_id: startupId,
          tenant_id: tenantId,
          slot: m.slot,
          image_url: m.image_path,
          caption: m.caption ?? null,
        },
        { onConflict: "startup_id,slot" },
      );
    if (error) throw new Error("Media slot " + m.slot + ": " + error.message);
  }

  // Best-effort storage cleanup. Don't fail the save if storage delete fails.
  if (orphanPaths.length > 0) {
    await supabase.storage.from(BUCKET).remove(orphanPaths).catch(() => {});
  }
}

async function removeStorageObjects(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  paths: (string | null | undefined)[],
) {
  const list = paths.filter((p): p is string => !!p);
  if (list.length === 0) return;
  await supabase.storage.from(BUCKET).remove(list).catch(() => {});
}

export const createStartup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => CreateInput.parse(input))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { assertCanAddCompany } = await import("./plan-access.server");
    await assertCanAddCompany(userId, "seller");
    const { data: ins, error } = await supabase
      .from("startups")
      .insert({
        tenant_id: data.tenantId,
        startup_name: data.startupName,
        
        website_url: emptyToNull(data.websiteUrl),
        city: emptyToNull(data.city),
        sector: emptyToNull(data.sector),
        business_model: emptyToNull(data.businessModel),
        short_description: emptyToNull(data.shortDescription),
        long_description: emptyToNull(data.longDescription),
        status: data.status,
        visibility: data.visibility,
        logo_url: emptyToNull(data.logoPath),
        company_type: "SME",
        business_address: emptyToNull(data.businessAddress),
        contact_number: emptyToNull(data.contactNumber),
        ...addrCols(data.address),
        registered_name: emptyToNull(data.registeredName),
        ...(data.thaiName === undefined ? {} : {thai_name: data.thaiName}),
        ...(data.englishName === undefined ? {} : {english_name: data.englishName}),
        registered_number: emptyToNull(data.registeredNumber),
        company_size: emptyToNull(data.companySize),
        last_year_revenue: emptyToNull(data.lastYearRevenue),
        year_founded: data.yearFounded ?? null,
        email: emptyToNull(data.email),
        headquarters: emptyToNull(data.headquarters),
        region: emptyToNull(data.region),
        linkedin_url: emptyToNull(data.linkedinUrl),
        investment_stage: data.investmentStage ?? null,
        product_tags: data.productTags ?? [],
        market_tags: data.marketTags ?? [],
        product_tags_th: data.productTagsTh ?? null,
        market_tags_th: data.marketTagsTh ?? null,
        short_description_th: emptyToNull(data.shortDescriptionTh),
        long_description_th: emptyToNull(data.longDescriptionTh),
        regulatory_licenses: data.regulatoryLicenses ?? [],
        iso_standards: data.isoStandards ?? [],
        created_by: userId,
        updated_by: userId,
      })
      .select("id, tenant_id")
      .single();
    if (error) throw new Error(error.message);

    const { error: oErr } = await supabase.from("startup_ownership").insert({
      startup_id: ins.id, tenant_id: ins.tenant_id, owning_agent_user_id: data.owningAgentUserId,
      seller_relation: data.sellerRelation ?? null,
    });
    if (oErr) { await supabase.from("startups").delete().eq("id", ins.id); throw new Error("Owner assignment failed: " + oErr.message); }

    const { error: aErr } = await supabase.from("startup_ai_ownership").insert({
      startup_id: ins.id, tenant_id: ins.tenant_id, owning_ai_agent_id: data.owningAiAgentId,
    });
    if (aErr) { await supabase.from("startups").delete().eq("id", ins.id); throw new Error("AI owner assignment failed: " + aErr.message); }

    // Logos/media uploaded before the row existed live under `draft-…`; move
    // them into the real startup folder so RLS + signed URLs resolve.
    const finalLogo = await relocateDraftPath(emptyToNull(data.logoPath),
      ins.tenant_id,
      ins.id,
    );
    if (finalLogo !== emptyToNull(data.logoPath)) {
      await supabase.from("startups").update({ logo_url: finalLogo } as never).eq("id", ins.id);
    }

    if (data.founders) await syncFounders(supabase, ins.id, ins.tenant_id, data.founders);
    if (data.investorIds) await syncInvestors(supabase, ins.id, ins.tenant_id, data.investorIds);
    if (data.media) {
      const media = [];
      for (const m of data.media) {
        media.push({
          ...m,
          image_path:
            (await relocateDraftPath(m.image_path, ins.tenant_id, ins.id)) ??
            m.image_path,
        });
      }
      await syncMedia(supabase, ins.id, ins.tenant_id, media);
    }


    await logActivity(supabase, ins.id, ins.tenant_id, userId, "STARTUP_CREATED", { name: data.startupName });
    return { id: ins.id };
  });

const UpdateInput = z.object({
  id: z.string().uuid(),
  startupName: z.string().min(1).max(255).optional(),
  
  websiteUrl: z.string().max(2048).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  sector: z.string().max(100).nullable().optional(),
  businessModel: z.string().max(60).nullable().optional(),
  shortDescription: z.string().max(500).nullable().optional(),
  longDescription: z.string().max(5000).nullable().optional(),
  status: z.enum(STATUSES).optional(),
  visibility: z.enum(VISIBILITIES).optional(),
  /** The seller's Sector answer, sent only when Edit information's Change pop-up saved one. */
  sectorPick: z.object({ type: z.string().max(30), kind: z.string().max(30).optional(), own: z.string().trim().max(40).optional() }).nullable().optional(),
  ...ProfileFields,
});

export const SECTOR_CHANGE_REFUSED = "Change the sector with Change, so the Sector answer and its tags stay the same.";
export const updateStartup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => UpdateInput.parse(input))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("startups").select("tenant_id, status, visibility, logo_url, sector").eq("id", data.id).maybeSingle();
    if (!existing) throw new Error("Not found");
    // A seller's sector changes only with its Sector answer (Change), so the answer, sector and tags stay together.
    const { sectorSaveRefused } = await import("./sector-answer");
    if (sectorSaveRefused(existing.sector ?? null, data.sector, data.sectorPick)) throw new Error(SECTOR_CHANGE_REFUSED);

    const patch: Record<string, unknown> = { updated_by: userId };
    if (data.startupName !== undefined) patch.startup_name = data.startupName;
    
    if (data.websiteUrl !== undefined) patch.website_url = data.websiteUrl;
    if (data.city !== undefined) patch.city = data.city;
    if (data.sector !== undefined) patch.sector = emptyToNull(data.sector);
    if (data.businessModel !== undefined) patch.business_model = emptyToNull(data.businessModel);
    if (data.sectorPick !== undefined) patch.sector_pick = data.sectorPick;
    if (data.shortDescription !== undefined) patch.short_description = data.shortDescription;
    if (data.longDescription !== undefined) patch.long_description = data.longDescription;
    if (data.status !== undefined) patch.status = data.status;
    if (data.visibility !== undefined) patch.visibility = data.visibility;
    let nextLogo = data.logoPath;
    if (data.logoPath !== undefined) {
      nextLogo = await relocateDraftPath(data.logoPath, existing.tenant_id, data.id);
      patch.logo_url = nextLogo;
    }

    if (data.companyType !== undefined || data.companyTypeReset) {
      // Company Type follows the account type (sellers sell SMEs); only Admin may correct it.
      const { roleOf } = await import("./plan-access.server");
      const isAdmin = (await roleOf(userId)) === "admin";
      const { data: cur } = await supabase.from("startups").select("company_type, company_type_source").eq("id", data.id).maybeSingle();
      let next: string | null = (cur as any)?.company_type ?? "SME";
      let source: string = (cur as any)?.company_type_source ?? "account";
      if (isAdmin && data.companyTypeReset) { next = "SME"; source = "account"; }
      else if (isAdmin && data.companyType && data.companyType !== (cur as any)?.company_type) { next = data.companyType; source = "admin"; }
      else if (source !== "admin") { next = "SME"; source = "account"; }
      patch.company_type = next; patch.company_type_source = source;
      if (next !== (cur as any)?.company_type) {
        await logActivity(supabase, data.id, existing.tenant_id, userId, "COMPANY_TYPE_CHANGED", { from: (cur as any)?.company_type ?? null, to: next, source });
      }
    }
    if (data.businessAddress !== undefined) patch.business_address = emptyToNull(data.businessAddress);
    if (data.contactNumber !== undefined) patch.contact_number = emptyToNull(data.contactNumber);
    if (data.address) Object.assign(patch, addrCols(data.address));
    if (data.registeredName !== undefined) patch.registered_name = emptyToNull(data.registeredName);
    if (data.thaiName !== undefined) patch.thai_name = data.thaiName;
    if (data.englishName !== undefined) patch.english_name = data.englishName;
    if (data.registeredNumber !== undefined) patch.registered_number = emptyToNull(data.registeredNumber);
    if (data.companySize !== undefined) patch.company_size = emptyToNull(data.companySize);
    if (data.lastYearRevenue !== undefined) patch.last_year_revenue = emptyToNull(data.lastYearRevenue);
    if (data.yearFounded !== undefined) patch.year_founded = data.yearFounded;
    if (data.email !== undefined) patch.email = data.email;
    if (data.headquarters !== undefined) patch.headquarters = data.headquarters;
    if (data.region !== undefined) patch.region = emptyToNull(data.region);
    if (data.linkedinUrl !== undefined) patch.linkedin_url = emptyToNull(data.linkedinUrl);
    if (data.investmentStage !== undefined) patch.investment_stage = data.investmentStage;
    if (data.productTags !== undefined) patch.product_tags = data.productTags;
    if (data.marketTags !== undefined) patch.market_tags = data.marketTags;
    if (data.productTagsTh !== undefined) patch.product_tags_th = data.productTagsTh;
    if (data.marketTagsTh !== undefined) patch.market_tags_th = data.marketTagsTh;
    if (data.shortDescriptionTh !== undefined) patch.short_description_th = data.shortDescriptionTh;
    if (data.longDescriptionTh !== undefined) patch.long_description_th = data.longDescriptionTh;
    if (data.regulatoryLicenses !== undefined) patch.regulatory_licenses = data.regulatoryLicenses;
    if (data.isoStandards !== undefined) patch.iso_standards = data.isoStandards;

    if (data.productTags !== undefined || data.marketTags !== undefined || data.productTagsTh !== undefined || data.marketTagsTh !== undefined || data.sectorPick !== undefined) {
      // Every English tag gets its Thai twin on save (typed Thai twins stay).
      const { data: tagsNow } = await supabase.from("startups").select("sector_pick,product_tags,product_tags_th,market_tags,market_tags_th").eq("id", data.id).maybeSingle();
      const cur = (tagsNow ?? {}) as Record<string, unknown>;
      const v = (k: string) => (patch[k] !== undefined ? patch[k] : cur[k]) as never;
      const { tagTwinPatch } = await import("./tag-twins.server");
      Object.assign(patch, await tagTwinPatch(
        { sector_pick: v("sector_pick"), product_tags: v("product_tags"), product_tags_th: v("product_tags_th"), market_tags: v("market_tags"), market_tags_th: v("market_tags_th") },
        cur as never,
      ));
    }
    const lock = await (await import("./identity-lock.server")).guardLockedIdentity(supabase, "startups", data.id, patch as Record<string, unknown>, context.userId, false);
    const { error } = await supabase.from("startups").update(patch as never).eq("id", data.id);
    if (error) throw new Error(error.message);

    // Clean up replaced/removed logo from storage (best-effort).
    if (
      data.logoPath !== undefined &&
      existing.logo_url &&
      existing.logo_url !== nextLogo
    ) {
      await removeStorageObjects(supabase, [existing.logo_url]);
    }

    if (data.founders !== undefined) await syncFounders(supabase, data.id, existing.tenant_id, data.founders);
    if (data.investorIds !== undefined) await syncInvestors(supabase, data.id, existing.tenant_id, data.investorIds);
    if (data.media !== undefined) {
      const media = [];
      for (const m of data.media) {
        media.push({
          ...m,
          image_path:
            (await relocateDraftPath(m.image_path, existing.tenant_id, data.id)) ??
            m.image_path,
        });
      }
      await syncMedia(supabase, data.id, existing.tenant_id, media);
    }


    if (data.status && data.status !== existing.status) {
      await logActivity(supabase, data.id, existing.tenant_id, userId, "STATUS_CHANGED", { from: existing.status, to: data.status });
    }
    if (data.visibility && data.visibility !== existing.visibility) {
      await logActivity(supabase, data.id, existing.tenant_id, userId, "VISIBILITY_CHANGED", { from: existing.visibility, to: data.visibility });
    }
    await logActivity(supabase, data.id, existing.tenant_id, userId, "STARTUP_UPDATED", patch);
    await lock.finish();
    return { ok: true };
  });

export const archiveStartup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase.from("startups").select("tenant_id").eq("id", data.id).maybeSingle();
    if (!row) throw new Error("Not found");
    const { error } = await supabase
      .from("startups")
      .update({ visibility: "Archived", updated_by: userId })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, data.id, row.tenant_id, userId, "VISIBILITY_CHANGED", { to: "Archived" });
    return { ok: true };
  });

// --- Helpers for the form ---

export const listTenantInvestors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ tenantId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("investors")
      .select("id, investor_name, website_url")
      .eq("tenant_id", data.tenantId)
      .order("investor_name");
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({
      id: r.id as string,
      name: r.investor_name as string,
      website: r.website_url as string | null,
    }));
  });

export const createStartupMediaUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      tenantId: z.string().uuid(),
      startupId: z.string().uuid().optional(),
      kind: z.enum(["logo", "slot-1", "slot-2", "slot-3", "founder"]),
      ext: z.string().regex(/^[a-z0-9]{2,5}$/i),
    }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const sb = supabase as any;
    // Sellers are business members, not tenant admins: check access here, then sign with the service client.
    const { data: canManage } = await sb.rpc("can_manage_startup", { _user_id: userId, _tenant_id: data.tenantId });
    let allowed = !!canManage;
    if (!allowed && data.startupId) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const [{ data: member }, { data: row }] = await Promise.all([
        sb.rpc("is_startup_member", { _user_id: userId, _startup_id: data.startupId }),
        (supabaseAdmin as any).from("startups").select("tenant_id").eq("id", data.startupId).maybeSingle(),
      ]);
      allowed = !!member && row?.tenant_id === data.tenantId;
    }
    if (!allowed) throw new Error("You can't add pictures to this business.");
    const startupSegment = data.startupId ?? "draft-" + crypto.randomUUID();
    const filename = `${data.kind}-${Date.now()}.${data.ext.toLowerCase()}`;
    const path = `${data.tenantId}/${startupSegment}/${filename}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUploadUrl(path);
    if (error) throw new Error(error.message);
    return { path, token: signed.token, signedUrl: signed.signedUrl };
  });

export const getStartupSignedUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ path: z.string().min(1) }).parse(input))
  .handler(async ({ context, data }) => {
    // Admin image-library pictures are anonymous marketplace art: any signed-in user may view them.
    if (/^library\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/i.test(data.path)) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: s } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(data.path, SIGN_TTL);
      return { url: s?.signedUrl ?? null };
    }
    const url = await signPath(context.supabase, data.path);
    return { url };
  });

/* ------------------------ Startup Investors page ------------------------- */

export interface StartupInvestorItem {
  id: string;
  investor_name: string;
  logo_signed_url: string | null;
  investor_type: string | null;
  country: string | null;
  short_description: string | null;
  website_url: string | null;
  preferred_stages: string[];
}

/** Full relationship data for the Startup Investors page. */
export const getStartupInvestors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;

    const { data: row, error } = await supabase
      .from("startups")
      .select("id, startup_name, logo_url, headquarters, city, sector, investment_stage, short_description, status, visibility")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Not found");

    const { data: linkRows } = await supabase
      .from("startup_investors")
      .select(
        "investors:investor_id(id, investor_name, logo_url, investor_type, country, short_description, website_url, preferred_stages)",
      )
      .eq("startup_id", data.id);

    type IRaw = {
      id: string; investor_name: string; logo_url: string | null; investor_type: string | null;
      country: string | null; short_description: string | null; website_url: string | null;
      preferred_stages: string[] | null;
    };
    const raw = ((linkRows ?? []) as unknown as Array<{ investors: IRaw | null }>)
      .map((r) => r.investors)
      .filter((v): v is IRaw => !!v);

    const signed = await signMany(
      supabase,
      [(row as { logo_url: string | null }).logo_url, ...raw.map((i) => i.logo_url)].filter(
        (p): p is string => !!p,
      ),
    );

    const investors: StartupInvestorItem[] = raw
      .map((i) => ({
        id: i.id,
        investor_name: i.investor_name,
        logo_signed_url: i.logo_url ? (signed[i.logo_url] ?? null) : null,
        investor_type: i.investor_type,
        country: i.country,
        short_description: i.short_description,
        website_url: i.website_url,
        preferred_stages: i.preferred_stages ?? [],
      }))
      .sort((a, b) => a.investor_name.localeCompare(b.investor_name));

    const r = row as unknown as {
      id: string; startup_name: string; logo_url: string | null; headquarters: string | null;
      city: string | null; sector: string | null; investment_stage: string | null;
      short_description: string | null; status: string | null; visibility: string | null;
    };

    return {
      startup: {
        id: r.id,
        startup_name: r.startup_name,
        logo_signed_url: r.logo_url ? (signed[r.logo_url] ?? null) : null,
        country: r.headquarters || r.city || null,
        sector: r.sector ?? null,
        investment_stage: r.investment_stage,
        short_description: r.short_description,
        status: r.status,
        visibility: r.visibility,
      },
      investors,
    };
  });

/**
 * Licence-name suggestions for the Edit Startup combobox: every licence name
 * already recorded in the chosen category, ordered by how many startups hold
 * it. Reads the existing `startups.regulatory_licenses` column — no new table.
 */
export const listLicenceSuggestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ category: z.enum(LICENCE_CATEGORIES) }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("startups")
      .select("regulatory_licenses")
      .limit(2000);
    if (error) throw new Error(error.message);

    const counts = new Map<string, { name: string; count: number }>();
    for (const r of (rows ?? []) as Array<{ regulatory_licenses: unknown }>) {
      for (const l of parseLicences(r.regulatory_licenses)) {
        if (l.category !== data.category) continue;
        const key = l.name.toLowerCase();
        const hit = counts.get(key);
        if (hit) hit.count += 1;
        else counts.set(key, { name: l.name, count: 1 });
      }
    }
    return [...counts.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
  });

/**
 * ISO-standard suggestions: every standard already recorded on any accessible
 * startup, so a value one user adds becomes a suggestion for the next.
 */
export const listIsoSuggestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("startups")
      .select("iso_standards")
      .limit(2000);
    if (error) throw new Error(error.message);

    const counts = new Map<string, { name: string; count: number }>();
    for (const r of (rows ?? []) as Array<{ iso_standards: unknown }>) {
      const list = Array.isArray(r.iso_standards) ? r.iso_standards : [];
      for (const raw of list) {
        const name = String(raw ?? "").trim();
        if (!name) continue;
        const key = name.toLowerCase();
        const hit = counts.get(key);
        if (hit) hit.count += 1;
        else counts.set(key, { name, count: 1 });
      }
    }
    return [...counts.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
  });
