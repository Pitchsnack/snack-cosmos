export default {
 resolve:{alias:{"@":new URL("../../src",import.meta.url).pathname}},
 esbuild:{jsx:"automatic"},
 test:{setupFiles:["test/control/legacy-ui-fixture.ts"],include:["test/my-company/*.test.ts","test/my-company/*.test.tsx","test/pipeline/deal-clients.test.tsx"],maxWorkers:2},
};
