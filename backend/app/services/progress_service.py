from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo import DESCENDING, ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.core.exceptions import NotFoundError
from app.models.collections import Collections
from app.schemas.learning import ProgressUpsertRequest
from app.services.catalog_service import normalize_name


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _serialize_progress(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "user_id": doc["user_id"],
        "skill_name": doc["skill_name"],
        "normalized_name": doc["normalized_name"],
        "current_level": doc["current_level"],
        "target_level": doc["target_level"],
        "status": doc["status"],
        "completion_percentage": int(doc.get("completion_percentage", 0)),
        "notes": doc.get("notes"),
        "updated_at": doc["updated_at"],
    }


async def upsert_skill_progress(
    db: AsyncDatabase,
    *,
    user_id: str,
    payload: ProgressUpsertRequest,
) -> dict[str, Any]:
    norm = normalize_name(payload.skill_name)
    now = _utc_now()
    completion = 100 if payload.status == "completed" else payload.completion_percentage
    status = "completed" if completion == 100 else payload.status

    doc = await db[Collections.PROGRESS_RECORDS].find_one_and_update(
        {
            "user_id": user_id,
            "record_type": "skill_progress",
            "normalized_name": norm,
        },
        {
            "$set": {
                "skill_name": payload.skill_name.strip(),
                "normalized_name": norm,
                "current_level": payload.current_level,
                "target_level": payload.target_level,
                "status": status,
                "completion_percentage": completion,
                "notes": payload.notes.strip() if payload.notes else None,
                "updated_at": now,
            },
            "$setOnInsert": {
                "user_id": user_id,
                "record_type": "skill_progress",
                "created_at": now,
            },
        },
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return _serialize_progress(doc)


async def get_progress_summary(db: AsyncDatabase, *, user_id: str) -> dict[str, Any]:
    col = db[Collections.PROGRESS_RECORDS]
    docs = (
        await col.find({"user_id": user_id, "record_type": "skill_progress"})
        .sort("updated_at", DESCENDING)
        .to_list(length=200)
    )
    attempts_count = await col.count_documents(
        {"user_id": user_id, "record_type": "assessment_attempt"}
    )

    records = [_serialize_progress(d) for d in docs]
    completed = sum(1 for r in records if r["status"] == "completed")
    in_progress = sum(1 for r in records if r["status"] == "in_progress")
    not_started = sum(1 for r in records if r["status"] == "not_started")
    avg_pct = (
        round(sum(r["completion_percentage"] for r in records) / len(records), 1)
        if records
        else 0.0
    )
    return {
        "total_skills": len(records),
        "completed": completed,
        "in_progress": in_progress,
        "not_started": not_started,
        "average_completion_percentage": avg_pct,
        "assessment_attempts_count": attempts_count,
        "records": records,
    }


async def delete_progress_record(
    db: AsyncDatabase,
    *,
    user_id: str,
    record_id: str,
) -> None:
    if not ObjectId.is_valid(record_id):
        raise NotFoundError("Progress record not found.")
    res = await db[Collections.PROGRESS_RECORDS].delete_one(
        {
            "_id": ObjectId(record_id),
            "user_id": user_id,
            "record_type": "skill_progress",
        }
    )
    if res.deleted_count == 0:
        raise NotFoundError("Progress record not found.")
