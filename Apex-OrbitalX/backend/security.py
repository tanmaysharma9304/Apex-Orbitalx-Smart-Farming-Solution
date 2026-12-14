"""
Authentication helpers: password hashing, JWT creation/verification and
the `get_current_farmer` dependency used by every protected endpoint.
"""

from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from models import Farmer

# ---------- Passwords (Argon2id via pwdlib) ----------

password_hash = PasswordHash.recommended()

# A throwaway hash used when the phone number is unknown, so that login
# takes the same time whether or not the account exists. Without it, an
# attacker could tell registered numbers apart by response time.
_DUMMY_HASH = password_hash.hash("apex-orbitalx-timing-equaliser")


def hash_password(plain_password: str) -> str:
    return password_hash.hash(plain_password)


def verify_password(plain_password: str, stored_hash: str | None) -> bool:
    """Return True only if the password matches. Always does Argon2 work."""
    if stored_hash is None:
        password_hash.verify(plain_password, _DUMMY_HASH)
        return False
    try:
        return password_hash.verify(plain_password, stored_hash)
    except UnknownHashError:
        # Corrupt / unsupported hash in the database: treat as a failed login.
        return False


# ---------- JWT access tokens ----------

def create_access_token(farmer_id: int) -> tuple[str, int]:
    """Create a signed token. Returns (token, lifetime in seconds)."""
    now = datetime.now(timezone.utc)
    lifetime = timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": str(farmer_id),   # subject = who the token belongs to
        "iat": now,              # issued-at
        "exp": now + lifetime,   # expiry (PyJWT rejects the token after this)
    }
    token = jwt.encode(
        payload,
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )
    return token, int(lifetime.total_seconds())


# auto_error=False lets us return a consistent 401 (with WWW-Authenticate)
# ourselves when the Authorization header is missing.
bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_farmer(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Farmer:
    if credentials is None:
        raise _unauthorized("Not authenticated. Please log in.")

    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret_key.get_secret_value(),
            algorithms=[settings.jwt_algorithm],      # pinned: blocks alg confusion / "none"
            options={"require": ["exp", "iat", "sub"]},
        )
        farmer_id = int(payload["sub"])
    except jwt.ExpiredSignatureError:
        raise _unauthorized("Your session has expired. Please log in again.")
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise _unauthorized("Invalid authentication token. Please log in again.")

    farmer = db.get(Farmer, farmer_id)
    if farmer is None:
        raise _unauthorized("Farmer account not found. Please log in again.")

    return farmer
