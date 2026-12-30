# Direction

Target: a self-hosted, single-owner, read-only MCP for Genshin Impact on Cloudflare Workers, independent of developer infrastructure. No always-on personal computer or hosted service dependency.

## Current release scope

Prioritize fresh personal account data and the existing five read tools. Leave recommendations and analysis to the MCP client. Review existing TypeScript HoYoLAB libraries and MCP implementations for endpoint compatibility, v2 credentials, Workers runtime compatibility, maintenance and licensing before choosing reuse or a minimal adapter. No third-party code reuse is approved solely by this roadmap.

## Migration
1. Audit the existing genshin.py read contracts, regional endpoints, signing, errors and dependency licenses. Establish live Python baseline with owner approval; use synthetic fixtures in Git.
2. Prove minimal TypeScript HoYoLAB adapter in Workers before porting the remaining tools. Allowlist reads only, validate configured UID and character membership, normalize errors, preserve source provenance and observation timestamps. No password login, reward claims or arbitrary endpoints.
3. Port the five existing MCP tools and contract tests. Keep Python as reference until parity and rollback acceptance. Separate domain, provider, transport, auth, config and storage modules.
4. Implement Streamable HTTP and standards-compatible OAuth using a reviewed provider; evaluate @cloudflare/workers-oauth-provider. Require exact owner, resource, read scope, expiration and revocation; validate issuer/audience, PKCE, state, redirects and client registration. No public live data before negative and positive end-to-end acceptance.
5. Use Worker Secrets for credentials; no secrets or personal identifiers in Git, logs or MCP output. Prefer bounded ephemeral cache; add KV only where needed, with explicit TTL, isolation and retention. No D1 unless justified. Disable verbose observability.
6. Establish reproducible npm lockfile, strict TypeScript, local synthetic tests, typecheck and Wrangler dry-run. Use generic example configuration, user-created bindings, optional CI with least privilege. Separate staging and production; no automatic live deployment without approval.
7. Document English setup, credentials, OAuth, deployment, ChatGPT and independent MCP client configuration, troubleshooting, costs and unofficial API limitations. Support arbitrary owner domains or workers.dev where compatible. No developer infrastructure dependencies or default telemetry.
8. Verify fresh independent deployment, live roster/build parity, expired credentials, upstream failures, rate limits, authorization isolation and rollback. Only then retire Python runtime. Keep public Enka and Traveler.moe adapters separate from private credentials.
9. Before public release, audit current and historical exposure, dependency licenses and advisories, CI artifacts and docs. Proposed Apache-2.0 requires explicit license change approval; retain current proprietary license until then. Publish only after owner approval.

## Later capabilities
First investigate additional personal data: unequipped inventory, wish history and optional GOOD snapshot import, with separate access, provenance and security acceptance. Imported snapshots must never be represented as live data. Public reference data, events and optional Enka/Traveler.moe integrations are deferred until account access is accepted; prefer maintained upstream sources over a manually updated game database. No current commitment to server-side calculators, team planners or artifact optimizers. Optional history only after explicit retention and deletion design.

No dates, public availability or feature success is implied by this roadmap.
