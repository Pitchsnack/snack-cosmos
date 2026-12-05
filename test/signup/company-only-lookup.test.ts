import { afterEach, describe, expect, it, vi } from "vitest";

const oldKey = process.env.FIRECRAWL_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (oldKey === undefined) delete process.env.FIRECRAWL_API_KEY;
  else process.env.FIRECRAWL_API_KEY = oldKey;
});

function response(html: string | null, ok = true) {
  return { ok, json: async () => ({ success: ok, data: { rawHtml: html } }) };
}

describe("sign-up company-only register lookup", () => {
  it("waits for the rendered company block for up to 30 seconds and never poisons the full-lookup cache", async () => {
    process.env.FIRECRAWL_API_KEY = "test-key";
    const html = `
      <div>ชื่อนิติบุคคล : บริษัท ทดสอบ จำกัด (มหาชน) เลขทะเบียนนิติบุคคล : 0107568000248</div>
      <table>
        <tr><td>ชื่อนิติบุคคลภาษาอังกฤษ</td><td>TEST PUBLIC COMPANY LIMITED</td></tr>
        <tr><td>สถานะนิติบุคคล</td><td>ยังดำเนินกิจการอยู่</td></tr>
        <tr><td>วันที่จดทะเบียนจัดตั้ง</td><td>10 ตุลาคม 2568</td></tr>
        <tr><td>ที่ตั้งสำนักงานใหญ่</td><td>1 ถนนทดสอบ แขวงทดสอบ เขตทดสอบ กรุงเทพมหานคร 10000</td></tr>
      </table>`;
    const fetchMock = vi.fn(async () => response(html));
    vi.stubGlobal("fetch", fetchMock);
    const { lookupDbdFinancialsViaFirecrawl } = await import("@/lib/financials/dbd-firecrawl.server");

    const company = await lookupDbdFinancialsViaFirecrawl({ registeredNumber: "0107568000248", companyOnly: true });
    expect(company.status).toBe("no_financials");
    if (company.status !== "no_financials") throw new Error("Expected company-only outcome");
    expect(company.company.companyInfo?.legalNameTh).toBe("บริษัท ทดสอบ จำกัด (มหาชน)");
    expect(company.company.companyInfo?.registrationDate).toBe("2025-10-10");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as { actions: unknown[]; waitFor: number; timeout: number };
    expect(firstBody.actions).toEqual([{ type: "wait", selector: ".info-r" }]);
    expect(firstBody.waitFor).toBe(0);
    expect(firstBody.timeout).toBe(30000);

    // A later Admin/report extraction must not reuse the identity-only cached result,
    // and an identity-only copy is never a complete full extraction.
    const full = await lookupDbdFinancialsViaFirecrawl({ registeredNumber: "0107568000248" });
    expect(full.status).toBe("incomplete");
    expect(fetchMock).toHaveBeenCalledTimes(5);
    const fullFirst = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as { actions: unknown[]; timeout: number };
    expect(fullFirst.actions[0]).toEqual({ type: "wait", selector: ".info-r" });
    expect(fullFirst.actions.length).toBeGreaterThan(1);
    expect(fullFirst.timeout).toBe(120000);

    // The sign-up check keeps its 30-minute memory.
    await lookupDbdFinancialsViaFirecrawl({ registeredNumber: "0107568000248", companyOnly: true });
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("returns unavailable for an unrendered shell and asks DBD again on the next try", async () => {
    process.env.FIRECRAWL_API_KEY = "test-key";
    const fetchMock = vi.fn(async () => response("<html><body><div id=\"app\"></div></body></html>"));
    vi.stubGlobal("fetch", fetchMock);
    const { lookupDbdFinancialsViaFirecrawl } = await import("@/lib/financials/dbd-firecrawl.server");
    const input = { registeredNumber: "0835565013189", companyOnly: true };

    expect(await lookupDbdFinancialsViaFirecrawl(input)).toEqual({ status: "unavailable", detail: "DBD_RENDER_TIMEOUT" });
    expect(await lookupDbdFinancialsViaFirecrawl(input)).toEqual({ status: "unavailable", detail: "DBD_RENDER_TIMEOUT" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns not found only for DBD's explicit missing-company answer", async () => {
    process.env.FIRECRAWL_API_KEY = "test-key";
    const fetchMock = vi.fn(async () => response("<html><body>404 - Page not found</body></html>"));
    vi.stubGlobal("fetch", fetchMock);
    const { lookupDbdFinancialsViaFirecrawl } = await import("@/lib/financials/dbd-firecrawl.server");
    const input = { registeredNumber: "0575569006490", companyOnly: true };

    expect(await lookupDbdFinancialsViaFirecrawl(input)).toEqual({ status: "not_found" });
    expect(await lookupDbdFinancialsViaFirecrawl(input)).toEqual({ status: "not_found" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
