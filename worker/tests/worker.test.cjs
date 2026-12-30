const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, readdirSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Miniflare, Response, convertV4MiniflareOptions } = require("miniflare");

const origin = "https://teyvat.example.invalid";
const resource = origin + "/mcp";
const redirect = "https://chatgpt.com/connector_platform_oauth_redirect";
const pkceVerifier = "a".repeat(43);
const pkceChallenge = createHash("sha256").update(pkceVerifier).digest("base64url");
const checkCookie = response => response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");

test("Given the Worker bundle when deployed locally then only the authorized owner can read account data", async t => {
  const temp = mkdtempSync(join(tmpdir(), "teyvat-worker-test-"));
  let runtime;
  t.after(async () => {
    try {
      await runtime?.dispose();
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
  const wrangler = join(dirname(require.resolve("wrangler/package.json")), "bin", "wrangler.js");
  execFileSync(process.execPath, [
    wrangler, "deploy", "--dry-run", "--config",
    "wrangler.example.jsonc", "--outdir", temp,
  ], { env: { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true",
    WRANGLER_LOG_PATH: join(temp, "wrangler.log") } });
  const script = readdirSync(temp).filter(file => file.endsWith(".js"));
  assert.equal(script.length, 1);

  const config = JSON.parse(readFileSync("wrangler.example.jsonc", "utf8"));
  const source = readFileSync(join(temp, script[0]), "utf8");
  let githubCalls = 0;
  let providerCalls = 0;
  let githubUser = 42;
  let githubChallenge;
  const bindings = {
    TEYVAT_ORIGIN: origin,
    TEYVAT_GITHUB_CLIENT_ID: "synthetic-client",
    TEYVAT_GITHUB_CLIENT_SECRET: "synthetic-client-secret",
    TEYVAT_GITHUB_OWNER_ID: "42",
    TEYVAT_GRANT_GENERATION: "a".repeat(64),
  };
  const gameBindings = {
    TEYVAT_UID: "800000001",
    TEYVAT_LTUID: "99",
    TEYVAT_LTOKEN: "synthetic-cookie",
  };
  const options = {
    modules: true,
    script: source.replace(/^\/\/# sourceMappingURL=.*$/m, ""),
    compatibilityDate: config.compatibility_date,
    compatibilityFlags: config.compatibility_flags,
    kvNamespaces: ["OAUTH_KV"],
    kvPersist: join(temp, "kv"),
    cf: false,
    enableDevRegistry: false,
    ratelimits: { TEYVAT_ADMISSION: { namespace_id: "1001", simple: { limit: 30, period: 60 } } },
    outboundService: async request => {
      const url = new URL(request.url);
      if (url.href === "https://github.com/login/oauth/access_token") {
        githubCalls++;
        const form = await request.formData();
        assert.equal(form.get("client_secret"), "synthetic-client-secret");
        assert.equal(form.get("redirect_uri"), origin + "/oauth/github/callback");
        assert.equal(form.get("code"), "synthetic-code");
        assert.equal(createHash("sha256").update(form.get("code_verifier")).digest("base64url"), githubChallenge);
        return Response.json({ access_token: "synthetic_upstream", token_type: "bearer" });
      }
      if (url.href === "https://api.github.com/user") {
        assert.equal(request.headers.get("authorization"), "Bearer synthetic_upstream");
        return Response.json({ id: githubUser, login: "synthetic-name" });
      }
      assert.equal(url.origin, "https://sg-public-api.hoyolab.com");
      providerCalls++;
      assert.match(request.headers.get("ds"), /^[0-9]+,[a-zA-Z]{6},[a-f0-9]{32}$/);
      assert.equal(request.headers.get("cookie"), "ltuid_v2=99; ltoken_v2=synthetic-cookie");
      if (url.pathname.endsWith("/index")) {
        assert.equal(request.method, "GET");
        return Response.json({ retcode: 0, data: {
          role: { level: 58, nickname: "private-name", uid: "private-uid" },
          stats: { active_day_number: 4, extra: "private-extra" },
          world_explorations: [],
        } });
      }
      assert.ok(url.pathname.endsWith("/character/list"));
      assert.equal(request.method, "POST");
      return Response.json({ retcode: 0, data: { list: [{ id: 1, name: "Synthetic hero" }] } });
    },
  };
  const configured = current => convertV4MiniflareOptions({ ...options, bindings: current });
  runtime = new Miniflare(configured(bindings));
  const send = (path, init = {}) => runtime.dispatchFetch(origin + path, { redirect: "manual", ...init });
  const json = (path, body, headers = {}) => send(path, {
    method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body),
  });
  const form = (path, body, headers = {}) => send(path, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
    body: new URLSearchParams(body).toString(),
  });
  const rpc = (token, method, params, headers = {}) => json("/mcp", {
    jsonrpc: "2.0", id: 1, method, params,
  }, { accept: "application/json, text/event-stream", authorization: "Bearer " + token, ...headers });

  const page = await send("/");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.match(await page.text(), /TeyvatMCP/);
  assert.equal(await (await send("/", { method: "HEAD" })).text(), "");
  assert.equal((await send("/mcp")).status, 503);
  assert.equal((await send("/.well-known/oauth-protected-resource/mcp")).status, 503);

  await runtime.setOptions(configured({ ...bindings, TEYVAT_ENABLED: "true" }));
  const challenge = await send("/mcp");
  assert.equal(challenge.status, 401);
  assert.match(challenge.headers.get("www-authenticate"), /oauth-protected-resource/);
  assert.equal(challenge.headers.get("cache-control"), "no-store");
  assert.equal((await rpc("synthetic-invalid-token", "tools/list")).status, 401);
  assert.equal((await send("/mcp/other")).status, 404);
  assert.equal((await send("/mcp", { headers: { origin: "https://foreign.invalid" } })).status, 403);
  const metadata = await (await send("/.well-known/oauth-protected-resource/mcp")).json();
  assert.equal(metadata.resource, resource);
  assert.deepEqual(metadata.scopes_supported, ["teyvat:read"]);
  const issuer = await (await send("/.well-known/oauth-authorization-server")).json();
  assert.equal(issuer.issuer, origin);
  assert.equal(issuer.revocation_endpoint, origin + "/token");

  const register = redirectUri => json("/register", {
    redirect_uris: [redirectUri], token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"], client_name: "<Synthetic>",
  });
  assert.equal((await register("https://foreign.invalid/callback")).status, 400);
  const registration = await register(redirect);
  assert.equal(registration.status, 201);
  const { client_id: clientId } = await registration.json();
  const authParams = {
    client_id: clientId, redirect_uri: redirect, response_type: "code", resource,
    scope: "teyvat:read", state: "client-state", code_challenge_method: "S256", code_challenge: pkceChallenge,
  };
  const authorize = (params = {}) => send("/authorize?" + new URLSearchParams({ ...authParams, ...params }));
  assert.ok((await authorize({ code_challenge_method: "plain" })).status >= 400);
  assert.ok((await authorize({ resource: "https://foreign.invalid/mcp" })).status >= 400);

  async function consent(decision) {
    const page = await authorize();
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("referrer-policy"), "strict-origin");
    assert.match(page.headers.get("content-security-policy"),
      /(?:^|; )form-action 'self' https:\/\/github\.com\/login\/oauth\/authorize https:\/\/chatgpt\.com;/);
    const html = await page.text();
    assert.match(html, /&#60;Synthetic&#62;/);
    assert.doesNotMatch(html, /<Synthetic>/);
    const handle = html.match(/name="handle" value="([^"]+)"/)[1];
    assert.equal((await form("/authorize", { handle, decision }, { origin })).status, 400);
    const cookie = checkCookie(page);
    for (const foreignOrigin of ["null", "https://foreign.invalid"]) {
      assert.equal((await form("/authorize", { handle, decision }, { origin: foreignOrigin, cookie })).status, 403);
    }
    const answer = await form("/authorize", { handle, decision }, { origin, cookie });
    assert.equal(answer.status, 303);
    assert.equal(answer.headers.get("referrer-policy"), "no-referrer");
    return answer;
  }

  const denied = new URL((await consent("deny")).headers.get("location"));
  assert.equal(denied.origin + denied.pathname, redirect);
  assert.equal(denied.searchParams.get("error"), "access_denied");
  assert.equal(githubCalls, 0);

  async function upstream() {
    const answer = await consent("approve");
    const location = new URL(answer.headers.get("location"));
    assert.equal(location.origin + location.pathname, "https://github.com/login/oauth/authorize");
    assert.equal(location.searchParams.get("scope"), "");
    assert.equal(location.searchParams.get("code_challenge_method"), "S256");
    githubChallenge = location.searchParams.get("code_challenge");
    const callback = "/oauth/github/callback?" + new URLSearchParams({
      code: "synthetic-code", state: location.searchParams.get("state"),
    });
    const cookie = checkCookie(answer);
    assert.match(cookie, /__Host-oauth-upstream-/);
    return { callback, cookie };
  }

  const first = await upstream();
  assert.equal((await send(first.callback)).status, 400);
  assert.equal(githubCalls, 0);
  githubUser = 43;
  const otherOwner = await send(first.callback, { headers: { cookie: first.cookie } });
  assert.equal(githubCalls, 1, "The callback must reach GitHub token exchange");
  assert.equal(otherOwner.status, 403);
  githubUser = 42;
  assert.equal((await send(first.callback, { headers: { cookie: first.cookie } })).status, 400);
  assert.equal(providerCalls, 0);

  const owner = await upstream();
  const callback = await send(owner.callback, { headers: { cookie: owner.cookie } });
  assert.equal(callback.status, 302);
  const result = new URL(callback.headers.get("location"));
  assert.equal(result.origin + result.pathname, redirect);
  assert.equal(result.searchParams.get("iss"), origin);
  assert.equal(result.searchParams.get("state"), "client-state");
  const tokenRequest = {
    grant_type: "authorization_code", client_id: clientId, code: result.searchParams.get("code"),
    redirect_uri: redirect, code_verifier: pkceVerifier, resource,
  };
  const issued = await form("/token", tokenRequest);
  assert.equal(issued.status, 200, await issued.clone().text());
  const credentials = await issued.json();
  assert.ok(credentials.access_token && credentials.refresh_token);
  const token = credentials.access_token;

  const init = await (await rpc(token, "initialize", {
    protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "Synthetic", version: "1" },
  })).json();
  assert.equal(init.result.serverInfo.name, "TeyvatMCP");
  const list = await (await rpc(token, "tools/list")).json();
  assert.equal(list.result.tools.length, 5);
  assert.equal(providerCalls, 0);
  const unconfigured = await (await rpc(token, "tools/call", { name: "get_account" })).json();
  assert.equal(unconfigured.result.isError, true);
  assert.equal(unconfigured.result.content[0].text, "SERVICE_NOT_CONFIGURED");
  assert.equal(providerCalls, 0);
  await runtime.setOptions(configured({ ...bindings, ...gameBindings, TEYVAT_ENABLED: "true" }));
  const wrong = await (await rpc(token, "tools/call", { name: "get_account", arguments: { uid: 99 } })).json();
  assert.equal(wrong.result.isError, true);
  assert.equal(providerCalls, 0);
  const read = await (await rpc(token, "tools/call", { name: "get_account", arguments: {} })).json();
  assert.deepEqual(read.result.structuredContent.data, { info: { level: 58 }, stats: { active_day_number: 4 } });
  assert.equal(providerCalls, 1);
  assert.equal((await rpc(token, "tools/list", { padding: "x".repeat(65536) })).status, 413);
  assert.equal((await send("/mcp", { headers: { authorization: "Bearer " + token } })).status, 405);

  const refresh = { grant_type: "refresh_token", client_id: clientId, refresh_token: credentials.refresh_token, resource };
  const refreshed = await form("/token", refresh);
  assert.equal(refreshed.status, 200);
  const renewed = await refreshed.json();
  await runtime.setOptions(configured({ ...bindings, TEYVAT_ENABLED: "true", TEYVAT_GRANT_GENERATION: "b".repeat(64) }));
  assert.equal((await rpc(renewed.access_token, "tools/list")).status, 401);
  const obsolete = await form("/token", { ...refresh, refresh_token: renewed.refresh_token });
  assert.equal(obsolete.status, 400);
  assert.equal((await obsolete.json()).error, "invalid_grant");
  assert.equal(providerCalls, 1);
});
