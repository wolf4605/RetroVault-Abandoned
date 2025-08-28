"""
Settings API Routes for ROM Downloader
Handles settings-related HTTP endpoints
"""

from fastapi import APIRouter, HTTPException

from models.settings import UserSettingsRequest, UserSettingsResponse, SystemSettingsResponse, SettingsSummaryResponse
from models.common import SuccessResponse
from config.settings_manager import (
    get_user_settings, get_user_setting, set_user_setting, 
    get_system_setting, save_user_settings, reset_user_settings,
    get_all_user_settings, get_all_system_settings, get_settings_summary
)

router = APIRouter(prefix="/api/settings", tags=["Settings"])

@router.get("/user", response_model=UserSettingsResponse)
async def get_user_settings_endpoint():
    """Get current user settings"""
    try:
        settings = await get_all_user_settings()
        
        return UserSettingsResponse(
            success=True,
            data=settings,
            message="User settings retrieved successfully"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get user settings: {str(e)}")

@router.post("/user", response_model=UserSettingsResponse)
async def update_user_settings_endpoint(request: UserSettingsRequest):
    """Update user settings"""
    try:
        # Convert request to dictionary
        settings_dict = {}
        if request.download_path is not None:
            settings_dict["download_path"] = request.download_path
        if request.theme is not None:
            settings_dict["theme"] = request.theme
        if request.splash_theme is not None:
            settings_dict["splash_theme"] = request.splash_theme
        if request.view_preference is not None:
            settings_dict["view_preference"] = request.view_preference
        if request.language is not None:
            settings_dict["language"] = request.language
        if request.notification_duration is not None:
            settings_dict["notification_duration"] = request.notification_duration
        if request.auto_check_updates is not None:
            settings_dict["auto_check_updates"] = request.auto_check_updates
        if request.enable_logging is not None:
            settings_dict["enable_logging"] = request.enable_logging
        if request.log_level is not None:
            settings_dict["log_level"] = request.log_level
        if request.download_threads is not None:
            settings_dict["download_threads"] = request.download_threads
        if request.parallel_downloads is not None:
            settings_dict["parallel_downloads"] = request.parallel_downloads
        
        if not settings_dict:
            raise HTTPException(status_code=400, detail="No valid settings to update")
        
        # Save all settings at once
        success = await save_user_settings(settings_dict)
        
        if not success:
            raise HTTPException(status_code=500, detail="Failed to save settings")
        
        # If download_path was updated, update the backend's download path
        if "download_path" in settings_dict:
            from api.downloads import update_backend_download_path
            try:
                await update_backend_download_path(settings_dict["download_path"])
            except Exception as e:
                # Log the error but don't fail the settings update
                import logging
                logger = logging.getLogger(__name__)
                logger.warning(f"Failed to update backend download path: {e}")
        
        # Get updated settings
        all_settings = await get_all_user_settings()
        
        return UserSettingsResponse(
            success=True,
            data=all_settings,
            message=f"Updated {len(settings_dict)} settings successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update user settings: {str(e)}")

@router.get("/system", response_model=SystemSettingsResponse)
async def get_system_settings_endpoint():
    """Get system settings"""
    try:
        settings = await get_all_system_settings()
        
        return SystemSettingsResponse(
            success=True,
            data=settings,
            message="System settings retrieved successfully"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get system settings: {str(e)}")

@router.get("/summary", response_model=SettingsSummaryResponse)
async def get_settings_summary_endpoint():
    """Get settings summary"""
    try:
        summary = await get_settings_summary()
        
        return SettingsSummaryResponse(
            success=True,
            data=summary,
            message="Settings summary retrieved successfully"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get settings summary: {str(e)}")

@router.post("/reset", response_model=SuccessResponse)
async def reset_settings_endpoint():
    """Reset user settings to defaults"""
    try:
        success = await reset_user_settings()
        
        if not success:
            raise HTTPException(status_code=500, detail="Failed to reset settings")
        
        return SuccessResponse(
            success=True,
            message="Settings reset to defaults successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to reset settings: {str(e)}")

@router.get("/platforms")
async def get_supported_platforms():
    """Get list of supported platforms"""
    try:
        from config.rom_sources import get_supported_platforms as get_platforms
        
        platforms = get_platforms()
        
        return {
            "success": True,
            "data": platforms,
            "message": "Supported platforms retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get supported platforms: {str(e)}")

@router.get("/regions")
async def get_supported_regions():
    """Get list of supported regions"""
    try:
        regions_str = await get_system_setting("supported_regions", "")
        
        # Parse comma-separated string into list
        if regions_str:
            regions = [r.strip() for r in regions_str.split(",") if r.strip()]
        else:
            regions = []
        
        return {
            "success": True,
            "data": regions,
            "message": "Supported regions retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get supported regions: {str(e)}")

@router.get("/languages")
async def get_supported_languages():
    """Get list of supported languages"""
    try:
        languages_str = await get_system_setting("supported_languages", "")
        
        # Parse comma-separated string into list
        if languages_str:
            languages = [l.strip() for l in languages_str.split(",") if l.strip()]
        else:
            languages = []
        
        language_names = await get_system_setting("language_names", {})
        
        # Combine languages with their names
        language_data = []
        for lang in languages:
            language_data.append({
                "code": lang,
                "name": language_names.get(lang, lang)
            })
        
        return {
            "success": True,
            "data": language_data,
            "message": "Supported languages retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get supported languages: {str(e)}")

@router.get("/platform-badges")
async def get_platform_badges():
    """Get platform badge information for frontend styling"""
    try:
        from config.rom_sources import get_supported_platforms as get_platforms
        
        platforms = get_platforms()
        
        # Define badge colors for each platform
        badge_colors = {
            'GBA': {'primary': '#ff6b6b', 'secondary': '#ee5a24'},
            'NDS': {'primary': '#74b9ff', 'secondary': '#0984e3'},
            '3DS': {'primary': '#a29bfe', 'secondary': '#6c5ce7'},
            'N64': {'primary': '#fd79a8', 'secondary': '#e84393'},
            'SNES': {'primary': '#fdcb6e', 'secondary': '#e17055'},
            'GBC': {'primary': '#00b894', 'secondary': '#00a085'},
            'GB': {'primary': '#55a3ff', 'secondary': '#2d3436'},
            'NES': {'primary': '#e17055', 'secondary': '#d63031'},
            'PSP': {'primary': '#00cec9', 'secondary': '#00b894'},
            'Genesis': {'primary': '#6c5ce7', 'secondary': '#5f3dc4'},
            'Dreamcast': {'primary': '#fd79a8', 'secondary': '#e84393'},
            'Xbox': {'primary': '#00b894', 'secondary': '#00a085'},
            'Atari2600': {'primary': '#fdcb6e', 'secondary': '#e17055'},
            'Unknown': {'primary': '#636e72', 'secondary': '#2d3436'}
        }
        
        # Create platform badge data
        platform_badges = []
        for platform in platforms:
            platform_badges.append({
                'platform': platform,
                'badge_class': f'platform-badge-{platform.lower()}',
                'colors': badge_colors.get(platform, badge_colors['Unknown'])
            })
        
        return {
            "success": True,
            "data": {
                "platforms": platform_badges,
                "color_scheme": badge_colors
            },
            "message": "Platform badge information retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get platform badge information: {str(e)}")

@router.get("/extensions")
async def get_rom_extensions():
    """Get list of supported ROM file extensions"""
    try:
        extensions_str = await get_system_setting("rom_extensions", "")
        
        # Parse comma-separated string into list
        if extensions_str:
            extensions = [e.strip() for e in extensions_str.split(",") if e.strip()]
        else:
            extensions = []
        
        return {
            "success": True,
            "data": extensions,
            "message": "ROM extensions retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get ROM extensions: {str(e)}")
