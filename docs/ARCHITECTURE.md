# Architecture

Owner-local MCP client → stdio MCP → read-only service → fixed HoYoLAB adapter.
Enka and Traveler.moe are independent, optional future adapters with no access to private credentials. An eventual remote MCP is a separate authenticated transport, disabled until separately accepted.

## Baseline
Use Python and the tested genshin.py version. The official MCP Python SDK FastMCP interface defines explicit typed tools; no arbitrary URL, provider method name or account UID from the caller. One owner account is configured locally. Cookies are read from a restricted regular file outside the repository. No password login, automatic session refresh or external secret exchange.

The adapter exposes only roster, raw detailed character data, user statistics and real-time notes. Select compact structured output, retain property code mapping and preserve raw numeric formatting/unknown fields that matter. Validate membership before requesting a character's build. A POST used by a read endpoint is not a game mutation; no provider write methods are exposed.

Use a bounded, per-process, monotonic TTL cache and a single async lock to coalesce requests and avoid bursts. Default 60 seconds is provisional, not measured provider freshness. A fetch timestamp indicates observation time, not the exact game update timestamp. On expiry and upstream failure return an explicit error, never a false fresh snapshot. Do not retain persistent private payloads in the baseline.

## Evolution
Separate adapters for Enka and Traveler.moe, normalized schema with text labels, pagination and bounded batches, SQLite history only after explicit retention and deletion design, OS credential store, and authenticated remote transport after security review. No SQLite or network listener in the local baseline. Do not implement MCP OAuth by inventing a token protocol; use reviewed standards-compatible provider and server-side owner enforcement.
