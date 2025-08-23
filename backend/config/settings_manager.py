"""
Asynchronous Settings Manager for ROM Downloader
Handles user and system settings with JSON configuration
"""

import json
import logging
from pathlib import Path
from typing import Dict, Any, Optional
from dataclasses import dataclass, asdict
from datetime import datetime
import aiofiles

logger = logging.getLogger(__name__)

@dataclass
class UserSettings:
    """User configuration settings"""
    download_path: str = ""
    theme: str = "system"
    language: str = "en"
    notification_duration: int = 5000
    auto_check_updates: bool = True
    enable_logging: bool = True
    log_level: str = "INFO"
    last_used: Optional[str] = None

class AsyncSettingsManager:
    """
    Asynchronous settings manager for ROM Downloader
    """
    
    def __init__(self, config_dir: str = "config"):
        """
        Initialize the settings manager
        
        Args:
            config_dir (str): Directory containing configuration files
        """
        self.config_dir = Path(config_dir)
        self.default_settings_file = self.config_dir / "default_settings.json"
        self.user_settings_file = self.config_dir / "user_settings.json"
        
        # Ensure config directory exists
        self.config_dir.mkdir(parents=True, exist_ok=True)
        
        # Load settings
        self.default_settings = {}
        self.user_settings = UserSettings()
        self.system_settings = {}
        
        # Don't load settings during initialization - will be loaded when needed
    
    async def _load_settings(self) -> None:
        """Load all settings from files"""
        try:
            # Load default settings
            await self._load_default_settings()
            
            # Load user settings
            await self._load_user_settings()
            
            logger.info("Settings loaded successfully")
        except Exception as e:
            logger.error(f"Error loading settings: {e}")
    
    async def _load_default_settings(self) -> None:
        """Load default settings from JSON file"""
        try:
            if self.default_settings_file.exists():
                async with aiofiles.open(self.default_settings_file, 'r', encoding='utf-8') as f:
                    content = await f.read()
                    data = json.loads(content)
                    
                    self.default_settings = data.get("user_settings", {})
                    self.system_settings = data.get("system_settings", {})
            else:
                logger.warning(f"Default settings file not found: {self.default_settings_file}")
                # Create default settings file
                await self._create_default_settings_file()
                
        except Exception as e:
            logger.error(f"Error loading default settings: {e}")
    
    async def _create_default_settings_file(self) -> None:
        """Create default settings file"""
        try:
            default_data = {
                "user_settings": {
                    "download_path": "",
                    "theme": "system",
                    "language": "en",
                    "notification_duration": 5000,
                    "auto_check_updates": True,
                    "enable_logging": True,
                    "log_level": "INFO",
                    "last_used": None
                },
                "system_settings": {
                    "database_path": "../data/roms.db",
                    "backend_port": 8000,
                    "backend_host": "localhost",
                    "app_name": "ROMs Downloader",
                    "app_version": "1.0.0",
                    "supported_platforms": [
                        "GBA", "NDS", "3DS", "N64", "SNES", "GBC", "GB", 
                        "NES", "WII", "WIIU", "SWITCH", "PSP"
                    ],
                    "supported_regions": [
                        "USA", "Europe", "Germany", "Japan", "Korea", "Australia", "World"
                    ],
                    "supported_languages": [
                        "En", "Fr", "De", "Es", "It", "Nl", "Sv", "Da", "Ja", "Ko", "Zh", "Pt", "Ru", "Pl", "Tr", "Ar"
                    ],
                    "language_names": {
                        "En": "English",
                        "Fr": "French", 
                        "De": "German",
                        "Es": "Spanish",
                        "It": "Italian",
                        "Nl": "Dutch",
                        "Sv": "Swedish",
                        "Da": "Danish",
                        "Ja": "Japanese",
                        "Ko": "Korean",
                        "Zh": "Chinese",
                        "Pt": "Portuguese",
                        "Ru": "Russian",
                        "Pl": "Polish",
                        "Tr": "Turkish",
                        "Ar": "Arabic"
                    },
                    "rom_extensions": [
                        ".gba", ".nds", ".3ds", ".n64", ".smc", ".sfc", 
                        ".gb", ".gbc", ".nes", ".wbfs", ".iso", ".cia", ".nsp", ".iso", ".zip"
                    ]
                }
            }
            
            async with aiofiles.open(self.default_settings_file, 'w', encoding='utf-8') as f:
                await f.write(json.dumps(default_data, indent=2, ensure_ascii=False))
            
            self.default_settings = default_data.get("user_settings", {})
            self.system_settings = default_data.get("system_settings", {})
            
            logger.info(f"Created default settings file: {self.default_settings_file}")
            
        except Exception as e:
            logger.error(f"Error creating default settings file: {e}")
    
    async def _load_user_settings(self) -> None:
        """Load user settings from JSON file"""
        try:
            if self.user_settings_file.exists():
                async with aiofiles.open(self.user_settings_file, 'r', encoding='utf-8') as f:
                    content = await f.read()
                    data = json.loads(content)
                    
                    # Merge with default settings
                    merged_settings = {**self.default_settings, **data}
                    
                    # Create UserSettings object
                    self.user_settings = UserSettings(**merged_settings)
            else:
                logger.info("User settings file not found, using defaults")
                self.user_settings = UserSettings(**self.default_settings)
                
        except Exception as e:
            logger.error(f"Error loading user settings: {e}")
            self.user_settings = UserSettings(**self.default_settings)
    
    async def save_user_settings(self) -> bool:
        """Save user settings to file"""
        try:
            # Update last used timestamp
            self.user_settings.last_used = datetime.now().isoformat()
            
            # Convert to dictionary
            settings_dict = asdict(self.user_settings)
            
            async with aiofiles.open(self.user_settings_file, 'w', encoding='utf-8') as f:
                await f.write(json.dumps(settings_dict, indent=2, ensure_ascii=False))
            
            logger.info(f"User settings saved to {self.user_settings_file}")
            return True
            
        except Exception as e:
            logger.error(f"Error saving user settings: {e}")
            return False
    
    async def get_user_setting(self, key: str, default: Any = None) -> Any:
        """Get a user setting value"""
        try:
            return getattr(self.user_settings, key, default)
        except AttributeError:
            return default
    
    async def set_user_setting(self, key: str, value: Any) -> bool:
        """Set a user setting value"""
        try:
            if hasattr(self.user_settings, key):
                setattr(self.user_settings, key, value)
                return await self.save_user_settings()
            else:
                logger.warning(f"Unknown user setting key: {key}")
                return False
        except Exception as e:
            logger.error(f"Error setting user setting {key}: {e}")
            return False
    
    async def get_system_setting(self, key: str, default: Any = None) -> Any:
        """Get a system setting value"""
        return self.system_settings.get(key, default)
    
    async def reset_user_settings(self) -> bool:
        """Reset user settings to defaults"""
        try:
            self.user_settings = UserSettings(**self.default_settings)
            return await self.save_user_settings()
        except Exception as e:
            logger.error(f"Error resetting user settings: {e}")
            return False
    
    async def get_all_user_settings(self) -> Dict[str, Any]:
        """Get all user settings as dictionary"""
        return asdict(self.user_settings)
    
    async def get_all_system_settings(self) -> Dict[str, Any]:
        """Get all system settings as dictionary"""
        return self.system_settings.copy()
    
    async def get_settings_summary(self) -> Dict[str, Any]:
        """Get a summary of current settings"""
        return {
            'user_settings': await self.get_all_user_settings(),
            'system_settings': await self.get_all_system_settings(),
            'settings_files': {
                'default': str(self.default_settings_file),
                'user': str(self.user_settings_file)
            }
        }

