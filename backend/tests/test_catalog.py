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
from pymongo.errors import DuplicateKeyError

from app.core.exceptions import UnauthorizedError
from app.database.connection import get_database
from app.database.seed_data import SEED_JOB_ROLES, SEED_SKILLS
from app.main import create_app
from app.models.collections import Collections
from app.services.catalog_service import normalize_name, slugify
from app.services.firebase_service import FirebaseIdentity
from scripts.seed_catalog import seed_catalog


def _get_nested(doc: dict[str, Any], path: str) -> Any:
    parts = path.split(".")
    current: Any = doc
    for part in parts:
        if isinstance(current, list):
            return [item.get(part) for item in current if isinstance(item, dict)]
        if isinstance(current, dict):
            current = current.get(part)
        else:
            return None
    return current


def _matches_condition(value: Any, condition: Any) -> bool:
    if isinstance(condition, dict):
        for op, expected in condition.items():
            if op == "$ne":
                if value == expected:
                    return False
            elif op == "$gt":
                if value is None or not (value > expected):
                    return False
            elif op == "$regex":
                flags = re.IGNORECASE if "i" in condition.get("$options", "") else 0
                pattern = re.compile(expected, flags)
                if isinstance(value, list):
                    if not any(isinstance(v, str) and pattern.search(v) for v in value):
                        return False
                elif not (isinstance(value, str) and pattern.search(value)):
                    return False
            elif op == "$options":
                continue
        return True

    if isinstance(value, list):
        return condition in value
    return value == condition


def _matches(doc: dict[str, Any], query: dict[str, Any]) -> bool:
    for key, condition in query.items():
        if key == "$and":
            if not all(_matches(doc, sub) for sub in condition):
                return False
        elif key == "$or":
            if not any(_matches(doc, sub) for sub in condition):
                return False
        else:
            value = _get_nested(doc, key) if "." in key else doc.get(key)
            if not _matches_condition(value, condition):
                return False
    return True


def _apply_update(doc: dict[str, Any], update: dict[str, Any]) -> None:
    for key, value in update.get("$set", {}).items():
        doc[key] = deepcopy(value)
    for key, value in update.get("$addToSet", {}).items():
        arr = doc.setdefault(key, [])
        if value not in arr:
            arr.append(value)


@dataclass
class _InsertResult:
    inserted_id: Any


@dataclass
class _UpdateResult:
    modified_count: int
    upserted_id: Any = None


@dataclass
class _DeleteResult:
    deleted_count: int


class _FakeCursor:
    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs

    def sort(self, field: str, direction: int = 1) -> "_FakeCursor":
        self._docs.sort(key=lambda d: str(d.get(field, "")).lower(), reverse=(direction < 0))
        return self

    def skip(self, count: int) -> "_FakeCursor":
        self._docs = self._docs[count:]
        return self

    def limit(self, count: int) -> "_FakeCursor":
        self._docs = self._docs[:count]
        return self

    async def to_list(self, length: int | None = None) -> list[dict[str, Any]]:
        if length is None:
            return [deepcopy(d) for d in self._docs]
        return [deepcopy(d) for d in self._docs[:length]]


