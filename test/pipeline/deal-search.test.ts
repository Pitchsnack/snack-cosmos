import { describe, expect, it } from "vitest";
import type { PipelineRow } from "../../src/lib/pipeline.functions";
import {
  DEAL_SEARCH_DELAY,
  DEAL_STAGES,
  dealPageSize,
  dealStage,
  dealStageCounts,
  searchDeals,
} from "../../src/lib/pipeline-search";
import { pipelineDealSearch, paginateDeals } from "../../src/lib/pipeline-pagination";
import { TH } from "../../src/i18n/th";

const thai = (s: string) => TH[s] ?? s;
function row(overrides: Partial<PipelineRow> = {}): PipelineRow {
  return {
    id: "deal",
    ndaApprovedAt: "2026-12-01",
    loiSentAt: null,
    loiAcceptedAt: null,
    paymentAt: null,
    counterparty: {
      name: "Thai Packaging Manufacturer",
      sub: "Private Equity · บรรจุภัณฑ์",
      person: null,
      verified: true,
      logoUrl: null,
    },
    ownCompanyName: "PitchSnack",
    listingRef: "PS-1004",
    ...overrides,
  } as PipelineRow;
}
describe("Deal search rules", () => {
  it("waits 250 milliseconds", () => expect(DEAL_SEARCH_DELAY).toBe(250));
  it("matches partial words ignoring capitals", () =>
    expect(searchDeals([row()], "PaCk", true, thai)).toHaveLength(1));
  it("matches Thai text", () => expect(searchDeals([row()], "บรรจุ", true, thai)).toHaveLength(1));
  it("matches the buyer's displayed name for sellers", () =>
    expect(searchDeals([row()], "manufacturer", true, thai)).toHaveLength(1));
  it("matches the seller's displayed listing name for buyers", () =>
    expect(searchDeals([row()], "pack", false, thai)).toHaveLength(1));
  it("matches investor type or sector", () =>
    expect(searchDeals([row()], "equity", true, thai)).toHaveLength(1));
  it("matches the own deal company", () =>
    expect(searchDeals([row()], "snack", true, thai)).toHaveLength(1));
  it("matches deal reference PS-1004", () =>
    expect(searchDeals([row()], "PS-10", true, thai)).toHaveLength(1));
  it("matches the current stage in either language", () => {
    expect(searchDeals([row()], "commercial", true, thai)).toHaveLength(1);
    expect(searchDeals([row()], "หารือ", true, thai)).toHaveLength(1);
  });
  it("matches the waiting-on sentence", () =>
    expect(
      searchDeals([row({ loiSentAt: "2026-12-02" })], "review the letter", true, thai),
    ).toHaveLength(1));
  it("never searches private profile, message or unused party identity fields", () => {
    const p = row({
      buyerMessage: "private-message",
      parties: {
        sellerCompany: "secret-seller",
        codeName: "secret-code",
        sellerName: "secret-person",
        buyerName: "secret-buyer",
        buyerOrg: "unused-org",
      },
      loiSentAt: "2026-12-02",
    });
    for (const q of [
      "private-message",
      "secret-seller",
      "secret-code",
      "secret-person",
      "secret-buyer",
      "unused-org",
    ])
      expect(searchDeals([p], q, true, thai)).toHaveLength(0);
  });
  it("searches all deals before taking the page slice", () => {
    const rows = Array.from({ length: 34 }, (_, i) =>
      row({
        id: `deal-${i}`,
        ownCompanyName: i >= 17 ? "pack" : "other",
        counterparty: { name: "Buyer", sub: "", person: null, verified: true, logoUrl: null },
      }),
    );
    const matches = searchDeals(rows, "pack", true, thai);
    expect(matches).toHaveLength(17);
    const page = paginateDeals(matches, 1, 10);
    expect([page.from, page.to, page.total]).toEqual([1, 10, 17]);
    expect(page.rows[0]?.id).toBe("deal-17");
  });
  it("counts every stage in timeline order", () =>
    expect(DEAL_STAGES.map(([key]) => key)).toEqual([
      "nda",
      "neg",
      "loi",
      "support",
      "valuation",
      "legal",
      "payment",
    ]));
  it("uses the same current stage as the card, not any completed or future stage", () => {
    expect(dealStage(row())).toBe("neg");
    expect(dealStage(row({ loiSentAt: "2026-12-02" }))).toBe("loi");
    expect(dealStage(row({ loiAcceptedAt: "2026-12-03" }))).toBe("support");
    expect(dealStage(row({ loiAcceptedAt: "2026-12-03", paymentAt: "2026-12-04" }))).toBe(
      "payment",
    );
  });
  it("counts follow search independently of the selected stage", () => {
    const rows = [
      row(),
      row({ loiSentAt: "2026-12-02" }),
      row({
        counterparty: { name: "Coffee", sub: "", person: null, verified: true, logoUrl: null },
        loiSentAt: "2026-12-02",
      }),
    ];
    const counts = dealStageCounts(searchDeals(rows, "pack", true, thai));
    expect(counts).toEqual({
      nda: 0,
      neg: 1,
      loi: 1,
      support: 0,
      valuation: 0,
      legal: 0,
      payment: 0,
    });
  });
  it("List shows 10 per page and Grid 12", () =>
    expect([dealPageSize("list"), dealPageSize("grid")]).toEqual([10, 12]));
  it("keeps search, stage, sort, view and page in the address", () =>
    expect(
      pipelineDealSearch.parse({ q: "pack", stage: "loi", sort: "recent", view: "grid", page: 2 }),
    ).toEqual({ q: "pack", stage: "loi", sort: "recent", view: "grid", page: 2 }));
  it("rejects invalid stage, view and sort choices safely", () =>
    expect(pipelineDealSearch.parse({ stage: "secret", view: "invalid", sort: "invalid" })).toEqual(
      { stage: "all", view: "list", sort: "step", page: 1 },
    ));
});
