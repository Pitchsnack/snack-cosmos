export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "happy-dom",
    include: ["test/reports/verification-offer.test.tsx"],
    maxWorkers: 2,
  },
};
