# Architecture

Primary deployment: MCP client → authenticated Cloudflare Worker → read-only HoYoLAB adapter.
The local Python stdio implementation remains a reference.
Enka and Traveler.moe are independent, optional future adapters with no access to private credentials. The remote Worker uses a separate authenticated transport.

## Baseline
Use Python and the tested genshin.py version. The official MCP Python SDK FastMCP interface defines explicit typed tools; no arbitrary URL, provider method name or account UID from the caller. One owner account is configured locally. Cookies are read from a restricted regular file outside the repository. No password login, automatic session refresh or external secret exchange.

The adapter exposes only roster, raw detailed character data, user statistics and real-time notes. Select compact structured output, retain property code mapping and preserve raw numeric formatting/unknown fields that matter. Validate membership before requesting a character's build. A POST used by a read endpoint is not a game mutation; no provider write methods are exposed.

Use a bounded, per-process, monotonic TTL cache and a single async lock to coalesce requests and avoid bursts. Default 60 seconds is provisional, not measured provider freshness. A fetch timestamp indicates observation time, not the exact game update timestamp. On expiry and upstream failure return an explicit error, never a false fresh snapshot. Do not retain persistent private payloads in the baseline.

## Worker architecture

Cloudflare Worker (TypeScript) → authenticated Streamable HTTP MCP → portable read service → HoYoLAB adapter. Runtime bindings are injected at the edge; domain and provider logic must not depend on Cloudflare. Use strict TypeScript, generic Wrangler configuration, Worker Secrets and optional bounded KV caching. Use Workers OAuth Provider with independent owner authentication and explicit resource/scope checks. No developer-specific infrastructure, persistent private snapshots or mandatory telemetry. Keep the current Python baseline until live parity and rollback acceptance. See [roadmap](ROADMAP.md) for gates.

## Worker protocol and presentation

The Worker uses stateless MCP Streamable HTTP. Instantiate the SDK server and
transport per authorized request. Use a request-local read service. Keep transport sessions and account snapshots
out of persistent storage. Bound the request body before JSON parsing. Fixed error codes can cross
the MCP boundary. The incoming HTTP request and the provider response must not be
logged.

The project overview at `/` is static and can be served independently of account
configuration. It creates no provider client and uses no analytics or third-party
assets. Account reads remain protected at `/mcp`, including discovery of tools.
An unconfigured deployment keeps the protocol endpoint and its authorization
metadata unavailable.

## Worker owner authorization

GitHub OAuth signs in the owner. The Worker verifies the numeric GitHub user ID
on each new login, with no repository scopes. Cloudflare Workers OAuth Provider
handles MCP client registration, consent and upstream state, authorization code
exchange, protected-resource discovery, token expiry and revocation. Both OAuth
flows require S256 PKCE. The deployment pins eligible client redirect URLs and
grants exactly `teyvat:read` for its HTTPS `/mcp` resource. Checks run before any
HoYoLAB client is constructed. GitHub credentials and upstream tokens never
enter MCP grants or responses. A deployment secret identifies the current grant
generation; rotating it invalidates existing access and refresh tokens. OAuth KV
holds client and grant state only. Use separate namespaces and credentials for
each environment. The GitHub connection used by Workers Builds is independent
of the GitHub OAuth App used for sign-in.

The consent page sends an origin-only referrer so an HTTPS form submission
carries the same-origin `Origin` header without disclosing its path or query.
The consent handler still rejects absent, opaque and foreign origins, and
redirection responses suppress the referrer. The form response switches to a
GET and permits navigation only to the configured client callback or GitHub
sign-in. After owner authentication,
MCP initialization and tool discovery can run before HoYoLAB credentials
are provisioned. Calls that need those credentials return a fixed
`SERVICE_NOT_CONFIGURED` tool error.

## Evolution
Prioritize personal account data; analytical decisions remain with the MCP client. Investigate additional personal inventory and wish-history coverage separately. Optional GOOD imports must carry snapshot provenance and observation time. Defer public reference adapters (Enka and Traveler.moe) until account parity is accepted; keep them isolated from private credentials and prefer maintained upstream data over a local game database. Normalized schema with text labels, pagination and bounded batches, SQLite history only after explicit retention and deletion design, OS credential store, and authenticated remote transport after security review remain possible extensions. No SQLite or network listener in the local baseline. Do not implement MCP OAuth by inventing a token protocol; use reviewed standards-compatible provider and server-side owner enforcement.

## HTTP authorization preparation (disabled)

The optional `create_http_server` factory composes the existing five tools with
the MCP SDK resource-server implementation. It does **not** create an OAuth
authorization server, listen on a socket, or alter the stdio entrypoint.

An externally reviewed `TokenVerifier` MUST validate cryptographic signature
or trusted token introspection, issuer, algorithm, audience, expiry and
revocation. The additional `OwnerTokenVerifier` rejects missing or expired
tokens, any subject other than the configured owner, missing `teyvat:read`
scope, or a token with a resource other than the exact public HTTPS `/mcp`
URL. The SDK publishes OAuth protected-resource metadata and returns a 401
challenge for unauthenticated requests.

Never supply a permissive test verifier to a deployed server. There is no
configuration-only way to enable HTTP in the current entrypoint. Before any
deployment, choose an OAuth provider supporting ChatGPT's interactive
authorization flow, implement and test the upstream verifier, validate
discovery, refresh, revocation and audience binding, apply request limits,
and test access denial end to end. Tunnel exposure is a separate approval.

## HoYoLAB migration contract

Source inspection of the owner-supplied genshin.py 1.7.32 Python source archive establishes the following candidate transport contract (not live Worker acceptance):

| Operation | Method | Relative endpoint | Additional payload |
| --- | --- | --- | --- |
| Roster | POST | character/list | None |
| Build | POST | character/detail | character_ids (one owned ID) |
| Profile | GET | index | None |
| Daily | GET | dailyNote | None |

Every request carries the configured role_id and recognized server. Overseas UID prefixes (all digits before the last eight) are 6, 7, 8, 18 and 9, mapping to os_usa, os_euro, os_asia, os_asia and os_cht. Start with overseas only; reject other prefixes until a separately verified Chinese transport exists. Overseas DS uses timestamp, six ASCII letters and MD5 over the protocol salt/timestamp/nonce string; Chinese DS additionally signs body and sorted query. MD5 is protocol compatibility only, never OAuth security. Verify Worker runtime support and deterministic vectors before adoption.

The raw upstream schema is not the existing MCP schema: Python models rename fields and convert types. Profile maps role to info, world_explorations to explorations, homes to teapot; exploration_percentage is in tenths of a percent. Daily notes map finished_task_num to completed_commissions and convert recovery seconds to serialized durations. Preserve unknown versus zero; do not blindly reproduce model defaults. Build already uses raw data with an explicit field allowlist and property_map. Roster and daily/profile require explicit normalization and parity fixtures. Avoid the redundant roster request in get_genshin_user only after parity verification. Do not reproduce request_game_record's background character database update or daily autoauth privacy mutation.

Use a fixed HTTPS origin and endpoint allowlist, reject redirects, bound response size and request duration, sanitize all upstream failures, and do not forward cookies to arbitrary destinations. No automatic credential refresh or challenge bypass. Transport and normalization tests must use synthetic data; live acceptance remains separate. Source archive contains Python files only; distribution license verification remains open. No source code copied into the repository by this audit.
