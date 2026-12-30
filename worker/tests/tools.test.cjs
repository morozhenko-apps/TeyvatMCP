const { test } = require("node:test");
const assert = require("node:assert/strict");
const { tools, callTool } = require("../dist/mcp/tools.js");
const { createReadService } = require("../dist/config.js");
test("exact five read-only tools", () => {
  assert.deepEqual(tools.map(t => t.name), ["get_roster", "get_character_build", "get_daily_status", "get_account", "get_exploration"]);
  assert.ok(tools.every(t => t.annotations.readOnlyHint && !t.annotations.destructiveHint && !t.inputSchema.additionalProperties));
});
test("reject arbitrary UID and invalid character before service invocation", async () => {
  const service = { roster: () => { assert.fail(); }, build: () => { assert.fail(); } };
  assert.equal((await callTool(service, "get_roster", { uid: 123 })).isError, true);
  assert.equal((await callTool(service, "get_character_build", { character_id: 1.5 })).isError, true);
});
test("structured content and text agree", async () => {
  const value = { source: "HoYoLAB", cached: false, data: {} };
  const result = await callTool({ roster: async () => value }, "get_roster");
  assert.deepEqual(result.structuredContent, JSON.parse(result.content[0].text));
});
test("unexpected errors never cross MCP boundary", async () => {
  const result = await callTool({ roster: async () => { throw new Error("secret"); } }, "get_roster");
  assert.equal(result.content[0].text, "READ_FAILED");
});
test("missing credentials fail closed", () => {
  assert.throws(() => createReadService({}, async () => new ArrayBuffer(16)), /STARTUP_CONFIGURATION_FAILED/);
});
