# Owner setup

## Local Python reference

Use an isolated Python environment and install the project with
`python -m pip install .`. Keep the HoYoLAB cookie JSON outside the checkout
with owner-only permissions. Configure `TEYVAT_UID` and `TEYVAT_COOKIE_FILE`
locally. Run `teyvat-mcp` as a stdio subprocess through an MCP client.
Verify discovery, roster, one owned build, daily status, stats and exploration.
Refresh expired provider credentials manually. The local entrypoint uses stdio.

## Cloudflare Worker

1. Install Node.js 24 and run the [preflight](CI.md) from `worker/`.
2. Create an isolated OAuth KV namespace and a GitHub OAuth App for the chosen
   deployment. Use the Worker origin as the homepage and
   `https://<worker-domain>/oauth/github/callback` as the authorization callback.
3. For the deploy command, set `TEYVAT_BUILD_WORKER_NAME` to the Worker name,
   `TEYVAT_BUILD_DOMAIN` to the domain without scheme or path, and
   `TEYVAT_BUILD_OAUTH_KV_ID` to the namespace ID. Run `npm run deploy -- --dry-run`
   to verify the generated configuration. `npm run deploy` publishes that Worker
   and attaches its custom domain. The example configuration is for local checks.
4. Configure these values in the Worker's runtime settings. Use Worker Secrets
   for the game and GitHub credentials, owner and account IDs, and grant generation.

   | Variable | Purpose |
   | --- | --- |
   | `TEYVAT_ORIGIN` | Exact HTTPS origin, without a trailing slash |
   | `TEYVAT_GITHUB_CLIENT_ID`, `TEYVAT_GITHUB_CLIENT_SECRET` | GitHub OAuth App credentials |
   | `TEYVAT_GITHUB_OWNER_ID` | Numeric GitHub user ID of the sole owner |
   | `TEYVAT_GRANT_GENERATION` | Fresh random 32-byte value encoded as lowercase hex |
   | `TEYVAT_UID`, `TEYVAT_LTUID`, `TEYVAT_LTOKEN` | Overseas game UID and the HoYoLAB v2 cookie values |
   | `TEYVAT_CLIENT_REDIRECTS` | Optional comma-separated list of exact redirect URLs. Defaults to the stable ChatGPT callback |
   | `TEYVAT_LANG`, `TEYVAT_CACHE_TTL` | Optional HoYoLAB language and request-local cache TTL in seconds |
   | `TEYVAT_ENABLED` | Set to `true` after the authorization and deployment gates |

5. Confirm the project page at `/` and connect an MCP client to `/mcp` using
   OAuth. In ChatGPT, add the URL as a custom MCP server and sign in with the
   configured GitHub account. An independent client must support Streamable
   HTTP, S256 PKCE and Dynamic Client Registration with public clients.
   Approve its precise callback in the runtime redirect list before connecting.

Use separate credentials and KV for verification and production. Confirm
negative authorization cases with synthetic data before loading live HoYoLAB
credentials. The live gate covers owner authentication, the full roster,
representative builds, account and exploration data, and upstream failure.
Provider failures use fixed error codes. Check credential validity and account
visibility in HoYoLAB if a read fails. Keep raw payloads outside diagnostics.

## Updates and rollback

In the Worker dashboard, open **Settings > Build** and connect the GitHub
repository. Enable production builds after the Worker code reaches `main`.

| Workers Builds setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | `worker` |
| Build command | `npm run check && npm test` |
| Deploy command | `npm run deploy` |
| Preview builds | Disabled |
| Build watch paths, Include | `worker/*` |
| Build watch paths, Exclude | `*.md`, `worker/docs/*` |

Remove the default `*` from the Include list. The filters are relative to the
repository and are evaluated per push. Cloudflare may bypass path filters for
empty or large pushes.

Under **Build variables and secrets**, set `NODE_VERSION` to `24` and provide
`TEYVAT_BUILD_WORKER_NAME`, `TEYVAT_BUILD_DOMAIN` and
`TEYVAT_BUILD_OAUTH_KV_ID`. Use the ID of the KV namespace already bound as
`OAUTH_KV` on the deployed Worker. Wrangler deploys the generated configuration
with `keep_vars: true`, so runtime variables set in the dashboard and existing
encrypted secrets carry forward. Keep OAuth and HoYoLAB credentials in the
Worker's runtime settings. The GitHub connection for builds is separate from
the OAuth App used for owner sign-in. Use a separate Worker for staged
acceptance.

For rollback, disable remote access through `TEYVAT_ENABLED`, rotate the grant
generation when access may have been exposed, and restore an accepted Worker
version or disconnect the custom domain. Keep the Python reference available
until the Worker parity and rollback checks pass.
