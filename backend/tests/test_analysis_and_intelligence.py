import re
from collections.abc import Generator
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from bson import ObjectId
from fastapi.testclient import TestClient
from pymongo import ReturnDocument

from app.core.exceptions import UnauthorizedError
from app.database.connection import get_database
from app.database.seed_data import SEED_JOB_ROLES, SEED_SKILLS
from app.main import create_app
from app.models.collections import Collections
from app.services.catalog_service import normalize_name, slugify
from app.services.firebase_service import FirebaseIdentity
from app.services.nlp_service import extract_skills_from_text


def _get_nested(doc: dict[str, Any], path: str) -> Any:
    current: Any = doc
    for part in path.split("."):
        if isinstance(current, list):
            return [i.get(part) for i in current if isinstance(i, dict)]
        if isinstance(current, dict):
            current = current.get(part)
        else:
            return None
    return current


def _matches_condition(val: Any, cond: Any) -> bool:
    if isinstance(cond, dict):
        for op, expected in cond.items():
            if op == "$ne" and val == expected:
                return False
            if op == "$gt" and (val is None or not (val > expected)):
                return False
            if op == "$regex":
                flags = re.IGNORECASE if "i" in cond.get("$options", "") else 0
                pat = re.compile(expected, flags)
                if isinstance(val, list):
                    if not any(isinstance(v, str) and pat.search(v) for v in val):
                        return False
                elif not (isinstance(val, str) and pat.search(val)):
                    return False
        return True
    if isinstance(val, list):
        return cond in val
    return val == cond


def _matches(doc: dict[str, Any], query: dict[str, Any]) -> bool:
    for key, cond in query.items():
        if key == "$and":
            if not all(_matches(doc, s) for s in cond):
                return False
        elif key == "$or":
            if not any(_matches(doc, s) for s in cond):
                return False
        else:
            val = _get_nested(doc, key) if "." in key else doc.get(key)
            if not _matches_condition(val, cond):
                return False
    return True


def _apply_update(doc: dict[str, Any], update: dict[str, Any]) -> None:
    for k, v in update.get("$set", {}).items():
        doc[k] = deepcopy(v)
    for k, v in update.get("$addToSet", {}).items():
        arr = doc.setdefault(k, [])
        if v not in arr:
            arr.append(v)


@dataclass
class _InsertResult:
    inserted_id: Any


@dataclass
class _UpdateResult:
    modified_count: int


@dataclass
class _DeleteResult:
    deleted_count: int


class _FakeCursor:
    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs

    def sort(self, field: str, direction: int = 1) -> "_FakeCursor":
        self._docs.sort(key=lambda d: d.get(field) or "", reverse=(direction < 0))
        return self

    def skip(self, n: int) -> "_FakeCursor":
        self._docs = self._docs[n:]
        return self

    def limit(self, n: int) -> "_FakeCursor":
        self._docs = self._docs[:n]
        return self

    async def to_list(self, length: int | None = None) -> list[dict[str, Any]]:
        if length is None:
            return [deepcopy(d) for d in self._docs]
        return [deepcopy(d) for d in self._docs[:length]]


