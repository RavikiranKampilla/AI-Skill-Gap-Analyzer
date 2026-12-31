from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, require_admin
from app.database.connection import get_database
from app.schemas.auth import UserSummary
from app.schemas.common import ApiResponse, success_response
from app.services.admin_service import (
    get_admin_overview,
    get_admin_user_detail,
    list_admin_activity,
    list_admin_logs,
    list_admin_users,
    update_user_role,
    update_user_status,
)

router = APIRouter(prefix="/admin", tags=["Admin Dashboard"])


class RoleUpdateRequest(BaseModel):
    role: Literal["user", "admin"]


class StatusUpdateRequest(BaseModel):
    is_active: bool


@router.get("/overview", response_model=ApiResponse[dict], summary="Platform KPI overview (admin only)")
async def admin_overview(
    _: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    data = await get_admin_overview(db)
    return success_response(data=data, message="Admin overview retrieved.")


@router.get(
    "/users",
    response_model=ApiResponse[list[UserSummary]],
    summary="Search and list platform users (admin only)",
)
async def admin_users(
    search: str | None = Query(default=None, max_length=100),
    role: Literal["user", "admin"] | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_admin_users(
        db,
        search=search,
        role=role,
        is_active=is_active,
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Users retrieved.", meta=meta)


@router.get(
    "/users/{user_id}",
    response_model=ApiResponse[dict],
    summary="Get detailed user info, profile, and activity counts (admin only)",
)
async def admin_user_detail(
    user_id: str,
    _: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    data = await get_admin_user_detail(db, target_user_id=user_id)
    return success_response(data=data, message="User details retrieved.")


@router.patch(
    "/users/{user_id}/role",
    response_model=ApiResponse[UserSummary],
    summary="Change a user's role (admin only)",
)
async def admin_update_role(
    user_id: str,
    payload: RoleUpdateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    user = await update_user_role(
        db,
        target_user_id=user_id,
        new_role=payload.role,
        admin_id=str(auth.user["_id"]),
    )
    return success_response(data=user, message="User role updated.")


@router.patch(
    "/users/{user_id}/status",
    response_model=ApiResponse[UserSummary],
    summary="Activate or deactivate a user account (admin only)",
)
async def admin_update_status(
    user_id: str,
    payload: StatusUpdateRequest,
    auth: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    user = await update_user_status(
        db,
        target_user_id=user_id,
        is_active=payload.is_active,
        admin_id=str(auth.user["_id"]),
    )
    return success_response(data=user, message="User status updated.")


@router.get("/activity", response_model=ApiResponse[list[dict]], summary="Recent analysis activity (admin only)")
async def admin_activity(
    search: str | None = Query(default=None, max_length=100),
    target_source: Literal["job_role", "job_description"] | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_admin_activity(
        db,
        search=search,
        target_source=target_source,
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Activity retrieved.", meta=meta)


@router.get("/logs", response_model=ApiResponse[list[dict]], summary="Admin audit logs (admin only)")
async def admin_logs(
    action: str | None = Query(default=None, max_length=80),
    admin_id: str | None = Query(default=None, max_length=80),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthContext = Depends(require_admin),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_admin_logs(
        db,
        action=action,
        admin_id=admin_id,
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Audit logs retrieved.", meta=meta)
