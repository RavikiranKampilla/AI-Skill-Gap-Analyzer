import { ApiError, apiRequest, downloadApiFile } from './authService';
import { auth } from './firebase';

export type PaginationMeta = {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
};

export type EducationEntry = {
  institution: string;
  degree: string;
  field_of_study?: string | null;
  start_year?: number | null;
  end_year?: number | null;
  grade?: string | null;
};

export type ExperienceEntry = {
  company: string;
  title: string;
  start_date?: string | null;
  end_date?: string | null;
  is_current: boolean;
  description?: string | null;
};

export type UserProfile = {
  user_id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  email_verified: boolean;
  auth_providers: string[];
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: string[];
  career_interests: string[];
  created_at: string;
  updated_at: string;
};

export type ResumeSummary = {
  id: string;
  original_filename: string;
  content_type: string;
  file_extension: string;
  file_size_bytes: number;
  parse_status: 'parsed' | 'empty';
  word_count: number;
  page_count?: number | null;
  uploaded_at: string;
};

export type ResumeDetail = ResumeSummary & {
  extracted_text: string;
  parsed_data: {
    text_length: number;
    word_count: number;
    page_count?: number | null;
    emails: string[];
    phones: string[];
    links: string[];
    sections: Record<string, string>;
  };
};

export type RoleSkillRequirement = {
  skill_name: string;
  normalized_name?: string;
  proficiency_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  importance_weight: number;
};

export type JobRole = {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  experience_level: 'entry' | 'mid' | 'senior';
  required_skills: RoleSkillRequirement[];
  preferred_skills: RoleSkillRequirement[];
  created_at: string;
  updated_at: string;
};

export type SkillRecord = {
  id: string;
  name: string;
  normalized_name: string;
  category: string;
  aliases: string[];
  description?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type CategoryCount = {
  category: string;
  count: number;
};

export type ExtractedSkill = {
  skill_name: string;
  normalized_name: string;
  category: string;
  match_type: 'exact' | 'alias' | 'semantic';
  confidence: number;
  occurrences: number;
  proficiency_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  proficiency_score: number;
  proficiency_rationale: string;
  evidence: string[];
  source: string;
  sources?: string[];
};

export type RecognizedCertification = {
  name: string;
  normalized_name: string;
  issuer: string;
  skill_name?: string | null;
  skill_normalized_name?: string | null;
  tier: 'foundational' | 'associate' | 'professional';
  evidence: string;
};

export type SkillGapItem = {
  skill_name: string;
  normalized_name: string;
  category: string;
  is_required: boolean;
  importance_weight: number;
  required_level: string;
  current_level?: string | null;
  status: 'matched' | 'partial' | 'missing';
  level_gap: number;
  priority_score: number;
  source?: string | null;
  sources?: string[];
  evidence?: string[];
};

export type CategoryGapSummary = {
  category: string;
  total_skills: number;
  matched: number;
  partial: number;
  missing: number;
  readiness_percentage: number;
};

export type SkillGapAnalysis = {
  id: string;
  history_id?: string | null;
  user_id: string;
  resume_id?: string | null;
  job_role_id?: string | null;
  job_role_name: string;
  target_source: 'job_role' | 'job_description';
  readiness_score: number;
  skill_gap_score: number;
  match_percentage: number;
  required_match_percentage: number;
  preferred_match_percentage: number;
  matched_count: number;
  partial_count: number;
  missing_count: number;
  matched_skills: SkillGapItem[];
  partial_skills: SkillGapItem[];
  missing_skills: SkillGapItem[];
  category_breakdown: CategoryGapSummary[];
  certifications?: RecognizedCertification[];
  created_at: string;
};

export type RoleComparisonResponse = {
  resume_id?: string | null;
  user_skill_count: number;
  best_fit_role_id: string;
  best_fit_role_name: string;
  roles: Array<{
    job_role_id: string;
    job_role_name: string;
    slug: string;
    category: string;
    experience_level: string;
    readiness_score: number;
    skill_gap_score: number;
    required_match_percentage: number;
    matched_count: number;
    partial_count: number;
    missing_count: number;
    top_missing_skills: string[];
  }>;
  shared_missing_skills: string[];
};

export type HistoryEntry = {
  id: string;
  analysis_id: string;
  job_role_id?: string | null;
  job_role_name: string;
  target_source: 'job_role' | 'job_description';
  readiness_score: number;
  skill_gap_score: number;
  matched_count: number;
  partial_count: number;
  missing_count: number;
  created_at: string;
};

export type SkillTrendResponse = {
  total_analyses: number;
  latest_readiness_score?: number | null;
  average_readiness_score?: number | null;
  readiness_delta?: number | null;
  timeline: Array<{
    analysis_id: string;
    job_role_name: string;
    readiness_score: number;
    skill_gap_score: number;
    created_at: string;
  }>;
  top_missing_skills: Array<{
    skill_name: string;
    normalized_name: string;
    category: string;
    times_missing: number;
  }>;
  category_readiness: Record<string, number>;
  progress_completed_count: number;
  progress_in_progress_count: number;
};

export type RecommendationResponse = {
  analysis_id: string;
  job_role_name: string;
  readiness_score: number;
  skill_gap_score: number;
  source: 'gemini' | 'fallback';
  summary: string;
  recommendations: Array<{
    skill_name: string;
    priority: 'high' | 'medium' | 'low';
    category: string;
    action_summary: string;
    practice_project: string;
    estimated_hours: number;
  }>;
  interview_focus_areas: string[];
  generated_at: string;
};

export type LearningRoadmap = {
  id: string;
  analysis_id: string;
  job_role_name: string;
  duration_weeks: number;
  hours_per_week: number;
  source: 'gemini' | 'fallback';
  summary: string;
  milestones: Array<{
    week: number;
    title: string;
    focus_skills: string[];
    objectives: string[];
    deliverable: string;
    estimated_hours: number;
    completed: boolean;
  }>;
  completion_percentage: number;
  created_at: string;
  updated_at: string;
};

export type CourseItem = {
  id: string;
  title: string;
  slug: string;
  provider: string;
  url: string;
  description: string;
  skill_tags: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  duration_hours: number;
  is_free: boolean;
  rating: number;
  matched_gap_skills: string[];
  recommendation_reason?: string | null;
  gap_type?: 'missing_required' | 'missing_preferred' | 'upgrade_proficiency' | null;
  difficulty_fit?: 'matched' | 'stretch' | 'foundational' | null;
};

export type AssessmentSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  job_role_id?: string | null;
  job_role_slug?: string | null;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  duration_minutes: number;
  question_count: number;
  created_at: string;
};

