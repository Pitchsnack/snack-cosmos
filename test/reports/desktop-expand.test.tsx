import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseStatementFit, statementNaturalWidth } from "@/components/financials/statement-fit";
import { StatementTable } from "@/components/financials/statement-table";
import { TouchReportContext } from "@/components/reports/touch-report";
import { HubExpandBox } from "@/components/reports/hub-expand";
vi.mock("@/i18n/language", () => ({ useTranslation: () => ({ language: "en" }) }));
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  (globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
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
describe("Desktop expanded statements", () => {
  it.each([
    [1600, 0, 1],
    [1450, 1, 1],
    [1200, 2, 1],
    [1000, 3, 1],
    [600, 3, 600 / 900],
  ])(
    "uses the first natural layout fitting %ipx, scales only after the last",
    (available, level, scale) => {
      expect(chooseStatementFit(available, [1500, 1400, 1100, 900])).toEqual({
        level,
        width: Math.max(available, [1500, 1400, 1100, 900][level]!),
        scale,
      });
    },
  );
  it("measures a cell running beyond the table border box", () => {
    const table = document.createElement("table");
    table.innerHTML = "<tr><td>large figure</td></tr>";
    vi.spyOn(table, "getBoundingClientRect").mockReturnValue({ left: 20, width: 500 } as DOMRect);
    const cell = table.querySelector("td")!;
    vi.spyOn(cell, "getBoundingClientRect").mockReturnValue({ left: 480 } as DOMRect);
    vi.spyOn(cell, "scrollWidth", "get").mockReturnValue(120);
    expect(statementNaturalWidth(table)).toBe(580);
  });
  it("fits all displayed years, refits changed years and preserves normal table rendering", () => {
    let available = 1200;
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => available);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (
      this: HTMLElement,
    ) {
      return (
        (
          { full: 1500, "full-wrap": 1400, tight: 1100, "tight-wrap": 900 } as Record<
            string,
            number
          >
        )[this.dataset["statementFit"] ?? ""] ?? 0
      );
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(500);
    const onFit = vi.fn();
    const render = (years: number[], expanded = true) =>
      act(() =>
        root.render(
          <TouchReportContext.Provider
            value={{ enabled: false, expanded, tab: "income", onExpand: vi.fn(), onTab: vi.fn() }}
          >
            <StatementTable years={years} rows={[]} items={[]} onFit={onFit} fitKey="income" />
          </TouchReportContext.Provider>,
        ),
      );
    render([2021, 2022, 2023, 2024, 2025]);
    expect(host.querySelector("table")?.dataset["statementFit"]).toBe("tight");
    expect(host.querySelectorAll(".statement-year")).toHaveLength(5);
    expect(onFit).toHaveBeenLastCalledWith("income", 1);
    available = 600;
    act(() => window.dispatchEvent(new Event("resize")));
    expect(host.querySelector("table")?.dataset["statementFit"]).toBe("tight-wrap");
    expect(host.querySelector("table")?.style.transform).toContain("scale(0.666");
    available = 1600;
    render([2024, 2025]);
    expect(host.querySelector("table")?.dataset["statementFit"]).toBe("full");
    expect(host.querySelector("table")?.style.transform).toBe("");
    render([2024, 2025], false);
    expect(host.querySelector("table")?.dataset["statementFit"]).toBeUndefined();
    expect(host.querySelector(".statement-scroll")?.hasAttribute("data-desktop-fit")).toBe(false);
  });
  it.each([1280, 1440, 1920])("both page and buyer Expand use window edges at %ipx", (width) => {
    vi.stubGlobal("innerWidth", width);
    const dialog = document.createElement("div");
    dialog.className = "hub-dialog";
    const anchor = document.createElement("div");
    dialog.append(anchor);
    document.body.append(dialog);
    for (const target of [null, anchor]) {
      act(() =>
        root.render(
          <HubExpandBox
            anchor={target}
            title="Statements"
            tag={null}
            sub="Company"
            icon={null}
            onClose={vi.fn()}
            closeLabel="Close"
            closeTip="Close"
          >
            <p>Report</p>
          </HubExpandBox>,
        ),
      );
      const box = document.querySelector<HTMLElement>(".hub-expand")!;
      expect(box.style.position).toBe("fixed");
      expect(box.style.left).toBe("16px");
      expect(box.style.top).toBe("16px");
      expect(box.style.width).toBe(`${width - 32}px`);
      expect(document.body.style.overflow).toBe("hidden");
    }
    act(() => root.render(null));
    expect(document.body.style.overflow).toBe("");
    dialog.remove();
  });
});
