import io
import zipfile
from collections.abc import Generator
from copy import deepcopy
from dataclasses import dataclass
from typing import Any
from unittest.mock import AsyncMock, patch

import pymupdf
import pytest
from bson import ObjectId
from docx import Document
from fastapi.testclient import TestClient
from pymongo import ReturnDocument

from app.core.config import get_settings
from app.core.exceptions import UnauthorizedError
from app.database.connection import get_database
from app.main import create_app
from app.models.collections import Collections
from app.services.firebase_service import FirebaseIdentity

PDF_MIME = "application/pdf"
DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _make_pdf_bytes(text: str, *, password: str | None = None) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    if text:
        page.insert_text((72, 72), text)
    if password:
        data = doc.tobytes(
            encryption=pymupdf.PDF_ENCRYPT_AES_256,
            user_pw=password,
            owner_pw=password,
        )
    else:
        data = doc.tobytes()
    doc.close()
    return data


def _make_docx_bytes(paragraphs: list[str], table_rows: list[list[str]] | None = None) -> bytes:
    document = Document()
    for para in paragraphs:
        document.add_paragraph(para)
    if table_rows:
        table = document.add_table(rows=len(table_rows), cols=len(table_rows[0]))
        for r_idx, row in enumerate(table_rows):
            for c_idx, cell_text in enumerate(row):
                table.cell(r_idx, c_idx).text = cell_text
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def _make_fake_zip_bytes() -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zf:
        zf.writestr("hello.txt", "not a docx")
    return buffer.getvalue()


def _matches(doc: dict[str, Any], query: dict[str, Any]) -> bool:
    for key, value in query.items():
        if doc.get(key) != value:
            return False
    return True


@dataclass
class _InsertResult:
    inserted_id: Any


@dataclass
class _DeleteResult:
    deleted_count: int


class _FakeCursor:
    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs

    def sort(self, field: str, direction: int = 1) -> "_FakeCursor":
        self._docs.sort(key=lambda d: d.get(field), reverse=(direction < 0))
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


class ResumeCollection:
    def __init__(self) -> None:
        self.docs: list[dict[str, Any]] = []

    async def insert_one(self, doc: dict[str, Any]) -> _InsertResult:
        stored = deepcopy(doc)
        stored.setdefault("_id", ObjectId())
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

    async def update_one(self, query: dict[str, Any], update: dict[str, Any]) -> None:
        for doc in self.docs:
            if _matches(doc, query):
                for k, v in update.get("$set", {}).items():
                    doc[k] = deepcopy(v)
                for k, v in update.get("$addToSet", {}).items():
                    arr = doc.setdefault(k, [])
                    if v not in arr:
                        arr.append(v)
                return

    async def find_one_and_update(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        return_document: ReturnDocument = ReturnDocument.BEFORE,
    ) -> dict[str, Any] | None:
        for doc in self.docs:
            if _matches(doc, query):
                before = deepcopy(doc)
                for k, v in update.get("$set", {}).items():
                    doc[k] = deepcopy(v)
                return deepcopy(doc) if return_document == ReturnDocument.AFTER else before
        return None

    async def delete_one(self, query: dict[str, Any]) -> _DeleteResult:
        for idx, doc in enumerate(self.docs):
            if _matches(doc, query):
                self.docs.pop(idx)
                return _DeleteResult(deleted_count=1)
        return _DeleteResult(deleted_count=0)


class ResumeDatabase:
    def __init__(self) -> None:
        self._cols = {
            Collections.USERS: ResumeCollection(),
            Collections.USER_PROFILES: ResumeCollection(),
            Collections.AUTH_SESSIONS: ResumeCollection(),
            Collections.RESUMES: ResumeCollection(),
        }

    def __getitem__(self, name: str) -> ResumeCollection:
        return self._cols[name]


@pytest.fixture
def resume_db() -> ResumeDatabase:
    return ResumeDatabase()


@pytest.fixture
def upload_dir(tmp_path, monkeypatch):
    target = tmp_path / "uploads"
    monkeypatch.setenv("UPLOAD_DIR", str(target))
    monkeypatch.setenv("MAX_UPLOAD_SIZE_MB", "1")
    get_settings.cache_clear()
    return target


