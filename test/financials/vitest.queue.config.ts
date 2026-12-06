export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  test: { include: ["test/financials/dbd-background-*.test.ts"], maxWorkers: 2 },
};
