export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "happy-dom",
    setupFiles: ["test/browse/card-click.setup.tsx", "test/control/legacy-ui-fixture.ts"],
    include: ["test/browse/card-click-rule.test.tsx"],
  },
};
