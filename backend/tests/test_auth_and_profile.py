from collections.abc import Generator
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from bson import ObjectId
from fastapi import APIRouter, Depends
from fastapi.testclient import TestClient
from pydantic import ValidationError
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.core.config import Settings, get_settings
from app.core.dependencies import AuthContext, require_admin
from app.core.exceptions import UnauthorizedError
from app.database.connection import get_database
from app.main import create_app
from app.models.collections import Collections
from app.services import firebase_service
from app.services.firebase_service import FirebaseIdentity


def _ensure_utc(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


def _matches_filter(doc: dict[str, Any], query: dict[str, Any]) -> bool:
    for key, condition in query.items():
        value = doc.get(key)
        if isinstance(condition, dict):
            for op, expected in condition.items():
                if op == "$ne" and value == expected:
                    return False
                if op == "$gt":
                    if value is None:
                        return False
                    lhs = _ensure_utc(value) if isinstance(value, datetime) else value
                    rhs = _ensure_utc(expected) if isinstance(expected, datetime) else expected
                    if not (lhs > rhs):
                        return False
        else:
            if value != condition:
                return False
    return True


def _apply_update(doc: dict[str, Any], update: dict[str, Any]) -> None:
    for key, value in update.get("$set", {}).items():
        doc[key] = deepcopy(value)
    for key, value in update.get("$addToSet", {}).items():
        existing = doc.setdefault(key, [])
        if value not in existing:
            existing.append(value)


@dataclass
class _FakeInsertResult:
    inserted_id: Any


@dataclass
class _FakeUpdateResult:
    modified_count: int


class _FakeCursor:
    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs

    def sort(self, field: str, direction: int = 1) -> "_FakeCursor":
        self._docs.sort(key=lambda d: d.get(field), reverse=(direction < 0))
        return self

    async def to_list(self, length: int | None = None) -> list[dict[str, Any]]:
        if length is None:
            return [deepcopy(d) for d in self._docs]
        return [deepcopy(d) for d in self._docs[:length]]


class InMemoryCollection:
    def __init__(self, unique_fields: tuple[str, ...] = (), sparse_unique: tuple[str, ...] = ()) -> None:
        self.docs: list[dict[str, Any]] = []
        self.unique_fields = unique_fields
        self.sparse_unique = sparse_unique

    def _check_unique(self, candidate: dict[str, Any], exclude_id: Any = None) -> None:
        for field in self.unique_fields:
            value = candidate.get(field)
            if field in self.sparse_unique and value is None:
                continue
            for existing in self.docs:
                if exclude_id is not None and existing.get("_id") == exclude_id:
                    continue
                if existing.get(field) == value:
                    raise DuplicateKeyError(f"Duplicate value for {field}")

    async def insert_one(self, doc: dict[str, Any]) -> _FakeInsertResult:
        stored = deepcopy(doc)
        stored.setdefault("_id", ObjectId())
        self._check_unique(stored)
        self.docs.append(stored)
        return _FakeInsertResult(inserted_id=stored["_id"])

    async def find_one(self, query: dict[str, Any]) -> dict[str, Any] | None:
        for doc in self.docs:
            if _matches_filter(doc, query):
                return deepcopy(doc)
        return None

    def find(self, query: dict[str, Any]) -> _FakeCursor:
        matched = [doc for doc in self.docs if _matches_filter(doc, query)]
        return _FakeCursor(matched)

    async def update_one(self, query: dict[str, Any], update: dict[str, Any]) -> _FakeUpdateResult:
        for doc in self.docs:
            if _matches_filter(doc, query):
                updated = deepcopy(doc)
                _apply_update(updated, update)
                self._check_unique(updated, exclude_id=doc.get("_id"))
                doc.clear()
                doc.update(updated)
                return _FakeUpdateResult(modified_count=1)
        return _FakeUpdateResult(modified_count=0)

    async def update_many(self, query: dict[str, Any], update: dict[str, Any]) -> _FakeUpdateResult:
        modified = 0
        for doc in self.docs:
            if _matches_filter(doc, query):
                _apply_update(doc, update)
                modified += 1
        return _FakeUpdateResult(modified_count=modified)

    async def find_one_and_update(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        return_document: ReturnDocument = ReturnDocument.BEFORE,
    ) -> dict[str, Any] | None:
        for doc in self.docs:
            if _matches_filter(doc, query):
                before = deepcopy(doc)
                _apply_update(doc, update)
                self._check_unique(doc, exclude_id=doc.get("_id"))
                return deepcopy(doc) if return_document == ReturnDocument.AFTER else before
        return None


class InMemoryDatabase:
    def __init__(self) -> None:
        self._collections: dict[str, InMemoryCollection] = {
            Collections.USERS: InMemoryCollection(
                unique_fields=("email", "firebase_uid"),
                sparse_unique=("firebase_uid",),
            ),
            Collections.USER_PROFILES: InMemoryCollection(unique_fields=("user_id",)),
            Collections.AUTH_SESSIONS: InMemoryCollection(unique_fields=("_id",)),
        }

    def __getitem__(self, name: str) -> InMemoryCollection:
        if name not in self._collections:
            self._collections[name] = InMemoryCollection()
        return self._collections[name]


@pytest.fixture
def fake_db() -> InMemoryDatabase:
    return InMemoryDatabase()


@pytest.fixture
def token_map() -> dict[str, FirebaseIdentity]:
    return {}


@pytest.fixture
def auth_client(
    fake_db: InMemoryDatabase,
    token_map: dict[str, FirebaseIdentity],
) -> Generator[TestClient, None, None]:
    async def fake_verify(raw_token: str, *, check_revoked: bool = True) -> FirebaseIdentity:
        if raw_token == "expired-token":
            raise UnauthorizedError(
                "Firebase authentication token has expired.",
                errors={"code": "TOKEN_EXPIRED", "reason": "firebase_token_expired"},
            )
        if raw_token == "revoked-token":
            raise UnauthorizedError(
                "Firebase authentication token has been revoked.",
                errors={"code": "TOKEN_REVOKED", "reason": "firebase_token_revoked"},
            )
        identity = token_map.get(raw_token)
        if identity is None:
            raise UnauthorizedError("Invalid Firebase authentication token.")
        return identity

    app = create_app()
    app.dependency_overrides[get_database] = lambda: fake_db

    admin_router = APIRouter()

    @admin_router.get("/api/v1/_test/admin-only")
    async def admin_only(auth: AuthContext = Depends(require_admin)) -> dict:
        return {"success": True, "role": auth.role}

    app.include_router(admin_router)

    with (
        patch("app.main.connect_to_database", new=AsyncMock(return_value=False)),
        patch("app.main.close_database_connection", new=AsyncMock()),
        patch("app.main.initialize_firebase", return_value=False),
        patch("app.routes.auth.verify_firebase_id_token", side_effect=fake_verify),
        patch("app.core.dependencies.verify_firebase_id_token", side_effect=fake_verify),
        patch("app.routes.auth.revoke_firebase_user_tokens", new=AsyncMock()) as revoke_mock,
        TestClient(app, raise_server_exceptions=False) as client,
    ):
        client._revoke_mock = revoke_mock  # type: ignore[attr-defined]
        yield client


def _auth_headers(token: str, session_id: str | None = None) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {token}"}
    if session_id is not None:
        headers["Cookie"] = f"session_id={session_id}"
    return headers


def _create_session(
    client: TestClient,
    token_map: dict[str, FirebaseIdentity],
    *,
    token: str = "valid-tok-1",
    uid: str = "fb-uid-1",
    email: str = "alex@example.com",
    name: str = "Alex Rivera",
    email_verified: bool = True,
    provider: str = "password",
) -> dict[str, Any]:
    token_map[token] = FirebaseIdentity(
        uid=uid,
        email=email,
        name=name,
        email_verified=email_verified,
        sign_in_provider=provider,
    )
    resp = client.post("/api/v1/auth/session", headers=_auth_headers(token))
    assert resp.status_code == 200
    return resp.json()["data"]


def test_production_enforces_email_verification_and_secure_cookies() -> None:
    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            mongodb_uri="mongodb://localhost:27017",
            jwt_secret_key="x" * 40,
            email_verification_required=False,
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            mongodb_uri="mongodb://localhost:27017",
            jwt_secret_key="x" * 40,
            email_verification_required=True,
            cookie_secure=False,
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="development",
            mongodb_uri="mongodb://localhost:27017",
            jwt_secret_key="x" * 40,
            cookie_samesite="none",
            cookie_secure=False,
        )


