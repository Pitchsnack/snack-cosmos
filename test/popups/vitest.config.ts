export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: { environment: "happy-dom", include: ["test/popups/rotation.test.tsx"], maxWorkers: 2 },
};
