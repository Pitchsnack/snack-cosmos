/**
 * Thai twins for seller tags: each English Product & Service / Market tag has a Thai tag at the
 * same position. Sector tags take the Sector table's Thai, places the places list's Thai name,
 * a Thai twin already there stays, and anything else is left for automatic translation.
 * Browser-safe and pure; the server translation lives in tag-twins.server.ts.
 */
import { COUNTRIES } from "@/lib/places-data";
import { THAI_PROVINCES_77 } from "@/lib/investor-bands";
import { thaiProvinceName } from "@/lib/thai-address";
import { answerTags, normAnswer } from "@/lib/sector-answer";

const hasThai = (v: string) => /[\u0E00-\u0E7F]/.test(v);
const norm = (s: string) => s.trim().toLowerCase();

const PLACE_TH: Record<string, string> = {
  thailand: "ประเทศไทย", uk: "สหราชอาณาจักร", us: "สหรัฐอเมริกา", usa: "สหรัฐอเมริกา", uae: "สหรัฐอาหรับเอมิเรตส์",
  asean: "อาเซียน", worldwide: "ทั่วโลก", global: "ทั่วโลก", international: "ต่างประเทศ", asia: "เอเชีย",
  "southeast asia": "เอเชียตะวันออกเฉียงใต้", "asia pacific": "เอเชียแปซิฟิก", apac: "เอเชียแปซิฟิก", europe: "ยุโรป",
  "middle east": "ตะวันออกกลาง", africa: "แอฟริกา", "north america": "อเมริกาเหนือ", "south america": "อเมริกาใต้",
  "latin america": "ละตินอเมริกา", oceania: "โอเชียเนีย", "east asia": "เอเชียตะวันออก", "south asia": "เอเชียใต้",
};
for (const [, en, th] of COUNTRIES) if (!PLACE_TH[en.toLowerCase()]) PLACE_TH[en.toLowerCase()] = th;
for (const p of THAI_PROVINCES_77) PLACE_TH[p.toLowerCase()] = thaiProvinceName(p);

/** Thai name of a place tag from the places list, or null when it isn't a place. */
export function placeThai(tag: string): string | null {
  return PLACE_TH[norm(tag)] ?? null;
}

export type TagTwinJob = { field: "product" | "market"; index: number; text: string };
export type TagTwinPlan = { product_tags_th?: string[]; market_tags_th?: string[]; jobs: TagTwinJob[] };

type Row = { sector_pick?: unknown; product_tags?: string[] | null; product_tags_th?: string[] | null; market_tags?: string[] | null; market_tags_th?: string[] | null };

/** Thai list aligned to the English one; `prev` (the stored row) keeps a typed twin when tags move. */
function twinList(en: string[], th: string[], prevEn: string[], prevTh: string[], fixed: (tag: string) => string | null, field: TagTwinJob["field"], jobs: TagTwinJob[]): string[] {
  if (!en.length) return th; // Thai-only lists are the seller's own; nothing to twin.
  return en.map((tag, i) => {
    if (hasThai(tag)) return tag;
    const set = fixed(tag);
    if (set) return set;
    const at = prevEn.findIndex((p) => norm(p) === norm(tag));
    const stored = at >= 0 ? prevTh[at]?.trim() ?? "" : "";
    const here = th[i]?.trim() ?? "";
    // A Thai twin typed with this save (it isn't another stored tag's twin) wins, then the stored twin.
    const othersTwin = prevTh.some((t, j) => j !== at && norm(t) === norm(here));
    if (here && hasThai(here) && !othersTwin) return here;
    if (stored && hasThai(stored)) return stored;
    jobs.push({ field, index: i, text: tag });
    return "";
  });
}

/** Thai twins for a save: `next` is the row after the save, `prev` the stored row before it. */
export function planTagTwins(next: Row, prev: Row = {}): TagTwinPlan {
  const a = answerTags(normAnswer(next.sector_pick));
  const jobs: TagTwinJob[] = [];
  const sectorFixed = (bi: [string, string] | undefined) => (tag: string) =>
    bi && norm(tag) === norm(bi[0]) ? bi[1] : placeThai(tag);
  const product_tags_th = twinList(next.product_tags ?? [], next.product_tags_th ?? [], prev.product_tags ?? [], prev.product_tags_th ?? [],
    (t) => (a && norm(t) === norm(a.product[0]) ? a.product[1] : null), "product", jobs);
  const market_tags_th = twinList(next.market_tags ?? [], next.market_tags_th ?? [], prev.market_tags ?? [], prev.market_tags_th ?? [],
    sectorFixed(a?.market), "market", jobs);
  return { product_tags_th, market_tags_th, jobs };
}

/** Puts translated texts into the plan's empty slots. */
export function applyTagTwinTranslations(plan: TagTwinPlan, texts: string[]): { product_tags_th: string[]; market_tags_th: string[] } {
  const p = [...(plan.product_tags_th ?? [])], m = [...(plan.market_tags_th ?? [])];
  plan.jobs.forEach((job, i) => {
    const v = (texts[i] ?? "").trim().slice(0, 50) || job.text;
    (job.field === "product" ? p : m)[job.index] = v;
  });
  return { product_tags_th: p, market_tags_th: m };
}