@pytest.fixture
def resume_client(resume_db: ResumeDatabase, upload_dir) -> Generator[TestClient, None, None]:
    identities = {
        "alice-tok": FirebaseIdentity(
            uid="uid-alice", email="alice@example.com", name="Alice", email_verified=True, sign_in_provider="password"
        ),
        "bob-tok": FirebaseIdentity(
            uid="uid-bob", email="bob@example.com", name="Bob", email_verified=True, sign_in_provider="password"
        ),
    }

    async def fake_verify(raw_token: str, *, check_revoked: bool = True) -> FirebaseIdentity:
        if raw_token not in identities:
            raise UnauthorizedError("Invalid Firebase authentication token.")
        return identities[raw_token]

    app = create_app()
    app.dependency_overrides[get_database] = lambda: resume_db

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


def test_upload_parse_download_and_delete_pdf(
    resume_client: TestClient,
    resume_db: ResumeDatabase,
    upload_dir,
) -> None:
    headers = _login(resume_client, "alice-tok")
    sample_text = (
        "Alice Developer\n"
        "alice@example.com | +1-555-234-5678\n"
        "https://github.com/alicedev\n"
        "Skills:\nPython, FastAPI, MongoDB, C++\n"
        "Experience:\nBackend Intern at Acme\n"
        "Education:\nB.Tech Computer Science"
    )
    pdf_bytes = _make_pdf_bytes(sample_text)

    resp = resume_client.post(
        "/api/v1/resumes",
        files={"file": ("../../Alice Resume.pdf", pdf_bytes, PDF_MIME)},
        headers=headers,
    )
    assert resp.status_code == 201
    data = resp.json()["data"]
    assert data["original_filename"] == "Alice Resume.pdf"
    assert data["file_extension"] == ".pdf"
    assert data["parse_status"] == "parsed"
    assert "storage_key" not in data
    assert data["parsed_data"]["page_count"] == 1
    assert "alice@example.com" in data["parsed_data"]["emails"]
    assert "https://github.com/alicedev" in data["parsed_data"]["links"]
    assert "skills" in data["parsed_data"]["sections"]
    assert "experience" in data["parsed_data"]["sections"]
    assert "education" in data["parsed_data"]["sections"]
    assert "C++" in data["extracted_text"]

    stored_key = resume_db[Collections.RESUMES].docs[0]["storage_key"]
    stored_path = upload_dir / stored_key
    assert stored_path.is_file()
    assert "Alice Resume" not in stored_key

    resume_id = data["id"]

    # Download returns exact original bytes with safe headers.
    dl = resume_client.get(f"/api/v1/resumes/{resume_id}/download", headers=headers)
    assert dl.status_code == 200
    assert dl.content == pdf_bytes
    assert dl.headers["x-content-type-options"] == "nosniff"
    assert "attachment" in dl.headers["content-disposition"]

    # Delete removes both MongoDB record and physical file.
    deleted = resume_client.delete(f"/api/v1/resumes/{resume_id}", headers=headers)
    assert deleted.status_code == 200
    assert not stored_path.exists()
    assert resume_client.get(f"/api/v1/resumes/{resume_id}", headers=headers).status_code == 404


def test_upload_and_parse_docx_with_tables(resume_client: TestClient) -> None:
    headers = _login(resume_client, "alice-tok")
    docx_bytes = _make_docx_bytes(
        paragraphs=[
            "Alice Developer",
            "alice@example.com",
            "Skills",
            "Python, FastAPI, Docker",
        ],
        table_rows=[["Degree", "University"], ["B.Tech", "State Tech"]],
    )

    resp = resume_client.post(
        "/api/v1/resumes",
        files={"file": ("cv.docx", docx_bytes, DOCX_MIME)},
        headers=headers,
    )
    assert resp.status_code == 201
    data = resp.json()["data"]
    assert data["file_extension"] == ".docx"
    assert data["parse_status"] == "parsed"
    assert "State Tech" in data["extracted_text"]
    assert "alice@example.com" in data["parsed_data"]["emails"]
    assert "skills" in data["parsed_data"]["sections"]


def test_blank_pdf_returns_empty_parse_status(resume_client: TestClient) -> None:
    headers = _login(resume_client, "alice-tok")
    blank_pdf = _make_pdf_bytes("")
    resp = resume_client.post(
        "/api/v1/resumes",
        files={"file": ("scanned.pdf", blank_pdf, PDF_MIME)},
        headers=headers,
    )
    assert resp.status_code == 201
    data = resp.json()["data"]
    assert data["parse_status"] == "empty"
    assert data["extracted_text"] == ""
    assert data["parsed_data"]["word_count"] == 0


