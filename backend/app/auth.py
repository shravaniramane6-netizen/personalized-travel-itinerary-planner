"""Authentication primitives: password hashing and signed session tokens.

Why hand-rolled instead of a library: the backend deliberately keeps a tiny
dependency list so a free Render instance installs in seconds and a reviewer
can run the project with no native build. Both pieces below come from the
standard library and are the right tool for a small app:

* Passwords are never stored. We keep a random salt plus a PBKDF2-HMAC-SHA256
  digest (200k rounds), which is slow enough to make offline guessing costly.
* The session token is `base64url(payload).base64url(hmac_sha256(payload))`.
  The payload holds the user id and an expiry; any tampering breaks the
  signature. The signing key comes from AUTH_SECRET, falling back to a value
  derived from the Supabase service key so a fresh clone still works.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional

ITERATIONS = 200_000
TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60


def _secret() -> bytes:
    raw = os.getenv("AUTH_SECRET", "").strip()
    if raw:
        return raw.encode("utf-8")
    from .config import settings  # imported lazily to avoid a cycle

    seed = settings.supabase_service_key or "local-dev-only-secret"
    return hashlib.sha256(f"itinerary-auth-v1:{seed}".encode("utf-8")).digest()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, rounds, salt_hex, digest_hex = stored.split("$")
        if algo != "pbkdf2_sha256":
            return False
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(rounds)
        )
    except (ValueError, AttributeError):
        return False
    return hmac.compare_digest(digest.hex(), digest_hex)


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def make_token(user_id: str) -> str:
    payload = _b64(json.dumps({"sub": user_id, "exp": int(time.time()) + TOKEN_TTL_SECONDS}).encode("utf-8"))
    signature = _b64(hmac.new(_secret(), payload.encode("ascii"), hashlib.sha256).digest())
    return f"{payload}.{signature}"


def read_token(token: str) -> Optional[str]:
    """Return the user id inside a valid token, or None."""
    try:
        payload, signature = token.split(".")
    except ValueError:
        return None
    expected = _b64(hmac.new(_secret(), payload.encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(signature, expected):
        return None
    try:
        data = json.loads(_unb64(payload))
    except Exception:
        return None
    if int(data.get("exp", 0)) < time.time():
        return None
    subject = data.get("sub")
    return subject if isinstance(subject, str) and subject else None
