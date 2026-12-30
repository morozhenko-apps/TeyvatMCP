"""Opt-in OAuth resource-server boundary. Never serves a public endpoint on its own."""

import time
from typing import Any, Callable
from urllib.parse import urlsplit


READ_SCOPE = "teyvat:read"


def _https_url(value: str, *, resource: bool = False) -> str:
    """Accept only exact HTTPS identifiers, never query or fragment variants."""
    if not isinstance(value, str) or not value:
        raise ValueError("INVALID_AUTH_CONFIG")
    parts = urlsplit(value)
    if (
        parts.scheme != "https"
        or not parts.hostname
        or parts.username is not None
        or parts.password is not None
        or parts.query
        or parts.fragment
        or (resource and parts.path != "/mcp")
        or value.endswith("/")
    ):
        raise ValueError("INVALID_AUTH_CONFIG")
    return value


class OwnerTokenVerifier:
    """Defense in depth around an independently trusted OAuth TokenVerifier.

    The upstream verifier MUST check signature or introspection, issuer, algorithm,
    audience and revocation as applicable. This gate additionally enforces an exact
    configured owner, resource, minimal read scope and non-expired access token.
    """

    def __init__(
        self,
        upstream: Any,
        *,
        owner_subject: str,
        resource_url: str,
        clock: Callable[[], float] = time.time,
    ) -> None:
        if not callable(getattr(upstream, "verify_token", None)):
            raise ValueError("INVALID_AUTH_CONFIG")
        if not isinstance(owner_subject, str) or not owner_subject.strip():
            raise ValueError("INVALID_AUTH_CONFIG")
        self._upstream = upstream
        self._subject = owner_subject
        self._resource = _https_url(resource_url, resource=True)
        self._clock = clock

    async def verify_token(self, token: str):
        if not token or not isinstance(token, str):
            return None
        try:
            access = await self._upstream.verify_token(token)
        except Exception:
            return None
        if access is None:
            return None
        expires_at = getattr(access, "expires_at", None)
        scopes = getattr(access, "scopes", None)
        if (
            getattr(access, "subject", None) != self._subject
            or getattr(access, "resource", None) != self._resource
            or not isinstance(expires_at, int)
            or expires_at <= self._clock()
            or not isinstance(scopes, list)
            or READ_SCOPE not in scopes
            or not getattr(access, "client_id", None)
        ):
            return None
        return access


def create_http_server(
    service: Any,
    upstream_verifier: Any,
    *,
    owner_subject: str,
    issuer_url: str,
    resource_url: str,
):
    """Prepare a protected Streamable HTTP MCP app; does not start a listener.

    No authorization-server implementation is bundled. An operator must supply
    a reviewed upstream verifier and configure the authorization server separately.
    """
    from mcp.server.auth.settings import AuthSettings
    from .server import create_server

    issuer = _https_url(issuer_url)
    resource = _https_url(resource_url, resource=True)
    verifier = OwnerTokenVerifier(
        upstream_verifier,
        owner_subject=owner_subject,
        resource_url=resource,
    )
    return create_server(
        service,
        auth=AuthSettings(
            issuer_url=issuer,
            resource_server_url=resource,
            required_scopes=[READ_SCOPE],
            validate_token_resource=True,
        ),
        token_verifier=verifier,
    )
