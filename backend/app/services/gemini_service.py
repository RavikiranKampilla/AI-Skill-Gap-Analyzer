import asyncio
import json
import logging
import re
from typing import Any

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _extract_json_object(raw_text: str) -> dict[str, Any] | None:
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if not match:
            return None
        try:
            parsed = json.loads(match.group(0))
            return parsed if isinstance(parsed, dict) else None
        except json.JSONDecodeError:
            return None


def _call_gemini_json_sync(prompt: str) -> dict[str, Any] | None:
    settings = get_settings()
    if not settings.gemini_api_key:
        return None
    from google import genai

    client = genai.Client(api_key=settings.gemini_api_key)
    response = client.models.generate_content(
        model=settings.gemini_model,
        contents=prompt,
    )
    return _extract_json_object(response.text or "")


async def generate_structured_recommendations(
    analysis: dict[str, Any],
) -> tuple[dict[str, Any], str]:
    """Generate qualitative recommendations grounded in deterministic gap results.

    Returns (payload_dict, source) where source is 'gemini' or 'fallback'.
    """
    missing = analysis.get("missing_skills", [])[:8]
    partial = analysis.get("partial_skills", [])[:5]
    role_name = analysis["job_role_name"]
    readiness = analysis["readiness_score"]

    target_skills_text = json.dumps(
        {
            "role": role_name,
            "readiness_score": readiness,
            "missing_skills": [
                {"skill": s["skill_name"], "category": s["category"], "required": s["required_level"], "is_required": s["is_required"]}
                for s in missing
            ],
            "partial_skills": [
                {"skill": s["skill_name"], "current": s["current_level"], "required": s["required_level"]}
                for s in partial
            ],
        },
        indent=2,
    )
    prompt = (
        "You are a senior career mentor. Based ONLY on the deterministic skill gap JSON below, "
        "return ONLY valid JSON with keys: "
        '"summary" (string), '
        '"recommendations" (array of {skill_name, priority ("high"|"medium"|"low"), category, action_summary, practice_project, estimated_hours (int)}), '
        '"interview_focus_areas" (array of 3-5 short strings). '
        "Do not change or invent readiness scores.\n\n"
        f"{target_skills_text}"
    )

    try:
        result = await asyncio.to_thread(_call_gemini_json_sync, prompt)
        if result and isinstance(result.get("recommendations"), list) and result.get("summary"):
            return result, "gemini"
    except Exception as exc:
        logger.warning("Gemini recommendation fallback triggered (%s).", exc.__class__.__name__)

    return _fallback_recommendations(analysis), "fallback"


def _fallback_recommendations(analysis: dict[str, Any]) -> dict[str, Any]:
    role_name = analysis["job_role_name"]
    missing = analysis.get("missing_skills", [])
    partial = analysis.get("partial_skills", [])
    items: list[dict[str, Any]] = []

    for skill in missing[:6]:
        hours = 20 if skill["is_required"] else 12
        items.append(
            {
                "skill_name": skill["skill_name"],
                "priority": "high" if skill["is_required"] else "medium",
                "category": skill["category"],
                "action_summary": (
                    f"Learn {skill['skill_name']} fundamentals up to {skill['required_level']} level "
                    f"and apply them in a realistic {role_name} workflow."
                ),
                "practice_project": f"Build a focused mini-project demonstrating {skill['skill_name']} for {role_name}.",
                "estimated_hours": hours,
            }
        )

    for skill in partial[:4]:
        items.append(
            {
                "skill_name": skill["skill_name"],
                "priority": "medium" if skill["is_required"] else "low",
                "category": skill["category"],
                "action_summary": (
                    f"Advance {skill['skill_name']} from {skill['current_level']} to {skill['required_level']} "
                    "through production-style exercises and best practices."
                ),
                "practice_project": f"Refactor an existing project to showcase {skill['required_level']} {skill['skill_name']}.",
                "estimated_hours": 10,
            }
        )

    if not items:
        items.append(
            {
                "skill_name": role_name,
                "priority": "low",
                "category": "Core CS & Soft Skills",
                "action_summary": "All tracked role skills are matched. Focus on system design depth and mock interviews.",
                "practice_project": f"Publish a portfolio case study tailored to {role_name}.",
                "estimated_hours": 8,
            }
        )

    focus_areas = [s["skill_name"] for s in (missing + partial)[:4]] or ["System Design", "Behavioral Interviews"]
    summary = (
        f"You are currently {analysis['readiness_score']}% ready for {role_name}. "
        f"Prioritize the {len(missing)} missing and {len(partial)} developing skills listed below."
    )
    return {
        "summary": summary,
        "recommendations": items,
        "interview_focus_areas": focus_areas,
    }


