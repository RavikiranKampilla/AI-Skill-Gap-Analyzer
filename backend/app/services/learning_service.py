import math
import re
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.core.exceptions import ConflictError, NotFoundError
from app.models.collections import Collections
from app.schemas.common import PaginationMeta
from app.schemas.learning import CourseCreateRequest, CourseUpdateRequest
from app.services.catalog_service import normalize_name, slugify
from app.services.gap_analysis_service import get_owned_analysis
from app.services.gemini_service import (
    generate_structured_recommendations,
    generate_structured_roadmap,
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_object_id(value: str, label: str = "Resource") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise NotFoundError(f"{label} not found.")
    return ObjectId(value)


def _normalize_tags(tags: list[str]) -> list[str]:
    seen: set[str] = set()
    cleaned: list[str] = []
    for tag in tags:
        norm = normalize_name(tag)
        if norm and norm not in seen:
            seen.add(norm)
            cleaned.append(norm)
    return cleaned


def _serialize_roadmap(doc: dict[str, Any]) -> dict[str, Any]:
    milestones = list(doc.get("milestones", []))
    total = len(milestones)
    done = sum(1 for m in milestones if m.get("completed"))
    pct = round((done / total) * 100, 1) if total > 0 else 0.0
    return {
        "id": str(doc["_id"]),
        "user_id": doc["user_id"],
        "analysis_id": doc["analysis_id"],
        "job_role_name": doc["job_role_name"],
        "duration_weeks": doc["duration_weeks"],
        "hours_per_week": doc["hours_per_week"],
        "source": doc["source"],
        "summary": doc["summary"],
        "milestones": milestones,
        "completion_percentage": pct,
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
    }


def serialize_course(doc: dict[str, Any], matched_gap_skills: list[str] | None = None) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "title": doc["title"],
        "slug": doc["slug"],
        "provider": doc["provider"],
        "url": doc["url"],
        "description": doc["description"],
        "skill_tags": list(doc.get("skill_tags", [])),
        "difficulty": doc["difficulty"],
        "duration_hours": doc["duration_hours"],
        "is_free": bool(doc.get("is_free", False)),
        "rating": float(doc.get("rating", 4.5)),
        "matched_gap_skills": matched_gap_skills or [],
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
    }


async def generate_recommendations_service(
    db: AsyncDatabase,
    *,
    user_id: str,
    analysis_id: str,
) -> dict[str, Any]:
    analysis = await get_owned_analysis(db, user_id=user_id, analysis_id=analysis_id)
    raw, source = await generate_structured_recommendations(analysis)

    normalized_recs: list[dict[str, Any]] = []
    for item in raw.get("recommendations", [])[:12]:
        priority = str(item.get("priority", "medium")).lower()
        if priority not in {"high", "medium", "low"}:
            priority = "medium"
        try:
            hours = max(1, min(500, int(item.get("estimated_hours", 10))))
        except (TypeError, ValueError):
            hours = 10
        normalized_recs.append(
            {
                "skill_name": str(item.get("skill_name", "General"))[:80],
                "priority": priority,
                "category": str(item.get("category", "Core CS & Soft Skills"))[:80],
                "action_summary": str(item.get("action_summary", ""))[:500],
                "practice_project": str(item.get("practice_project", ""))[:500],
                "estimated_hours": hours,
            }
        )

    focus_areas = [str(f)[:100] for f in raw.get("interview_focus_areas", [])[:6]]
    return {
        "analysis_id": analysis_id,
        "job_role_name": analysis["job_role_name"],
        "readiness_score": analysis["readiness_score"],
        "skill_gap_score": analysis["skill_gap_score"],
        "source": source,
        "summary": str(raw.get("summary", "")),
        "recommendations": normalized_recs,
        "interview_focus_areas": focus_areas,
        "generated_at": _utc_now(),
    }


