export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "happy-dom",
    include: [
      "test/eligibility/prescreening-pill.test.tsx",
      "test/eligibility/tier1-card-tabs.test.tsx",
    ],
  },
};
