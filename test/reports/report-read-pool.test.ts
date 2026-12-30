import { describe, expect, it } from "vitest";
import { runReportReads } from "@/lib/report-read-pool.server";

describe("Report metadata read pool", () => {
  it("overlaps independent reads, preserves their order and never exceeds six connections", async () => {
    let active = 0;
    let peak = 0;
    const gates: (() => void)[] = [];
    const result = runReportReads(
      Array.from({ length: 13 }, (_, at) => async () => {
        active++;
        peak = Math.max(peak, active);
        await new Promise<void>((resolve) => gates.push(resolve));
        active--;
        return at;
      }),
    );
    expect(active).toBe(6);
    for (let round = 0; round < 3; round++) {
      gates.splice(0).forEach((resolve) => resolve());
      for (let tick = 0; tick < 8; tick++) await Promise.resolve();
    }
    expect(await result).toEqual(Array.from({ length: 13 }, (_, at) => at));
    expect(peak).toBe(6);
  });
  it("surfaces failed reads instead of returning incomplete report metadata", async () => {
    await expect(
      runReportReads([
        async () => {
          throw new Error("unavailable");
        },
      ]),
    ).rejects.toThrow("unavailable");
  });
});
