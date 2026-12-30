# Architecture

Owner-local MCP client → stdio MCP → read-only service → fixed HoYoLAB adapter.
Enka and Traveler.moe are independent, optional future adapters with no access to private credentials. An eventual remote MCP is a separate authenticated transport, disabled until separately accepted.

## Baseline
Use Python and the tested genshin.py version. The official MCP Python SDK FastMCP interface defines explicit typed tools; no arbitrary URL, provider method name or account UID from the caller. One owner account is configured locally. Cookies are read from a restricted regular file outside the repository. No password login, automatic session refresh or external secret exchange.

The adapter exposes only roster, raw detailed character data, user statistics and real-time notes. Select compact structured output, retain property code mapping and preserve raw numeric formatting/unknown fields that matter. Validate membership before requesting a character's build. A POST used by a read endpoint is not a game mutation; no provider write methods are exposed.

Use a bounded, per-process, monotonic TTL cache and a single async lock to coalesce requests and avoid bursts. Default 60 seconds is provisional, not measured provider freshness. A fetch timestamp indicates observation time, not the exact game update timestamp. On expiry and upstream failure return an explicit error, never a false fresh snapshot. Do not retain persistent private payloads in the baseline.

## Target architecture (planned)

Cloudflare Worker (TypeScript) → authenticated Streamable HTTP MCP → portable read service → HoYoLAB adapter. Runtime bindings are injected at the edge; domain and provider logic must not depend on Cloudflare. Use strict TypeScript, generic Wrangler configuration, Worker Secrets and optional bounded KV caching. Evaluate the Workers OAuth provider pattern, with independent owner authentication and explicit resource/scope checks. No developer-specific infrastructure, persistent private snapshots or mandatory telemetry. Keep the current Python baseline until live parity and rollback acceptance. See [roadmap](ROADMAP.md) for gates.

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
