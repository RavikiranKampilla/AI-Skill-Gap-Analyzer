from fastapi import APIRouter, Depends, Query
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth, require_admin
from app.database.connection import get_database
from app.schemas.common import ApiResponse, success_response
from app.schemas.learning import (
    AssessmentAdminDetailResponse,
    AssessmentAttemptResponse,
    AssessmentCreateRequest,
    AssessmentDetailResponse,
    AssessmentSubmitRequest,
    AssessmentSummaryResponse,
    AssessmentUpdateRequest,
    DifficultyLevel,
)
from app.services.assessment_service import (
    create_assessment,
    delete_assessment,
    get_assessment,
    get_assessment_for_admin,
    list_assessments,
    list_user_attempts,
    submit_assessment_answers,
    update_assessment,
)

router = APIRouter(prefix="/assessments", tags=["Skill Assessments"])


@router.get(
    "",
    response_model=ApiResponse[list[AssessmentSummaryResponse]],
    summary="List available skill assessment tests",
)
async def get_assessments(
    job_role_slug: str | None = Query(default=None, max_length=100),
    difficulty: DifficultyLevel | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_assessments(
        db,
        job_role_slug=job_role_slug,
        difficulty=difficulty,
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Assessments retrieved.", meta=meta)


@router.get(
    "/attempts/me",
    response_model=ApiResponse[list[AssessmentAttemptResponse]],
    summary="List current user's assessment attempts",
)
async def get_my_attempts(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_user_attempts(
        db,
        user_id=str(auth.user["_id"]),
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Assessment attempts retrieved.", meta=meta)


@router.get(
    "/{assessment_id_or_slug}/manage",
    response_model=ApiResponse[AssessmentAdminDetailResponse],
    summary="Get full assessment including answer keys (admin only)",
)
async def get_assessment_manage_route(
    assessment_id_or_slug: str,
    _: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    data = await get_assessment_for_admin(db, assessment_id_or_slug)
    return success_response(data=data, message="Assessment retrieved for management.")


@router.get(
    "/{assessment_id_or_slug}",
    response_model=ApiResponse[AssessmentDetailResponse],
    summary="Get an assessment's questions (answers withheld)",
)
async def get_assessment_route(
    assessment_id_or_slug: str,
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    data = await get_assessment(db, assessment_id_or_slug)
    return success_response(data=data, message="Assessment retrieved.")


@router.post(
    "/{assessment_id_or_slug}/submit",
    status_code=201,
    response_model=ApiResponse[AssessmentAttemptResponse],
    summary="Submit answers and receive server-graded feedback",
)
async def submit_assessment_route(
    assessment_id_or_slug: str,
    payload: AssessmentSubmitRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await submit_assessment_answers(
        db,
        user_id=str(auth.user["_id"]),
        assessment_id=assessment_id_or_slug,
        answers=payload.answers,
    )
    return success_response(data=result, message="Assessment graded successfully.")


@router.post(
    "",
    status_code=201,
    response_model=ApiResponse[AssessmentSummaryResponse],
    summary="Create a skill assessment test (admin only)",
)
async def create_assessment_route(
    payload: AssessmentCreateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    created = await create_assessment(db, payload=payload, admin_id=str(auth.user["_id"]))
    return success_response(data=created, message="Assessment created successfully.")


@router.put(
    "/{assessment_id}",
    response_model=ApiResponse[AssessmentAdminDetailResponse],
    summary="Update a skill assessment test (admin only)",
)
async def update_assessment_route(
    assessment_id: str,
    payload: AssessmentUpdateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    updated = await update_assessment(
        db,
        assessment_id=assessment_id,
        payload=payload,
        admin_id=str(auth.user["_id"]),
    )
    return success_response(data=updated, message="Assessment updated successfully.")


@router.delete(
    "/{assessment_id}",
    response_model=ApiResponse[None],
    summary="Delete a skill assessment test (admin only)",
)
async def delete_assessment_route(
    assessment_id: str,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_assessment(db, assessment_id=assessment_id, admin_id=str(auth.user["_id"]))
    return success_response(message="Assessment deleted successfully.")
