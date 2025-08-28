"""
Asynchronous Settings Manager for ROM Downloader
Handles user and system settings with INI configuration and encoding protection
"""

import os
import configparser
import logging
from pathlib import Path
from typing import Dict, Any, Optional
from dataclasses import dataclass, asdict
from datetime import datetime
import aiofiles
from .decoding_scheme import encode_settings, decode_settings

logger = logging.getLogger(__name__)

@dataclass
class UserSettings:
    """User configuration settings"""
    download_path: str = "Downloads/ROMs"
    theme: str = "forest-dark"
    splash_theme: str = "dark"
    view_preference: str = "grid"
    language: str = "en"
    notification_duration: int = 5000
    auto_check_updates: bool = True
    enable_logging: bool = True
    log_level: str = "INFO"
    download_threads: int = 16
    parallel_downloads: int = 2
    last_used: Optional[str] = None

class AsyncSettingsManager:
    """
    Asynchronous settings manager for ROM Downloader using INI files with encoding protection
    """
    
    def __init__(self, config_dir: str = "config"):
        """
        Initialize the settings manager
        
        Args:
            config_dir (str): Directory containing configuration files
        """
        self.config_dir = Path(config_dir)
        self.settings_file = self.config_dir / "Settings.ini"
        self.encoded_file = self.config_dir / "Settings.enc"
        
        # Ensure config directory exists
        self.config_dir.mkdir(parents=True, exist_ok=True)
        
        # Initialize config parser
        self.config = configparser.ConfigParser()
        
        # Load settings
        self.default_settings = {}
        self.user_settings = UserSettings()
        self.system_settings = {}
        
        # Don't load settings during initialization - will be loaded when needed
    
    def _encode_settings(self, settings_data: str) -> str:
        """Encode settings data using the decoding scheme"""
        return encode_settings(settings_data)
    
    def _decode_settings(self, encoded_data: str) -> str:
        """Decode settings data using the decoding scheme"""
        return decode_settings(encoded_data)
    
    async def _load_settings(self) -> None:
        """Load all settings from encoded file"""
        try:
            await self._load_encoded_settings()
            logger.info("Settings loaded successfully")
        except Exception as e:
            logger.error(f"Error loading settings: {e}")
    
    async def _load_encoded_settings(self) -> None:
        """Load settings from encoded file"""
        try:
            if self.encoded_file.exists():
                # Load from encoded file
                async with aiofiles.open(self.encoded_file, 'r', encoding='utf-8') as f:
                    encoded_content = await f.read()
                
                # Decode and verify
                settings_content = self._decode_settings(encoded_content)
                self.config.read_string(settings_content)
                
                # Load user settings
                if 'User' in self.config:
                    user_section = self.config['User']
                    self.user_settings.download_path = user_section.get('download_path', '')
                    self.user_settings.theme = user_section.get('theme', 'forest-dark')
                    self.user_settings.splash_theme = user_section.get('splash_theme', 'dark')
                    self.user_settings.view_preference = user_section.get('view_preference', 'grid')
                    self.user_settings.language = user_section.get('language', 'en')
                    self.user_settings.notification_duration = user_section.getint('notification_duration', 5000)
                    self.user_settings.auto_check_updates = user_section.getboolean('auto_check_updates', True)
                    self.user_settings.enable_logging = user_section.getboolean('enable_logging', True)
                    self.user_settings.log_level = user_section.get('log_level', 'INFO')
                    self.user_settings.download_threads = user_section.getint('download_threads', 16)
                    self.user_settings.parallel_downloads = user_section.getint('parallel_downloads', 2)
                    self.user_settings.last_used = user_section.get('last_used', None)
                
                # Load system settings
                if 'System' in self.config:
                    system_section = self.config['System']
                    self.system_settings = dict(system_section)
                    
            elif self.settings_file.exists():
                # Migrate from old unencoded file
                logger.info("Migrating from unencoded settings file")
                await self._migrate_from_unencoded()
                
            else:
                logger.warning(f"Settings file not found: {self.encoded_file}")
                # Create default encoded settings file
                await self._create_default_encoded_settings_file()
                
        except Exception as e:
            logger.error(f"Error loading encoded settings: {e}")
            # Fallback to creating default settings
            await self._create_default_encoded_settings_file()
    
    async def _migrate_from_unencoded(self) -> None:
        """Migrate from old unencoded settings file to encoded format"""
        try:
            # Read old unencoded file
            async with aiofiles.open(self.settings_file, 'r', encoding='utf-8') as f:
                old_content = await f.read()
            
            # Create backup
            backup_file = self.settings_file.with_suffix('.ini.backup')
            async with aiofiles.open(backup_file, 'w', encoding='utf-8') as f:
                await f.write(old_content)
            
            # Load old settings
            self.config.read_string(old_content)
            
            # Save as encoded file
            await self._save_encoded_settings()
            
            # Remove old file
            self.settings_file.unlink()
            
            logger.info(f"Successfully migrated settings to encoded format. Backup saved to {backup_file}")
            
        except Exception as e:
            logger.error(f"Failed to migrate settings: {e}")
            raise
    
    async def _create_default_encoded_settings_file(self) -> None:
        """Create default encoded settings file"""
        try:
            # Set up default configuration
            # Get download path from environment or use default
            downloads_dir = os.environ.get('RETROVAULT_DOWNLOADS_DIR', 'Downloads/ROMs')
            
            self.config['User'] = {
                'download_path': downloads_dir,
                'theme': 'forest-dark',
                'splash_theme': 'dark',
                'view_preference': 'grid',
                'language': 'en',
                'notification_duration': '5000',
                'auto_check_updates': 'True',
                'enable_logging': 'True',
                'log_level': 'INFO',
                'download_threads': '16',
                'parallel_downloads': '2',
                'last_used': ''
            }
            
            # Get database path from environment or use default
            db_dir = os.environ.get('RETROVAULT_DB_DIR', '../data')
            db_path = f"{db_dir}/roms.db"
            
            self.config['System'] = {
                'database_path': db_path,
                'backend_port': '8000',
                'backend_host': 'localhost',
                'app_name': 'RetroVault',
                'app_version': '2.1.0',
                'supported_regions': 'USA,Europe,Germany,Japan,Korea,Australia,World',
                'supported_languages': 'En,Fr,De,Es,It,Nl,Sv,Da,Ja,Ko,Zh,Pt,Ru,Pl,Tr,Ar',
                'rom_extensions': '.gba,.nds,.3ds,.n64,.smc,.sfc,.gb,.gbc,.nes,.wbfs,.iso,.cia,.nsp,.iso,.zip'
            }
            
            # Save the encoded configuration
            await self._save_encoded_settings()
                
        except Exception as e:
            logger.error(f"Error creating default encoded settings file: {e}")
    
    async def _save_encoded_settings(self) -> None:
        """Save settings to encoded file"""
        try:
            # Convert config to string
            settings_content = self._config_to_string()
            
            # Encode the settings
            encoded_content = self._encode_settings(settings_content)
            
            # Save encoded content
            async with aiofiles.open(self.encoded_file, 'w', encoding='utf-8') as f:
                await f.write(encoded_content)
            
        except Exception as e:
            logger.error(f"Error saving encoded settings: {e}")
    
    def _config_to_string(self) -> str:
        """Convert config to string representation"""
        # Create a temporary config to avoid modifying the original
        temp_config = configparser.ConfigParser()
        
        # Copy user settings
        temp_config['User'] = {
            'download_path': self.user_settings.download_path,
            'theme': self.user_settings.theme,
            'splash_theme': self.user_settings.splash_theme,
            'view_preference': self.user_settings.view_preference,
            'language': self.user_settings.language,
            'notification_duration': str(self.user_settings.notification_duration),
            'auto_check_updates': str(self.user_settings.auto_check_updates),
            'enable_logging': str(self.user_settings.enable_logging),
            'log_level': self.user_settings.log_level,
            'download_threads': str(self.user_settings.download_threads),
            'parallel_downloads': str(self.user_settings.parallel_downloads),
            'last_used': self.user_settings.last_used or ''
        }
        
        # Copy system settings
        temp_config['System'] = self.system_settings
        
        # Convert to string
        from io import StringIO
        output = StringIO()
        temp_config.write(output)
        return output.getvalue()
    
    async def get_user_setting(self, key: str, default: Any = None) -> Any:
        """Get a specific user setting"""
        await self._load_settings()
        
        if hasattr(self.user_settings, key):
            return getattr(self.user_settings, key)
            return default
    
    async def set_user_setting(self, key: str, value: Any) -> bool | None:
        """Set a specific user setting"""
        try:
            await self._load_settings()
            
            if hasattr(self.user_settings, key):
                setattr(self.user_settings, key, value)
                await self._save_encoded_settings()
                return True
                return False
        except Exception as e:
            logger.error(f"Error setting user setting {key}: {e}")
            return False
    
    async def get_all_user_settings(self) -> Dict[str, Any]:
        """Get all user settings"""
        await self._load_settings()
        return asdict(self.user_settings)
    
    async def save_user_settings(self, settings: Dict[str, Any]) -> bool:
        """Save multiple user settings"""
        try:
            await self._load_settings()
            
            for key, value in settings.items():
                if hasattr(self.user_settings, key):
                    setattr(self.user_settings, key, value)
            
            await self._save_encoded_settings()
            return True
        except Exception as e:
            logger.error(f"Error saving user settings: {e}")
            return False
    
    async def reset_user_settings(self) -> bool:
        """Reset user settings to defaults"""
        try:
            self.user_settings = UserSettings()
            await self._save_encoded_settings()
            return True
        except Exception as e:
            logger.error(f"Error resetting user settings: {e}")
            return False
    
    async def get_system_setting(self, key: str, default: Any = None) -> Any:
        """Get a specific system setting"""
        await self._load_settings()
        return self.system_settings.get(key, default)
    
    async def get_all_system_settings(self) -> Dict[str, Any]:
        """Get all system settings"""
        await self._load_settings()
        return self.system_settings.copy()
    
    async def get_settings_summary(self) -> Dict[str, Any]:
        """Get a summary of all settings"""
        await self._load_settings()
        
        return {
            'user_settings_count': len(asdict(self.user_settings)),
            'system_settings_count': len(self.system_settings),
            'last_modified': datetime.fromtimestamp(self.encoded_file.stat().st_mtime).isoformat() if self.encoded_file.exists() else None,
            'file_path': str(self.encoded_file),
            'protected': True
        }

