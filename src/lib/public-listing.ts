import { answerHeadline, answerListingName } from "./sector-answer";
/**
 * Listing view (Marketplace listing) — pure builders shared by the seller
 * preview and the server's buyer read model. Everything is derived from the
 * wizard answers / private view; only the headline is written by the seller.
 */
import { findTermsIn, identityTerms, type EntryFacts } from "@/lib/hidden-profile";
import type { LastLoginStep } from "@/lib/last-login";
import { SELLER_SECTOR_EXAMPLES } from './seller-sector-examples';
import { composeDescription, initialDescriptionStory } from './description-story';

export interface ListingSource {
  startup_name: string;
  registered_name?: string | null;
  website_url?: string | null;
  email?: string | null;
  city?: string | null;
  headquarters?: string | null;
  company_type?: string | null;
  year_founded?: number | null;
  company_size?: string | null;
  last_year_revenue?: string | null;
  sector?: string | null;
  business_model?: string | null;
  product_tags?: string[] | null;
  market_tags?: string[] | null;
  product_tags_th?: string[] | null;
  market_tags_th?: string[] | null;
  long_description?: string | null;
  short_description?: string | null;
  regulatory_licenses?: { name: string }[] | null;
  iso_standards?: string[] | null;
  registered_verified?: boolean;
  people?: string[];
  /** The seller's Sector answer (type + kind); listing wording is written from it when complete. */
  sector_pick?: unknown;
}

export interface PublicListing {
  /** Card-sized cover address sent with Browse lists (undefined = look it up on the client, null = drawn cover). */
  coverUrl?: string | null;
  headline: string;
  description: string;
  productTags: string[];
  marketTags: string[];
  revenueBand: string | null;
  location: string | null;
  typeFounded: string | null;
  /** Seller's public Founded & size answer; no identity or exact financials. */
  yearFounded?: number | null;
  employees: string | null;
  certifications: string[];
  sector: string | null;
  subSector: string | null;
  verified: boolean;
  /** Admin checked the company registration (startups.registration_verified_at). */
  certified?: boolean;
  hasFinancials: boolean;
  codeName: string;
  refNo: string;
  coverArt: string | null;
  /** Uploaded cover picture (startup-media storage path); null = sector vector art. */
  coverImage: string | null;
  /** Sector image picked in Set public image (cover rule step 1). */
  publicImageId: string | null;
  live: boolean;
  publishedAt: string | null;
  /** Days since going live while under 14 (NEW); null otherwise. */
  newDays: number | null;
  /** Thai twins of the seller's texts; readers in Thai use them, falling back to English. */
  th?: { headline: string; description: string; highlights: string[]; customerProfile: string; productTags?: string[]; marketTags?: string[] };
  /** A PitchSnack private client (Control, Admin-owned). Only the flag is sent. */
  managed?: boolean;
  /** Owner/team last-login bucket (never a timestamp); null = no login on record. */
  lastLoginStep?: LastLoginStep | null;
  /** Seller-written public highlights (filled ones only, in order). */
  highlights?: string[];
  /** Seller-written anonymous customer profile (public). */
  customerProfile?: string;
}

export const HEADLINE_MAX = 90;
export const DESCRIPTION_MAX = 420;

export function factsFromSource(s: ListingSource): EntryFacts {
  return {
    startup_name: s.startup_name,
    registered_name: s.registered_name,
    website_url: s.website_url,
    city: null, // province is allowed in the public view
    year_founded: s.year_founded,
    company_size: null,
    last_year_revenue: null,
    people: s.people ?? [],
    customers: [],
  };
}

export function listingTerms(s: ListingSource) {
  const t = identityTerms(factsFromSource(s));
  if (s.email) t.push({ term: s.email, reason: "Email" });
  return t;
}

/** Revenue band exactly as chosen in the wizard; never the exact figure. */
export function revenueBand(raw?: string | null): string | null {
  const v = (raw ?? "").trim().replace(/^ต่ำกว่า\s*/, "Below ");
  if (!v) return null;
  if (/[–-]|under|over|below|\+/i.test(v)) return v;
  return null;
}

