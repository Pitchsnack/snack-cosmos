/* eslint-disable @typescript-eslint/no-explicit-any -- service-client rows are projected to a typed DTO */
import {
  projectAdvisorCompany,
  projectBuyerCompany,
  projectProfileCompany,
  projectControlCompany,
  websiteToSave,
  type ProfileCompanyResult,
  type ProfileCompanySide,
} from "./my-profile-company";
import { controlUserIds, sellerStartupIdsFor } from "./control-clients.server";
import { scopeStartupIds } from "./workspace-scope.server";

const COLS =
  "id,startup_name,startup_name_th,registered_name,registered_number,year_founded,company_type,website_url," +
  "business_address,business_address_th,address_line1,address_line2,address_city_district,address_province_state,postal_code,updated_at";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Account registration only for Control; ordinary sellers retain their own workspace scope. */
async function controlRegistration(sb: any, userId: string) {
  const { data, error } = await sb
    .from("signup_answers")
    .select("reg_no,registered_at,profile_id,role")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not load account registration");
  return data?.registered_at && data?.reg_no ? data : null;
}

async function controlOwnRows(sb: any, userId: string, registration: any) {
  if (!registration?.profile_id || registration.role !== "seller") return [];
  const { data, error } = await sb
    .from("startups")
    .select(COLS)
    .eq("id", registration.profile_id)
    .eq("created_by", userId)
    .eq("registered_number", registration.reg_no)
    .is("buyer_company_reg", null);
  if (error) throw new Error("Could not load account company");
  return data ?? [];
}
export async function myProfileCompanyRows(userId: string, client?: any): Promise<any[]> {
  const sb = client ?? (await admin());
  if ((await controlUserIds(sb, [userId])).has(userId)) {
    return controlOwnRows(sb, userId, await controlRegistration(sb, userId));
  }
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

const INVESTOR_COLS =
  "id,investor_name,investor_name_th,registration_no,year_founded,website_url,business_address,address_th," +
  "address_line1,address_line2,address_city_district,address_province_state,postal_code";
const FIRM_COLS =
  "id,name,name_th,registration_no,year_founded,website,address_th," +
  "addr_unit,addr_street,addr_subdistrict,addr_district,addr_province,addr_postal";

/** The stored company-register facts for a registration number, if any. */
async function registerInfo(sb: any, registrationNo: unknown) {
  const reg = typeof registrationNo === "string" ? registrationNo.trim() : "";
  if (!reg) return null;
  const { data } = await sb
    .from("dbd_company_records")
    .select("data")
    .eq("registration_number", reg)
    .maybeSingle();
  return data?.data?.info ?? null;
}

/** The buyer's own (primary) investor profile; an Individual Investor has no company. */
async function myBuyerCompany(sb: any, userId: string) {
  const { data: bp } = await sb
    .from("buyer_profiles")
    .select("investor_id,buyer_relation")
    .eq("user_id", userId)
    .eq("is_primary", true)
    .maybeSingle();
  if (bp?.buyer_relation === "individual") return { individual: true as const, row: null };
  if (!bp?.investor_id) return { individual: false as const, row: null };
  const { data } = await sb
    .from("investors")
    .select(INVESTOR_COLS)
    .eq("id", bp.investor_id)
    .maybeSingle();
  return { individual: false as const, row: data ?? null };
}

/** The advisor's own firm: the first one they made, the first in My Company's order. */
async function myAdvisorFirm(sb: any, userId: string) {
  const { data } = await sb
    .from("advisor_firms")
    .select(FIRM_COLS)
    .eq("owner_user_id", userId)
    .order("created_at")
    .order("id")
    .limit(1);
  return data?.[0] ?? null;
}

export async function loadMyProfileCompany(
  userId: string,
  wanted?: string | null,
  side: ProfileCompanySide = "seller",
): Promise<ProfileCompanyResult> {
  const sb = await admin();
  if ((await controlUserIds(sb, [userId])).has(userId)) {
    const registration = await controlRegistration(sb, userId);
    if (!registration) return { companies: [], company: null };
    const { data, error } = await sb
      .from("dbd_company_records")
      .select("data")
      .eq("registration_number", registration.reg_no)
      .maybeSingle();
    if (error) throw new Error("Could not load account company register");
    const ownRows = await controlOwnRows(sb, userId, registration);
    return {
      companies: [],
      company: projectControlCompany(userId, registration.reg_no, data?.data?.info, ownRows[0]),
    };
  }
  if (side === "buyer") {
    const mine = await myBuyerCompany(sb, userId);
    if (mine.individual) return { companies: [], company: null, individual: true };
    const info = await registerInfo(sb, mine.row?.registration_no);
    return { companies: [], company: projectBuyerCompany(mine.row, info) };
  }
  if (side === "advisor") {
    const firm = await myAdvisorFirm(sb, userId);
    const info = await registerInfo(sb, firm?.registration_no);
    return { companies: [], company: projectAdvisorCompany(firm, info) };
  }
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

/**
 * Saves the buyer's or advisor's company website: investors.website_url or advisor_firms.website,
 * the value My Company shows. Only the caller's own company; Control's account company is never a client.
 */
export async function saveMyProfileSideWebsite(
  userId: string,
  side: "buyer" | "advisor",
  id: string,
  raw: string | null,
) {
  const website = websiteToSave(raw);
  const sb = await admin();
  const refuse = () => new Error("You can't change this company");
  if ((await controlUserIds(sb, [userId])).has(userId)) throw refuse();
  if (side === "buyer") {
    const mine = await myBuyerCompany(sb, userId);
    if (!mine.row || mine.row.id !== id) throw refuse();
    const { data, error } = await sb
      .from("investors")
      .update({ website_url: website, updated_by: userId })
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) throw refuse();
    return { ok: true as const, website };
  }
  const firm = await myAdvisorFirm(sb, userId);
  if (!firm || firm.id !== id) throw refuse();
  const { data, error } = await sb
    .from("advisor_firms")
    .update({ website })
    .eq("id", id)
    .eq("owner_user_id", userId)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw refuse();
  return { ok: true as const, website };
}
