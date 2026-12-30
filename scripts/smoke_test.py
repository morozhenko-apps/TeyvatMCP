"""Owner-invoked live MCP acceptance; print only bounded summaries."""
import argparse
import asyncio
import os
import sys
from datetime import timedelta

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

ERROR_CODES = (
    "INVALID_CHARACTER", "CHARACTER_NOT_OWNED", "INVALID_BUILD",
    "INVALID_ROSTER", "INVALID_PROFILE", "ACCOUNT_DATA_UNAVAILABLE",
    "EXPLORATION_UNAVAILABLE", "PROVIDER_READ_FAILED",
    "UNSUPPORTED_PROVIDER_DATA", "READ_FAILED",
)


def safe_error(result):
    for content in result.content:
        value = getattr(content, "text", "")
        for code in ERROR_CODES:
            if code in value:
                return code
    return "TOOL_ERROR"


async def run(character_id):
    keys = ("HOME", "PATH", "LANG", "LC_ALL", "TEYVAT_UID",
            "TEYVAT_COOKIE_FILE", "TEYVAT_CACHE_TTL", "TEYVAT_LANG")
    params = StdioServerParameters(
        command=sys.executable,
        args=["-m", "teyvat_mcp.server"],
        env={k: os.environ[k] for k in keys if k in os.environ},
    )
    calls = {
        "get_account": {},
        "get_roster": {},
        "get_character_build": {"character_id": character_id},
        "get_daily_status": {},
        "get_exploration": {},
    }
    failures = 0
    async with stdio_client(params) as (reader, writer):
        async with ClientSession(reader, writer) as session:
            await session.initialize()
            print("MCP CONNECTION: PASS")
            tools = await session.list_tools()
            catalog_ok = (
                {t.name for t in tools.tools} == set(calls)
                and all(t.outputSchema is not None and
                        t.annotations is not None and t.annotations.readOnlyHint
                        for t in tools.tools)
            )
            print("CATALOG:", "PASS" if catalog_ok else "FAIL")
            failures += not catalog_ok
            for name, args in calls.items():
                try:
                    result = await session.call_tool(
                        name, arguments=args, read_timeout_seconds=timedelta(seconds=45)
                    )
                    if result.isError:
                        print(f"{name}: FAIL ({safe_error(result)})")
                        failures += 1
                        continue
                    payload = result.structuredContent
                    if not isinstance(payload, dict) or not isinstance(payload.get("data"), dict):
                        print(f"{name}: FAIL (UNEXPECTED_FORMAT)")
                        failures += 1
                        continue
                    data = payload["data"]
                    summary = ""
                    if name == "get_roster":
                        assert isinstance(data.get("characters"), list)
                        assert type(data.get("count")) is int and data["count"] == len(data["characters"]) > 0
                        summary = f" count={data['count']}"
                    elif name == "get_character_build":
                        row = data["character"]
                        assert row["base"]["id"] == character_id
                        assert isinstance(row.get("relics"), list)
                        assert isinstance(row.get("skills"), list)
                        summary = f" artifacts={len(row['relics'])} skills={len(row['skills'])}"
                    elif name == "get_daily_status":
                        assert type(data.get("current_resin")) is int
                        summary = f" resin={data['current_resin']}"
                    elif name == "get_exploration":
                        assert isinstance(data.get("explorations"), list)
                        summary = f" regions={len(data['explorations'])}"
                    else:
                        assert isinstance(data.get("stats"), dict)
                    assert payload["source"] == "HoYoLAB"
                    assert isinstance(payload["fetched_at"], str)
                    assert isinstance(payload["cached"], bool)
                    print(f"{name}: PASS{summary}")
                except Exception as exc:
                    print(f"{name}: FAIL ({type(exc).__name__})")
                    failures += 1
    print(f"FAILED CHECKS: {failures}")
    return int(bool(failures))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--character-id", type=int, required=True)
    args = parser.parse_args()
    try:
        return asyncio.run(run(args.character_id))
    except Exception:
        print("MCP ACCEPTANCE: FAIL (SESSION_ERROR)")
        return 1


if __name__ == "__main__":
    sys.exit(main())
