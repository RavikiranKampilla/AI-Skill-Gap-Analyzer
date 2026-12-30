import asyncio
import base64
import html
import logging
from email.message import EmailMessage

import httpx
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2.credentials import Credentials

from app.core.config import get_settings
from app.core.exceptions import ServiceUnavailableError

logger = logging.getLogger(__name__)

GMAIL_TOKEN_URI = "https://oauth2.googleapis.com/token"
GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send"


def _refresh_gmail_access_token() -> str:
    settings = get_settings()
    credentials = Credentials(
        token=None,
        refresh_token=settings.gmail_refresh_token,
        token_uri=GMAIL_TOKEN_URI,
        client_id=settings.gmail_client_id,
        client_secret=settings.gmail_client_secret,
        scopes=[GMAIL_SEND_SCOPE],
    )
    credentials.refresh(GoogleAuthRequest())
    if not credentials.token:
        raise ServiceUnavailableError("Failed to obtain Gmail API access token.")
    return credentials.token


def _build_raw_message(sender: str, recipient: str, subject: str, text_body: str, html_body: str) -> str:
    message = EmailMessage()
    message["From"] = sender
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")
    return base64.urlsafe_b64encode(message.as_bytes()).decode("ascii")


async def send_email(recipient: str, subject: str, text_body: str, html_body: str) -> bool:
    """Send an email through the Gmail API using dedicated OAuth 2.0 credentials.

    Returns True when sent, or False in non-production when Gmail API is not yet configured.
    """
    settings = get_settings()
    if not settings.gmail_is_configured:
        if settings.app_env == "production":
            raise ServiceUnavailableError("Email delivery service is not configured.")
        logger.warning("Gmail API is not configured; skipping email delivery (%s).", subject)
        return False

    try:
        access_token = await asyncio.to_thread(_refresh_gmail_access_token)
    except (GoogleAuthError, ServiceUnavailableError) as exc:
        logger.error("Gmail OAuth token refresh failed: %s", exc.__class__.__name__)
        raise ServiceUnavailableError("Email delivery service is temporarily unavailable.") from exc

    raw_message = _build_raw_message(
        sender=settings.gmail_sender_email,
        recipient=recipient,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                GMAIL_SEND_URL,
                headers={"Authorization": f"Bearer {access_token}"},
                json={"raw": raw_message},
            )
    except httpx.HTTPError as exc:
        logger.error("Gmail API request failed: %s", exc.__class__.__name__)
        raise ServiceUnavailableError("Email delivery service is temporarily unavailable.") from exc

    if response.status_code >= 400:
        logger.error("Gmail API rejected message with HTTP %s.", response.status_code)
        raise ServiceUnavailableError("Failed to deliver email message.")

    return True


async def send_welcome_email(recipient: str, name: str) -> bool:
    """Send a transactional welcome notification via Gmail API (not used for auth verification)."""
    safe_name = html.escape(name)
    subject = "Welcome to AI Skill Gap Analyzer"
    text_body = (
        f"Hi {name},\n\n"
        "Your workspace is ready. Upload your resume and pick a target role to start your skill gap analysis.\n"
    )
    html_body = (
        f"<p>Hi {safe_name},</p>"
        "<p>Your workspace is ready. Upload your resume and pick a target role to start your skill gap analysis.</p>"
    )
    return await send_email(recipient, subject, text_body, html_body)
