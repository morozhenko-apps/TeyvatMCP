import json
import os
import re
import stat
from pathlib import Path


class ConfigError(Exception):
    """Fixed, non-sensitive configuration error."""


def owner_uid(value: str) -> int:
    if not re.fullmatch(r"[1-9][0-9]{8,9}", value):
        raise ConfigError("INVALID_OWNER_CONFIG")
    return int(value)


def read_credentials(path: Path) -> dict[str, str]:
    try:
        # Open first and inspect the same file descriptor; reject final symlinks.
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, "rb") as stream:
            info = os.fstat(stream.fileno())
            if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
                    or info.st_mode & 0o077):
                raise ConfigError("UNSAFE_CREDENTIAL_FILE")
            raw = stream.read(16385)
            if len(raw) > 16384:
                raise ConfigError("INVALID_CREDENTIAL_FILE")
            obj = json.loads(raw)
        if not isinstance(obj, dict):
            raise ConfigError("INVALID_CREDENTIAL_FILE")
        keys = ("ltuid_v2", "ltoken_v2")
        if any(not isinstance(obj.get(k), str) or not obj[k].strip() for k in keys):
            raise ConfigError("INVALID_CREDENTIAL_FILE")
        return {k: obj[k] for k in keys}
    except ConfigError:
        raise
    except (OSError, ValueError, UnicodeError):
        raise ConfigError("INVALID_CREDENTIAL_FILE") from None
