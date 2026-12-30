const { test } = require("node:test");
const assert = require("node:assert/strict");
const worker = require("../dist/worker.js").default;
test("unconfigured Worker never exposes account data", async () => {
  for (const path of ["/", "/mcp", "/.well-known/oauth-protected-resource"]) {
    const response = await worker.fetch(new Request("https://example.invalid" + path));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  }
});
