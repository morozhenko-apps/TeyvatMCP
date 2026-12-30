<p align="center">
  <img src="assets/teyvat-mcp.svg" alt="TeyvatMCP logo" width="128">
</p>

<h1 align="center">TeyvatMCP</h1>
<p align="center"><strong>Explore your Genshin Impact account with ChatGPT.</strong></p>

TeyvatMCP connects your Genshin Impact account data from HoYoLAB to ChatGPT
or another compatible AI assistant. Ask about your characters, weapons,
artifacts and exploration progress without manually copying your stats
or uploading screenshots.

## What you can do

- Review your character roster, levels, constellations and weapons.
- Ask for advice on character builds, artifacts, talents and team composition
  using your actual character data.
- Check your resin, expeditions and daily tasks.
- Review your account stats and exploration progress.

The assistant uses the available account data to answer your questions.
TeyvatMCP only reads data. It cannot change your builds, spend resources
or perform actions in the game.

## Getting started

You run your own copy of TeyvatMCP on Cloudflare Workers and connect your
own HoYoLAB account. Your computer does not need to stay online. You need
a compatible MCP client, such as ChatGPT with custom app support.

Follow the [setup guide](docs/PERSONAL_SETUP.md) to connect your account.
This is self-hosted software, not a shared account service.

## Version 1.0.0

All five account-reading tools are implemented. Automatic deployment,
rollback and live roster reads have been verified on one installation.
Full live verification of all tools and a fresh independent installation
remain outstanding. HoYoLAB availability and account settings can affect
the data you receive.

## Development and feedback

See the [development guide](docs/README.md) for technical details and tests.
Report bugs or suggest features through [Issues](https://github.com/morozhenko-apps/TeyvatMCP/issues).
External pull requests and code contributions are not accepted.
Please use synthetic examples and do not share account credentials or private
account data. Report security issues privately using the [security policy](SECURITY.md).

If you find the project useful, you can [support its development](https://buymeacoffee.com/morozhen_ko).

TeyvatMCP is an independent project and is not affiliated with HoYoverse.
Original project code is licensed under [Apache-2.0](LICENSE).
See [third-party notices](THIRD_PARTY_NOTICES.md).
