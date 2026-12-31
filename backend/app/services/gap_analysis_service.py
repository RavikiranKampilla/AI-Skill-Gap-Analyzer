import math
from collections import Counter
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.core.exceptions import BadRequestError, NotFoundError
from app.models.collections import Collections
from app.schemas.common import PaginationMeta
from app.services.catalog_service import get_job_role, normalize_name
from app.services.nlp_service import (
    PROFICIENCY_RANKS,
    RANK_TO_PROFICIENCY,
    analyze_job_description_text,
    extract_certifications_from_text,
    extract_skills_from_text,
    merge_profile_and_resume_skills,
)

REQUIRED_LEVEL_DEFAULT = "intermediate"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_object_id(value: str, label: str = "Analysis") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise NotFoundError(f"{label} not found.")
    return ObjectId(value)


async def load_catalog_skills(db: AsyncDatabase) -> list[dict[str, Any]]:
    return await db[Collections.SKILLS].find({}).to_list(length=500)


async def _load_owned_resume(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str,
) -> dict[str, Any]:
    oid = _parse_object_id(resume_id, "Resume")
    resume = await db[Collections.RESUMES].find_one({"_id": oid, "user_id": user_id})
    if resume is None:
        raise NotFoundError("Resume not found.")
    return resume


async def _load_user_profile_skills(db: AsyncDatabase, user_id: str) -> list[str]:
    profile = await db[Collections.USER_PROFILES].find_one({"user_id": user_id})
    if profile is None:
        return []
    return list(profile.get("skills", []))


async def _load_best_assessment_scores(db: AsyncDatabase, user_id: str) -> dict[str, float]:
    """Return the user's highest verified percentage per skill across assessment attempts."""
    attempts = (
        await db[Collections.PROGRESS_RECORDS]
        .find({"user_id": user_id, "record_type": "assessment_attempt"})
        .to_list(length=100)
    )
    best: dict[str, float] = {}
    for attempt in attempts:
        for skill_name, score in (attempt.get("skill_scores") or {}).items():
            try:
                pct = float(score)
            except (TypeError, ValueError):
                continue
            if skill_name not in best or pct > best[skill_name]:
                best[skill_name] = pct
    return best


