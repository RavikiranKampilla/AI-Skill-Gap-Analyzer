"""One-time helper to generate a Gmail API OAuth 2.0 refresh token.

Reads GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET from backend/.env, requests only
the gmail.send scope, and writes the resulting refresh token to
GMAIL_REFRESH_TOKEN in backend/.env without printing any secrets.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from dotenv import dotenv_values
from google_auth_oauthlib.flow import InstalledAppFlow

BACKEND_DIR = Path(__file__).resolve().parents[1]
ENV_PATH = BACKEND_DIR / ".env"
GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send"


def _update_env_var(env_path: Path, key: str, value: str) -> None:
    """Update a single KEY=VALUE entry in .env while preserving all other lines."""
    raw = env_path.read_bytes().decode("utf-8")
    newline = "\r\n" if "\r\n" in raw else "\n"
    lines = raw.splitlines()
    pattern = re.compile(rf"^\s*{re.escape(key)}\s*=")

    replaced = False
    updated_lines: list[str] = []
    for line in lines:
        if pattern.match(line):
            updated_lines.append(f"{key}={value}")
            replaced = True
        else:
            updated_lines.append(line)

    if not replaced:
        if updated_lines and updated_lines[-1] != "":
            updated_lines.append("")
        updated_lines.append(f"{key}={value}")

    env_path.write_bytes((newline.join(updated_lines) + newline).encode("utf-8"))


def _print_missing_refresh_token_help() -> None:
    print(
        "Google did not return a refresh token.\n"
        "This usually happens when the account already authorized this app earlier.\n"
        "To generate a new refresh token:\n"
        "  1. Open https://myaccount.google.com/permissions\n"
        "  2. Find this app under 'Third-party apps & services' and remove its access.\n"
        "  3. Re-run this script and approve consent again.",
        file=sys.stderr,
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate GMAIL_REFRESH_TOKEN for the Gmail API (gmail.send scope only)."
    )
    parser.add_argument(
        "--port",
        type=int,
        default=0,
        help="Local callback port (default: 0 for a free port; use e.g. 8080 if using a fixed redirect URI).",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Print the authorization URL instead of automatically opening a browser.",
    )
    args = parser.parse_args()

    if not ENV_PATH.exists():
        print(f"Error: {ENV_PATH} not found.", file=sys.stderr)
        return 1

    values = dotenv_values(ENV_PATH)
    client_id = (values.get("GMAIL_CLIENT_ID") or "").strip()
    client_secret = (values.get("GMAIL_CLIENT_SECRET") or "").strip()

    if not client_id or not client_secret:
        print(
            "Error: GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET must both be set in backend/.env.",
            file=sys.stderr,
        )
        return 1

    client_config = {
        "installed": {
            "client_id": client_id,
            "client_secret": client_secret,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": ["http://localhost"],
        }
    }

    flow = InstalledAppFlow.from_client_config(client_config, scopes=[GMAIL_SEND_SCOPE])
    try:
        credentials = flow.run_local_server(
            host="localhost",
            port=args.port,
            access_type="offline",
            prompt="consent",
            include_granted_scopes="false",
            open_browser=not args.no_browser,
        )
    except Exception as exc:
        print(
            f"OAuth authorization failed ({exc.__class__.__name__}). "
            "Verify your Google Cloud OAuth client type, redirect URI, and test user settings.",
            file=sys.stderr,
        )
        return 1

    refresh_token = credentials.refresh_token
    if not refresh_token:
        _print_missing_refresh_token_help()
        return 1

    _update_env_var(ENV_PATH, "GMAIL_REFRESH_TOKEN", refresh_token)
    print("Success: Gmail OAuth refresh token saved to GMAIL_REFRESH_TOKEN in backend/.env.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
