from datetime import timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import APIRouter
from pydantic import BaseModel, ValidationError

from app.core.config import Settings, get_settings
from app.core.exceptions import NotFoundError, UnauthorizedError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.database.indexes import ensure_indexes
from app.models.collections import Collections


def test_frontend_origins_parsing() -> None:
    settings = Settings(
        app_env="test",
        mongodb_uri="mongodb://localhost:27017",
        jwt_secret_key="a" * 32,
        frontend_origins="http://localhost:3000, https://app.example.com ,",
    )
    assert settings.frontend_origins_list == [
        "http://localhost:3000",
        "https://app.example.com",
    ]


def test_production_rejects_placeholder_secret() -> None:
    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            mongodb_uri="mongodb://localhost:27017",
            jwt_secret_key="replace-with-a-secure-random-secret-at-least-32-chars",
        )


def test_production_rejects_debug_mode() -> None:
    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            debug=True,
            mongodb_uri="mongodb://localhost:27017",
            jwt_secret_key="x" * 40,
        )


def test_password_hashing_and_verification() -> None:
    hashed = hash_password("StrongPass!123")
    assert hashed != "StrongPass!123"
    assert verify_password("StrongPass!123", hashed) is True
    assert verify_password("WrongPass!123", hashed) is False
    assert verify_password("StrongPass!123", "not-a-valid-hash") is False


def test_password_rejects_over_72_utf8_bytes() -> None:
    too_long = "a" * 73
    with pytest.raises(ValueError):
        hash_password(too_long)
    assert verify_password(too_long, hash_password("valid")) is False


def test_jwt_access_and_refresh_tokens() -> None:
    access = create_access_token(subject="user-1", role="user")
    decoded = decode_token(access, expected_type="access")
    assert decoded["sub"] == "user-1"
    assert decoded["role"] == "user"
    assert decoded["type"] == "access"

    refresh = create_refresh_token(subject="user-1", role="user")
    with pytest.raises(UnauthorizedError):
        decode_token(refresh, expected_type="access")

    decoded_refresh = decode_token(refresh, expected_type="refresh")
    assert decoded_refresh["type"] == "refresh"


def test_expired_jwt_is_rejected() -> None:
    expired = create_access_token(subject="user-1", role="user", expires_delta=timedelta(seconds=-1))
    with pytest.raises(UnauthorizedError):
        decode_token(expired)


def test_health_endpoint_when_database_disconnected(client) -> None:
    with patch("app.routes.health.ping_database", new=AsyncMock(return_value=False)):
        response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert "X-Request-ID" in response.headers
    body = response.json()
    assert body["success"] is True
    assert body["data"]["status"] == "ok"
    assert body["data"]["database"] == "disconnected"


def test_readiness_endpoint_status_codes(client) -> None:
    with patch("app.routes.health.ping_database", new=AsyncMock(return_value=True)):
        ready_resp = client.get("/api/v1/health/ready")
    assert ready_resp.status_code == 200
    assert ready_resp.json()["data"]["status"] == "ready"

    with patch("app.routes.health.ping_database", new=AsyncMock(return_value=False)):
        not_ready_resp = client.get("/api/v1/health/ready")
    assert not_ready_resp.status_code == 503
    assert not_ready_resp.json()["success"] is False
    assert not_ready_resp.json()["errors"]["database"] == "disconnected"


def test_cors_header_for_allowed_origin(client) -> None:
    settings = get_settings()
    allowed = settings.frontend_origins_list[0]
    with patch("app.routes.health.ping_database", new=AsyncMock(return_value=False)):
        response = client.get("/api/v1/health", headers={"Origin": allowed})
    assert response.headers.get("access-control-allow-origin") == allowed


def test_error_handlers_return_uniform_envelope(client) -> None:
    not_found = client.get("/api/v1/does-not-exist")
    assert not_found.status_code == 404
    assert not_found.json()["success"] is False
    assert "message" in not_found.json()

    probe_router = APIRouter()

    class SamplePayload(BaseModel):
        count: int

    @probe_router.post("/_probe/validate")
    async def validate_probe(payload: SamplePayload) -> dict:
        return {"count": payload.count}

    @probe_router.get("/_probe/app-error")
    async def app_error_probe() -> None:
        raise NotFoundError("Sample resource missing.")

    @probe_router.get("/_probe/crash")
    async def crash_probe() -> None:
        raise RuntimeError("sensitive internal detail")

    client.app.include_router(probe_router)

    validation_resp = client.post("/_probe/validate", json={"count": "invalid"})
    assert validation_resp.status_code == 422
    assert validation_resp.json()["success"] is False
    assert validation_resp.json()["errors"][0]["field"] == "count"

    app_error_resp = client.get("/_probe/app-error")
    assert app_error_resp.status_code == 404
    assert app_error_resp.json() == {"success": False, "message": "Sample resource missing."}

    crash_resp = client.get("/_probe/crash")
    assert crash_resp.status_code == 500
    assert crash_resp.json()["success"] is False
    assert "sensitive internal detail" not in crash_resp.text


@pytest.mark.asyncio
async def test_ensure_indexes_touches_all_collections() -> None:
    collections_seen: dict[str, MagicMock] = {}

    def get_collection(name: str) -> MagicMock:
        if name not in collections_seen:
            coll = MagicMock()
            coll.create_index = AsyncMock()
            collections_seen[name] = coll
        return collections_seen[name]

    fake_db = MagicMock()
    fake_db.__getitem__.side_effect = get_collection

    await ensure_indexes(fake_db)

    expected = {
        Collections.USERS,
        Collections.USER_PROFILES,
        Collections.RESUMES,
        Collections.JOB_ROLES,
        Collections.SKILLS,
        Collections.SKILL_ASSESSMENTS,
        Collections.SKILL_GAP_ANALYSES,
        Collections.LEARNING_ROADMAPS,
        Collections.COURSES,
        Collections.PROGRESS_RECORDS,
        Collections.ANALYSIS_HISTORY,
        Collections.ADMIN_LOGS,
        Collections.AUTH_SESSIONS,
        Collections.AUTH_TOKENS,
    }
    assert set(collections_seen.keys()) == expected
    for coll in collections_seen.values():
        assert coll.create_index.await_count >= 1