def test_firebase_admin_initialization_missing_and_valid(tmp_path) -> None:
    fake_cred_path = tmp_path / "service-account.json"
    fake_cred_path.write_text("{}", encoding="utf-8")

    with patch("app.services.firebase_service.firebase_admin._apps", {}):
        with patch.dict("os.environ", {"FIREBASE_CREDENTIALS_PATH": ""}, clear=False):
            get_settings.cache_clear()
            assert firebase_service.initialize_firebase() is False

        with patch.dict(
            "os.environ",
            {
                "FIREBASE_CREDENTIALS_PATH": str(fake_cred_path),
                "FIREBASE_PROJECT_ID": "test-project",
            },
            clear=False,
        ):
            get_settings.cache_clear()
            with (
                patch("app.services.firebase_service.credentials.Certificate", return_value=MagicMock()),
                patch("app.services.firebase_service.firebase_admin.initialize_app") as init_app,
            ):
                assert firebase_service.initialize_firebase() is True
                init_app.assert_called_once()


@pytest.mark.asyncio
async def test_firebase_verify_token_errors_and_success() -> None:
    from firebase_admin import auth as fb_auth

    with (
        patch("app.services.firebase_service.initialize_firebase", return_value=True),
        patch.dict("os.environ", {"FIREBASE_PROJECT_ID": "proj-1"}, clear=False),
    ):
        get_settings.cache_clear()

        with patch(
            "app.services.firebase_service.firebase_auth.verify_id_token",
            return_value={
                "uid": "u123",
                "aud": "proj-1",
                "email": "USER@Example.com",
                "email_verified": True,
                "name": "Test User",
                "firebase": {"sign_in_provider": "google.com"},
            },
        ):
            identity = await firebase_service.verify_firebase_id_token("good-token")
            assert identity.uid == "u123"
            assert identity.email == "user@example.com"
            assert identity.email_verified is True
            assert identity.sign_in_provider == "google.com"

        with patch(
            "app.services.firebase_service.firebase_auth.verify_id_token",
            side_effect=fb_auth.ExpiredIdTokenError("expired", cause=None),
        ):
            with pytest.raises(UnauthorizedError) as exc:
                await firebase_service.verify_firebase_id_token("old-token")
            assert exc.value.errors["code"] == "TOKEN_EXPIRED"

        with patch(
            "app.services.firebase_service.firebase_auth.verify_id_token",
            side_effect=fb_auth.InvalidIdTokenError("invalid"),
        ):
            with pytest.raises(UnauthorizedError):
                await firebase_service.verify_firebase_id_token("bad-token")

        with patch(
            "app.services.firebase_service.firebase_auth.verify_id_token",
            return_value={"uid": "u1", "aud": "wrong-project", "email": "a@b.com", "email_verified": True},
        ):
            with pytest.raises(UnauthorizedError):
                await firebase_service.verify_firebase_id_token("wrong-aud")


