const { test } = require("node:test");
const assert = require("node:assert/strict");
const { protectedMcp } = require("../dist/mcp/http.js");
const policy = { subject: "synthetic-owner", resource: "https://example.invalid/mcp" };
const valid = { ...policy, scopes: ["teyvat:read"], expiresAt: Date.now() / 1000 + 60 };
const request = (headers = { Authorization: "Bearer synthetic" }, url = policy.resource) => new Request(url, { method: "POST", headers });
test("missing bearer never reaches verifier or service", async () => {
  const handler = protectedMcp(policy, async () => assert.fail(), () => assert.fail(), async () => assert.fail());
  assert.equal((await handler(request({}))).status, 401);
});
for (const [name, grant] of [
  ["unverified", null], ["wrong owner", { ...valid, subject: "other" }],
  ["wrong resource", { ...valid, resource: "https://other.invalid/mcp" }],
  ["wrong scope", { ...valid, scopes: ["other"] }],
  ["expired", { ...valid, expiresAt: 0 }],
]) test(name + " cannot reach service", async () => {
  const handler = protectedMcp(policy, async () => grant, () => assert.fail(), async () => assert.fail());
  assert.equal((await handler(request())).status, grant ? 403 : 401);
});
test("verifier outage fails closed", async () => {
  const handler = protectedMcp(policy, async () => { throw new Error("secret"); }, () => assert.fail(), async () => assert.fail());
  assert.equal((await handler(request())).status, 503);
});
test("cross-origin denied", async () => {
  const handler = protectedMcp(policy, async () => assert.fail(), () => assert.fail(), async () => assert.fail());
  assert.equal((await handler(request({ Authorization: "Bearer synthetic", Origin: "https://other.invalid" }))).status, 403);
});
test("verified owner reaches protocol with no-store", async () => {
  const service = {};
  const handler = protectedMcp(policy, async () => valid, () => service, async (_, createService) => {
    assert.equal(createService(), service);
    return new Response("ok");
  });
  const result = await handler(request());
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("Cache-Control"), "no-store");
});
