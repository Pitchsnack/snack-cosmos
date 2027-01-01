import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  choiceQueryAffected,
  choiceTransitionKey,
  createChoiceSwitcher,
  switchFailureText,
  type ChoiceTransition,
} from "@/lib/control-choice-switch";
import { EMPTY_CHOICE, type ClientChoice, type ClientWorkspace } from "@/lib/control-client-groups";
const key = choiceTransitionKey("dan", null);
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
  it("shows the choice synchronously and holds page actions until the background workspace read completes", async () => {
    const qc = setup(),
      save = deferred(),
      reload = deferred();
    const read = vi.fn(() => reload.promise);
    const observer = new QueryObserver(qc, {
      queryKey: ["control-clients", "dan", null],
      queryFn: read,
      staleTime: Infinity,
    });
    const unsubscribe = observer.subscribe(() => {});
    qc.setQueryData(["startups", "list"], ["previous-client"]);
    const run = createChoiceSwitcher(qc, key, () => save.promise);
    const pending = run(choice("new"), EMPTY_CHOICE, vi.fn());
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({
      choice: choice("new"),
      pending: true,
    });
    save.resolve();
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(qc.getQueryData(["startups", "list"])).toBeUndefined();
    expect(qc.getQueryData<ChoiceTransition>(key)?.pending).toBe(true);
    reload.resolve({ profiles: [], groups: [], members: [], admin: true, choice: choice("new") });
    await pending;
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
  it("clears old header notifications and refetches active dependent readers once", async () => {
    const qc = setup(),
      reload = deferred();
    qc.setQueryData(["notifications"], { client: "old" });
    const read = vi.fn(() => reload.promise);
    const observer = new QueryObserver(qc, {
      queryKey: ["notifications"],
      queryFn: read,
      staleTime: Infinity,
    });
    const results: unknown[] = [];
    const off = observer.subscribe((result) => results.push(result.data));
    const run = createChoiceSwitcher(qc, key, async () => {})(choice("new"), EMPTY_CHOICE, vi.fn());
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    expect(qc.getQueryData(["notifications"])).toBeUndefined();
    expect(results).toContain(undefined);
    reload.resolve({ client: "new" });
    await run;
    expect(qc.getQueryData(["notifications"])).toEqual({ client: "new" });
    expect(read).toHaveBeenCalledOnce();
    off();
  });
  it("keeps a loading/retry state when the workspace refresh fails", async () => {
    const qc = setup();
    const observer = new QueryObserver(qc, {
      queryKey: ["control-clients", "dan", null],
      queryFn: async () => {
        throw new Error("offline");
      },
      staleTime: Infinity,
    });
    const off = observer.subscribe(() => {});
    await createChoiceSwitcher(qc, key, async () => {})(choice("new"), EMPTY_CHOICE, vi.fn());
    expect(qc.getQueryData<ChoiceTransition>(key)).toMatchObject({ pending: true, failed: true });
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
