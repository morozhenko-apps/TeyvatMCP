import asyncio
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock

from teyvat_mcp.config import ConfigError, owner_uid, read_credentials
from teyvat_mcp.service import ReadError, ReadService


class ConfigTests(unittest.TestCase):
    def test_uid(self):
        self.assertEqual(owner_uid("800000000"), 800000000)
        for value in ("", "abc", "012345678", "123", "800000000\n"):
            with self.assertRaises(ConfigError):
                owner_uid(value)

    def test_credentials(self):
        with tempfile.TemporaryDirectory() as root:
            file = Path(root) / "auth"
            file.write_text(json.dumps({"ltuid_v2": "synthetic", "ltoken_v2": "synthetic"}))
            file.chmod(0o600)
            self.assertEqual(read_credentials(file)["ltoken_v2"], "synthetic")
            link = Path(root) / "link"
            link.symlink_to(file)
            with self.assertRaises(ConfigError):
                read_credentials(link)
            file.chmod(0o644)
            with self.assertRaises(ConfigError):
                read_credentials(file)
            file.chmod(0o600)
            file.write_text("{}")
            with self.assertRaises(ConfigError):
                read_credentials(file)


class ServiceTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.client = AsyncMock()
        self.client.get_genshin_characters.return_value = [{"id": 123, "name": "Fixture"}]
        self.client.get_genshin_detailed_characters.return_value = {
            "list": [{"base": {"id": 123}, "relics": [{"main_property": {"value": "100"}}],
                      "skills": [{"level": 8}], "selected_properties": [{"final": "12%"}]}],
            "property_map": {"20": {"name": "CRIT Rate"}},
        }
        self.client.get_genshin_user.return_value = {
            "stats": {"characters": 1}, "explorations": [{"name": "Fixture"}]
        }
        self.client.get_genshin_notes.return_value = {"current_resin": 1}
        self.now = 0
        self.service = ReadService(self.client, 800000000, ttl=60, clock=lambda: self.now)

    async def test_build(self):
        result = await self.service.build(123)
        row = result["data"]["character"]
        self.assertEqual(row["relics"][0]["main_property"]["value"], "100")
        self.assertEqual(row["skills"][0]["level"], 8)
        self.assertEqual(row["selected_properties"][0]["final"], "12%")
        self.client.get_genshin_detailed_characters.assert_awaited_once_with(
            800000000, characters=[123], return_raw_data=True
        )

    async def test_foreign_character(self):
        with self.assertRaisesRegex(ReadError, "CHARACTER_NOT_OWNED"):
            await self.service.build(456)
        self.client.get_genshin_detailed_characters.assert_not_awaited()

    async def test_mismatched_response(self):
        self.client.get_genshin_detailed_characters.return_value["list"][0]["base"]["id"] = 456
        with self.assertRaisesRegex(ReadError, "INVALID_BUILD"):
            await self.service.build(123)

    async def test_concurrent_cache_and_expiry(self):
        first, second = await asyncio.gather(self.service.roster(), self.service.roster())
        self.assertFalse(first["cached"])
        self.assertTrue(second["cached"])
        self.assertEqual(first["fetched_at"], second["fetched_at"])
        first["data"]["characters"].clear()
        self.assertEqual((await self.service.roster())["data"]["count"], 1)
        self.client.get_genshin_characters.assert_awaited_once()
        self.now = 60
        self.client.get_genshin_characters.side_effect = RuntimeError("SECRET_FIXTURE")
        with self.assertRaisesRegex(ReadError, "^PROVIDER_READ_FAILED$"):
            await self.service.roster()

    async def test_profile_shared_cache_and_notes(self):
        self.assertEqual((await self.service.account())["data"]["stats"]["characters"], 1)
        self.assertEqual((await self.service.exploration())["data"]["explorations"][0]["name"], "Fixture")
        self.client.get_genshin_user.assert_awaited_once()
        self.assertEqual((await self.service.daily())["data"]["current_resin"], 1)
        self.client.get_genshin_notes.assert_awaited_once_with(800000000, autoauth=False)

    async def test_catalog(self):
        from teyvat_mcp.server import create_server
        server = create_server(self.service)
        tools = await server.list_tools()
        self.assertEqual({tool.name for tool in tools}, {
            "get_roster", "get_character_build", "get_daily_status", "get_account", "get_exploration"
        })
        self.assertTrue(all(tool.annotations.readOnlyHint for tool in tools))

        self.assertTrue(all(tool.outputSchema is not None for tool in tools))

    async def test_structured_protocol(self):
        from mcp.shared.memory import create_connected_server_and_client_session
        from teyvat_mcp.server import create_server
        server = create_server(self.service)
        calls = {
            "get_roster": {},
            "get_character_build": {"character_id": 123},
            "get_daily_status": {},
            "get_account": {},
            "get_exploration": {},
        }
        async with create_connected_server_and_client_session(server) as session:
            for name, args in calls.items():
                with self.subTest(tool=name):
                    result = await session.call_tool(name, args)
                    self.assertFalse(result.isError)
                    self.assertIsInstance(result.structuredContent, dict)
                    self.assertEqual(result.structuredContent["source"], "HoYoLAB")
                    self.assertIn("data", result.structuredContent)
                    self.assertIn("fetched_at", result.structuredContent)
                    self.assertIn("cached", result.structuredContent)
            denied = await session.call_tool("get_character_build", {"character_id": 456})
            self.assertTrue(denied.isError)
