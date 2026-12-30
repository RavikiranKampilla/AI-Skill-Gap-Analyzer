import re
from urllib.parse import quote

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from pymongo import DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.core.dependencies import AuthContext, get_current_auth
from app.database.connection import get_database
from app.models.collections import Collections
from app.services.gap_analysis_service import get_owned_analysis
from app.services.report_service import generate_skill_gap_pdf

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get(
    "/analysis/{analysis_id}/pdf",
    summary="Download a skill gap analysis report as PDF",
    responses={200: {"content": {"application/pdf": {}}}},
)
async def download_analysis_pdf(
    analysis_id: str,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncDatabase = Depends(get_database),
) -> Response:
    analysis = await get_owned_analysis(
        db,
        user_id=str(auth.user["_id"]),
        analysis_id=analysis_id,
        allow_admin=(auth.role == "admin"),
    )
    roadmap = await db[Collections.LEARNING_ROADMAPS].find_one(
        {"analysis_id": analysis_id, "user_id": analysis["user_id"]},
        sort=[("created_at", DESCENDING)],
    )

    pdf_bytes = generate_skill_gap_pdf(
        user_name=auth.user["name"],
        user_email=auth.user["email"],
        analysis=analysis,
        roadmap=roadmap,
    )
    safe_role = re.sub(r"[^A-Za-z0-9_-]+", "-", analysis["job_role_name"]).strip("-").lower() or "report"
    filename = f"skill-gap-report-{safe_role}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=\"{filename}\"; filename*=UTF-8''{quote(filename)}",
            "X-Content-Type-Options": "nosniff",
        },
    )
