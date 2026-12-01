import { describe, expect, it, vi } from "vitest";
import { logAttempt, logLookupChecks } from "@/lib/reg-lookup.server";

describe("registration-check diagnostics", () => {
  it("saves every try with its attempt number, duration and result, including unavailable", async () => {
    const inserted: unknown[] = [];
    const sb = { from: vi.fn(() => ({
      insert: (rows: unknown[]) => {
        inserted.push(rows);
        return { select: async () => ({ data: rows.map((_, id) => ({ id: `log-${id + 1}` })), error: null }) };
      },
    })) };
    const ids = await logLookupChecks(sb, { reg: "0835565013189", deviceHash: "device", ipHash: null }, [
      { attemptNo: 1, durationMs: 30000, result: "unavailable" },
      { attemptNo: 2, durationMs: 16525, result: "found" },
    ]);

    expect(ids).toEqual(["log-1", "log-2"]);
    expect(inserted[0]).toEqual([
      expect.objectContaining({ reg_no: "0835565013189", attempt_no: 1, duration_ms: 30000, result: "unavailable" }),
      expect.objectContaining({ reg_no: "0835565013189", attempt_no: 2, duration_ms: 16525, result: "found" }),
    ]);
  });

  it("records unavailable on the user-facing attempt without turning it into not found", async () => {
    let saved: Record<string, unknown> | undefined;
    const sb = { from: vi.fn(() => ({
      insert: (row: Record<string, unknown>) => {
        saved = row;
        return { select: () => ({ single: async () => ({ data: { id: "attempt-1" } }) }) };
      },
    })) };

    await expect(logAttempt(sb, { reg: "0835565013189", source: "signup", result: "unavailable", attemptNo: 3, durationMs: 30000 })).resolves.toBe("attempt-1");
    expect(saved).toMatchObject({ result: "unavailable", attempt_no: 3, duration_ms: 30000 });
    expect(saved?.result).not.toBe("not_found");
  });
});
