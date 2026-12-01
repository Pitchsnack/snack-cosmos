import { afterEach, describe, expect, it, vi } from "vitest";
import { lookupCheckTimed } from "@/lib/reg-lookup.server";
import { lookupDbdFinancials } from "@/lib/financials/dbd-provider.server";

vi.mock("@/lib/financials/dbd-provider.server", () => ({ lookupDbdFinancials: vi.fn() }));
const lookup = vi.mocked(lookupDbdFinancials);

afterEach(() => {
  vi.useRealTimers();
  lookup.mockReset();
});

describe("timed registration checks", () => {
  it("makes three background tries ten seconds apart when DBD stays unavailable", async () => {
    vi.useFakeTimers();
    lookup.mockResolvedValue({ status: "unavailable", detail: "DBD_RENDER_TIMEOUT" });
    const pending = lookupCheckTimed("0835565013189", 3);
    await vi.advanceTimersByTimeAsync(0);
    expect(lookup).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(lookup).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(lookup).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(lookup).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    const result = await pending;

    expect(lookup).toHaveBeenCalledTimes(3);
    expect(result.check).toEqual({ status: "unavailable", reg: "0835565013189" });
    expect(result.logs.map((l) => l.attemptNo)).toEqual([1, 2, 3]);
    expect(result.logs.map((l) => l.result)).toEqual(["unavailable", "unavailable", "unavailable"]);
    expect(result.logs.every((l) => Number.isInteger(l.durationMs) && l.durationMs >= 0)).toBe(true);
  });

  it("stops the background retries as soon as DBD returns not found", async () => {
    vi.useFakeTimers();
    lookup.mockResolvedValueOnce({ status: "unavailable" }).mockResolvedValueOnce({ status: "not_found" });
    const pending = lookupCheckTimed("0575569006490", 3);
    await vi.runAllTimersAsync();
    const result = await pending;

    expect(lookup).toHaveBeenCalledTimes(2);
    expect(result.check).toEqual({ status: "not_found", reg: "0575569006490" });
    expect(result.logs.map((l) => l.result)).toEqual(["unavailable", "not_found"]);
  });

  it("makes exactly one try for a waiting user or + Add", async () => {
    lookup.mockResolvedValue({ status: "unavailable" });
    const result = await lookupCheckTimed("0835565013189", 1);
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(result.logs).toHaveLength(1);
    expect(result.logs[0]?.attemptNo).toBe(1);
  });
});
