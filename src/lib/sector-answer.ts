/**
 * The seller's Sector answer (sector_pick): type + kind (or the last tile's own words),
 * the two tags it puts first, the Website step's examples, and Part B's wording.
 * Browser-safe and pure; stored shape: { type, kind?, own? } with kind "own" for the last tile.
 */
import { BIZ_TYPES, typeOf, type TypeKey } from "@/lib/business-types";
import { COUNTRIES } from "@/lib/places-data";
import { KIND_DATA, type KindData } from "@/lib/sector-kinds-data";
import { THAI_PROVINCES_77 } from "@/lib/investor-bands";
import { thaiProvinceName } from "@/lib/thai-address";

export type SectorAnswer = { type: TypeKey | string; kind?: string; own?: string };
export const OWN_KIND = "own";
export const OWN_MAX = 40;

export const PENCIL_ART = '<svg class="art" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="27" fill="#E8F1FD"/><circle cx="46" cy="20" r="6" fill="#93C5FD"/><g transform="translate(15 16) scale(1.42)" fill="none" stroke="#1E3A5F" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></g></svg>';

type Bi = [string, string];
export type OwnTile = { label: Bi; ask: Bi; ph: Bi };
export type KindsTable = { header: Bi; q: Bi; kinds: KindData[]; own: OwnTile | null };