async def generate_structured_roadmap(
    analysis: dict[str, Any],
    *,
    duration_weeks: int,
    hours_per_week: int,
) -> tuple[dict[str, Any], str]:
    """Generate a week-by-week learning roadmap grounded in deterministic skill gaps."""
    gap_skills = analysis.get("missing_skills", []) + analysis.get("partial_skills", [])
    role_name = analysis["job_role_name"]
    prompt = (
        f"Create a {duration_weeks}-week learning roadmap ({hours_per_week} hours/week) for becoming a {role_name}. "
        "Focus strictly on these priority gap skills:\n"
        f"{json.dumps([s['skill_name'] + ' (' + s['status'] + ' -> ' + s['required_level'] + ')' for s in gap_skills[:12]])}\n\n"
        "Return ONLY valid JSON with keys: "
        '"summary" (string), '
        '"milestones" (array of exactly '
        f"{duration_weeks} objects: "
        '{week (int 1..N), title (string), focus_skills (string[]), objectives (string[]), deliverable (string), estimated_hours (int)}).'
    )

    try:
        result = await asyncio.to_thread(_call_gemini_json_sync, prompt)
        if result and isinstance(result.get("milestones"), list) and result["milestones"]:
            return result, "gemini"
    except Exception as exc:
        logger.warning("Gemini roadmap fallback triggered (%s).", exc.__class__.__name__)

    return _fallback_roadmap(analysis, duration_weeks=duration_weeks, hours_per_week=hours_per_week), "fallback"


def _fallback_roadmap(
    analysis: dict[str, Any],
    *,
    duration_weeks: int,
    hours_per_week: int,
) -> dict[str, Any]:
    role_name = analysis["job_role_name"]
    gap_skills = [s["skill_name"] for s in (analysis.get("missing_skills", []) + analysis.get("partial_skills", []))]
    if not gap_skills:
        gap_skills = ["System Design", "Portfolio Polish", "Interview Practice"]

    milestones: list[dict[str, Any]] = []
    chunk_size = max(1, (len(gap_skills) + duration_weeks - 1) // duration_weeks)
    for week in range(1, duration_weeks + 1):
        start_idx = ((week - 1) * chunk_size) % len(gap_skills)
        focus = gap_skills[start_idx : start_idx + chunk_size]
        if not focus:
            focus = [gap_skills[(week - 1) % len(gap_skills)]]
        focus_label = ", ".join(focus[:2])
        milestones.append(
            {
                "week": week,
                "title": f"Week {week}: {focus_label}",
                "focus_skills": focus,
                "objectives": [
                    f"Study core concepts and patterns for {skill}."
                    for skill in focus[:3]
                ],
                "deliverable": f"Complete a hands-on exercise or mini-module covering {focus_label}.",
                "estimated_hours": hours_per_week,
                "completed": False,
            }
        )

    return {
        "summary": (
            f"Structured {duration_weeks}-week plan ({hours_per_week} hrs/week) targeting "
            f"key skill gaps for {role_name}."
        ),
        "milestones": milestones,
    }
