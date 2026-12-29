// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ProfileViewTabs } from "@/components/my-business/profile-view-tabs";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = (path: string) => readFileSync(`src/components/${path}`, "utf8");
describe("Control shared profile panel tabs", () => {
  it.each(["public", "private"] as const)(
    "keeps Seller's button sizes and switches from %s",
    async (view) => {
      const host = document.createElement("div");
      document.body.append(host);
      const root = createRoot(host),
        onView = vi.fn();
      await act(async () => root.render(<ProfileViewTabs view={view} onView={onView} />));
      const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
      expect(tabs.map((t) => t.textContent)).toEqual(["Listing view", "Exclusive view"]);
      expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual(
        view === "public" ? ["true", "false"] : ["false", "true"],
      );
      await act(async () => tabs[view === "public" ? 1 : 0]?.click());
      expect(onView).toHaveBeenCalledWith(view === "public" ? "private" : "public");
      await act(async () => root.unmount());
      host.remove();
    },
  );
  it("all hosts including grouped Profiles and Split reuse inside-panel tabs without loose labels", () => {
    const control = source("control/control-company.tsx");
    const panel = control.slice(control.indexOf("const panel ="), control.indexOf("const list ="));
    expect(panel).not.toContain('role="tablist"');
    expect(control).not.toContain("control-profile-view-label");
    expect(readFileSync("src/styles/control-clients.css", "utf8")).not.toContain(
      "control-profile-view-label",
    );
    expect(control).toMatch(/twoColumns\(\s*list,\s*filtered\.find/);
    expect(control).toContain("panel(opener.popupId)");
    expect(panel).toContain("sharedPanel");
    expect(panel).not.toContain("hideViewTabs");
    expect(panel).not.toContain("split ? null");
    expect(panel).toContain("viewTabs={<ProfileViewTabs");
    expect(control).toContain("twoColumns(items(ps), current, true)");
    expect(control).toContain("panel(current?.id ?? null)");
    expect(control).not.toContain("control-split-preview-label");
  });
  it("Buyer has one stable header above either body and keeps normal users opt-out", () => {
    const buyer = source("my-business/buyer-my-company.tsx");
    expect(buyer.indexOf("{viewTabs}")).toBeLessThan(
      buyer.indexOf("<PanelHead close={close} kind={panelView}"),
    );
    expect(buyer.indexOf("<PanelHead close={close} kind={panelView}")).toBeLessThan(
      buyer.indexOf("{exclusiveContent ??"),
    );
    const extra = source("my-business/admin-investor-profiles.tsx");
    expect(extra).toContain("sharedPanel = false");
    expect(extra).toContain("hideViewTabs ? null : <ProfileViewTabs");
    expect(extra).toContain("<BuyerPrivatePanel contentOnly");
    expect(source("my-business/buyer-private-view.tsx")).toContain("hideHeader: contentOnly");
    expect(source("investors/investor-detail-panel.tsx")).toContain("!buyer?.hideHeader");
  });
  it("Seller and Advisor put the shared row inside their existing white shells", () => {
    const seller = source("my-business/my-business-profiles.tsx").split(
      "export function SellerCompanyPanel",
    )[1]!;
    expect(seller.indexOf("bg-card p-5")).toBeLessThan(seller.indexOf("<ProfileViewTabs"));
    const advisor = source("advisor/advisor-my-company.tsx").split("export function FirmPanel")[1]!;
    expect(advisor.indexOf("data-company-panel-shell")).toBeLessThan(
      advisor.indexOf("{viewTabs &&"),
    );
    expect(advisor).toContain('setupText("Open to sellers and buyers")');
  });
});
