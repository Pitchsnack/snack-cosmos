export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: { include: ["test/browse/member-since.test.tsx"] },
};
