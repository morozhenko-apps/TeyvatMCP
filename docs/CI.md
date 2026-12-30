# Verification

Follow the [Release Contract](RELEASE_CONTRACT.md). Use focused tests during implementation and one complete relevant stable gate before release. Local synthetic tests, CI and owner live acceptance are separate gates.

Run `python -m unittest discover -s tests -v` and `python -m compileall -q src tests` with the reviewed Python environment. No live credentials in CI. Validate dependency versions and licenses; pin action SHAs, least-privilege permissions, one-day temporary artifact retention, no untrusted secret access. The Preflight workflow in .github/workflows/preflight.yml runs offline tests, compilation and dependency consistency on Python 3.12 and 3.14 for pull requests into dev/main and pushes to those branches. It uses isolated hosted runners, read-only repository access, pinned action commits, no retained checkout credentials, no secrets and no artifacts. Post-merge validation remains enabled until safe preflight reuse is independently verified. Protect permanent branches only through an authorized setup. No automatic deployments or release jobs in bootstrap. Do not claim a CI pass before evidence exists.

Use exact SHA evidence; no repeated polling or manual CI dispatch. Record unknowns and release risks in the owning contract or issue.

The Worker preflight uses Node.js 24 and the checked-in dependency lockfile.
From `worker/`, run `npm ci`, `npm run check`, `npm test` and
`npm run bundle`. The bundle command is a local Wrangler dry run with
telemetry disabled. Fixtures contain synthetic data only. Retain the
Python gate until the Worker passes live parity and rollback acceptance.

The workerd integration test uses the same compatibility settings as the
deployable bundle. Keep `fetch_redirect_error` enabled while the compatibility
date precedes its default. Without it, workerd rejects credentialed upstream
requests before sending them. The integration test exercises both outbound
providers and the application's explicit redirect policy.
