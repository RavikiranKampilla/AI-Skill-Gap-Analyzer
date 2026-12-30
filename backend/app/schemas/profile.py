from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.auth import UserRole


class EducationEntry(BaseModel):
    institution: str = Field(..., min_length=1, max_length=150)
    degree: str = Field(..., min_length=1, max_length=150)
    field_of_study: str | None = Field(default=None, max_length=150)
    start_year: int | None = Field(default=None, ge=1950, le=2100)
    end_year: int | None = Field(default=None, ge=1950, le=2100)
    grade: str | None = Field(default=None, max_length=50)


class ExperienceEntry(BaseModel):
    company: str = Field(..., min_length=1, max_length=150)
    title: str = Field(..., min_length=1, max_length=150)
    start_date: str | None = Field(default=None, max_length=32)
    end_date: str | None = Field(default=None, max_length=32)
    is_current: bool = False
    description: str | None = Field(default=None, max_length=2000)


def _clean_string_list(values: list[str] | None, max_items: int) -> list[str] | None:
    if values is None:
        return None
    cleaned: list[str] = []
    seen: set[str] = set()
    for item in values:
        text = item.strip()
        if not text:
            continue
        key = text.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(text[:100])
    if len(cleaned) > max_items:
        raise ValueError(f"Cannot contain more than {max_items} items.")
    return cleaned


class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    education: list[EducationEntry] | None = Field(default=None, max_length=20)
    experience: list[ExperienceEntry] | None = Field(default=None, max_length=30)
    skills: list[str] | None = None
    career_interests: list[str] | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters long.")
        return cleaned

    @field_validator("skills")
    @classmethod
    def clean_skills(cls, value: list[str] | None) -> list[str] | None:
        return _clean_string_list(value, max_items=100)

    @field_validator("career_interests")
    @classmethod
    def clean_interests(cls, value: list[str] | None) -> list[str] | None:
        return _clean_string_list(value, max_items=30)


class ProfileResponse(BaseModel):
    user_id: str
    name: str
    email: EmailStr
    role: UserRole
    email_verified: bool
    auth_providers: list[str]
    education: list[EducationEntry]
    experience: list[ExperienceEntry]
    skills: list[str]
    career_interests: list[str]
    created_at: datetime
    updated_at: datetime
