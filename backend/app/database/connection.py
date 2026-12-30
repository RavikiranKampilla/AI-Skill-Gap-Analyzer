import logging

from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.core.config import get_settings
from app.core.exceptions import ServiceUnavailableError

logger = logging.getLogger(__name__)


class DatabaseManager:
    """Manages the application's shared PyMongo AsyncMongoClient lifecycle."""

    def __init__(self) -> None:
        self.client: AsyncMongoClient | None = None
        self.database: AsyncDatabase | None = None

    async def connect(self) -> bool:
        """Open the MongoDB connection and verify reachability with a ping.

        In production, raises immediately if the database cannot be reached.
        In non-production environments, logs a warning and leaves the database
        disconnected so health checks and OpenAPI docs remain inspectable.
        """
        settings = get_settings()
        client: AsyncMongoClient = AsyncMongoClient(
            settings.mongodb_uri,
            connectTimeoutMS=settings.mongodb_connect_timeout_ms,
            serverSelectionTimeoutMS=settings.mongodb_server_selection_timeout_ms,
            tz_aware=True,
        )
        try:
            await client.admin.command("ping")
        except PyMongoError as exc:
            await client.close()
            self.client = None
            self.database = None
            logger.error("Failed to connect to MongoDB database '%s': %s", settings.mongodb_db_name, exc.__class__.__name__)
            if settings.app_env == "production":
                raise
            return False

        self.client = client
        self.database = client[settings.mongodb_db_name]
        logger.info("Connected to MongoDB database '%s'.", settings.mongodb_db_name)
        return True

    async def close(self) -> None:
        if self.client is not None:
            await self.client.close()
            logger.info("Closed MongoDB connection.")
        self.client = None
        self.database = None

    async def ping(self) -> bool:
        if self.client is None:
            return False
        try:
            await self.client.admin.command("ping")
            return True
        except PyMongoError:
            return False

    def get_database(self) -> AsyncDatabase:
        if self.database is None:
            raise ServiceUnavailableError("Database connection is unavailable.")
        return self.database


db_manager = DatabaseManager()


async def connect_to_database() -> bool:
    return await db_manager.connect()


async def close_database_connection() -> None:
    await db_manager.close()


async def ping_database() -> bool:
    return await db_manager.ping()


def get_database() -> AsyncDatabase:
    return db_manager.get_database()
