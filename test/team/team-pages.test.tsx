import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import type { TeamWorkspaceDTO } from "../../src/lib/team";

const state = vi.hoisted(() => ({
  control: true,
  role: "admin",
  persona: "seller",
  language: "en",
}));
const calls = vi.hoisted(() => ({
  saveContact: vi.fn(),
  saveMember: vi.fn(),
  assign: vi.fn(),
  retire: vi.fn(),
  invalidate: vi.fn(),
  copy: vi.fn(),
}));
vi.mock("@/lib/team.functions", () => ({
  getTeamWorkspace: { key: "get" },
  getPitchSnackTeamContact: { key: "contact" },
  saveTeamContact: { key: "saveContact" },
  saveTeamMember: { key: "saveMember" },
  assignTeamLeads: { key: "assign" },
  retireTeamMember: { key: "retire" },
}));
vi.mock("@tanstack/react-query", async (importActual) => ({
  ...(await importActual<typeof import("@tanstack/react-query")>()),
  useSuspenseQuery: (options: { queryKey: string[] }) => ({
    data: options.queryKey[0] === "control-team-workspace" ? teamData : contactData,
  }),
  useQueryClient: () => ({ invalidateQueries: calls.invalidate }),
}));
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: { key: string }) => calls[fn.key as keyof typeof calls] ?? vi.fn(),
}));
vi.mock("@/hooks/use-session-context", () => ({
  usePermissions: () => ({ isControl: state.control, isLoading: false }),
}));
vi.mock("@/hooks/use-marketplace", () => ({
  usePersona: () => ({ role: state.role, persona: state.persona }),
}));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: state.language, t: (text: string) => text }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-dialog>{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <header>{children}</header>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <footer>{children}</footer>,
}));

import { TeamPage } from "../../src/components/team/team-page";
import { TeamContactPage } from "../../src/components/team/team-contact-page";

const members: TeamWorkspaceDTO["members"] = [
  {
    id: "m1",
    name: "Siriporn Chaiyo",
    position: "Deal Lead",
    workEmail: "siriporn@pitchsnack.com",
    workPhone: "+66 81 111 1111",
    role: "deal_lead",
  },
  {
    id: "m2",
    name: "Narin Boonmee",
    position: "Manager",
    workEmail: "narin@pitchsnack.com",
    workPhone: "+66 2 000 0001",
    role: "firm_admin",
  },
  {
    id: "m3",
    name: "View Only",
    position: "Analyst",
    workEmail: "viewer@pitchsnack.com",
    workPhone: null,
    role: "viewer",
  },
];
const teamData: TeamWorkspaceDTO = {
  contact: {
    team: "PitchSnack team",
    name: "Narin Boonmee",
    position: "Client Relations Manager",
    email: "support@pitchsnack.com",
    phone: "+66 2 000 0000",
    address: "Bangkok, Thailand",
  },
  members,
  clients: Array.from({ length: 60 }, (_, index) => ({
    id: `c${index}`,
    kind: index % 2 ? ("buyer" as const) : ("seller" as const),
    name: index === 0 ? "Lakeshore Capital" : `Client ${index}`,
    ref: index === 0 ? "INV-1001" : `${index % 2 ? "INV" : "PS"}-${2000 + index}`,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    leadId: index < 20 ? "m1" : index < 30 ? "m2" : null,
  })),
};
const contactData = teamData.contact;
const trees: ReactTestRenderer[] = [];
beforeAll(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(globalThis, "navigator", {
    value: { clipboard: { writeText: calls.copy } },
    configurable: true,
  });
});
afterEach(async () => {
  for (const tree of trees.splice(0))
    await act(async () => {
      tree.unmount();
    });
  vi.clearAllMocks();
  Object.assign(state, { control: true, role: "admin", persona: "seller", language: "en" });
});
async function render(element: React.ReactElement) {
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(element);
  });
  if (!tree) throw new Error("Missing tree");
  trees.push(tree);
  return tree;
}
const text = (tree: ReactTestRenderer) => {
  const walk = (value: unknown): string => {
    if (typeof value === "string" || typeof value === "number") return String(value);
    if (Array.isArray(value)) return value.map(walk).join("");
    if (value && typeof value === "object" && "children" in value)
      return walk((value as { children: unknown }).children);
    return "";
  };
  return walk(tree.toJSON());
};
const content = (value: React.ReactNode): string => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(content).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(value))
    return content(value.props.children);
  return "";
};
const button = (tree: ReactTestRenderer, label: string) =>
  tree.root.findAll(
    (node) => node.type === "button" && content(node.props.children).includes(label),
  )[0];
const click = async (node: { props: { onClick: () => unknown } }) => {
  await act(async () => {
    await node.props.onClick();
  });
};