async def generate_roadmap_service(
    db: AsyncDatabase,
    *,
    user_id: str,
    analysis_id: str,
    duration_weeks: int,
    hours_per_week: int,
) -> dict[str, Any]:
    analysis = await get_owned_analysis(db, user_id=user_id, analysis_id=analysis_id)
    raw, source = await generate_structured_roadmap(
        analysis,
        duration_weeks=duration_weeks,
        hours_per_week=hours_per_week,
    )

    milestones: list[dict[str, Any]] = []
    for idx, m in enumerate(raw.get("milestones", [])[:duration_weeks], start=1):
        try:
            week_num = max(1, int(m.get("week", idx)))
        except (TypeError, ValueError):
            week_num = idx
        try:
            est_hours = max(1, int(m.get("estimated_hours", hours_per_week)))
        except (TypeError, ValueError):
            est_hours = hours_per_week
        milestones.append(
            {
                "week": week_num,
                "title": str(m.get("title", f"Week {week_num}"))[:150],
                "focus_skills": [str(s)[:80] for s in m.get("focus_skills", [])[:8]],
                "objectives": [str(o)[:300] for o in m.get("objectives", [])[:6]],
                "deliverable": str(m.get("deliverable", "Complete practice milestone."))[:400],
                "estimated_hours": est_hours,
                "completed": False,
            }
        )

    now = _utc_now()
    doc: dict[str, Any] = {
        "user_id": user_id,
        "analysis_id": analysis_id,
        "job_role_name": analysis["job_role_name"],
        "duration_weeks": duration_weeks,
        "hours_per_week": hours_per_week,
        "source": source,
        "summary": str(raw.get("summary", "")),
        "milestones": milestones,
        "created_at": now,
        "updated_at": now,
    }
    res = await db[Collections.LEARNING_ROADMAPS].insert_one(doc)
    doc["_id"] = res.inserted_id
    return _serialize_roadmap(doc)


async def list_user_roadmaps(
    db: AsyncDatabase,
    *,
    user_id: str,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query = {"user_id": user_id}
    col = db[Collections.LEARNING_ROADMAPS]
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
    return [_serialize_roadmap(d) for d in docs], meta


async def get_user_roadmap(
    db: AsyncDatabase,
    *,
    user_id: str,
    roadmap_id: str,
) -> dict[str, Any]:
    oid = _parse_object_id(roadmap_id, "Roadmap")
    doc = await db[Collections.LEARNING_ROADMAPS].find_one({"_id": oid, "user_id": user_id})
    if doc is None:
        raise NotFoundError("Learning roadmap not found.")
    return _serialize_roadmap(doc)


async def update_roadmap_milestone(
    db: AsyncDatabase,
    *,
    user_id: str,
    roadmap_id: str,
    week: int,
    completed: bool,
) -> dict[str, Any]:
    oid = _parse_object_id(roadmap_id, "Roadmap")
    doc = await db[Collections.LEARNING_ROADMAPS].find_one({"_id": oid, "user_id": user_id})
    if doc is None:
        raise NotFoundError("Learning roadmap not found.")

    milestones = list(doc.get("milestones", []))
    found = False
    for m in milestones:
        if m.get("week") == week:
            m["completed"] = completed
            found = True
            break
    if not found:
        raise NotFoundError(f"Milestone for week {week} not found.")

    now = _utc_now()
    await db[Collections.LEARNING_ROADMAPS].update_one(
        {"_id": oid, "user_id": user_id},
        {"$set": {"milestones": milestones, "updated_at": now}},
    )
    doc["milestones"] = milestones
    doc["updated_at"] = now
    return _serialize_roadmap(doc)


async def delete_user_roadmap(db: AsyncDatabase, *, user_id: str, roadmap_id: str) -> None:
    oid = _parse_object_id(roadmap_id, "Roadmap")
    res = await db[Collections.LEARNING_ROADMAPS].delete_one({"_id": oid, "user_id": user_id})
    if res.deleted_count == 0:
        raise NotFoundError("Learning roadmap not found.")


async def list_courses(
    db: AsyncDatabase,
    *,
    search: str | None = None,
    skill: str | None = None,
    difficulty: str | None = None,
    is_free: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query: dict[str, Any] = {}
    if difficulty:
        query["difficulty"] = difficulty
    if is_free is not None:
        query["is_free"] = is_free
    if skill and skill.strip():
        query["skill_tags"] = normalize_name(skill)
    if search and search.strip():
        regex = {"$regex": re.escape(search.strip()), "$options": "i"}
        query["$or"] = [{"title": regex}, {"provider": regex}, {"description": regex}]

    col = db[Collections.COURSES]
    total = await col.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await col.find(query)
        .sort("rating", DESCENDING)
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
    return [serialize_course(d) for d in docs], meta


async def recommend_courses_for_analysis(
    db: AsyncDatabase,
    *,
    user_id: str,
    analysis_id: str,
    limit: int = 10,
) -> list[dict[str, Any]]:
    analysis = await get_owned_analysis(db, user_id=user_id, analysis_id=analysis_id)
    gap_items = analysis.get("missing_skills", []) + analysis.get("partial_skills", [])
    priority_by_norm = {
        item["normalized_name"]: (item["priority_score"], item["skill_name"])
        for item in gap_items
    }
    if not priority_by_norm:
        top_courses = await db[Collections.COURSES].find({}).sort("rating", DESCENDING).limit(limit).to_list(length=limit)
        return [serialize_course(c) for c in top_courses]

    all_courses = await db[Collections.COURSES].find({}).to_list(length=300)
    scored: list[tuple[float, float, dict[str, Any], list[str]]] = []
    for course in all_courses:
        tags = set(course.get("skill_tags", []))
        matched_norms = tags & set(priority_by_norm.keys())
        if not matched_norms:
            continue
        score = sum(priority_by_norm[norm][0] for norm in matched_norms)
        matched_names = sorted(priority_by_norm[norm][1] for norm in matched_norms)
        scored.append((score, float(course.get("rating", 0.0)), course, matched_names))

    scored.sort(key=lambda item: (-item[0], -item[1], item[2]["title"]))
    return [serialize_course(course, matched_names) for _, _, course, matched_names in scored[:limit]]


async def create_course(
    db: AsyncDatabase,
    *,
    payload: CourseCreateRequest,
    admin_id: str,
) -> dict[str, Any]:
    slug = slugify(payload.title)
    if await db[Collections.COURSES].find_one({"slug": slug}) is not None:
        raise ConflictError(f"Course '{payload.title}' already exists.")

    now = _utc_now()
    doc: dict[str, Any] = {
        **payload.model_dump(),
        "slug": slug,
        "skill_tags": _normalize_tags(payload.skill_tags),
        "created_at": now,
        "updated_at": now,
    }
    try:
        res = await db[Collections.COURSES].insert_one(doc)
        doc["_id"] = res.inserted_id
    except DuplicateKeyError as exc:
        raise ConflictError(f"Course '{payload.title}' already exists.") from exc

    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "course.create",
            "resource_type": "course",
            "resource_id": str(doc["_id"]),
            "details": {"title": doc["title"]},
            "created_at": now,
        }
    )
    return serialize_course(doc)


