import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.database.connection import close_database_connection, connect_to_database, get_database
from app.database.indexes import ensure_indexes
from app.middleware.error_handler import register_exception_handlers
from app.middleware.request_logging import RequestLoggingMiddleware
from app.routes.admin import router as admin_router
from app.routes.analysis import router as analysis_router
from app.routes.assessments import router as assessments_router
from app.routes.auth import router as auth_router
from app.routes.health import router as health_router
from app.routes.job_roles import router as job_roles_router
from app.routes.learning import (
    courses_router,
    recommendations_router,
    roadmaps_router,
)
from app.routes.profile import router as profile_router
from app.routes.progress import router as progress_router
from app.routes.reports import router as reports_router
from app.routes.resumes import router as resumes_router
from app.routes.sessions import router as sessions_router
from app.routes.skills import router as skills_router
from app.services.firebase_service import initialize_firebase


def _configure_logging(level: str) -> None:
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    )


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    initialize_firebase()

    connected = await connect_to_database()
    if connected:
        await ensure_indexes(get_database())

    yield

    await close_database_connection()


def create_app() -> FastAPI:
    settings = get_settings()
    _configure_logging(settings.log_level)

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="REST API backend for the AI-Based Skill Gap Analyzer System.",
        debug=settings.debug,
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.frontend_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=[
            "X-Request-ID",
            "X-Session-Expires-At",
            "X-Session-Remaining-Seconds",
        ],
    )
    app.add_middleware(RequestLoggingMiddleware)

    register_exception_handlers(app)
    app.include_router(health_router, prefix=settings.api_v1_prefix)
    app.include_router(auth_router, prefix=settings.api_v1_prefix)
    app.include_router(sessions_router, prefix=settings.api_v1_prefix)
    app.include_router(profile_router, prefix=settings.api_v1_prefix)
    app.include_router(skills_router, prefix=settings.api_v1_prefix)
    app.include_router(job_roles_router, prefix=settings.api_v1_prefix)
    app.include_router(resumes_router, prefix=settings.api_v1_prefix)
    app.include_router(analysis_router, prefix=settings.api_v1_prefix)
    app.include_router(recommendations_router, prefix=settings.api_v1_prefix)
    app.include_router(roadmaps_router, prefix=settings.api_v1_prefix)
    app.include_router(courses_router, prefix=settings.api_v1_prefix)
    app.include_router(assessments_router, prefix=settings.api_v1_prefix)
    app.include_router(progress_router, prefix=settings.api_v1_prefix)
    app.include_router(reports_router, prefix=settings.api_v1_prefix)
    app.include_router(admin_router, prefix=settings.api_v1_prefix)

    return app


app = create_app()
