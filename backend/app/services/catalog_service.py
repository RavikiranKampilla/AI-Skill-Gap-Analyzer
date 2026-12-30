import math
import re
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo import ASCENDING
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models.collections import Collections
from app.schemas.catalog import (
    JobRoleCreateRequest,
    JobRoleUpdateRequest,
    RoleSkillInput,
    SkillCreateRequest,
    SkillUpdateRequest,
)
from app.schemas.common import PaginationMeta


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def normalize_name(value: str) -> str:
    """Normalize a skill name for case-insensitive uniqueness and matching."""
    return " ".join(value.strip().lower().split())


def slugify(value: str) -> str:
    """Create a URL-safe slug for a job role name."""
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    if not slug:
        raise BadRequestError("Job role name must contain at least one letter or number.")
    return slug


def _parse_object_id(value: str, label: str = "Resource") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise NotFoundError(f"{label} not found.")
    return ObjectId(value)


def _normalize_aliases(aliases: list[str], own_normalized: str) -> list[str]:
    result: list[str] = []
    seen: set[str] = {own_normalized}
    for alias in aliases:
        norm = normalize_name(alias)
        if norm and norm not in seen:
            seen.add(norm)
            result.append(" ".join(alias.strip().split()))
    return result


def _prepare_role_skills(
    required_skills: list[RoleSkillInput],
    preferred_skills: list[RoleSkillInput],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    required_docs: list[dict[str, Any]] = []
    preferred_docs: list[dict[str, Any]] = []
    seen_required: set[str] = set()
    seen_preferred: set[str] = set()

    for item in required_skills:
        norm = normalize_name(item.skill_name)
        if norm in seen_required:
            raise BadRequestError(f"Duplicate skill '{item.skill_name}' in required skills.")
        seen_required.add(norm)
        required_docs.append(
            {
                "skill_name": item.skill_name,
                "normalized_name": norm,
                "proficiency_level": item.proficiency_level,
                "importance_weight": item.importance_weight,
            }
        )

    for item in preferred_skills:
        norm = normalize_name(item.skill_name)
        if norm in seen_required:
            raise BadRequestError(
                f"Skill '{item.skill_name}' cannot appear in both required and preferred skills."
            )
        if norm in seen_preferred:
            raise BadRequestError(f"Duplicate skill '{item.skill_name}' in preferred skills.")
        seen_preferred.add(norm)
        preferred_docs.append(
            {
                "skill_name": item.skill_name,
                "normalized_name": norm,
                "proficiency_level": item.proficiency_level,
                "importance_weight": item.importance_weight,
            }
        )

    return required_docs, preferred_docs


def _pagination_meta(page: int, page_size: int, total: int) -> dict[str, Any]:
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return PaginationMeta(
        page=page,
        page_size=page_size,
        total=total,
        total_pages=total_pages,
    ).model_dump()


async def _log_admin_action(
    db: AsyncDatabase,
    *,
    admin_id: str,
    action: str,
    resource_type: str,
    resource_id: str,
    details: dict[str, Any] | None = None,
) -> None:
    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "details": details or {},
            "created_at": _utc_now(),
        }
    )


def serialize_skill(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "normalized_name": doc["normalized_name"],
        "category": doc["category"],
        "aliases": list(doc.get("aliases", [])),
        "description": doc.get("description"),
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
    }


def serialize_job_role(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "slug": doc["slug"],
        "category": doc["category"],
        "description": doc["description"],
        "experience_level": doc.get("experience_level", "entry"),
        "required_skills": list(doc.get("required_skills", [])),
        "preferred_skills": list(doc.get("preferred_skills", [])),
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
    }


async def list_skills(
    db: AsyncDatabase,
    *,
    search: str | None = None,
    category: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query: dict[str, Any] = {}
    if category:
        query["category"] = category
    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        query["$or"] = [{"name": regex}, {"normalized_name": regex}, {"aliases": regex}]

    collection = db[Collections.SKILLS]
    total = await collection.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await collection.find(query)
        .sort("name", ASCENDING)
        .skip(skip)
        .limit(page_size)
        .to_list(length=page_size)
    )
    return [serialize_skill(doc) for doc in docs], _pagination_meta(page, page_size, total)


async def list_skill_categories(db: AsyncDatabase) -> list[dict[str, Any]]:
    pipeline = [
        {"$group": {"_id": "$category", "count": {"$sum": 1}}},
        {"$sort": {"_id": ASCENDING}},
    ]
    cursor = await db[Collections.SKILLS].aggregate(pipeline)
    docs = await cursor.to_list(length=100)
    return [{"category": doc["_id"], "count": doc["count"]} for doc in docs]


async def get_skill_by_id(db: AsyncDatabase, skill_id: str) -> dict[str, Any]:
    oid = _parse_object_id(skill_id, "Skill")
    doc = await db[Collections.SKILLS].find_one({"_id": oid})
    if doc is None:
        raise NotFoundError("Skill not found.")
    return serialize_skill(doc)


