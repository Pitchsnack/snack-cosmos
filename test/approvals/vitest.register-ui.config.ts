export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "happy-dom",
    include: ["test/approvals/*register-confirm.test.tsx"],
    maxWorkers: 2,
  },
};
