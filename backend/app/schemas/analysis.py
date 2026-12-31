from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ProficiencyLevel = Literal["beginner", "intermediate", "advanced", "expert"]
MatchStatus = Literal["matched", "partial", "missing"]
MatchType = Literal["exact", "alias", "semantic"]
SkillSource = Literal["resume", "profile", "both", "assessment", "text"]


class RecognizedCertification(BaseModel):
    name: str
    normalized_name: str
    issuer: str
    skill_name: str | None = None
    skill_normalized_name: str | None = None
    tier: Literal["foundational", "associate", "professional"] = "foundational"
    evidence: str


class ExtractedSkill(BaseModel):
    skill_name: str
    normalized_name: str
    category: str
    match_type: MatchType
    confidence: float = Field(..., ge=0.0, le=1.0)
    occurrences: int = Field(..., ge=1)
    proficiency_level: ProficiencyLevel
    proficiency_score: int = Field(..., ge=1, le=4)
    proficiency_rationale: str
    evidence: list[str]
    source: SkillSource = "text"
    sources: list[str] = Field(default_factory=list)


class SkillExtractionRequest(BaseModel):
    resume_id: str | None = None
    text: str | None = Field(default=None, min_length=10, max_length=50000)
    use_semantic: bool = False


class SkillExtractionResponse(BaseModel):
    source_type: Literal["resume", "text"]
    resume_id: str | None = None
    total_skills: int
    skills: list[ExtractedSkill]
    categories: dict[str, list[str]]
    nlp_engine: str


class JobDescriptionAnalysisRequest(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    job_description: str = Field(..., min_length=20, max_length=50000)
    use_semantic: bool = False


class AnalyzedRequirement(BaseModel):
    skill_name: str
    normalized_name: str
    category: str
    proficiency_level: ProficiencyLevel
    importance_weight: int = Field(..., ge=1, le=5)
    is_required: bool
    evidence: list[str]


class JobDescriptionAnalysisResponse(BaseModel):
    title: str | None = None
    min_experience_years: int | None = None
    required_skills: list[AnalyzedRequirement]
    preferred_skills: list[AnalyzedRequirement]
    total_skills: int
    categories: dict[str, list[str]]
    nlp_engine: str


class CurrentSkillAssessmentRequest(BaseModel):
    resume_id: str | None = None
    include_profile_skills: bool = True
    use_semantic: bool = False


class CurrentSkillAssessmentResponse(BaseModel):
    resume_id: str | None = None
    total_skills: int
    overall_proficiency_score: float
    overall_proficiency_level: ProficiencyLevel
    skills: list[ExtractedSkill]
    category_summary: dict[str, dict[str, float | int]]


class SkillGapRequest(BaseModel):
    resume_id: str | None = None
    job_role_id: str | None = None
    job_description: str | None = Field(default=None, min_length=20, max_length=50000)
    job_title: str | None = Field(default=None, max_length=120)
    include_profile_skills: bool = True
    use_semantic: bool = False


class SkillGapItem(BaseModel):
    skill_name: str
    normalized_name: str
    category: str
    is_required: bool
    importance_weight: int
    required_level: ProficiencyLevel
    current_level: ProficiencyLevel | None = None
    status: MatchStatus
    level_gap: int
    priority_score: float
    source: SkillSource | None = None
    sources: list[str] = Field(default_factory=list)
    evidence: list[str] = Field(default_factory=list)


class CategoryGapSummary(BaseModel):
    category: str
    total_skills: int
    matched: int
    partial: int
    missing: int
    readiness_percentage: float


class SkillGapAnalysisResponse(BaseModel):
    id: str
    history_id: str | None = None
    user_id: str
    resume_id: str | None = None
    job_role_id: str | None = None
    job_role_name: str
    target_source: Literal["job_role", "job_description"]
    readiness_score: float
    skill_gap_score: float
    match_percentage: float
    required_match_percentage: float
    preferred_match_percentage: float
    matched_count: int
    partial_count: int
    missing_count: int
    matched_skills: list[SkillGapItem]
    partial_skills: list[SkillGapItem]
    missing_skills: list[SkillGapItem]
    category_breakdown: list[CategoryGapSummary]
    certifications: list[RecognizedCertification] = Field(default_factory=list)
    created_at: datetime


class RoleComparisonRequest(BaseModel):
    job_role_ids: list[str] = Field(..., min_length=2, max_length=5)
    resume_id: str | None = None
    include_profile_skills: bool = True
    use_semantic: bool = False


class RoleComparisonEntry(BaseModel):
    job_role_id: str
    job_role_name: str
    slug: str
    category: str
    experience_level: str
    readiness_score: float
    skill_gap_score: float
    required_match_percentage: float
    matched_count: int
    partial_count: int
    missing_count: int
    top_missing_skills: list[str]


class RoleComparisonResponse(BaseModel):
    resume_id: str | None = None
    user_skill_count: int
    best_fit_role_id: str
    best_fit_role_name: str
    roles: list[RoleComparisonEntry]
    shared_missing_skills: list[str]


class HistoryEntryResponse(BaseModel):
    id: str
    analysis_id: str
    job_role_id: str | None = None
    job_role_name: str
    target_source: Literal["job_role", "job_description"]
    readiness_score: float
    skill_gap_score: float
    matched_count: int
    partial_count: int
    missing_count: int
    created_at: datetime


class TrendPoint(BaseModel):
    analysis_id: str
    job_role_name: str
    readiness_score: float
    skill_gap_score: float
    created_at: datetime


class MissingSkillFrequency(BaseModel):
    skill_name: str
    normalized_name: str
    category: str
    times_missing: int


class SkillTrendResponse(BaseModel):
    total_analyses: int
    latest_readiness_score: float | None = None
    average_readiness_score: float | None = None
    readiness_delta: float | None = None
    timeline: list[TrendPoint]
    top_missing_skills: list[MissingSkillFrequency]
    category_readiness: dict[str, float]
    progress_completed_count: int
    progress_in_progress_count: int
