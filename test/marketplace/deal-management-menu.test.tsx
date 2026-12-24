// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Handshake } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TH } from "../../src/i18n/th";

const state = vi.hoisted(() => ({
  path: "/marketplace/pipeline/overview",
  language: "en",
  seller: true,
  you: 3,
  newInv: 2,
  navigate: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, className, onClick, ...rest }: Record<string, unknown>) => (
    <a
      href={to as string}
      className={className as string}
      aria-current={rest["aria-current"] as "page" | undefined}
      onClick={(e) => {
        e.preventDefault();
        (onClick as (() => void) | undefined)?.();
      }}
    >
      {children as ReactNode}
    </a>
  ),
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: state.path, search: {} } }),
  useNavigate: () => state.navigate,
  useRouter: () => ({ subscribe: () => () => undefined }),
}));
vi.mock("@/hooks/use-pipeline-workspace", () => ({
  usePipelineWorkspace: () => ({
    seller: state.seller,
    counts: { all: 6, watch: 1, you: state.you, history: 4 },
    newInv: state.newInv,
  }),
}));
vi.mock("@/hooks/use-marketplace", () => ({
  usePersona: () => ({ persona: state.seller ? "seller" : "buyer" }),
}));
vi.mock("@/hooks/use-pipeline-prefetch", () => ({ usePipelinePrefetch: () => () => undefined }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({
    language: state.language,
    t: (s: string) => (state.language === "th" ? ((TH as Record<string, string>)[s] ?? s) : s),
  }),
}));
vi.mock("@/components/marketplace/rail-tip", () => ({
  RailTip: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/ui/popover", () => ({
  Popover: ({ children }: { children: ReactNode }) => <>{children}</>,
  PopoverTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  PopoverContent: ({ children, className }: { children: ReactNode; className?: string }) => (
    <div data-flyout className={className}>
      {children}
    </div>
  ),
}));

import { PipelineSubmenu } from "../../src/components/pipeline/submenu";
import { PIPELINE_PAGES } from "../../src/lib/pipeline-pages";

