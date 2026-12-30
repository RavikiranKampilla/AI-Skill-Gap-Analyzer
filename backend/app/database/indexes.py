import logging

from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import Collections

logger = logging.getLogger(__name__)


async def ensure_indexes(db: AsyncDatabase) -> None:
    """Create idempotent indexes for all core collections."""
    await db[Collections.USERS].create_index([("email", ASCENDING)], unique=True, name="uq_users_email")
    await db[Collections.USERS].create_index([("role", ASCENDING)], name="idx_users_role")
    await db[Collections.USERS].create_index(
        [("firebase_uid", ASCENDING)], unique=True, sparse=True, name="uq_users_firebase_uid"
    )
    await db[Collections.USERS].create_index(
        [("google_sub", ASCENDING)], unique=True, sparse=True, name="uq_users_google_sub"
    )

    await db[Collections.USER_PROFILES].create_index(
        [("user_id", ASCENDING)], unique=True, name="uq_user_profiles_user_id"
    )

    await db[Collections.RESUMES].create_index(
        [("user_id", ASCENDING), ("uploaded_at", DESCENDING)], name="idx_resumes_user_uploaded"
    )

    await db[Collections.JOB_ROLES].create_index([("slug", ASCENDING)], unique=True, name="uq_job_roles_slug")
    await db[Collections.JOB_ROLES].create_index([("category", ASCENDING)], name="idx_job_roles_category")
    await db[Collections.JOB_ROLES].create_index(
        [("experience_level", ASCENDING)], name="idx_job_roles_experience_level"
    )

    await db[Collections.SKILLS].create_index(
        [("normalized_name", ASCENDING)], unique=True, name="uq_skills_normalized_name"
    )
    await db[Collections.SKILLS].create_index([("category", ASCENDING)], name="idx_skills_category")
    await db[Collections.SKILLS].create_index([("aliases", ASCENDING)], name="idx_skills_aliases")

    await db[Collections.SKILL_ASSESSMENTS].create_index(
        [("job_role_id", ASCENDING), ("difficulty", ASCENDING)], name="idx_assessments_role_difficulty"
    )
    await db[Collections.SKILL_ASSESSMENTS].create_index(
        [("slug", ASCENDING)], unique=True, sparse=True, name="uq_assessments_slug"
    )

    await db[Collections.SKILL_GAP_ANALYSES].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_analyses_user_created"
    )
    await db[Collections.SKILL_GAP_ANALYSES].create_index([("job_role_id", ASCENDING)], name="idx_analyses_job_role")

    await db[Collections.LEARNING_ROADMAPS].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_roadmaps_user_created"
    )
    await db[Collections.LEARNING_ROADMAPS].create_index([("analysis_id", ASCENDING)], name="idx_roadmaps_analysis")

    await db[Collections.COURSES].create_index([("skill_tags", ASCENDING)], name="idx_courses_skill_tags")
    await db[Collections.COURSES].create_index([("difficulty", ASCENDING)], name="idx_courses_difficulty")
    await db[Collections.COURSES].create_index(
        [("slug", ASCENDING)], unique=True, sparse=True, name="uq_courses_slug"
    )

    await db[Collections.PROGRESS_RECORDS].create_index(
        [("user_id", ASCENDING), ("skill_name", ASCENDING)], name="idx_progress_user_skill"
    )
    await db[Collections.PROGRESS_RECORDS].create_index(
        [("user_id", ASCENDING), ("updated_at", DESCENDING)], name="idx_progress_user_updated"
    )

    await db[Collections.ANALYSIS_HISTORY].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_history_user_created"
    )
    await db[Collections.ANALYSIS_HISTORY].create_index([("analysis_id", ASCENDING)], name="idx_history_analysis")

    await db[Collections.ADMIN_LOGS].create_index(
        [("admin_id", ASCENDING), ("created_at", DESCENDING)], name="idx_admin_logs_admin_created"
    )
    await db[Collections.ADMIN_LOGS].create_index([("action", ASCENDING)], name="idx_admin_logs_action")

    await db[Collections.AUTH_SESSIONS].create_index(
        [("user_id", ASCENDING), ("revoked_at", ASCENDING)], name="idx_sessions_user_active"
    )
    await db[Collections.AUTH_SESSIONS].create_index(
        [("absolute_expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_sessions_absolute_expires"
    )

    await db[Collections.AUTH_TOKENS].create_index(
        [("token_hash", ASCENDING)], unique=True, name="uq_auth_tokens_hash"
    )
    await db[Collections.AUTH_TOKENS].create_index(
        [("user_id", ASCENDING), ("token_type", ASCENDING)], name="idx_auth_tokens_user_type"
    )
    await db[Collections.AUTH_TOKENS].create_index(
        [("expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_auth_tokens_expires"
    )

    logger.info("MongoDB indexes ensured.")
