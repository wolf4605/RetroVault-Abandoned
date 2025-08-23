"""
ROM API Routes for ROM Downloader
Handles all ROM-related HTTP endpoints
"""

from fastapi import APIRouter, HTTPException, Query, Depends
from typing import List, Optional
from datetime import datetime
import logging

from models.rom import ROM, ROMCreate, ROMUpdate, ROMSearch, ROMResponse, ROMListResponse
from models.common import SuccessResponse, ErrorResponse
from services.rom_service import ROMService
from services.scraper_service import ScraperService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/roms", tags=["ROMs"])

# Dependency to get ROM service
async def get_rom_service() -> ROMService:
    """Get ROM service instance"""
    # This would be injected from the main app
    from main import get_rom_service as get_service
    return get_service()

# Dependency to get scraper service
async def get_scraper_service() -> ScraperService:
    """Get scraper service instance"""
    # This would be injected from the main app
    from main import get_scraper_service as get_service
    return get_service()

@router.get("/", response_model=ROMListResponse)
async def get_roms(
    platform: Optional[str] = Query(None, description="Filter by platform"),
    region: Optional[str] = Query(None, description="Filter by region"),
    language: Optional[str] = Query(None, description="Filter by language"),
    year: Optional[str] = Query(None, description="Filter by year"),
    limit: Optional[int] = Query(None, ge=1, description="Number of results per page (no limit if not specified)"),
    offset: int = Query(0, ge=0, description="Offset for pagination"),
    rom_service: ROMService = Depends(get_rom_service)
):
    """Get all ROMs with optional filters"""
    try:
        # If no limit is specified, pass None to get all ROMs
        search_params = ROMSearch(
            platform=platform,
            region=region,
            language=language,
            year=year,
            limit=limit,  # This will be None if not specified
            offset=offset
        )
        
        roms = await rom_service.search_roms(search_params)
        total = await rom_service.get_rom_count(platform)
        
        # Use the actual limit for pagination calculations
        actual_limit = limit if limit is not None else total
        
        return ROMListResponse(
            success=True,
            data=roms,
            total=total,
            page=(offset // actual_limit) + 1 if actual_limit > 0 else 1,
            limit=actual_limit,
            has_next=offset + actual_limit < total if actual_limit > 0 else False,
            has_prev=offset > 0
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get ROMs: {str(e)}")

@router.get("/{rom_id}", response_model=ROMResponse)
async def get_rom_by_id(
    rom_id: str,
    rom_service: ROMService = Depends(get_rom_service)
):
    """Get ROM by ID"""
    try:
        rom = await rom_service.get_rom_by_id(rom_id)
        
        if not rom:
            raise HTTPException(status_code=404, detail="ROM not found")
        
        return ROMResponse(
            success=True,
            data=rom,
            message="ROM retrieved successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get ROM: {str(e)}")

@router.post("/", response_model=ROMResponse)
async def create_rom(
    rom_data: ROMCreate,
    rom_service: ROMService = Depends(get_rom_service)
):
    """Create a new ROM"""
    try:
        # Check if ROM already exists
        existing_rom = await rom_service.get_rom_by_id(rom_data.id)
        if existing_rom:
            raise HTTPException(status_code=409, detail="ROM already exists")
        
        rom = await rom_service.create_rom(rom_data)
        
        if not rom:
            raise HTTPException(status_code=500, detail="Failed to create ROM")
        
        return ROMResponse(
            success=True,
            data=rom,
            message="ROM created successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create ROM: {str(e)}")

@router.put("/{rom_id}", response_model=ROMResponse)
async def update_rom(
    rom_id: str,
    rom_data: ROMUpdate,
    rom_service: ROMService = Depends(get_rom_service)
):
    """Update ROM data"""
    try:
        rom = await rom_service.update_rom(rom_id, rom_data)
        
        if not rom:
            raise HTTPException(status_code=404, detail="ROM not found")
        
        return ROMResponse(
            success=True,
            data=rom,
            message="ROM updated successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update ROM: {str(e)}")

@router.delete("/{rom_id}", response_model=SuccessResponse)
async def delete_rom(
    rom_id: str,
    rom_service: ROMService = Depends(get_rom_service)
):
    """Delete ROM by ID"""
    try:
        success = await rom_service.delete_rom(rom_id)
        
        if not success:
            raise HTTPException(status_code=404, detail="ROM not found")
        
        return SuccessResponse(
            success=True,
            message="ROM deleted successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete ROM: {str(e)}")

@router.get("/platform/{platform}", response_model=ROMListResponse)
async def get_roms_by_platform(
    platform: str,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    rom_service: ROMService = Depends(get_rom_service)
):
    """Get ROMs by platform"""
    try:
        roms = await rom_service.get_roms_by_platform(platform, limit, offset)
        total = await rom_service.get_rom_count(platform)
        
        return ROMListResponse(
            success=True,
            data=roms,
            total=total,
            page=(offset // limit) + 1,
            limit=limit,
            has_next=offset + limit < total,
            has_prev=offset > 0
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get ROMs by platform: {str(e)}")

@router.get("/favorites", response_model=ROMListResponse)
async def get_favorited_roms(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    rom_service: ROMService = Depends(get_rom_service)
):
    """Get favorited ROMs"""
    try:
        roms = await rom_service.get_favorited_roms(limit, offset)
        
        return ROMListResponse(
            success=True,
            data=roms,
            total=len(roms),  # This could be optimized with a count query
            page=(offset // limit) + 1,
            limit=limit,
            has_next=len(roms) == limit,
            has_prev=offset > 0
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get favorited ROMs: {str(e)}")

@router.post("/{rom_id}/favorite", response_model=ROMResponse)
async def toggle_favorite(
    rom_id: str,
    rom_service: ROMService = Depends(get_rom_service)
):
    """Toggle ROM favorite status"""
    try:
        rom = await rom_service.toggle_favorite(rom_id)
        
        if not rom:
            raise HTTPException(status_code=404, detail="ROM not found")
        
        return ROMResponse(
            success=True,
            data=rom,
            message=f"ROM {'favorited' if rom.is_favorited else 'unfavorited'} successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to toggle favorite: {str(e)}")

@router.get("/statistics/platforms")
async def get_platform_statistics(
    rom_service: ROMService = Depends(get_rom_service)
):
    """Get ROM count by platform"""
    try:
        stats = await rom_service.get_platform_statistics()
        
        return {
            "success": True,
            "data": stats,
            "message": "Platform statistics retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get platform statistics: {str(e)}")

@router.get("/statistics/regions")
async def get_region_statistics(
    rom_service: ROMService = Depends(get_rom_service)
):
    """Get ROM count by region"""
    try:
        stats = await rom_service.get_region_statistics()
        
        return {
            "success": True,
            "data": stats,
            "message": "Region statistics retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get region statistics: {str(e)}")

@router.post("/scrape")
async def scrape_roms(
    website_url: str,
    platform: Optional[str] = None,
    max_pages: int = 10,
    scraper_service: ScraperService = Depends(get_scraper_service)
):
    """Scrape ROMs from a website"""
    try:
        if not platform:
            # Scrape all platforms
            from config.settings_manager import get_system_setting
            platforms = await get_system_setting("supported_platforms", [])
            results = await scraper_service.scrape_multiple_platforms(website_url, platforms, max_pages)
            
            total_roms = sum(len(roms) for roms in results.values())
            
            return {
                "success": True,
                "data": {
                    "total_roms": total_roms,
                    "platforms": results
                },
                "message": f"Scraped {total_roms} ROMs from {len(platforms)} platforms"
            }
        else:
            # Scrape specific platform
            roms = await scraper_service.scrape_roms_from_website(website_url, platform, max_pages)
            
            return {
                "success": True,
                "data": {
                    "total_roms": len(roms),
                    "platform": platform,
                    "roms": roms
                },
                "message": f"Scraped {len(roms)} ROMs for platform {platform}"
            }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to scrape ROMs: {str(e)}")

@router.post("/scrape/all")
async def scrape_all_roms(
    scraper_service: ScraperService = Depends(get_scraper_service)
):
    """Scrape all ROMs from all configured sources (Myrient URLs) and process directly to database"""
    try:
        # Use the new direct scraping and processing method
        result = await scraper_service.scrap_and_process_roms_directly()
        
        platforms = result.get("platforms", [])
        if not isinstance(platforms, list):
            platforms = []
        
        return {
            "success": True,
            "data": {
                "total_roms": result["total_roms_scraped"],
                "new_roms": result["total_roms_processed"],
                "platforms": platforms
            },
            "message": f"Successfully scraped {result['total_roms_scraped']} ROMs from {len(platforms)} sources and processed {result['total_roms_processed']} new entries"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to scrape all ROMs: {str(e)}")

@router.post("/scrape/details")
async def scrape_rom_details(
    rom_url: str,
    scraper_service: ScraperService = Depends(get_scraper_service)
):
    """Scrape detailed ROM information from URL"""
    try:
        rom_data = await scraper_service.scrape_rom_details(rom_url)
        
        if not rom_data:
            raise HTTPException(status_code=404, detail="Failed to scrape ROM details")
        
        return {
            "success": True,
            "data": rom_data,
            "message": "ROM details scraped successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to scrape ROM details: {str(e)}")
