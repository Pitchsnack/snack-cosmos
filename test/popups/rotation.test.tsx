import { act, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { AppPageLayout } from "@/components/app-page-layout";
import { VerificationDialogHost } from "@/components/company-verification/dialog-host";
import { useVerificationDialogHost } from "@/components/company-verification/dialog-context";
import { VERIFICATION_SAMPLE } from "@/components/company-verification/sample";
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
}));
vi.mock("@/components/reports/report-scroll", () => ({
  ReportScroll: ({ children }: { children: React.ReactNode }) => children,
}));
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
const mounts = vi.fn();
function Launch() {
  const show = useVerificationDialogHost();
  useEffect(() => {
    mounts();
  }, []);
  return (
    <button
      onClick={() =>
        show?.({ kind: "sample", state: { ...VERIFICATION_SAMPLE, price: 4900 }, canPay: true })
      }
    >
      View sample
    </button>
  );
}
function Split({ width }: { width: number }) {
  return (
    <AppPageLayout
      mobile={width <= 960}
      sidebarWidth="16rem"
      header={<header>Menu</header>}
      tour={null}
      navigation={width <= 960 ? <div>Drawer</div> : <aside>Sidebar</aside>}
      loading={null}
      workspace={null}
      breadcrumbs={null}
    >
      <VerificationDialogHost>{width >= 1100 ? <Launch /> : null}</VerificationDialogHost>
    </AppPageLayout>
  );
}
function Page() {
  const [open, setOpen] = useState(false),
    [tab, setTab] = useState("Summary");
  useEffect(() => {
    mounts();
  }, []);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <section role="dialog">
          <button
            role="tab"
            aria-selected={tab === "Registration"}
            onClick={() => setTab("Registration")}
          >
            {tab}
          </button>
          <div data-testid="scroll" style={{ overflowY: "auto", height: 100 }}>
            Content
          </div>
        </section>
      )}
    </>
  );
}
function Layout({ width }: { width: number }) {
  return (
    <AppPageLayout
      mobile={width <= 960}
      sidebarWidth="16rem"
      header={null}
      tour={null}
      navigation={width <= 960 ? <div>Drawer</div> : <aside>Sidebar</aside>}
      loading={null}
      workspace={null}
      breadcrumbs={null}
    >
      <Page />
    </AppPageLayout>
  );
}
it("900 → 1000 → 900 keeps the same open dialog, tab and scroll node", async () => {
  mounts.mockClear();
  await act(() => root.render(<Layout width={900} />));
  await act(() => host.querySelector("button")!.click());
  await act(() => host.querySelector<HTMLButtonElement>('[role="tab"]')!.click());
  const dialog = host.querySelector('[role="dialog"]'),
    scroll = host.querySelector<HTMLElement>('[data-testid="scroll"]')!;
  scroll.scrollTop = 43;
  for (const width of [1000, 900]) {
    await act(() => root.render(<Layout width={width} />));
    expect(host.querySelector('[role="dialog"]')).toBe(dialog);
    expect(host.querySelector('[role="tab"]')?.textContent).toBe("Registration");
    expect(scroll.scrollTop).toBe(43);
  }
  expect(mounts).toHaveBeenCalledTimes(1);
});
it("Favourites page-owned sample survives Split panel removal below 1100px", async () => {
  await act(() => root.render(<Split width={1180} />));
  await act(() => host.querySelector("button")!.click());
  const tab = document.querySelector<HTMLButtonElement>('[role="tab"]:nth-child(2)')!;
  await act(() => tab.click());
  const dialog = document.querySelector(".cv-window"),
    body = document.querySelector<HTMLElement>(".cv-window-body")!;
  body.scrollTop = 120;
  for (const width of [1024, 768, 1180]) {
    await act(() => root.render(<Split width={width} />));
    expect(document.querySelector(".cv-window")).toBe(dialog);
    expect(document.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain(
      "Registration",
    );
    expect(body.scrollTop).toBe(120);
  }
});
it("Pay method survives removal of its Split launch panel", async () => {
  await act(() => root.render(<Split width={1180} />));
  await act(() => host.querySelector("button")!.click());
  await act(() =>
    document.querySelector<HTMLButtonElement>(".cv-window-footer .cv-main-button")!.click(),
  );
  const tab = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((x) =>
    x.textContent?.includes("Bank transfer"),
  )!;
  await act(() => tab.click());
  const dialog = document.querySelector(".cv-checkout");
  await act(() => root.render(<Split width={768} />));
  expect(document.querySelector(".cv-checkout")).toBe(dialog);
  expect(document.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain(
    "Bank transfer",
  );
});
it("Favourites installs the host above its conditional Split panel", () => {
  const source = readFileSync("src/routes/_authenticated/marketplace.favourites.tsx", "utf8");
  expect(source).toContain("<VerificationDialogHost><FavouritesPage /></VerificationDialogHost>");
  const box = readFileSync("src/components/company-verification/buyer-box.tsx", "utf8");
  expect(box.replace(/\s/g, "")).toContain("dialogHost({kind,state,");
});
