export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    setupFiles: ["test/browse/card-click.setup.tsx"],
    include: ["test/browse/card-click-rule.test.tsx"],
  },
};
