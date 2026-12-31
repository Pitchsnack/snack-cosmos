// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildClientGroups,
  EMPTY_CHOICE,
  type ClientKind,
  type ClientProfile,
  type ClientWorkspace,
} from "@/lib/control-client-groups";

const state = vi.hoisted(() => ({
  dto: null as ClientWorkspace | null,
  search: {} as Record<string, unknown>,
  navigate: vi.fn(),
  setPersona: vi.fn(),
  sellerPopup: vi.fn(),
  buyerEdit: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => state.navigate,
  useSearch: () => state.search,
}));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
  setupText: (s: string) => s,
}));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () => ({
    data: {
      roles: ["CONTROL"],
      user: { id: "00000000-0000-4000-8000-000000000001" },
      activeWorkspace: { tenantId: null },
    },
  }),
}));
vi.mock("@/hooks/use-marketplace", () => ({
  useIsMarketplace: () => true,
  usePersona: () => ({ persona: "seller", setPersona: state.setPersona }),
}));
vi.mock("@/hooks/use-favorites", () => ({ useFavoriteStartups: () => ({ ids: new Set() }) }));
vi.mock("@/hooks/use-browse-card-opener", () => ({
  useBrowseCardOpener: () => ({ popupId: null, open: vi.fn(), close: vi.fn() }),
}));
vi.mock("@/hooks/use-hidden-profiles", () => ({
  useHiddenProfiles: () => ({ byStartup: new Map() }),
}));
vi.mock("@/lib/control-client-groups.functions", () => ({
  getControlClients: async () => state.dto,
  getControlMyCompanyClients: async () => state.dto,
  saveControlClientChoice: vi.fn(),
  assignControlClient: vi.fn(),
  setControlClientLead: vi.fn(),
}));
vi.mock("@/components/control/control-profile-details", () => ({
  useControlProfileDetails: () => ({
    sellers: state.dto?.profiles.filter((p) => p.kind === "seller") ?? [],
    firms: state.dto?.profiles.filter((p) => p.kind === "advisor") ?? [],
    state: () => "ready",
    failed: false,
    retry: () => {},
    buyerLoader: null,
  }),
}));
vi.mock("@/components/control/control-add-profile", () => ({ ControlAddProfile: () => null }));
vi.mock("@/components/control/client-contact", () => ({ ClientContact: () => null }));
vi.mock("@/components/control/client-dialogs", () => ({
  ClientMoveDialog: () => null,
  ClientLeadDialog: () => null,
}));
vi.mock("@/components/advisor/advisor-my-company", () => ({
  ADVISOR_FIRMS_KEY: ["advisor-firms", "mine"],
  useMyAdvisorFirms: () => ({ data: [] }),
  FirmPanel: ({ f }: { f: { id: string } }) => <div data-test-panel={f.id} />,
}));
vi.mock("@/components/advisor/advisor-firm-card", () => ({
  FirmCard: ({ f }: { f: { id: string } }) => <article data-test-card={f.id} />,
}));
vi.mock("@/components/advisor/advisor-firm-edit", () => ({
  AdvisorFirmEdit: () => null,
}));
vi.mock("@/components/my-business/seller-owner-card", () => ({
  SellerOwnerCardData: ({ s }: { s: { id: string } }) => <div data-test-card={s.id} />,
}));
vi.mock("@/components/my-business/admin-investor-profiles", () => ({
  AdminInvestorProfiles: ({ ids, part }: { ids: string[]; part: string }) =>
    part === "panel" ? <div data-test-panel={ids[0]} /> : <div data-test-card={ids[0]} />,
}));
vi.mock("@/components/marketplace/owner-list-rows", () => ({
  OwnerListHead: () => null,
  OwnerFirmListView: () => null,
}));
vi.mock("@/components/my-business/my-business-profiles", () => ({
  BusinessCard: ({ s }: { s: { id: string } }) => <div data-test-card={s.id} />,
  FolderTab: () => null,
  SellerCompanyPanel: ({ s }: { s: { id: string } }) => <div data-test-panel={s.id} />,
}));
vi.mock("@/components/my-business/company-scroll-layout", () => ({
  CompanyScrollLayout: ({ list, panel }: { list: React.ReactNode; panel: React.ReactNode }) => (
    <div>
      <div data-test-list>{list}</div>
      <section>{panel}</section>
    </div>
  ),
}));
vi.mock("@/components/my-business/seller-edit-popup", () => ({
  SellerEditPopup: (props: { fallbackView: string }) => {
    state.sellerPopup(props);
    return <div data-test-seller-edit-popup={props.fallbackView} />;
  },
}));
vi.mock("@/components/my-business/buyer-investor-edit", () => ({
  BUYER_INVESTOR_KEY: ["buyer-investor", "mine"],
  buyerInvestorKey: (id: string) => ["buyer-investor", id],
  BuyerInvestorEdit: (props: { id?: string; initialView?: string }) => {
    state.buyerEdit(props);
    return <div data-test-buyer-edit={props.id ?? "mine"} />;
  },
}));
vi.mock("@/components/common/edit-info-popup", () => ({
  markEditPushed: vi.fn(),
  leaveEditUrl: (fn: () => void) => fn(),
  useTr: () => (en: string) => en,
  EditInfoPopup: ({
    companyName,
    subtitle,
    onClosed,
    children,
  }: {
    companyName: string;
    subtitle: string;
    onClosed: () => void;
    children: React.ReactNode;
  }) => (
    <div data-test-edit-popup data-company-name={companyName} data-subtitle={subtitle}>
      <button type="button" onClick={onClosed}>
        Close popup
      </button>
      {children}
    </div>
  ),
}));