describe("Control Team page", () => {
  it("shows the Team page for Control admins and refuses other accounts", async () => {
    const tree = await render(<TeamPage />);
    expect(text(tree)).toContain("Team members");
    expect(text(tree)).toContain("Unassigned");
    expect(text(tree)).toContain("support@pitchsnack.com");
    expect(text(tree)).toContain("30 clients ›");
    await act(async () => {
      tree.unmount();
    });
    trees.pop();
    state.control = false;
    const refused = await render(<TeamPage />);
    expect(text(refused)).toContain("only available to Control admins");
  });

  it("opens No lead from Unassigned and a member's own client filter", async () => {
    const tree = await render(<TeamPage />);
    await click(button(tree, "30 clients ›")!);
    expect(tree.root.findByProps({ "aria-label": "Lead" }).props.value).toBe("none");
    expect(text(tree)).not.toContain("Every client has a lead.");
    const fresh = await render(<TeamPage />);
    await click(button(fresh, "20 clients ›")!);
    expect(fresh.root.findByProps({ "aria-label": "Lead" }).props.value).toBe("m1");
  });

  it("searches, filters sides and pages 25 newest clients", async () => {
    const tree = await render(<TeamPage />);
    await click(button(tree, "Client leads")!);
    expect(text(tree)).toContain("Page 1 / 3");
    expect(
      tree.root.findAll((node) => node.props["aria-label"]?.startsWith?.("Select Client")),
    ).toHaveLength(25);
    await click(button(tree, "Next")!);
    expect(text(tree)).toContain("Page 2 / 3");
    const search = tree.root.findByProps({ "aria-label": "Search clients" });
    await act(async () => {
      search.props.onChange({ target: { value: "inv-1001" } });
    });
    expect(text(tree)).toContain("Lakeshore Capital");
    expect(text(tree)).toContain("Page 1 / 1");
    await act(async () => {
      search.props.onChange({ target: { value: "nothing-matches" } });
    });
    expect(text(tree)).toContain("No clients match.");
  });

  it("ticks a page, selects all matches and bulk assigns an eligible lead", async () => {
    calls.assign.mockResolvedValue({ ok: true });
    const tree = await render(<TeamPage />);
    await click(button(tree, "Client leads")!);
    await act(async () => {
      tree.root.findByProps({ "aria-label": "Select this page" }).props.onChange();
    });
    expect(text(tree)).toContain("25 selected");
    await click(button(tree, "Select all 60 that match")!);
    expect(text(tree)).toContain("60 selected");
    const assign = button(tree, "Assign")!;
    expect(assign.props.disabled).toBe(true);
    await act(async () => {
      tree.root
        .findByProps({ "aria-label": "Assign lead" })
        .props.onChange({ target: { value: "m2" } });
    });
    expect(button(tree, "Assign")!.props.disabled).toBe(false);
    await click(button(tree, "Assign")!);
    expect(calls.assign).toHaveBeenCalledWith({
      data: { clients: expect.arrayContaining([{ kind: "seller", id: "c0" }]), memberId: "m2" },
    });
    expect(calls.assign.mock.calls[0]?.[0]?.data.clients).toHaveLength(60);
  });

  it("keeps Reassign and remove off until a choice and preserves the member id", async () => {
    calls.retire.mockResolvedValue({ ok: true });
    const tree = await render(<TeamPage />);
    await click(tree.root.findByProps({ "aria-label": "Remove Siriporn Chaiyo" }));
    expect(text(tree)).toContain("Siriporn leads 20 clients");
    expect(button(tree, "Reassign and remove")!.props.disabled).toBe(true);
    await act(async () => {
      tree.root
        .findByProps({ id: "retire-replacement" })
        .props.onChange({ target: { value: "m2" } });
    });
    await click(button(tree, "Reassign and remove")!);
    expect(calls.retire).toHaveBeenCalledWith({
      data: { id: "m1", reassign: true, replacementId: "m2", makeViewer: false },
    });
  });

  it("never offers a Viewer as a client lead and renders Thai interface text", async () => {
    state.language = "th";
    const tree = await render(<TeamPage />);
    expect(text(tree)).toContain("สมาชิกทีม");
    expect(text(tree)).toContain("ลูกค้าที่ไม่มีผู้รับผิดชอบจะแสดงข้อมูลติดต่อทีมงาน");
    await click(button(tree, "ผู้รับผิดชอบลูกค้า")!);
    const leadSelect = tree.root.findAll((node) =>
      node.props["aria-label"]?.startsWith?.("ผู้รับผิดชอบของ "),
    )[0];
    expect(content(leadSelect?.props.children)).not.toContain("View Only");
  });
});

describe("seller and buyer Team contact page", () => {
  it("shows stored rows, Help desk, Email, Call and Copy", async () => {
    state.persona = "buyer";
    const tree = await render(<TeamContactPage />);
    expect(text(tree)).toContain("your investor profile");
    expect(text(tree)).toContain("PitchSnack · Bangkok, Thailand");
    expect(text(tree)).toContain("Message the team");
    expect(
      tree.root.findAllByProps({ href: "mailto:support@pitchsnack.com" }).length,
    ).toBeGreaterThan(0);
    expect(tree.root.findAllByProps({ href: "tel:+6620000000" }).length).toBeGreaterThan(0);
    await click(button(tree, "Copy")!);
    expect(calls.copy).toHaveBeenCalledWith("support@pitchsnack.com");
  });

  it("uses the exact Thai wording and Bangkok address", async () => {
    state.language = "th";
    const tree = await render(<TeamContactPage />);
    expect(text(tree)).toContain("ติดต่อทีมงาน");
    expect(text(tree)).toContain("ตอบกลับภายใน 48 ชั่วโมง");
    expect(text(tree)).toContain("PitchSnack · กรุงเทพฯ ประเทศไทย");
    expect(text(tree)).toContain("ส่งข้อความถึงทีมงาน");
  });
});
