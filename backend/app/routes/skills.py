from fastapi import APIRouter, Depends, Query
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth, require_admin
from app.database.connection import get_database
from app.schemas.catalog import (
    CategoryCount,
    SkillCategory,
    SkillCreateRequest,
    SkillResponse,
    SkillUpdateRequest,
)
from app.schemas.common import ApiResponse, success_response
from app.services.catalog_service import (
    create_skill,
    delete_skill,
    get_skill_by_id,
    list_skill_categories,
    list_skills,
    update_skill,
)

router = APIRouter(prefix="/skills", tags=["Skills"])


@router.get("", response_model=ApiResponse[list[SkillResponse]], summary="Search and list skills")
async def get_skills(
    search: str | None = Query(default=None, max_length=100),
    category: SkillCategory | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_skills(
        db,
        search=search,
        category=category,
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Skills retrieved.", meta=meta)


@router.get(
    "/categories",
    response_model=ApiResponse[list[CategoryCount]],
    summary="List skill categories with counts",
)
async def get_skill_categories(
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    categories = await list_skill_categories(db)
    return success_response(data=categories, message="Skill categories retrieved.")


@router.get("/{skill_id}", response_model=ApiResponse[SkillResponse], summary="Get skill by ID")
async def get_skill(
    skill_id: str,
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    skill = await get_skill_by_id(db, skill_id)
    return success_response(data=skill, message="Skill retrieved.")


@router.post(
    "",
    status_code=201,
    response_model=ApiResponse[SkillResponse],
    summary="Create a skill (admin only)",
)
async def create_skill_route(
    payload: SkillCreateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    skill = await create_skill(db, payload=payload, admin_id=str(auth.user["_id"]))
    return success_response(data=skill, message="Skill created successfully.")


@router.put(
    "/{skill_id}",
    response_model=ApiResponse[SkillResponse],
    summary="Update a skill (admin only)",
)
async def update_skill_route(
    skill_id: str,
    payload: SkillUpdateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    skill = await update_skill(
        db,
        skill_id=skill_id,
        payload=payload,
        admin_id=str(auth.user["_id"]),
    )
    return success_response(data=skill, message="Skill updated successfully.")


@router.delete(
    "/{skill_id}",
    response_model=ApiResponse[None],
    summary="Delete a skill (admin only)",
)
async def delete_skill_route(
    skill_id: str,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_skill(db, skill_id=skill_id, admin_id=str(auth.user["_id"]))
    return success_response(message="Skill deleted successfully.")
