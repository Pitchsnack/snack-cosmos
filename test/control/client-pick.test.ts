import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CHOICE, type ClientChoice } from "@/lib/control-client-groups";
import {
  decodePick,
  encodePick,
  PICK_HEADER,
  PICK_USED_HEADER,
  PickMismatchError,
  pickFetch,
  setTabPick,
  syncTabPickScope,
  tabPick,
} from "@/lib/control-pick";
import { choiceTransitionKey, createChoiceSwitcher } from "@/lib/control-choice-switch";

const client = (id: string): ClientChoice => ({
  ...EMPTY_CHOICE,
  clientMode: "client",
  clientKind: "seller",
  clientId: id,
});
const A = client("11111111-1111-4111-8111-111111111111");
const B = client("22222222-2222-4222-8222-222222222222");
const answer = (body: string, used?: ClientChoice) =>
  new Response(body, used ? { headers: { [PICK_USED_HEADER]: encodePick(used) } } : {});
const sentPick = (init?: RequestInit) => new Headers(init?.headers).get(PICK_HEADER);

beforeEach(() => {
  vi.stubGlobal("window", {});
  setTabPick(null);
});
afterEach(() => vi.unstubAllGlobals());

describe("a request names one well-formed pick", () => {
  it("round-trips a pick and refuses extra or malformed fields", () => {
    expect(decodePick(encodePick(A))).toEqual(A);
    expect(() => decodePick(JSON.stringify({ ...A, clientId: "not-an-id" }))).toThrow();
    expect(() => decodePick(JSON.stringify({ ...A, extra: 1 }))).toThrow();
    expect(() => decodePick("all")).toThrow();
  });
  it("keeps no pick on the server, where memory is shared between accounts", () => {
    vi.unstubAllGlobals();
    setTabPick(A, "dan");
    expect(tabPick()).toBeNull();
  });
  it("forgets the pick when the account or workspace changes", () => {
    setTabPick(A, "dan");
    syncTabPickScope("dan:one");
    syncTabPickScope("dan:one");
    expect(tabPick()?.choice).toEqual(A);
    syncTabPickScope("dan:two");
    expect(tabPick()).toBeNull();
  });
});

describe("an answer is shown only under the pick it was answered for", () => {
  it("delivers an answer for the pick the tab still shows", async () => {
    setTabPick(A, "dan");
    const base = vi.fn(async () => answer("a"));
    expect(await (await pickFetch(base, A, "dan")("/x")).text()).toBe("a");
    expect(base).toHaveBeenCalledTimes(1);
  });
  it("drops a late answer stored for an older pick and never re-asks into its entry", async () => {
    setTabPick(A, "dan");
    const base = vi.fn(async () => {
      setTabPick(B, "dan"); // the user picks again while the request is in flight
      return answer("old client");
    });
    await expect(pickFetch(base, A, "dan", true)("/x")).rejects.toBeInstanceOf(PickMismatchError);
    expect(base).toHaveBeenCalledTimes(1);
  });
  it("asks again for the newest pick when a shared read was overtaken", async () => {
    setTabPick(A, "dan");
    const base = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (base.mock.calls.length === 1) setTabPick(B, "dan");
      return answer(sentPick(init) ?? "none");
    });
    const res = await pickFetch(base as typeof fetch, A, "dan")("/x");
    expect(await res.text()).toBe(encodePick(B));
    expect(base).toHaveBeenCalledTimes(2);
  });
  it("latest pick wins: a re-asked read overtaken again is dropped", async () => {
    setTabPick(A, "dan");
    const base = vi.fn(async () => {
      setTabPick(base.mock.calls.length === 1 ? B : A, "dan");
      return answer("late");
    });
    await expect(pickFetch(base, A, "dan")("/x")).rejects.toBeInstanceOf(PickMismatchError);
  });
  it("a tab with no pick yet adopts the saved pick the server answered for", async () => {
    const res = await pickFetch(async () => answer("saved", A), null, "dan")("/x");
    expect(await res.text()).toBe("saved");
    expect(tabPick()).toMatchObject({ choice: A, user: "dan" });
  });
  it("two tabs: an answer for another tab's saved pick is replaced by this tab's pick", async () => {
    setTabPick(A, "dan");
    const base = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      sentPick(init) ? answer("tab pick") : answer("other tab", B),
    );
    const res = await pickFetch(base as typeof fetch, null, "dan")("/x");
    expect(await res.text()).toBe("tab pick");
    expect(sentPick(base.mock.calls[1]?.[1])).toBe(encodePick(A));
    expect(tabPick()?.choice).toEqual(A);
  });
  it("never repeats an action: a save or send runs once for the pick it was sent with", async () => {
    setTabPick(A, "dan");
    const base = vi.fn(async () => {
      setTabPick(B, "dan");
      return answer("done");
    });
    const res = await pickFetch(base, A, "dan")("/x", { method: "POST" });
    expect(await res.text()).toBe("done");
    expect(base).toHaveBeenCalledTimes(1);
  });
});

describe("picking switches what the tab's requests name", () => {
  const key = choiceTransitionKey("dan", null);
  it("names the new pick at once and the previous pick again after a failed save", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    setTabPick(A, "dan");
    let fail!: (e: Error) => void;
    const save = new Promise<void>((_, reject) => (fail = reject));
    const error = vi.fn();
    const run = createChoiceSwitcher(qc, key, () => save)(B, A, error);
    expect(tabPick()).toMatchObject({ choice: B, user: "dan" });
    fail(new Error("failed"));
    await run;
    expect(error).toHaveBeenCalledTimes(1);
    expect(tabPick()?.choice).toEqual(A);
    qc.clear();
  });
  it("picking fast leaves the tab on the latest pick", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const switcher = createChoiceSwitcher(qc, key, async () => {});
    const first = switcher(A, EMPTY_CHOICE, vi.fn());
    const second = switcher(B, A, vi.fn());
    await Promise.all([first, second]);
    expect(tabPick()?.choice).toEqual(B);
    qc.clear();
  });
});
