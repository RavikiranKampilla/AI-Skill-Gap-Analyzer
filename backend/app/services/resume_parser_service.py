import io
import re
from typing import Any

import pymupdf
from docx import Document
from docx.opc.exceptions import PackageNotFoundError

from app.core.exceptions import BadRequestError

EMAIL_PATTERN = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_PATTERN = re.compile(r"(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})(?!\w)")
LINK_PATTERN = re.compile(r"\b(?:https?://)?(?:www\.)?(?:github\.com|linkedin\.com|gitlab\.com|[\w.-]+\.(?:dev|io|me|com|org|net))/[^\s,;)\]]+", re.IGNORECASE)

SECTION_HEADERS: dict[str, tuple[str, ...]] = {
    "summary": ("summary", "professional summary", "objective", "about", "profile"),
    "skills": ("skills", "technical skills", "core competencies", "technologies", "tools"),
    "experience": ("experience", "work experience", "employment", "professional experience", "internships"),
    "education": ("education", "academic background", "academics", "qualifications"),
    "projects": ("projects", "key projects", "personal projects", "academic projects"),
    "certifications": ("certifications", "certificates", "licenses", "awards"),
}


def _clean_extracted_text(text: str) -> str:
    cleaned = text.replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.split("\n")]
    collapsed: list[str] = []
    blank_seen = False
    for line in lines:
        if not line:
            if not blank_seen:
                collapsed.append("")
            blank_seen = True
        else:
            collapsed.append(line)
            blank_seen = False
    return "\n".join(collapsed).strip()


def _extract_pdf_text(content: bytes) -> tuple[str, int]:
    try:
        doc = pymupdf.open(stream=content, filetype="pdf")
    except Exception as exc:
        raise BadRequestError("Could not read the uploaded PDF file.") from exc

    try:
        if doc.is_encrypted:
            raise BadRequestError("Password-protected PDF files are not supported.")
        page_count = doc.page_count
        pages = [page.get_text("text") for page in doc]
        return "\n\n".join(pages), page_count
    finally:
        doc.close()


def _extract_docx_text(content: bytes) -> tuple[str, int | None]:
    try:
        document = Document(io.BytesIO(content))
    except (PackageNotFoundError, ValueError, KeyError) as exc:
        raise BadRequestError("Could not read the uploaded DOCX file.") from exc
    except Exception as exc:
        raise BadRequestError("Uploaded DOCX file is invalid or corrupted.") from exc

    chunks: list[str] = []
    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            chunks.append(paragraph.text)

    for table in document.tables:
        for row in table.rows:
            row_values = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_values:
                chunks.append(" | ".join(dict.fromkeys(row_values)))

    return "\n".join(chunks), None


def _unique_matches(matches: list[str], *, lower: bool = False) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in matches:
        cleaned = item.strip().rstrip(".,;")
        key = cleaned.lower()
        if cleaned and key not in seen:
            seen.add(key)
            result.append(key if lower else cleaned)
    return result


def _split_sections(text: str) -> dict[str, str]:
    header_lookup = {
        alias: canonical
        for canonical, aliases in SECTION_HEADERS.items()
        for alias in aliases
    }
    sections: dict[str, list[str]] = {}
    current_section: str | None = None

    for line in text.split("\n"):
        stripped = line.strip()
        candidate = stripped.rstrip(":").strip().lower()
        if len(candidate) <= 40 and candidate in header_lookup:
            current_section = header_lookup[candidate]
            sections.setdefault(current_section, [])
            continue
        if current_section and stripped:
            sections[current_section].append(stripped)

    return {key: "\n".join(lines) for key, lines in sections.items() if lines}


def parse_resume_content(content: bytes, file_extension: str) -> tuple[str, dict[str, Any], str]:
    """Extract normalized text and deterministic metadata from a PDF or DOCX resume.

    Returns (extracted_text, parsed_data, parse_status).
    """
    ext = file_extension.lower()
    if ext == ".pdf":
        raw_text, page_count = _extract_pdf_text(content)
    elif ext == ".docx":
        raw_text, page_count = _extract_docx_text(content)
    else:
        raise BadRequestError("Unsupported resume file format.")

    cleaned_text = _clean_extracted_text(raw_text)
    words = cleaned_text.split()
    parse_status = "parsed" if cleaned_text else "empty"

    emails = _unique_matches(EMAIL_PATTERN.findall(cleaned_text), lower=True)
    phones = _unique_matches(PHONE_PATTERN.findall(cleaned_text))
    links = [
        link
        for link in _unique_matches(LINK_PATTERN.findall(cleaned_text))
        if "@" not in link
    ]

    parsed_data: dict[str, Any] = {
        "text_length": len(cleaned_text),
        "word_count": len(words),
        "page_count": page_count,
        "emails": emails[:10],
        "phones": phones[:10],
        "links": links[:20],
        "sections": _split_sections(cleaned_text),
    }
    return cleaned_text, parsed_data, parse_status
