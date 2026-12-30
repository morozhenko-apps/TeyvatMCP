# Personal setup

Use an isolated Python virtual environment with the validated project dependencies. Install the project: `python -m pip install -e .`. Keep secrets in a local directory outside the checkout with owner-only permissions; reuse the already verified PoC cookie JSON, do not paste it into chat or shell arguments. Configure `TEYVAT_UID` and `TEYVAT_COOKIE_FILE` locally; only the path and UID are supplied via the environment, not secret values. Never commit actual values.

Run `teyvat-mcp` as a stdio subprocess through a local MCP client. The process must not open a listening socket. Do not run behind a public tunnel. Verify tools/list, configured account, roster, one detailed build, daily status and exploration without revealing raw logs. Stop and refresh local credentials manually if authorization expires.

Future owner-only remote activation: first verify OAuth and unauthorized-denial gates on isolated synthetic data, then approve exact HTTPS destination and a limited real read scope. Provision a dedicated service identity, systemd lifecycle and secret custody separately. No production host is created by source changes. Roll back by stopping the service and restoring the reviewed revision; revoke affected grants and stop ingress before manipulating credentials.
