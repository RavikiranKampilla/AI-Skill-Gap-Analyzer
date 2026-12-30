from fastapi import APIRouter, Depends, Query
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth, require_admin
from app.database.connection import get_database
from app.schemas.catalog import (
    CategoryCount,
    ExperienceLevel,
    JobRoleCreateRequest,
    JobRoleResponse,
    JobRoleUpdateRequest,
    RoleCategory,
)
from app.schemas.common import ApiResponse, success_response
from app.services.catalog_service import (
    create_job_role,
    delete_job_role,
    get_job_role,
    list_job_role_categories,
    list_job_roles,
    update_job_role,
)

router = APIRouter(prefix="/job-roles", tags=["Job Roles"])


@router.get("", response_model=ApiResponse[list[JobRoleResponse]], summary="Search and list job roles")
async def get_job_roles(
    search: str | None = Query(default=None, max_length=100),
    category: RoleCategory | None = Query(default=None),
    experience_level: ExperienceLevel | None = Query(default=None),
    skill: str | None = Query(default=None, max_length=80),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_job_roles(
        db,
        search=search,
        category=category,
        experience_level=experience_level,
        skill=skill,
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Job roles retrieved.", meta=meta)


@router.get(
    "/categories",
    response_model=ApiResponse[list[CategoryCount]],
    summary="List job role categories with counts",
)
async def get_job_role_categories(
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    categories = await list_job_role_categories(db)
    return success_response(data=categories, message="Job role categories retrieved.")


@router.get(
    "/{role_id_or_slug}",
    response_model=ApiResponse[JobRoleResponse],
    summary="Get job role by ID or slug",
)
async def get_job_role_route(
    role_id_or_slug: str,
    _: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    role = await get_job_role(db, role_id_or_slug)
    return success_response(data=role, message="Job role retrieved.")


@router.post(
    "",
    status_code=201,
    response_model=ApiResponse[JobRoleResponse],
    summary="Create a job role (admin only)",
)
async def create_job_role_route(
    payload: JobRoleCreateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    role = await create_job_role(db, payload=payload, admin_id=str(auth.user["_id"]))
    return success_response(data=role, message="Job role created successfully.")


@router.put(
    "/{role_id}",
    response_model=ApiResponse[JobRoleResponse],
    summary="Update a job role (admin only)",
)
async def update_job_role_route(
    role_id: str,
    payload: JobRoleUpdateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    role = await update_job_role(
        db,
        role_id=role_id,
        payload=payload,
        admin_id=str(auth.user["_id"]),
    )
    return success_response(data=role, message="Job role updated successfully.")


@router.delete(
    "/{role_id}",
    response_model=ApiResponse[None],
    summary="Delete a job role (admin only)",
)
async def delete_job_role_route(
    role_id: str,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_job_role(db, role_id=role_id, admin_id=str(auth.user["_id"]))
    return success_response(message="Job role deleted successfully.")