# Global settings manager instance
_settings_manager = None

async def get_settings_manager() -> AsyncSettingsManager:
    """Get the global settings manager instance"""
    global _settings_manager
    if _settings_manager is None:
        _settings_manager = AsyncSettingsManager()
    return _settings_manager

# Convenience functions
async def get_user_setting(key: str, default: Any = None) -> Any:
    """Get a user setting"""
    manager = await get_settings_manager()
    return await manager.get_user_setting(key, default)

async def set_user_setting(key: str, value: Any) -> bool:
    """Set a user setting"""
    manager = await get_settings_manager()
    return await manager.set_user_setting(key, value)

async def get_user_settings() -> Dict[str, Any]:
    """Get all user settings"""
    manager = await get_settings_manager()
    return await manager.get_all_user_settings()

async def save_user_settings(settings: Dict[str, Any]) -> bool:
    """Save user settings"""
    manager = await get_settings_manager()
    return await manager.save_user_settings(settings)

async def reset_user_settings() -> bool:
    """Reset user settings"""
    manager = await get_settings_manager()
    return await manager.reset_user_settings()

async def get_system_setting(key: str, default: Any = None) -> Any:
    """Get a system setting"""
    manager = await get_settings_manager()
    return await manager.get_system_setting(key, default)

async def get_all_user_settings() -> Dict[str, Any]:
    """Get all user settings"""
    manager = await get_settings_manager()
    return await manager.get_all_user_settings()

async def get_all_system_settings() -> Dict[str, Any]:
    """Get all system settings"""
    manager = await get_settings_manager()
    return await manager.get_all_system_settings()

async def get_settings_summary() -> Dict[str, Any]:
    """Get settings summary"""
    manager = await get_settings_manager()
    return await manager.get_settings_summary()