export type AssessmentQuestionInput = {
  question: string;
  options: string[];
  correct_index: number;
  skill_name: string;
  explanation: string;
};

export type AssessmentAdminDetail = AssessmentSummary & {
  questions: Array<AssessmentQuestionInput & { index: number }>;
};

export type AssessmentDetail = AssessmentSummary & {
  questions: Array<{
    index: number;
    question: string;
    options: string[];
    skill_name: string;
  }>;
};

export type AssessmentAttempt = {
  id: string;
  assessment_id: string;
  assessment_title: string;
  score_percentage: number;
  correct_count: number;
  total_questions: number;
  assessed_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  skill_scores: Record<string, number>;
  feedback: Array<{
    index: number;
    skill_name: string;
    selected_index: number;
    correct_index: number;
    is_correct: boolean;
    explanation: string;
  }>;
  submitted_at: string;
};

export type ProgressRecord = {
  id: string;
  user_id: string;
  skill_name: string;
  normalized_name: string;
  current_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  target_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  status: 'not_started' | 'in_progress' | 'completed';
  completion_percentage: number;
  notes?: string | null;
  updated_at: string;
};

export type ProgressSummary = {
  total_skills: number;
  completed: number;
  in_progress: number;
  not_started: number;
  average_completion_percentage: number;
  assessment_attempts_count: number;
  records: ProgressRecord[];
};

export type AdminOverview = {
  total_users: number;
  active_users: number;
  admin_count: number;
  total_resumes: number;
  total_analyses: number;
  average_readiness_score: number;
  catalog: {
    skills: number;
    skill_categories?: number;
    job_roles: number;
    courses: number;
    assessments: number;
  };
  top_missing_skills: Array<{ skill_name: string; count: number }>;
  popular_roles: Array<{ job_role_name: string; count: number }>;
};

