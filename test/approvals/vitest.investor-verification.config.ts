export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  test: {
    testTimeout: 30_000,
    include: [
      "test/approvals/investor-verified-extra.test.ts",
      "test/approvals/buyer-extra-profile.test.ts",
    ],
  },
};
