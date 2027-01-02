export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "happy-dom",
    include: ["test/publication/*.test.ts", "test/publication/*.test.tsx"],
    maxWorkers: 2,
  },
};
