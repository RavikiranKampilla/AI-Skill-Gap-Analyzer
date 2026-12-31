from collections.abc import Generator
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.exceptions import UnauthorizedError
from app.database.connection import get_database
from app.database.seed_data import SEED_ASSESSMENTS, SEED_COURSES
from app.main import create_app
from app.models.collections import Collections
from app.services.catalog_service import slugify
from app.services.firebase_service import FirebaseIdentity
from tests.test_analysis_and_intelligence import MemDB


@pytest.fixture
def app_db() -> MemDB:
    db = MemDB()
    now = datetime.now(timezone.utc)
    for course in SEED_COURSES:
        db[Collections.COURSES].docs.append(
            {
                "_id": ObjectId(),
                **course,
                "slug": slugify(course["title"]),
                "created_at": now,
                "updated_at": now,
            }
        )
    for assessment in SEED_ASSESSMENTS:
        db[Collections.SKILL_ASSESSMENTS].docs.append(
            {
                "_id": ObjectId(),
                **assessment,
                "slug": slugify(assessment["title"]),
                "job_role_id": None,
                "created_at": now,
                "updated_at": now,
            }
        )
    return db


@pytest.fixture
def client(app_db: MemDB) -> Generator[TestClient, None, None]:
    identities = {
        "user-tok": FirebaseIdentity("uid-user", "user@example.com", "Alex User", True, "password"),
        "admin-tok": FirebaseIdentity("uid-admin", "admin@example.com", "Admin One", True, "password"),
        "other-tok": FirebaseIdentity("uid-other", "other@example.com", "Other User", True, "password"),
    }

    async def fake_verify(token: str, *, check_revoked: bool = True) -> FirebaseIdentity:
        if token not in identities:
            raise UnauthorizedError("Invalid token")
        return identities[token]

    app = create_app()
    app.dependency_overrides[get_database] = lambda: app_db
    with (
        patch("app.main.connect_to_database", new=AsyncMock(return_value=False)),
        patch("app.main.close_database_connection", new=AsyncMock()),
        patch("app.main.initialize_firebase", return_value=False),
        patch("app.routes.auth.verify_firebase_id_token", side_effect=fake_verify),
        patch("app.core.dependencies.verify_firebase_id_token", side_effect=fake_verify),
        TestClient(app, raise_server_exceptions=False) as tc,
    ):
        yield tc


