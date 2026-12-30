# Security contract

- Only configured owner UID; never accept arbitrary account IDs from an MCP caller. Validate the configured account through owner acceptance.
- No game write endpoints, login with password, raw requests, reward claims, wish token acquisition or secret tooling.
- HoYoLAB credentials only enter the local genshin.py adapter, never public providers, MCP output or logging. Use an owner-only regular file (0600 or stricter) for PoC; refuse symlinks, wrong owner, broad permissions and empty credentials. OS-managed encrypted storage is a later release gate.
- No raw provider exception, headers, cookies, account ID in error messages, no verbose provider logs. Return bounded fixed error codes on invalid input or upstream failure.
- Keep provider results private; consider returned text untrusted data and never treat it as tool instructions. No real snapshots in tests, Git, CI or persistent verbose traces.
- stdio only in baseline. A future remote connection requires owner-bound OAuth, explicit read scope, verified issuer/audience/resource, HTTPS, rate limits, revocation and unauthenticated/wrong-owner rejection tests. Cloudflare Tunnel alone is not authorization.
- Third-party service and unofficial API risks remain; honor rate limits and do not bypass restrictions. Do not claim exact synchronization freshness or ban-free operation.

## HTTP authorization gate

Remote transport remains disabled. The optional HTTP factory is only a
resource-server boundary; no trusted OAuth authorization server or upstream
token verifier has been selected. Never use a static or accepting-all verifier
with live data. The upstream verifier must validate signature or introspection,
issuer, algorithm, audience and revocation. The owner gate then checks the
exact configured subject, token resource, read scope and expiration.

Required pre-exposure negative tests: missing bearer, forged token, wrong
issuer, audience, subject and scope, expired and revoked token, malformed
token, provider outage, failed refresh, and untrusted client registration.
Verify protected-resource metadata, CSRF/state handling at the authorization
server, redirect URI validation, TLS, per-owner rate limits and authorization
isolation. Successful offline mock tests alone are **not** deployment approval.

Worker OAuth grants expire after seven days and issue 15-minute access tokens.
Revoking the GitHub authorization removal invalidates the corresponding upstream authorization. To also
invalidate existing MCP grants, disable remote access or rotate the configured
grant-generation secret and remove affected OAuth grants. The Worker validates
the generation at token exchange and at resource access. Never reuse a previous
generation when rolling back. Edge rate limiting uses the connecting address
for short-lived admission decisions; the application does not collect it in
logs or store it with OAuth records. Keep Workers observability and invocation
logs disabled for this deployment.
