// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompanyScrollLayout } from "@/components/my-business/company-scroll-layout";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let main: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  });
  main = document.createElement("main");
  host = document.createElement("div");
  main.append(host);
  document.body.append(main);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  main.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function render(pageScroll: boolean) {
  await act(async () =>
    root.render(
      <CompanyScrollLayout
        pageScroll={pageScroll}
        list={<div>Cards</div>}
        panel={<div>Details</div>}
        listLabel="Profiles"
        panelLabel="Profile details"
      />,
    ),
  );
}

describe("CompanyScrollLayout page scrolling", () => {
  it("grouped mode leaves the outer page unlocked and does not measure a viewport height", async () => {
    await render(true);
    const layout = host.querySelector<HTMLElement>(".company-scroll-layout")!;
    expect(main.classList.contains("company-scroll-page")).toBe(false);
    expect(layout.getAttribute("data-company-page-scroll")).toBe("true");
    expect(layout.style.getPropertyValue("--company-scroll-height")).toBe("");
  });

  it("the standard two-column mode keeps its viewport lock and measured height", async () => {
    await render(false);
    const layout = host.querySelector<HTMLElement>(".company-scroll-layout")!;
    expect(main.classList.contains("company-scroll-page")).toBe(true);
    expect(layout.getAttribute("data-company-page-scroll")).toBeNull();
    expect(layout.style.getPropertyValue("--company-scroll-height")).not.toBe("");
  });

  it("switching modes removes the old lock and height before restoring them", async () => {
    await render(false);
    expect(main.classList.contains("company-scroll-page")).toBe(true);
    await render(true);
    const layout = host.querySelector<HTMLElement>(".company-scroll-layout")!;
    expect(main.classList.contains("company-scroll-page")).toBe(false);
    expect(layout.style.getPropertyValue("--company-scroll-height")).toBe("");
    await render(false);
    expect(main.classList.contains("company-scroll-page")).toBe(true);
    expect(layout.style.getPropertyValue("--company-scroll-height")).not.toBe("");
  });
});
