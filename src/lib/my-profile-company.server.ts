/* eslint-disable @typescript-eslint/no-explicit-any -- service-client rows are projected to a typed DTO */
import {
  projectProfileCompany,
  websiteToSave,
  type ProfileCompanyResult,
} from "./my-profile-company";
import { sellerStartupIdsFor } from "./control-clients.server";
import { scopeStartupIds } from "./workspace-scope.server";

const COLS =
  "id,startup_name,startup_name_th,registered_name,registered_number,year_founded,company_type,website_url," +
  "business_address,business_address_th,address_line1,address_line2,address_city_district,address_province_state,postal_code,updated_at";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/**
 * The caller's own businesses only (member, or Control for its clients, narrowed to the
 * workspace picked in the switcher), never a buyer-report company. This is the whole access rule: the
 * Company part is never read for anyone else's business.
 */
export async function myProfileCompanyRows(userId: string, client?: any): Promise<any[]> {
  const sb = client ?? (await admin());
  // Members' own businesses; an ownership agent only for Control clients (the shared rule).
  const ids = await scopeStartupIds(userId, await sellerStartupIdsFor(sb, userId));
  if (!ids.length) return [];
  const { data } = await sb
    .from("startups")
    .select(COLS)
    .in("id", ids)
    .is("buyer_company_reg", null)
    .order("updated_at", { ascending: false })
    .order("id");
  return data ?? [];
}

export async function loadMyProfileCompany(
  userId: string,
  wanted?: string | null,
): Promise<ProfileCompanyResult> {
  const sb = await admin();
  const rows = await myProfileCompanyRows(userId, sb);
  const row = rows.find((r) => r.id === wanted) ?? rows[0] ?? null;
  let record: any = null;
  if (row) {
    const { data } = await sb
      .from("company_info_th")
      .select("legal_name_en,legal_name_th,head_office_address_th")
      .eq("startup_id", row.id)
      .limit(1)
      .maybeSingle();
    record = data ?? null;
  }
  return {
    companies: rows.map((r) => ({
      id: r.id as string,
      label: (r.startup_name || r.registered_name || "—") as string,
    })),
    company: projectProfileCompany(row, record),
  };
}

/** Saves the business's website (startups.website_url) through the caller's own access rules. */
export async function saveMyProfileCompanyWebsite(
  userClient: any,
  userId: string,
  startupId: string,
  raw: string | null,
) {
  const website = websiteToSave(raw);
  const rows = await myProfileCompanyRows(userId);
  if (!rows.some((r) => r.id === startupId)) throw new Error("You can't change this company");
  const { data, error } = await userClient
    .from("startups")
    .update({ website_url: website, updated_by: userId })
    .eq("id", startupId)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("You can't change this company");
  return { ok: true as const, website };
}
