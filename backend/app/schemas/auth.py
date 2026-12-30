from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

UserRole = Literal["user", "admin"]


class FirebaseSessionRequest(BaseModel):
    # Optional when the Firebase ID token is supplied via the Authorization: Bearer header.
    id_token: str | None = Field(default=None, min_length=10)


class LogoutAllRequest(BaseModel):
    keep_current: bool = False


class UserSummary(BaseModel):
    id: str
    firebase_uid: str
    name: str
    email: EmailStr
    role: UserRole
    email_verified: bool
    auth_providers: list[str]
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None


class SessionState(BaseModel):
    session_id: str
    created_at: datetime
    last_activity_at: datetime
    expires_at: datetime
    seconds_remaining: int
    warning_active: bool
    warning_threshold_seconds: int
    inactivity_timeout_seconds: int
    user_agent: str | None = None
    ip_address: str | None = None
    is_current: bool = True


class FirebaseSessionResponse(BaseModel):
    csrf_token: str
    user: UserSummary
    session: SessionState
