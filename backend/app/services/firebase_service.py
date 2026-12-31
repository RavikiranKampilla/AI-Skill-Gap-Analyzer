import asyncio
import logging
from dataclasses import dataclass

import firebase_admin
from firebase_admin import auth as firebase_auth
from firebase_admin import credentials
from firebase_admin.exceptions import FirebaseError

from app.core.config import get_settings
from app.core.exceptions import ServiceUnavailableError, UnauthorizedError

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class FirebaseIdentity:
    uid: str
    email: str
    name: str
    email_verified: bool
    sign_in_provider: str


def initialize_firebase() -> bool:
    """Initialize the Firebase Admin SDK from a service-account JSON file.

    Returns True when initialized. In production, raises immediately if the
    service-account file is missing or invalid.
    """
    if firebase_admin._apps:
        return True

    settings = get_settings()
    cred_file = settings.firebase_credentials_file
    if cred_file is None:
        message = "FIREBASE_CREDENTIALS_PATH is not configured; Firebase Admin SDK is not initialized."
        if settings.app_env == "production":
            raise ServiceUnavailableError(message)
        logger.warning(message)
        return False

    if not cred_file.exists():
        message = "Configured Firebase service-account JSON file does not exist."
        if settings.app_env == "production":
            raise ServiceUnavailableError(message)
        logger.warning(message)
        return False

    options = {"projectId": settings.firebase_project_id} if settings.firebase_project_id else None
    try:
        cred = credentials.Certificate(str(cred_file))
        firebase_admin.initialize_app(cred, options=options)
    except Exception as exc:
        logger.error("Failed to initialize Firebase Admin SDK: %s", exc.__class__.__name__)
        if settings.app_env == "production":
            raise
        return False

    logger.info("Firebase Admin SDK initialized.")
    return True


def _verify_token_sync(raw_id_token: str, check_revoked: bool) -> dict:
    return firebase_auth.verify_id_token(raw_id_token, check_revoked=check_revoked)


async def verify_firebase_id_token(
    raw_id_token: str,
    *,
    check_revoked: bool = True,
) -> FirebaseIdentity:
    """Verify a Firebase ID token using the Firebase Admin SDK."""
    settings = get_settings()
    if not initialize_firebase():
        raise ServiceUnavailableError("Firebase Authentication is not configured on the server.")

    try:
        claims = await asyncio.to_thread(_verify_token_sync, raw_id_token, check_revoked)
    except firebase_auth.ExpiredIdTokenError as exc:
        raise UnauthorizedError(
            "Firebase authentication token has expired.",
            errors={"code": "TOKEN_EXPIRED", "reason": "firebase_token_expired"},
        ) from exc
    except firebase_auth.RevokedIdTokenError as exc:
        raise UnauthorizedError(
            "Firebase authentication token has been revoked.",
            errors={"code": "TOKEN_REVOKED", "reason": "firebase_token_revoked"},
        ) from exc
    except firebase_auth.CertificateFetchError as exc:
        logger.error("Failed to fetch Firebase signing certificates: %s", exc.__class__.__name__)
        raise ServiceUnavailableError(
            "Authentication service is temporarily unavailable. Please try again."
        ) from exc
    except (
        firebase_auth.InvalidIdTokenError,
        ValueError,
    ) as exc:
        raise UnauthorizedError("Invalid Firebase authentication token.") from exc
    except FirebaseError as exc:
        logger.error("Firebase Admin error during token verification: %s", exc.__class__.__name__)
        raise ServiceUnavailableError("Authentication service is temporarily unavailable.") from exc

    if settings.firebase_project_id and claims.get("aud") != settings.firebase_project_id:
        raise UnauthorizedError("Invalid Firebase token audience.")

    uid = claims.get("uid") or claims.get("sub")
    email = claims.get("email")
    if not uid or not email:
        raise UnauthorizedError("Firebase token is missing required identity claims.")

    firebase_claim = claims.get("firebase") or {}
    provider = str(firebase_claim.get("sign_in_provider") or "firebase")
    raw_name = claims.get("name") or email.split("@", 1)[0]
    return FirebaseIdentity(
        uid=str(uid),
        email=str(email).strip().lower(),
        name=str(raw_name).strip()[:100],
        email_verified=claims.get("email_verified") is True,
        sign_in_provider=provider,
    )


async def revoke_firebase_user_tokens(uid: str) -> None:
    """Revoke all Firebase refresh tokens for a user (used on logout-all)."""
    if not initialize_firebase():
        return
    try:
        await asyncio.to_thread(firebase_auth.revoke_refresh_tokens, uid)
    except FirebaseError as exc:
        logger.error("Failed to revoke Firebase refresh tokens: %s", exc.__class__.__name__)
        raise ServiceUnavailableError("Failed to revoke authentication sessions.") from exc
