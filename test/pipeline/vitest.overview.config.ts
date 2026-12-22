export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    include: ["test/pipeline/overview-rules.test.ts", "test/pipeline/overview-page.test.tsx"],
  },
};
