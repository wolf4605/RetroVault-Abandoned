"""
Common Models for ROM Downloader
Defines shared data structures
"""

from pydantic import BaseModel
from typing import Any, Optional

class HealthResponse(BaseModel):
    """Health check response model"""
    status: str
    timestamp: str
    version: str
    service: str = "rom-downloader"

class SuccessResponse(BaseModel):
    """Generic success response model"""
    success: bool
    message: str = ""
    data: Optional[Any] = None

class ErrorResponse(BaseModel):
    """Generic error response model"""
    success: bool = False
    error: str
    message: str = ""
    details: Optional[Any] = None

class PaginationResponse(BaseModel):
    """Pagination response model"""
    total: int
    page: int
    limit: int
    has_next: bool
    has_prev: bool
    total_pages: int
