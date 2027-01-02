export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    include: [
      "test/pipeline/speed-*.test.ts",
      "test/pipeline/speed-*.test.tsx",
      "test/control/client-message-counts.test.ts",
    ],
    maxWorkers: 2,
  },
};