export function provinceOnly(city?: string | null, hq?: string | null) {
  const c = (city ?? "").split(",")[0].trim();
  if (c && c !== "Other province") return `${c}, Thailand`;
  return hq?.trim() || null;
}

export function decadeLabel(year?: number | null) {
  return year ? `${Math.floor(year / 10) * 10}s` : null;
}

export function employeesBand(size?: string | null) {
  const v = (size ?? "").trim();
  if (!v) return null;
  if (/more than/i.test(v)) return `${v.replace(/^more than/i, "More than")} employees`;
  return `${v.replace(/\s*-\s*/, "–")} employees`;
}

export function cleanTags(tags: string[] | null | undefined, terms: { term: string; reason: string }[]) {
  return (tags ?? []).filter((t) => t.trim() && findTermsIn(t, terms).length === 0);
}

const LEAD_VERB = /^(offers|provides|builds|develops|delivers|operates|runs|is|makes|sells|creates)\s+/i;

/** Removes company/product names and rewrites to start with "A …". */
export function suggestDescription(overview: string | null | undefined, terms: { term: string; reason: string }[]) {
  let t = (overview ?? "").trim().split(/(?<=[.!?])\s/)[0] ?? "";
  if (!t) return "";
  const hits = findTermsIn(t, terms);
  for (const h of [...hits].reverse()) t = t.slice(0, h.start) + t.slice(h.end);
  t = t.replace(/\s*,\s*,/g, ",").replace(/,\s*(enabling|that)/i, " that enables").replace(/\s{2,}/g, " ").trim();
  t = t.replace(/^[,\s]+/, "").replace(LEAD_VERB, "");
  t = t.replace(/^(a|an|the)\s+/i, "");
  if (!t) return "";
  const body = `${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  const out = `${/^[aeiou]/i.test(body) ? "An" : "A"} ${body}`.replace(/\s+,/g, ",");
  return out.length > DESCRIPTION_MAX ? `${out.slice(0, DESCRIPTION_MAX - 1).trimEnd()}…` : out;
}

const titleCase = (s: string) => s.replace(/\w\S*/g, (w) => (w.length <= 3 && /^(and|of|for|the|a)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)));

// ------------------------------------------------- activity profile (anonymous)

const MAKER_RE = /manufact|packag|factory|production|producer|industrial|textile|chemical|plastic|food|beverage|electronic|furniture|garment|steel|paper|print/i;
const TRADE_RE = /distribut|wholesal|trading|import|export|supply|retail/i;
const SERVICE_RE = /service|consult|software|platform|logistic|agency|clinic|education|maintenance|hospitality|tourism|repair|marketing/i;
const ROLE_WORD = /(manufacturer|producer|supplier|distributor|provider|operator|services|business|company|group)$/i;

const CUSTOMER_RE = /\b(b2b|b2c|oem|odm|wholesale|retail|e-?commerce|export|distributors?|corporate)\b/i;
const GENERIC_IND = /^(fmcg|sme|other|general|misc|b2b|b2c|industry|business)$/i;
const CATEGORY_WORDS = [
  "packaging", "logistics", "software", "beverage", "food", "textile", "garment", "furniture", "chemical",
  "cosmetics", "electronics", "construction", "agriculture", "pharmaceutical", "automotive", "printing",
  "plastics", "steel", "paper", "hospitality", "healthcare", "education", "energy", "apparel", "jewellery",
];
const GEO_RE = /\b(thailand|thai|asean|southeast asia|asia|domestic|international|global|export)\b/i;

export interface ActivityProfile {
  /** "Packaging Manufacturer" — never the company's own name. */
  noun: string;
  /** "Packaging" — the single core word used in code names. */
  core: string;
  role: "Manufacturer" | "Distributor" | "Provider" | "Business";
  verb: string;
  products: string[];
  markets: string[];
  customerTypes: string[];
  geo: string | null;
  certs: string[];
  decade: string | null;
  employees: string | null;
  revenue: string | null;
}

export function activityProfile(s: ListingSource): ActivityProfile {
  const terms = listingTerms(s);
  const products = cleanTags(s.product_tags, terms);
  const markets = cleanTags(s.market_tags, terms);
  const sector = (s.sector ?? "").trim();
  const base = (products[0] || sector || "Established").trim();
  const hay = [base, sector, s.business_model ?? "", products.join(" ")].join(" ");

  const role: ActivityProfile["role"] = MAKER_RE.test(hay)
    ? "Manufacturer"
    : TRADE_RE.test(hay)
      ? "Distributor"
      : SERVICE_RE.test(hay)
        ? "Provider"
        : "Business";
  const verb = role === "Manufacturer" ? "manufactures" : role === "Distributor" ? "supplies" : role === "Provider" ? "provides" : "operates in";

  const phrase = titleCase(base.split(/[,/&]| and /i)[0].trim().split(/\s+/).slice(0, 2).join(" "));
  const noun = ROLE_WORD.test(phrase) ? phrase : titleCase(`${phrase} ${role}`);

  // The code name uses the category noun (Packaging), not a leading adjective (Flexible)
  // and not a vague industry label (FMCG, SME).
  const words = phrase.split(/\s+/);
  const scan = [...products, sector, s.business_model ?? ""].join(" ");
  const known = CATEGORY_WORDS.find((w) => new RegExp(`\\b${w}`, "i").test(scan));
  const fallback = ((!GENERIC_IND.test(sector) && sector) || words[words.length - 1] || "Business")
    .split(/[,/&]| and /i)[0]
    .trim()
    .split(/\s+/)
    .slice(-1)[0];
  const core = titleCase(known ?? fallback);

  const geoTag = markets.find((m) => GEO_RE.test(m));
  const geo = provinceOnly(s.city, s.headquarters) || geoTag || s.headquarters || null;

  return {
    noun,
    core,
    role,
    verb,
    products: products.slice(0, 4),
    markets,
    customerTypes: markets.filter((m) => CUSTOMER_RE.test(m)).slice(0, 3),
    geo,
    certs: certificationsOf(s).slice(0, 4),
    decade: decadeLabel(s.year_founded),
    employees: employeesBand(s.company_size),
    revenue: revenueBand(s.last_year_revenue),
  };
}

const GEO_ADJ = (geo: string | null) =>
  !geo ? "" : /thai/i.test(geo) ? "Thai" : /asean|southeast/i.test(geo) ? "ASEAN" : titleCase(geo.split(",")[0].trim());

/**
 * geo: region shown in the public view (used instead of the exact city).
 * guard: extra identity terms the generated text must never contain.
 */
export interface SuggestOpts {
  /** Opt-in native Thai strengths; existing Listing Identity callers remain English. */
  language?: 'en' | 'th';
  /** Wizard suggestions must not infer repeat customers or in-house capabilities. */
  factsOnly?: boolean;
  geo?: string | null;
  guard?: { term: string; reason: string }[];
}

/** Removes guarded identity terms and tidies the leftover punctuation. */
function scrub(text: string, guard?: { term: string; reason: string }[]) {
  let t = text;
  if (guard?.length) for (const h of [...findTermsIn(t, guard)].reverse()) t = t.slice(0, h.start) + t.slice(h.end);
  return t
    .replace(/\s*,\s*,/g, ",")
    .replace(/\b(in|across|of)\s*,\s*/gi, "$1 ")
    .replace(/\b(in|across|based in)\s+(?=[.,]|$)/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,])/g, "$1")
    .replace(/,\s*\./g, ".")
    .trim()
    .replace(/[,\s]+$/, "");
}

const applyGeo = (a: ActivityProfile, o?: SuggestOpts) => (o && o.geo !== undefined ? { ...a, geo: o.geo } : a);

/** Sector-true, anonymous deal code names — e.g. "Project Thai Packaging". */
export function suggestCodeNames(s: ListingSource, o?: SuggestOpts): string[] {
  const a = applyGeo(activityProfile(s), o);
  const terms = [...listingTerms(s), ...(o?.guard ?? [])];
  const geo = GEO_ADJ(a.geo);
  const qualifier = a.certs.length ? "Certified" : a.customerTypes[0] ? titleCase(a.customerTypes[0]) : "Industrial";
  const family = a.role === "Manufacturer" ? "Industries" : a.role === "Distributor" ? "Trading" : a.role === "Provider" ? "Services" : "Group";
  const out = [
    geo && `${geo} ${a.core}`,
    `${a.core} ${a.role}`,
    `${qualifier} ${a.core}`,
    `${a.core} ${family}`,
  ]
    .filter(Boolean)
    .map((x) => `Project ${titleCase(String(x)).replace(/\s{2,}/g, " ").trim()}`)
    .filter((x) => findTermsIn(x, terms).length === 0);
  return [...new Set(out)];
}

export function suggestCodeNameFor(s: ListingSource, index = 0): string {
  const fromAnswer = answerListingName(s.sector_pick);
  if (fromAnswer) return fromAnswer;
  const list = suggestCodeNames(s);
  return list.length ? list[index % list.length] : "Project Confidential Business";
}

/** Descriptive, anonymous headline built from the business profile. */
export function suggestHeadline(s: ListingSource, o?: SuggestOpts) {
  const fromAnswer = answerHeadline(s.sector_pick, s.iso_standards ?? [], o?.language === "th" ? "th" : "en");
  if (fromAnswer) return fromAnswer;
  const a = applyGeo(activityProfile(s), o);
  if (o?.language === "th") {
    const examples = SELLER_SECTOR_EXAMPLES.find((row) => row.sector === s.sector);
    const sector = examples?.thai || a.products.find((tag) => /[\u0E00-\u0E7F]/.test(tag)) || a.core;
    const geoMap: Record<string, string> = { Bangkok: "กรุงเทพฯ", Nonthaburi: "นนทบุรี", Thailand: "ประเทศไทย", "Thailand, Thailand": "ประเทศไทย" };
    const geo = a.geo ? geoMap[a.geo] ?? geoMap[a.geo.split(",")[0]] ?? (/[\u0E00-\u0E7F]/.test(a.geo) ? a.geo : "") : "";
    const credentials = a.certs.length ? ` ที่ได้รับ${a.certs.slice(0, 2).join(" และ")}` : a.decade ? ` ที่ดำเนินงานตั้งแต่ทศวรรษ ${a.decade.replace("s", "")}` : "";
    return Array.from(scrub(`ธุรกิจ${sector}${geo ? `ใน${geo}` : ""}${credentials}`, [...listingTerms(s), ...(o?.guard ?? [])])).slice(0, 100).join("").trimEnd();
  }
  const credential = a.certs.some((c) => /^ISO/i.test(c))
    ? "ISO-Certified"
    : a.certs.length
      ? "Licensed"
      : s.year_founded && new Date().getFullYear() - s.year_founded >= 10
        ? "Established"
        : "";
  const rawGeo = GEO_ADJ(a.geo);
  const geo = rawGeo && !findTermsIn(rawGeo, o?.guard ?? []).length ? rawGeo : "";
  const audience = a.customerTypes[0] ? `Serving ${titleCase(a.customerTypes[0])} Clients` : "";
  const parts = scrub([credential, geo && !new RegExp(geo, "i").test(a.noun) ? geo : "", a.noun].filter(Boolean).join(" "), o?.guard);
  const full = scrub([parts, audience].filter(Boolean).join(" "), o?.guard);
  const h = titleCase(full || "Established Business");
  const capped = h.length > HEADLINE_MAX ? titleCase(parts).slice(0, HEADLINE_MAX).trimEnd() : h;
  return capped.split(/\s+/).slice(0, 15).join(" ");
}

/** A brand-new anonymous description written from the profile, never from the company's own text. */
export function suggestBusinessDescription(s: ListingSource, o?: SuggestOpts) {
  const a = applyGeo(activityProfile(s), o);
  const terms = [...listingTerms(s), ...(o?.guard ?? [])];
  const where = a.geo ? ` based in ${a.geo}` : "";
  const since = a.decade ? `, operating since the ${a.decade}` : "";
  const noun = a.noun.toLowerCase();
  const sentences: string[] = [`${/^[aeiou]/i.test(noun) ? "An" : "A"} ${noun}${where}${since}.`];
  if (a.products.length) sentences.push(`The business ${a.verb} ${listOf(a.products.map(lower))}.`);
  const buyers = a.markets.filter((m) => !GEO_RE.test(m)).slice(0, 3).map(lower);
  const reach = a.markets.filter((m) => GEO_RE.test(m)).slice(0, 2).map(lower);
  if (buyers.length || reach.length) {
    sentences.push(
      [
        buyers.length ? `It serves ${listOf(buyers)} customers` : "It sells",
        reach.length ? ` across ${listOf(reach)} markets` : "",
      ].join("") + ".",
    );
  }
  if (a.certs.length) sentences.push(`Operations hold ${listOf(a.certs)}.`);
  const scale = [a.employees, a.revenue ? `annual revenue of ${a.revenue}` : null].filter(Boolean);
  if (scale.length) sentences.push(`The company reports ${listOf(scale as string[])}.`);

  let out = "";
  for (const raw of sentences) {
    const t = `${scrub(raw, terms).replace(/\.$/, "")}.`;
    if (!t || t === ".") continue;
    const next = out ? `${out} ${t}` : t;
    if (next.length > DESCRIPTION_MAX) continue;
    out = next;
  }
  return out;
}

/**
 * Three anonymous highlight bullets:
 * 1. track record & scale, 2. capabilities & quality, 3. markets & clients.
 */
export function suggestHighlights(s: ListingSource, o?: SuggestOpts): string[] {
  const a = applyGeo(activityProfile(s), o);
  const terms = [...listingTerms(s), ...(o?.guard ?? [])];
  const buyers = a.markets.filter((m) => !GEO_RE.test(m)).slice(0, 3).map(lower);
  const reach = a.markets.filter((m) => GEO_RE.test(m)).slice(0, 2).map(lower);

  if (o?.language === 'th') {
    const examples = SELLER_SECTOR_EXAMPLES.find(row => row.sector === s.sector);
    const pairs = SELLER_SECTOR_EXAMPLES.flatMap(row => [...row.products, ...row.who]);
    const thaiTag = (text: string) => /[\u0E00-\u0E7F]/.test(text) ? text : pairs.find(pair => pair[0].toLowerCase() === text.toLowerCase())?.[1] ?? '';
    const products = a.products.map(thaiTag).filter(Boolean);
    const markets = a.markets.map(text => ({ Thailand:'ประเทศไทย', ASEAN:'อาเซียน', Worldwide:'ทั่วโลก' }[text as 'Thailand' | 'ASEAN' | 'Worldwide'] ?? thaiTag(text))).filter(Boolean);
    const one = a.decade ? `ดำเนินธุรกิจตั้งแต่ทศวรรษ ${a.decade.replace('s','')}` : `ดำเนินธุรกิจในกลุ่ม${examples?.thai ?? 'ธุรกิจทั่วไป'}`;
    const two = products.length ? `สินค้าและบริการ ได้แก่ ${products.join(' และ ')}` : `ดำเนินงานในกลุ่ม${examples?.thai ?? 'ธุรกิจทั่วไป'}`;
    const three = markets.length ? `ให้บริการตลาดและกลุ่มลูกค้า ได้แก่ ${markets.join(' และ ')}` : `ให้บริการด้าน${products[0] ?? examples?.thai ?? 'ธุรกิจ'}ในประเทศไทย`;
    return [one, two, three].map(text => {
      const clean = scrub(text, terms);
      return clean.endsWith('ทศวรรษ') ? scrub(`ดำเนินธุรกิจในกลุ่ม${examples?.thai ?? 'ธุรกิจทั่วไป'}`, terms) : clean;
    });
  }

  const one = [
    a.decade ? `Operating since the ${a.decade}` : `Established ${a.noun.toLowerCase()}`,
    a.employees ? `with ${a.employees.toLowerCase()}` : "",
    a.geo ? `in ${a.geo}` : "",
    a.revenue ? `and annual revenue of ${a.revenue}` : "",
  ].filter(Boolean).join(" ");

  const two = a.certs.length
    ? `${listOf(a.certs)} ${a.role === "Manufacturer" ? "certified production" : "certified operations"}${a.products.length ? ` of ${listOf(a.products.map(lower))}` : ""}`
    : a.products.length
      ? `${titleCase(a.role)} of ${listOf(a.products.map(lower))}`
      : o?.factsOnly ? `Operations in ${s.sector || a.core}` : `${a.noun} with in-house capability`;

  const three = [
    buyers.length ? `Serving ${listOf(buyers)} customers` : o?.factsOnly ? `Products and services in ${s.sector || a.core}` : `Serving a repeat customer base`,
    reach.length ? `across ${listOf(reach)} markets` : a.geo ? `in ${a.geo}` : "",
  ].filter(Boolean).join(" ");

  return [one, two, three].map((raw) => scrub(raw, terms));
}

/** Anonymous customer summary — buyer types and reach only, never client names. */
export function suggestCustomersSummary(s: ListingSource, o?: SuggestOpts) {
  const a = applyGeo(activityProfile(s), o);
  const terms = [...listingTerms(s), ...(o?.guard ?? [])];
  const buyers = a.markets.filter((m) => !GEO_RE.test(m)).slice(0, 4).map(lower);
  const reach = a.markets.filter((m) => GEO_RE.test(m)).slice(0, 2).map(lower);

  const first = [
    buyers.length ? `The customer base is made up of ${listOf(buyers)} buyers` : "The customer base is made up of business buyers",
    reach.length ? ` across ${listOf(reach)}` : a.geo ? ` in ${a.geo}` : "",
  ].join("") + ".";
  const second = a.products.length
    ? `Most work is repeat business on ${listOf(a.products.slice(0, 3).map(lower))}, under supply arrangements rather than one-off orders.`
    : `Most revenue comes from repeat accounts on ongoing supply arrangements rather than one-off orders.`;
  const third = a.certs.length ? `Buyers are audited accounts that require ${listOf(a.certs)}.` : "";

  let out = "";
  for (const raw of [first, second, third]) {
    const t = scrub(raw, terms);
    if (!t || t === ".") continue;
    const next = out ? `${out} ${t}` : t;
    if (next.length > 420) continue;
    out = next;
  }
  return out;
}


function listOf(items: string[]) {
  const v = items.map((x) => x.trim()).filter(Boolean);
  if (v.length <= 1) return v[0] ?? "";
  return `${v.slice(0, -1).join(", ")} and ${v[v.length - 1]}`;
}

/** Lower-cases a tag unless it is an acronym or a proper place/standard name. */
function lower(t: string) {
  return t
    .split(" ")
    .map((w) => (w.length <= 4 && w === w.toUpperCase() ? w : /^(thailand|asean|asia|europe|japan|china)$/i.test(w) ? w : w.toLowerCase()))
    .join(" ");
}

/** The listing's texts in the reader's language (Thai falls back to English per field). */
export function listingText(l: Pick<PublicListing, "headline" | "description"> & { th?: PublicListing["th"]; highlights?: string[]; customerProfile?: string; productTags?: string[]; marketTags?: string[] }, lang: string) {
  const th = l.th;
  const own = lang === "th" ? th : undefined;
  return {
    headline: own?.headline || l.headline || th?.headline || "",
    description: own?.description || l.description || th?.description || "",
    highlights: own?.highlights?.length ? own.highlights : l.highlights?.length ? l.highlights : th?.highlights ?? [],
    customerProfile: own?.customerProfile || l.customerProfile || th?.customerProfile || "",
    productTags: lang === "th"
      ? th?.productTags?.length ? th.productTags : l.productTags ?? []
      : l.productTags?.length ? l.productTags : th?.productTags ?? [],
    marketTags: lang === "th"
      ? th?.marketTags?.length ? th.marketTags : l.marketTags ?? []
      : l.marketTags?.length ? l.marketTags : th?.marketTags ?? [],
  };
}

export function certificationsOf(s: ListingSource) {
  return [
    ...(s.iso_standards ?? []).map((x) => x.split(" – ")[0]),
    ...(s.regulatory_licenses ?? []).map((l) => l.name.replace(/ promotion$/i, " promoted")),
  ];
}

export function buildPublicListing(
  s: ListingSource,
  p: {
    headline?: string | null;
    description?: string | null;
    highlights?: string[] | null;
    customers_summary?: string | null;
    product_tags?: string[] | null;
    market_tags?: string[] | null;
    code_name?: string | null;
    ref_no?: string | null;
    cover_art?: string | null;
    cover_image_url?: string | null;
    public_image_id?: string | null;
    live?: boolean;
    published_at?: string | null;
    headline_th?: string | null;
    description_th?: string | null;
    highlights_th?: string[] | null;
    customers_summary_th?: string | null;
    owner_stays?: "yes" | "no" | null;
    handover_months?: number | null;
  } | null,
  hasFinancials: boolean,
): PublicListing {
  const terms = listingTerms(s);
  const typ = s.company_type?.trim() || null;
  const dec = decadeLabel(s.year_founded);
  return {
    headline: p?.headline?.trim() || "",
    description: p?.description?.trim() || composeDescription(initialDescriptionStory("", null, "en", s, { stays: p?.owner_stays, months: p?.handover_months })) || suggestDescription(s.long_description || s.short_description, terms),
    highlights: (p?.highlights ?? []).map((h) => h?.trim() ?? "").filter(Boolean).slice(0, 4),
    customerProfile: p?.customers_summary?.trim() || "",
    productTags: cleanTags(p?.product_tags ?? s.product_tags, terms),
    // MARKETS = the company's Market Tags (Edit information › Industry & Market); older listing copies are the fallback.
    marketTags: cleanTags(s.market_tags?.length ? s.market_tags : p?.market_tags ?? [], terms),
    revenueBand: revenueBand(s.last_year_revenue),
    location: provinceOnly(s.city, s.headquarters),
    typeFounded: [typ, dec ? `Founded ${dec}` : null].filter(Boolean).join(" · ") || null,
    yearFounded: s.year_founded ?? null,
    employees: employeesBand(s.company_size),
    certifications: certificationsOf(s),
    sector: s.sector ?? null,
    subSector: s.business_model ?? null,
    verified: !!s.registered_verified,
    hasFinancials,
    // No name yet: the ref shows wherever the name would.
    codeName: p?.code_name || p?.ref_no || "",
    refNo: p?.ref_no ?? "",
    coverArt: p?.cover_art ?? null,
    // Public image is set by Admin and only shows once a version has been approved.
    coverImage: p?.live ? p?.cover_image_url ?? null : null,
    publicImageId: p?.public_image_id ?? null,
    live: !!p?.live,
    publishedAt: p?.published_at ?? null,
    newDays: newDaysOf(p?.live ? p?.published_at : null),
    th: {
      headline: p?.headline_th?.trim() || "",
      description: p?.description_th?.trim() || "",
      highlights: (p?.highlights_th ?? []).map((h) => h?.trim() ?? "").filter(Boolean).slice(0, 4),
      customerProfile: p?.customers_summary_th?.trim() || "",
      productTags: cleanTags(s.product_tags_th, terms),
      marketTags: cleanTags(s.market_tags_th, terms),
    },
  };
}

/** Identity check over the public text (headline, description, tags). */
export function checkListing(l: Pick<PublicListing, "headline" | "description" | "productTags" | "marketTags">, terms: { term: string; reason: string }[]) {
  const words = new Set<string>();
  for (const t of [l.headline, l.description, ...l.productTags, ...l.marketTags]) for (const h of findTermsIn(t ?? "", terms)) words.add(h.term);
  return [...words];
}

/** A listing is NEW while now - publishedAt < 14 days. */
export function newDaysOf(publishedAt: string | null | undefined): number | null {
  if (!publishedAt) return null;
  const ms = Date.now() - new Date(publishedAt).getTime();
  if (!(ms >= 0) || ms >= 14 * 864e5) return null;
  return Math.floor(ms / 864e5);
}
