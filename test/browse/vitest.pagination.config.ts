export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    include: [
      "test/browse/pagination.test.tsx",
      "test/browse/list-view.test.tsx",
      "test/browse/revenue-range.test.ts",
      "test/my-company/browse-parity.test.tsx",
      "test/buy-orders/sort.test.ts",
      "test/discovery/rules.test.ts",
    ],
  },
};