const others: Bi = ["Others", "อื่น ๆ"];
const OWN: Partial<Record<TypeKey, OwnTile>> = {
  restaurant: { label: others, ask: ["Describe your food business, in a few words", "อธิบายธุรกิจอาหารของท่านสั้น ๆ"], ph: ["e.g. Juice bar", "เช่น ร้านน้ำผลไม้ปั่น"] },
  hotel: { label: others, ask: ["Describe your accommodation, in a few words", "อธิบายที่พักของท่านสั้น ๆ"], ph: ["e.g. Floating bungalows", "เช่น บังกะโลลอยน้ำ"] },
  retail: { label: others, ask: ["Describe what you sell, in a few words", "อธิบายสิ่งที่ท่านขายสั้น ๆ"], ph: ["e.g. Pet food and accessories", "เช่น อาหารและอุปกรณ์สัตว์เลี้ยง"] },
  wholesale: { label: others, ask: ["Describe what you distribute, in a few words", "อธิบายสิ่งที่ท่านจัดจำหน่ายสั้น ๆ"], ph: ["e.g. Spare parts for boats", "เช่น อะไหล่เรือ"] },
  construction: { label: others, ask: ["Describe your construction business, in a few words", "อธิบายธุรกิจก่อสร้างของท่านสั้น ๆ"], ph: ["e.g. Swimming pool installation", "เช่น ติดตั้งสระว่ายน้ำ"] },
  agriculture: { label: ["Other Agricultural Businesses", "ธุรกิจเกษตรอื่น ๆ"], ask: ["Describe your agricultural business, in a few words", "อธิบายธุรกิจการเกษตรของท่านสั้น ๆ"], ph: ["e.g. Orchids for export", "เช่น กล้วยไม้ส่งออก"] },
  food_processing: { label: others, ask: ["Describe what you process, in a few words", "อธิบายสิ่งที่ท่านแปรรูปสั้น ๆ"], ph: ["e.g. Coconut milk", "เช่น กะทิ"] },
  logistics: { label: others, ask: ["Describe your logistics business, in a few words", "อธิบายธุรกิจโลจิสติกส์ของท่านสั้น ๆ"], ph: ["e.g. River barge transport", "เช่น ขนส่งสินค้าทางเรือในแม่น้ำ"] },
  healthcare: { label: others, ask: ["Describe your healthcare business, in a few words", "อธิบายธุรกิจด้านสุขภาพของท่านสั้น ๆ"], ph: ["e.g. Physiotherapy clinic", "เช่น คลินิกกายภาพบำบัด"] },
  professional_services: { label: ["Other Business Services", "บริการธุรกิจอื่น ๆ"], ask: ["Describe your business service, in a few words", "อธิบายบริการธุรกิจของท่านสั้น ๆ"], ph: ["e.g. Translation services", "เช่น บริการแปลภาษา"] },
  technology: { label: others, ask: ["Describe what you do, in a few words", "อธิบายสิ่งที่ท่านทำสั้น ๆ"], ph: ["e.g. Booking software for clinics", "เช่น ซอฟต์แวร์จองคิวสำหรับคลินิก"] },
  real_estate: { label: others, ask: ["Describe your real estate business, in a few words", "อธิบายธุรกิจอสังหาริมทรัพย์ของท่านสั้น ๆ"], ph: ["e.g. Co-working spaces", "เช่น โคเวิร์กกิ้งสเปซ"] },
  education: { label: ["Other Education Services", "บริการการศึกษาอื่น ๆ"], ask: ["Describe your education business, in a few words", "อธิบายธุรกิจการศึกษาของท่านสั้น ๆ"], ph: ["e.g. Music school", "เช่น โรงเรียนดนตรี"] },
  automotive: { label: ["Other Automotive Businesses", "ธุรกิจยานยนต์อื่น ๆ"], ask: ["Describe your automotive business, in a few words", "อธิบายธุรกิจยานยนต์ของท่านสั้น ๆ"], ph: ["e.g. Car window tinting", "เช่น ติดฟิล์มกรองแสงรถยนต์"] },
};
const Q: Partial<Record<TypeKey, Bi>> = {
  restaurant: ["What kind of food business?", "ธุรกิจอาหารของท่านเป็นแบบใด"],
  hotel: ["What kind of accommodation?", "ที่พักของท่านเป็นแบบใด"],
  manufacturing: ["What do you make?", "ท่านผลิตอะไร?"],
  retail: ["What do you sell?", "ท่านขายอะไร"],
  wholesale: ["What do you distribute?", "ท่านจัดจำหน่ายอะไร"],
  construction: ["What kind of construction business?", "ธุรกิจก่อสร้างประเภทใด?"],
  agriculture: ["What type of agricultural business do you operate?", "ท่านดำเนินธุรกิจการเกษตรประเภทใด"],
  food_processing: ["What kind of food do you process?", "ท่านแปรรูปอาหารประเภทใด"],
  logistics: ["What kind of logistics business?", "ธุรกิจโลจิสติกส์ของท่านเป็นแบบใด"],
  healthcare: ["What kind of healthcare business?", "ธุรกิจด้านสุขภาพของท่านเป็นแบบใด"],
  professional_services: ["What type of services does your business provide?", "ธุรกิจของท่านให้บริการประเภทใด"],
  technology: ["What kind of technology business?", "ธุรกิจเทคโนโลยีของท่านเป็นแบบใด"],
  real_estate: ["What kind of real estate business?", "ธุรกิจอสังหาริมทรัพย์ของท่านเป็นแบบใด"],
  education: ["What kind of education business?", "ธุรกิจการศึกษาของท่านเป็นแบบใด"],
  automotive: ["What kind of automotive business?", "ธุรกิจยานยนต์ของท่านเป็นแบบใด"],
};
const HEADER: Partial<Record<TypeKey, Bi>> = {
  agriculture: ["Agriculture & Agribusiness", "เกษตรกรรมและธุรกิจการเกษตร"],
  professional_services: ["Professional & Business Services", "บริการวิชาชีพและบริการธุรกิจ"],
};

/** The pop-up's content for one of the 15 types (null for Other). */
export function kindsTable(type: string): KindsTable | null {
  const t = typeOf(type);
  const data = KIND_DATA[type];
  if (!t || !data || type === "other") return null;
  return { header: HEADER[t.key] ?? [t.label, t.th], q: Q[t.key]!, kinds: data.kinds, own: OWN[t.key] ?? null };
}
export const KIND_TYPES = BIZ_TYPES.filter((t) => t.key !== "other").map((t) => t.key);

