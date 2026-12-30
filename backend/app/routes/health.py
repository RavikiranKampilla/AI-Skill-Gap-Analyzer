from datetime import datetime, timezone

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.database.connection import ping_database
from app.schemas.common import ApiResponse, ErrorResponse, HealthData, success_response

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("", response_model=ApiResponse[HealthData], summary="API liveness check")
async def health_check() -> dict:
    """Confirm the API process is running and report current database status."""
    settings = get_settings()
    db_connected = await ping_database()
    data = HealthData(
        status="ok",
        environment=settings.app_env,
        version=settings.app_version,
        database="connected" if db_connected else "disconnected",
        timestamp=datetime.now(timezone.utc),
    )
    return success_response(data=data.model_dump(mode="json"), message="Service is running.")


@router.get(
    "/ready",
    response_model=ApiResponse[HealthData],
    responses={503: {"model": ErrorResponse, "description": "Database unavailable"}},
    summary="API readiness check",
)
async def readiness_check() -> JSONResponse | dict:
    """Return 200 when the API and MongoDB are both ready to serve requests."""
    settings = get_settings()
    db_connected = await ping_database()
    data = HealthData(
        status="ready" if db_connected else "degraded",
        environment=settings.app_env,
        version=settings.app_version,
        database="connected" if db_connected else "disconnected",
        timestamp=datetime.now(timezone.utc),
    )
    if not db_connected:
        body = ErrorResponse(
            message="Service is not ready: database is unreachable.",
            errors=data.model_dump(mode="json"),
        ).model_dump()
        return JSONResponse(status_code=503, content=body)

    return success_response(data=data.model_dump(mode="json"), message="Service is ready.")
