import math
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models.collections import Collections
from app.schemas.common import PaginationMeta
from app.schemas.learning import AssessmentCreateRequest, AssessmentUpdateRequest
from app.services.catalog_service import slugify


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_object_id(value: str, label: str = "Assessment") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise NotFoundError(f"{label} not found.")
    return ObjectId(value)


def _assessed_level(score_pct: float) -> str:
    if score_pct >= 85:
        return "expert"
    if score_pct >= 65:
        return "advanced"
    if score_pct >= 40:
        return "intermediate"
    return "beginner"


def serialize_assessment_summary(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "slug": doc["slug"],
        "title": doc["title"],
        "description": doc["description"],
        "job_role_id": doc.get("job_role_id"),
        "job_role_slug": doc.get("job_role_slug"),
        "difficulty": doc["difficulty"],
        "duration_minutes": doc["duration_minutes"],
        "question_count": len(doc.get("questions", [])),
        "created_at": doc["created_at"],
    }


def serialize_assessment_detail(doc: dict[str, Any]) -> dict[str, Any]:
    # Never expose correct_index or explanation before submission.
    public_questions = [
        {
            "index": idx,
            "question": q["question"],
            "options": list(q["options"]),
            "skill_name": q["skill_name"],
        }
        for idx, q in enumerate(doc.get("questions", []))
    ]
    return {
        **serialize_assessment_summary(doc),
        "questions": public_questions,
    }


def serialize_assessment_admin_detail(doc: dict[str, Any]) -> dict[str, Any]:
    admin_questions = [
        {
            "index": idx,
            "question": q["question"],
            "options": list(q["options"]),
            "correct_index": int(q["correct_index"]),
            "skill_name": q["skill_name"],
            "explanation": q.get("explanation", ""),
        }
        for idx, q in enumerate(doc.get("questions", []))
    ]
    return {
        **serialize_assessment_summary(doc),
        "questions": admin_questions,
    }


async def get_assessment_for_admin(db: AsyncDatabase, identifier: str) -> dict[str, Any]:
    doc = None
    if ObjectId.is_valid(identifier):
        doc = await db[Collections.SKILL_ASSESSMENTS].find_one({"_id": ObjectId(identifier)})
    if doc is None:
        doc = await db[Collections.SKILL_ASSESSMENTS].find_one({"slug": identifier.strip().lower()})
    if doc is None:
        raise NotFoundError("Skill assessment not found.")
    return serialize_assessment_admin_detail(doc)