export function normAnswer(x: unknown): SectorAnswer | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (typeof o.type !== "string" || !typeOf(o.type)) return null;
  const out: SectorAnswer = { type: o.type };
  if (typeof o.kind === "string" && o.kind) out.kind = o.kind;
  if (out.kind === OWN_KIND) { const w = typeof o.own === "string" ? o.own.trim().slice(0, OWN_MAX) : ""; if (!w) return { type: o.type }; out.own = w; }
  return out;
}
export const findKind = (type: string, kind?: string) => (kind ? KIND_DATA[type]?.kinds.find((k) => k.key === kind) : undefined);

/** True once the answer is complete: a kind (or own words) for the 15 types. */
export const answerComplete = (a: SectorAnswer | null) => !!a && (a.type === "other" || !!findKind(a.type, a.kind) || (a.kind === OWN_KIND && !!a.own?.trim()));

/** The SET sector an answer gives (null for Other / incomplete answers without a type default). */
export function answerSector(a: SectorAnswer | null): string | null {
  if (!a || a.type === "other") return null;
  const t = typeOf(a.type);
  const k = findKind(a.type, a.kind);
  if (k?.sector) return k.sector;
  if (a.type === "construction") return a.kind === OWN_KIND || !a.kind ? "Construction Services" : null;
  if (a.type === "manufacturing") return null;
  return t?.sector ?? null;
}

/** The answer's two tags, in English and Thai (null for Other or no kind). */
export function answerTags(a: SectorAnswer | null): { product: Bi; market: Bi; kindLabel: string; typeLabel: string } | null {
  if (!a || a.type === "other") return null;
  const t = typeOf(a.type);
  if (!t) return null;
  const k = findKind(a.type, a.kind);
  const own = a.kind === OWN_KIND ? a.own?.trim() : "";
  if (!k && !own) return null;
  const product: Bi = k ? [k.label, k.th] : [own!, own!];
  return { product, market: [t.label, t.th], kindLabel: product[0], typeLabel: t.label };
}

const norm = (s: string) => s.trim().toLowerCase();
const sameAny = (tag: string, bi: Bi | undefined) => !!bi && (norm(tag) === norm(bi[0]) || norm(tag) === norm(bi[1]));

export type TagLists = { p: string[]; pTh: string[]; m: string[]; mTh: string[] };
/**
 * Puts the new answer's tags first and removes the old answer's (and any same-text copy).
 * Other (or no kind) only removes the old ones. Lists may grow past 5; that is kept.
 */
export function applyAnswerTags(lists: TagLists, prev: SectorAnswer | null, next: SectorAnswer | null): TagLists {
  const o = answerTags(prev), n = answerTags(next);
  const clean = (list: string[], field: "product" | "market") => list.filter((x) => !sameAny(x, o?.[field]) && !sameAny(x, n?.[field]));
  const first = (list: string[], v: string | undefined) => (v ? [v, ...list] : list);
  return {
    p: first(clean(lists.p, "product"), n?.product[0]),
    pTh: first(clean(lists.pTh, "product"), n?.product[1]),
    m: first(clean(lists.m, "market"), n?.market[0]),
    mTh: first(clean(lists.mTh, "market"), n?.market[1]),
  };
}

/** The locked tag in a list: the one matching the saved answer, if present. */
export function lockedTag(list: string[], a: SectorAnswer | null, field: "product" | "market"): string | null {
  const t = answerTags(a);
  if (!t) return null;
  return list.find((x) => sameAny(x, t[field])) ?? null;
}
/** Locked tag first, then the rest in order. */
export function lockedFirst(list: string[], a: SectorAnswer | null, field: "product" | "market"): string[] {
  const l = lockedTag(list, a, field);
  return l ? [l, ...list.filter((x) => x !== l)] : list;
}
/** Tags without the Sector tag. */
export function withoutSectorTag(list: string[] | null | undefined, a: SectorAnswer | null, field: "product" | "market"): string[] {
  const t = answerTags(a);
  return (list ?? []).filter((x) => !t || !sameAny(x, t[field]));
}
/** Auto Enrich: a list holding only the answer's tag counts as empty; enrich adds after it, up to 5. */
export function enrichAfterAnswer(current: string[], suggested: string[], a: SectorAnswer | null, field: "product" | "market", max = 5): string[] {
  const l = lockedTag(current, a, field);
  const rest = current.filter((x) => x !== l);
  if (rest.length) return current;
  const add = suggested.filter((x) => !l || norm(x) !== norm(l));
  return [...(l ? [l] : []), ...add].slice(0, Math.max(max, l ? 1 : 0));
}
/** A list with only the answer's tag counts as empty for Auto Enrich. */
export const emptyButAnswer = (list: string[], a: SectorAnswer | null, field: "product" | "market") => withoutSectorTag(list, a, field).length === 0;

