from dataclasses import dataclass
from typing import Any, Callable
from urllib.parse import urlparse

from fastapi import Depends, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import tokens_match
from app.database.connection import get_database
from app.models.collections import Collections
from app.services.firebase_service import FirebaseIdentity, verify_firebase_id_token
from app.services.session_service import serialize_session_state, validate_session

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class AuthContext:
    user: dict[str, Any]
    session: dict[str, Any]
    session_id: str
    role: str
    firebase_identity: FirebaseIdentity


def set_session_headers(response: Response, session: dict[str, Any]) -> None:
    """Attach server-computed session expiration headers for React timer syncing."""
    state = serialize_session_state(session)
    response.headers["X-Session-Expires-At"] = state["expires_at"].isoformat()
    response.headers["X-Session-Remaining-Seconds"] = str(state["seconds_remaining"])


def _origin_from_url(url: str) -> str:
    parsed = urlparse(url)
    if not parsed.scheme or not parsed.netloc:
        return ""
    return f"{parsed.scheme}://{parsed.netloc}".rstrip("/")


def verify_origin_allowed(request: Request) -> None:
    """Reject cross-origin requests from disallowed origins on cookie-setting routes."""
    settings = get_settings()
    allowed_origins = {origin.rstrip("/") for origin in settings.frontend_origins_list}
    allowed_origins.add(_origin_from_url(settings.frontend_base_url))

    origin = request.headers.get("origin")
    if origin:
        if origin.rstrip("/") not in allowed_origins:
            raise ForbiddenError("Request origin is not allowed.")
    else:
        referer = request.headers.get("referer")
        if referer and _origin_from_url(referer) not in allowed_origins:
            raise ForbiddenError("Request referer origin is not allowed.")


def verify_csrf_protection(request: Request) -> None:
    """Validate Origin (when present) and double-submit CSRF header for cookie routes."""
    verify_origin_allowed(request)
    settings = get_settings()
    csrf_cookie = request.cookies.get(settings.csrf_cookie_name)
    csrf_header = request.headers.get("X-CSRF-Token")
    if not csrf_cookie or not csrf_header or not tokens_match(csrf_cookie, csrf_header):
        raise ForbiddenError("Invalid or missing CSRF token.")


async def _authenticate_request(
    request: Request,
    response: Response,
    credentials: HTTPAuthorizationCredentials | None,
    db: AsyncDatabase,
    *,
    touch_activity: bool,
) -> AuthContext:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Firebase authentication token is required.")

    identity = await verify_firebase_id_token(credentials.credentials, check_revoked=True)

    user = await db[Collections.USERS].find_one({"firebase_uid": identity.uid})
    if user is None:
        raise UnauthorizedError(
            "No application session found. Please complete sign-in.",
            errors={"code": "SESSION_MISSING", "reason": "session_not_initialized"},
        )

    if not user.get("is_active", True):
        raise ForbiddenError("Your account has been disabled.")

    settings = get_settings()
    if settings.effective_email_verification_required and not identity.email_verified:
        raise ForbiddenError("Please verify your email address before continuing.")

    # Prefer explicit X-Session-ID header from the active tab so a stale browser cookie
    # from a previous session cannot shadow a freshly established session.
    session_id = request.headers.get("X-Session-ID") or request.cookies.get(settings.session_cookie_name)
    if not session_id:
        raise UnauthorizedError(
            "Session is missing or expired. Please log in again.",
            errors={"code": "SESSION_EXPIRED", "reason": "missing_session"},
        )

    session = await validate_session(
        db,
        session_id=session_id,
        user_id=str(user["_id"]),
        touch_activity=touch_activity,
    )

    set_session_headers(response, session)
    return AuthContext(
        user=user,
        session=session,
        session_id=session_id,
        role=user["role"],
        firebase_identity=identity,
    )


async def get_current_auth(
    request: Request,
    response: Response,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncDatabase = Depends(get_database),
) -> AuthContext:
    """Verify Firebase ID token + active MongoDB session and reset inactivity timer."""
    return await _authenticate_request(request, response, credentials, db, touch_activity=True)


async def get_current_auth_passive(
    request: Request,
    response: Response,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncDatabase = Depends(get_database),
) -> AuthContext:
    """Verify Firebase ID token + active MongoDB session without resetting inactivity timer."""
    return await _authenticate_request(request, response, credentials, db, touch_activity=False)


async def get_current_user(auth: AuthContext = Depends(get_current_auth)) -> dict[str, Any]:
    return auth.user


def require_roles(*allowed_roles: str) -> Callable[..., Any]:
    async def _check_role(auth: AuthContext = Depends(get_current_auth)) -> AuthContext:
        if auth.role not in allowed_roles:
            raise ForbiddenError("You do not have permission to access this resource.")
        return auth

    return _check_role


require_admin = require_roles("admin")