def test_firebase_session_creation_cookie_and_profile_mapping(
    auth_client: TestClient,
    fake_db: InMemoryDatabase,
    token_map: dict[str, FirebaseIdentity],
) -> None:
    token_map["fb-new"] = FirebaseIdentity(
        uid="uid-new",
        email="sam@example.com",
        name="Sam Taylor",
        email_verified=True,
        sign_in_provider="google.com",
    )
    resp = auth_client.post("/api/v1/auth/session", headers=_auth_headers("fb-new"))
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["user"]["firebase_uid"] == "uid-new"
    assert data["user"]["role"] == "user"
    assert data["user"]["auth_providers"] == ["google.com"]
    assert "X-Session-Expires-At" in resp.headers
    assert "X-Session-Remaining-Seconds" in resp.headers

    set_cookie_headers = resp.headers.get_list("set-cookie")
    session_cookie = next(h for h in set_cookie_headers if h.startswith("session_id="))
    assert "HttpOnly" in session_cookie
    assert "samesite=lax" in session_cookie.lower()
    assert "Path=/api/v1" in session_cookie

    # Profile is auto-created in MongoDB.
    assert len(fake_db[Collections.USER_PROFILES].docs) == 1
    assert fake_db[Collections.USER_PROFILES].docs[0]["email"] == "sam@example.com"

    # GET /auth/me returns mapped user.
    me = auth_client.get("/api/v1/auth/me", headers=_auth_headers("fb-new"))
    assert me.status_code == 200
    assert me.json()["data"]["firebase_uid"] == "uid-new"

    # Disallowed origin is rejected.
    bad_origin = auth_client.post(
        "/api/v1/auth/session",
        headers={**_auth_headers("fb-new"), "Origin": "https://evil.example"},
    )
    assert bad_origin.status_code == 403


