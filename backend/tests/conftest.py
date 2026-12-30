import os
import tempfile
from collections.abc import Generator
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("MONGODB_URI", "mongodb://localhost:27017")
os.environ.setdefault("MONGODB_DB_NAME", "skill_gap_analyzer_test")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-with-sufficient-length-123456")
os.environ.setdefault("UPLOAD_DIR", os.path.join(tempfile.gettempdir(), "skill_gap_test_uploads"))

from app.core.config import get_settings
from app.main import create_app


@pytest.fixture(autouse=True)
def reset_settings_cache() -> Generator[None, None, None]:
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    app = create_app()
    with (
        patch("app.main.connect_to_database", new=AsyncMock(return_value=False)),
        patch("app.main.close_database_connection", new=AsyncMock()),
        TestClient(app, raise_server_exceptions=False) as test_client,
    ):
        yield test_client
