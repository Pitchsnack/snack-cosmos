export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: { include: ["test/marketplace/deal-management-menu.test.tsx"] },
};
