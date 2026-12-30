from fastapi import APIRouter, Depends
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth
from app.database.connection import get_database
from app.schemas.common import ApiResponse, success_response
from app.schemas.learning import (
    ProgressRecordResponse,
    ProgressSummaryResponse,
    ProgressUpsertRequest,
)
from app.services.progress_service import (
    delete_progress_record,
    get_progress_summary,
    upsert_skill_progress,
)

router = APIRouter(prefix="/progress", tags=["Progress Tracking"])


@router.get(
    "",
    response_model=ApiResponse[ProgressSummaryResponse],
    summary="Get skill progress summary and records for the current user",
)
async def get_progress(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    summary = await get_progress_summary(db, user_id=str(auth.user["_id"]))
    return success_response(data=summary, message="Progress retrieved.")


@router.put(
    "",
    response_model=ApiResponse[ProgressRecordResponse],
    summary="Create or update progress for a skill",
)
async def put_progress(
    payload: ProgressUpsertRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    record = await upsert_skill_progress(db, user_id=str(auth.user["_id"]), payload=payload)
    return success_response(data=record, message="Progress saved.")


@router.delete(
    "/{record_id}",
    response_model=ApiResponse[None],
    summary="Delete a skill progress record",
)
async def delete_progress(
    record_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_progress_record(db, user_id=str(auth.user["_id"]), record_id=record_id)
    return success_response(message="Progress record deleted.")