export type AdminUser = {
  id: string;
  firebase_uid: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  email_verified: boolean;
  auth_providers: string[];
  is_active: boolean;
  created_at: string;
  last_login_at?: string | null;
};

export type AdminUserDetail = {
  user: AdminUser;
  profile: {
    education: EducationEntry[];
    experience: ExperienceEntry[];
    skills: string[];
    career_interests: string[];
    updated_at?: string | null;
  };
  stats: {
    resumes: number;
    analyses: number;
    roadmaps: number;
    progress_records: number;
    assessment_attempts: number;
  };
};

export type AdminActivityItem = {
  id: string;
  user_id: string;
  analysis_id: string;
  job_role_name: string;
  target_source: string;
  readiness_score: number;
  skill_gap_score: number;
  matched_count: number;
  partial_count: number;
  missing_count: number;
  created_at: string;
};

export type AdminLogItem = {
  id: string;
  admin_id: string;
  action: string;
  resource_type?: string;
  resource_id?: string;
  details: Record<string, unknown>;
  created_at: string;
};

async function token(forceRefresh = false): Promise<string | null> {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken(forceRefresh);
}

async function call<T>(endpoint: string, options: RequestInit = {}) {
  try {
    return await apiRequest<T>(endpoint, options, await token(false));
  } catch (err) {
    // Retry once with a fresh Firebase ID token only when the token expired.
    if (err instanceof ApiError && err.status === 401 && err.code === 'TOKEN_EXPIRED' && auth.currentUser) {
      return apiRequest<T>(endpoint, options, await token(true));
    }
    throw err;
  }
}

