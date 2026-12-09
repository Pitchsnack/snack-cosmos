import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const mock = vi.hoisted(() => ({
  searches: {} as Record<string, Record<string, unknown>>,
  params: {} as Record<string, Record<string, string>>,
  page: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Outlet: () => <div data-testid="route-outlet" />,
  createFileRoute: (id: string) => (options: Record<string, unknown>) => ({
    id,
    options,
    useSearch: () => mock.searches[id] ?? {},
    useParams: () => mock.params[id] ?? {},
  }),
}));
vi.mock("@/components/reports/reports-hub", () => ({
  SellerReportsPage: (props: Record<string, unknown>) => {
    mock.page(props);
    return (
      <div
        data-testid="seller-reports-page"
        data-company={(props.companyId as string | undefined) ?? ""}
        data-pipeline={(props.pipelineId as string | undefined) ?? ""}
        data-report={(props.initialReport as string | undefined) ?? ""}
      />
    );
  },
}));

import { Route as ParentRoute } from "../../src/routes/_authenticated/my-reports";
import { Route as IndexRoute } from "../../src/routes/_authenticated/my-reports.index";
import { Route as BuyerRoute } from "../../src/routes/_authenticated/my-reports.buyer.$pipelineId";

let root: Root;
let mount: HTMLDivElement;

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mount = document.createElement("div");
  document.body.append(mount);
  root = createRoot(mount);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});

async function renderRoute(route: { options: Record<string, unknown> }) {
  const Page = route.options.component as React.ComponentType;
  await act(async () => root.render(<Page />));
}

describe("seller one-buyer report routes", () => {
  it("the My reports parent renders only its child outlet", async () => {
    await renderRoute(ParentRoute as never);
    expect(mount.querySelector("[data-testid=route-outlet]")).not.toBeNull();
    expect(mock.page).not.toHaveBeenCalled();
  });

  it("/my-reports keeps Tools › My reports and its company/report search", async () => {
    mock.searches["/_authenticated/my-reports/"] = { company: "company-a", report: "risk" };
    await renderRoute(IndexRoute as never);
    expect(mock.page).toHaveBeenCalledWith({ companyId: "company-a", initialReport: "risk" });
    expect(mount.textContent).not.toContain("route-outlet");
  });

  it("the buyer route renders the deal page with its named report", async () => {
    const id = "/_authenticated/my-reports/buyer/$pipelineId";
    mock.params[id] = { pipelineId: "deal-b" };
    mock.searches[id] = { report: "pnl", from: "reports" };
    await renderRoute(BuyerRoute as never);
    expect(mock.page).toHaveBeenCalledWith({ pipelineId: "deal-b", initialReport: "pnl" });
    expect(mount.querySelector("[data-pipeline=deal-b]")).not.toBeNull();
    expect(mount.querySelector("[data-report=pnl]")).not.toBeNull();
    expect(mount.querySelector("[data-company]")?.getAttribute("data-company")).toBe("");
  });

  it("the buyer route without ?report leaves opening to the one-buyer rule", async () => {
    const id = "/_authenticated/my-reports/buyer/$pipelineId";
    mock.params[id] = { pipelineId: "deal-b" };
    mock.searches[id] = {};
    await renderRoute(BuyerRoute as never);
    expect(mock.page).toHaveBeenCalledWith({ pipelineId: "deal-b", initialReport: undefined });
    expect(mount.querySelector("[data-report]")?.getAttribute("data-report")).toBe("");
  });
});
