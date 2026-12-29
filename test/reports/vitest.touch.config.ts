export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "happy-dom",
    include: [
      "test/reports/touch-tablets.test.tsx",
      "test/reports/desktop-expand.test.tsx",
      "test/reports/admin-pdf-only.test.tsx",
      "test/reports/sharing-download-setting.test.ts",
      "test/financials/financial-report-view.test.ts",
      "test/financials/reports-hub.test.ts",
    ],
    maxWorkers: 2,
  },
};
