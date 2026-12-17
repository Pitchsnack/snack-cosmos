// Mock RPC construction without the Start transform so tests execute the real read handler.
export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  test: {
    include: [
      "test/browse/seller-investor-privacy.test.ts",
      "test/browse/card-view-recording.test.ts",
    ],
  },
};