async def update_course(
    db: AsyncDatabase,
    *,
    course_id: str,
    payload: CourseUpdateRequest,
    admin_id: str,
) -> dict[str, Any]:
    oid = _parse_object_id(course_id, "Course")
    existing = await db[Collections.COURSES].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Course not found.")

    updates: dict[str, Any] = {"updated_at": _utc_now()}
    for field, value in payload.model_dump(exclude_unset=True).items():
        if field == "skill_tags" and value is not None:
            updates[field] = _normalize_tags(value)
        elif field == "title" and value is not None:
            new_slug = slugify(value)
            conflict = await db[Collections.COURSES].find_one({"slug": new_slug, "_id": {"$ne": oid}})
            if conflict is not None:
                raise ConflictError(f"Course '{value}' already exists.")
            updates["title"] = value
            updates["slug"] = new_slug
        else:
            updates[field] = value

    await db[Collections.COURSES].update_one({"_id": oid}, {"$set": updates})
    updated = await db[Collections.COURSES].find_one({"_id": oid})
    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "course.update",
            "resource_type": "course",
            "resource_id": str(oid),
            "details": {"updated_fields": sorted(k for k in updates if k != "updated_at")},
            "created_at": _utc_now(),
        }
    )
    return serialize_course(updated)


async def delete_course(db: AsyncDatabase, *, course_id: str, admin_id: str) -> None:
    oid = _parse_object_id(course_id, "Course")
    existing = await db[Collections.COURSES].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Course not found.")
    await db[Collections.COURSES].delete_one({"_id": oid})
    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "course.delete",
            "resource_type": "course",
            "resource_id": str(oid),
            "details": {"title": existing["title"]},
            "created_at": _utc_now(),
        }
    )
