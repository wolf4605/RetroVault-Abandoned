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
        updated_settings = {}
        
        # Update each setting if provided
        if request.download_path is not None:
            success = await set_user_setting("download_path", request.download_path)
            if success:
                updated_settings["download_path"] = request.download_path
        
        if request.theme is not None:
            success = await set_user_setting("theme", request.theme)
            if success:
                updated_settings["theme"] = request.theme
        
        if request.language is not None:
            success = await set_user_setting("language", request.language)
            if success:
                updated_settings["language"] = request.language
        
        if request.notification_duration is not None:
            success = await set_user_setting("notification_duration", request.notification_duration)
            if success:
                updated_settings["notification_duration"] = request.notification_duration
        
        if request.auto_check_updates is not None:
            success = await set_user_setting("auto_check_updates", request.auto_check_updates)
            if success:
                updated_settings["auto_check_updates"] = request.auto_check_updates
        
        if request.enable_logging is not None:
            success = await set_user_setting("enable_logging", request.enable_logging)
            if success:
                updated_settings["enable_logging"] = request.enable_logging
        
        if request.log_level is not None:
            success = await set_user_setting("log_level", request.log_level)
            if success:
                updated_settings["log_level"] = request.log_level
        
        if not updated_settings:
            raise HTTPException(status_code=400, detail="No valid settings to update")
        
        # Get updated settings
        all_settings = await get_all_user_settings()
        
        return UserSettingsResponse(
            success=True,
            data=all_settings,
            message=f"Updated {len(updated_settings)} settings successfully"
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
        platforms = await get_system_setting("supported_platforms", [])
        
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
        regions = await get_system_setting("supported_regions", [])
        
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
        languages = await get_system_setting("supported_languages", [])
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

@router.get("/extensions")
async def get_rom_extensions():
    """Get list of supported ROM file extensions"""
    try:
        extensions = await get_system_setting("rom_extensions", [])
        
        return {
            "success": True,
            "data": extensions,
            "message": "ROM extensions retrieved successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get ROM extensions: {str(e)}")
