import { readFileSync } from "node:fs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/marketplace/standard-browse-card", async (orig) => {
  const m = await orig<typeof import("@/components/marketplace/standard-browse-card")>();
  // Render the card with Show more already open so its rows are in the markup.
  return { ...m, StandardBrowseCard: (props: Parameters<typeof m.StandardBrowseCard>[0]) => <>{m.StandardBrowseCard(props)}<div data-more>{props.more}</div></> };
});
import { LanguageProvider } from "@/i18n/language";
import { StandardInvestorCard } from "@/components/marketplace/standard-investor-card";
import { bahtCardText, bandOf } from "@/lib/investor-bands";
import { TH } from "@/i18n/th";

const inv = { refNo: "INV-1", type: "Family Office", codeName: "Family Office", ticketBand: "tkt_below_5", revBand: "rev_below_3", aumBand: "aum_below_50",
  geography: "Thailand, Vietnam", city: "Bangkok", country: "Thailand", sectors: [], stages: [], dealTypes: [], actsFor: [], description: "", descriptionTh: "" } as never;
const html = renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}><LanguageProvider><StandardInvestorCard i={inv} /></LanguageProvider></QueryClientProvider>);

describe("investor card baht figures", () => {
  it("figures box shows baht only", () => {
    expect(bandOf("tkt_below_5")?.label).toBe("Below US$5M");
    expect(html).toContain("Below THB 150M");
    expect(html).toContain("Below THB 100M");
    expect(html).not.toContain("US$");
    expect(html).not.toContain("฿");
  });
  it("Thai bands", () => {
    expect(bahtCardText("tkt_below_5", "th")).toBe("ต่ำกว่า 150 ล้านบาท");
    expect(bahtCardText("rev_below_3", "th")).toBe("ต่ำกว่า 100 ล้านบาท");
  });
  it("every band reads as the table", () => {
    const en = ["tkt_below_5","tkt_5_10","tkt_10_25","tkt_25_50","tkt_50_plus","rev_below_3","rev_3_8","rev_8_15","rev_15_30","rev_30_plus","aum_below_50","aum_50_100","aum_100_250","aum_250_500","aum_500_plus"];
    expect(en.map((k) => bahtCardText(k, "en"))).toEqual(["Below THB 150M","THB 150M – 300M","THB 300M – 800M","THB 800M – 1.5B","THB 1.5B and above","Below THB 100M","THB 100M – 250M","THB 250M – 500M","THB 500M – 1B","THB 1B and above","Below THB 1.5B","THB 1.5B – 3B","THB 3B – 8B","THB 8B – 15B","THB 15B and above"]);
    expect(en.map((k) => bahtCardText(k, "th"))).toEqual(["ต่ำกว่า 150 ล้านบาท","150–300 ล้านบาท","300–800 ล้านบาท","800–1,500 ล้านบาท","1,500 ล้านบาทขึ้นไป","ต่ำกว่า 100 ล้านบาท","100–250 ล้านบาท","250–500 ล้านบาท","500–1,000 ล้านบาท","1,000 ล้านบาทขึ้นไป","ต่ำกว่า 1,500 ล้านบาท","1,500–3,000 ล้านบาท","3,000–8,000 ล้านบาท","8,000–15,000 ล้านบาท","15,000 ล้านบาทขึ้นไป"]);
  });
  it("Show more has no (฿) rows and Based in is the second row of the geography box", () => {
    expect(html).not.toContain("(฿)");
    expect(html).toMatch(/<dt>Investment geography<\/dt><dd[^>]*>Thailand · Vietnam<\/dd><\/dl><dl class="standard-card-text-row standard-card-more-row"><dt>Based in<\/dt><dd>Bangkok<\/dd>/);
    expect(html).not.toMatch(/standard-card-caption">Based in/);
  });
  it("label reads Investment geography everywhere", () => {
    expect(TH["Investment geography"]).toBe("พื้นที่การลงทุน");
    for (const f of ["src/components/marketplace/investor-browse.tsx","src/components/marketplace/buyer-browse-card.tsx","src/components/my-business/buyer-my-company.tsx","src/components/my-business/buyer-investor-edit.tsx","src/components/my-business/buyer-setup-wizard.tsx","src/lib/one-step.server.ts","src/components/reports/approvals-split.tsx"]) {
      const s = readFileSync(f, "utf8");
      expect(s).toContain("Investment geography");
      expect(s).not.toMatch(/["']Geography["']/);
    }
  });
});
