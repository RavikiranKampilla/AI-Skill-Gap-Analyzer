# AI-Based Skill Gap Analyzer — Backend

FastAPI + MongoDB Atlas backend powering the React.js frontend over versioned REST APIs (`/api/v1`). Supports all **24 project features** with Firebase Authentication, MongoDB-enforced 15-minute inactivity sessions, deterministic NLP/gap scoring, Gemini AI recommendations, ReportLab PDF export, and role-based Admin APIs.

## Architecture

- **Identity & Auth:** **Firebase Authentication** (email/password, Google Sign-In, email verification, password reset). FastAPI verifies Firebase ID tokens via the **Firebase Admin SDK**.
- **Sessions & RBAC:** **MongoDB Atlas** stores `users`, `user_profiles`, roles (`user` / `admin`), and server-enforced **15-minute inactivity sessions** (`HttpOnly`, `SameSite` `session_id` cookie).
- **NLP & Scoring:** `spaCy` (`en_core_web_sm`) + `Sentence Transformers` (`all-MiniLM-L6-v2`, lazy-loaded) with deterministic boundary-aware skill extraction, evidence snippets, proficiency assessment, and weighted gap scoring.
- **Generative AI:** Official `google-genai` SDK (`gemini-3.5-flash-lite`) strictly for qualitative recommendations & personalized roadmaps grounded in deterministic gap results (with clear `source: "gemini" | "fallback"` tagging).
- **Transactional Email:** Separate **Gmail API (OAuth 2.0)** service (`app/services/email_service.py`, `scripts/generate_gmail_refresh_token.py`). Never used for login or password reset.
- **Documents & Reports:** `pymupdf` & `python-docx` for parsing; `reportlab` for PDF report downloads.

## Prerequisites & Local Setup (Windows PowerShell)

- Python **3.11+**
- MongoDB Atlas cluster
- Firebase project + service-account JSON (`FIREBASE_CREDENTIALS_PATH`, excluded from Git)
- Gemini API key (`GEMINI_API_KEY`)
- Optional: Gmail API OAuth 2.0 credentials for transactional emails

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python -m spacy download en_core_web_sm
Copy-Item .env.example .env
.\.venv\Scripts\python.exe scripts\seed_catalog.py
```

## Running & Testing

```powershell
uvicorn app.main:app --reload --port 8000
python -m pytest -v
```

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

## Environment Variables (`backend/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_ENV`, `DEBUG`, `LOG_LEVEL`, `API_V1_PREFIX` | Optional | Runtime mode (`development` / `production`). |
| `FRONTEND_ORIGINS`, `FRONTEND_BASE_URL` | Yes | Allowed CORS origins (`credentials: "include"`). |
| `MONGODB_URI`, `MONGODB_DB_NAME`, `MONGODB_*_TIMEOUT_MS` | Yes | MongoDB Atlas connection via `AsyncMongoClient`. |
| `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS` | Yes | Secret validation & session hard-cap settings. |
| `SESSION_COOKIE_NAME`, `CSRF_COOKIE_NAME`, `COOKIE_SAMESITE`, `COOKIE_SECURE` | Optional | Cookie security (`COOKIE_SECURE=true` enforced in production). |
| `SESSION_INACTIVITY_TIMEOUT_MINUTES`, `SESSION_WARNING_BEFORE_SECONDS` | Optional | Default `15` min timeout, `60` sec warning threshold. |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CREDENTIALS_PATH` | Yes | Firebase Admin SDK verification (never place in `frontend/`). |
| `EMAIL_VERIFICATION_REQUIRED` | Optional | Optional in dev; enforced `true` in production. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional | Gemini API (`gemini-3.5-flash-lite`); falls back gracefully if unset. |
| `GMAIL_API_ENABLED`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL` | Optional | Separate Gmail transactional email service. |
| `UPLOAD_DIR`, `MAX_UPLOAD_SIZE_MB` | Optional | Resume local storage (`uploads/`, default `5` MB max). |
| `SPACY_MODEL`, `EMBEDDING_MODEL` | Optional | `en_core_web_sm`, `all-MiniLM-L6-v2`. |

> All `VITE_FIREBASE_*` keys belong strictly in `frontend/.env`.

## Response Format & Auth Contract

- **Success envelope:** `{ "success": true, "message": "...", "data": ..., "meta": { "page", "page_size", "total", "total_pages" } | null }`
- **Error envelope:** `{ "success": false, "message": "...", "errors": ... }`
- **Auth header + cookie:** Every protected call sends `Authorization: Bearer <firebase_id_token>` and `credentials: "include"`.
- **Session headers exposed on responses:** `X-Request-ID`, `X-Session-Expires-At`, `X-Session-Remaining-Seconds`.
- **Idle timeout:** Normal authenticated calls reset the 15-min timer. `GET /auth/me` and `GET /sessions/current` are passive (do not reset). Expired sessions return `401` with `errors: { "code": "SESSION_EXPIRED", "reason": "inactivity_timeout" }`.

## Complete API Reference (`/api/v1`)

### Health
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness & DB status. |
| `GET` | `/health/ready` | Public | Readiness (`200` connected / `503` degraded). |

### Authentication & Sessions (Features 1, 24)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/session` | Firebase ID token | Verifies token, maps/creates MongoDB user + profile, sets `HttpOnly` `session_id` cookie. |
| `GET` | `/auth/me` | Firebase + Session (passive) | Current user summary. |
| `POST` | `/auth/logout` | Firebase + Session (passive) | Revoke current session & clear cookies. |
| `POST` | `/auth/logout-all` | Firebase + Session (passive) | Revoke all sessions & Firebase refresh tokens (`keep_current?`). |
| `GET` | `/sessions/current` | Firebase + Session (passive) | Session countdown & `warning_active`. |
| `POST` | `/sessions/continue` | Firebase + Session | Reset 15-min inactivity timer. |
| `GET` | `/sessions` | Firebase + Session | List active sessions. |
| `DELETE` | `/sessions/{session_id}` | Firebase + Session | Revoke specific owned session. |

