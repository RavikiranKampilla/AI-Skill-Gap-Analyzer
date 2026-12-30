from fastapi import APIRouter, Depends
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth
from app.database.connection import get_database
from app.schemas.common import ApiResponse, success_response
from app.schemas.profile import ProfileResponse, ProfileUpdateRequest
from app.services.profile_service import get_user_profile, update_user_profile

router = APIRouter(prefix="/profile", tags=["Profile"])


@router.get("", response_model=ApiResponse[ProfileResponse], summary="Get current user profile")
async def get_profile(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    profile = await get_user_profile(db, auth.user)
    return success_response(data=profile, message="Profile retrieved.")


@router.put("", response_model=ApiResponse[ProfileResponse], summary="Update current user profile")
async def update_profile(
    payload: ProfileUpdateRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    profile = await update_user_profile(db, user=auth.user, payload=payload)
    return success_response(data=profile, message="Profile updated successfully.")
