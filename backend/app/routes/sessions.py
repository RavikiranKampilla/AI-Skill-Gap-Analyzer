from fastapi import APIRouter, Depends, Response
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import (
    AuthContext,
    get_current_auth,
    get_current_auth_passive,
    set_session_headers,
)
from app.database.connection import get_database
from app.schemas.auth import SessionState
from app.schemas.common import ApiResponse, success_response
from app.services.session_service import (
    list_active_sessions,
    revoke_session_for_user,
    serialize_session_state,
)

router = APIRouter(prefix="/sessions", tags=["Sessions"])


@router.get(
    "/current",
    response_model=ApiResponse[SessionState],
    summary="Check current session status (does not reset inactivity timer)",
)
async def get_current_session_status(
    auth: AuthContext = Depends(get_current_auth_passive),
) -> dict:
    state = serialize_session_state(auth.session, current_session_id=auth.session_id)
    return success_response(data=state, message="Session status retrieved.")


@router.post(
    "/continue",
    response_model=ApiResponse[SessionState],
    summary="Continue session and reset inactivity timer",
)
async def continue_session(
    response: Response,
    auth: AuthContext = Depends(get_current_auth),
) -> dict:
    set_session_headers(response, auth.session)
    state = serialize_session_state(auth.session, current_session_id=auth.session_id)
    return success_response(data=state, message="Session extended.")


@router.get("", response_model=ApiResponse[list[SessionState]], summary="List active sessions")
async def get_active_sessions(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    sessions = await list_active_sessions(
        db,
        user_id=str(auth.user["_id"]),
        current_session_id=auth.session_id,
    )
    return success_response(data=sessions, message="Active sessions retrieved.")


@router.delete("/{session_id}", response_model=ApiResponse[None], summary="Revoke a specific session")
async def delete_session(
    session_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await revoke_session_for_user(db, session_id=session_id, user_id=str(auth.user["_id"]))
    return success_response(message="Session revoked.")
