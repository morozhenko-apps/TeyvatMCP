# Verification

Follow the [Release Contract](RELEASE_CONTRACT.md). Use focused tests during implementation and one complete relevant stable gate before release. Local synthetic tests, CI and owner live acceptance are separate gates.

Run `python -m unittest discover -s tests -v` and `python -m compileall -q src tests` with the reviewed Python environment. No live credentials in CI. Validate dependency versions and licenses; pin action SHAs, least-privilege permissions, one-day temporary artifact retention, no untrusted secret access. Configure a PR gate for dev/main and protect permanent branches only through an authorized setup. No automatic deployments or release jobs in bootstrap. Do not claim a CI pass before evidence exists.

Use exact SHA evidence; no repeated polling or manual CI dispatch. Record unknowns and release risks in the owning contract or issue.
