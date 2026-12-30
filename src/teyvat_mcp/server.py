import logging
import os
from pathlib import Path
from typing import Any

from mcp.server.fastmcp import FastMCP
from mcp.server.fastmcp.exceptions import ToolError
from mcp.types import ToolAnnotations

from .config import ConfigError, owner_uid, read_credentials
from .service import ReadError, ReadService


def create_server(
    service: ReadService, *, auth=None, token_verifier=None
) -> FastMCP:
    if (auth is None) != (token_verifier is None):
        raise ValueError("INVALID_AUTH_CONFIG")
    server = FastMCP(
        "TeyvatMCP", log_level="ERROR", auth=auth, token_verifier=token_verifier
    )
    read_only = ToolAnnotations(readOnlyHint=True, destructiveHint=False,
                                idempotentHint=True, openWorldHint=True)

    async def safe(operation, *args):
        try:
            return await operation(*args)
        except ReadError as exc:
            raise ToolError(str(exc)) from None
        except Exception:
            raise ToolError("READ_FAILED") from None

    @server.tool(annotations=read_only)
    async def get_roster() -> dict[str, Any]:
        """List the configured owner's characters, levels, constellations and weapons."""
        return await safe(service.roster)

    @server.tool(annotations=read_only)
    async def get_character_build(character_id: int) -> dict[str, Any]:
        """Read an owned character's equipment, talents, and provider-reported stats by ID."""
        return await safe(service.build, character_id)

    @server.tool(annotations=read_only)
    async def get_daily_status() -> dict[str, Any]:
        """Read resin, expedition and daily-task status without claiming rewards."""
        return await safe(service.daily)

    @server.tool(annotations=read_only)
    async def get_account() -> dict[str, Any]:
        """Read the configured owner's aggregate account statistics."""
        return await safe(service.account)

    @server.tool(annotations=read_only)
    async def get_exploration() -> dict[str, Any]:
        """Read region exploration and offerings as reported by HoYoLAB."""
        return await safe(service.exploration)

    return server


def main():
    # Keep upstream transport loggers disabled; only fixed local startup errors.
    logging.disable(logging.CRITICAL)
    try:
        uid = owner_uid(os.environ.get("TEYVAT_UID", ""))
        path = Path(os.environ["TEYVAT_COOKIE_FILE"])
        cookies = read_credentials(path)
        ttl = float(os.environ.get("TEYVAT_CACHE_TTL", "60"))
        import genshin
        client = genshin.Client(cookies, lang=os.environ.get("TEYVAT_LANG", "ru-ru"))
        server = create_server(ReadService(client, uid, ttl=ttl))
    except (ConfigError, KeyError, ValueError, ImportError):
        raise SystemExit("STARTUP_CONFIGURATION_FAILED") from None
    except Exception:
        raise SystemExit("STARTUP_FAILED") from None
    # Deliberately no network transport in the local baseline.
    server.run(transport="stdio")


if __name__ == "__main__":
    main()