def test_invalid_expired_and_revoked_tokens_rejected(auth_client: TestClient) -> None:
    assert auth_client.post("/api/v1/auth/session").status_code == 401
    assert auth_client.post("/api/v1/auth/session", headers=_auth_headers("unknown")).status_code == 401

    expired = auth_client.post("/api/v1/auth/session", headers=_auth_headers("expired-token"))
    assert expired.status_code == 401
    assert expired.json()["errors"]["code"] == "TOKEN_EXPIRED"

    revoked = auth_client.post("/api/v1/auth/session", headers=_auth_headers("revoked-token"))
    assert revoked.status_code == 401
    assert revoked.json()["errors"]["code"] == "TOKEN_REVOKED"


def test_email_verification_required_and_account_linking(
    auth_client: TestClient,
    fake_db: InMemoryDatabase,
    token_map: dict[str, FirebaseIdentity],
    monkeypatch,
) -> None:
    # Seed an existing pre-Firebase user with the same email.
    now = datetime.now(timezone.utc)
    fake_db[Collections.USERS].docs.append(
        {
            "_id": ObjectId(),
            "name": "Existing User",
            "email": "existing@example.com",
            "role": "user",
            "auth_providers": ["password"],
            "email_verified": False,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
    )

    # Unverified Firebase user cannot link to existing account.
    token_map["unverified"] = FirebaseIdentity(
        uid="fb-unverified",
        email="existing@example.com",
        name="Existing User",
        email_verified=False,
        sign_in_provider="password",
    )
    blocked_link = auth_client.post("/api/v1/auth/session", headers=_auth_headers("unverified"))
    assert blocked_link.status_code == 403

    # Verified Firebase user safely links to existing MongoDB account.
    token_map["verified"] = FirebaseIdentity(
        uid="fb-verified",
        email="existing@example.com",
        name="Existing User",
        email_verified=True,
        sign_in_provider="google.com",
    )
    linked = auth_client.post("/api/v1/auth/session", headers=_auth_headers("verified"))
    assert linked.status_code == 200
    assert linked.json()["data"]["user"]["firebase_uid"] == "fb-verified"
    assert set(linked.json()["data"]["user"]["auth_providers"]) == {"password", "google.com"}

    # Different Firebase UID cannot hijack the same linked email.
    token_map["hijack"] = FirebaseIdentity(
        uid="fb-other",
        email="existing@example.com",
        name="Other",
        email_verified=True,
        sign_in_provider="google.com",
    )
    assert auth_client.post("/api/v1/auth/session", headers=_auth_headers("hijack")).status_code == 409

    # When EMAIL_VERIFICATION_REQUIRED is true, unverified new accounts are blocked.
    monkeypatch.setenv("EMAIL_VERIFICATION_REQUIRED", "true")
    get_settings.cache_clear()
    token_map["new-unverified"] = FirebaseIdentity(
        uid="fb-new-unv",
        email="unv@example.com",
        name="New Unverified",
        email_verified=False,
        sign_in_provider="password",
    )
    assert auth_client.post("/api/v1/auth/session", headers=_auth_headers("new-unverified")).status_code == 403


def test_inactivity_timeout_warning_polling_and_continue(
    auth_client: TestClient,
    fake_db: InMemoryDatabase,
    token_map: dict[str, FirebaseIdentity],
) -> None:
    data = _create_session(auth_client, token_map, token="idle-tok", uid="idle-uid", email="idle@example.com")
    session_doc = fake_db[Collections.AUTH_SESSIONS].docs[0]
    sid = data["session"]["session_id"]

    soon = datetime.now(timezone.utc) + timedelta(seconds=45)
    session_doc["expires_at"] = soon
    session_doc["last_activity_at"] = soon - timedelta(minutes=15)

    # Passive polling reports warning_active=True and does NOT reset expires_at.
    poll = auth_client.get("/api/v1/sessions/current", headers=_auth_headers("idle-tok", sid))
    assert poll.status_code == 200
    assert poll.json()["data"]["warning_active"] is True
    assert _ensure_utc(session_doc["expires_at"]) == _ensure_utc(soon)

    # Explicit continue resets the 15-minute window.
    cont = auth_client.post("/api/v1/sessions/continue", headers=_auth_headers("idle-tok", sid))
    assert cont.status_code == 200
    assert cont.json()["data"]["warning_active"] is False
    assert cont.json()["data"]["seconds_remaining"] > 800

    # Expired session blocks protected APIs with SESSION_EXPIRED / inactivity_timeout.
    session_doc["expires_at"] = datetime.now(timezone.utc) - timedelta(seconds=5)
    expired_profile = auth_client.get("/api/v1/profile", headers=_auth_headers("idle-tok", sid))
    assert expired_profile.status_code == 401
    assert expired_profile.json()["errors"]["code"] == "SESSION_EXPIRED"
    assert expired_profile.json()["errors"]["reason"] == "inactivity_timeout"


def test_logout_and_logout_all_revoke_sessions_and_firebase_tokens(
    auth_client: TestClient,
    token_map: dict[str, FirebaseIdentity],
) -> None:
    s1 = _create_session(auth_client, token_map, token="m-tok", uid="m-uid", email="m@example.com")
    s2 = _create_session(auth_client, token_map, token="m-tok", uid="m-uid", email="m@example.com")
    s3 = _create_session(auth_client, token_map, token="m-tok", uid="m-uid", email="m@example.com")

    sid1 = s1["session"]["session_id"]
    sid2 = s2["session"]["session_id"]
    sid3 = s3["session"]["session_id"]
    # Simulate 3 distinct browser sessions by clearing the shared TestClient jar.
    auth_client.cookies.clear()

    assert len(auth_client.get("/api/v1/sessions", headers=_auth_headers("m-tok", sid1)).json()["data"]) == 3

    # Logout s1.
    assert auth_client.post("/api/v1/auth/logout", headers=_auth_headers("m-tok", sid1)).status_code == 200
    assert auth_client.get("/api/v1/profile", headers=_auth_headers("m-tok", sid1)).status_code == 401
    assert auth_client.get("/api/v1/profile", headers=_auth_headers("m-tok", sid2)).status_code == 200

    # Logout all except current s2 (does not revoke Firebase refresh tokens).
    lo_others = auth_client.post(
        "/api/v1/auth/logout-all",
        json={"keep_current": True},
        headers=_auth_headers("m-tok", sid2),
    )
    assert lo_others.status_code == 200
    assert lo_others.json()["data"]["revoked_sessions"] == 1
    assert auth_client.get("/api/v1/profile", headers=_auth_headers("m-tok", sid3)).status_code == 401
    auth_client._revoke_mock.assert_not_awaited()  # type: ignore[attr-defined]

    # Full logout-all revokes s2 and calls Firebase token revocation.
    assert auth_client.post("/api/v1/auth/logout-all", headers=_auth_headers("m-tok", sid2)).status_code == 200
    assert auth_client.get("/api/v1/profile", headers=_auth_headers("m-tok", sid2)).status_code == 401
    auth_client._revoke_mock.assert_awaited_once_with("m-uid")  # type: ignore[attr-defined]


def test_profile_update_and_role_based_authorization(
    auth_client: TestClient,
    fake_db: InMemoryDatabase,
    token_map: dict[str, FirebaseIdentity],
) -> None:
    session = _create_session(auth_client, token_map, token="p-tok", uid="p-uid", email="prof@example.com")
    sid = session["session"]["session_id"]
    headers = _auth_headers("p-tok", sid)

    updated = auth_client.put(
        "/api/v1/profile",
        json={
            "name": "Prof Updated",
            "education": [{"institution": "State University", "degree": "B.Tech", "start_year": 2021, "end_year": 2025}],
            "experience": [{"company": "Acme Labs", "title": "Intern", "is_current": True}],
            "skills": ["Python", "python", " FastAPI "],
            "career_interests": ["Backend Engineer", "backend engineer"],
        },
        headers=headers,
    )
    assert updated.status_code == 200
    body = updated.json()["data"]
    assert body["name"] == "Prof Updated"
    assert body["email"] == "prof@example.com"
    assert body["skills"] == ["Python", "FastAPI"]
    assert body["career_interests"] == ["Backend Engineer"]

    # RBAC checks.
    assert auth_client.get("/api/v1/_test/admin-only").status_code == 401
    assert auth_client.get("/api/v1/_test/admin-only", headers=headers).status_code == 403

    fake_db[Collections.USERS].docs[0]["role"] = "admin"
    assert auth_client.get("/api/v1/_test/admin-only", headers=headers).status_code == 200


def test_legacy_oauth_and_password_endpoints_removed(auth_client: TestClient) -> None:
    for path in (
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/google",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/api/v1/auth/verify-email",
        "/api/v1/auth/refresh",
    ):
        assert auth_client.post(path, json={}).status_code == 404


def test_valid_session_header_not_shadowed_by_stale_cookie(
    auth_client: TestClient,
    token_map: dict[str, FirebaseIdentity],
) -> None:
    session = _create_session(
        auth_client,
        token_map,
        token="stale-cookie-tok",
        uid="stale-cookie-uid",
        email="stale@example.com",
    )
    valid_sid = session["session"]["session_id"]

    # Simulate a browser carrying an old/revoked session_id cookie alongside a fresh X-Session-ID.
    headers = {
        "Authorization": "Bearer stale-cookie-tok",
        "X-Session-ID": valid_sid,
        "Cookie": "session_id=revoked_or_expired_cookie",
    }
    me = auth_client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["data"]["email"] == "stale@example.com"

    # When only the stale cookie is sent (no valid X-Session-ID), access is still rejected.
    only_stale = auth_client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer stale-cookie-tok", "Cookie": "session_id=revoked_or_expired_cookie"},
    )
    assert only_stale.status_code == 401
    assert only_stale.json()["errors"]["code"] == "SESSION_REVOKED"


@pytest.mark.asyncio
async def test_firebase_certificate_fetch_error_returns_503() -> None:
    from app.core.exceptions import ServiceUnavailableError

    with (
        patch.object(firebase_service, "initialize_firebase", return_value=True),
        patch.object(
            firebase_service.firebase_auth,
            "verify_id_token",
            side_effect=firebase_service.firebase_auth.CertificateFetchError("upstream timeout", None),
        ),
    ):
        with pytest.raises(ServiceUnavailableError):
            await firebase_service.verify_firebase_id_token("some-token")
