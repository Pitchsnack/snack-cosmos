// @vitest-environment happy-dom
// Each register function states its own waits; the full extraction waits for the content itself.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FULL_EXTRACTION,
  FULL_GIVE_UP_MS,
  SIGNUP_CHECK,
  watcherScript,
} from "../../src/lib/financials/dbd-scrape-settings";
import {
  COMPLETE_INFO,
  INCOME_TABLE,
  POSITION_TABLE,
  RATIO_TABLE,
  infoCard,
} from "./fixtures/dbd-pages";

const plans = Object.entries(FULL_EXTRACTION);

describe("Full extraction waits", () => {
  it("the full page watcher stops at 60 seconds", () => {
    expect(FULL_GIVE_UP_MS).toBe(60_000);
  });
  it.each(plans)(
    "%s scrape states its own wait and never a fixed number of seconds",
    (_k, plan) => {
      expect(Object.prototype.hasOwnProperty.call(plan, "waitFor")).toBe(true);
      expect(plan.waitFor).toBe(0);
      expect(plan.timeout).toBe(75_000);
      expect(plan.actions.some((a) => a["type"] === "wait" && "milliseconds" in a)).toBe(false);
      const last = plan.actions[plan.actions.length - 1];
      expect(last?.["type"]).toBe("wait");
      expect(String(last?.["selector"])).toMatch(/^#ps-dbd-ready-/);
      // Every click waits for its own element first.
      plan.actions.forEach((a, i) => {
        if (a["type"] === "click")
          expect(plan.actions[i - 1]).toEqual({ type: "wait", selector: a["selector"] });
      });
    },
  );

  it("company info waits for capital, directors and address — not .info-r alone", () => {
    const actions = FULL_EXTRACTION.info.actions;
    expect(actions).not.toEqual([{ type: "wait", selector: ".info-r" }]);
    expect(actions.length).toBeGreaterThan(1);
    const script = String(actions.find((a) => a["type"] === "executeJavascript")?.["script"] ?? "");
    for (const label of ["ทุนจดทะเบียน", "รายชื่อกรรมการ", "ที่ตั้งสำนักงานแห่งใหญ่"])
      expect(script).toContain(label);
    expect(actions[actions.length - 1]).toEqual({ type: "wait", selector: "#ps-dbd-ready-info" });
  });

  it("scrape() has no default wait", () => {
    const src = readFileSync("src/lib/financials/dbd-firecrawl.server.ts", "utf8");
    expect(src).not.toMatch(/waitFor\s*=\s*\d/);
    expect(src).not.toMatch(/timeout\s*=\s*\d/);
    expect(src).toMatch(/async function scrapePage\(url: string, plan: ScrapePlan\)/);
    expect(src).not.toMatch(/\{ type: "wait", milliseconds/);
  });

  it("never uses the dropdown actions that abort register scraping", () => {
    for (const [, plan] of plans)
      expect(plan.actions).not.toContainEqual({ type: "click", selector: "#menu2" });
  });
});

describe("Sign-up check keeps its own settings", () => {
  it("identity block, 30 s limit, three background tries 10 s apart", () => {
    expect(SIGNUP_CHECK).toEqual({
      actions: [{ type: "wait", selector: ".info-r" }],
      waitFor: 0,
      timeout: 30_000,
      backgroundTries: 3,
      retryGapMs: 10_000,
    });
  });
});

/** Runs the page watcher against a page copy; true when it marked the part as loaded. */
async function watch(
  kind: "info" | "position" | "income" | "ratios",
  html: string,
  later?: string,
) {
  document.body.innerHTML = html;
  new Function(watcherScript(kind))();
  if (later) {
    await new Promise((r) => setTimeout(r, 300));
    document.body.insertAdjacentHTML("beforeend", later);
  }
  await new Promise((r) => setTimeout(r, 600));
  return document.getElementById(`ps-dbd-ready-${kind}`)?.getAttribute("data-state") ?? null;
}

describe("Page watcher waits for the content itself", () => {
  it("company card: ready only once capital, directors and address are on the page", async () => {
    expect(await watch("info", COMPLETE_INFO)).toBe("ready");
    expect(
      await watch("info", infoCard({ address: "1 ถนน", directors: ["นาย ก"], years: "2568" })),
    ).toBeNull();
    expect(
      await watch(
        "info",
        infoCard({ capital: "1,000,000.00 บาท", address: "1 ถนน", years: "2568" }),
      ),
    ).toBeNull();
    expect(
      await watch(
        "info",
        infoCard({ capital: "1,000,000.00 บาท", directors: ["นาย ก"], years: "2568" }),
      ),
    ).toBeNull();
  });
  it("company card: waits while the directors list is still loading, then marks ready", async () => {
    const shell = infoCard({ capital: "1,000,000.00 บาท", address: "1 ถนน", years: "2568" });
    document.body.innerHTML = shell;
    new Function(watcherScript("info"))();
    await new Promise((r) => setTimeout(r, 400));
    expect(document.getElementById("ps-dbd-ready-info")).toBeNull();
    document.querySelector("ul")!.innerHTML = "<li>1. นาย ก</li>";
    await new Promise((r) => setTimeout(r, 400));
    expect(document.getElementById("ps-dbd-ready-info")?.getAttribute("data-state")).toBe("ready");
  });
  it("company card: the register showing no directors counts as loaded", async () => {
    expect(
      await watch(
        "info",
        infoCard({
          capital: "1,000,000.00 บาท",
          address: "1 ถนน",
          directors: "none",
          years: "2568",
        }),
      ),
    ).toBe("ready");
  });
  it("statement tables need their own rows and year columns", async () => {
    expect(await watch("position", POSITION_TABLE)).toBe("ready");
    expect(await watch("income", POSITION_TABLE)).toBeNull(); // the balance sheet still showing is not the income statement
    expect(await watch("income", POSITION_TABLE, INCOME_TABLE)).toBe("ready");
    expect(await watch("ratios", RATIO_TABLE)).toBe("ready");
    expect(
      await watch(
        "position",
        `<table><tr><th>หน่วย : บาท</th></tr><tr><td>สินทรัพย์รวม</td></tr></table>`,
      ),
    ).toBeNull();
  });
});
