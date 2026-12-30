import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.exceptions import NotFoundError, UnauthorizedError
from app.models.collections import Collections


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


def serialize_session_state(
    session: dict[str, Any],
    *,
    now: datetime | None = None,
    current_session_id: str | None = None,
) -> dict[str, Any]:
    """Build a frontend-friendly session status summary."""
    settings = get_settings()
    current_time = now or _utc_now()
    expires_at = _ensure_utc(session["expires_at"])
    seconds_remaining = max(0, int((expires_at - current_time).total_seconds()))
    warning_threshold = settings.session_warning_before_seconds
    session_id = str(session["_id"])

    return {
        "session_id": session_id,
        "created_at": _ensure_utc(session["created_at"]),
        "last_activity_at": _ensure_utc(session["last_activity_at"]),
        "expires_at": expires_at,
        "seconds_remaining": seconds_remaining,
        "warning_active": 0 < seconds_remaining <= warning_threshold,
        "warning_threshold_seconds": warning_threshold,
        "inactivity_timeout_seconds": settings.session_inactivity_timeout_minutes * 60,
        "user_agent": session.get("user_agent"),
        "ip_address": session.get("ip_address"),
        "is_current": current_session_id is None or session_id == current_session_id,
    }


def _session_expired_error(reason: str) -> UnauthorizedError:
    message = (
        "Session expired due to inactivity. Please log in again."
        if reason == "inactivity_timeout"
        else "Session has expired. Please log in again."
    )
    return UnauthorizedError(
        message=message,
        errors={"code": "SESSION_EXPIRED", "reason": reason},
    )


def _session_revoked_error() -> UnauthorizedError:
    return UnauthorizedError(
        message="Session is no longer active. Please log in again.",
        errors={"code": "SESSION_REVOKED", "reason": "revoked"},
    )


async def create_firebase_session(
    db: AsyncDatabase,
    *,
    user_id: str,
    firebase_uid: str,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> dict[str, Any]:
    """Create a MongoDB session record enforcing the 15-minute inactivity timeout."""
    settings = get_settings()
    now = _utc_now()
    session_id = uuid.uuid4().hex
    inactivity_expires_at = now + timedelta(minutes=settings.session_inactivity_timeout_minutes)
    absolute_expires_at = now + timedelta(days=settings.refresh_token_expire_days)

    session_doc: dict[str, Any] = {
        "_id": session_id,
        "user_id": user_id,
        "firebase_uid": firebase_uid,
        "created_at": now,
        "last_activity_at": now,
        "expires_at": inactivity_expires_at,
        "absolute_expires_at": absolute_expires_at,
        "revoked_at": None,
        "revoke_reason": None,
        "user_agent": (user_agent or "")[:300] or None,
        "ip_address": ip_address,
    }
    await db[Collections.AUTH_SESSIONS].insert_one(session_doc)
    return session_doc


async def validate_session(
    db: AsyncDatabase,
    *,
    session_id: str,
    user_id: str,
    touch_activity: bool = True,
) -> dict[str, Any]:
    """Validate that a session is active and within its inactivity timeout.

    When touch_activity is False (e.g., passive warning polling), last_activity_at
    is intentionally left unchanged so background polling cannot keep an idle
    session alive.
    """
    settings = get_settings()
    sessions = db[Collections.AUTH_SESSIONS]
    session = await sessions.find_one({"_id": session_id, "user_id": user_id})

    if session is None or session.get("revoked_at") is not None:
        raise _session_revoked_error()

    now = _utc_now()
    expires_at = _ensure_utc(session["expires_at"])
    absolute_expires_at = _ensure_utc(session["absolute_expires_at"])

    if now >= expires_at:
        await revoke_session(db, session_id=session_id, reason="inactivity_timeout")
        raise _session_expired_error("inactivity_timeout")

    if now >= absolute_expires_at:
        await revoke_session(db, session_id=session_id, reason="absolute_timeout")
        raise _session_expired_error("absolute_timeout")

    if not touch_activity:
        return session

    new_expires_at = min(
        now + timedelta(minutes=settings.session_inactivity_timeout_minutes),
        absolute_expires_at,
    )
    updated = await sessions.find_one_and_update(
        {"_id": session_id, "user_id": user_id, "revoked_at": None},
        {"$set": {"last_activity_at": now, "expires_at": new_expires_at}},
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise _session_revoked_error()
    return updated


async def revoke_session(
    db: AsyncDatabase,
    *,
    session_id: str,
    reason: str = "logout",
    user_id: str | None = None,
) -> bool:
    query: dict[str, Any] = {"_id": session_id, "revoked_at": None}
    if user_id is not None:
        query["user_id"] = user_id
    result = await db[Collections.AUTH_SESSIONS].update_one(
        query,
        {"$set": {"revoked_at": _utc_now(), "revoke_reason": reason}},
    )
    return result.modified_count > 0


async def revoke_session_for_user(
    db: AsyncDatabase,
    *,
    session_id: str,
    user_id: str,
) -> None:
    existing = await db[Collections.AUTH_SESSIONS].find_one({"_id": session_id, "user_id": user_id})
    if existing is None:
        raise NotFoundError("Session not found.")
    if existing.get("revoked_at") is None:
        await revoke_session(db, session_id=session_id, reason="revoked_by_user", user_id=user_id)


async def revoke_all_user_sessions(
    db: AsyncDatabase,
    *,
    user_id: str,
    reason: str = "logout_all",
    exclude_session_id: str | None = None,
) -> int:
    query: dict[str, Any] = {"user_id": user_id, "revoked_at": None}
    if exclude_session_id is not None:
        query["_id"] = {"$ne": exclude_session_id}
    result = await db[Collections.AUTH_SESSIONS].update_many(
        query,
        {"$set": {"revoked_at": _utc_now(), "revoke_reason": reason}},
    )
    return result.modified_count


async def list_active_sessions(
    db: AsyncDatabase,
    *,
    user_id: str,
    current_session_id: str,
) -> list[dict[str, Any]]:
    now = _utc_now()
    cursor = db[Collections.AUTH_SESSIONS].find(
        {
            "user_id": user_id,
            "revoked_at": None,
            "expires_at": {"$gt": now},
            "absolute_expires_at": {"$gt": now},
        }
    ).sort("last_activity_at", -1)
    sessions = await cursor.to_list(length=50)
    return [
        serialize_session_state(doc, now=now, current_session_id=current_session_id)
        for doc in sessions
    ]
