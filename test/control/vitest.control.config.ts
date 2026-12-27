export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: { include: ["test/control/*.test.ts", "test/control/*.test.tsx"], maxWorkers: 2 },
};
