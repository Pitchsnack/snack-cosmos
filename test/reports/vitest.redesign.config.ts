import base from "./vitest.touch.config.ts";
export default {
  ...base,
  test: {
    ...base.test,
    include: [
      ...base.test.include,
      "test/reports/desktop-redesign.test.tsx",
      "test/reports/expanded-sizing.test.tsx",
    ],
  },
};