import { ControlCompany } from "@/components/control/control-company";
import { ProfileEditPopup } from "@/components/my-business/profile-edit-popup";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const makeProfile = (n: number, kind: ClientKind, root = true): ClientProfile => ({
  id: id(n),
  kind,
  name: `${kind} Co ${n}`,
  ref: `REF-${n}`,
  type: kind,
  live: true,
  updatedAt: "2026-12-30T00:00:00Z",
  rootKind: root ? kind : null,
  rootId: root ? id(n) : null,
  sector: null,
  hq: null,
  regNo: null,
  email: null,
  phone: null,
  contactName: null,
});

const workspace = (root: ClientProfile): ClientWorkspace => ({
  workspace: "control",
  profiles: [root],
  groups: buildClientGroups([root], []),
  members: [],
  choice: {
    ...EMPTY_CHOICE,
    clientMode: "one",
    clientKind: root.kind,
    clientId: root.id,
  },
});

let host: HTMLDivElement;
let root: Root;
let qc: QueryClient;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  state.search = {};
  state.navigate.mockReset();
  state.setPersona.mockReset();
  state.sellerPopup.mockReset();
  state.buyerEdit.mockReset();
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const mount = async (el: React.ReactNode) => {
  await act(async () => root.render(<QueryClientProvider client={qc}>{el}</QueryClientProvider>));
  for (let i = 0; i < 10; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
    if (!host.textContent?.includes("Loading clients")) break;
  }
};

describe("Control My Company edit pop-ups", () => {
  it("mounts SellerEditPopup on the Seller tab and not on Buyer or Advisor tabs", async () => {
    state.dto = workspace(makeProfile(1, "seller"));
    await mount(<ControlCompany kind="seller" />);
    expect(host.querySelector("[data-test-seller-edit-popup='public']")).not.toBeNull();

    qc.clear();
    state.dto = workspace(makeProfile(2, "buyer"));
    await mount(<ControlCompany kind="buyer" />);
    expect(host.querySelector("[data-test-seller-edit-popup]")).toBeNull();

    qc.clear();
    state.dto = workspace(makeProfile(3, "advisor"));
    await mount(<ControlCompany kind="advisor" />);
    expect(host.querySelector("[data-test-seller-edit-popup]")).toBeNull();
  });

  it("Edit client passes investor ID for buyers, panel ID for sellers, and firm ID for advisors", async () => {
    const buyer = makeProfile(2, "buyer");
    state.dto = workspace(buyer);
    await mount(<ControlCompany kind="buyer" />);
    const btn = [...host.querySelectorAll("button")].find((b) => b.textContent === "Edit client");
    expect(btn).toBeTruthy();
    await act(async () => {
      btn!.click();
    });
    expect(state.setPersona).toHaveBeenCalledWith("buyer");
    expect(state.navigate).toHaveBeenCalledWith({
      to: "/marketplace/my-company",
      search: { edit: "profile", investor: buyer.id, from: "private" },
    });

    state.navigate.mockReset();
    qc.clear();
    const seller = makeProfile(1, "seller");
    state.dto = workspace(seller);
    await mount(<ControlCompany kind="seller" />);
    const sBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "Edit client");
    await act(async () => {
      sBtn!.click();
    });
    expect(state.navigate).toHaveBeenCalledWith({
      to: "/my-startups",
      search: { edit: "startup", panel: seller.id },
    });

    state.navigate.mockReset();
    qc.clear();
    const advisor = makeProfile(3, "advisor");
    state.dto = workspace(advisor);
    await mount(<ControlCompany kind="advisor" />);
    const aBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "Edit client");
    await act(async () => {
      aBtn!.click();
    });
    expect(state.navigate).toHaveBeenCalledWith({
      to: "/marketplace/my-company",
      search: { edit: "profile", firm: advisor.id, from: "private" },
    });
  });

  it("ProfileEditPopup opens BuyerInvestorEdit with the selected investor ID and clears it on close", async () => {
    const buyerId = id(42);
    qc.setQueryData(["buyer-investor", buyerId], {
      ok: true,
      data: { investor: { investor_name: "Selected Buyer Fund" } },
    });
    state.search = { edit: "profile", investor: buyerId, from: "private" };
    await mount(<ProfileEditPopup advisor={false} />);

    const popup = host.querySelector("[data-test-edit-popup]");
    expect(popup?.getAttribute("data-company-name")).toBe("Selected Buyer Fund");
    expect(host.querySelector(`[data-test-buyer-edit='${buyerId}']`)).not.toBeNull();
    expect(state.buyerEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: buyerId, initialView: "private" }),
    );

    const closeBtn = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Close popup",
    );
    await act(async () => {
      closeBtn!.click();
    });
    expect(state.navigate).toHaveBeenCalledTimes(1);
    const call = state.navigate.mock.calls[0]?.[0] as {
      search: (p: Record<string, unknown>) => Record<string, unknown>;
    };
    expect(call.search({ edit: "profile", investor: buyerId, firm: "x", keep: "1" })).toEqual({
      edit: undefined,
      section: undefined,
      firm: undefined,
      investor: undefined,
      from: undefined,
      add: undefined,
      new: undefined,
      tour: undefined,
      keep: "1",
    });
  });
});
vi.mock("@/lib/eligibility-review.functions", async () => (await import("../eligibility/functions-mock")).default);
