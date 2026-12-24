export default {
  resolve: { alias: { "@": new URL("../../src", import.meta.url).pathname } },
  test: { include: ["test/messages/message-archives*.test.ts"] },
};
