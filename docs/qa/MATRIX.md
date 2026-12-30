# Acceptance matrix

| Gate | Stimulus | Required evidence |
| --- | --- | --- |
| Local credentials | Missing, symlink, incorrect owner/mode, malformed/empty | Refusal, no secret output |
| Service boundary | Foreign or invalid character ID | No detailed provider request |
| Roster | Synthetic list and provider failure | Correct count and weapon/constellation; no invented zero |
| Builds | Synthetic artifacts, skills, property map | Main/substats, sets, talents and properties preserved |
| Cache | Repeat, expiry, concurrent requests | Bounded requests; explicit observation time; no stale-on-error claim |
| Tool catalog | Local SDK discovery | Only explicit read tools; readOnlyHint; no game write method |
| Live owner | Authorized local call | Exact configured account; full roster and representative builds |
| Freshness | Known in-game change, timestamped checks | Measured detection interval; no unmeasured freshness guarantee |
| Worker authorization | Unauthenticated, wrong owner, expired/revoked, invalid state, wrong redirect or scope | Access denied before HoYoLAB requests |
| Worker runtime | Local workerd with synthetic upstream | Protected discovery, exact tool catalog, successful owner read, refresh and revocation |
| Independent deployment | Isolated Worker, owner client and rollback | Custom domain, correct issuer/resource, live parity and restoration |
| Privacy | Inspect synthetic failure logs | No secrets or raw exception payloads |

Original standalone PoC proved roster, notes, user stats and one full build; service tests do not establish live acceptance. No raw owner account fixtures.