class MemCollection:
    def __init__(self) -> None:
        self.docs: list[dict[str, Any]] = []

    async def insert_one(self, doc: dict[str, Any]) -> _InsertResult:
        stored = deepcopy(doc)
        stored.setdefault("_id", ObjectId())
        self.docs.append(stored)
        return _InsertResult(stored["_id"])

    async def find_one(self, query: dict[str, Any], sort: list[tuple[str, int]] | None = None) -> dict[str, Any] | None:
        matched = [d for d in self.docs if _matches(d, query)]
        if not matched:
            return None
        if sort:
            field, direction = sort[0]
            matched.sort(key=lambda d: d.get(field) or "", reverse=(direction < 0))
        return deepcopy(matched[0])

    def find(self, query: dict[str, Any]) -> _FakeCursor:
        return _FakeCursor([d for d in self.docs if _matches(d, query)])

    async def count_documents(self, query: dict[str, Any]) -> int:
        return sum(1 for d in self.docs if _matches(d, query))

    async def update_one(self, query: dict[str, Any], update: dict[str, Any], upsert: bool = False) -> _UpdateResult:
        for d in self.docs:
            if _matches(d, query):
                _apply_update(d, update)
                return _UpdateResult(1)
        if upsert:
            nd: dict[str, Any] = {"_id": ObjectId()}
            for k, v in update.get("$setOnInsert", {}).items():
                nd[k] = deepcopy(v)
            _apply_update(nd, update)
            self.docs.append(nd)
            return _UpdateResult(1)
        return _UpdateResult(0)

    async def find_one_and_update(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        upsert: bool = False,
        return_document: ReturnDocument = ReturnDocument.BEFORE,
    ) -> dict[str, Any] | None:
        for d in self.docs:
            if _matches(d, query):
                before = deepcopy(d)
                _apply_update(d, update)
                return deepcopy(d) if return_document == ReturnDocument.AFTER else before
        if upsert:
            nd: dict[str, Any] = {"_id": ObjectId()}
            for k, v in update.get("$setOnInsert", {}).items():
                nd[k] = deepcopy(v)
            _apply_update(nd, update)
            self.docs.append(nd)
            return deepcopy(nd) if return_document == ReturnDocument.AFTER else None
        return None

    async def delete_one(self, query: dict[str, Any]) -> _DeleteResult:
        for idx, d in enumerate(self.docs):
            if _matches(d, query):
                self.docs.pop(idx)
                return _DeleteResult(1)
        return _DeleteResult(0)

    async def update_many(self, query: dict[str, Any], update: dict[str, Any]) -> _UpdateResult:
        count = 0
        for d in self.docs:
            if _matches(d, query):
                _apply_update(d, update)
                count += 1
        return _UpdateResult(count)


class MemDB:
    def __init__(self) -> None:
        self._cols: dict[str, MemCollection] = {}
        now = datetime.now(timezone.utc)
        for s in SEED_SKILLS:
            self[Collections.SKILLS].docs.append(
                {
                    "_id": ObjectId(),
                    "name": s["name"],
                    "normalized_name": normalize_name(s["name"]),
                    "category": s["category"],
                    "aliases": list(s.get("aliases", [])),
                    "created_at": now,
                    "updated_at": now,
                }
            )
        for r in SEED_JOB_ROLES:
            self[Collections.JOB_ROLES].docs.append(
                {
                    "_id": ObjectId(),
                    "name": r["name"],
                    "slug": slugify(r["name"]),
                    "category": r["category"],
                    "description": r["description"],
                    "experience_level": r["experience_level"],
                    "required_skills": [
                        {**req, "normalized_name": normalize_name(req["skill_name"])}
                        for req in r["required_skills"]
                    ],
                    "preferred_skills": [
                        {**pref, "normalized_name": normalize_name(pref["skill_name"])}
                        for pref in r["preferred_skills"]
                    ],
                    "created_at": now,
                    "updated_at": now,
                }
            )

    def __getitem__(self, name: str) -> MemCollection:
        return self._cols.setdefault(name, MemCollection())


@pytest.fixture
def mem_db() -> MemDB:
    return MemDB()


@pytest.fixture
def api_client(mem_db: MemDB) -> Generator[TestClient, None, None]:
    identities = {
        "alice-tok": FirebaseIdentity("uid-alice", "alice@example.com", "Alice", True, "password"),
        "bob-tok": FirebaseIdentity("uid-bob", "bob@example.com", "Bob", True, "password"),
    }

    async def fake_verify(token: str, *, check_revoked: bool = True) -> FirebaseIdentity:
        if token not in identities:
            raise UnauthorizedError("Invalid token")
        return identities[token]

    app = create_app()
    app.dependency_overrides[get_database] = lambda: mem_db
    with (
        patch("app.main.connect_to_database", new=AsyncMock(return_value=False)),
        patch("app.main.close_database_connection", new=AsyncMock()),
        patch("app.main.initialize_firebase", return_value=False),
        patch("app.routes.auth.verify_firebase_id_token", side_effect=fake_verify),
        patch("app.core.dependencies.verify_firebase_id_token", side_effect=fake_verify),
        TestClient(app, raise_server_exceptions=False) as client,
    ):
        yield client


