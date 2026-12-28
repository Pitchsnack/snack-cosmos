// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildClientGroups,
  EMPTY_CHOICE,
  type ClientKind,
  type ClientProfile,
} from "@/lib/control-client-groups";
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/control-client-groups.functions", () => ({ assignControlClient: vi.fn() }));
vi.mock("@/hooks/use-control-clients", () => ({ useRefreshControlClients: () => async () => {} }));
const notices = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: notices }));
import { ClientAssignmentFlow } from "@/components/control/client-assignment-flow";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
export function fixture(kind: ClientKind = "seller") {
  const p = (id: string, name: string, assigned = false): ClientProfile => ({
    id,
    kind,
    name,
    ref: id,
    rootKind: assigned ? kind : null,
    rootId: assigned ? "client" : null,
    since: null,
    live: false,
    updatedAt: "",
    workspaceId: null,
    registration: null,
    email: null,
    contact: null,
    sector: null,
    hq: null,
  });
  const profiles = [
    p("client", "Lakeshore Capital", true),
    ...Array.from({ length: 9 }, (_, i) => p(`old${i}`, `Portfolio ${i}`, true)),
    p("one", "First Company"),
    p("two", "Second Company"),
    p("three", "Third Company"),
  ];
  return {
    profile: profiles[10]!,
    workspace: {
      profiles,
      groups: buildClientGroups(profiles, []),
      members: [],
      choice: EMPTY_CHOICE,
      admin: true,
    },
  };
}
let root: Root | undefined, host: HTMLDivElement;
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  notices.success.mockReset();
});
async function mount(kind: ClientKind = "seller", assigned = false, language = "en") {
  const f = fixture(kind),
    save = vi.fn().mockResolvedValue({ ok: true }),
    close = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root?.render(
      <ClientAssignmentFlow
        {...f}
        profile={assigned ? f.workspace.profiles[1]! : f.profile}
        language={language}
        save={save}
        refresh={async () => {}}
        onClose={close}
      />,
    ),
  );
  return { save, close };
}
const button = (text: string) => {
  const b = [...document.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => b.textContent === text,
  );
  expect(b, text).toBeTruthy();
  return b!;
};
async function click(text: string) {
  await act(async () => button(text).click());
}
async function fill(label: string, value: string) {
  const input = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function pick() {
  await act(async () =>
    document.querySelector<HTMLButtonElement>('[aria-pressed="false"]')?.click(),
  );
  await click("Add");
}
describe("Control portfolio workflow", () => {
  it.each(["seller", "buyer", "advisor"] as const)(
    "%s saves only after Confirm; Back keeps choice",
    async (kind) => {
      const { save } = await mount(kind);
      expect(button("Add").disabled).toBe(true);
      await pick();
      expect(save).not.toHaveBeenCalled();
      await click("Back");
      expect(button("Add").disabled).toBe(false);
      await click("Add");
      await click("Confirm");
      expect(save).toHaveBeenCalledOnce();
      expect(document.body.textContent).toContain("Completed");
      expect(document.querySelector(".control-portfolio-new")?.textContent).toContain(
        "First Company",
      );
      expect(document.querySelector(".control-portfolio-list")?.textContent).not.toContain(
        "Lakeshore Capital",
      );
      expect(
        document.querySelector('input[aria-label="Search in Lakeshore Capital"]'),
      ).toBeTruthy();
      expect(document.body.textContent).not.toMatch(/Reassign|Move to client/);
    },
  );
  it("assigns more repeatedly and only highlights the latest round", async () => {
    const { save } = await mount();
    await pick();
    await click("Confirm");
    for (const name of ["Second Company", "Third Company"]) {
      await click("Continue");
      expect(button("Assign").disabled).toBe(true);
      const label = [...document.querySelectorAll("label")].find((l) => l.textContent === name)!;
      await act(async () => label.querySelector<HTMLInputElement>("input")!.click());
      await click("Assign");
      expect(document.body.textContent).toContain("Review company assignment");
      await click("Confirm");
      expect(document.querySelectorAll(".control-portfolio-new")).toHaveLength(1);
      expect(document.querySelector(".control-portfolio-new")?.textContent).toContain(name);
    }
    expect(save).toHaveBeenCalledTimes(3);
  });
  it("new client review and confirmation excludes the client root", async () => {
    const { save } = await mount();
    await click("+ New client · First Company");
    await click("Add");
    expect(save).not.toHaveBeenCalled();
    await click("Confirm new client");
    expect(save.mock.calls[0]![0].data.newClient).toBe(true);
    expect(document.body.textContent).toContain("No other businesses in this client yet.");
  });
  it("card removal starts at review and saves only after Remove", async () => {
    const { save } = await mount("seller", true);
    expect(document.body.textContent).toContain("Review company removal");
    expect(save).not.toHaveBeenCalled();
    await click("Remove");
    expect(save.mock.calls[0]![0].data.targetId).toBeNull();
    expect(document.body.textContent).toContain("Company removed from the portfolio.");
  });
  it("Completed bin opens removal review and Back restores Completed", async () => {
    const { save } = await mount();
    await pick();
    await click("Confirm");
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>('[aria-label="Remove First Company from portfolio"]')!
        .click(),
    );
    expect(save).toHaveBeenCalledTimes(1);
    await click("Back");
    expect(document.body.textContent).toContain("Completed");
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>('[aria-label="Remove First Company from portfolio"]')!
        .click(),
    );
    await click("Remove");
    expect(document.querySelector('[aria-label="Remove First Company from portfolio"]')).toBeNull();
    expect(save).toHaveBeenCalledTimes(2);
  });
  it("clear search restores results and retains input focus", async () => {
    await mount();
    await fill("Search clients", "missing");
    expect(document.querySelectorAll(".control-portfolio-list > button")).toHaveLength(0);
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[aria-label="Clear search"]')!.click(),
    );
    expect(document.querySelectorAll(".control-portfolio-list > button")).toHaveLength(1);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Search clients");
  });
  it("keeps failure in confirm with Try again and no completion", async () => {
    const { save } = await mount();
    save.mockRejectedValueOnce(new Error("failed"));
    await pick();
    await click("Confirm");
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Couldn't save. Try again.");
    expect(document.body.textContent).not.toContain("Completed");
    await click("Try again");
    expect(save).toHaveBeenCalledTimes(2);
    expect(document.body.textContent).toContain("Completed");
  });
  it("Done has a six-second Undo all restoring every round in reverse order", async () => {
    const { save, close } = await mount();
    await pick();
    await click("Confirm");
    await click("Done");
    expect(close).toHaveBeenCalledOnce();
    const opts = notices.success.mock.calls.at(-1)![1];
    expect(opts.duration).toBe(6000);
    expect(opts.action.label).toBe("Undo all");
    await act(async () => opts.action.onClick());
    expect(save.mock.calls.at(-1)![0].data.targetId).toBeNull();
    expect(notices.success).toHaveBeenCalledWith("Undone.");
  });
  it("Thai review and Completed use the supplied text", async () => {
    const { save } = await mount("advisor", false, "th");
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[aria-pressed="false"]')!.click(),
    );
    await click("เพิ่ม");
    expect(save).not.toHaveBeenCalled();
    await click("ยืนยัน");
    expect(document.body.textContent).toContain("เสร็จแล้ว");
    expect(document.body.textContent).toContain("คลิก ดำเนินการต่อ เพื่อกำหนดธุรกิจเพิ่ม");
  });
  it("Saving blocks Back and duplicate confirmation until the write finishes", async () => {
    const { save } = await mount();
    let resolve!: (x: unknown) => void;
    save.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    await pick();
    await act(async () => button("Confirm").click());
    expect(button("Back").disabled).toBe(true);
    expect(button("Saving…").disabled).toBe(true);
    await act(async () => resolve({ ok: true }));
    expect(document.body.textContent).toContain("Completed");
  });
  it("Undo all reverses two assignment rounds, not just the latest", async () => {
    const { save } = await mount();
    await pick();
    await click("Confirm");
    await click("Continue");
    await act(async () =>
      document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(),
    );
    await click("Assign");
    await click("Confirm");
    await click("Done");
    await act(async () => notices.success.mock.calls.at(-1)![1].action.onClick());
    expect(save.mock.calls.slice(-2).map(([x]) => x.data.id)).toEqual(["two", "one"]);
    expect(save.mock.calls.slice(-2).every(([x]) => x.data.targetId === null)).toBe(true);
  });
  it("a failed multi-profile round compensates earlier writes and keeps the review open", async () => {
    const { save } = await mount();
    await pick();
    await click("Confirm");
    await click("Continue");
    await act(async () =>
      document
        .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
        .forEach((x) => x.click()),
    );
    await click("Assign");
    save.mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error("failed"));
    await click("Confirm");
    expect(document.body.textContent).not.toContain("Completed");
    expect(save.mock.calls.at(-1)![0].data).toMatchObject({ id: "two", targetId: null });
    await click("Try again");
    expect(document.body.textContent).toContain("Completed");
  });
  it("removing a client root requires a replacement and Undo restores the old root", async () => {
    const f = fixture(),
      save = vi.fn().mockResolvedValue({ ok: true });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root?.render(
        <ClientAssignmentFlow
          {...f}
          profile={f.workspace.profiles[0]!}
          language="en"
          save={save}
          refresh={async () => {}}
          onClose={vi.fn()}
        />,
      ),
    );
    expect(button("Remove").disabled).toBe(true);
    const select = document.querySelector<HTMLSelectElement>("select")!;
    await act(async () => {
      select.value = "seller:old0";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await click("Remove");
    expect(save.mock.calls[0]![0].data.replacementId).toBe("old0");
    await click("Done");
    await act(async () => notices.success.mock.calls.at(-1)![1].action.onClick());
    expect(
      save.mock.calls.slice(-3).map(([x]) => [x.data.id, x.data.targetId, x.data.replacementId]),
    ).toEqual([
      ["client", "old0", undefined],
      ["old0", null, "client"],
      ["old0", "client", undefined],
    ]);
  });
  it("Back from card removal closes without exposing a reassignment path", async () => {
    const { save, close } = await mount("buyer", true);
    await click("Back");
    expect(close).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("Add business to portfolio");
  });
});
