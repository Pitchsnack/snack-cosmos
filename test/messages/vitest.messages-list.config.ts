export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: { setupFiles: ["test/control/legacy-ui-fixture.ts"], include: ["test/messages/messages-list.test.tsx"] },
};
