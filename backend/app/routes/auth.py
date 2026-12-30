from fastapi import APIRouter, Depends, Request, Response
from fastapi.security import HTTPAuthorizationCredentials
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.dependencies import (
    AuthContext,
    bearer_scheme,
    get_current_auth_passive,
    set_session_headers,
    verify_origin_allowed,
)
from app.core.exceptions import UnauthorizedError
from app.core.security import generate_opaque_token
from app.database.connection import get_database
from app.schemas.auth import (
    FirebaseSessionRequest,
    FirebaseSessionResponse,
    LogoutAllRequest,
    UserSummary,
)
from app.schemas.common import ApiResponse, success_response
from app.services.auth_service import establish_firebase_session, serialize_user
from app.services.firebase_service import revoke_firebase_user_tokens, verify_firebase_id_token
from app.services.session_service import revoke_all_user_sessions, revoke_session

router = APIRouter(prefix="/auth", tags=["Authentication"])
SESSION_COOKIE_PATH = "/api/v1"


def _set_session_cookies(response: Response, session_id: str, csrf_token: str) -> None:
    settings = get_settings()
    max_age = settings.refresh_token_expire_days * 86400
    secure = settings.effective_cookie_secure

    response.set_cookie(
        key=settings.session_cookie_name,
        value=session_id,
        httponly=True,
        secure=secure,
        samesite=settings.cookie_samesite,
        path=SESSION_COOKIE_PATH,
        max_age=max_age,
    )
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=csrf_token,
        httponly=False,
        secure=secure,
        samesite=settings.cookie_samesite,
        path="/",
        max_age=max_age,
    )


def _clear_session_cookies(response: Response) -> None:
    settings = get_settings()
    secure = settings.effective_cookie_secure
    response.delete_cookie(
        key=settings.session_cookie_name,
        path=SESSION_COOKIE_PATH,
        secure=secure,
        samesite=settings.cookie_samesite,
    )
    response.delete_cookie(
        key=settings.csrf_cookie_name,
        path="/",
        secure=secure,
        samesite=settings.cookie_samesite,
    )


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.post(
    "/session",
    response_model=ApiResponse[FirebaseSessionResponse],
    summary="Exchange a verified Firebase ID token for a backend session",
)
async def create_session_from_firebase(
    request: Request,
    response: Response,
    payload: FirebaseSessionRequest | None = None,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    verify_origin_allowed(request)
    raw_token = None
    if credentials is not None and credentials.scheme.lower() == "bearer":
        raw_token = credentials.credentials
    elif payload and payload.id_token:
        raw_token = payload.id_token

    if not raw_token:
        raise UnauthorizedError("Firebase ID token is required.")

    identity = await verify_firebase_id_token(raw_token, check_revoked=True)
    user_summary, session_state = await establish_firebase_session(
        db,
        identity=identity,
        user_agent=request.headers.get("user-agent"),
        ip_address=_client_ip(request),
    )

    csrf_token = generate_opaque_token(24)
    _set_session_cookies(response, session_state["session_id"], csrf_token)
    response.headers["X-Session-Expires-At"] = session_state["expires_at"].isoformat()
    response.headers["X-Session-Remaining-Seconds"] = str(session_state["seconds_remaining"])

    data = FirebaseSessionResponse(
        csrf_token=csrf_token,
        user=user_summary,
        session=session_state,
    )
    return success_response(data=data.model_dump(mode="json"), message="Session established.")


@router.get(
    "/me",
    response_model=ApiResponse[UserSummary],
    summary="Get the currently authenticated user without resetting inactivity timer",
)
async def get_me(
    response: Response,
    auth: AuthContext = Depends(get_current_auth_passive),
) -> dict:
    set_session_headers(response, auth.session)
    return success_response(data=serialize_user(auth.user), message="User retrieved.")


@router.post("/logout", response_model=ApiResponse[None], summary="Logout current session")
async def logout(
    response: Response,
    auth: AuthContext = Depends(get_current_auth_passive),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await revoke_session(
        db,
        session_id=auth.session_id,
        reason="logout",
        user_id=str(auth.user["_id"]),
    )
    _clear_session_cookies(response)
    return success_response(message="Logged out successfully.")


@router.post("/logout-all", response_model=ApiResponse[dict], summary="Logout from all devices")
async def logout_all(
    response: Response,
    payload: LogoutAllRequest | None = None,
    auth: AuthContext = Depends(get_current_auth_passive),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    keep_current = payload.keep_current if payload else False
    revoked_count = await revoke_all_user_sessions(
        db,
        user_id=str(auth.user["_id"]),
        reason="logout_all",
        exclude_session_id=auth.session_id if keep_current else None,
    )
    if not keep_current:
        await revoke_firebase_user_tokens(auth.firebase_identity.uid)
        _clear_session_cookies(response)
    return success_response(
        data={"revoked_sessions": revoked_count},
        message="Logged out from all other devices." if keep_current else "Logged out from all devices.",
    )
