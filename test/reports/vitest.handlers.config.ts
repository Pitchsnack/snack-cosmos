// Handler tests mock createServerFn; Start's transform would replace those mocks with SSR RPCs.
export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  test: {
    include: [
      "test/reports/credit-plan-order.handlers.ts",
      "test/reports/my-report-companies.handlers.ts",
      "test/reports/report-read-pool.test.ts",
      "test/reports/automatic-verification-producer.handlers.ts",
      "test/reports/paid-verification-readiness.handlers.ts",
      "test/financials/dbd-extract-incomplete.handlers.ts",
      "test/reports/buyer-company-run.handlers.ts",
    ],
  },
};
