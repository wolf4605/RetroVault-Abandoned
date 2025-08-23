"""
ROM Models for ROM Downloader
Defines data structures that match the database schema
"""

from pydantic import BaseModel, Field
from typing import List, Optional

class ROM(BaseModel):
    """ROM data model matching the database schema"""
    id: str = Field(..., description="Unique ROM identifier")
    name: str = Field(..., description="ROM name")
    regions: List[str] = Field(default_factory=list, description="List of regions")
    languages: List[str] = Field(default_factory=list, description="List of languages")
    size: str = Field(default="", description="File size")
    year: str = Field(default="", description="Release year")
    platform: str = Field(default="", description="Platform name")
    date_uploaded: str = Field(default="", description="Upload date")
    image_url: str = Field(default="", description="Image URL")
    url: str = Field(default="", description="ROM URL")
    is_favorited: bool = Field(default=False, description="Favorite status")

class ROMCreate(BaseModel):
    """Model for creating a new ROM"""
    id: str
    name: str
    regions: List[str] = []
    languages: List[str] = []
    size: str = ""
    year: str = ""
    platform: str = ""
    date_uploaded: str = ""
    image_url: str = ""
    url: str = ""

class ROMUpdate(BaseModel):
    """Model for updating ROM data"""
    name: Optional[str] = None
    regions: Optional[List[str]] = None
    languages: Optional[List[str]] = None
    size: Optional[str] = None
    year: Optional[str] = None
    platform: Optional[str] = None
    date_uploaded: Optional[str] = None
    image_url: Optional[str] = None
    url: Optional[str] = None
    is_favorited: Optional[bool] = None

class ROMSearch(BaseModel):
    """Model for ROM search parameters"""
    query: Optional[str] = None
    platform: Optional[str] = None
    region: Optional[str] = None
    language: Optional[str] = None
    year: Optional[str] = None
    limit: Optional[int] = 50
    offset: int = 0

class ROMResponse(BaseModel):
    """Response model for ROM data"""
    success: bool
    data: Optional[ROM] = None
    message: str = ""
    total: Optional[int] = None

class ROMListResponse(BaseModel):
    """Response model for ROM list"""
    success: bool
    data: List[ROM] = []
    message: str = ""
    total: int = 0
    page: int = 1
    limit: int = 50
    has_next: bool = False
    has_prev: bool = False
