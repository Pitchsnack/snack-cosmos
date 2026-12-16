export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    include: [
      "test/pipeline/deal-pagination.test.tsx",
      "test/pipeline/deal-search.test.ts",
      "test/pipeline/deal-clients.test.tsx",
    ],
  },
};
