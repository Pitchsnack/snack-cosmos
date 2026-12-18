/**
 * My Profile › Company part (sellers). Browser-safe projection of the seller's own
 * business: registered details are read-only, only the business website is editable.
 */
export type ProfileCompany = {
  id: string;
  /** Name in the switcher list (My Company's own name). */
  label: string;
  name: string | null;
  nameTh: string | null;
  registrationNumber: string | null;
  address: string | null;
  addressTh: string | null;
  yearFounded: number | null;
  companyType: string | null;
  /** The business's website: startups.website_url, the value My Company shows and saves. */
  website: string | null;
  websiteEditable?: boolean;
  /** Whose company this is; decides where the website saves. Sellers when absent. */
  kind?: ProfileCompanySide;
};

export type ProfileCompanySide = "seller" | "buyer" | "advisor";

export type ProfileCompanyResult = {
  /** The caller's businesses in My Company's order, for the picker when there are several. */
  companies: { id: string; label: string }[];
  company: ProfileCompany | null;
  /** An Individual Investor: no company and no registration number, so no Company part. */
  individual?: boolean;
};

type Row = Record<string, unknown> | null | undefined;
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Register record first; with no record, the business profile's own values. */
export function projectProfileCompany(startup: Row, record: Row): ProfileCompany | null {
  if (!startup || typeof startup["id"] !== "string") return null;
  const s = startup;
  const profileName = text(s["registered_name"]) ?? text(s["startup_name"]);
  const recEn = text(record?.["legal_name_en"]);
  const recTh = text(record?.["legal_name_th"]);
  const lines = [
    text(s["address_line2"]),
    text(s["address_line1"]),
    text(s["address_city_district"]),
    [text(s["address_province_state"]), text(s["postal_code"])].filter(Boolean).join(" ") || null,
  ]
    .filter(Boolean)
    .join(", ");
  const profileAddress = text(s["business_address"]) ?? text(lines);
  const recAddress = text(record?.["head_office_address_th"]);
  const year = Number(s["year_founded"]);
  return {
    id: String(s["id"]),
    label: text(s["startup_name"]) ?? profileName ?? "—",
    name: recEn ?? recTh ?? profileName,
    nameTh: recTh ?? recEn ?? text(s["startup_name_th"]) ?? profileName,
    registrationNumber: text(s["registered_number"]),
    address: recAddress ?? profileAddress,
    addressTh: recAddress ?? text(s["business_address_th"]) ?? profileAddress,
    yearFounded: Number.isInteger(year) && year > 0 ? year : null,
    companyType: text(s["company_type"]),
    website: text(s["website_url"]),
  };
}

/** The website to store: null when emptied; throws on a value that is not a web address. */
export function websiteToSave(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  let ok = false;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    ok = /^[^.\s]+(\.[^.\s]+)+$/.test(u.hostname);
  } catch {
    ok = false;
  }
  if (!ok || v.length > 2048) throw new Error("Enter a valid website address");
  return v;
}

/** Control never falls back to managed-client facts; only its confirmed account register. */
export function projectControlCompany(
  userId: string,
  registrationNumber: string,
  info: Row,
  ownStartup: Row,
): ProfileCompany {
  const date = text(info?.["registration_date"]);
  const year = date && /^\d{4}-/.test(date) ? Number(date.slice(0, 4)) : null;
  return {
    id: text(ownStartup?.["id"]) ?? userId,
    label: text(info?.["legal_name_en"]) ?? text(info?.["legal_name_th"]) ?? "—",
    name: text(info?.["legal_name_en"]) ?? text(info?.["legal_name_th"]),
    nameTh: text(info?.["legal_name_th"]) ?? text(info?.["legal_name_en"]),
    registrationNumber,
    yearFounded: year && year > 0 ? year : null,
    address: text(info?.["head_office_address_th"]),
    addressTh: text(info?.["head_office_address_th"]),
    companyType: text(info?.["legal_entity_type_th"]),
    website: text(ownStartup?.["website_url"]) ?? text(info?.["website"]),
    websiteEditable: !!ownStartup,
  };
}

type Info = { en: string | null; th: string | null; address: string | null };
const recordInfo = (info: Row): Info => ({
  en: text(info?.["legal_name_en"]),
  th: text(info?.["legal_name_th"]),
  address: text(info?.["head_office_address_th"]),
});
const yearOf = (v: unknown) => {
  const y = Number(v);
  return Number.isInteger(y) && y > 0 ? y : null;
};
const joined = (parts: unknown[]) => text(parts.map(text).filter(Boolean).join(", "));

/** Buyer's own company: register record first, else the investor profile's own values. */
export function projectBuyerCompany(investor: Row, info: Row): ProfileCompany | null {
  if (!investor || typeof investor["id"] !== "string") return null;
  const i = investor;
  const r = recordInfo(info);
  const name = text(i["investor_name"]);
  const address =
    text(i["business_address"]) ??
    joined([
      i["address_line2"],
      i["address_line1"],
      i["address_city_district"],
      [text(i["address_province_state"]), text(i["postal_code"])].filter(Boolean).join(" "),
    ]);
  return {
    id: String(i["id"]),
    kind: "buyer",
    label: name ?? "—",
    name: r.en ?? r.th ?? name,
    nameTh: r.th ?? r.en ?? text(i["investor_name_th"]) ?? name,
    registrationNumber: text(i["registration_no"]),
    address: r.address ?? address,
    addressTh: r.address ?? text(i["address_th"]) ?? address,
    yearFounded: yearOf(i["year_founded"]),
    companyType: null,
    website: text(i["website_url"]),
  };
}

/** Advisor's own firm: register record first, else the firm's own values. */
export function projectAdvisorCompany(firm: Row, info: Row): ProfileCompany | null {
  if (!firm || typeof firm["id"] !== "string") return null;
  const f = firm;
  const r = recordInfo(info);
  const name = text(f["name"]);
  const address = joined([
    f["addr_unit"],
    f["addr_street"],
    f["addr_subdistrict"],
    f["addr_district"],
    [text(f["addr_province"]), text(f["addr_postal"])].filter(Boolean).join(" "),
  ]);
  return {
    id: String(f["id"]),
    kind: "advisor",
    label: name ?? "—",
    name: r.en ?? r.th ?? name,
    nameTh: r.th ?? r.en ?? text(f["name_th"]) ?? name,
    registrationNumber: text(f["registration_no"]),
    address: r.address ?? address,
    addressTh: r.address ?? text(f["address_th"]) ?? address,
    yearFounded: yearOf(f["year_founded"]),
    companyType: null,
    website: text(f["website"]),
  };
}