### Profile (Feature 2)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/profile` | Firebase + Session | View profile. |
| `PUT` | `/profile` | Firebase + Session | Update `name`, `education`, `experience`, `skills`, `career_interests`. |

### Skills & Job Roles Catalog (Features 5, 12)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/skills`, `/skills/categories`, `/skills/{skill_id}` | Firebase + Session | Search (names + aliases), filter, paginate skills. |
| `POST` / `PUT` / `DELETE` | `/skills`, `/skills/{skill_id}` | Admin | Manage canonical skills catalog. |
| `GET` | `/job-roles`, `/job-roles/categories`, `/job-roles/{id_or_slug}` | Firebase + Session | Search, filter (`category`, `experience_level`, `skill`), paginate job roles. |
| `POST` / `PUT` / `DELETE` | `/job-roles`, `/job-roles/{role_id}` | Admin | Manage job roles & weighted requirements. |

### Resumes (Features 3, 4)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/resumes` | Firebase + Session | Upload & parse `.pdf` / `.docx` (`multipart/form-data`, field `file`). |
| `GET` | `/resumes`, `/resumes/{resume_id}` | Firebase + Session | Paginated list & parsed detail (owner only). |
| `GET` | `/resumes/{resume_id}/download` | Firebase + Session | Download original file (`attachment`, `nosniff`). |
| `DELETE` | `/resumes/{resume_id}` | Firebase + Session | Delete record + file (owner only). |

### NLP, Gap Analysis, Comparison, Trends & History (Features 6–11, 13, 19, 20, 22)
| Method | Endpoint | Auth | Request / Query |
| --- | --- | --- | --- |
| `POST` | `/analysis/extract-skills` | Firebase + Session | `{ resume_id?, text?, use_semantic? }` |
| `POST` | `/analysis/job-description` | Firebase + Session | `{ title?, job_description, use_semantic? }` |
| `POST` | `/analysis/current-skills` | Firebase + Session | `{ resume_id?, include_profile_skills?, use_semantic? }` |
| `POST` | `/analysis/skill-gap` | Firebase + Session | `{ resume_id?, job_role_id?, job_description?, job_title?, include_profile_skills?, use_semantic? }` |
| `GET` | `/analysis/{analysis_id}` | Firebase + Session | Owner or admin read saved analysis. |
| `POST` | `/analysis/compare-roles` | Firebase + Session | `{ job_role_ids (2–5), resume_id?, include_profile_skills?, use_semantic? }` |
| `GET` | `/analysis/trends` | Firebase + Session | Readiness timeline, delta, top missing skills, progress counts. |
| `GET` / `DELETE` | `/analysis/history`, `/analysis/history/{history_id}` | Firebase + Session | Paginated analysis history & delete. |

### AI Recommendations, Roadmaps & Courses (Features 14–16)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/recommendations` | Firebase + Session | `{ analysis_id }` — Gemini recommendations (`source: "gemini" | "fallback"`). |
| `POST` / `GET` | `/roadmaps`, `/roadmaps/{roadmap_id}` | Firebase + Session | Generate & view personalized week-by-week roadmaps. |
| `PATCH` | `/roadmaps/{roadmap_id}/milestones/{week}` | Firebase + Session | `{ completed: bool }` — toggle milestone progress. |
| `DELETE` | `/roadmaps/{roadmap_id}` | Firebase + Session | Delete roadmap (owner only). |
| `GET` | `/courses`, `/courses/recommended?analysis_id=...` | Firebase + Session | Search/filter courses & rank courses matching gap skills. |
| `POST` / `PUT` / `DELETE` | `/courses`, `/courses/{course_id}` | Admin | Manage course catalog. |

### Skill Assessments & Progress Tracking (Features 17, 18)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/assessments`, `/assessments/{id_or_slug}` | Firebase + Session | List & fetch quiz questions (answers withheld). |
| `POST` | `/assessments/{id_or_slug}/submit` | Firebase + Session | `{ answers: int[] }` — server-side grading & skill feedback. |
| `GET` | `/assessments/attempts/me` | Firebase + Session | Paginated attempt history. |
| `POST` / `DELETE` | `/assessments`, `/assessments/{assessment_id}` | Admin | Create & delete assessments. |
| `GET` / `PUT` / `DELETE` | `/progress`, `/progress/{record_id}` | Firebase + Session | Upsert, summarize & delete skill learning progress. |

### PDF Reports & Admin Dashboard (Features 21, 23)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/reports/analysis/{analysis_id}/pdf` | Firebase + Session | Download ReportLab PDF report (owner or admin). |
| `GET` | `/admin/overview` | Admin | Platform KPIs, catalog counts, top missing skills & popular roles. |
| `GET` | `/admin/users` | Admin | Search/filter/paginate platform users. |
| `PATCH` | `/admin/users/{user_id}/role` | Admin | `{ role: "user" | "admin" }` (blocks self-demotion). |
| `PATCH` | `/admin/users/{user_id}/status` | Admin | `{ is_active: bool }` (deactivation revokes all active sessions). |
| `GET` | `/admin/activity` | Admin | Paginated platform analysis activity. |
| `GET` | `/admin/logs` | Admin | Paginated admin audit trail. |

## Implementation Status (All 24 Features)

- [x] **Modules 1–10:** Complete (51 OpenAPI paths, 65 HTTP operations, full automated pytest suite)
