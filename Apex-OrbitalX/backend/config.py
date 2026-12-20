"""
Central application settings.

All configuration is read ONCE from environment variables / backend/.env
into a typed Settings object. Every other module imports `settings` from
here instead of calling os.getenv() itself, so:
  * the app fails fast at startup if something required is missing,
  * secrets are wrapped in SecretStr so they never appear in logs/reprs,
  * import order no longer matters (previously main.py only worked because
    database.py happened to call load_dotenv() first).
"""

from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent

# Apex OrbitalX is scoped exclusively to this taluk for the MVP.
SERVICE_TALUK = "Sindhanur"
SERVICE_DISTRICT = "Raichur"
SERVICE_STATE = "Karnataka"
# Sindhanur town centre (same point as frontend/src/config/location.js).
SERVICE_LATITUDE = 15.77
SERVICE_LONGITUDE = 76.76
SERVICE_TIMEZONE = "Asia/Kolkata"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ---------- PostgreSQL ----------
    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str
    db_user: str
    db_password: SecretStr

    # ---------- JWT ----------
    jwt_secret_key: SecretStr
    # Only HS256 is accepted. Configuration must not be able to weaken
    # token security (e.g. by switching to "none").
    jwt_algorithm: Literal["HS256"] = "HS256"
    access_token_expire_minutes: int = Field(default=60, ge=5, le=1440)

    # ---------- Farm assistant (optional) ----------
    # Without a key the app works as before and the assistant says it is unavailable.
    gemini_api_key: SecretStr | None = None
    # Tried in this order.
    gemini_models: list[str] = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]
    # Read an answer aloud, for devices without a Hindi or Kannada voice. A free
    # key allows only about 10 sounds a day for each model (December 2026).
    # The lite model misread an amount in our test, so it comes second.
    gemini_voice_models: list[str] = [
        "gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview",
    ]

    # ---------- App ----------
    environment: Literal["development", "production"] = "development"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    @property
    def is_development(self) -> bool:
        return self.environment == "development"


def _load_settings() -> Settings:
    try:
        loaded = Settings()
    except ValidationError as error:
        # Report only WHICH settings are wrong, never their values.
        problems = ", ".join(
            f"{'.'.join(str(p) for p in e['loc']).upper()} ({e['msg']})"
            for e in error.errors(include_input=False, include_url=False)
        )
        raise RuntimeError(f"Invalid or missing settings in .env: {problems}") from None

    if len(loaded.jwt_secret_key.get_secret_value()) < 32:
        raise RuntimeError(
            "JWT_SECRET_KEY must be at least 32 characters long. "
            "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(32))\""
        )
    return loaded


settings = _load_settings()
