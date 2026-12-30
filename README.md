<p align="center">
  <img src="assets/teyvat-mcp.svg" alt="TeyvatMCP logo" width="128">
</p>

# TeyvatMCP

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

Responses include the data source and when it was fetched. TeyvatMCP exposes
read tools only. Each installation is bound to an owner and a configured game
account. HoYoLAB availability, account settings and credential lifetime affect
which reads succeed.

- [Set up TeyvatMCP](docs/PERSONAL_SETUP.md)
- [Development and verification](docs/README.md)
- [Report a security issue](SECURITY.md)
- [Support the project](https://buymeacoffee.com/morozhen_ko)

The project is independent of HoYoverse. Original project code is provided under
[Apache-2.0](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md).
