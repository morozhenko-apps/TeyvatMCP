const { test } = require("node:test");
const assert = require("node:assert/strict");
const { ReadService } = require("../dist/service.js");
const provider = overrides => ({
  roster: async () => ({ list: [{ id: 1 }] }),
  build: async id => ({ list: [{ base: { id }, weapon: {}, wiki: "omit" }] }),
  profile: async () => ({ stats: {}, world_explorations: [], unrelated: true }),
  daily: async () => ({ current_resin: 0, finished_task_num: 2 }),
  ...overrides,
});
test("profile shared by account and exploration", async () => {
  let calls = 0;
  const s = new ReadService(provider({ profile: async () => { calls++; return { stats: {}, world_explorations: [] }; } }));
  const a = await s.account();
  const b = await s.exploration();
  assert.equal(calls, 1);
  assert.deepEqual(a.data, { stats: {} });
  assert.deepEqual(b.data, { explorations: [] });
  assert.equal(b.cached, true);
});
test("cache expires and never serves stale data on failure", async () => {
  let now = 0, calls = 0;
  const s = new ReadService(provider({ roster: async () => {
    if (++calls > 1) throw new Error("offline");
    return { list: [{ id: 1 }] };
  } }), 1, () => now);
  await s.roster();
  now = 1000;
  await assert.rejects(s.roster());
});
test("cached values isolated from caller mutation", async () => {
  const s = new ReadService(provider());
  const a = await s.roster();
  a.data.characters[0].id = 99;
  assert.equal((await s.roster()).data.characters[0].id, 1);
});
test("concurrent reads coalesce", async () => {
  let calls = 0;
  const s = new ReadService(provider({ roster: async () => { calls++; return { list: [] }; } }));
  await Promise.all([s.roster(), s.roster()]);
  assert.equal(calls, 1);
});
test("build filters metadata and rejects foreign IDs", async () => {
  const s = new ReadService(provider());
  await assert.rejects(s.build(2), /CHARACTER_NOT_OWNED/);
  assert.deepEqual((await s.build(1)).data, { character: { base: { id: 1 }, weapon: {} }, property_map: null });
});
test("daily preserves zero and missing fields", async () => {
  const data = (await new ReadService(provider()).daily()).data;
  assert.equal(data.current_resin, 0);
  assert.equal(data.completed_commissions, 2);
  assert.equal(Object.hasOwn(data, "max_resin"), false);
});
test("provider fields outside the public projections never reach MCP data", async () => {
  const service = new ReadService(provider({
    roster: async () => ({ list: [{ id: 1, uid: "private", weapon: { name: "Synthetic", cookie: "private" } }] }),
    build: async () => ({ list: [{ base: { id: 1, level: 0, nickname: "private" }, relics: [
      { id: 10, main_property: { value: "12.5%", info: { property_type: 1, name: "Crit", uid: "private" } } },
    ] }], property_map: { 1: { property_type: 1, name: "Crit" }, uid: "private" } }),
    daily: async () => ({ current_resin: { token: "private" }, expeditions: [{ status: "Finished", uid: "private" }] }),
  }));
  assert.deepEqual((await service.roster()).data.characters, [{ id: 1, weapon: { name: "Synthetic" } }]);
  assert.deepEqual((await service.build(1)).data, {
    character: { base: { id: 1, level: 0 }, relics: [
      { id: 10, main_property: { value: "12.5%", info: { property_type: 1, name: "Crit" } } },
    ] },
    property_map: { 1: { property_type: 1, name: "Crit" } },
  });
  assert.deepEqual((await service.daily()).data, { expeditions: [{ status: "Finished" }] });
});
