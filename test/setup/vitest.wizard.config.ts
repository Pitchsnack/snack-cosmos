export default {
  resolve: { alias: { '@': new URL('../../src', import.meta.url).pathname } },
  test: { include: ['test/setup/wizard-*.test.ts', 'test/buyer/listing-text.test.ts', 'test/advisor/setup-step-state.test.ts', 'test/seller/review-finish-setup.test.ts'] },
};