# Global settings manager instance
settings_manager = AsyncSettingsManager()

# Convenience functions
async def get_user_settings() -> UserSettings:
    """Get current user settings"""
    return settings_manager.user_settings

async def get_user_setting(key: str, default: Any = None) -> Any:
    """Get a user setting value"""
    return await settings_manager.get_user_setting(key, default)

async def set_user_setting(key: str, value: Any) -> bool:
    """Set a user setting value"""
    return await settings_manager.set_user_setting(key, value)

async def get_system_setting(key: str, default: Any = None) -> Any:
    """Get a system setting value"""
    return await settings_manager.get_system_setting(key, default)

async def save_user_settings() -> bool:
    """Save current user settings"""
    return await settings_manager.save_user_settings()

async def reset_user_settings() -> bool:
    """Reset user settings to defaults"""
    return await settings_manager.reset_user_settings()

async def get_all_user_settings() -> Dict[str, Any]:
    """Get all user settings as dictionary"""
    return await settings_manager.get_all_user_settings()

async def get_all_system_settings() -> Dict[str, Any]:
    """Get all system settings as dictionary"""
    return await settings_manager.get_all_system_settings()

async def get_settings_summary() -> Dict[str, Any]:
    """Get a summary of current settings"""
    return await settings_manager.get_settings_summary()