from datetime import datetime
from typing import Literal

from pydantic import BaseModel

ParseStatus = Literal["parsed", "empty"]


class ParsedResumeData(BaseModel):
    text_length: int
    word_count: int
    page_count: int | None = None
    emails: list[str]
    phones: list[str]
    links: list[str]
    sections: dict[str, str]


class ResumeSummary(BaseModel):
    id: str
    original_filename: str
    content_type: str
    file_extension: str
    file_size_bytes: int
    parse_status: ParseStatus
    word_count: int
    page_count: int | None = None
    uploaded_at: datetime


class ResumeDetail(ResumeSummary):
    extracted_text: str
    parsed_data: ParsedResumeData
