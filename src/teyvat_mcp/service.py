import asyncio
import copy
import time
from collections import OrderedDict
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, Mapping


class ReadError(Exception):
    """Only fixed error codes may cross the MCP boundary."""


def plain(value: Any) -> Any:
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    if isinstance(value, Mapping):
        return {str(k): plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [plain(v) for v in value]
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    raise ReadError("UNSUPPORTED_PROVIDER_DATA")


class ReadService:
    def __init__(self, client: Any, uid: int, ttl: float = 60,
                 clock: Callable[[], float] = time.monotonic):
        if not 0 <= ttl <= 600:
            raise ValueError("INVALID_CACHE_TTL")
        self._client = client
        self._uid = uid
        self._ttl = ttl
        self._clock = clock
        self._cache: OrderedDict[str, tuple[float, dict]] = OrderedDict()
        self._lock = asyncio.Lock()

    async def _read(self, key: str, fetch: Callable[[], Awaitable[Any]]) -> dict:
        async with self._lock:
            now = self._clock()
            entry = self._cache.get(key)
            if entry is not None and now < entry[0]:
                self._cache.move_to_end(key)
                return {**copy.deepcopy(entry[1]), "cached": True}
            self._cache.pop(key, None)
            try:
                value = plain(await asyncio.wait_for(fetch(), timeout=30))
            except ReadError:
                raise
            except Exception:
                raise ReadError("PROVIDER_READ_FAILED") from None
            envelope = {
                "source": "HoYoLAB",
                "fetched_at": datetime.now(timezone.utc).isoformat(),
                "cached": False,
                "data": value,
            }
            self._cache[key] = (self._clock() + self._ttl, envelope)
            while len(self._cache) > 64:
                self._cache.popitem(last=False)
            return copy.deepcopy(envelope)

    async def roster(self) -> dict:
        async def fetch():
            rows = plain(await self._client.get_genshin_characters(self._uid))
            if not isinstance(rows, list) or not all(
                isinstance(row, dict) and type(row.get("id")) is int for row in rows
            ):
                raise ReadError("INVALID_ROSTER")
            return {"count": len(rows), "characters": rows}
        return await self._read("roster", fetch)

    async def build(self, character_id: int) -> dict:
        if type(character_id) is not int or character_id <= 0:
            raise ReadError("INVALID_CHARACTER")
        roster = await self.roster()
        if character_id not in {row["id"] for row in roster["data"]["characters"]}:
            raise ReadError("CHARACTER_NOT_OWNED")

        async def fetch():
            result = plain(await self._client.get_genshin_detailed_characters(
                self._uid, characters=[character_id], return_raw_data=True
            ))
            if not isinstance(result, dict):
                raise ReadError("INVALID_BUILD")
            rows = result.get("list")
            if not isinstance(rows, list) or len(rows) != 1:
                raise ReadError("INVALID_BUILD")
            row = rows[0]
            if not isinstance(row, dict) or not isinstance(row.get("base"), dict):
                raise ReadError("INVALID_BUILD")
            if row["base"].get("id") != character_id:
                raise ReadError("INVALID_BUILD")
            # Deliberately omit unrelated metadata (wiki URLs, recommendations).
            fields = ("base", "weapon", "relics", "skills", "constellations",
                      "selected_properties", "base_properties", "extra_properties",
                      "element_properties")
            return {"character": {k: row[k] for k in fields if k in row},
                    "property_map": result.get("property_map")}
        return await self._read(f"build:{character_id}", fetch)

    async def daily(self) -> dict:
        return await self._read("daily", lambda: self._client.get_genshin_notes(
            self._uid, autoauth=False
        ))

    async def _profile(self) -> dict:
        async def fetch():
            data = plain(await self._client.get_genshin_user(self._uid))
            if not isinstance(data, dict):
                raise ReadError("INVALID_PROFILE")
            return {k: data[k] for k in ("info", "stats", "explorations", "teapot")
                    if k in data}
        return await self._read("profile", fetch)

    async def account(self) -> dict:
        result = await self._profile()
        result["data"] = {k: v for k, v in result["data"].items()
                          if k in ("info", "stats", "teapot")}
        if "stats" not in result["data"]:
            raise ReadError("ACCOUNT_DATA_UNAVAILABLE")
        return result

    async def exploration(self) -> dict:
        result = await self._profile()
        if "explorations" not in result["data"]:
            raise ReadError("EXPLORATION_UNAVAILABLE")
        result["data"] = {"explorations": result["data"]["explorations"]}
        return result