export const api = {
  // Profile
  getProfile: () => call<UserProfile>('/profile'),
  updateProfile: (
    body: Partial<Pick<UserProfile, 'name' | 'education' | 'experience' | 'skills' | 'career_interests'>>
  ) => call<UserProfile>('/profile', { method: 'PUT', body: JSON.stringify(body) }),

  // Resumes
  listResumes: (page = 1, pageSize = 50) =>
    call<ResumeSummary[]>(`/resumes?page=${page}&page_size=${pageSize}`),
  getResume: (id: string) => call<ResumeDetail>(`/resumes/${id}`),
  uploadResume: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return call<ResumeDetail>('/resumes', { method: 'POST', body: form });
  },
  downloadResume: async (id: string, filename: string) =>
    downloadApiFile(`/resumes/${id}/download`, filename, await token()),
  deleteResume: (id: string) => call<null>(`/resumes/${id}`, { method: 'DELETE' }),

  // Catalog
  listJobRoles: (params: { search?: string; category?: string; pageSize?: number } = {}) => {
    const qs = new URLSearchParams({ page: '1', page_size: String(params.pageSize || 50) });
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.category?.trim()) qs.set('category', params.category.trim());
    return call<JobRole[]>(`/job-roles?${qs.toString()}`);
  },
  createJobRole: (body: {
    name: string;
    category: string;
    description: string;
    experience_level: 'entry' | 'mid' | 'senior';
    required_skills: RoleSkillRequirement[];
    preferred_skills: RoleSkillRequirement[];
  }) => call<JobRole>('/job-roles', { method: 'POST', body: JSON.stringify(body) }),
  updateJobRole: (
    id: string,
    body: Partial<{
      name: string;
      category: string;
      description: string;
      experience_level: 'entry' | 'mid' | 'senior';
      required_skills: RoleSkillRequirement[];
      preferred_skills: RoleSkillRequirement[];
    }>
  ) => call<JobRole>(`/job-roles/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteJobRole: (id: string) => call<null>(`/job-roles/${id}`, { method: 'DELETE' }),
  listSkills: (search?: string, category?: string) => {
    const qs = new URLSearchParams({ page: '1', page_size: '100' });
    if (search?.trim()) qs.set('search', search.trim());
    if (category?.trim()) qs.set('category', category.trim());
    return call<SkillRecord[]>(`/skills?${qs.toString()}`);
  },
  listSkillCategories: () => call<CategoryCount[]>('/skills/categories'),
  createSkill: (body: { name: string; category: string; aliases: string[]; description?: string | null }) =>
    call<SkillRecord>('/skills', { method: 'POST', body: JSON.stringify(body) }),
  updateSkill: (
    id: string,
    body: Partial<{ name: string; category: string; aliases: string[]; description?: string | null }>
  ) => call<SkillRecord>(`/skills/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSkill: (id: string) => call<null>(`/skills/${id}`, { method: 'DELETE' }),

  // Analysis
  extractSkills: (body: { resume_id?: string | null; text?: string | null; use_semantic?: boolean }) =>
    call<{ total_skills: number; skills: ExtractedSkill[]; categories: Record<string, string[]>; nlp_engine: string }>(
      '/analysis/extract-skills',
      { method: 'POST', body: JSON.stringify(body) }
    ),
  runSkillGap: (body: {
    resume_id?: string | null;
    job_role_id?: string | null;
    job_description?: string | null;
    job_title?: string | null;
    include_profile_skills: boolean;
    use_semantic?: boolean;
  }) => call<SkillGapAnalysis>('/analysis/skill-gap', { method: 'POST', body: JSON.stringify(body) }),
  getAnalysis: (id: string) => call<SkillGapAnalysis>(`/analysis/${id}`),
  compareRoles: (body: {
    job_role_ids: string[];
    resume_id?: string | null;
    include_profile_skills: boolean;
  }) => call<RoleComparisonResponse>('/analysis/compare-roles', { method: 'POST', body: JSON.stringify(body) }),
  getTrends: () => call<SkillTrendResponse>('/analysis/trends'),
  getHistory: (page = 1, pageSize = 50) =>
    call<HistoryEntry[]>(`/analysis/history?page=${page}&page_size=${pageSize}`),
  deleteHistory: (historyId: string) =>
    call<null>(`/analysis/history/${historyId}`, { method: 'DELETE' }),
  downloadAnalysisPdf: async (analysisId: string) =>
    downloadApiFile(`/reports/analysis/${analysisId}/pdf`, 'skill-gap-report.pdf', await token()),

  // AI Recommendations, Roadmaps, Courses
  generateRecommendations: (analysisId: string) =>
    call<RecommendationResponse>('/recommendations', {
      method: 'POST',
      body: JSON.stringify({ analysis_id: analysisId }),
    }),
  generateRoadmap: (analysisId: string, durationWeeks: number, hoursPerWeek: number) =>
    call<LearningRoadmap>('/roadmaps', {
      method: 'POST',
      body: JSON.stringify({
        analysis_id: analysisId,
        duration_weeks: durationWeeks,
        hours_per_week: hoursPerWeek,
      }),
    }),
  listRoadmaps: () => call<LearningRoadmap[]>('/roadmaps?page=1&page_size=20'),
  updateMilestone: (roadmapId: string, week: number, completed: boolean) =>
    call<LearningRoadmap>(`/roadmaps/${roadmapId}/milestones/${week}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),
  deleteRoadmap: (roadmapId: string) => call<null>(`/roadmaps/${roadmapId}`, { method: 'DELETE' }),
  listCourses: (params: { search?: string; difficulty?: string; skill?: string; is_free?: string } = {}) => {
    const qs = new URLSearchParams({ page: '1', page_size: '50' });
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.difficulty) qs.set('difficulty', params.difficulty);
    if (params.skill?.trim()) qs.set('skill', params.skill.trim());
    if (params.is_free === 'true' || params.is_free === 'false') qs.set('is_free', params.is_free);
    return call<CourseItem[]>(`/courses?${qs.toString()}`);
  },
  createCourse: (body: {
    title: string;
    provider: string;
    url: string;
    description: string;
    skill_tags: string[];
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    duration_hours: number;
    is_free: boolean;
    rating: number;
  }) => call<CourseItem>('/courses', { method: 'POST', body: JSON.stringify(body) }),
  updateCourse: (
    id: string,
    body: Partial<{
      title: string;
      provider: string;
      url: string;
      description: string;
      skill_tags: string[];
      difficulty: 'beginner' | 'intermediate' | 'advanced';
      duration_hours: number;
      is_free: boolean;
      rating: number;
    }>
  ) => call<CourseItem>(`/courses/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCourse: (id: string) => call<null>(`/courses/${id}`, { method: 'DELETE' }),
  getRecommendedCourses: (analysisId: string, limit = 12) =>
    call<CourseItem[]>(`/courses/recommended?analysis_id=${encodeURIComponent(analysisId)}&limit=${limit}`),

  // Assessments
  listAssessments: (jobRoleSlug?: string) => {
    const qs = new URLSearchParams({ page: '1', page_size: '30' });
    if (jobRoleSlug) qs.set('job_role_slug', jobRoleSlug);
    return call<AssessmentSummary[]>(`/assessments?${qs.toString()}`);
  },
  getAssessment: (idOrSlug: string) => call<AssessmentDetail>(`/assessments/${idOrSlug}`),
  getAssessmentForAdmin: (idOrSlug: string) =>
    call<AssessmentAdminDetail>(`/assessments/${encodeURIComponent(idOrSlug)}/manage`),
  createAssessment: (body: {
    title: string;
    description: string;
    job_role_slug?: string | null;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    duration_minutes: number;
    questions: AssessmentQuestionInput[];
  }) => call<AssessmentSummary>('/assessments', { method: 'POST', body: JSON.stringify(body) }),
  updateAssessment: (
    id: string,
    body: Partial<{
      title: string;
      description: string;
      job_role_slug?: string | null;
      difficulty: 'beginner' | 'intermediate' | 'advanced';
      duration_minutes: number;
      questions: AssessmentQuestionInput[];
    }>
  ) => call<AssessmentAdminDetail>(`/assessments/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteAssessment: (id: string) => call<null>(`/assessments/${id}`, { method: 'DELETE' }),
  submitAssessment: (idOrSlug: string, answers: number[]) =>
    call<AssessmentAttempt>(`/assessments/${idOrSlug}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),
  getMyAttempts: () => call<AssessmentAttempt[]>('/assessments/attempts/me?page=1&page_size=30'),

  // Progress
  getProgress: () => call<ProgressSummary>('/progress'),
  upsertProgress: (body: {
    skill_name: string;
    current_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
    target_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
    status: 'not_started' | 'in_progress' | 'completed';
    completion_percentage: number;
    notes?: string;
  }) => call<ProgressRecord>('/progress', { method: 'PUT', body: JSON.stringify(body) }),
  deleteProgress: (recordId: string) => call<null>(`/progress/${recordId}`, { method: 'DELETE' }),

  // Admin
  getAdminOverview: () => call<AdminOverview>('/admin/overview'),
  listAdminUsers: (params: { search?: string; role?: string; is_active?: string } = {}) => {
    const qs = new URLSearchParams({ page: '1', page_size: '50' });
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.role === 'user' || params.role === 'admin') qs.set('role', params.role);
    if (params.is_active === 'true' || params.is_active === 'false') qs.set('is_active', params.is_active);
    return call<AdminUser[]>(`/admin/users?${qs.toString()}`);
  },
  getAdminUserDetail: (userId: string) => call<AdminUserDetail>(`/admin/users/${userId}`),
  updateUserRole: (userId: string, role: 'user' | 'admin') =>
    call<AdminUser>(`/admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  updateUserStatus: (userId: string, is_active: boolean) =>
    call<AdminUser>(`/admin/users/${userId}/status`, { method: 'PATCH', body: JSON.stringify({ is_active }) }),
  listAdminActivity: (params: { search?: string; target_source?: string } = {}) => {
    const qs = new URLSearchParams({ page: '1', page_size: '50' });
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.target_source === 'job_role' || params.target_source === 'job_description') {
      qs.set('target_source', params.target_source);
    }
    return call<AdminActivityItem[]>(`/admin/activity?${qs.toString()}`);
  },
  listAdminLogs: (params: { action?: string; admin_id?: string } = {}) => {
    const qs = new URLSearchParams({ page: '1', page_size: '50' });
    if (params.action?.trim()) qs.set('action', params.action.trim());
    if (params.admin_id?.trim()) qs.set('admin_id', params.admin_id.trim());
    return call<AdminLogItem[]>(`/admin/logs?${qs.toString()}`);
  },
};
