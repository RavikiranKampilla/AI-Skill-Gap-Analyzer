"""Idempotent CLI script to seed the MongoDB skills and job_roles collections.

Safe to execute multiple times: records are upserted by normalized_name (skills)
and slug (job roles) without creating duplicates.
"""

from __future__ import annotations

import asyncio
import sys
from datetime import datetime, timezone
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.connection import (
    close_database_connection,
    connect_to_database,
    get_database,
)
from app.database.indexes import ensure_indexes
from app.database.seed_data import (
    SEED_ASSESSMENTS,
    SEED_COURSES,
    SEED_JOB_ROLES,
    SEED_SKILLS,
)
from app.models.collections import Collections
from app.services.catalog_service import _normalize_aliases, normalize_name, slugify


async def seed_catalog(db) -> dict[str, int]:
    now = datetime.now(timezone.utc)
    skills_inserted = 0
    skills_updated = 0
    roles_inserted = 0
    roles_updated = 0

    skills_col = db[Collections.SKILLS]
    for item in SEED_SKILLS:
        norm_name = normalize_name(item["name"])
        aliases = _normalize_aliases(item.get("aliases", []), norm_name)
        result = await skills_col.update_one(
            {"normalized_name": norm_name},
            {
                "$set": {
                    "name": item["name"],
                    "category": item["category"],
                    "aliases": aliases,
                    "description": item.get("description"),
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "normalized_name": norm_name,
                    "created_at": now,
                },
            },
            upsert=True,
        )
        if result.upserted_id is not None:
            skills_inserted += 1
        elif result.modified_count > 0:
            skills_updated += 1

    roles_col = db[Collections.JOB_ROLES]
    for role in SEED_JOB_ROLES:
        role_slug = slugify(role["name"])
        required_docs = [
            {
                "skill_name": s["skill_name"],
                "normalized_name": normalize_name(s["skill_name"]),
                "proficiency_level": s["proficiency_level"],
                "importance_weight": s["importance_weight"],
            }
            for s in role["required_skills"]
        ]
        preferred_docs = [
            {
                "skill_name": s["skill_name"],
                "normalized_name": normalize_name(s["skill_name"]),
                "proficiency_level": s["proficiency_level"],
                "importance_weight": s["importance_weight"],
            }
            for s in role.get("preferred_skills", [])
        ]
        result = await roles_col.update_one(
            {"slug": role_slug},
            {
                "$set": {
                    "name": role["name"],
                    "category": role["category"],
                    "description": role["description"],
                    "experience_level": role.get("experience_level", "entry"),
                    "required_skills": required_docs,
                    "preferred_skills": preferred_docs,
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "slug": role_slug,
                    "created_at": now,
                },
            },
            upsert=True,
        )
        if result.upserted_id is not None:
            roles_inserted += 1
        elif result.modified_count > 0:
            roles_updated += 1

    courses_inserted = 0
    courses_updated = 0
    courses_col = db[Collections.COURSES]
    for course in SEED_COURSES:
        course_slug = slugify(course["title"])
        tags = sorted({normalize_name(t) for t in course.get("skill_tags", []) if normalize_name(t)})
        result = await courses_col.update_one(
            {"slug": course_slug},
            {
                "$set": {
                    "title": course["title"],
                    "provider": course["provider"],
                    "url": course["url"],
                    "description": course["description"],
                    "skill_tags": tags,
                    "difficulty": course["difficulty"],
                    "duration_hours": course["duration_hours"],
                    "is_free": course["is_free"],
                    "rating": course["rating"],
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "slug": course_slug,
                    "created_at": now,
                },
            },
            upsert=True,
        )
        if result.upserted_id is not None:
            courses_inserted += 1
        elif result.modified_count > 0:
            courses_updated += 1

    assessments_inserted = 0
    assessments_updated = 0
    assessments_col = db[Collections.SKILL_ASSESSMENTS]
    for assessment in SEED_ASSESSMENTS:
        a_slug = slugify(assessment["title"])
        role_doc = None
        if assessment.get("job_role_slug"):
            role_doc = await roles_col.find_one({"slug": assessment["job_role_slug"]})
        result = await assessments_col.update_one(
            {"slug": a_slug},
            {
                "$set": {
                    "title": assessment["title"],
                    "description": assessment["description"],
                    "job_role_id": str(role_doc["_id"]) if role_doc else None,
                    "job_role_slug": assessment.get("job_role_slug"),
                    "difficulty": assessment["difficulty"],
                    "duration_minutes": assessment["duration_minutes"],
                    "questions": assessment["questions"],
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "slug": a_slug,
                    "created_at": now,
                },
            },
            upsert=True,
        )
        if result.upserted_id is not None:
            assessments_inserted += 1
        elif result.modified_count > 0:
            assessments_updated += 1

    return {
        "skills_inserted": skills_inserted,
        "skills_updated": skills_updated,
        "skills_total": await skills_col.count_documents({}),
        "roles_inserted": roles_inserted,
        "roles_updated": roles_updated,
        "roles_total": await roles_col.count_documents({}),
        "courses_inserted": courses_inserted,
        "courses_updated": courses_updated,
        "courses_total": await courses_col.count_documents({}),
        "assessments_inserted": assessments_inserted,
        "assessments_updated": assessments_updated,
        "assessments_total": await assessments_col.count_documents({}),
    }


async def main() -> int:
    connected = await connect_to_database()
    if not connected:
        print("Error: Could not connect to MongoDB Atlas.", file=sys.stderr)
        return 1
    try:
        db = get_database()
        await ensure_indexes(db)
        counts = await seed_catalog(db)
        print(
            f"Seed complete — "
            f"skills: +{counts['skills_inserted']} ({counts['skills_total']} total) | "
            f"job_roles: +{counts['roles_inserted']} ({counts['roles_total']} total) | "
            f"courses: +{counts['courses_inserted']} ({counts['courses_total']} total) | "
            f"assessments: +{counts['assessments_inserted']} ({counts['assessments_total']} total)"
        )
        return 0
    finally:
        await close_database_connection()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