class CatalogCollection:
    def __init__(self, unique_fields: tuple[str, ...] = (), sparse_unique: tuple[str, ...] = ()) -> None:
        self.docs: list[dict[str, Any]] = []
        self.unique_fields = unique_fields
        self.sparse_unique = sparse_unique

    def _check_unique(self, candidate: dict[str, Any], exclude_id: Any = None) -> None:
        for field in self.unique_fields:
            value = candidate.get(field)
            if field in self.sparse_unique and value is None:
                continue
            for existing in self.docs:
                if exclude_id is not None and existing.get("_id") == exclude_id:
                    continue
                if existing.get(field) == value:
                    raise DuplicateKeyError(f"Duplicate value for {field}")

    async def insert_one(self, doc: dict[str, Any]) -> _InsertResult:
        stored = deepcopy(doc)
        stored.setdefault("_id", ObjectId())
        self._check_unique(stored)
        self.docs.append(stored)
        return _InsertResult(inserted_id=stored["_id"])

    async def find_one(self, query: dict[str, Any]) -> dict[str, Any] | None:
        for doc in self.docs:
            if _matches(doc, query):
                return deepcopy(doc)
        return None

    def find(self, query: dict[str, Any]) -> _FakeCursor:
        return _FakeCursor([d for d in self.docs if _matches(d, query)])

    async def count_documents(self, query: dict[str, Any]) -> int:
        return sum(1 for d in self.docs if _matches(d, query))

    async def update_one(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        upsert: bool = False,
    ) -> _UpdateResult:
        for doc in self.docs:
            if _matches(doc, query):
                updated = deepcopy(doc)
                _apply_update(updated, update)
                self._check_unique(updated, exclude_id=doc.get("_id"))
                changed = updated != doc
                doc.clear()
                doc.update(updated)
                return _UpdateResult(modified_count=1 if changed else 0)
        if upsert:
            new_doc: dict[str, Any] = {"_id": ObjectId()}
            for k, v in update.get("$setOnInsert", {}).items():
                new_doc[k] = deepcopy(v)
            _apply_update(new_doc, update)
            self._check_unique(new_doc)
            self.docs.append(new_doc)
            return _UpdateResult(modified_count=0, upserted_id=new_doc["_id"])
        return _UpdateResult(modified_count=0)

    async def find_one_and_update(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        return_document: ReturnDocument = ReturnDocument.BEFORE,
    ) -> dict[str, Any] | None:
        for doc in self.docs:
            if _matches(doc, query):
                before = deepcopy(doc)
                _apply_update(doc, update)
                return deepcopy(doc) if return_document == ReturnDocument.AFTER else before
        return None

    async def delete_one(self, query: dict[str, Any]) -> _DeleteResult:
        for idx, doc in enumerate(self.docs):
            if _matches(doc, query):
                self.docs.pop(idx)
                return _DeleteResult(deleted_count=1)
        return _DeleteResult(deleted_count=0)

    async def aggregate(self, pipeline: list[dict[str, Any]]) -> _FakeCursor:
        group_field = pipeline[0]["$group"]["_id"].lstrip("$")
        counts: dict[str, int] = {}
        for doc in self.docs:
            key = doc.get(group_field)
            counts[key] = counts.get(key, 0) + 1
        rows = [{"_id": k, "count": v} for k, v in sorted(counts.items(), key=lambda x: str(x[0]))]
        return _FakeCursor(rows)


class CatalogDatabase:
    def __init__(self) -> None:
        self._cols = {
            Collections.USERS: CatalogCollection(("email", "firebase_uid"), ("firebase_uid",)),
            Collections.USER_PROFILES: CatalogCollection(("user_id",)),
            Collections.AUTH_SESSIONS: CatalogCollection(("_id",)),
            Collections.SKILLS: CatalogCollection(("normalized_name",)),
            Collections.JOB_ROLES: CatalogCollection(("slug",)),
            Collections.COURSES: CatalogCollection(("slug",)),
            Collections.SKILL_ASSESSMENTS: CatalogCollection(("slug",)),
            Collections.ADMIN_LOGS: CatalogCollection(),
        }

    def __getitem__(self, name: str) -> CatalogCollection:
        return self._cols[name]


@pytest.fixture
def catalog_db() -> CatalogDatabase:
    return CatalogDatabase()


@pytest.fixture
def catalog_client(catalog_db: CatalogDatabase) -> Generator[TestClient, None, None]:
    identities = {
        "user-tok": FirebaseIdentity(
            uid="fb-user", email="user@example.com", name="Regular User", email_verified=True, sign_in_provider="password"
        ),
        "admin-tok": FirebaseIdentity(
            uid="fb-admin", email="admin@example.com", name="Admin User", email_verified=True, sign_in_provider="password"
        ),
    }

    async def fake_verify(raw_token: str, *, check_revoked: bool = True) -> FirebaseIdentity:
        if raw_token not in identities:
            raise UnauthorizedError("Invalid Firebase authentication token.")
        return identities[raw_token]

    app = create_app()
    app.dependency_overrides[get_database] = lambda: catalog_db

    with (
        patch("app.main.connect_to_database", new=AsyncMock(return_value=False)),
        patch("app.main.close_database_connection", new=AsyncMock()),
        patch("app.main.initialize_firebase", return_value=False),
        patch("app.routes.auth.verify_firebase_id_token", side_effect=fake_verify),
        patch("app.core.dependencies.verify_firebase_id_token", side_effect=fake_verify),
        TestClient(app, raise_server_exceptions=False) as client,
    ):
        yield client