async def create_skill(
    db: AsyncDatabase,
    *,
    payload: SkillCreateRequest,
    admin_id: str,
) -> dict[str, Any]:
    norm_name = normalize_name(payload.name)
    existing = await db[Collections.SKILLS].find_one({"normalized_name": norm_name})
    if existing is not None:
        raise ConflictError(f"Skill '{payload.name}' already exists.")

    now = _utc_now()
    doc: dict[str, Any] = {
        "name": payload.name,
        "normalized_name": norm_name,
        "category": payload.category,
        "aliases": _normalize_aliases(payload.aliases, norm_name),
        "description": payload.description,
        "created_at": now,
        "updated_at": now,
    }
    try:
        result = await db[Collections.SKILLS].insert_one(doc)
        doc["_id"] = result.inserted_id
    except DuplicateKeyError as exc:
        raise ConflictError(f"Skill '{payload.name}' already exists.") from exc

    await _log_admin_action(
        db,
        admin_id=admin_id,
        action="skill.create",
        resource_type="skill",
        resource_id=str(doc["_id"]),
        details={"name": doc["name"], "category": doc["category"]},
    )
    return serialize_skill(doc)


async def update_skill(
    db: AsyncDatabase,
    *,
    skill_id: str,
    payload: SkillUpdateRequest,
    admin_id: str,
) -> dict[str, Any]:
    oid = _parse_object_id(skill_id, "Skill")
    existing = await db[Collections.SKILLS].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Skill not found.")

    updates: dict[str, Any] = {"updated_at": _utc_now()}
    effective_norm = existing["normalized_name"]

    if payload.name is not None:
        new_norm = normalize_name(payload.name)
        if new_norm != existing["normalized_name"]:
            conflict = await db[Collections.SKILLS].find_one(
                {"normalized_name": new_norm, "_id": {"$ne": oid}}
            )
            if conflict is not None:
                raise ConflictError(f"Skill '{payload.name}' already exists.")
        updates["name"] = payload.name
        updates["normalized_name"] = new_norm
        effective_norm = new_norm

    if payload.category is not None:
        updates["category"] = payload.category
    if payload.aliases is not None:
        updates["aliases"] = _normalize_aliases(payload.aliases, effective_norm)
    elif payload.name is not None:
        updates["aliases"] = _normalize_aliases(existing.get("aliases", []), effective_norm)
    if "description" in payload.model_fields_set:
        updates["description"] = payload.description

    try:
        await db[Collections.SKILLS].update_one({"_id": oid}, {"$set": updates})
    except DuplicateKeyError as exc:
        raise ConflictError("Another skill with this normalized name already exists.") from exc

    updated = await db[Collections.SKILLS].find_one({"_id": oid})
    await _log_admin_action(
        db,
        admin_id=admin_id,
        action="skill.update",
        resource_type="skill",
        resource_id=str(oid),
        details={"updated_fields": sorted(k for k in updates if k != "updated_at")},
    )
    return serialize_skill(updated)


async def delete_skill(db: AsyncDatabase, *, skill_id: str, admin_id: str) -> None:
    oid = _parse_object_id(skill_id, "Skill")
    existing = await db[Collections.SKILLS].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Skill not found.")
    await db[Collections.SKILLS].delete_one({"_id": oid})
    await _log_admin_action(
        db,
        admin_id=admin_id,
        action="skill.delete",
        resource_type="skill",
        resource_id=str(oid),
        details={"name": existing["name"]},
    )


async def list_job_roles(
    db: AsyncDatabase,
    *,
    search: str | None = None,
    category: str | None = None,
    experience_level: str | None = None,
    skill: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    filters: list[dict[str, Any]] = []
    if category:
        filters.append({"category": category})
    if experience_level:
        filters.append({"experience_level": experience_level})
    if skill and skill.strip():
        norm_skill = normalize_name(skill)
        filters.append(
            {
                "$or": [
                    {"required_skills.normalized_name": norm_skill},
                    {"preferred_skills.normalized_name": norm_skill},
                ]
            }
        )
    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        filters.append({"$or": [{"name": regex}, {"slug": regex}, {"description": regex}]})

    query: dict[str, Any] = {"$and": filters} if filters else {}
    collection = db[Collections.JOB_ROLES]
    total = await collection.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await collection.find(query)
        .sort("name", ASCENDING)
        .skip(skip)
        .limit(page_size)
        .to_list(length=page_size)
    )
    return [serialize_job_role(doc) for doc in docs], _pagination_meta(page, page_size, total)


async def list_job_role_categories(db: AsyncDatabase) -> list[dict[str, Any]]:
    pipeline = [
        {"$group": {"_id": "$category", "count": {"$sum": 1}}},
        {"$sort": {"_id": ASCENDING}},
    ]
    cursor = await db[Collections.JOB_ROLES].aggregate(pipeline)
    docs = await cursor.to_list(length=100)
    return [{"category": doc["_id"], "count": doc["count"]} for doc in docs]


