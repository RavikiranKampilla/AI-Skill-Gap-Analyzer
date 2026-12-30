from typing import Any


class AppException(Exception):
    """Base exception for controlled HTTP API errors."""

    def __init__(
        self,
        message: str,
        status_code: int = 400,
        errors: Any | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.errors = errors


class BadRequestError(AppException):
    def __init__(self, message: str = "Bad request.", errors: Any | None = None) -> None:
        super().__init__(message=message, status_code=400, errors=errors)


class UnauthorizedError(AppException):
    def __init__(self, message: str = "Authentication required.", errors: Any | None = None) -> None:
        super().__init__(message=message, status_code=401, errors=errors)


class ForbiddenError(AppException):
    def __init__(self, message: str = "You do not have permission to perform this action.") -> None:
        super().__init__(message=message, status_code=403)


class NotFoundError(AppException):
    def __init__(self, message: str = "Requested resource not found.") -> None:
        super().__init__(message=message, status_code=404)


class ConflictError(AppException):
    def __init__(self, message: str = "Resource already exists.") -> None:
        super().__init__(message=message, status_code=409)


class PayloadTooLargeError(AppException):
    def __init__(self, message: str = "Uploaded file exceeds the allowed size limit.") -> None:
        super().__init__(message=message, status_code=413)


class ServiceUnavailableError(AppException):
    def __init__(self, message: str = "A required service is currently unavailable.") -> None:
        super().__init__(message=message, status_code=503)
