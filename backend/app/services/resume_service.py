import math
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from fastapi import UploadFile
from pymongo import DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.exceptions import NotFoundError, PayloadTooLargeError
from app.models.collections import Collections
from app.schemas.common import PaginationMeta
from app.services.resume_parser_service import parse_resume_content
from app.services.storage_service import (
    delete_resume_file,
    read_resume_file,
    save_resume_file,
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_object_id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise NotFoundError("Resume not found.")
    return ObjectId(value)


def serialize_resume_summary(doc: dict[str, Any]) -> dict[str, Any]:
    parsed = doc.get("parsed_data", {})
    return {
        "id": str(doc["_id"]),
        "original_filename": doc["original_filename"],
        "content_type": doc["content_type"],
        "file_extension": doc["file_extension"],
        "file_size_bytes": doc["file_size_bytes"],
        "parse_status": doc["parse_status"],
        "word_count": parsed.get("word_count", 0),
        "page_count": parsed.get("page_count"),
        "uploaded_at": doc["uploaded_at"],
    }


def serialize_resume_detail(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        **serialize_resume_summary(doc),
        "extracted_text": doc.get("extracted_text", ""),
        "parsed_data": doc.get("parsed_data", {}),
    }


async def upload_and_parse_resume(
    db: AsyncDatabase,
    *,
    user_id: str,
    upload_file: UploadFile,
) -> dict[str, Any]:
    """Validate, store, parse, and persist an uploaded PDF or DOCX resume."""
    settings = get_settings()
    max_bytes = settings.max_upload_size_bytes
    content = await upload_file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise PayloadTooLargeError(
            f"File exceeds the maximum allowed size of {settings.max_upload_size_mb} MB."
        )

    stored = save_resume_file(
        user_id=user_id,
        filename=upload_file.filename,
        content=content,
        content_type=upload_file.content_type,
    )

    try:
        extracted_text, parsed_data, parse_status = parse_resume_content(
            content,
            stored.file_extension,
        )
    except Exception:
        # Remove stored file if parsing fails so no orphan files remain on disk.
        delete_resume_file(stored.storage_key)
        raise

    now = _utc_now()
    doc: dict[str, Any] = {
        "user_id": user_id,
        "original_filename": stored.original_filename,
        "storage_key": stored.storage_key,
        "content_type": stored.content_type,
        "file_extension": stored.file_extension,
        "file_size_bytes": stored.file_size_bytes,
        "parse_status": parse_status,
        "extracted_text": extracted_text,
        "parsed_data": parsed_data,
        "uploaded_at": now,
        "updated_at": now,
    }
    result = await db[Collections.RESUMES].insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_resume_detail(doc)


async def list_user_resumes(
    db: AsyncDatabase,
    *,
    user_id: str,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query = {"user_id": user_id}
    collection = db[Collections.RESUMES]
    total = await collection.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await collection.find(query)
        .sort("uploaded_at", DESCENDING)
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
    return [serialize_resume_summary(doc) for doc in docs], meta


async def _get_owned_resume_doc(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str,
) -> dict[str, Any]:
    oid = _parse_object_id(resume_id)
    doc = await db[Collections.RESUMES].find_one({"_id": oid, "user_id": user_id})
    if doc is None:
        raise NotFoundError("Resume not found.")
    return doc


async def get_user_resume(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str,
) -> dict[str, Any]:
    doc = await _get_owned_resume_doc(db, user_id=user_id, resume_id=resume_id)
    return serialize_resume_detail(doc)


async def download_user_resume(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str,
) -> tuple[bytes, str, str]:
    doc = await _get_owned_resume_doc(db, user_id=user_id, resume_id=resume_id)
    content = read_resume_file(doc["storage_key"])
    return content, doc["original_filename"], doc["content_type"]


async def delete_user_resume(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str,
) -> None:
    doc = await _get_owned_resume_doc(db, user_id=user_id, resume_id=resume_id)
    await db[Collections.RESUMES].delete_one({"_id": doc["_id"], "user_id": user_id})
    delete_resume_file(doc["storage_key"])