def test_validation_and_corrupted_file_failures(resume_client: TestClient, upload_dir) -> None:
    headers = _login(resume_client, "alice-tok")

    # Unauthenticated request rejected.
    assert resume_client.get("/api/v1/resumes").status_code == 401

    # Unsupported extension.
    assert (
        resume_client.post(
            "/api/v1/resumes",
            files={"file": ("notes.txt", b"hello", "text/plain")},
            headers=headers,
        ).status_code
        == 400
    )

    # Empty file.
    assert (
        resume_client.post(
            "/api/v1/resumes",
            files={"file": ("empty.pdf", b"", PDF_MIME)},
            headers=headers,
        ).status_code
        == 400
    )

    # Spoofed PDF signature.
    assert (
        resume_client.post(
            "/api/v1/resumes",
            files={"file": ("fake.pdf", b"not a real pdf", PDF_MIME)},
            headers=headers,
        ).status_code
        == 400
    )

    # Plain ZIP renamed to .docx.
    assert (
        resume_client.post(
            "/api/v1/resumes",
            files={"file": ("fake.docx", _make_fake_zip_bytes(), DOCX_MIME)},
            headers=headers,
        ).status_code
        == 400
    )

    # Oversized file (>1 MB configured in fixture).
    oversized = b"%PDF-" + (b"0" * (1024 * 1024 + 50))
    assert (
        resume_client.post(
            "/api/v1/resumes",
            files={"file": ("huge.pdf", oversized, PDF_MIME)},
            headers=headers,
        ).status_code
        == 413
    )

    # Corrupted PDF leaves no orphan file.
    corrupt_pdf = b"%PDF-1.4\ncorrupted-content"
    resp = resume_client.post(
        "/api/v1/resumes",
        files={"file": ("corrupt.pdf", corrupt_pdf, PDF_MIME)},
        headers=headers,
    )
    assert resp.status_code == 400
    saved_files = [p for p in upload_dir.rglob("*") if p.is_file()] if upload_dir.exists() else []
    assert saved_files == []

    # Encrypted PDF leaves no orphan file.
    encrypted_pdf = _make_pdf_bytes("Secret Resume", password="locked")
    enc_resp = resume_client.post(
        "/api/v1/resumes",
        files={"file": ("locked.pdf", encrypted_pdf, PDF_MIME)},
        headers=headers,
    )
    assert enc_resp.status_code == 400
    saved_files = [p for p in upload_dir.rglob("*") if p.is_file()] if upload_dir.exists() else []
    assert saved_files == []


def test_ownership_isolation_and_pagination(resume_client: TestClient) -> None:
    alice = _login(resume_client, "alice-tok")
    bob = _login(resume_client, "bob-tok")

    r1 = resume_client.post(
        "/api/v1/resumes",
        files={"file": ("first.pdf", _make_pdf_bytes("Alice First Resume"), PDF_MIME)},
        headers=alice,
    )
    r2 = resume_client.post(
        "/api/v1/resumes",
        files={"file": ("second.pdf", _make_pdf_bytes("Alice Second Resume"), PDF_MIME)},
        headers=alice,
    )
    assert r1.status_code == 201 and r2.status_code == 201
    alice_resume_id = r1.json()["data"]["id"]

    # Bob cannot list, view, download, or delete Alice's resumes.
    assert resume_client.get("/api/v1/resumes", headers=bob).json()["data"] == []
    assert resume_client.get(f"/api/v1/resumes/{alice_resume_id}", headers=bob).status_code == 404
    assert resume_client.get(f"/api/v1/resumes/{alice_resume_id}/download", headers=bob).status_code == 404
    assert resume_client.delete(f"/api/v1/resumes/{alice_resume_id}", headers=bob).status_code == 404
    assert resume_client.get("/api/v1/resumes/invalid-id", headers=alice).status_code == 404

    # Alice pagination works cleanly.
    paged = resume_client.get("/api/v1/resumes?page=1&page_size=1", headers=alice)
    assert paged.status_code == 200
    assert len(paged.json()["data"]) == 1
    assert paged.json()["meta"] == {"page": 1, "page_size": 1, "total": 2, "total_pages": 2}
    assert "extracted_text" not in paged.json()["data"][0]
