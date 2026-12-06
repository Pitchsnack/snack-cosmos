import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(async () => ({ error: null })),
  run: vi.fn(async () => ({ idle: true })),
}));
vi.mock("../../src/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ insert: mocks.insert }) },
}));
vi.mock("../../src/lib/financials/dbd-background-queue.server", () => ({
  runDbdQueuePage: mocks.run,
}));
import { handleDbdWorker } from "../../src/lib/financials/dbd-worker-handler.server";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("LOVABLE_CRON_SECRET", "queue-test-only");
  vi.stubEnv("LOVABLE_CRON_SECRET_PREVIOUS", "");
});
afterEach(() => vi.unstubAllEnvs());
describe("Condition 1: scheduler-only worker", () => {
  it.each([undefined, "Bearer wrong", "Bearer queue-test-only,extra"])(
    "refuses and logs invalid credentials without running any page",
    async (authorization) => {
      const request = new Request("https://test.invalid/api/public/dbd-queue-worker", {
        method: "POST",
        headers: authorization ? { authorization } : {},
        body: "{}",
      });
      const response = await handleDbdWorker(request);
      expect(response.status).toBe(401);
      expect(mocks.run).not.toHaveBeenCalled();
      expect(mocks.insert).toHaveBeenCalledWith({
        status_code: 401,
        error_text: "Worker request refused",
      });
    },
  );
  it("accepts the managed scheduler key and an empty body", async () => {
    const r = await handleDbdWorker(
      new Request("https://test.invalid/api/public/dbd-queue-worker", {
        method: "POST",
        headers: { authorization: "Bearer queue-test-only" },
        body: "{}",
      }),
    );
    expect(r.status).toBe(200);
    expect(mocks.run).toHaveBeenCalledTimes(1);
  });
  it("fails closed when the server key is absent", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "");
    expect(
      (await handleDbdWorker(new Request("https://test.invalid", { method: "POST", body: "{}" })))
        .status,
    ).toBe(500);
    expect(mocks.run).not.toHaveBeenCalled();
  });
  it("refuses a supplied job or page", async () => {
    const response = await handleDbdWorker(
      new Request("https://test.invalid", {
        method: "POST",
        headers: { authorization: "Bearer queue-test-only" },
        body: '{"page":"income"}',
      }),
    );
    expect(response.status).toBe(400);
    expect(mocks.run).not.toHaveBeenCalled();
  });
});