def _login(client: TestClient, token: str, *, make_admin: bool = False, db: CatalogDatabase | None = None) -> dict[str, str]:
    resp = client.post("/api/v1/auth/session", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    sid = resp.json()["data"]["session"]["session_id"]
    if make_admin and db is not None:
        uid = resp.json()["data"]["user"]["firebase_uid"]
        for user in db[Collections.USERS].docs:
            if user["firebase_uid"] == uid:
                user["role"] = "admin"
    return {"Authorization": f"Bearer {token}", "Cookie": f"session_id={sid}"}


def test_seed_data_integrity() -> None:
    skill_names = [normalize_name(s["name"]) for s in SEED_SKILLS]
    assert len(skill_names) == len(set(skill_names)), "Duplicate skill names in SEED_SKILLS"
    skill_set = set(skill_names)

    role_slugs = [slugify(r["name"]) for r in SEED_JOB_ROLES]
    assert len(role_slugs) == len(set(role_slugs)), "Duplicate role slugs in SEED_JOB_ROLES"

    for role in SEED_JOB_ROLES:
        req_set = {normalize_name(s["skill_name"]) for s in role["required_skills"]}
        pref_set = {normalize_name(s["skill_name"]) for s in role["preferred_skills"]}
        assert len(req_set) == len(role["required_skills"]), f"Duplicate required skill in {role['name']}"
        assert len(pref_set) == len(role["preferred_skills"]), f"Duplicate preferred skill in {role['name']}"
        assert not (req_set & pref_set), f"Overlap between required & preferred in {role['name']}"
        missing = (req_set | pref_set) - skill_set
        assert not missing, f"Role {role['name']} references unseeded skills: {missing}"


@pytest.mark.asyncio
async def test_seed_catalog_is_idempotent(catalog_db: CatalogDatabase) -> None:
    first = await seed_catalog(catalog_db)
    assert first["skills_inserted"] == len(SEED_SKILLS)
    assert first["roles_inserted"] == len(SEED_JOB_ROLES)
    assert first["skills_total"] == len(SEED_SKILLS)
    assert first["roles_total"] == len(SEED_JOB_ROLES)

    second = await seed_catalog(catalog_db)
    assert second["skills_inserted"] == 0
    assert second["roles_inserted"] == 0
    assert second["skills_total"] == len(SEED_SKILLS)
    assert second["roles_total"] == len(SEED_JOB_ROLES)


def test_skills_crud_search_filter_pagination_and_rbac(
    catalog_client: TestClient,
    catalog_db: CatalogDatabase,
) -> None:
    assert catalog_client.get("/api/v1/skills").status_code == 401

    user_headers = _login(catalog_client, "user-tok")
    admin_headers = _login(catalog_client, "admin-tok", make_admin=True, db=catalog_db)

    # Regular user cannot create skills.
    assert (
        catalog_client.post(
            "/api/v1/skills",
            json={"name": "Rust", "category": "Programming Languages", "aliases": ["rustlang"]},
            headers=user_headers,
        ).status_code
        == 403
    )

    # Admin creates skills (including regex-special name C++).
    c1 = catalog_client.post(
        "/api/v1/skills",
        json={
            "name": "C++",
            "category": "Programming Languages",
            "aliases": ["cpp", "CPP", "C++"],
            "description": "Systems programming language.",
        },
        headers=admin_headers,
    )
    assert c1.status_code == 201
    skill_id = c1.json()["data"]["id"]
    assert c1.json()["data"]["normalized_name"] == "c++"
    assert c1.json()["data"]["aliases"] == ["cpp"]

    # Duplicate skill rejected (case-insensitive / extra spaces).
    dup = catalog_client.post(
        "/api/v1/skills",
        json={"name": "  c++  ", "category": "Programming Languages"},
        headers=admin_headers,
    )
    assert dup.status_code == 409

    # Create two more skills for pagination & filtering.
    assert (
        catalog_client.post(
            "/api/v1/skills",
            json={"name": "Rust", "category": "Programming Languages", "aliases": ["rustlang"]},
            headers=admin_headers,
        ).status_code
        == 201
    )
    assert (
        catalog_client.post(
            "/api/v1/skills",
            json={"name": "Docker", "category": "DevOps", "aliases": ["k8s-friend"]},
            headers=admin_headers,
        ).status_code
        == 201
    )

    # Regular user can search by regex-special name & alias, filter by category, and paginate.
    cpp_search = catalog_client.get("/api/v1/skills?search=C%2B%2B", headers=user_headers)
    assert cpp_search.status_code == 200
    assert len(cpp_search.json()["data"]) == 1

    alias_search = catalog_client.get("/api/v1/skills?search=rustlang", headers=user_headers)
    assert alias_search.status_code == 200
    assert alias_search.json()["data"][0]["name"] == "Rust"

    paged = catalog_client.get(
        "/api/v1/skills?category=Programming%20Languages&page=1&page_size=1",
        headers=user_headers,
    )
    assert paged.status_code == 200
    assert len(paged.json()["data"]) == 1
    assert paged.json()["meta"] == {"page": 1, "page_size": 1, "total": 2, "total_pages": 2}

    cats = catalog_client.get("/api/v1/skills/categories", headers=user_headers)
    assert cats.status_code == 200
    cat_map = {item["category"]: item["count"] for item in cats.json()["data"]}
    assert cat_map == {"DevOps": 1, "Programming Languages": 2}

    # Update & duplicate rename protection.
    assert (
        catalog_client.put(
            f"/api/v1/skills/{skill_id}",
            json={"name": "rust"},
            headers=admin_headers,
        ).status_code
        == 409
    )
    updated = catalog_client.put(
        f"/api/v1/skills/{skill_id}",
        json={"description": "Updated description", "aliases": ["cpp", "modern cpp"]},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["data"]["description"] == "Updated description"

    # Regular user cannot delete.
    assert catalog_client.delete(f"/api/v1/skills/{skill_id}", headers=user_headers).status_code == 403

    # Admin deletes; subsequent get returns 404; invalid id returns 404.
    assert catalog_client.delete(f"/api/v1/skills/{skill_id}", headers=admin_headers).status_code == 200
    assert catalog_client.get(f"/api/v1/skills/{skill_id}", headers=user_headers).status_code == 404
    assert catalog_client.get("/api/v1/skills/not-an-object-id", headers=user_headers).status_code == 404

    # Admin audit logs recorded.
    actions = [log["action"] for log in catalog_db[Collections.ADMIN_LOGS].docs]
    assert actions == ["skill.create", "skill.create", "skill.create", "skill.update", "skill.delete"]


def test_job_roles_crud_filters_validation_and_rbac(
    catalog_client: TestClient,
    catalog_db: CatalogDatabase,
) -> None:
    user_headers = _login(catalog_client, "user-tok")
    admin_headers = _login(catalog_client, "admin-tok", make_admin=True, db=catalog_db)

    payload = {
        "name": "Backend Developer",
        "category": "Backend Development",
        "experience_level": "entry",
        "description": "Builds scalable REST APIs and MongoDB services.",
        "required_skills": [
            {"skill_name": "Python", "proficiency_level": "advanced", "importance_weight": 5},
            {"skill_name": "FastAPI", "proficiency_level": "intermediate", "importance_weight": 4},
        ],
        "preferred_skills": [
            {"skill_name": "Docker", "proficiency_level": "beginner", "importance_weight": 3},
        ],
    }

    # Regular user blocked from creating.
    assert catalog_client.post("/api/v1/job-roles", json=payload, headers=user_headers).status_code == 403

    # Admin creates job role.
    created = catalog_client.post("/api/v1/job-roles", json=payload, headers=admin_headers)
    assert created.status_code == 201
    role = created.json()["data"]
    role_id = role["id"]
    assert role["slug"] == "backend-developer"

    # Duplicate slug rejected.
    assert catalog_client.post("/api/v1/job-roles", json=payload, headers=admin_headers).status_code == 409

    # Overlap between required & preferred rejected.
    bad_overlap = {
        **payload,
        "name": "Platform Engineer",
        "preferred_skills": [
            {"skill_name": "python", "proficiency_level": "beginner", "importance_weight": 2}
        ],
    }
    assert catalog_client.post("/api/v1/job-roles", json=bad_overlap, headers=admin_headers).status_code == 400

    # Lookup by ID and by slug both work.
    assert catalog_client.get(f"/api/v1/job-roles/{role_id}", headers=user_headers).status_code == 200
    assert catalog_client.get("/api/v1/job-roles/backend-developer", headers=user_headers).status_code == 200

    # Filter by skill, category, experience_level, and search.
    by_skill = catalog_client.get("/api/v1/job-roles?skill=docker", headers=user_headers)
    assert by_skill.status_code == 200
    assert len(by_skill.json()["data"]) == 1

    by_level = catalog_client.get("/api/v1/job-roles?experience_level=senior", headers=user_headers)
    assert by_level.status_code == 200
    assert by_level.json()["meta"]["total"] == 0

    cats = catalog_client.get("/api/v1/job-roles/categories", headers=user_headers)
    assert cats.status_code == 200
    assert cats.json()["data"] == [{"category": "Backend Development", "count": 1}]

    # Admin updates & deletes.
    upd = catalog_client.put(
        f"/api/v1/job-roles/{role_id}",
        json={"experience_level": "mid"},
        headers=admin_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["data"]["experience_level"] == "mid"

    assert catalog_client.delete(f"/api/v1/job-roles/{role_id}", headers=user_headers).status_code == 403
    assert catalog_client.delete(f"/api/v1/job-roles/{role_id}", headers=admin_headers).status_code == 200
    assert catalog_client.get(f"/api/v1/job-roles/{role_id}", headers=user_headers).status_code == 404
