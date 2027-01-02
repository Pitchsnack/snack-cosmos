import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportScroll } from "@/components/reports/report-scroll";
import { TouchReportContext } from "@/components/reports/touch-report";
import { StatementTable } from "@/components/financials/statement-table";
import { VerificationReport } from "@/components/company-verification/report";
import { VERIFICATION_SAMPLE } from "@/components/company-verification/sample";

const language = vi.hoisted(() => ({ value: "en" }));
vi.mock("@/i18n/language", () => ({ useTranslation: () => ({ language: language.value }) }));
vi.mock("@/components/company-verification/verification-badge", () => ({
  VerificationBadge: () => null,
}));
let host: HTMLDivElement, root: Root;
let desktop = true,
  tablet = false,
  width = 600,
  full = 1200;
beforeEach(() => {
  (globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;
  desktop = true;
  tablet = false;
  width = 600;
  full = 1200;
  language.value = "en";
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("min-width: 1000")
      ? desktop
      : query.includes("pointer: coarse")
        ? tablet
        : false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(() => full);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(240);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const render = (node: React.ReactNode) => act(() => root.render(node));
const report = (mode: string, touch = false) => (
  <div className="reports-hub" data-mode={mode}>
    <section className="hub-report">
      <button className="hub-expand-btn">Expand</button>
      <TouchReportContext.Provider
        value={{
          enabled: touch,
          expanded: false,
          tab: "income",
          onExpand: vi.fn(),
          onTab: vi.fn(),
        }}
      >
        <ReportScroll>
          <div>Report data</div>
        </ReportScroll>
      </TouchReportContext.Provider>
    </section>
  </div>
);

describe("Desktop report flow and preserved exceptions", () => {
  it.each(["seller", "buyer"])(
    "%s reports never scale on desktop and don't intercept controls",
    (mode) => {
      const clicked = vi.fn();
      render(
        <div className="reports-hub" data-mode={mode}>
          <section className="hub-report">
            <button className="hub-expand-btn">Expand</button>
            <ReportScroll>
              <button onClick={clicked}>Report control</button>
            </ReportScroll>
          </section>
        </div>,
      );
      expect(host.querySelector(".rs-wrap")?.getAttribute("data-desktop-flow")).toBe("true");
      expect(host.querySelector(".rs-wrap")?.hasAttribute("data-fit")).toBe(false);
      expect((host.querySelector(".rs-body") as HTMLElement).style.transform).toBe("");
      act(() =>
        host
          .querySelector(".rs-body button")!
          .dispatchEvent(new MouseEvent("click", { bubbles: true })),
      );
      expect(clicked).toHaveBeenCalledOnce();
    },
  );
  it.each(["narrow", "tablet"])("keeps %s report fitting", (exception) => {
    desktop = exception !== "narrow";
    tablet = exception === "tablet";
    render(report("seller", tablet));
    expect(host.querySelector(".rs-wrap")?.hasAttribute("data-fit")).toBe(true);
    expect((host.querySelector(".rs-body") as HTMLElement).style.transform).toContain("scale(");
  });
  it("keeps Admin and standalone hosts outside desktop flow", () => {
    render(
      <div className="reports-hub" data-mode="admin">
        <section className="hub-report">
          <ReportScroll>
            <div>Stored data</div>
          </ReportScroll>
        </section>
      </div>,
    );
    expect(host.querySelector(".rs-wrap")?.hasAttribute("data-desktop-flow")).toBe(false);
    render(
      <ReportScroll>
        <div>Standalone data</div>
      </ReportScroll>,
    );
    expect(host.querySelector(".rs-wrap")?.hasAttribute("data-desktop-flow")).toBe(false);
  });
  it("refits when a desktop window becomes narrow", () => {
    render(report("buyer"));
    desktop = false;
    act(() => window.dispatchEvent(new Event("resize")));
    expect(host.querySelector(".rs-wrap")?.hasAttribute("data-desktop-flow")).toBe(false);
    expect(host.querySelector(".rs-wrap")?.hasAttribute("data-fit")).toBe(true);
  });
});

describe("Overview report-area layout", () => {
  const css = readFileSync("src/styles/reports-desktop.css", "utf8");
  it.each([
    {
      width: 1200,
      query: "@container report-body (min-width: 1100px)",
      columns: "1.06fr 0.94fr 1.2fr",
      height: "512px",
    },
    {
      width: 800,
      query: "@container report-body (min-width: 640px) and (max-width: 1099px)",
      columns: "repeat(2, minmax(0, 1fr))",
      height: "auto",
    },
    {
      width: 500,
      query: "@container report-body (max-width: 639px)",
      columns: "minmax(0, 1fr)",
      height: "auto",
    },
  ])("uses the report-body rule at $widthpx", ({ query, columns, height }) => {
    const start = css.indexOf(query);
    expect(start).toBeGreaterThanOrEqual(0);
    const end = css.indexOf("\n@container", start + 1);
    const block = css.slice(start, end === -1 ? css.length : end);
    expect(block).toContain(`grid-template-columns: ${columns}`);
    expect(block).toContain(`height: ${height}`);
  });
});

describe("Latest-year scrolling", () => {
  it("opens at the last year and changes cues without resetting a user's scroll", () => {
    render(<StatementTable years={[2024, 2025]} rows={[]} items={[]} />);
    const box = host.querySelector<HTMLElement>(".statement-scroll")!;
    expect(box.scrollLeft).toBe(600);
    expect(host.querySelector(".statement-label-shadow")?.getAttribute("data-on")).toBe("true");
    expect(host.querySelector(".statement-fade-right")?.getAttribute("data-on")).toBe("false");
    act(() => {
      box.scrollLeft = 100;
      box.dispatchEvent(new Event("scroll", { bubbles: true }));
    });
    expect(host.querySelector(".statement-fade-right")?.getAttribute("data-on")).toBe("true");
    render(<StatementTable years={[2024, 2025]} rows={[]} items={[]} />);
    expect(box.scrollLeft).toBe(100);
    render(<StatementTable years={[2023, 2024, 2025]} rows={[]} items={[]} />);
    expect(box.scrollLeft).toBe(600);
  });
  it("shows neither cue when the table fits", () => {
    full = 500;
    render(<StatementTable years={[2025]} rows={[]} items={[]} />);
    expect(host.querySelector<HTMLElement>(".statement-scroll")!.scrollLeft).toBe(0);
    expect(host.querySelector(".statement-label-shadow")?.getAttribute("data-on")).toBe("false");
    expect(host.querySelector(".statement-fade-right")?.getAttribute("data-on")).toBe("false");
  });
  it.each(["narrow", "tablet", "expanded"])("leaves %s scrolling unchanged", (exception) => {
    desktop = exception !== "narrow";
    tablet = exception === "tablet";
    render(
      <TouchReportContext.Provider
        value={{
          enabled: tablet,
          expanded: exception === "expanded",
          tab: "income",
          onExpand: vi.fn(),
          onTab: vi.fn(),
        }}
      >
        <StatementTable years={[2025]} rows={[]} items={[]} />
      </TouchReportContext.Provider>,
    );
    expect(host.querySelector<HTMLElement>(".statement-scroll")!.scrollLeft).toBe(0);
    expect(host.querySelector(".statement-fade-right")).toBeNull();
  });
});

describe("Verification uses the existing record and match results", () => {
  it("uses stored facts rather than stale check detail text", () => {
    render(<VerificationReport state={VERIFICATION_SAMPLE} sample />);
    const checks = [...host.querySelectorAll(".cv-check-matched p")].map((el) => el.textContent);
    expect(checks).toEqual([
      `${VERIFICATION_SAMPLE.record!.nameTh}${VERIFICATION_SAMPLE.record!.nameEn}`,
      VERIFICATION_SAMPLE.record!.registration,
      VERIFICATION_SAMPLE.record!.status,
      VERIFICATION_SAMPLE.record!.capital,
    ]);
  });
  it("does not invent an English name or absent capital", () => {
    render(
      <VerificationReport
        state={{
          ...VERIFICATION_SAMPLE,
          record: { ...VERIFICATION_SAMPLE.record!, nameEn: null, capital: null },
        }}
      />,
    );
    const checks = [...host.querySelectorAll(".cv-check-matched p")];
    expect(checks[0]?.textContent).toBe(VERIFICATION_SAMPLE.record!.nameTh);
    expect(checks[0]?.children).toHaveLength(1);
    expect(checks[3]?.textContent).toBe("Not on file");
  });
  it("preserves mismatches and their existing fix action", () => {
    const update = vi.fn();
    render(
      <VerificationReport
        state={{
          ...VERIFICATION_SAMPLE,
          buyer: false,
          status: "needs_fix",
          checks: VERIFICATION_SAMPLE.checks.map((s) =>
            s.key === 2 ? { ...s, result: "mismatch", detail: "Existing mismatch reason" } : s,
          ),
        }}
        onUpdate={update}
      />,
    );
    expect(host.querySelectorAll(".cv-check-matched")).toHaveLength(3);
    expect(host.querySelector(".cv-check-fix p")?.textContent).toBe("Existing mismatch reason");
    act(() =>
      host
        .querySelector(".cv-check-fix button")!
        .dispatchEvent(new MouseEvent("click", { bubbles: true })),
    );
    expect(update).toHaveBeenCalledOnce();
  });
  it("retains tab keyboard navigation and stored company facts on every tab", () => {
    render(<VerificationReport state={VERIFICATION_SAMPLE} />);
    const tab = host.querySelector('[role="tab"]')!;
    act(() =>
      tab.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })),
    );
    expect(host.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain(
      "Registration",
    );
    expect(host.querySelector(".cv-company-details")?.textContent).toContain(
      VERIFICATION_SAMPLE.record!.registration,
    );
  });
});
