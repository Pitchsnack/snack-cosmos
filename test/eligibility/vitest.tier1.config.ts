export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  test: {
    environment: "happy-dom",
    include: [
      "test/eligibility/tier1-listing.test.ts",
      "test/eligibility/tier1-popup.test.tsx",
      "test/eligibility/eligibility-rules.test.ts",
      "test/eligibility/eligibility-access.test.ts",
      "test/eligibility/eligibility-db.test.ts",
    ],
  },
};
