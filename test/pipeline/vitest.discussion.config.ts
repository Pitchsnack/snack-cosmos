export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    include: [
      "test/pipeline/commercial-discussion.test.tsx",
      "test/pipeline/discussion-access.test.ts",
    ],
  },
};
