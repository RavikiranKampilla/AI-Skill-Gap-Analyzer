from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

DifficultyLevel = Literal["beginner", "intermediate", "advanced"]
ProgressStatus = Literal["not_started", "in_progress", "completed"]


class RecommendationItem(BaseModel):
    skill_name: str
    priority: Literal["high", "medium", "low"]
    category: str
    action_summary: str
    practice_project: str
    estimated_hours: int = Field(..., ge=1, le=500)


class RecommendationRequest(BaseModel):
    analysis_id: str


class RecommendationResponse(BaseModel):
    analysis_id: str
    job_role_name: str
    readiness_score: float
    skill_gap_score: float
    source: Literal["gemini", "fallback"]
    summary: str
    recommendations: list[RecommendationItem]
    interview_focus_areas: list[str]
    generated_at: datetime


class RoadmapRequest(BaseModel):
    analysis_id: str
    duration_weeks: int = Field(default=8, ge=2, le=24)
    hours_per_week: int = Field(default=8, ge=2, le=40)


class RoadmapMilestone(BaseModel):
    week: int
    title: str
    focus_skills: list[str]
    objectives: list[str]
    deliverable: str
    estimated_hours: int
    completed: bool = False


class RoadmapMilestoneUpdateRequest(BaseModel):
    completed: bool


class LearningRoadmapResponse(BaseModel):
    id: str
    user_id: str
    analysis_id: str
    job_role_name: str
    duration_weeks: int
    hours_per_week: int
    source: Literal["gemini", "fallback"]
    summary: str
    milestones: list[RoadmapMilestone]
    completion_percentage: float
    created_at: datetime
    updated_at: datetime


class CourseCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    provider: str = Field(..., min_length=2, max_length=100)
    url: str = Field(..., min_length=8, max_length=500)
    description: str = Field(..., min_length=10, max_length=1000)
    skill_tags: list[str] = Field(..., min_length=1, max_length=20)
    difficulty: DifficultyLevel = "beginner"
    duration_hours: int = Field(..., ge=1, le=500)
    is_free: bool = False
    rating: float = Field(default=4.5, ge=0.0, le=5.0)


class CourseUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=160)
    provider: str | None = Field(default=None, min_length=2, max_length=100)
    url: str | None = Field(default=None, min_length=8, max_length=500)
    description: str | None = Field(default=None, min_length=10, max_length=1000)
    skill_tags: list[str] | None = Field(default=None, min_length=1, max_length=20)
    difficulty: DifficultyLevel | None = None
    duration_hours: int | None = Field(default=None, ge=1, le=500)
    is_free: bool | None = None
    rating: float | None = Field(default=None, ge=0.0, le=5.0)


class CourseResponse(BaseModel):
    id: str
    title: str
    slug: str
    provider: str
    url: str
    description: str
    skill_tags: list[str]
    difficulty: DifficultyLevel
    duration_hours: int
    is_free: bool
    rating: float
    matched_gap_skills: list[str] = Field(default_factory=list)
    recommendation_reason: str | None = None
    gap_type: Literal["missing_required", "missing_preferred", "upgrade_proficiency"] | None = None
    difficulty_fit: Literal["matched", "stretch", "foundational"] | None = None
    created_at: datetime
    updated_at: datetime


class AssessmentQuestionInput(BaseModel):
    question: str = Field(..., min_length=5, max_length=600)
    options: list[str] = Field(..., min_length=2, max_length=6)
    correct_index: int = Field(..., ge=0)
    skill_name: str = Field(..., min_length=1, max_length=80)
    explanation: str = Field(..., min_length=5, max_length=600)


class AssessmentQuestionPublic(BaseModel):
    index: int
    question: str
    options: list[str]
    skill_name: str


class AssessmentCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(..., min_length=10, max_length=1000)
    job_role_id: str | None = None
    job_role_slug: str | None = None
    difficulty: DifficultyLevel = "intermediate"
    duration_minutes: int = Field(default=15, ge=1, le=180)
    questions: list[AssessmentQuestionInput] = Field(..., min_length=1, max_length=50)


class AssessmentUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=160)
    description: str | None = Field(default=None, min_length=10, max_length=1000)
    job_role_id: str | None = None
    job_role_slug: str | None = None
    difficulty: DifficultyLevel | None = None
    duration_minutes: int | None = Field(default=None, ge=1, le=180)
    questions: list[AssessmentQuestionInput] | None = Field(default=None, min_length=1, max_length=50)


class AssessmentSummaryResponse(BaseModel):
    id: str
    slug: str
    title: str
    description: str
    job_role_id: str | None = None
    job_role_slug: str | None = None
    difficulty: DifficultyLevel
    duration_minutes: int
    question_count: int
    created_at: datetime


class AssessmentDetailResponse(AssessmentSummaryResponse):
    questions: list[AssessmentQuestionPublic]


class AssessmentQuestionAdmin(AssessmentQuestionInput):
    index: int


class AssessmentAdminDetailResponse(AssessmentSummaryResponse):
    questions: list[AssessmentQuestionAdmin]


class AssessmentSubmitRequest(BaseModel):
    answers: list[int] = Field(..., min_length=1, max_length=50)


class QuestionFeedback(BaseModel):
    index: int
    skill_name: str
    selected_index: int
    correct_index: int
    is_correct: bool
    explanation: str


class AssessmentAttemptResponse(BaseModel):
    id: str
    assessment_id: str
    assessment_title: str
    score_percentage: float
    correct_count: int
    total_questions: int
    assessed_level: Literal["beginner", "intermediate", "advanced", "expert"]
    skill_scores: dict[str, float]
    feedback: list[QuestionFeedback]
    submitted_at: datetime


class ProgressUpsertRequest(BaseModel):
    skill_name: str = Field(..., min_length=1, max_length=80)
    current_level: Literal["beginner", "intermediate", "advanced", "expert"] = "beginner"
    target_level: Literal["beginner", "intermediate", "advanced", "expert"] = "intermediate"
    status: ProgressStatus = "in_progress"
    completion_percentage: int = Field(default=0, ge=0, le=100)
    notes: str | None = Field(default=None, max_length=1000)


class ProgressRecordResponse(BaseModel):
    id: str
    user_id: str
    skill_name: str
    normalized_name: str
    current_level: str
    target_level: str
    status: ProgressStatus
    completion_percentage: int
    notes: str | None = None
    updated_at: datetime


class ProgressSummaryResponse(BaseModel):
    total_skills: int
    completed: int
    in_progress: int
    not_started: int
    average_completion_percentage: float
    assessment_attempts_count: int
    records: list[ProgressRecordResponse]
