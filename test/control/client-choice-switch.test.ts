import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  choiceQueryAffected,
  choiceTransitionKey,
  createChoiceSwitcher,
  noteDataAction,
  switchFailureText,
  type ChoiceTransition,
} from "@/lib/control-choice-switch";
import { EMPTY_CHOICE, type ClientChoice, type ClientWorkspace } from "@/lib/control-client-groups";
const key = choiceTransitionKey("dan", null);
const fast = { reuse: 30_000, shell: 5_000 };
const choice = (id: string): ClientChoice => ({
  ...EMPTY_CHOICE,
  clientMode: "client",
  clientKind: "seller",
  clientId: id,
});
const clients: QueryClient[] = [];
function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(qc);
  qc.setQueryData(["control-clients", "dan", null], {
    profiles: [],
    groups: [],
    members: [],
    admin: true,
    choice: EMPTY_CHOICE,
  });
  return qc;
}
function deferred() {
  let resolve!: (v?: unknown) => void;
  let reject!: (v: Error) => void;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}
afterEach(() => {
  clients.splice(0).forEach((qc) => qc.clear());
});
describe("client choice switching", () => {
  it("shows the choice synchronously and releases the page after the save, without waiting for the full client list", async () => {
    const qc = setup(),
      save = deferred();
    const read = vi.fn(() => new Promise(() => {}));
    const observer = new QueryObserver(qc, {
      queryKey: ["control-clients", "dan", null],
      queryFn: read,
      staleTime: Infinity,
    });
    const unsubscribe = observer.subscribe(() => {});
    qc.setQueryData(["startups", "list"], ["previous-client"]);
    const run = createChoiceSwitcher(qc, key, () => save.promise, fast);
    const pending = run(choice("new"), EMPTY_CHOICE, vi.fn());
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({
      choice: choice("new"),
      pending: true,
    });
    // The previous client's data is gone before the save answers.
    expect(qc.getQueryData(["startups", "list"])).toBeUndefined();
    save.resolve();
    await pending;
    expect(qc.getQueryData<ChoiceTransition>(key)?.pending).toBe(false);
    expect(read).not.toHaveBeenCalled();
    // The full list refreshes behind the page and never blocks it.
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(qc.getQueryData<ChoiceTransition>(key)?.pending).toBe(false);
    unsubscribe();
  });
  it("rolls back and calls the supplied error on save failure", async () => {
    const qc = setup(),
      error = vi.fn();
    await createChoiceSwitcher(qc, key, async () => {
      throw new Error("failed");
    })(choice("new"), EMPTY_CHOICE, error);
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({
      choice: EMPTY_CHOICE,
      pending: false,
    });
    expect(error).toHaveBeenCalledOnce();
  });
  it("serializes in-flight writes and ignores old completions so the last pick persists", async () => {
    const qc = setup(),
      first = deferred(),
      saved: string[] = [];
    const save = vi.fn(async (c: ClientChoice) => {
      saved.push(c.clientId!);
      if (c.clientId === "first") await first.promise;
    });
    const run = createChoiceSwitcher(qc, key, save);
    const a = run(choice("first"), EMPTY_CHOICE, vi.fn());
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
    const b = run(choice("last"), choice("first"), vi.fn());
    expect(qc.getQueryData<ChoiceTransition>(key)?.choice.clientId).toBe("last");
    first.resolve();
    await Promise.all([a, b]);
    expect(saved).toEqual(["first", "last"]);
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({
      choice: choice("last"),
      pending: false,
    });
    expect(qc.getQueryData<ClientWorkspace>(["control-clients", "dan", null])?.choice).toEqual(
      choice("last"),
    );
  });
  it("skips obsolete queued picks and does not show their errors", async () => {
    const qc = setup(),
      save = vi.fn(async () => {}),
      oldError = vi.fn();
    const run = createChoiceSwitcher(qc, key, save);
    await Promise.all([
      run(choice("old"), EMPTY_CHOICE, oldError),
      run(choice("last"), choice("old"), vi.fn()),
    ]);
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith(choice("last"));
    expect(oldError).not.toHaveBeenCalled();
  });
  it("cancels late previous-client results before dropping their cache", async () => {
    const qc = setup(),
      old = deferred();
    const before = qc
      .fetchQuery({ queryKey: ["reports-hub", "old"], queryFn: () => old.promise })
      .catch(() => {});
    await createChoiceSwitcher(qc, key, async () => {})(choice("new"), EMPTY_CHOICE, vi.fn());
    old.resolve("old report");
    await before;
    expect(qc.getQueryData(["reports-hub", "old"])).toBeUndefined();
  });
  it("the open page goes first: menu and alert readers start only after its reads finish", async () => {
    const qc = setup(),
      page = deferred();
    qc.setQueryData(["notifications"], { client: "old" });
    const shell = vi.fn(async () => ({ client: "new" }));
    const off = new QueryObserver(qc, {
      queryKey: ["notifications"],
      queryFn: shell,
      staleTime: Infinity,
    }).subscribe(() => {});
    await createChoiceSwitcher(qc, key, async () => {}, fast)(choice("new"), EMPTY_CHOICE, vi.fn());
    expect(qc.getQueryData(["notifications"])).toBeUndefined();
    // The released page starts its own read.
    const own = qc.fetchQuery({ queryKey: ["reports-hub", "page"], queryFn: () => page.promise });
    await new Promise((r) => setTimeout(r, 300));
    expect(shell).not.toHaveBeenCalled();
    page.resolve("report");
    await own;
    await vi.waitFor(() => expect(shell).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(qc.getQueryData(["notifications"])).toEqual({ client: "new" }));
    off();
  });
  it("a slow or failed page never holds the menu and alerts beyond the limit", async () => {
    const qc = setup();
    const shell = vi.fn(async () => 1);
    qc.setQueryData(["pipeline", "badge"], 0);
    const off = new QueryObserver(qc, {
      queryKey: ["pipeline", "badge"],
      queryFn: shell,
      staleTime: Infinity,
    }).subscribe(() => {});
    await createChoiceSwitcher(qc, key, async () => {}, { reuse: 30_000, shell: 400 })(
      choice("new"),
      EMPTY_CHOICE,
      vi.fn(),
    );
    void qc
      .fetchQuery({ queryKey: ["reports-hub", "page"], queryFn: () => new Promise(() => {}) })
      .catch(() => {});
    await new Promise((r) => setTimeout(r, 300));
    expect(shell).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(shell).toHaveBeenCalledOnce());
    off();
  });
  it("data the page and the menu both need loads once and is shared", async () => {
    const qc = setup();
    const read = vi.fn(async () => ["deal"]);
    qc.setQueryData(["pipeline", "seller"], ["previous client's deal"]);
    const off = new QueryObserver(qc, {
      queryKey: ["pipeline", "seller"],
      queryFn: read,
      staleTime: Infinity,
    }).subscribe(() => {});
    await createChoiceSwitcher(qc, key, async () => {}, fast)(choice("new"), EMPTY_CHOICE, vi.fn());
    // The page mounts on the same data and loads it.
    await qc.fetchQuery({ queryKey: ["pipeline", "seller"], queryFn: read });
    await new Promise((r) => setTimeout(r, 400));
    expect(read).toHaveBeenCalledOnce();
    off();
  });
  it("releases the page even when the client list refresh fails", async () => {
    const qc = setup();
    const off = new QueryObserver(qc, {
      queryKey: ["control-clients", "dan", null],
      queryFn: async () => {
        throw new Error("offline");
      },
      staleTime: Infinity,
    }).subscribe(() => {});
    await createChoiceSwitcher(qc, key, async () => {}, fast)(choice("new"), EMPTY_CHOICE, vi.fn());
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({ pending: false });
    expect(qc.getQueryData<ClientWorkspace>(["control-clients", "dan", null])?.choice).toEqual(
      choice("new"),
    );
    off();
  });
  it("does not clear authentication, plans, settings or the transition", () => {
    for (const k of ["session-context", "plans", "settings", "client-choice-transition"])
      expect(choiceQueryAffected([k])).toBe(false);
    for (const k of [
      "startups",
      "control-seller-details",
      "buyer-investor",
      "advisor-firms",
      "pipeline",
      "messages",
      "invitations",
      "reports-hub",
      "my-report-companies",
      "marketplace-contacts",
      "notifications",
      "review-alert",
    ])
      expect(choiceQueryAffected([k])).toBe(true);
  });
  it("uses the exact English and Thai failure text", () => {
    expect(switchFailureText("Client One", false)).toBe(
      "Couldn't switch to Client One. Please try again.",
    );
    expect(switchFailureText("คุณหนึ่ง", true)).toBe(
      "ไม่สามารถเปลี่ยนเป็น คุณหนึ่ง ได้ กรุณาลองอีกครั้ง",
    );
  });
});
describe("each pick keeps its own data", () => {
  const A = choice("a"),
    B = choice("b");
  const page = ["reports-hub", "seller"];
  async function viewing(wait = fast) {
    const qc = setup();
    const run = createChoiceSwitcher(qc, key, async () => {}, wait);
    await run(A, EMPTY_CHOICE, vi.fn());
    qc.setQueryData(page, "reports of A");
    return { qc, run };
  }
  it("going back within the window shows the page at once, with no placeholder and no read", async () => {
    const { qc, run } = await viewing();
    await run(B, A, vi.fn());
    expect(qc.getQueryData(page)).toBeUndefined();
    qc.setQueryData(page, "reports of B");
    const back = run(A, B, vi.fn());
    // Synchronously, before the save answers.
    expect(qc.getQueryData(page)).toBe("reports of A");
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({ choice: A, pending: false });
    await back;
    expect(qc.getQueryData(page)).toBe("reports of A");
  });
  it("never shows one client's data under another client's name", async () => {
    const { qc, run } = await viewing();
    const states: [string | null, unknown][] = [];
    const off = qc.getQueryCache().subscribe(() => {
      const shown = qc.getQueryData<ChoiceTransition>(key)?.choice.clientId ?? null;
      states.push([shown, qc.getQueryData(page)]);
    });
    await run(B, A, vi.fn());
    qc.setQueryData(page, "reports of B");
    await run(A, B, vi.fn());
    await run(B, A, vi.fn());
    off();
    expect(states.filter(([shown, data]) => shown === "a" && data === "reports of B")).toEqual([]);
    expect(states.filter(([shown, data]) => shown === "b" && data === "reports of A")).toEqual([]);
    expect(qc.getQueryData(page)).toBe("reports of B");
  });
  it("older than the window: the placeholder shows and the data loads again", async () => {
    const { qc, run } = await viewing({ reuse: 20, shell: 5_000 });
    await run(B, A, vi.fn());
    await new Promise((r) => setTimeout(r, 40));
    const back = run(A, B, vi.fn());
    expect(qc.getQueryData(page)).toBeUndefined();
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({ choice: A, pending: true });
    await back;
  });
  it("after any action that changes data, kept data is dropped for every pick, All clients included", async () => {
    const { qc, run } = await viewing();
    await run(EMPTY_CHOICE, A, vi.fn());
    qc.setQueryData(page, "reports of everyone");
    await run(B, EMPTY_CHOICE, vi.fn());
    noteDataAction(); // a report was shared, a message sent, information edited…
    const toAll = run(EMPTY_CHOICE, B, vi.fn());
    expect(qc.getQueryData(page)).toBeUndefined();
    expect(qc.getQueryData<ChoiceTransition>(key)?.pending).toBe(true);
    await toAll;
    const toA = run(A, EMPTY_CHOICE, vi.fn());
    expect(qc.getQueryData(page)).toBeUndefined();
    await toA;
  });
  it("data refreshed by an action on screen is not kept as that pick's data", async () => {
    const { qc, run } = await viewing();
    await qc.invalidateQueries({ queryKey: page, refetchType: "none" });
    await run(B, A, vi.fn());
    const back = run(A, B, vi.fn());
    expect(qc.getQueryData(page)).toBeUndefined();
    await back;
  });
  it("every pick rebuilds the page, so open pop-ups close, also on reuse and on a failed save", async () => {
    const { qc, run } = await viewing();
    const view = () => qc.getQueryData<ChoiceTransition>(key)?.view;
    const first = view();
    await run(B, A, vi.fn());
    const second = view();
    await run(A, B, vi.fn());
    expect(new Set([first, second, view()]).size).toBe(3);
  });
  it("a failed save returns to the previous pick with its data and never keeps the refused pick's data", async () => {
    const { qc } = await viewing();
    let refuse = false;
    const error = vi.fn();
    const run = createChoiceSwitcher(
      qc,
      key,
      async () => {
        if (refuse) throw new Error("refused");
      },
      fast,
    );
    await run(A, EMPTY_CHOICE, vi.fn());
    qc.setQueryData(page, "reports of A");
    refuse = true;
    const before = qc.getQueryData<ChoiceTransition>(key)?.view;
    const failing = run(B, A, error);
    qc.setQueryData(page, "must not survive");
    await failing;
    expect(error).toHaveBeenCalledOnce();
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({ choice: A, pending: false });
    expect(qc.getQueryData(page)).toBe("reports of A");
    expect(qc.getQueryData<ChoiceTransition>(key)?.view).not.toBe(before);
    refuse = false;
    const again = run(B, A, vi.fn());
    expect(qc.getQueryData(page)).toBeUndefined();
    await again;
  });
  it("picking fast: the latest pick wins and a late answer is dropped with the pick it was for", async () => {
    const { qc, run } = await viewing();
    const late = deferred();
    const old = qc.fetchQuery({ queryKey: page, queryFn: () => late.promise }).catch(() => {});
    const first = run(B, A, vi.fn());
    const second = run(EMPTY_CHOICE, B, vi.fn());
    late.resolve("late answer for A");
    await Promise.all([first, second, old]);
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({
      choice: EMPTY_CHOICE,
      pending: false,
    });
    expect(qc.getQueryData(page)).toBeUndefined();
  });
  it("kept data is cleared when the account or workspace changes, and on sign-out", async () => {
    const { qc, run } = await viewing();
    await run(B, A, vi.fn());
    // A new account or workspace gets a new switcher; signing out discards it.
    const other = createChoiceSwitcher(
      qc,
      choiceTransitionKey("dan", "other"),
      async () => {},
      fast,
    );
    const entered = other(A, B, vi.fn());
    expect(qc.getQueryData(page)).toBeUndefined();
    await entered;
  });
});
