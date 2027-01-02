import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  inspect: vi.fn(),
  assemble: vi.fn(),
  produce: vi.fn(),
  data: vi.fn(() => ({ statements: [] })),
}));
vi.mock("../../src/lib/financials/dbd-firecrawl.server", () => ({
  readDbdQueuePage: mocks.read,
  inspectDbdQueuePage: mocks.inspect,
  assembleDbdQueuePages: mocks.assemble,
}));
vi.mock("../../src/lib/dbd-store.server", () => ({
  outcomeToData: mocks.data,
  produceSellerReports: mocks.produce,
}));
vi.mock("../../src/lib/company-report-generation.server", () => ({
  prepareStoredCompanyReports: mocks.produce,
}));
import { runDbdQueuePage } from "../../src/lib/financials/dbd-background-queue.server";
const job = {
  id: "job",
  claim_id: "claim",
  registration_number: "0745554005091",
  current_step: "position",
  started_by: "admin",
  state_data: { info: "company copy" },
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue({ html: "page copy", problem: null, statusCode: 200 });
  mocks.inspect.mockResolvedValue({ valid: true, missing: [], error: null, terminal: null });
});
describe("Single-page worker execution", () => {
  it("claim occurs before the only page call; no chain or retry sleeps in the request", async () => {
    const order: string[] = [];
    mocks.read.mockImplementation(async () => {
      order.push("scrape");
      return { html: "copy" };
    });
    const rpc = vi.fn(async (name: string) => {
      order.push(name);
      return {
        data: name === "dbd_claim_page" ? job : { accepted: true, next: "income" },
        error: null,
      };
    });
    await runDbdQueuePage({ rpc, from: vi.fn() });
    expect(order).toEqual(["dbd_claim_page", "scrape", "dbd_finish_page"]);
    expect(mocks.read).toHaveBeenCalledTimes(1);
    expect(mocks.read).toHaveBeenCalledWith(job.registration_number, "position");
    expect(mocks.produce).not.toHaveBeenCalled();
  });
  it("unclaimed/duplicate callback makes zero scraping calls", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: null }));
    expect(await runDbdQueuePage({ rpc, from: vi.fn() })).toEqual({ idle: true });
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it("failed page records a future retry without fetching it immediately or saving data", async () => {
    mocks.inspect.mockResolvedValue({
      valid: false,
      missing: ["position"],
      error: "Not loaded",
      terminal: "incomplete",
    });
    const rpc = vi.fn(async (name: string) => ({
      data: name === "dbd_claim_page" ? job : { accepted: true, retry: true },
      error: null,
    }));
    expect(await runDbdQueuePage({ rpc, from: vi.fn() })).toMatchObject({ retry: true });
    expect(mocks.read).toHaveBeenCalledTimes(1);
    expect(mocks.data).not.toHaveBeenCalled();
    expect(mocks.produce).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenLastCalledWith(
      "dbd_finish_page",
      expect.objectContaining({ _data: null, _raw: null, _success: false }),
    );
  });
  it("the last complete copy saves once, then rebuilds reports", async () => {
    mocks.assemble.mockResolvedValue({
      status: "ok",
      company: { registeredNumber: job.registration_number },
      statements: [],
    });
    const rpc = vi.fn(async (name: string) => ({
      data:
        name === "dbd_claim_page"
          ? { ...job, current_step: "ratios" }
          : { accepted: true, complete: true, saved: { startup_ids: ["seller-company"] } },
      error: null,
    }));
    await runDbdQueuePage({ rpc, from: vi.fn() });
    expect(mocks.read).toHaveBeenCalledTimes(1);
    expect(mocks.data).toHaveBeenCalledTimes(1);
    expect(mocks.produce).toHaveBeenCalledTimes(1);
  });
});
