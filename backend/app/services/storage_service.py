import io
import re
import uuid
import zipfile
from dataclasses import dataclass
from pathlib import Path

from app.core.config import get_settings
from app.core.exceptions import BadRequestError, NotFoundError, PayloadTooLargeError

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
ALLOWED_CONTENT_TYPES = {
    ".pdf": {"application/pdf", "application/octet-stream"},
    ".docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
        "application/zip",
    },
}
CANONICAL_CONTENT_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
PDF_MAGIC = b"%PDF-"
ZIP_MAGIC = b"PK\x03\x04"


@dataclass(frozen=True)
class StoredResumeFile:
    storage_key: str
    original_filename: str
    file_extension: str
    content_type: str
    file_size_bytes: int


def sanitize_filename(filename: str | None) -> str:
    """Strip any directory path and unsafe control characters from an uploaded filename."""
    raw = (filename or "resume").replace("\\", "/").split("/")[-1]
    cleaned = re.sub(r"[\x00-\x1f\x7f\"<>|:*?]+", "_", raw).strip()
    if not cleaned:
        return "resume"
    if len(cleaned) > 150:
        stem = Path(cleaned).stem[:140]
        suffix = Path(cleaned).suffix[:10]
        return f"{stem}{suffix}"
    return cleaned


def validate_resume_file(
    *,
    filename: str | None,
    content: bytes,
    content_type: str | None,
) -> tuple[str, str, str]:
    """Validate extension, size, MIME type, and magic bytes.

    Returns (sanitized_filename, extension, canonical_content_type).
    """
    settings = get_settings()
    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise BadRequestError("Unsupported file type. Only PDF and DOCX resumes are allowed.")

    if not content:
        raise BadRequestError("Uploaded file is empty.")

    if len(content) > settings.max_upload_size_bytes:
        raise PayloadTooLargeError(
            f"File exceeds the maximum allowed size of {settings.max_upload_size_mb} MB."
        )

    normalized_mime = (content_type or "").split(";", 1)[0].strip().lower()
    if normalized_mime and normalized_mime not in ALLOWED_CONTENT_TYPES[ext]:
        raise BadRequestError("Uploaded file MIME type does not match its file extension.")

    if ext == ".pdf":
        if not content.startswith(PDF_MAGIC):
            raise BadRequestError("Invalid PDF file signature.")
    elif ext == ".docx":
        if not content.startswith(ZIP_MAGIC):
            raise BadRequestError("Invalid DOCX file signature.")
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                if "word/document.xml" not in archive.namelist():
                    raise BadRequestError("Uploaded file is not a valid DOCX document.")
        except zipfile.BadZipFile as exc:
            raise BadRequestError("Uploaded DOCX file is corrupted.") from exc

    return safe_name, ext, CANONICAL_CONTENT_TYPES[ext]


def _resolve_safe_path(storage_key: str) -> Path:
    """Resolve a storage key strictly inside the configured upload root."""
    root = get_settings().upload_path.resolve()
    target = (root / storage_key).resolve()
    if target != root and root not in target.parents:
        raise BadRequestError("Invalid file storage path.")
    return target


def save_resume_file(
    *,
    user_id: str,
    filename: str | None,
    content: bytes,
    content_type: str | None,
) -> StoredResumeFile:
    safe_name, ext, canonical_mime = validate_resume_file(
        filename=filename,
        content=content,
        content_type=content_type,
    )
    # Keep user directory segment strictly alphanumeric/safe.
    safe_user_dir = re.sub(r"[^a-zA-Z0-9_-]", "", user_id) or "user"
    storage_key = f"{safe_user_dir}/{uuid.uuid4().hex}{ext}"
    target = _resolve_safe_path(storage_key)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)

    return StoredResumeFile(
        storage_key=storage_key,
        original_filename=safe_name,
        file_extension=ext,
        content_type=canonical_mime,
        file_size_bytes=len(content),
    )


def read_resume_file(storage_key: str) -> bytes:
    target = _resolve_safe_path(storage_key)
    if not target.is_file():
        raise NotFoundError("Stored resume file could not be found.")
    return target.read_bytes()


def delete_resume_file(storage_key: str) -> None:
    target = _resolve_safe_path(storage_key)
    if target.is_file():
        target.unlink()
