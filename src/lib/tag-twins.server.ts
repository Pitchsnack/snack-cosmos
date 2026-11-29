import { applyTagTwinTranslations, planTagTwins } from "./tag-twins";

type Row = Parameters<typeof planTagTwins>[0];

/** Server-only: the automatic translation used for listing texts, for the tags still without a Thai twin. */
export async function translateTagTexts(texts: string[]): Promise<string[]> {
  if (!texts.length) return [];
  const { generateResponse } = await import("@lovable.dev/ai-gateway");
  const instructions = `Translate short marketplace tags (products, services, customer types) from English to natural concise business Thai. Return ONLY JSON {"translations":[...]} with one string per input item, same order, each under 50 characters. Never add words or claims.`;
  const res = await generateResponse({ model: "openai/gpt-6.1-sol", instructions, input: JSON.stringify(texts) });
  const text = (res.output ?? []).flatMap((item) => item.type === "message" ? item.content : [])
    .map((item) => item.type === "output_text" ? item.text : "").join("");
  const parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "{}") as { translations?: unknown };
  if (!Array.isArray(parsed.translations) || parsed.translations.length !== texts.length) throw new Error("The tags could not be translated into Thai. Please try saving again.");
  return parsed.translations.map((v) => (typeof v === "string" ? v : ""));
}

/** Thai tag columns for a save (only those that change), with missing twins translated. */
export async function tagTwinPatch(next: Row, prev: Row = {}): Promise<{ product_tags_th?: string[]; market_tags_th?: string[] }> {
  const plan = planTagTwins(next, prev);
  const out = applyTagTwinTranslations(plan, await translateTagTexts(plan.jobs.map((j) => j.text)));
  const same = (a: string[] | null | undefined, b: string[]) => JSON.stringify(a ?? []) === JSON.stringify(b);
  return {
    ...(same(next.product_tags_th, out.product_tags_th) ? {} : { product_tags_th: out.product_tags_th }),
    ...(same(next.market_tags_th, out.market_tags_th) ? {} : { market_tags_th: out.market_tags_th }),
  };
}
