from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.core.exceptions import NotFoundError
from app.models.collections import Collections
from app.schemas.profile import ProfileUpdateRequest


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _to_object_id(value: str) -> ObjectId | str:
    return ObjectId(value) if ObjectId.is_valid(value) else value


def serialize_profile(user: dict[str, Any], profile: dict[str, Any]) -> dict[str, Any]:
    return {
        "user_id": str(user["_id"]),
        "name": profile.get("name", user["name"]),
        "email": user["email"],
        "role": user["role"],
        "email_verified": bool(user.get("email_verified", False)),
        "auth_providers": list(user.get("auth_providers", [])),
        "education": profile.get("education", []),
        "experience": profile.get("experience", []),
        "skills": profile.get("skills", []),
        "career_interests": profile.get("career_interests", []),
        "created_at": profile["created_at"],
        "updated_at": profile["updated_at"],
    }


async def create_default_profile(
    db: AsyncDatabase,
    *,
    user_id: str,
    name: str,
    email: str,
) -> dict[str, Any]:
    """Create a default profile document for a newly registered user if missing."""
    existing = await db[Collections.USER_PROFILES].find_one({"user_id": user_id})
    if existing is not None:
        return existing

    now = _utc_now()
    profile_doc: dict[str, Any] = {
        "user_id": user_id,
        "name": name,
        "email": email,
        "education": [],
        "experience": [],
        "skills": [],
        "career_interests": [],
        "created_at": now,
        "updated_at": now,
    }
    try:
        result = await db[Collections.USER_PROFILES].insert_one(profile_doc)
        profile_doc["_id"] = result.inserted_id
        return profile_doc
    except DuplicateKeyError:
        existing = await db[Collections.USER_PROFILES].find_one({"user_id": user_id})
        if existing is not None:
            return existing
        raise


async def get_user_profile(db: AsyncDatabase, user: dict[str, Any]) -> dict[str, Any]:
    user_id = str(user["_id"])
    profile = await db[Collections.USER_PROFILES].find_one({"user_id": user_id})
    if profile is None:
        raise NotFoundError("User profile not found.")
    return serialize_profile(user, profile)


async def update_user_profile(
    db: AsyncDatabase,
    *,
    user: dict[str, Any],
    payload: ProfileUpdateRequest,
) -> dict[str, Any]:
    """Update profile fields and synchronize name on the users collection.

    Email address changes are managed exclusively by Firebase Authentication.
    """
    user_id = str(user["_id"])
    now = _utc_now()
    profile_updates: dict[str, Any] = {"updated_at": now}
    user_updates: dict[str, Any] = {}

    if payload.name is not None:
        profile_updates["name"] = payload.name
        user_updates["name"] = payload.name
    if payload.education is not None:
        profile_updates["education"] = [entry.model_dump() for entry in payload.education]
    if payload.experience is not None:
        profile_updates["experience"] = [entry.model_dump() for entry in payload.experience]
    if payload.skills is not None:
        profile_updates["skills"] = payload.skills
    if payload.career_interests is not None:
        profile_updates["career_interests"] = payload.career_interests

    if user_updates:
        user_updates["updated_at"] = now
        await db[Collections.USERS].update_one(
            {"_id": _to_object_id(user_id)},
            {"$set": user_updates},
        )
        user = {**user, **user_updates}

    await db[Collections.USER_PROFILES].update_one(
        {"user_id": user_id},
        {"$set": profile_updates},
    )
    profile = await db[Collections.USER_PROFILES].find_one({"user_id": user_id})
    if profile is None:
        profile = await create_default_profile(db, user_id=user_id, name=user["name"], email=user["email"])
    return serialize_profile(user, profile)
