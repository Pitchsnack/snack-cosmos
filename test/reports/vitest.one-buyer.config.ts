export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "happy-dom",
    include: ["test/reports/seller-one-buyer-*.test.tsx"],
    maxWorkers: 2,
  },
};