async def get_job_role(db: AsyncDatabase, identifier: str) -> dict[str, Any]:
    doc = None
    if ObjectId.is_valid(identifier):
        doc = await db[Collections.JOB_ROLES].find_one({"_id": ObjectId(identifier)})
    if doc is None:
        doc = await db[Collections.JOB_ROLES].find_one({"slug": identifier.strip().lower()})
    if doc is None:
        raise NotFoundError("Job role not found.")
    return serialize_job_role(doc)


async def create_job_role(
    db: AsyncDatabase,
    *,
    payload: JobRoleCreateRequest,
    admin_id: str,
) -> dict[str, Any]:
    role_slug = slugify(payload.name)
    existing = await db[Collections.JOB_ROLES].find_one({"slug": role_slug})
    if existing is not None:
        raise ConflictError(f"Job role '{payload.name}' already exists.")

    required_docs, preferred_docs = _prepare_role_skills(
        payload.required_skills,
        payload.preferred_skills,
    )
    now = _utc_now()
    doc: dict[str, Any] = {
        "name": payload.name,
        "slug": role_slug,
        "category": payload.category,
        "description": payload.description,
        "experience_level": payload.experience_level,
        "required_skills": required_docs,
        "preferred_skills": preferred_docs,
        "created_at": now,
        "updated_at": now,
    }
    try:
        result = await db[Collections.JOB_ROLES].insert_one(doc)
        doc["_id"] = result.inserted_id
    except DuplicateKeyError as exc:
        raise ConflictError(f"Job role '{payload.name}' already exists.") from exc

    await _log_admin_action(
        db,
        admin_id=admin_id,
        action="job_role.create",
        resource_type="job_role",
        resource_id=str(doc["_id"]),
        details={"name": doc["name"], "slug": doc["slug"]},
    )
    return serialize_job_role(doc)


async def update_job_role(
    db: AsyncDatabase,
    *,
    role_id: str,
    payload: JobRoleUpdateRequest,
    admin_id: str,
) -> dict[str, Any]:
    oid = _parse_object_id(role_id, "Job role")
    existing = await db[Collections.JOB_ROLES].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Job role not found.")

    updates: dict[str, Any] = {"updated_at": _utc_now()}
    if payload.name is not None:
        new_slug = slugify(payload.name)
        if new_slug != existing["slug"]:
            conflict = await db[Collections.JOB_ROLES].find_one(
                {"slug": new_slug, "_id": {"$ne": oid}}
            )
            if conflict is not None:
                raise ConflictError(f"Job role '{payload.name}' already exists.")
        updates["name"] = payload.name
        updates["slug"] = new_slug
    if payload.category is not None:
        updates["category"] = payload.category
    if payload.description is not None:
        updates["description"] = payload.description
    if payload.experience_level is not None:
        updates["experience_level"] = payload.experience_level

    if payload.required_skills is not None or payload.preferred_skills is not None:
        req_inputs = (
            payload.required_skills
            if payload.required_skills is not None
            else [
                RoleSkillInput(
                    skill_name=s["skill_name"],
                    proficiency_level=s["proficiency_level"],
                    importance_weight=s["importance_weight"],
                )
                for s in existing.get("required_skills", [])
            ]
        )
        pref_inputs = (
            payload.preferred_skills
            if payload.preferred_skills is not None
            else [
                RoleSkillInput(
                    skill_name=s["skill_name"],
                    proficiency_level=s["proficiency_level"],
                    importance_weight=s["importance_weight"],
                )
                for s in existing.get("preferred_skills", [])
            ]
        )
        req_docs, pref_docs = _prepare_role_skills(req_inputs, pref_inputs)
        updates["required_skills"] = req_docs
        updates["preferred_skills"] = pref_docs

    try:
        await db[Collections.JOB_ROLES].update_one({"_id": oid}, {"$set": updates})
    except DuplicateKeyError as exc:
        raise ConflictError("Another job role with this slug already exists.") from exc

    updated = await db[Collections.JOB_ROLES].find_one({"_id": oid})
    await _log_admin_action(
        db,
        admin_id=admin_id,
        action="job_role.update",
        resource_type="job_role",
        resource_id=str(oid),
        details={"updated_fields": sorted(k for k in updates if k != "updated_at")},
    )
    return serialize_job_role(updated)


async def delete_job_role(db: AsyncDatabase, *, role_id: str, admin_id: str) -> None:
    oid = _parse_object_id(role_id, "Job role")
    existing = await db[Collections.JOB_ROLES].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Job role not found.")
    await db[Collections.JOB_ROLES].delete_one({"_id": oid})
    await _log_admin_action(
        db,
        admin_id=admin_id,
        action="job_role.delete",
        resource_type="job_role",
        resource_id=str(oid),
        details={"name": existing["name"], "slug": existing["slug"]},
    )
