import math
import re
from collections import Counter
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo import DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.core.exceptions import BadRequestError, NotFoundError
from app.models.collections import Collections
from app.schemas.common import PaginationMeta
from app.services.auth_service import serialize_user
from app.services.session_service import revoke_all_user_sessions


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_oid(value: str, label: str = "User") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise NotFoundError(f"{label} not found.")
    return ObjectId(value)


async def get_admin_overview(db: AsyncDatabase) -> dict[str, Any]:
    users_col = db[Collections.USERS]
    analyses_col = db[Collections.SKILL_GAP_ANALYSES]

    total_users = await users_col.count_documents({})
    active_users = await users_col.count_documents({"is_active": True})
    admin_count = await users_col.count_documents({"role": "admin"})
    total_resumes = await db[Collections.RESUMES].count_documents({})
    all_skills = await db[Collections.SKILLS].find({}).to_list(length=1000)
    total_skills = await db[Collections.SKILLS].count_documents({})
    skill_categories = len({s.get("category") for s in all_skills if s.get("category")})
    total_roles = await db[Collections.JOB_ROLES].count_documents({})
    total_courses = await db[Collections.COURSES].count_documents({})
    total_assessments = await db[Collections.SKILL_ASSESSMENTS].count_documents({})
    total_analyses = await analyses_col.count_documents({})

    recent_analyses = (
        await analyses_col.find({})
        .sort("created_at", DESCENDING)
        .limit(100)
        .to_list(length=100)
    )
    avg_readiness = (
        round(sum(a["readiness_score"] for a in recent_analyses) / len(recent_analyses), 1)
        if recent_analyses
        else 0.0
    )

    missing_counter: Counter[str] = Counter()
    role_counter: Counter[str] = Counter()
    for a in recent_analyses:
        role_counter[a["job_role_name"]] += 1
        for m in a.get("missing_skills", []):
            missing_counter[m["skill_name"]] += 1

    return {
        "total_users": total_users,
        "active_users": active_users,
        "admin_count": admin_count,
        "total_resumes": total_resumes,
        "total_analyses": total_analyses,
        "average_readiness_score": avg_readiness,
        "catalog": {
            "skills": total_skills,
            "skill_categories": skill_categories,
            "job_roles": total_roles,
            "courses": total_courses,
            "assessments": total_assessments,
        },
        "top_missing_skills": [
            {"skill_name": name, "count": count}
            for name, count in missing_counter.most_common(10)
        ],
        "popular_roles": [
            {"job_role_name": name, "count": count}
            for name, count in role_counter.most_common(10)
        ],
    }


async def list_admin_users(
    db: AsyncDatabase,
    *,
    search: str | None = None,
    role: str | None = None,
    is_active: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query: dict[str, Any] = {}
    if role:
        query["role"] = role
    if is_active is not None:
        query["is_active"] = is_active
    if search and search.strip():
        regex = {"$regex": re.escape(search.strip()), "$options": "i"}
        query["$or"] = [{"name": regex}, {"email": regex}]

    col = db[Collections.USERS]
    total = await col.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await col.find(query)
        .sort("created_at", DESCENDING)
        .skip(skip)
        .limit(page_size)
        .to_list(length=page_size)
    )
    meta = PaginationMeta(
        page=page,
        page_size=page_size,
        total=total,
        total_pages=math.ceil(total / page_size) if total > 0 else 0,
    ).model_dump()
    return [serialize_user(d) for d in docs], meta


async def get_admin_user_detail(
    db: AsyncDatabase,
    *,
    target_user_id: str,
) -> dict[str, Any]:
    oid = _parse_oid(target_user_id, "User")
    user = await db[Collections.USERS].find_one({"_id": oid})
    if user is None:
        raise NotFoundError("User not found.")

    uid = str(oid)
    profile = await db[Collections.USER_PROFILES].find_one({"user_id": uid})
    resumes_count = await db[Collections.RESUMES].count_documents({"user_id": uid})
    analyses_count = await db[Collections.SKILL_GAP_ANALYSES].count_documents({"user_id": uid})
    roadmaps_count = await db[Collections.LEARNING_ROADMAPS].count_documents({"user_id": uid})
    progress_count = await db[Collections.PROGRESS_RECORDS].count_documents(
        {"user_id": uid, "record_type": "skill_progress"}
    )
    attempts_count = await db[Collections.PROGRESS_RECORDS].count_documents(
        {"user_id": uid, "record_type": "assessment_attempt"}
    )

    return {
        "user": serialize_user(user),
        "profile": {
            "education": (profile or {}).get("education", []),
            "experience": (profile or {}).get("experience", []),
            "skills": (profile or {}).get("skills", []),
            "career_interests": (profile or {}).get("career_interests", []),
            "updated_at": (profile or {}).get("updated_at"),
        },
        "stats": {
            "resumes": resumes_count,
            "analyses": analyses_count,
            "roadmaps": roadmaps_count,
            "progress_records": progress_count,
            "assessment_attempts": attempts_count,
        },
    }


