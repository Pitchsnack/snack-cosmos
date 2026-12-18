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
};

export type ProfileCompanyResult = {
  /** The caller's businesses in My Company's order, for the picker when there are several. */
  companies: { id: string; label: string }[];
  company: ProfileCompany | null;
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