def _login(client: TestClient, token: str) -> dict[str, str]:
    resp = client.post("/api/v1/auth/session", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    sid = resp.json()["data"]["session"]["session_id"]
    return {"Authorization": f"Bearer {token}", "Cookie": f"session_id={sid}"}


def test_nlp_extraction_evidence_and_no_false_positives(mem_db: MemDB) -> None:
    catalog = mem_db[Collections.SKILLS].docs
    resume_text = (
        "Summary:\n"
        "Good communicator who enjoys happy teamwork.\n"
        "Experience:\n"
        "Built RESTful APIs with Python (4 years experience) and FastAPI.\n"
        "Deployed services using Docker and k8s.\n"
        "Basic familiarity with SQL."
    )
    extracted, engine = extract_skills_from_text(resume_text, catalog, source="resume")
    assert engine == "en_core_web_sm"
    by_norm = {s["normalized_name"]: s for s in extracted}

    assert "python" in by_norm
    assert by_norm["python"]["proficiency_level"] == "advanced"
    assert by_norm["python"]["evidence"]
    assert "fastapi" in by_norm
    assert "kubernetes" in by_norm  # alias match: k8s
    assert by_norm["kubernetes"]["match_type"] == "alias"
    assert "rest apis" in by_norm  # alias match: RESTful APIs
    assert by_norm["rest apis"]["match_type"] == "alias"
    assert "docker" in by_norm
    assert by_norm["sql"]["proficiency_level"] == "beginner"
    # Must NOT hallucinate Go from "Good" or unmentioned React.
    assert "go" not in by_norm
    assert "react" not in by_norm


def test_jd_analysis_current_skills_gap_compare_trends_and_history(
    api_client: TestClient,
    mem_db: MemDB,
) -> None:
    alice = _login(api_client, "alice-tok")
    bob = _login(api_client, "bob-tok")

    # Seed a parsed resume for Alice.
    user_id = str(mem_db[Collections.USERS].docs[0]["_id"])
    resume_id = str(ObjectId())
    mem_db[Collections.RESUMES].docs.append(
        {
            "_id": ObjectId(resume_id),
            "user_id": user_id,
            "original_filename": "alice.pdf",
            "extracted_text": (
                "Skills:\nPython, FastAPI, MongoDB, Git\n"
                "Experience:\nBuilt scalable REST APIs in Python and FastAPI for 4 years."
            ),
            "parsed_data": {"sections": {"skills": "Python, FastAPI, MongoDB, Git", "experience": "Python FastAPI REST APIs"}},
            "uploaded_at": datetime.now(timezone.utc),
        }
    )

    # Feature 6: Job description analysis.
    jd_resp = api_client.post(
        "/api/v1/analysis/job-description",
        json={
            "title": "Junior Backend Engineer",
            "job_description": (
                "Requirements:\n"
                "3+ years of Python and FastAPI experience. Strong REST APIs and SQL skills.\n"
                "Nice to have:\n"
                "Docker and Redis familiarity."
            ),
        },
        headers=alice,
    )
    assert jd_resp.status_code == 200
    jd_data = jd_resp.json()["data"]
    assert jd_data["min_experience_years"] == 3
    req_names = {s["normalized_name"] for s in jd_data["required_skills"]}
    pref_names = {s["normalized_name"] for s in jd_data["preferred_skills"]}
    assert {"python", "fastapi", "rest apis", "sql"} <= req_names
    assert {"docker", "redis"} <= pref_names

    # Feature 7: Extract skills from owned resume (Bob gets 404).
    ext_ok = api_client.post("/api/v1/analysis/extract-skills", json={"resume_id": resume_id}, headers=alice)
    assert ext_ok.status_code == 200
    assert ext_ok.json()["data"]["total_skills"] >= 4
    assert api_client.post("/api/v1/analysis/extract-skills", json={"resume_id": resume_id}, headers=bob).status_code == 404

    # Feature 8 & 13: Current skill & proficiency assessment.
    curr = api_client.post(
        "/api/v1/analysis/current-skills",
        json={"resume_id": resume_id, "include_profile_skills": True},
        headers=alice,
    )
    assert curr.status_code == 200
    assert curr.json()["data"]["overall_proficiency_score"] >= 1.0

    # Features 9, 10, 11: Skill gap against Backend Developer role.
    gap_resp = api_client.post(
        "/api/v1/analysis/skill-gap",
        json={"resume_id": resume_id, "job_role_id": "backend-developer"},
        headers=alice,
    )
    assert gap_resp.status_code == 201
    gap = gap_resp.json()["data"]
    assert gap["readiness_score"] + gap["skill_gap_score"] == pytest.approx(100.0, abs=0.2)
    assert gap["missing_count"] >= 1
    assert gap["matched_count"] >= 1
    analysis_id = gap["id"]
    history_id = gap["history_id"]

    # Bob cannot view Alice's analysis.
    assert api_client.get(f"/api/v1/analysis/{analysis_id}", headers=bob).status_code == 404
    assert api_client.get(f"/api/v1/analysis/{analysis_id}", headers=alice).status_code == 200

    # Second analysis against custom JD.
    jd_gap = api_client.post(
        "/api/v1/analysis/skill-gap",
        json={
            "resume_id": resume_id,
            "job_title": "API Developer",
            "job_description": "Requirements:\nPython, FastAPI, REST APIs, MongoDB\nPreferred:\nDocker",
        },
        headers=alice,
    )
    assert jd_gap.status_code == 201
    assert jd_gap.json()["data"]["readiness_score"] > gap["readiness_score"]

    # Feature 19: Career role comparison.
    comp = api_client.post(
        "/api/v1/analysis/compare-roles",
        json={"resume_id": resume_id, "job_role_ids": ["backend-developer", "frontend-developer", "data-analyst"]},
        headers=alice,
    )
    assert comp.status_code == 200
    assert comp.json()["data"]["best_fit_role_name"] == "Backend Developer"
    assert len(comp.json()["data"]["roles"]) == 3

    # Feature 20: Skill trends.
    trends = api_client.get("/api/v1/analysis/trends", headers=alice)
    assert trends.status_code == 200
    assert trends.json()["data"]["total_analyses"] == 2
    assert trends.json()["data"]["readiness_delta"] > 0

    # Feature 22: Analysis history & deletion.
    hist = api_client.get("/api/v1/analysis/history?page=1&page_size=10", headers=alice)
    assert hist.status_code == 200
    assert hist.json()["meta"]["total"] == 2
    assert api_client.delete(f"/api/v1/analysis/history/{history_id}", headers=bob).status_code == 404
    assert api_client.delete(f"/api/v1/analysis/history/{history_id}", headers=alice).status_code == 200
    assert api_client.get(f"/api/v1/analysis/{analysis_id}", headers=alice).status_code == 404


def test_certifications_wrapped_skills_and_personalized_course_filtering(
    api_client: TestClient,
    mem_db: MemDB,
) -> None:
    from app.database.seed_data import SEED_COURSES
    from app.services.nlp_service import extract_certifications_from_text

    now = datetime.now(timezone.utc)
    for course in SEED_COURSES:
        mem_db[Collections.COURSES].docs.append(
            {
                "_id": ObjectId(),
                **course,
                "slug": slugify(course["title"]),
                "created_at": now,
                "updated_at": now,
            }
        )

    alice = _login(api_client, "alice-tok")
    alice_user_id = str(mem_db[Collections.USERS].docs[0]["_id"])
    resume_text = (
        "SUMMARY\n"
        "Computer Science student with strong Java, SQL, and Data Structures &\n"
        "Algorithms fundamentals. Built REST APIs with React.js, MongoDB Atlas, and AWS.\n"
        "Used Git and GitHub for code reviews.\n"
        "CERTIFICATIONS & ACHIEVEMENTS\n"
        "- Solved 500+ DSA problems\n"
        "- AWS Certified Cloud Practitioner\n"
        "- MongoDB Associate Developer\n"
        "- GitHub Foundations\n"
    )
    resume_id = ObjectId()
    mem_db[Collections.RESUMES].docs.append(
        {
            "_id": resume_id,
            "user_id": alice_user_id,
            "original_filename": "resume.pdf",
            "extracted_text": resume_text,
            "parsed_data": {"sections": {"summary": resume_text}},
            "parse_status": "parsed",
        }
    )

    # Profile adds a duplicate alias (React.js) plus a new skill (Docker) — must merge without duplicates.
    api_client.put("/api/v1/profile", json={"skills": ["React.js", "Docker"]}, headers=alice)

    # Direct certification extraction check.
    certs = extract_certifications_from_text(resume_text)
    cert_names = {c["name"] for c in certs}
    assert "AWS Certified Cloud Practitioner" in cert_names
    assert "MongoDB Associate Developer" in cert_names
    assert "GitHub Foundations" in cert_names

    # Wrapped phrase + alias ("DSA") must boost occurrences & level.
    skills_catalog = mem_db[Collections.SKILLS].docs
    extracted, _ = extract_skills_from_text(resume_text, skills_catalog, certifications=certs, source="resume")
    by_norm = {s["normalized_name"]: s for s in extracted}
    assert by_norm["data structures & algorithms"]["occurrences"] >= 2
    assert by_norm["data structures & algorithms"]["proficiency_level"] in {"intermediate", "advanced", "expert"}
    assert by_norm["aws"]["proficiency_level"] in {"intermediate", "advanced", "expert"}

    # Add a verified MongoDB assessment attempt (100%).
    mem_db[Collections.PROGRESS_RECORDS].docs.append(
        {
            "_id": ObjectId(),
            "user_id": alice_user_id,
            "record_type": "assessment_attempt",
            "assessment_title": "Backend Assessment",
            "skill_scores": {"MongoDB": 100.0},
            "submitted_at": now,
        }
    )

    # Run Software Engineer gap analysis.
    gap = api_client.post(
        "/api/v1/analysis/skill-gap",
        json={
            "resume_id": str(resume_id),
            "job_role_id": "software-engineer",
            "include_profile_skills": True,
        },
        headers=alice,
    )
    assert gap.status_code == 201
    g_data = gap.json()["data"]
    assert {c["name"] for c in g_data["certifications"]} >= {
        "AWS Certified Cloud Practitioner",
        "MongoDB Associate Developer",
    }
    matched_names = {s["skill_name"] for s in g_data["matched_skills"]}
    missing_names = {s["skill_name"] for s in g_data["missing_skills"]}
    assert {"Java", "SQL", "Data Structures & Algorithms", "Git", "Docker"} <= matched_names
    assert "Python" in missing_names
    assert "Docker" not in missing_names

    # Check source transparency on matched Docker (profile) & DSA (resume).
    docker_item = next(s for s in g_data["matched_skills"] if s["skill_name"] == "Docker")
    assert "profile" in docker_item["sources"]
    dsa_item = next(s for s in g_data["matched_skills"] if s["skill_name"] == "Data Structures & Algorithms")
    assert "resume" in dsa_item["sources"]

    # Assessment-verified MongoDB must preserve both resume + assessment sources when checked against Backend Developer.
    backend_gap = api_client.post(
        "/api/v1/analysis/skill-gap",
        json={
            "resume_id": str(resume_id),
            "job_role_id": "backend-developer",
            "include_profile_skills": True,
        },
        headers=alice,
    )
    assert backend_gap.status_code == 201
    mongo_item = next(
        s for s in backend_gap.json()["data"]["matched_skills"] if s["skill_name"] == "MongoDB"
    )
    assert "resume" in mongo_item["sources"]
    assert "assessment" in mongo_item["sources"]

    # Personalized course recommendations must exclude redundant AWS cert & unrelated ML/Data courses.
    rec_resp = api_client.get(f"/api/v1/courses/recommended?analysis_id={g_data['id']}&limit=10", headers=alice)
    assert rec_resp.status_code == 200
    rec_titles = [c["title"] for c in rec_resp.json()["data"]]
    assert "AWS Cloud Practitioner Foundations" not in rec_titles
    assert "Machine Learning with Scikit-learn" not in rec_titles
    assert "Data Analysis with Pandas & NumPy" not in rec_titles
    assert "MongoDB for Python Developers" not in rec_titles
    assert "Python for Backend Developers" in rec_titles
    assert "Automated Testing with Pytest" in rec_titles
    assert "Docker & Containers in Practice" not in rec_titles  # Docker is already in profile!
    for c in rec_resp.json()["data"]:
        assert c["recommendation_reason"]
        assert c["matched_gap_skills"]
