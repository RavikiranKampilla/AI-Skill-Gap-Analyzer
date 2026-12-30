from datetime import datetime, timezone
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.exceptions import ConflictError, ForbiddenError
from app.models.collections import Collections
from app.services.firebase_service import FirebaseIdentity
from app.services.profile_service import create_default_profile
from app.services.session_service import create_firebase_session, serialize_session_state


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def serialize_user(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(user["_id"]),
        "firebase_uid": user.get("firebase_uid", ""),
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "email_verified": bool(user.get("email_verified", False)),
        "auth_providers": list(user.get("auth_providers", [])),
        "is_active": bool(user.get("is_active", True)),
        "created_at": user["created_at"],
        "last_login_at": user.get("last_login_at"),
    }


def _check_account_access(user: dict[str, Any], email_verified: bool) -> None:
    settings = get_settings()
    if not user.get("is_active", True):
        raise ForbiddenError("Your account has been disabled.")
    if settings.effective_email_verification_required and not email_verified:
        raise ForbiddenError("Please verify your email address before continuing.")


async def sync_firebase_user(
    db: AsyncDatabase,
    *,
    identity: FirebaseIdentity,
) -> dict[str, Any]:
    """Map a verified Firebase identity to an application user and profile in MongoDB."""
    now = _utc_now()
    users = db[Collections.USERS]
    user = await users.find_one({"firebase_uid": identity.uid})

    if user is None:
        existing_by_email = await users.find_one({"email": identity.email})
        if existing_by_email is not None:
            existing_uid = existing_by_email.get("firebase_uid")
            if existing_uid and existing_uid != identity.uid:
                raise ConflictError("This email address is already linked to a different account.")
            if not identity.email_verified:
                raise ForbiddenError(
                    "Please verify your email address before linking it to an existing account."
                )
            await users.update_one(
                {"_id": existing_by_email["_id"]},
                {
                    "$set": {
                        "firebase_uid": identity.uid,
                        "email_verified": True,
                        "last_login_at": now,
                        "updated_at": now,
                    },
                    "$addToSet": {"auth_providers": identity.sign_in_provider},
                },
            )
            user = await users.find_one({"_id": existing_by_email["_id"]})
        else:
            user_doc: dict[str, Any] = {
                "firebase_uid": identity.uid,
                "name": identity.name,
                "email": identity.email,
                "password_hash": None,
                "role": "user",
                "auth_providers": [identity.sign_in_provider],
                "email_verified": identity.email_verified,
                "is_active": True,
                "last_login_at": now,
                "created_at": now,
                "updated_at": now,
            }
            result = await users.insert_one(user_doc)
            user_doc["_id"] = result.inserted_id
            user = user_doc
    else:
        updates: dict[str, Any] = {
            "email": identity.email,
            "email_verified": identity.email_verified,
            "last_login_at": now,
            "updated_at": now,
        }
        await users.update_one(
            {"_id": user["_id"]},
            {
                "$set": updates,
                "$addToSet": {"auth_providers": identity.sign_in_provider},
            },
        )
        user = await users.find_one({"_id": user["_id"]})

    # Synchronize email changes from Firebase into user_profiles.
    profile = await create_default_profile(
        db,
        user_id=str(user["_id"]),
        name=user["name"],
        email=user["email"],
    )
    if profile.get("email") != user["email"]:
        await db[Collections.USER_PROFILES].update_one(
            {"user_id": str(user["_id"])},
            {"$set": {"email": user["email"], "updated_at": now}},
        )

    _check_account_access(user, identity.email_verified)
    return user


async def establish_firebase_session(
    db: AsyncDatabase,
    *,
    identity: FirebaseIdentity,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    user = await sync_firebase_user(db, identity=identity)
    session = await create_firebase_session(
        db,
        user_id=str(user["_id"]),
        firebase_uid=identity.uid,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    return serialize_user(user), serialize_session_state(session)
