from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]
PLACEHOLDER_SECRETS = {
    "replace-with-a-secure-random-secret-at-least-32-chars",
    "change-this-to-a-long-random-secret-key",
    "secret",
}


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "AI Skill Gap Analyzer API"
    app_version: str = "0.1.0"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"

    # Kept as a comma-separated string so .env values do not require JSON formatting.
    frontend_origins: str = (
        "http://localhost:3000,http://localhost:5173,"
        "https://ai-skill-gap-analyzer-1-94b3.onrender.com"
    )

    mongodb_uri: str = Field(..., min_length=1)
    mongodb_db_name: str = Field(default="skill_gap_analyzer", min_length=1)
    mongodb_connect_timeout_ms: int = Field(default=5000, gt=0)
    mongodb_server_selection_timeout_ms: int = Field(default=5000, gt=0)

    jwt_secret_key: str = Field(..., min_length=16)
    jwt_algorithm: Literal["HS256", "HS384", "HS512"] = "HS256"
    access_token_expire_minutes: int = Field(default=15, gt=0)
    refresh_token_expire_days: int = Field(default=7, gt=0)

    session_cookie_name: str = "session_id"
    refresh_cookie_name: str = "refresh_token"
    csrf_cookie_name: str = "csrf_token"
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    cookie_secure: bool | None = None

    frontend_base_url: str = "http://localhost:5173"

    # Firebase Admin SDK (server-side ID token verification — separate from Gmail & Gemini)
    firebase_project_id: str = ""
    firebase_credentials_path: str = ""

    # Gmail API OAuth 2.0 (transactional emails only — separate from Firebase & Gemini)
    gmail_api_enabled: bool = False
    gmail_client_id: str = ""
    gmail_client_secret: str = ""
    gmail_refresh_token: str = ""
    gmail_sender_email: str = ""

    # Email verification policy (verification emails are sent by Firebase Authentication)
    email_verification_required: bool = False
    email_verification_expire_hours: int = Field(default=24, gt=0)
    password_reset_expire_minutes: int = Field(default=30, gt=0)

    # Session inactivity timeout (enforced server-side)
    session_inactivity_timeout_minutes: int = Field(default=15, gt=0)
    session_warning_before_seconds: int = Field(default=60, ge=0)

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    upload_dir: str = "uploads"
    max_upload_size_mb: int = Field(default=5, gt=0, le=50)

    spacy_model: str = "en_core_web_sm"
    embedding_model: str = "all-MiniLM-L6-v2"

    @model_validator(mode="after")
    def validate_security_settings(self) -> "Settings":
        if self.cookie_samesite == "none" and not self.effective_cookie_secure:
            raise ValueError("COOKIE_SECURE must be true when COOKIE_SAMESITE is 'none'.")
        if self.session_warning_before_seconds >= self.session_inactivity_timeout_minutes * 60:
            raise ValueError(
                "SESSION_WARNING_BEFORE_SECONDS must be smaller than the inactivity timeout."
            )
        if self.app_env == "production":
            if self.jwt_secret_key in PLACEHOLDER_SECRETS or len(self.jwt_secret_key) < 32:
                raise ValueError(
                    "JWT_SECRET_KEY must be a non-placeholder secret of at least 32 characters in production."
                )
            if self.debug:
                raise ValueError("DEBUG must be false in production.")
            if not self.email_verification_required:
                raise ValueError("EMAIL_VERIFICATION_REQUIRED must be true in production.")
            if self.cookie_secure is False:
                raise ValueError("COOKIE_SECURE must be true in production.")
        return self

    @property
    def effective_cookie_secure(self) -> bool:
        if self.cookie_secure is not None:
            return self.cookie_secure
        return self.app_env == "production"

    @property
    def effective_email_verification_required(self) -> bool:
        return True if self.app_env == "production" else self.email_verification_required

    @property
    def firebase_credentials_file(self) -> Path | None:
        if not self.firebase_credentials_path.strip():
            return None
        path = Path(self.firebase_credentials_path.strip())
        return path if path.is_absolute() else BASE_DIR / path

    @property
    def gmail_is_configured(self) -> bool:
        return bool(
            self.gmail_api_enabled
            and self.gmail_client_id
            and self.gmail_client_secret
            and self.gmail_refresh_token
            and self.gmail_sender_email
        )

    @property
    def frontend_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def upload_path(self) -> Path:
        path = Path(self.upload_dir)
        return path if path.is_absolute() else BASE_DIR / path


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings (tests may call get_settings.cache_clear())."""
    return Settings()
