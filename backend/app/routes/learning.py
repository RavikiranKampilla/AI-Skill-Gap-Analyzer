from fastapi import APIRouter, Depends, Query
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth, require_admin
from app.database.connection import get_database
from app.schemas.common import ApiResponse, success_response
from app.schemas.learning import (
    CourseCreateRequest,
    CourseResponse,
    CourseUpdateRequest,
    DifficultyLevel,
    LearningRoadmapResponse,
    RecommendationRequest,
    RecommendationResponse,
    RoadmapMilestoneUpdateRequest,
    RoadmapRequest,
)
from app.services.learning_service import (
    create_course,
    delete_course,
    delete_user_roadmap,
    generate_recommendations_service,
    generate_roadmap_service,
    get_user_roadmap,
    list_courses,
    list_user_roadmaps,
    recommend_courses_for_analysis,
    update_course,
    update_roadmap_milestone,
)

recommendations_router = APIRouter(prefix="/recommendations", tags=["AI Recommendations"])
roadmaps_router = APIRouter(prefix="/roadmaps", tags=["Learning Roadmaps"])
courses_router = APIRouter(prefix="/courses", tags=["Courses"])


@recommendations_router.post(
    "",
    response_model=ApiResponse[RecommendationResponse],
    summary="Generate AI-powered recommendations grounded in a skill gap analysis",
)
async def create_recommendations(
    payload: RecommendationRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    result = await generate_recommendations_service(
        db,
        user_id=str(auth.user["_id"]),
        analysis_id=payload.analysis_id,
    )
    return success_response(data=result, message="Recommendations generated.")


@roadmaps_router.post(
    "",
    status_code=201,
    response_model=ApiResponse[LearningRoadmapResponse],
    summary="Generate and save a personalized learning roadmap",
)
async def create_roadmap(
    payload: RoadmapRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    roadmap = await generate_roadmap_service(
        db,
        user_id=str(auth.user["_id"]),
        analysis_id=payload.analysis_id,
        duration_weeks=payload.duration_weeks,
        hours_per_week=payload.hours_per_week,
    )
    return success_response(data=roadmap, message="Learning roadmap generated.")


@roadmaps_router.get(
    "",
    response_model=ApiResponse[list[LearningRoadmapResponse]],
    summary="List learning roadmaps for the current user",
)
async def get_roadmaps(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_user_roadmaps(
        db,
        user_id=str(auth.user["_id"]),
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Learning roadmaps retrieved.", meta=meta)


@roadmaps_router.get(
    "/{roadmap_id}",
    response_model=ApiResponse[LearningRoadmapResponse],
    summary="Get a learning roadmap by ID",
)
async def get_roadmap(
    roadmap_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    roadmap = await get_user_roadmap(db, user_id=str(auth.user["_id"]), roadmap_id=roadmap_id)
    return success_response(data=roadmap, message="Learning roadmap retrieved.")


@roadmaps_router.patch(
    "/{roadmap_id}/milestones/{week}",
    response_model=ApiResponse[LearningRoadmapResponse],
    summary="Mark a roadmap week milestone completed or incomplete",
)
async def patch_roadmap_milestone(
    roadmap_id: str,
    week: int,
    payload: RoadmapMilestoneUpdateRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    roadmap = await update_roadmap_milestone(
        db,
        user_id=str(auth.user["_id"]),
        roadmap_id=roadmap_id,
        week=week,
        completed=payload.completed,
    )
    return success_response(data=roadmap, message="Milestone updated.")


@roadmaps_router.delete(
    "/{roadmap_id}",
    response_model=ApiResponse[None],
    summary="Delete a learning roadmap",
)
async def delete_roadmap(
    roadmap_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_user_roadmap(db, user_id=str(auth.user["_id"]), roadmap_id=roadmap_id)
    return success_response(message="Learning roadmap deleted.")


@courses_router.get(
    "",
    response_model=ApiResponse[list[CourseResponse]],
    summary="Search and list courses",
)
async def get_courses(
    search: str | None = Query(default=None, max_length=100),
    skill: str | None = Query(default=None, max_length=80),
    difficulty: DifficultyLevel | None = Query(default=None),
    is_free: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_courses(
        db,
        search=search,
        skill=skill,
        difficulty=difficulty,
        is_free=is_free,
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Courses retrieved.", meta=meta)


@courses_router.get(
    "/recommended",
    response_model=ApiResponse[list[CourseResponse]],
    summary="Recommend courses matching skill gaps from an analysis",
)
async def get_recommended_courses(
    analysis_id: str = Query(...),
    limit: int = Query(default=10, ge=1, le=30),
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items = await recommend_courses_for_analysis(
        db,
        user_id=str(auth.user["_id"]),
        analysis_id=analysis_id,
        limit=limit,
    )
    return success_response(data=items, message="Recommended courses retrieved.")


@courses_router.post(
    "",
    status_code=201,
    response_model=ApiResponse[CourseResponse],
    summary="Create a course (admin only)",
)
async def create_course_route(
    payload: CourseCreateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    course = await create_course(db, payload=payload, admin_id=str(auth.user["_id"]))
    return success_response(data=course, message="Course created successfully.")


@courses_router.put(
    "/{course_id}",
    response_model=ApiResponse[CourseResponse],
    summary="Update a course (admin only)",
)
async def update_course_route(
    course_id: str,
    payload: CourseUpdateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    course = await update_course(
        db,
        course_id=course_id,
        payload=payload,
        admin_id=str(auth.user["_id"]),
    )
    return success_response(data=course, message="Course updated successfully.")


@courses_router.delete(
    "/{course_id}",
    response_model=ApiResponse[None],
    summary="Delete a course (admin only)",
)
async def delete_course_route(
    course_id: str,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_course(db, course_id=course_id, admin_id=str(auth.user["_id"]))
    return success_response(message="Course deleted successfully.")
