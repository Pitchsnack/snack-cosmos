// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ProfilePanelHead,
  ProfilePanelIdentity,
} from "@/components/my-business/profile-panel-head";
import { StatusPill } from "@/components/marketplace/buyer-browse-card";
import { PostOnlineBox } from "@/components/my-business/post-online-banner";
import { LanguageProvider } from "@/i18n/language";
const source = (p: string) => readFileSync(p, "utf8");
const roles = [
  {
    role: "seller",
    name: "Seller company",
    meta: "Automotive · Bangkok, Thailand",
    reference: "PS-1043",
  },
  {
    role: "buyer",
    name: "Buyer company",
    meta: "Private Equity · Thailand",
    reference: "INV-1050",
  },
  { role: "advisor", name: "Advisor company", meta: "Law firm · Bangkok", reference: "ADV-1001" },
];
const dom = (html: string) => {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host;
};
describe("My Company three-line panel headers", () => {
  for (const r of roles)
    for (const view of ["public", "private"] as const) {
      it(`${r.role} ${view}: no visibility/status label above the three identity lines`, () => {
        const host = dom(
          renderToStaticMarkup(
            <ProfilePanelHead
              view={view}
              audience="Preview"
              title={r.name}
              meta={r.meta}
              reference={r.reference}
              status={<span>Live</span>}
              thumb={<span>Picture</span>}
              tools={
                <>
                  <button>100%</button>
                  <button>More</button>
                </>
              }
            />,
          ),
        );
        const identity = host.querySelector(".company-panel-identity")!;
        expect(Array.from(identity.children).map((x) => x.textContent)).toEqual([
          r.name,
          r.meta,
          r.reference,
        ]);
        expect(host.textContent).not.toMatch(/Live|Draft|Listing view|Exclusive view|Preview/);
        expect(host.querySelector("h2")?.getAttribute("title")).toBe(r.name);
        expect(host.querySelectorAll(".control-panel-tools button")).toHaveLength(2);
        expect(host.querySelector(".company-panel-meta")?.textContent).not.toContain(r.reference);
      });
    }
  it("keeps a long full name available but clamps its display to two lines", () => {
    const title = "A very long company name ".repeat(20);
    const host = dom(
      renderToStaticMarkup(
        <ProfilePanelIdentity title={title} meta="Law firm · Bangkok" reference="ADV-1001" />,
      ),
    );
    expect(host.querySelector("h2")?.className).toContain("line-clamp-2");
    expect(host.querySelector("h2")?.getAttribute("title")).toBe(title);
    const css = source("src/styles/control-clients.css");
    expect(css).toMatch(/\.company-panel-name\s*\{[^}]*font-size: 34px;[^}]*line-height: 1\.15;/s);
    expect(css).toMatch(
      /\.company-panel-reference\s*\{[^}]*font-size: 12px;[^}]*line-height: 1\.4;[^}]*font-variant-numeric: tabular-nums;/s,
    );
    expect(css).toMatch(/\.company-panel-meta\s*\{[^}]*font-size: 16\.5px;/s);
    expect(css).toMatch(/\.control-panel-head\s*\{[^}]*align-items: center;/s);
  });
  it("normal and Control role hosts pass refs separately and use the shared identity", () => {
    const seller = source("src/components/my-business/my-business-profiles.tsx");
    const buyer = source("src/components/my-business/buyer-my-company.tsx");
    const privateBuyer = source("src/components/my-business/buyer-private-view.tsx");
    const advisor = source("src/components/advisor/advisor-my-company.tsx");
    expect(seller).toContain("<ProfilePanelIdentity");
    expect(seller).toContain("ownerIdentity={adminReview ? undefined");
    expect(seller).toContain("reference={row?.ref_no}");
    expect(buyer).toContain("reference={p.ref_no}");
    expect(privateBuyer).toContain("reference={d.buyer.ref_no}");
    expect(privateBuyer).toContain("hideHeader: true");
    expect(privateBuyer).not.toContain('setupText("Exclusive view · Shared after NDA")');
    expect(privateBuyer).toContain(
      "Your full firm details. Only sellers who approve your NDA can see this.",
    );
    expect(advisor).toContain("reference={f.refNo}");
    expect(advisor).not.toContain("HeaderStatusPill");
  });
  it("keeps the seller preview and buyer Live cover status without changing left cards", () => {
    const seller = source("src/components/my-business/my-business-profiles.tsx");
    expect(seller).toContain("<HiddenProfileTab");
    expect(seller).toContain("showMarkers");
    const buyer = source("src/components/my-business/buyer-my-company.tsx");
    expect(buyer).toContain("<BuyerBrowseCard {...props}");
    expect(buyer).toContain('status: p.status as "live" | "draft" | "paused"');
    const pill = renderToStaticMarkup(
      <LanguageProvider>
        <StatusPill status="live" />
      </LanguageProvider>,
    );
    expect(pill).toContain("Live");
    expect(pill).toContain("rounded-full bg-current");
  });
  it("advisor keeps its posting box in both views; no panel card/cover exists to receive a Live pill", () => {
    const advisor = source("src/components/advisor/advisor-my-company.tsx").split(
      "export function FirmPanel",
    )[1]!;
    expect(advisor).toContain('<PostOnlineBox role="advisor" state="ready"');
    expect(advisor).toContain('f.status === "draft"');
    expect(advisor).not.toContain("<FirmCard");
    const host = dom(
      renderToStaticMarkup(
        <LanguageProvider>
          <PostOnlineBox role="advisor" state="ready" onPost={() => {}} />
        </LanguageProvider>,
      ),
    );
    expect(host.textContent).toContain("Your firm profile hasn't been posted online yet.");
    expect(host.textContent).toContain("Post your profile online");
  });
  it("removes every mounted Directory publication box while retaining its implementation and state consumers", () => {
    const detail = source("src/components/startups/startup-detail-panel.tsx");
    expect(detail).not.toContain("<PublicationActions");
    expect(detail).not.toContain("Directory publication");
    expect(detail).not.toContain("Publish to Startup Directory");
    expect(source("src/components/startups/publication-actions.tsx")).toContain(
      "export function PublicationActions",
    );
    expect(source("src/hooks/use-publication.ts")).toContain("export function usePublication");
    expect(source("src/routes/_authenticated/startups.index.tsx")).toContain(
      "listPreviewPublishedRefs",
    );
  });
});
