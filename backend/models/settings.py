"""
Settings Models for ROM Downloader
Defines data structures for settings management
"""

from pydantic import BaseModel
from typing import Dict, Any, Optional

class UserSettingsRequest(BaseModel):
    """Request model for updating user settings"""
    download_path: Optional[str] = None
    theme: Optional[str] = None
    splash_theme: Optional[str] = None
    view_preference: Optional[str] = None
    language: Optional[str] = None
    notification_duration: Optional[int] = None
    auto_check_updates: Optional[bool] = None
    enable_logging: Optional[bool] = None
    log_level: Optional[str] = None
    download_threads: Optional[int] = None
    parallel_downloads: Optional[int] = None

class UserSettingsResponse(BaseModel):
    """Response model for user settings"""
    success: bool
    data: Dict[str, Any] = {}
    message: str = ""

class SystemSettingsResponse(BaseModel):
    """Response model for system settings"""
    success: bool
    data: Dict[str, Any] = {}
    message: str = ""

class SettingsSummaryResponse(BaseModel):
    """Response model for settings summary"""
    success: bool
    data: Dict[str, Any] = {}
    message: str = ""
