# AI-Based Skill Gap Analyzer — Backend

FastAPI + MongoDB Atlas backend serving the React.js frontend over versioned REST APIs (`/api/v1`).

## Architecture Summary

- **Authentication:** **Firebase Authentication** is the single identity provider (email/password registration & login, Google Sign-In, email verification, and password recovery). FastAPI verifies Firebase ID tokens using the **Firebase Admin SDK** on every protected request.
- **Profiles, Roles & Sessions:** **MongoDB Atlas** stores application user profiles, RBAC roles (`user` / `admin`), and server-enforced **15-minute inactivity sessions** (`HttpOnly`, `SameSite` `session_id` cookie).
- **Transactional Email:** **Gmail API (OAuth 2.0)** is strictly a backend transactional email service (e.g., welcome/report notifications) and is completely separate from Firebase Authentication and Gemini API credentials.

## Prerequisites

- Python **3.11+**
- MongoDB Atlas cluster
- Firebase project + Firebase Admin service-account JSON (kept **outside** Git and never placed in `frontend/`)
- Gemini API key
- Optional: Gmail API OAuth 2.0 credentials for backend transactional emails

## Local Setup (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Set in `backend/.env`:
- `MONGODB_URI`, `MONGODB_DB_NAME`
- `JWT_SECRET_KEY` (at least 32 random chars)
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CREDENTIALS_PATH` (absolute or `backend/`-relative path to your service-account JSON file)
- `GEMINI_API_KEY`, `GEMINI_MODEL`
- Optional transactional Gmail: `GMAIL_API_ENABLED`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL`

> **Frontend env:** All `VITE_FIREBASE_*` keys belong strictly in `frontend/.env`, never in `backend/.env`.

## Running the API & Tests

```powershell
uvicorn app.main:app --reload --port 8000
python -m pytest -v
```

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Frontend API Contract (Firebase + FastAPI)

1. Frontend signs in/up via Firebase JS SDK (`frontend/src/services/firebase.ts`).
2. Frontend retrieves the Firebase ID token (`await user.getIdToken()`) and keeps it in **memory only**.
3. Frontend calls `POST /api/v1/auth/session` with `Authorization: Bearer <firebase_id_token>` and `credentials: "include"`.
   - FastAPI verifies the ID token via Firebase Admin SDK, maps/creates/links the MongoDB `users` + `user_profiles` record, and sets an `HttpOnly`, `SameSite=lax` `session_id` cookie plus `csrf_token` cookie.
4. Every protected API call sends `Authorization: Bearer <firebase_id_token>` and `credentials: "include"`.
5. **15-minute inactivity timeout:**
   - Normal authenticated requests reset `last_activity_at` and extend expiry by 15 minutes.
   - `GET /api/v1/auth/me` and `GET /api/v1/sessions/current` are **passive** (do not reset the inactivity timer).
   - Every authenticated response exposes `X-Request-ID`, `X-Session-Expires-At`, and `X-Session-Remaining-Seconds`.
   - When `seconds_remaining <= 60`, `warning_active` is `true` — prompt the user to click "Stay signed in" (`POST /api/v1/sessions/continue`).
   - When expired, endpoints return `401` with `errors: { "code": "SESSION_EXPIRED", "reason": "inactivity_timeout" }`.
6. **Email verification & password reset:** Handled exclusively by Firebase Authentication (`sendEmailVerification`, `sendPasswordResetEmail`, `confirmPasswordReset` with `?oobCode=`). Do not call backend reset/verification endpoints.

## Current Endpoints

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Liveness check (`status`, `version`, `environment`, `database`). |
| `GET` | `/api/v1/health/ready` | Public | Readiness check (`200` when MongoDB responds, `503` otherwise). |
| `POST` | `/api/v1/auth/session` | Firebase ID token | Verifies token, maps/creates MongoDB user + profile, starts 15-min inactivity session cookie. |
| `GET` | `/api/v1/auth/me` | Firebase + Session (passive) | Returns current mapped user without resetting inactivity timer. |
| `POST` | `/api/v1/auth/logout` | Firebase + Session (passive) | Revokes current MongoDB session and clears cookies (frontend also calls `signOut`). |
| `POST` | `/api/v1/auth/logout-all` | Firebase + Session (passive) | Revokes all MongoDB sessions and Firebase refresh tokens (unless `keep_current: true`). |
| `GET` | `/api/v1/sessions/current` | Firebase + Session (passive) | Returns `SessionState` without resetting inactivity timer. |
| `POST` | `/api/v1/sessions/continue` | Firebase + Session | Resets 15-minute inactivity timer. |
| `GET` | `/api/v1/sessions` | Firebase + Session | Lists active sessions for current user. |
| `DELETE` | `/api/v1/sessions/{session_id}` | Firebase + Session | Revokes a specific session owned by current user. |
| `GET` | `/api/v1/profile` | Firebase + Session | Returns user account summary + profile details. |
| `PUT` | `/api/v1/profile` | Firebase + Session | Updates `name`, `education`, `experience`, `skills`, `career_interests`. (Email changes go through Firebase.) |

## Implementation Status

- [x] **Module 1:** Backend foundation, configuration, PyMongo Async lifecycle, indexes, error handling, request logging, health checks
- [x] **Module 2:** Firebase Authentication integration (Admin SDK backend + JS SDK frontend), MongoDB user/profile mapping, RBAC, 15-minute inactivity sessions, separate Gmail transactional email service
- [ ] **Module 3:** Skills & Job Roles Catalog + Seeding
- [ ] **Module 4:** Resume Upload & Parsing
- [ ] **Module 5:** NLP Extraction & Job Description Analysis
- [ ] **Module 6:** Skill Gap Engine & Comparison
- [ ] **Module 7:** AI Recommendations, Roadmaps & Courses
- [ ] **Module 8:** Skill Assessments & Progress Tracking
- [ ] **Module 9:** PDF Reports & Admin Dashboard
- [ ] **Module 10:** Final Documentation & Full Verification
