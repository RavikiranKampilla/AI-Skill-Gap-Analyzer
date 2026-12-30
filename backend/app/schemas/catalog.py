from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

SkillCategory = Literal[
    "Programming Languages",
    "Frameworks",
    "Databases",
    "Cloud",
    "DevOps",
    "Tools",
    "Architecture & APIs",
    "Testing & Quality",
    "Security",
    "Data Science",
    "AI & Machine Learning",
    "Core CS & Soft Skills",
]

RoleCategory = Literal[
    "Software Engineering",
    "Backend Development",
    "Frontend Development",
    "Full-Stack Development",
    "Data Science",
    "AI & Machine Learning",
    "Cloud & DevOps",
]

ProficiencyLevel = Literal["beginner", "intermediate", "advanced", "expert"]
ExperienceLevel = Literal["entry", "mid", "senior"]


def _clean_text(value: str) -> str:
    return " ".join(value.strip().split())


def _clean_aliases(values: list[str] | None) -> list[str] | None:
    if values is None:
        return None
    cleaned: list[str] = []
    seen: set[str] = set()
    for item in values:
        text = _clean_text(item)
        if not text:
            continue
        key = text.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(text[:80])
    if len(cleaned) > 30:
        raise ValueError("Cannot contain more than 30 aliases.")
    return cleaned


class SkillCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    category: SkillCategory
    aliases: list[str] = Field(default_factory=list)
    description: str | None = Field(default=None, max_length=500)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = _clean_text(value)
        if not cleaned:
            raise ValueError("Skill name cannot be blank.")
        return cleaned

    @field_validator("aliases")
    @classmethod
    def clean_aliases(cls, value: list[str]) -> list[str]:
        return _clean_aliases(value) or []

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class SkillUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    category: SkillCategory | None = None
    aliases: list[str] | None = None
    description: str | None = Field(default=None, max_length=500)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = _clean_text(value)
        if not cleaned:
            raise ValueError("Skill name cannot be blank.")
        return cleaned

    @field_validator("aliases")
    @classmethod
    def clean_aliases(cls, value: list[str] | None) -> list[str] | None:
        return _clean_aliases(value)

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class SkillResponse(BaseModel):
    id: str
    name: str
    normalized_name: str
    category: SkillCategory
    aliases: list[str]
    description: str | None = None
    created_at: datetime
    updated_at: datetime


class CategoryCount(BaseModel):
    category: str
    count: int


class RoleSkillInput(BaseModel):
    skill_name: str = Field(..., min_length=1, max_length=80)
    proficiency_level: ProficiencyLevel
    importance_weight: int = Field(..., ge=1, le=5)

    @field_validator("skill_name")
    @classmethod
    def clean_skill_name(cls, value: str) -> str:
        cleaned = _clean_text(value)
        if not cleaned:
            raise ValueError("Skill name cannot be blank.")
        return cleaned


class RoleSkillRequirement(BaseModel):
    skill_name: str
    normalized_name: str
    proficiency_level: ProficiencyLevel
    importance_weight: int


class JobRoleCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    category: RoleCategory
    description: str = Field(..., min_length=10, max_length=1500)
    experience_level: ExperienceLevel = "entry"
    required_skills: list[RoleSkillInput] = Field(..., min_length=1, max_length=50)
    preferred_skills: list[RoleSkillInput] = Field(default_factory=list, max_length=50)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = _clean_text(value)
        if len(cleaned) < 2:
            raise ValueError("Job role name must be at least 2 characters long.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("Description must be at least 10 characters long.")
        return cleaned


class JobRoleUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    category: RoleCategory | None = None
    description: str | None = Field(default=None, min_length=10, max_length=1500)
    experience_level: ExperienceLevel | None = None
    required_skills: list[RoleSkillInput] | None = Field(default=None, min_length=1, max_length=50)
    preferred_skills: list[RoleSkillInput] | None = Field(default=None, max_length=50)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = _clean_text(value)
        if len(cleaned) < 2:
            raise ValueError("Job role name must be at least 2 characters long.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("Description must be at least 10 characters long.")
        return cleaned


class JobRoleResponse(BaseModel):
    id: str
    name: str
    slug: str
    category: RoleCategory
    description: str
    experience_level: ExperienceLevel
    required_skills: list[RoleSkillRequirement]
    preferred_skills: list[RoleSkillRequirement]
    created_at: datetime
    updated_at: datetime