/* ----------------------------- Website examples ----------------------------- */
export type ExampleSet = { forLabel: Bi; items: Bi[] } | null;
export function productExamples(a: SectorAnswer | null): ExampleSet {
  if (!a || a.type === "other") return null;
  const d = KIND_DATA[a.type];
  const t = typeOf(a.type);
  if (!d || !t) return null;
  const k = findKind(a.type, a.kind);
  if (k) return { forLabel: [k.label, k.th], items: k.examples };
  if (a.kind !== OWN_KIND) return null;
  const out: Bi[] = [];
  for (let i = 0; i < 6 && out.length < 6; i++) for (const kk of d.kinds) {
    const e = kk.examples[i];
    if (e && out.length < 6 && !out.some((x) => x[0] === e[0])) out.push(e);
  }
  return { forLabel: [t.label, t.th], items: out };
}
export function whoExamples(a: SectorAnswer | null): Bi[] | null {
  if (!a || a.type === "other" || !answerTags(a)) return null;
  return KIND_DATA[a.type]?.who ?? null;
}

/* --------------------------------- Part B --------------------------------- */
const SMALL = /^(and|or|of|in|&)$/;
/** Lower-case words that start with one capital; SaaS, IT, AI, EV stay as written. */
export function lowerWords(s: string) {
  return s.split(" ").map((w) => (/^[A-ZÀ-Ý][a-zà-ÿ'’-]*[,]?$/.test(w) ? w.toLowerCase() : w)).join(" ");
}
export function titleCaseKind(s: string) {
  return s.split(" ").map((w) => (SMALL.test(w) ? w : /^[a-zà-ÿ]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ");
}
const article = (s: string) => (/^[aeiou]/i.test(s) ? "an" : "a");
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** "a wholesale / distribution business in chemicals and plastics" (own words as typed). */
export function answerPhrase(x: unknown, lang: "en" | "th" = "en"): string {
  const a = normAnswer(x);
  const t = answerTags(a);
  if (!a || !t) return "";
  const own = a.kind === OWN_KIND;
  if (lang === "th") return `ธุรกิจ${typeOf(a.type)!.th}ด้าน${t.product[1]}`;
  const p = `${lowerWords(t.typeLabel)} business in ${own ? t.kindLabel : lowerWords(t.kindLabel)}`;
  return `${article(p)} ${p}`;
}
export const capitalFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Listing name from the answer: the kind in title case (own words as typed), at most 7 words. */
export function answerListingName(x: unknown): string {
  const a = normAnswer(x);
  const t = answerTags(a);
  if (!a || !t) return "";
  const n = a.kind === OWN_KIND ? t.kindLabel : titleCaseKind(t.kindLabel);
  return words(n) > 7 ? n.split(/\s+/).slice(0, 7).join(" ").replace(/[,&]$/, "").trim() : n;
}
/** "Chemicals and Plastics", then "… 2", "… 3" when taken. */
export function nextFreeName(base: string, taken: (name: string) => boolean): string {
  if (!taken(base)) return base;
  for (let i = 2; i < 100; i++) if (!taken(`${base} ${i}`)) return `${base} ${i}`;
  return base;
}
export const ISO_RE = /^ISO\s?(9001|14001|22000|27001|45001|13485)\b/i;
/** "ISO-Certified Thai {type} Business in {Kind}", at most 15 words. */
export function answerHeadline(x: unknown, iso: string[] = [], lang: "en" | "th" = "en"): string {
  const a = normAnswer(x);
  const t = answerTags(a);
  if (!a || !t) return "";
  const hasIso = iso.some((s) => ISO_RE.test(s.trim()));
  if (lang === "th") return `ธุรกิจ${typeOf(a.type)!.th}ของไทยด้าน${t.product[1]}${hasIso ? " ที่ได้รับการรับรอง ISO" : ""}`;
  const kind = a.kind === OWN_KIND ? t.kindLabel : titleCaseKind(t.kindLabel);
  let h = `${hasIso ? "ISO-Certified " : ""}Thai ${t.typeLabel} Business in ${kind}`;
  if (words(h) > 15) h = h.replace("ISO-Certified ", "");
  if (words(h) > 15) h = h.replace(/^Thai /, "");
  return h;
}

/** Market tags that are places: countries/regions the app offers, and the 77 provinces. */
const PLACE_WORDS = ["thailand", "asean", "worldwide", "global", "international", "southeast asia", "asia", "asia pacific", "apac", "europe", "china", "japan", "usa", "united states", "middle east", "ประเทศไทย", "ไทย", "อาเซียน", "ทั่วโลก", "ต่างประเทศ", "เอเชีย", "เอเชียตะวันออกเฉียงใต้", "กรุงเทพฯ"];
/** Short forms and wider regions, with their Thai names. */
const EXTRA_PLACES = ["uk", "us", "uae", "africa", "north america", "south america", "latin america", "oceania", "east asia", "south asia", "แอฟริกา", "อเมริกาเหนือ", "อเมริกาใต้", "ละตินอเมริกา", "โอเชียเนีย", "เอเชียตะวันออก", "เอเชียใต้"];
const PLACES = new Set([...PLACE_WORDS, ...EXTRA_PLACES, ...COUNTRIES.flatMap(([, en, th]) => [en.toLowerCase(), th.toLowerCase()]), ...THAI_PROVINCES_77.map((p) => p.toLowerCase()), ...THAI_PROVINCES_77.map((p) => thaiProvinceName(p).toLowerCase())]);
export const isPlace = (tag: string) => PLACES.has(norm(tag));
/** Market tags split into customers ("who") and places ("where") with the one places list. */
export const splitMarkets = (markets: string[]) => ({ who: markets.filter((x) => !isPlace(x)), where: markets.filter(isPlace) });

/** Description "Offers [products] to [customers] in [places]." parts, without Sector tags or the based-in city. */
export function offerParts(products: string[], markets: string[], a: SectorAnswer | null, city: string) {
  const prod = withoutSectorTag(products, a, "product");
  const mkt = withoutSectorTag(markets, a, "market");
  const c = norm(city), cTh = norm(thaiProvinceName(city));
  const places = mkt.filter(isPlace).filter((x) => !c || (norm(x) !== c && norm(x) !== cTh));
  return { products: prod, customers: mkt.filter((x) => !isPlace(x)), places };
}

type TagRow = { sector_pick?: unknown; product_tags?: string[] | null; product_tags_th?: string[] | null; market_tags?: string[] | null; market_tags_th?: string[] | null };
/** Server save helper: the four tag columns after the answer changes from the stored one. */
export function answerTagPatch(row: TagRow, next: unknown) {
  const r = applyAnswerTags({ p: row.product_tags ?? [], pTh: row.product_tags_th ?? [], m: row.market_tags ?? [], mTh: row.market_tags_th ?? [] }, normAnswer(row.sector_pick), normAnswer(next));
  return { product_tags: r.p, product_tags_th: r.pTh, market_tags: r.m, market_tags_th: r.mTh };
}

/** Server rule: a seller's sector is saved only together with its Sector answer. */
export function sectorSaveRefused(current: string | null, sector: string | null | undefined, pick: unknown): boolean {
  if (sector === undefined || pick !== undefined) return false;
  return ((sector ?? "").trim() || null) !== ((current ?? "").trim() || null);
}