async def resolve_user_skills_with_context(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str | None = None,
    include_profile_skills: bool = True,
    use_semantic: bool = False,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """Return (resolved_user_skills, catalog_skills, certifications) preserving full provenance."""
    catalog_skills = await load_catalog_skills(db)
    resume_skills: list[dict[str, Any]] = []
    certifications: list[dict[str, Any]] = []

    if resume_id:
        resume = await _load_owned_resume(db, user_id=user_id, resume_id=resume_id)
        extracted_text = resume.get("extracted_text", "")
        sections = (resume.get("parsed_data") or {}).get("sections") or {}
        certifications = extract_certifications_from_text(extracted_text)
        resume_skills, _ = extract_skills_from_text(
            extracted_text,
            catalog_skills,
            sections=sections,
            source="resume",
            use_semantic=use_semantic,
            certifications=certifications,
        )

    assessment_scores = await _load_best_assessment_scores(db, user_id)
    profile_skills = await _load_user_profile_skills(db, user_id) if include_profile_skills else []
    merged = merge_profile_and_resume_skills(
        resume_skills,
        profile_skills,
        catalog_skills,
        assessment_skill_scores=assessment_scores,
    )
    return merged, catalog_skills, certifications


async def resolve_user_skills(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str | None = None,
    include_profile_skills: bool = True,
    use_semantic: bool = False,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Return (resolved_user_skills, catalog_skills) preserving resume/profile/assessment provenance."""
    skills, catalog, _ = await resolve_user_skills_with_context(
        db,
        user_id=user_id,
        resume_id=resume_id,
        include_profile_skills=include_profile_skills,
        use_semantic=use_semantic,
    )
    return skills, catalog


async def extract_skills_endpoint_service(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str | None,
    text: str | None,
    use_semantic: bool,
) -> dict[str, Any]:
    if not resume_id and not text:
        raise BadRequestError("Provide either 'resume_id' or 'text' to extract skills.")
    catalog_skills = await load_catalog_skills(db)

    if resume_id:
        resume = await _load_owned_resume(db, user_id=user_id, resume_id=resume_id)
        source_text = resume.get("extracted_text", "")
        sections = (resume.get("parsed_data") or {}).get("sections") or {}
        certs = extract_certifications_from_text(source_text)
        source_type = "resume"
    else:
        source_text = text or ""
        sections = None
        certs = extract_certifications_from_text(source_text)
        source_type = "text"

    skills, nlp_engine = extract_skills_from_text(
        source_text,
        catalog_skills,
        sections=sections,
        source=source_type,
        use_semantic=use_semantic,
        certifications=certs,
    )
    categories: dict[str, list[str]] = {}
    for skill in skills:
        categories.setdefault(skill["category"], []).append(skill["skill_name"])

    return {
        "source_type": source_type,
        "resume_id": resume_id,
        "total_skills": len(skills),
        "skills": skills,
        "categories": categories,
        "nlp_engine": nlp_engine,
    }


async def analyze_jd_service(
    db: AsyncDatabase,
    *,
    title: str | None,
    job_description: str,
    use_semantic: bool,
) -> dict[str, Any]:
    catalog_skills = await load_catalog_skills(db)
    return analyze_job_description_text(
        job_description,
        catalog_skills,
        title=title,
        use_semantic=use_semantic,
    )


async def assess_current_skills_service(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str | None,
    include_profile_skills: bool,
    use_semantic: bool,
) -> dict[str, Any]:
    if not resume_id and not include_profile_skills:
        raise BadRequestError("Enable profile skills or provide a resume_id.")
    skills, _ = await resolve_user_skills(
        db,
        user_id=user_id,
        resume_id=resume_id,
        include_profile_skills=include_profile_skills,
        use_semantic=use_semantic,
    )
    if skills:
        avg_score = round(sum(s["proficiency_score"] for s in skills) / len(skills), 2)
        overall_level = RANK_TO_PROFICIENCY[max(1, min(4, round(avg_score)))]
    else:
        avg_score = 0.0
        overall_level = "beginner"

    cat_buckets: dict[str, list[int]] = {}
    for skill in skills:
        cat_buckets.setdefault(skill["category"], []).append(skill["proficiency_score"])

    category_summary = {
        cat: {
            "count": len(scores),
            "avg_proficiency_score": round(sum(scores) / len(scores), 2),
        }
        for cat, scores in sorted(cat_buckets.items())
    }
    return {
        "resume_id": resume_id,
        "total_skills": len(skills),
        "overall_proficiency_score": avg_score,
        "overall_proficiency_level": overall_level,
        "skills": skills,
        "category_summary": category_summary,
    }


def compute_skill_gap(
    user_skills: list[dict[str, Any]],
    required_skills: list[dict[str, Any]],
    preferred_skills: list[dict[str, Any]],
    catalog_by_norm: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Deterministically calculate skill match percentages, gaps, and category breakdown."""
    user_map = {s["normalized_name"]: s for s in user_skills}

    matched: list[dict[str, Any]] = []
    partial: list[dict[str, Any]] = []
    missing: list[dict[str, Any]] = []

    total_weight = 0.0
    achieved_weight = 0.0
    req_total_weight = 0.0
    req_achieved_weight = 0.0
    pref_total_weight = 0.0
    pref_achieved_weight = 0.0

    cat_stats: dict[str, dict[str, float]] = {}

    def _evaluate(target: dict[str, Any], is_required: bool) -> None:
        nonlocal total_weight, achieved_weight, req_total_weight, req_achieved_weight
        nonlocal pref_total_weight, pref_achieved_weight

        norm = target.get("normalized_name") or normalize_name(target["skill_name"])
        weight = float(target.get("importance_weight", 3 if is_required else 2))
        req_level = target.get("proficiency_level", REQUIRED_LEVEL_DEFAULT)
        req_rank = PROFICIENCY_RANKS.get(req_level, 2)
        category = (
            target.get("category")
            or (catalog_by_norm.get(norm) or {}).get("category")
            or "Core CS & Soft Skills"
        )

        cat_entry = cat_stats.setdefault(
            category,
            {"total": 0, "matched": 0, "partial": 0, "missing": 0, "w_total": 0.0, "w_achieved": 0.0},
        )
        cat_entry["total"] += 1
        cat_entry["w_total"] += weight

        user_skill = user_map.get(norm)
        if user_skill is None:
            status = "missing"
            ratio = 0.0
            current_level = None
            level_gap = req_rank
            source = None
            sources: list[str] = []
            evidence: list[str] = []
            cat_entry["missing"] += 1
        else:
            current_level = user_skill["proficiency_level"]
            user_rank = PROFICIENCY_RANKS.get(current_level, 1)
            source = user_skill.get("source")
            sources = list(user_skill.get("sources") or ([source] if source else []))
            evidence = list(user_skill.get("evidence") or [])[:2]
            if user_rank >= req_rank:
                status = "matched"
                ratio = 1.0
                level_gap = 0
                cat_entry["matched"] += 1
            else:
                status = "partial"
                ratio = round(user_rank / req_rank, 4)
                level_gap = req_rank - user_rank
                cat_entry["partial"] += 1

        achieved = weight * ratio
        total_weight += weight
        achieved_weight += achieved
        cat_entry["w_achieved"] += achieved

        if is_required:
            req_total_weight += weight
            req_achieved_weight += achieved
        else:
            pref_total_weight += weight
            pref_achieved_weight += achieved

        priority = round(weight * (1.5 if is_required else 1.0) * (1.0 - ratio) * max(1, level_gap), 2)
        item = {
            "skill_name": target["skill_name"],
            "normalized_name": norm,
            "category": category,
            "is_required": is_required,
            "importance_weight": int(weight),
            "required_level": req_level,
            "current_level": current_level,
            "status": status,
            "level_gap": level_gap,
            "priority_score": priority,
            "source": source,
            "sources": sources,
            "evidence": evidence,
        }
        if status == "matched":
            matched.append(item)
        elif status == "partial":
            partial.append(item)
        else:
            missing.append(item)

    for skill in required_skills:
        _evaluate(skill, True)
    for skill in preferred_skills:
        _evaluate(skill, False)

    readiness = round((achieved_weight / total_weight) * 100, 1) if total_weight > 0 else 0.0
    gap_score = round(100.0 - readiness, 1)
    req_pct = round((req_achieved_weight / req_total_weight) * 100, 1) if req_total_weight > 0 else 0.0
    pref_pct = round((pref_achieved_weight / pref_total_weight) * 100, 1) if pref_total_weight > 0 else 100.0

    missing.sort(key=lambda i: (-i["priority_score"], -i["importance_weight"], i["skill_name"].lower()))
    partial.sort(key=lambda i: (-i["priority_score"], -i["importance_weight"], i["skill_name"].lower()))
    matched.sort(key=lambda i: (-i["importance_weight"], i["skill_name"].lower()))

    category_breakdown = [
        {
            "category": cat,
            "total_skills": int(stats["total"]),
            "matched": int(stats["matched"]),
            "partial": int(stats["partial"]),
            "missing": int(stats["missing"]),
            "readiness_percentage": round((stats["w_achieved"] / stats["w_total"]) * 100, 1)
            if stats["w_total"] > 0
            else 0.0,
        }
        for cat, stats in sorted(cat_stats.items())
    ]

    return {
        "readiness_score": readiness,
        "skill_gap_score": gap_score,
        "match_percentage": readiness,
        "required_match_percentage": req_pct,
        "preferred_match_percentage": pref_pct,
        "matched_count": len(matched),
        "partial_count": len(partial),
        "missing_count": len(missing),
        "matched_skills": matched,
        "partial_skills": partial,
        "missing_skills": missing,
        "category_breakdown": category_breakdown,
    }


def serialize_analysis(doc: dict[str, Any], history_id: str | None = None) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "history_id": history_id or doc.get("history_id"),
        "user_id": doc["user_id"],
        "resume_id": doc.get("resume_id"),
        "job_role_id": doc.get("job_role_id"),
        "job_role_name": doc["job_role_name"],
        "target_source": doc["target_source"],
        "readiness_score": doc["readiness_score"],
        "skill_gap_score": doc["skill_gap_score"],
        "match_percentage": doc["match_percentage"],
        "required_match_percentage": doc["required_match_percentage"],
        "preferred_match_percentage": doc["preferred_match_percentage"],
        "matched_count": doc["matched_count"],
        "partial_count": doc["partial_count"],
        "missing_count": doc["missing_count"],
        "matched_skills": doc["matched_skills"],
        "partial_skills": doc["partial_skills"],
        "missing_skills": doc["missing_skills"],
        "category_breakdown": doc["category_breakdown"],
        "certifications": doc.get("certifications", []),
        "created_at": doc["created_at"],
    }


async def run_skill_gap_analysis(
    db: AsyncDatabase,
    *,
    user_id: str,
    resume_id: str | None,
    job_role_id: str | None,
    job_description: str | None,
    job_title: str | None,
    include_profile_skills: bool,
    use_semantic: bool,
) -> dict[str, Any]:
    if not job_role_id and not job_description:
        raise BadRequestError("Provide either 'job_role_id' or 'job_description'.")
    if not resume_id and not include_profile_skills:
        raise BadRequestError("Provide a 'resume_id' or enable 'include_profile_skills'.")

    user_skills, catalog_skills, certifications = await resolve_user_skills_with_context(
        db,
        user_id=user_id,
        resume_id=resume_id,
        include_profile_skills=include_profile_skills,
        use_semantic=use_semantic,
    )
    catalog_by_norm = {s["normalized_name"]: s for s in catalog_skills}

    if job_role_id:
        role = await get_job_role(db, job_role_id)
        required_skills = role["required_skills"]
        preferred_skills = role["preferred_skills"]
        target_role_id = role["id"]
        target_role_name = role["name"]
        target_source = "job_role"
    else:
        jd_analysis = analyze_job_description_text(
            job_description or "",
            catalog_skills,
            title=job_title,
            use_semantic=use_semantic,
        )
        if jd_analysis["total_skills"] == 0:
            raise BadRequestError(
                "No recognizable skills were found in the job description."
            )
        required_skills = jd_analysis["required_skills"]
        preferred_skills = jd_analysis["preferred_skills"]
        target_role_id = None
        target_role_name = job_title or "Custom Job Description"
        target_source = "job_description"

    result = compute_skill_gap(user_skills, required_skills, preferred_skills, catalog_by_norm)
    now = _utc_now()

    analysis_doc: dict[str, Any] = {
        "user_id": user_id,
        "resume_id": resume_id,
        "job_role_id": target_role_id,
        "job_role_name": target_role_name,
        "target_source": target_source,
        "certifications": certifications,
        **result,
        "created_at": now,
    }
    insert_res = await db[Collections.SKILL_GAP_ANALYSES].insert_one(analysis_doc)
    analysis_doc["_id"] = insert_res.inserted_id
    analysis_id = str(insert_res.inserted_id)

    history_doc: dict[str, Any] = {
        "user_id": user_id,
        "analysis_id": analysis_id,
        "job_role_id": target_role_id,
        "job_role_name": target_role_name,
        "target_source": target_source,
        "readiness_score": result["readiness_score"],
        "skill_gap_score": result["skill_gap_score"],
        "matched_count": result["matched_count"],
        "partial_count": result["partial_count"],
        "missing_count": result["missing_count"],
        "created_at": now,
    }
    hist_res = await db[Collections.ANALYSIS_HISTORY].insert_one(history_doc)
    return serialize_analysis(analysis_doc, history_id=str(hist_res.inserted_id))


async def get_owned_analysis(
    db: AsyncDatabase,
    *,
    user_id: str,
    analysis_id: str,
    allow_admin: bool = False,
) -> dict[str, Any]:
    oid = _parse_object_id(analysis_id, "Analysis")
    query: dict[str, Any] = {"_id": oid} if allow_admin else {"_id": oid, "user_id": user_id}
    doc = await db[Collections.SKILL_GAP_ANALYSES].find_one(query)
    if doc is None:
        raise NotFoundError("Skill gap analysis not found.")
    return doc


async def compare_career_roles(
    db: AsyncDatabase,
    *,
    user_id: str,
    job_role_ids: list[str],
    resume_id: str | None,
    include_profile_skills: bool,
    use_semantic: bool,
) -> dict[str, Any]:
    unique_ids = list(dict.fromkeys(job_role_ids))
    if len(unique_ids) < 2:
        raise BadRequestError("Select at least 2 distinct job roles to compare.")

    user_skills, catalog_skills, certifications = await resolve_user_skills_with_context(
        db,
        user_id=user_id,
        resume_id=resume_id,
        include_profile_skills=include_profile_skills,
        use_semantic=use_semantic,
    )
    catalog_by_norm = {s["normalized_name"]: s for s in catalog_skills}

    entries: list[dict[str, Any]] = []
    missing_sets: list[set[str]] = []

    for identifier in unique_ids:
        role = await get_job_role(db, identifier)
        gap = compute_skill_gap(
            user_skills,
            role["required_skills"],
            role["preferred_skills"],
            catalog_by_norm,
        )
        missing_names = [m["skill_name"] for m in gap["missing_skills"]]
        missing_sets.append(set(missing_names))
        entries.append(
            {
                "job_role_id": role["id"],
                "job_role_name": role["name"],
                "slug": role["slug"],
                "category": role["category"],
                "experience_level": role["experience_level"],
                "readiness_score": gap["readiness_score"],
                "skill_gap_score": gap["skill_gap_score"],
                "required_match_percentage": gap["required_match_percentage"],
                "matched_count": gap["matched_count"],
                "partial_count": gap["partial_count"],
                "missing_count": gap["missing_count"],
                "top_missing_skills": missing_names[:6],
            }
        )

    entries.sort(key=lambda e: (-e["readiness_score"], -e["required_match_percentage"], e["job_role_name"]))
    shared_missing = sorted(set.intersection(*missing_sets)) if missing_sets else []

    return {
        "resume_id": resume_id,
        "user_skill_count": len(user_skills),
        "best_fit_role_id": entries[0]["job_role_id"],
        "best_fit_role_name": entries[0]["job_role_name"],
        "roles": entries,
        "shared_missing_skills": shared_missing,
    }


async def list_analysis_history(
    db: AsyncDatabase,
    *,
    user_id: str,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query = {"user_id": user_id}
    col = db[Collections.ANALYSIS_HISTORY]
    total = await col.count_documents(query)
    skip = (page - 1) * page_size
    docs = (
        await col.find(query)
        .sort("created_at", DESCENDING)
        .skip(skip)
        .limit(page_size)
        .to_list(length=page_size)
    )
    items = [
        {
            "id": str(doc["_id"]),
            "analysis_id": doc["analysis_id"],
            "job_role_id": doc.get("job_role_id"),
            "job_role_name": doc["job_role_name"],
            "target_source": doc["target_source"],
            "readiness_score": doc["readiness_score"],
            "skill_gap_score": doc["skill_gap_score"],
            "matched_count": doc["matched_count"],
            "partial_count": doc["partial_count"],
            "missing_count": doc["missing_count"],
            "created_at": doc["created_at"],
        }
        for doc in docs
    ]
    meta = PaginationMeta(
        page=page,
        page_size=page_size,
        total=total,
        total_pages=math.ceil(total / page_size) if total > 0 else 0,
    ).model_dump()
    return items, meta


async def delete_history_entry(
    db: AsyncDatabase,
    *,
    user_id: str,
    history_id: str,
) -> None:
    oid = _parse_object_id(history_id, "History entry")
    existing = await db[Collections.ANALYSIS_HISTORY].find_one({"_id": oid, "user_id": user_id})
    if existing is None:
        raise NotFoundError("History entry not found.")
    await db[Collections.ANALYSIS_HISTORY].delete_one({"_id": oid, "user_id": user_id})
    if existing.get("analysis_id") and ObjectId.is_valid(existing["analysis_id"]):
        await db[Collections.SKILL_GAP_ANALYSES].delete_one(
            {"_id": ObjectId(existing["analysis_id"]), "user_id": user_id}
        )


async def get_skill_trends(db: AsyncDatabase, *, user_id: str) -> dict[str, Any]:
    analyses = (
        await db[Collections.SKILL_GAP_ANALYSES]
        .find({"user_id": user_id})
        .sort("created_at", ASCENDING)
        .to_list(length=100)
    )
    progress_docs = (
        await db[Collections.PROGRESS_RECORDS]
        .find({"user_id": user_id, "record_type": {"$ne": "assessment_attempt"}})
        .to_list(length=200)
    )
    completed = sum(1 for p in progress_docs if p.get("status") == "completed")
    in_progress = sum(1 for p in progress_docs if p.get("status") == "in_progress")

    if not analyses:
        return {
            "total_analyses": 0,
            "latest_readiness_score": None,
            "average_readiness_score": None,
            "readiness_delta": None,
            "timeline": [],
            "top_missing_skills": [],
            "category_readiness": {},
            "progress_completed_count": completed,
            "progress_in_progress_count": in_progress,
        }

    scores = [a["readiness_score"] for a in analyses]
    timeline = [
        {
            "analysis_id": str(a["_id"]),
            "job_role_name": a["job_role_name"],
            "readiness_score": a["readiness_score"],
            "skill_gap_score": a["skill_gap_score"],
            "created_at": a["created_at"],
        }
        for a in analyses
    ]

    missing_counter: Counter[tuple[str, str, str]] = Counter()
    cat_scores: dict[str, list[float]] = {}
    for a in analyses:
        for m in a.get("missing_skills", []):
            missing_counter[(m["normalized_name"], m["skill_name"], m["category"])] += 1
        for c in a.get("category_breakdown", []):
            cat_scores.setdefault(c["category"], []).append(c["readiness_percentage"])

    top_missing = [
        {
            "normalized_name": norm,
            "skill_name": name,
            "category": cat,
            "times_missing": count,
        }
        for (norm, name, cat), count in missing_counter.most_common(10)
    ]
    cat_readiness = {
        cat: round(sum(vals) / len(vals), 1)
        for cat, vals in sorted(cat_scores.items())
    }
    delta = round(scores[-1] - scores[0], 1) if len(scores) >= 2 else 0.0

    return {
        "total_analyses": len(analyses),
        "latest_readiness_score": scores[-1],
        "average_readiness_score": round(sum(scores) / len(scores), 1),
        "readiness_delta": delta,
        "timeline": timeline,
        "top_missing_skills": top_missing,
        "category_readiness": cat_readiness,
        "progress_completed_count": completed,
        "progress_in_progress_count": in_progress,
    }