def _login(tc: TestClient, token: str, *, admin: bool = False, db: MemDB | None = None) -> dict[str, str]:
    r = tc.post("/api/v1/auth/session", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    sid = r.json()["data"]["session"]["session_id"]
    if admin and db is not None:
        uid = r.json()["data"]["user"]["firebase_uid"]
        for u in db[Collections.USERS].docs:
            if u["firebase_uid"] == uid:
                u["role"] = "admin"
    return {"Authorization": f"Bearer {token}", "Cookie": f"session_id={sid}"}


def test_recommendations_roadmaps_courses_and_pdf_report(client: TestClient, app_db: MemDB) -> None:
    user = _login(client, "user-tok")
    other = _login(client, "other-tok")

    # Give user profile skills and run gap analysis.
    client.put("/api/v1/profile", json={"skills": ["Python", "Git"]}, headers=user)
    gap = client.post(
        "/api/v1/analysis/skill-gap",
        json={"job_role_id": "backend-developer", "include_profile_skills": True},
        headers=user,
    )
    assert gap.status_code == 201
    analysis_id = gap.json()["data"]["id"]

    # Feature 14: Recommendations (mock Gemini failure to prove deterministic fallback works cleanly).
    with patch("app.services.gemini_service._call_gemini_json_sync", side_effect=RuntimeError("offline")):
        rec_fb = client.post("/api/v1/recommendations", json={"analysis_id": analysis_id}, headers=user)
    assert rec_fb.status_code == 200
    assert rec_fb.json()["data"]["source"] == "fallback"
    assert len(rec_fb.json()["data"]["recommendations"]) >= 1

    # Mock Gemini success response.
    mock_gemini_rec = {
        "summary": "Focus on FastAPI and SQL first.",
        "recommendations": [
            {
                "skill_name": "FastAPI",
                "priority": "high",
                "category": "Frameworks",
                "action_summary": "Build async CRUD APIs with Pydantic validation.",
                "practice_project": "Task tracker API",
                "estimated_hours": 16,
            }
        ],
        "interview_focus_areas": ["REST APIs", "Async Python"],
    }
    with patch("app.services.gemini_service._call_gemini_json_sync", return_value=mock_gemini_rec):
        rec_ai = client.post("/api/v1/recommendations", json={"analysis_id": analysis_id}, headers=user)
    assert rec_ai.status_code == 200
    assert rec_ai.json()["data"]["source"] == "gemini"
    # Deterministic readiness score must remain unchanged.
    assert rec_ai.json()["data"]["readiness_score"] == gap.json()["data"]["readiness_score"]

    # Feature 15: Personalized learning roadmap & milestone completion.
    with patch("app.services.gemini_service._call_gemini_json_sync", return_value=None):
        rm = client.post(
            "/api/v1/roadmaps",
            json={"analysis_id": analysis_id, "duration_weeks": 4, "hours_per_week": 6},
            headers=user,
        )
    assert rm.status_code == 201
    roadmap_id = rm.json()["data"]["id"]
    assert len(rm.json()["data"]["milestones"]) == 4

    patched = client.patch(
        f"/api/v1/roadmaps/{roadmap_id}/milestones/1",
        json={"completed": True},
        headers=user,
    )
    assert patched.status_code == 200
    assert patched.json()["data"]["completion_percentage"] == 25.0
    assert client.get(f"/api/v1/roadmaps/{roadmap_id}", headers=other).status_code == 404

    # Feature 16: Course listing & gap-ranked recommendations.
    all_courses = client.get("/api/v1/courses?skill=fastapi", headers=user)
    assert all_courses.status_code == 200
    assert len(all_courses.json()["data"]) >= 1

    rec_courses = client.get(f"/api/v1/courses/recommended?analysis_id={analysis_id}&limit=5", headers=user)
    assert rec_courses.status_code == 200
    assert len(rec_courses.json()["data"]) >= 1
    assert rec_courses.json()["data"][0]["matched_gap_skills"]

    # Feature 21: Downloadable PDF report.
    pdf_resp = client.get(f"/api/v1/reports/analysis/{analysis_id}/pdf", headers=user)
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF-")
    assert pdf_resp.headers["x-content-type-options"] == "nosniff"
    assert client.get(f"/api/v1/reports/analysis/{analysis_id}/pdf", headers=other).status_code == 404


def test_assessments_grading_and_progress_tracking(client: TestClient) -> None:
    user = _login(client, "user-tok")

    listed = client.get("/api/v1/assessments?job_role_slug=backend-developer", headers=user)
    assert listed.status_code == 200
    assessment_id = listed.json()["data"][0]["id"]

    # Questions must NOT leak correct_index or explanation before submission.
    detail = client.get(f"/api/v1/assessments/{assessment_id}", headers=user)
    assert detail.status_code == 200
    for q in detail.json()["data"]["questions"]:
        assert "correct_index" not in q
        assert "explanation" not in q

    # Wrong answer count returns 400.
    assert (
        client.post(f"/api/v1/assessments/{assessment_id}/submit", json={"answers": [1]}, headers=user).status_code
        == 400
    )

    # All correct answers (all index 1 in seeded Backend assessment).
    sub = client.post(
        f"/api/v1/assessments/{assessment_id}/submit",
        json={"answers": [1, 1, 1, 1, 1]},
        headers=user,
    )
    assert sub.status_code == 201
    assert sub.json()["data"]["score_percentage"] == 100.0
    assert sub.json()["data"]["assessed_level"] == "expert"

    attempts = client.get("/api/v1/assessments/attempts/me", headers=user)
    assert attempts.status_code == 200
    assert attempts.json()["meta"]["total"] == 1

    # Feature 18: Progress tracking upsert, summary, and delete.
    p1 = client.put(
        "/api/v1/progress",
        json={"skill_name": "FastAPI", "current_level": "intermediate", "target_level": "advanced", "status": "in_progress", "completion_percentage": 60},
        headers=user,
    )
    assert p1.status_code == 200
    p1_id = p1.json()["data"]["id"]

    p2 = client.put(
        "/api/v1/progress",
        json={"skill_name": "Docker", "current_level": "intermediate", "target_level": "intermediate", "status": "completed", "completion_percentage": 100},
        headers=user,
    )
    assert p2.status_code == 200

    summary = client.get("/api/v1/progress", headers=user)
    assert summary.status_code == 200
    s_data = summary.json()["data"]
    assert s_data["total_skills"] == 2
    assert s_data["completed"] == 1
    assert s_data["in_progress"] == 1
    assert s_data["assessment_attempts_count"] == 1
    assert s_data["average_completion_percentage"] == 80.0

    assert client.delete(f"/api/v1/progress/{p1_id}", headers=user).status_code == 200


def test_admin_dashboard_apis_and_rbac(client: TestClient, app_db: MemDB) -> None:
    user = _login(client, "user-tok")
    admin = _login(client, "admin-tok", admin=True, db=app_db)

    user_id = str(app_db[Collections.USERS].docs[0]["_id"])
    admin_id = str(app_db[Collections.USERS].docs[1]["_id"])

    # Ordinary user blocked from all admin routes.
    assert client.get("/api/v1/admin/overview", headers=user).status_code == 403
    assert client.get("/api/v1/admin/users", headers=user).status_code == 403
    assert client.get(f"/api/v1/admin/users/{user_id}", headers=user).status_code == 403
    assert client.get("/api/v1/admin/activity", headers=user).status_code == 403
    assert client.get("/api/v1/admin/logs", headers=user).status_code == 403

    # Admin overview & user list.
    ov = client.get("/api/v1/admin/overview", headers=admin)
    assert ov.status_code == 200
    assert ov.json()["data"]["total_users"] == 2
    assert ov.json()["data"]["catalog"]["courses"] == len(SEED_COURSES)
    assert "skill_categories" in ov.json()["data"]["catalog"]

    users_resp = client.get("/api/v1/admin/users?search=user@example.com", headers=admin)
    assert users_resp.status_code == 200
    assert len(users_resp.json()["data"]) == 1

    # Admin user detail view & 404 handling.
    detail_resp = client.get(f"/api/v1/admin/users/{user_id}", headers=admin)
    assert detail_resp.status_code == 200
    assert detail_resp.json()["data"]["user"]["id"] == user_id
    assert "profile" in detail_resp.json()["data"]
    assert "stats" in detail_resp.json()["data"]
    assert client.get("/api/v1/admin/users/not-a-valid-id", headers=admin).status_code == 404

    # Filtered activity endpoint.
    gap_resp = client.post(
        "/api/v1/analysis/skill-gap",
        json={"job_role_id": "backend-developer", "include_profile_skills": True},
        headers=user,
    )
    assert gap_resp.status_code == 201
    act_filtered = client.get(
        "/api/v1/admin/activity?search=Backend&target_source=job_role",
        headers=admin,
    )
    assert act_filtered.status_code == 200
    assert len(act_filtered.json()["data"]) == 1
    assert (
        client.get("/api/v1/admin/activity?target_source=job_description", headers=admin).json()["data"]
        == []
    )

    # Admin assessment manage, create, update, delete & RBAC.
    seeded_id = client.get("/api/v1/assessments", headers=admin).json()["data"][0]["id"]
    assert client.get(f"/api/v1/assessments/{seeded_id}/manage", headers=user).status_code == 403
    manage_resp = client.get(f"/api/v1/assessments/{seeded_id}/manage", headers=admin)
    assert manage_resp.status_code == 200
    assert "correct_index" in manage_resp.json()["data"]["questions"][0]

    new_assess_payload = {
        "title": "System Design Basics Test",
        "description": "Assess core distributed systems and API scalability concepts.",
        "difficulty": "intermediate",
        "duration_minutes": 10,
        "questions": [
            {
                "question": "Which component distributes incoming traffic across servers?",
                "options": ["Load balancer", "CSS grid"],
                "correct_index": 0,
                "skill_name": "System Design",
                "explanation": "A load balancer distributes client requests across healthy backend instances.",
            }
        ],
    }
    assert client.post("/api/v1/assessments", json=new_assess_payload, headers=user).status_code == 403
    created_assess = client.post("/api/v1/assessments", json=new_assess_payload, headers=admin)
    assert created_assess.status_code == 201
    aid = created_assess.json()["data"]["id"]

    # Non-admin cannot update; invalid correct_index returns 400.
    assert client.put(f"/api/v1/assessments/{aid}", json={"duration_minutes": 20}, headers=user).status_code == 403
    bad_update = {
        "questions": [
            {
                "question": "Invalid answer index check?",
                "options": ["Option A", "Option B"],
                "correct_index": 3,
                "skill_name": "System Design",
                "explanation": "Out of range index should fail.",
            }
        ]
    }
    assert client.put(f"/api/v1/assessments/{aid}", json=bad_update, headers=admin).status_code == 400

    updated_assess = client.put(
        f"/api/v1/assessments/{aid}",
        json={"title": "System Design Core Test", "duration_minutes": 20},
        headers=admin,
    )
    assert updated_assess.status_code == 200
    assert updated_assess.json()["data"]["title"] == "System Design Core Test"
    assert updated_assess.json()["data"]["duration_minutes"] == 20
    assert client.delete(f"/api/v1/assessments/{aid}", headers=admin).status_code == 200

    # Self-demote & self-deactivate rejected.
    assert client.patch(f"/api/v1/admin/users/{admin_id}/role", json={"role": "user"}, headers=admin).status_code == 400
    assert client.patch(f"/api/v1/admin/users/{admin_id}/status", json={"is_active": False}, headers=admin).status_code == 400

    # Deactivating a user revokes their active sessions immediately.
    assert client.patch(f"/api/v1/admin/users/{user_id}/status", json={"is_active": False}, headers=admin).status_code == 200
    assert client.get("/api/v1/profile", headers=user).status_code == 403

    # Admin course CRUD.
    course_resp = client.post(
        "/api/v1/courses",
        json={
            "title": "Redis Crash Course",
            "provider": "Redis University",
            "url": "https://university.redis.io/",
            "description": "Learn in-memory caching, TTLs, and data structures in Redis.",
            "skill_tags": ["Redis", "Caching"],
            "difficulty": "beginner",
            "duration_hours": 6,
            "is_free": True,
            "rating": 4.7,
        },
        headers=admin,
    )
    assert course_resp.status_code == 201
    cid = course_resp.json()["data"]["id"]
    assert client.put(f"/api/v1/courses/{cid}", json={"duration_hours": 8}, headers=admin).status_code == 200
    assert client.delete(f"/api/v1/courses/{cid}", headers=admin).status_code == 200

    # Admin audit logs recorded.
    logs = client.get("/api/v1/admin/logs", headers=admin)
    assert logs.status_code == 200
    assert logs.json()["meta"]["total"] >= 4
