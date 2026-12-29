// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ProfilePanelHead } from "@/components/my-business/profile-panel-head";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
describe("Control stable panel identity", () => {
  it.each(["public", "private"] as const)(
    "keeps name, details and tools separate in %s",
    async (view) => {
      const host = document.createElement("div");
      document.body.append(host);
      const root = createRoot(host);
      const title = "บริษัท 168 เพ็ท แอนด์ คาเฟ่ จำกัด";
      await act(async () =>
        root.render(
          <ProfilePanelHead
            view={view}
            audience="Buyer preview"
            title={title}
            meta="Automotive · Bangkok, Thailand"
            reference="PS-1043"
            thumb={<span>Logo</span>}
            tools={<span>100% · Menu</span>}
          />,
        ),
      );
      expect(host.querySelector("h2")?.textContent).toBe(title);
      expect(host.querySelector("h2")?.getAttribute("title")).toBe(title);
      expect(host.querySelector("h2")?.className).toContain("line-clamp-2");
      expect(host.querySelector(".control-panel-tools")?.textContent).toBe("100% · Menu");
      expect(host.querySelectorAll(".control-panel-kind > span")).toHaveLength(0);
      expect(host.querySelectorAll("button")).toHaveLength(0);
      await act(async () => root.unmount());
      host.remove();
    },
  );
  it("Seller hides both old headers only in Control and preserves sharing, reports and favorites", () => {
    const s = readFileSync("src/components/my-business/my-business-profiles.tsx", "utf8").split(
      "export function SellerCompanyPanel",
    )[1]!;
    expect(s).toContain("<ProfilePanelHead");
    expect(s).toMatch(/<PublicPanel[^>]*hideHeader/);
    expect(s).toMatch(/<StartupDetailPanel[^>]*hideHeader/);
    expect(s).toContain("control-panel-tab-actions");
    expect(s).toContain("<ShareStartupDialog");
    expect(s).toContain("<ReportOffers");
    expect(s).toContain("<FavoriteToggle");
    expect(s).not.toContain("<PrivateKindPill");
  });
  it("all two-column paths share the same host and private contact; Grid uses the same panel", () => {
    const s = readFileSync("src/components/control/control-company.tsx", "utf8");
    expect(s.match(/<CompanyScrollLayout/g)).toHaveLength(1);
    expect(s).toContain("twoColumns(items(ps), current, true)");
    expect(s).toMatch(/twoColumns\(\s*list,/);
    const shared = s.slice(s.indexOf("const twoColumns ="), s.indexOf("const list ="));
    expect(shared).toContain("<ClientContact");
    expect(s).toContain("panel(opener.popupId)");
    expect(s).not.toContain("control-split-preview-label");
  });
});
