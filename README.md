<p align="center">
  <img src="assets/teyvat-mcp.svg" alt="TeyvatMCP logo" width="128">
</p>

<h1 align="center">TeyvatMCP</h1>
<p align="center"><strong>Your Genshin Impact account data, in your MCP client.</strong></p>

TeyvatMCP is a self-hosted, single-owner MCP server for reading Genshin Impact
account data. Connect an MCP client to inspect your roster, character builds,
daily status, account stats and exploration.

| Tool | Account data |
| --- | --- |
| `get_roster` | Owned characters, levels, constellations and equipped weapons |
| `get_character_build` | Equipment, artifact stats, talents and reported properties for one owned character |
| `get_daily_status` | Resin, expeditions and daily tasks |
| `get_account` | Aggregate account stats |
| `get_exploration` | Region exploration and offerings |

## Version 1.0.0

The Cloudflare Worker is the primary deployment option. Automatic deployment,
rollback, restoration and authenticated roster reads have been verified on one
owner deployment. Full independent installation and live tool parity remain
verification targets. This is self-hosted software, not a hosted account service.

Responses include the data source and when it was fetched. TeyvatMCP exposes
read tools only. Each installation is bound to an owner and a configured game
account. HoYoLAB availability, account settings and credential lifetime affect
which reads succeed.

## Setup and feedback

- [Set up TeyvatMCP](docs/PERSONAL_SETUP.md)
- [Development and verification](docs/README.md)
- [Report a security issue](SECURITY.md)
- [Support the project](https://buymeacoffee.com/morozhen_ko)

Use [Issues](https://github.com/morozhenko-apps/TeyvatMCP/issues) for bug reports
and feature requests. Use synthetic examples only; never post credentials,
account identifiers or private deployment information. Report security issues privately.

The project is independent of HoYoverse. Original project code is provided under
[Apache-2.0](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md).