async def update_user_role(
    db: AsyncDatabase,
    *,
    target_user_id: str,
    new_role: str,
    admin_id: str,
) -> dict[str, Any]:
    oid = _parse_oid(target_user_id, "User")
    target = await db[Collections.USERS].find_one({"_id": oid})
    if target is None:
        raise NotFoundError("User not found.")
    if str(oid) == admin_id and new_role != "admin":
        raise BadRequestError("Admins cannot remove their own admin role.")

    await db[Collections.USERS].update_one(
        {"_id": oid},
        {"$set": {"role": new_role, "updated_at": _utc_now()}},
    )
    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "user.role_update",
            "resource_type": "user",
            "resource_id": str(oid),
            "details": {"old_role": target["role"], "new_role": new_role},
            "created_at": _utc_now(),
        }
    )
    updated = await db[Collections.USERS].find_one({"_id": oid})
    return serialize_user(updated)


async def update_user_status(
    db: AsyncDatabase,
    *,
    target_user_id: str,
    is_active: bool,
    admin_id: str,
) -> dict[str, Any]:
    oid = _parse_oid(target_user_id, "User")
    target = await db[Collections.USERS].find_one({"_id": oid})
    if target is None:
        raise NotFoundError("User not found.")
    if str(oid) == admin_id and not is_active:
        raise BadRequestError("Admins cannot deactivate their own account.")

    await db[Collections.USERS].update_one(
        {"_id": oid},
        {"$set": {"is_active": is_active, "updated_at": _utc_now()}},
    )
    if not is_active:
        await revoke_all_user_sessions(db, user_id=str(oid), reason="account_disabled")

    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "user.status_update",
            "resource_type": "user",
            "resource_id": str(oid),
            "details": {"is_active": is_active},
            "created_at": _utc_now(),
        }
    )
    updated = await db[Collections.USERS].find_one({"_id": oid})
    return serialize_user(updated)


async def list_admin_activity(
    db: AsyncDatabase,
    *,
    search: str | None = None,
    target_source: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query: dict[str, Any] = {}
    if target_source:
        query["target_source"] = target_source
    if search and search.strip():
        query["job_role_name"] = {"$regex": re.escape(search.strip()), "$options": "i"}

    col = db[Collections.ANALYSIS_HISTORY]
    total = await col.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await col.find(query)
        .sort("created_at", DESCENDING)
        .skip(skip)
        .limit(page_size)
        .to_list(length=page_size)
    )
    items = [
        {
            "id": str(doc["_id"]),
            "user_id": doc["user_id"],
            "analysis_id": doc["analysis_id"],
            "job_role_name": doc["job_role_name"],
            "target_source": doc["target_source"],
            "readiness_score": doc["readiness_score"],
            "skill_gap_score": doc["skill_gap_score"],
            "matched_count": doc["matched_count"],
            "partial_count": doc["partial_count"],
            "missing_count": doc["missing_count"],
            "created_at": doc["created_at"],
        }
        for doc in docs
    ]
    meta = PaginationMeta(
        page=page,
        page_size=page_size,
        total=total,
        total_pages=math.ceil(total / page_size) if total > 0 else 0,
    ).model_dump()
    return items, meta


async def list_admin_logs(
    db: AsyncDatabase,
    *,
    action: str | None = None,
    admin_id: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query: dict[str, Any] = {}
    if action:
        query["action"] = action
    if admin_id:
        query["admin_id"] = admin_id

    col = db[Collections.ADMIN_LOGS]
    total = await col.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await col.find(query)
        .sort("created_at", DESCENDING)
        .skip(skip)
        .limit(page_size)
        .to_list(length=page_size)
    )
    items = [
        {
            "id": str(doc["_id"]),
            "admin_id": doc["admin_id"],
            "action": doc["action"],
            "resource_type": doc.get("resource_type"),
            "resource_id": doc.get("resource_id"),
            "details": doc.get("details", {}),
            "created_at": doc["created_at"],
        }
        for doc in docs
    ]
    meta = PaginationMeta(
        page=page,
        page_size=page_size,
        total=total,
        total_pages=math.ceil(total / page_size) if total > 0 else 0,
    ).model_dump()
    return items, meta