let host: HTMLDivElement;
let root: Root;
async function mount(collapsed = false) {
  await act(async () => {
    root.render(<PipelineSubmenu collapsed={collapsed} />);
  });
}
const parent = () => host.querySelector<HTMLButtonElement>("button.pipeline-parent")!;
const items = () => [...host.querySelectorAll<HTMLAnchorElement>("a.pipeline-sub-link")];
const names = () => items().map((a) => a.querySelector("span")?.textContent);

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = () => undefined;
  Object.assign(state, {
    path: "/marketplace/pipeline/overview",
    language: "en",
    seller: true,
    you: 3,
    newInv: 2,
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("Deal Management row", () => {
  it.each([
    ["en", "Deal Management", "Deal Management pages"],
    ["th", "การจัดการดีล", "หน้าการจัดการดีล"],
  ])(
    "open menu (%s): the name, the group label and four pages without History",
    async (lang, name, group) => {
      state.language = lang;
      await mount();
      expect(parent().textContent).toContain(name);
      expect(parent().textContent).not.toMatch(/Pipeline|ไปป์ไลน์/);
      expect(host.querySelector("[role=group]")?.getAttribute("aria-label")).toBe(group);
      expect(items().map((a) => a.getAttribute("href"))).toEqual([
        "/marketplace/pipeline/overview",
        "/marketplace/pipeline/invitations",
        "/marketplace/pipeline/all-deals",
        "/marketplace/pipeline/watchlist",
      ]);
      expect(host.textContent).not.toMatch(/History|ประวัติ/);
    },
  );

  it("uses the handshake icon", async () => {
    await mount();
    const probe = document.createElement("div");
    const r = createRoot(probe);
    await act(async () => r.render(<Handshake />));
    expect(parent().querySelector("svg")?.innerHTML).toBe(probe.querySelector("svg")?.innerHTML);
    act(() => r.unmount());
  });

  it("keeps the counts of the other pages", async () => {
    await mount();
    expect(items().map((a) => a.textContent)).toEqual([
      "Overview",
      "NDA Invitations2",
      "All deals6",
      "Deal watchlist1",
    ]);
  });

  it.each([
    ["en", true, "Deal Management · 3 waiting on you", "DEAL MANAGEMENT"],
    ["en", false, "Deal Management · 3 waiting on you · 2 new NDA invitations", "DEAL MANAGEMENT"],
    ["th", false, "การจัดการดีล · รอท่านดำเนินการ 3 · คำเชิญ NDA ใหม่ 2", "การจัดการดีล"],
  ])(
    "folded menu (%s, seller %s): the icon label and the flyout heading",
    async (lang, seller, label, heading) => {
      Object.assign(state, { language: lang, seller });
      await mount(true);
      expect(parent().getAttribute("aria-label")).toBe(label);
      expect(host.querySelector(".pipeline-fly-heading")?.textContent).toBe(heading);
      expect(names()).toHaveLength(4);
      expect(host.querySelector("[data-flyout]")?.textContent).not.toMatch(/History|ประวัติ/);
    },
  );

  it("the History page stays in the page list, and the menu leaves it out", () => {
    expect(PIPELINE_PAGES.map(([key]) => key)).toContain("history");
  });
});

describe("the selected look of the Deal Management row", () => {
  it("sub-menu open on one of its pages: no tint, the page's item is the selected one", async () => {
    await mount();
    expect(parent().hasAttribute("data-active")).toBe(false);
    expect(parent().hasAttribute("data-current")).toBe(true);
    expect(parent().hasAttribute("data-tint")).toBe(true);
    expect(
      items()
        .filter((a) => a.getAttribute("aria-current") === "page")
        .map((a) => a.textContent),
    ).toEqual(["Overview"]);
  });

  it("sub-menu folded on one of its pages: the row is tinted", async () => {
    await mount();
    await act(async () => parent().click());
    expect(items()).toHaveLength(0);
    expect(parent().hasAttribute("data-active")).toBe(true);
    expect(parent().hasAttribute("data-current")).toBe(false);
  });

  it("History open: no item is filled and the row shows as selected", async () => {
    state.path = "/marketplace/pipeline/history";
    await mount();
    expect(items().some((a) => a.getAttribute("aria-current") === "page")).toBe(false);
    expect(parent().hasAttribute("data-current")).toBe(true);
    await act(async () => parent().click());
    expect(parent().hasAttribute("data-active")).toBe(true);
  });

  it("folded menu: the icon is the selected one on its pages only", async () => {
    await mount(true);
    expect(parent().hasAttribute("data-active")).toBe(true);
    expect(parent().hasAttribute("data-tint")).toBe(true);
    state.path = "/marketplace/messages";
    await mount(true);
    expect(parent().hasAttribute("data-active")).toBe(false);
  });

  it("off its pages the row is not selected", async () => {
    state.path = "/marketplace/messages";
    await mount();
    expect(parent().hasAttribute("data-active")).toBe(false);
    expect(parent().hasAttribute("data-current")).toBe(false);
  });
});

describe("the selected item's colours", () => {
  const css = readFileSync("src/styles.css", "utf8");
  const work = readFileSync("src/styles/pipeline-workspace.css", "utf8");
  it.each([
    ["seller", "#fef3dc", "#b45309"],
    ["buyer", "#eef0fd", "#4338ca"],
    ["advisor", "#e6f4f1", "#0f766e"],
  ])("%s: the tint and the icon colour", (role, tint, icon) => {
    expect(css).toContain(
      `html:not(.dark) [data-mkt-view="${role}"] { --menu-on-tint: ${tint}; --menu-on-icon: ${icon}; }`,
    );
  });
  it("text #151A28 at 600, the tint kept on hover, and the role's 16% tint in dark mode", () => {
    expect(css).toContain("html:not(.dark) [data-mkt-view] { --menu-on-ink: #151a28; }");
    expect(css).toContain(
      ".menu-on, .menu-on:hover { background: var(--menu-on-tint); color: var(--menu-on-ink); font-weight: 600; }",
    );
    expect(css).toContain(".menu-on > svg:first-child { color: var(--menu-on-icon); }");
    expect(css).toContain(
      "--menu-on-tint: var(--role-pill-bg); --menu-on-icon: var(--role-pill-fg);",
    );
    expect(css).toMatch(
      /\.dark \[data-mkt-view="buyer"\] \{ --role-pill-bg: rgba\(165, 173, 255, 0\.16\)/,
    );
  });
  it("the page under a sub-menu keeps its solid fill, and Admin rows keep theirs", () => {
    expect(work).toContain(
      ".pipeline-sub-link[aria-current=page]{background:var(--role-accent);color:var(--role-on);font-weight:600}",
    );
    expect(work).toContain(
      ".pipeline-parent[data-active] {background:var(--role-accent);color:var(--role-on)}",
    );
    expect(work).toContain(".pipeline-parent[data-tint][data-active],");
  });
});
