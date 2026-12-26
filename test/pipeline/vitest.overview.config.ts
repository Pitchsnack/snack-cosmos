export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: { setupFiles: ["test/control/legacy-ui-fixture.ts"],
    include: [
      "test/pipeline/overview-rules.test.ts",
      "test/pipeline/overview-page.test.tsx",
      "test/pipeline/overview-chat.test.tsx",
    ],
  },
};
