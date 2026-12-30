import re
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import Response
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth
from app.database.connection import get_database
from app.schemas.common import ApiResponse, success_response
from app.schemas.resume import ResumeDetail, ResumeSummary
from app.services.resume_service import (
    delete_user_resume,
    download_user_resume,
    get_user_resume,
    list_user_resumes,
    upload_and_parse_resume,
)

router = APIRouter(prefix="/resumes", tags=["Resumes"])


def _safe_content_disposition(filename: str) -> str:
    ascii_fallback = re.sub(r"[^A-Za-z0-9._-]", "_", filename) or "resume"
    return f"attachment; filename=\"{ascii_fallback}\"; filename*=UTF-8''{quote(filename)}"


@router.post(
    "",
    status_code=201,
    response_model=ApiResponse[ResumeDetail],
    summary="Upload and parse a PDF or DOCX resume",
)
async def upload_resume(
    file: UploadFile = File(...),
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    resume = await upload_and_parse_resume(
        db,
        user_id=str(auth.user["_id"]),
        upload_file=file,
    )
    return success_response(data=resume, message="Resume uploaded and parsed successfully.")


@router.get(
    "",
    response_model=ApiResponse[list[ResumeSummary]],
    summary="List uploaded resumes for the current user",
)
async def list_resumes(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    items, meta = await list_user_resumes(
        db,
        user_id=str(auth.user["_id"]),
        page=page,
        page_size=page_size,
    )
    return success_response(data=items, message="Resumes retrieved.", meta=meta)


@router.get(
    "/{resume_id}",
    response_model=ApiResponse[ResumeDetail],
    summary="Get parsed resume details by ID",
)
async def get_resume(
    resume_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    resume = await get_user_resume(db, user_id=str(auth.user["_id"]), resume_id=resume_id)
    return success_response(data=resume, message="Resume retrieved.")


@router.get(
    "/{resume_id}/download",
    summary="Download original resume file",
    responses={200: {"content": {"application/octet-stream": {}}}},
)
async def download_resume(
    resume_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> Response:
    content, filename, content_type = await download_user_resume(
        db,
        user_id=str(auth.user["_id"]),
        resume_id=resume_id,
    )
    return Response(
        content=content,
        media_type=content_type,
        headers={
            "Content-Disposition": _safe_content_disposition(filename),
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete(
    "/{resume_id}",
    response_model=ApiResponse[None],
    summary="Delete a resume and its stored file",
)
async def delete_resume(
    resume_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    await delete_user_resume(db, user_id=str(auth.user["_id"]), resume_id=resume_id)
    return success_response(message="Resume deleted successfully.")
