"""Synthetic authorization tests; never use a real token or game account."""

import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock

from teyvat_mcp.http_auth import OwnerTokenVerifier, create_http_server

RESOURCE = "https://example.invalid/mcp"
ISSUER = "https://issuer.example.invalid"


class AuthTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.raw = AsyncMock()
        self.raw.verify_token.return_value = SimpleNamespace(
            token="synthetic", client_id="synthetic-client", scopes=["teyvat:read"],
            subject="owner", resource=RESOURCE, expires_at=2000,
        )
        self.gate = OwnerTokenVerifier(
            self.raw, owner_subject="owner", resource_url=RESOURCE,
            clock=lambda: 1000,
        )

    async def test_accepts_exact_owner_resource_and_scope(self):
        self.assertIsNotNone(await self.gate.verify_token("synthetic"))

    async def test_denies_missing_token(self):
        self.assertIsNone(await self.gate.verify_token(""))
        self.raw.verify_token.assert_not_awaited()

    async def test_denies_mismatched_owner_resource_and_scope(self):
        for field, value in (("subject", "other"), ("resource", "https://other.invalid/mcp"),
                             ("scopes", ["profile"]), ("client_id", "")):
            with self.subTest(field=field):
                original = getattr(self.raw.verify_token.return_value, field)
                setattr(self.raw.verify_token.return_value, field, value)
                self.assertIsNone(await self.gate.verify_token("synthetic"))
                setattr(self.raw.verify_token.return_value, field, original)

    async def test_denies_missing_or_expired_expiration(self):
        for value in (None, 999, 1000):
            with self.subTest(expiration=value):
                self.raw.verify_token.return_value.expires_at = value
                self.assertIsNone(await self.gate.verify_token("synthetic"))

    async def test_denies_upstream_failure_without_leaking_details(self):
        self.raw.verify_token.side_effect = RuntimeError("synthetic-secret")
        self.assertIsNone(await self.gate.verify_token("synthetic"))

    async def test_rejects_bad_configuration(self):
        for resource in ("http://example.invalid/mcp", "https://example.invalid/other",
                         "https://example.invalid/mcp?token=bad", "https://user@example.invalid/mcp"):
            with self.subTest(resource=resource):
                with self.assertRaisesRegex(ValueError, "INVALID_AUTH_CONFIG"):
                    OwnerTokenVerifier(self.raw, owner_subject="owner", resource_url=resource)

    async def test_protected_http_endpoint_denies_anonymous_request(self):
        import httpx
        from teyvat_mcp.service import ReadService
        service = ReadService(AsyncMock(), 800000000)
        server = create_http_server(
            service, self.raw, owner_subject="owner", issuer_url=ISSUER,
            resource_url=RESOURCE,
        )
        tools = await server.list_tools()
        self.assertEqual(len(tools), 5)
        assert server.settings.auth is not None
        self.assertEqual(str(server.settings.auth.resource_server_url), RESOURCE)
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=server.streamable_http_app()),
            base_url="http://localhost",
        ) as client:
            result = await client.post(
                "/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "initialize",
                              "params": {"protocolVersion": "2025-06-18", "capabilities": {},
                                         "clientInfo": {"name": "fixture", "version": "0"}}},
                headers={"accept": "application/json, text/event-stream"},
            )
        self.assertEqual(result.status_code, 401)
        self.assertIn("resource_metadata", result.headers.get("www-authenticate", ""))
