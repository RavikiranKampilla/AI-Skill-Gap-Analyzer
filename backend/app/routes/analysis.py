from fastapi import APIRouter, Depends, Query
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth
from app.database.connection import get_database
from app.schemas.analysis import (
    CurrentSkillAssessmentRequest,
    CurrentSkillAssessmentResponse,
    HistoryEntryResponse,
    JobDescriptionAnalysisRequest,
    JobDescriptionAnalysisResponse,
    RoleComparisonRequest,
    RoleComparisonResponse,
    SkillExtractionRequest,
    SkillExtractionResponse,
    SkillGapAnalysisResponse,
    SkillGapRequest,
    SkillTrendResponse,
)
from app.schemas.common import ApiResponse, success_response
from app.services.gap_analysis_service import (
    analyze_jd_service,
    assess_current_skills_service,
    compare_career_roles,
    delete_history_entry,
    extract_skills_endpoint_service,
    get_owned_analysis,
    get_skill_trends,
    list_analysis_history,
    run_skill_gap_analysis,
    serialize_analysis,
)

router = APIRouter(prefix="/analysis", tags=["Analysis & Skill Gap"])


@router.post(
    "/extract-skills",
    response_model=ApiResponse[SkillExtractionResponse],
    summary="Extract evidence-backed skills from a resume or text",
)
async def extract_skills_route(
    payload: SkillExtractionRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await extract_skills_endpoint_service(
        db,
        user_id=str(auth.user["_id"]),
        resume_id=payload.resume_id,
        text=payload.text,
        use_semantic=payload.use_semantic,
    )
    return success_response(data=result, message="Skills extracted successfully.")


@router.post(
    "/job-description",
    response_model=ApiResponse[JobDescriptionAnalysisResponse],
    summary="Analyze a job description for required and preferred skills",
)
async def analyze_job_description_route(
    payload: JobDescriptionAnalysisRequest,
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await analyze_jd_service(
        db,
        title=payload.title,
        job_description=payload.job_description,
        use_semantic=payload.use_semantic,
    )
    return success_response(data=result, message="Job description analyzed.")


@router.post(
    "/current-skills",
    response_model=ApiResponse[CurrentSkillAssessmentResponse],
    summary="Assess current user skills and proficiency levels",
)
async def assess_current_skills_route(
    payload: CurrentSkillAssessmentRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await assess_current_skills_service(
        db,
        user_id=str(auth.user["_id"]),
        resume_id=payload.resume_id,
        include_profile_skills=payload.include_profile_skills,
        use_semantic=payload.use_semantic,
    )
    return success_response(data=result, message="Current skill assessment completed.")


@router.post(
    "/skill-gap",
    status_code=201,
    response_model=ApiResponse[SkillGapAnalysisResponse],
    summary="Run a deterministic skill gap analysis against a job role or JD",
)
async def skill_gap_route(
    payload: SkillGapRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await run_skill_gap_analysis(
        db,
        user_id=str(auth.user["_id"]),
        resume_id=payload.resume_id,
        job_role_id=payload.job_role_id,
        job_description=payload.job_description,
        job_title=payload.job_title,
        include_profile_skills=payload.include_profile_skills,
        use_semantic=payload.use_semantic,
    )
    return success_response(data=result, message="Skill gap analysis completed.")


@router.post(
    "/compare-roles",
    response_model=ApiResponse[RoleComparisonResponse],
    summary="Compare readiness across 2–5 career roles",
)
async def compare_roles_route(
    payload: RoleComparisonRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await compare_career_roles(
        db,
        user_id=str(auth.user["_id"]),
        job_role_ids=payload.job_role_ids,
        resume_id=payload.resume_id,
        include_profile_skills=payload.include_profile_skills,
        use_semantic=payload.use_semantic,
    )
    return success_response(data=result, message="Career role comparison completed.")


@router.get(
    "/trends",
    response_model=ApiResponse[SkillTrendResponse],
    summary="Get skill readiness trends and common missing skills",
)
async def trends_route(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await get_skill_trends(db, user_id=str(auth.user["_id"]))
    return success_response(data=result, message="Skill trends retrieved.")


@router.get(
    "/history",
    response_model=ApiResponse[list[HistoryEntryResponse]],
    summary="Get paginated analysis history for the current user",
)
async def history_route(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_analysis_history(
        db,
        user_id=str(auth.user["_id"]),
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Analysis history retrieved.", meta=meta)


@router.delete(
    "/history/{history_id}",
    response_model=ApiResponse[None],
    summary="Delete an analysis history entry",
)
async def delete_history_route(
    history_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_history_entry(db, user_id=str(auth.user["_id"]), history_id=history_id)
    return success_response(message="Analysis history entry deleted.")


@router.get(
    "/{analysis_id}",
    response_model=ApiResponse[SkillGapAnalysisResponse],
    summary="Get a saved skill gap analysis by ID",
)
async def get_analysis_route(
    analysis_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    doc = await get_owned_analysis(
        db,
        user_id=str(auth.user["_id"]),
        analysis_id=analysis_id,
        allow_admin=(auth.role == "admin"),
    )
    return success_response(data=serialize_analysis(doc), message="Analysis retrieved.")
