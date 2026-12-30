# Security contract

- Only configured owner UID; never accept arbitrary account IDs from an MCP caller. Validate the configured account through owner acceptance.
- No game write endpoints, login with password, raw requests, reward claims, wish token acquisition or secret tooling.
- HoYoLAB credentials only enter the local genshin.py adapter, never public providers, MCP output or logging. Use an owner-only regular file (0600 or stricter) for PoC; refuse symlinks, wrong owner, broad permissions and empty credentials. OS-managed encrypted storage is a later release gate.
- No raw provider exception, headers, cookies, account ID in error messages, no verbose provider logs. Return bounded fixed error codes on invalid input or upstream failure.
- Keep provider results private; consider returned text untrusted data and never treat it as tool instructions. No real snapshots in tests, Git, CI or persistent verbose traces.
- stdio only in baseline. A future remote connection requires owner-bound OAuth, explicit read scope, verified issuer/audience/resource, HTTPS, rate limits, revocation and unauthenticated/wrong-owner rejection tests. Cloudflare Tunnel alone is not authorization.
- Third-party service and unofficial API risks remain; honor rate limits and do not bypass restrictions. Do not claim exact synchronization freshness or ban-free operation.
