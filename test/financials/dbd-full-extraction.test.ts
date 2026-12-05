// Full extraction: complete or nothing to save, and always fetched fresh (no 30-minute memory).
import { afterEach, describe, expect, it, vi } from "vitest";
import { COMPLETE_INFO, INCOME_TABLE, POSITION_TABLE, RATIO_TABLE, infoCard } from "./fixtures/dbd-pages";

const oldKey = process.env["FIRECRAWL_API_KEY"];
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  if (oldKey === undefined) delete process.env["FIRECRAWL_API_KEY"];
  else process.env["FIRECRAWL_API_KEY"] = oldKey;
});

type Pages = { info?: string | null; position?: string | null; income?: string | null; ratios?: string | null };
/** Answers each scrape by the part its last wait names. */
function stub(pages: Pages) {
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const body = JSON.parse(init.body) as { actions: { selector?: string }[] };
    const kind = String(body.actions[body.actions.length - 1]?.selector ?? "").replace("#ps-dbd-ready-", "") as keyof Pages;
    const html = pages[kind];
    return { ok: html !== null, status: html === null ? 429 : 200, json: async () => ({ success: true, data: { rawHtml: html ?? "" } }) };
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const complete: Pages = { info: COMPLETE_INFO, position: POSITION_TABLE, income: INCOME_TABLE, ratios: RATIO_TABLE };
async function full() {
  process.env["FIRECRAWL_API_KEY"] = "test-key";
  const { lookupDbdFinancialsViaFirecrawl } = await import("@/lib/financials/dbd-firecrawl.server");
  return () => lookupDbdFinancialsViaFirecrawl({ registeredNumber: "0745554005091" });
}

describe("Full extraction", () => {
  it("returns every part when the register shows them all", async () => {
    stub(complete);
    const r = await (await full())();
    expect(r.status).toBe("ok");
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.company.companyInfo?.registeredCapitalThRaw).toBe("1,000,000.00 บาท");
    expect(r.company.companyInfo?.directors).toHaveLength(1);
    const y2025 = r.statements.find((s) => s.fiscalYear === 2025);
    expect(y2025?.position["total_assets"]).toBe(6_000_000);
    expect(y2025?.income["total_revenue"]).toBe(9_500_000);
    expect(y2025?.ratios["return_on_assets"]).toBe(7.5);
  });

  it("is incomplete, naming the parts, when capital and directors have not loaded", async () => {
    stub({ ...complete, info: infoCard({ address: "1 ถนน", years: "2568" }) + `<span class="tab1fiscal"></span>` });
    const r = await (await full())();
    expect(r.status).toBe("incomplete");
    if (r.status !== "incomplete") throw new Error("expected incomplete");
    expect(r.missing).toEqual(["capital", "directors"]);
  });

  it("is incomplete when the income statement has not loaded, even with the balance sheet and ratios", async () => {
    stub({ ...complete, income: POSITION_TABLE });
    const r = await (await full())();
    expect(r.status).toBe("incomplete");
    if (r.status !== "incomplete") throw new Error("expected incomplete");
    expect(r.missing).toEqual(["income statement"]);
  });

  it("names the scraping service's answer when a part's copy did not come back", async () => {
    stub({ ...complete, income: null });
    const r = await (await full())();
    if (r.status !== "incomplete") throw new Error("expected incomplete");
    expect(r.reasons).toEqual(["income statement: scraping service answered 429"]);
  });

  it("the register listing no directors, or no statements filed, is not missing", async () => {
    stub({ info: infoCard({ capital: "1,000,000.00 บาท", address: "1 ถนน", directors: "none", years: "-" }) });
    const r = await (await full())();
    expect(r.status).toBe("no_financials");
  });

  it("Extract data and Refresh from DBD never read the 30-minute memory", async () => {
    const fetchMock = stub(complete);
    const run = await full();
    await run();
    await run();
    expect(fetchMock).toHaveBeenCalledTimes(8);
  });
});
