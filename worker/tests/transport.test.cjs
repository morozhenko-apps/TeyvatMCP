const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { overseasDS } = require("../dist/providers/ds.js");
const { HoyolabReadTransport } = require("../dist/providers/hoyolab.js");
const config = { uid: "700000001", ltuid: "123", ltoken: "synthetic", lang: "en-us" };
const signer = async () => "synthetic";
const ok = data => Response.json({ retcode: 0, data });
test("DS matches independent MD5 calculation", async () => {
  const digest = async input => Uint8Array.from(createHash("md5").update(input).digest()).buffer;
  const expected = createHash("md5").update("salt=6s25p5ox5y14umn1p61aqyyvbvvl3lrt&t=1700000000&r=AbCdEf").digest("hex");
  assert.equal(await overseasDS(digest, 1700000000, "AbCdEf"), "1700000000,AbCdEf," + expected);
});
test("profile uses fixed origin, GET, owner and redirect denial", async () => {
  const transport = new HoyolabReadTransport(config, signer, async (url, init) => {
    assert.equal(url.origin, "https://sg-public-api.hoyolab.com");
    assert.equal(url.pathname, "/event/game_record/genshin/api/index");
    assert.equal(url.searchParams.get("role_id"), config.uid);
    assert.equal(url.searchParams.get("server"), "os_euro");
    assert.equal(init.method, "GET");
    assert.equal(init.redirect, "error");
    return ok({ stats: {} });
  });
  assert.deepEqual(await transport.profile(), { stats: {} });
});
test("foreign character never reaches detail endpoint", async () => {
  let calls = 0;
  const transport = new HoyolabReadTransport(config, signer, async () => { calls++; return ok({ list: [{ id: 1 }] }); });
  await assert.rejects(transport.build(2), /CHARACTER_NOT_OWNED/);
  assert.equal(calls, 1);
});
test("detail mismatch is rejected", async () => {
  const transport = new HoyolabReadTransport(config, signer, async url => url.pathname.endsWith("/list") ? ok({ list: [{ id: 1 }] }) : ok({ list: [{ base: { id: 2 } }] }));
  await assert.rejects(transport.build(1), /INVALID_BUILD/);
});
test("provider errors are sanitized", async () => {
  const transport = new HoyolabReadTransport(config, signer, async () => { throw new Error("private credential"); });
  await assert.rejects(transport.daily(), { message: "PROVIDER_READ_FAILED" });
});
test("invalid cookie and unsupported UID rejected", () => {
  assert.throws(() => new HoyolabReadTransport({ ...config, ltoken: "a;b" }, signer), /INVALID_PROVIDER_CONFIG/);
  assert.throws(() => new HoyolabReadTransport({ ...config, uid: "100000001" }, signer), /INVALID_PROVIDER_CONFIG/);
});
test("oversized response rejected", async () => {
  const transport = new HoyolabReadTransport(config, signer, async () => ok({ value: "x".repeat(4 * 1024 * 1024) }));
  await assert.rejects(transport.daily(), /PROVIDER_READ_FAILED/);
});