async def list_assessments(
    db: AsyncDatabase,
    *,
    job_role_slug: str | None = None,
    difficulty: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query: dict[str, Any] = {}
    if job_role_slug:
        query["job_role_slug"] = job_role_slug.strip().lower()
    if difficulty:
        query["difficulty"] = difficulty

    col = db[Collections.SKILL_ASSESSMENTS]
    total = await col.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await col.find(query)
        .sort("title", ASCENDING)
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
    return [serialize_assessment_summary(d) for d in docs], meta


async def get_assessment(db: AsyncDatabase, identifier: str) -> dict[str, Any]:
    doc = None
    if ObjectId.is_valid(identifier):
        doc = await db[Collections.SKILL_ASSESSMENTS].find_one({"_id": ObjectId(identifier)})
    if doc is None:
        doc = await db[Collections.SKILL_ASSESSMENTS].find_one({"slug": identifier.strip().lower()})
    if doc is None:
        raise NotFoundError("Skill assessment not found.")
    return serialize_assessment_detail(doc)


async def submit_assessment_answers(
    db: AsyncDatabase,
    *,
    user_id: str,
    assessment_id: str,
    answers: list[int],
) -> dict[str, Any]:
    doc = None
    if ObjectId.is_valid(assessment_id):
        doc = await db[Collections.SKILL_ASSESSMENTS].find_one({"_id": ObjectId(assessment_id)})
    if doc is None:
        doc = await db[Collections.SKILL_ASSESSMENTS].find_one({"slug": assessment_id.strip().lower()})
    if doc is None:
        raise NotFoundError("Skill assessment not found.")

    questions = doc.get("questions", [])
    if len(answers) != len(questions):
        raise BadRequestError(
            f"Expected {len(questions)} answers, received {len(answers)}."
        )

    correct_count = 0
    feedback: list[dict[str, Any]] = []
    skill_totals: dict[str, list[int]] = {}

    for idx, (question, selected) in enumerate(zip(questions, answers)):
        options = question.get("options", [])
        if selected < 0 or selected >= len(options):
            raise BadRequestError(f"Answer index {selected} is out of range for question {idx + 1}.")
        correct_idx = int(question["correct_index"])
        is_correct = selected == correct_idx
        if is_correct:
            correct_count += 1
        skill_name = question["skill_name"]
        skill_totals.setdefault(skill_name, [0, 0])
        skill_totals[skill_name][1] += 1
        if is_correct:
            skill_totals[skill_name][0] += 1
        feedback.append(
            {
                "index": idx,
                "skill_name": skill_name,
                "selected_index": selected,
                "correct_index": correct_idx,
                "is_correct": is_correct,
                "explanation": question.get("explanation", ""),
            }
        )

    total = len(questions)
    score_pct = round((correct_count / total) * 100, 1) if total > 0 else 0.0
    skill_scores = {
        skill: round((c / t) * 100, 1)
        for skill, (c, t) in sorted(skill_totals.items())
    }
    level = _assessed_level(score_pct)
    now = _utc_now()

    attempt_doc: dict[str, Any] = {
        "user_id": user_id,
        "record_type": "assessment_attempt",
        "skill_name": doc["title"],
        "assessment_id": str(doc["_id"]),
        "assessment_title": doc["title"],
        "score_percentage": score_pct,
        "correct_count": correct_count,
        "total_questions": total,
        "assessed_level": level,
        "skill_scores": skill_scores,
        "feedback": feedback,
        "updated_at": now,
        "submitted_at": now,
    }
    res = await db[Collections.PROGRESS_RECORDS].insert_one(attempt_doc)
    return {
        "id": str(res.inserted_id),
        "assessment_id": str(doc["_id"]),
        "assessment_title": doc["title"],
        "score_percentage": score_pct,
        "correct_count": correct_count,
        "total_questions": total,
        "assessed_level": level,
        "skill_scores": skill_scores,
        "feedback": feedback,
        "submitted_at": now,
    }


async def list_user_attempts(
    db: AsyncDatabase,
    *,
    user_id: str,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query = {"user_id": user_id, "record_type": "assessment_attempt"}
    col = db[Collections.PROGRESS_RECORDS]
    total = await col.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await col.find(query)
        .sort("submitted_at", DESCENDING)
        .skip(skip)
        .limit(page_size)
        .to_list(length=page_size)
    )
    items = [
        {
            "id": str(doc["_id"]),
            "assessment_id": doc["assessment_id"],
            "assessment_title": doc["assessment_title"],
            "score_percentage": doc["score_percentage"],
            "correct_count": doc["correct_count"],
            "total_questions": doc["total_questions"],
            "assessed_level": doc["assessed_level"],
            "skill_scores": doc.get("skill_scores", {}),
            "feedback": doc.get("feedback", []),
            "submitted_at": doc["submitted_at"],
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


async def create_assessment(
    db: AsyncDatabase,
    *,
    payload: AssessmentCreateRequest,
    admin_id: str,
) -> dict[str, Any]:
    for idx, q in enumerate(payload.questions):
        if q.correct_index >= len(q.options):
            raise BadRequestError(
                f"Question {idx + 1} correct_index must be smaller than the number of options."
            )
    role_slug = slugify(payload.title)
    if await db[Collections.SKILL_ASSESSMENTS].find_one({"slug": role_slug}) is not None:
        raise ConflictError(f"Assessment '{payload.title}' already exists.")

    now = _utc_now()
    doc: dict[str, Any] = {
        "slug": role_slug,
        "title": payload.title,
        "description": payload.description,
        "job_role_id": payload.job_role_id,
        "job_role_slug": payload.job_role_slug,
        "difficulty": payload.difficulty,
        "duration_minutes": payload.duration_minutes,
        "questions": [q.model_dump() for q in payload.questions],
        "created_at": now,
        "updated_at": now,
    }
    try:
        res = await db[Collections.SKILL_ASSESSMENTS].insert_one(doc)
        doc["_id"] = res.inserted_id
    except DuplicateKeyError as exc:
        raise ConflictError(f"Assessment '{payload.title}' already exists.") from exc

    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "assessment.create",
            "resource_type": "assessment",
            "resource_id": str(doc["_id"]),
            "details": {"title": doc["title"]},
            "created_at": now,
        }
    )
    return serialize_assessment_summary(doc)


async def update_assessment(
    db: AsyncDatabase,
    *,
    assessment_id: str,
    payload: AssessmentUpdateRequest,
    admin_id: str,
) -> dict[str, Any]:
    oid = _parse_object_id(assessment_id, "Assessment")
    existing = await db[Collections.SKILL_ASSESSMENTS].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Skill assessment not found.")

    updates: dict[str, Any] = {"updated_at": _utc_now()}
    data = payload.model_dump(exclude_unset=True)

    if "questions" in data and payload.questions is not None:
        for idx, q in enumerate(payload.questions):
            if q.correct_index >= len(q.options):
                raise BadRequestError(
                    f"Question {idx + 1} correct_index must be smaller than the number of options."
                )
        updates["questions"] = [q.model_dump() for q in payload.questions]

    if "title" in data and payload.title is not None:
        new_slug = slugify(payload.title)
        conflict = await db[Collections.SKILL_ASSESSMENTS].find_one(
            {"slug": new_slug, "_id": {"$ne": oid}}
        )
        if conflict is not None:
            raise ConflictError(f"Assessment '{payload.title}' already exists.")
        updates["title"] = payload.title
        updates["slug"] = new_slug

    for field in ("description", "job_role_id", "job_role_slug", "difficulty", "duration_minutes"):
        if field in data:
            updates[field] = data[field]

    await db[Collections.SKILL_ASSESSMENTS].update_one({"_id": oid}, {"$set": updates})
    updated = await db[Collections.SKILL_ASSESSMENTS].find_one({"_id": oid})
    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "assessment.update",
            "resource_type": "assessment",
            "resource_id": str(oid),
            "details": {"updated_fields": sorted(k for k in updates if k != "updated_at")},
            "created_at": _utc_now(),
        }
    )
    return serialize_assessment_admin_detail(updated)


async def delete_assessment(db: AsyncDatabase, *, assessment_id: str, admin_id: str) -> None:
    oid = _parse_object_id(assessment_id, "Assessment")
    existing = await db[Collections.SKILL_ASSESSMENTS].find_one({"_id": oid})
    if existing is None:
        raise NotFoundError("Skill assessment not found.")
    await db[Collections.SKILL_ASSESSMENTS].delete_one({"_id": oid})
    await db[Collections.ADMIN_LOGS].insert_one(
        {
            "admin_id": admin_id,
            "action": "assessment.delete",
            "resource_type": "assessment",
            "resource_id": str(oid),
            "details": {"title": existing["title"]},
            "created_at": _utc_now(),
        }
    )
