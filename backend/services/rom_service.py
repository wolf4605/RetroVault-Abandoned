"""
Async ROM Service for ROM Downloader
Handles all ROM-related database operations
"""

import json
import logging
import random
from typing import List, Optional, Dict, Any

from models.rom import ROM, ROMCreate, ROMUpdate, ROMSearch
from database.connection import DatabaseManager

logger = logging.getLogger(__name__)

class ROMService:
    """Service for ROM operations"""
    
    def __init__(self, db_manager: DatabaseManager):
        """
        Initialize ROM service
        
        Args:
            db_manager (DatabaseManager): Database manager instance
        """
        self.db = db_manager
    
    def _serialize_json_field(self, data: List[str]) -> str:
        """Serialize list to JSON string"""
        return json.dumps(data) if data else "[]"
    
    def _deserialize_json_field(self, data: str) -> List[str]:
        """Deserialize JSON string to list"""
        try:
            return json.loads(data) if data else []
        except (json.JSONDecodeError, TypeError):
            return []
    
    def _rom_dict_to_model(self, rom_dict: Dict[str, Any]) -> ROM:
        """Convert database row to ROM model"""
        return ROM(
            id=rom_dict['id'],
            name=rom_dict['name'],
            regions=self._deserialize_json_field(rom_dict['regions']),
            languages=self._deserialize_json_field(rom_dict['languages']),
            size=rom_dict['size'] or "",
            year=rom_dict['year'] or "",
            platform=rom_dict['platform'] or "",
            date_uploaded=rom_dict['date_uploaded'] or "",
            image_url=rom_dict['image_url'] or "",
            url=rom_dict['url'] or "",
            is_favorited=bool(rom_dict['is_favorited'])
        )
    
    async def create_rom(self, rom_data: ROMCreate) -> Optional[ROM]:
        """
        Create a new ROM
        
        Args:
            rom_data (ROMCreate): ROM data to create
            
        Returns:
            Optional[ROM]: Created ROM or None if failed
        """
        try:
            query = """
            INSERT INTO roms (
                id, name, regions, languages, size, year, platform,
                date_uploaded, image_url, url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """
            
            params = (
                rom_data.id,
                rom_data.name,
                self._serialize_json_field(rom_data.regions),
                self._serialize_json_field(rom_data.languages),
                rom_data.size,
                rom_data.year,
                rom_data.platform,
                rom_data.date_uploaded,
                rom_data.image_url,
                rom_data.url
            )
            
            await self.db.execute(query, params)
            
            # Return the created ROM
            return await self.get_rom_by_id(rom_data.id)
            
        except Exception as e:
            logger.error(f"Error creating ROM: {e}")
            return None
    
    async def create_roms_batch(self, roms_data: list[ROMCreate]) -> int:
        """
        Create multiple ROMs in a single batch operation
        
        Args:
            roms_data (list[ROMCreate]): List of ROM data to create
            
        Returns:
            int: Number of ROMs successfully created
        """
        if not roms_data:
            return 0
            
        try:
            # Prepare batch insert query
            query = """
            INSERT OR IGNORE INTO roms (
                id, name, regions, languages, size, year, platform,
                date_uploaded, image_url, url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """
            
            # Prepare parameters for batch insert
            params_list = []
            for rom_data in roms_data:
                params = (
                    rom_data.id,
                    rom_data.name,
                    self._serialize_json_field(rom_data.regions),
                    self._serialize_json_field(rom_data.languages),
                    rom_data.size,
                    rom_data.year,
                    rom_data.platform,
                    rom_data.date_uploaded,
                    rom_data.image_url,
                    rom_data.url
                )
                params_list.append(params)
            
            # Execute batch insert
            cursor = await self.db.execute_many(query, params_list)
            
            # Return number of rows affected (new ROMs created)
            return cursor.rowcount
            
        except Exception as e:
            logger.error(f"Error creating ROMs batch: {e}")
            return 0
    
    async def get_rom_by_id(self, rom_id: str) -> Optional[ROM]:
        """
        Get ROM by ID
        
        Args:
            rom_id (str): ROM ID
            
        Returns:
            Optional[ROM]: ROM data or None if not found
        """
        try:
            query = "SELECT * FROM roms WHERE id = ?"
            rom_dict = await self.db.fetch_one(query, (rom_id,))
            
            if rom_dict:
                return self._rom_dict_to_model(rom_dict)
            return None
            
        except Exception as e:
            logger.error(f"Error getting ROM by ID {rom_id}: {e}")
            return None
    
    async def update_rom(self, rom_id: str, rom_data: ROMUpdate) -> Optional[ROM]:
        """
        Update ROM data
        
        Args:
            rom_id (str): ROM ID
            rom_data (ROMUpdate): ROM data to update
            
        Returns:
            Optional[ROM]: Updated ROM or None if failed
        """
        try:
            # Build dynamic update query
            update_fields = []
            params = []
            
            if rom_data.name is not None:
                update_fields.append("name = ?")
                params.append(rom_data.name)
            
            if rom_data.regions is not None:
                update_fields.append("regions = ?")
                params.append(self._serialize_json_field(rom_data.regions))
            
            if rom_data.languages is not None:
                update_fields.append("languages = ?")
                params.append(self._serialize_json_field(rom_data.languages))
            
            if rom_data.size is not None:
                update_fields.append("size = ?")
                params.append(rom_data.size)
            
            if rom_data.year is not None:
                update_fields.append("year = ?")
                params.append(rom_data.year)
            
            if rom_data.platform is not None:
                update_fields.append("platform = ?")
                params.append(rom_data.platform)
            
            if rom_data.date_uploaded is not None:
                update_fields.append("date_uploaded = ?")
                params.append(rom_data.date_uploaded)
            
            if rom_data.image_url is not None:
                update_fields.append("image_url = ?")
                params.append(rom_data.image_url)
            
            if rom_data.url is not None:
                update_fields.append("url = ?")
                params.append(rom_data.url)
            

            
            if rom_data.is_favorited is not None:
                update_fields.append("is_favorited = ?")
                params.append(1 if rom_data.is_favorited else 0)
            
            if not update_fields:
                return await self.get_rom_by_id(rom_id)
            
            query = f"UPDATE roms SET {', '.join(update_fields)} WHERE id = ?"
            params.append(rom_id)
            
            await self.db.execute(query, tuple(params))
            
            return await self.get_rom_by_id(rom_id)
            
        except Exception as e:
            logger.error(f"Error updating ROM {rom_id}: {e}")
            return None
    
    async def delete_rom(self, rom_id: str) -> bool:
        """
        Delete ROM by ID
        
        Args:
            rom_id (str): ROM ID
            
        Returns:
            bool: True if successful, False otherwise
        """
        try:
            query = "DELETE FROM roms WHERE id = ?"
            await self.db.execute(query, (rom_id,))
            return True
            
        except Exception as e:
            logger.error(f"Error deleting ROM {rom_id}: {e}")
            return False
    
    async def search_roms(self, search_params: ROMSearch) -> List[ROM]:
        """
        Search ROMs with filters
        
        Args:
            search_params (ROMSearch): Search parameters
            
        Returns:
            List[ROM]: List of matching ROMs
        """
        try:
            conditions = []
            params = []
            
            # Text search
            if search_params.query:
                conditions.append("(name LIKE ? OR platform LIKE ?)")
                search_term = f"%{search_params.query}%"
                params.extend([search_term, search_term])
            
            # Platform filter
            if search_params.platform:
                conditions.append("platform = ?")
                params.append(search_params.platform)
            
            # Region filter
            if search_params.region:
                conditions.append("regions LIKE ?")
                params.append(f"%{search_params.region}%")
            
            # Language filter
            if search_params.language:
                conditions.append("languages LIKE ?")
                params.append(f"%{search_params.language}%")
            
            # Year filter
            if search_params.year:
                conditions.append("year = ?")
                params.append(search_params.year)
            
            # Build query
            query = "SELECT * FROM roms"
            if conditions:
                query += " WHERE " + " AND ".join(conditions)
            
            # Use RANDOM() for shuffling instead of ORDER BY name ASC
            query += " ORDER BY RANDOM()"
            
            # Only apply LIMIT if it's a reasonable number (not the large default we set)
            if search_params.limit and search_params.limit < 1000000:
                query += f" LIMIT {search_params.limit} OFFSET {search_params.offset}"
            else:
                # If no limit or very large limit, just apply offset
                if search_params.offset > 0:
                    query += f" OFFSET {search_params.offset}"
            
            rom_dicts = await self.db.fetch_all(query, tuple(params))
            roms = [self._rom_dict_to_model(rom_dict) for rom_dict in rom_dicts]
            
            # Additional shuffle in Python for extra randomization
            random.shuffle(roms)
            
            return roms
            
        except Exception as e:
            logger.error(f"Error searching ROMs: {e}")
            return []
    
    async def get_roms_by_platform(self, platform: str, limit: int = 50, offset: int = 0) -> List[ROM]:
        """
        Get ROMs by platform
        
        Args:
            platform (str): Platform name
            limit (int): Maximum number of results
            offset (int): Offset for pagination
            
        Returns:
            List[ROM]: List of ROMs for the platform
        """
        try:
            query = """
            SELECT * FROM roms 
            WHERE platform = ? 
            ORDER BY name ASC 
            LIMIT ? OFFSET ?
            """
            
            rom_dicts = await self.db.fetch_all(query, (platform, limit, offset))
            return [self._rom_dict_to_model(rom_dict) for rom_dict in rom_dicts]
            
        except Exception as e:
            logger.error(f"Error getting ROMs by platform {platform}: {e}")
            return []
    
    async def get_favorited_roms(self, limit: int = 50, offset: int = 0) -> List[ROM]:
        """
        Get favorited ROMs
        
        Args:
            limit (int): Maximum number of results
            offset (int): Offset for pagination
            
        Returns:
            List[ROM]: List of favorited ROMs
        """
        try:
            query = """
            SELECT * FROM roms 
            WHERE is_favorited = 1 
            ORDER BY name ASC 
            LIMIT ? OFFSET ?
            """
            
            rom_dicts = await self.db.fetch_all(query, (limit, offset))
            return [self._rom_dict_to_model(rom_dict) for rom_dict in rom_dicts]
            
        except Exception as e:
            logger.error(f"Error getting favorited ROMs: {e}")
            return []
    
    async def toggle_favorite(self, rom_id: str) -> Optional[ROM]:
        """
        Toggle ROM favorite status
        
        Args:
            rom_id (str): ROM ID
            
        Returns:
            Optional[ROM]: Updated ROM or None if failed
        """
        try:
            # Get current ROM
            rom = await self.get_rom_by_id(rom_id)
            if not rom:
                return None
            
            # Toggle favorite status
            new_favorite_status = not rom.is_favorited
            
            update_data = ROMUpdate(is_favorited=new_favorite_status)
            return await self.update_rom(rom_id, update_data)
            
        except Exception as e:
            logger.error(f"Error toggling favorite for ROM {rom_id}: {e}")
            return None
    
    async def get_rom_count(self, platform: Optional[str] = None) -> int:
        """
        Get total ROM count
        
        Args:
            platform (Optional[str]): Filter by platform
            
        Returns:
            int: Total count
        """
        try:
            if platform:
                query = "SELECT COUNT(*) as count FROM roms WHERE platform = ?"
                result = await self.db.fetch_one(query, (platform,))
            else:
                query = "SELECT COUNT(*) as count FROM roms"
                result = await self.db.fetch_one(query)
            
            return result['count'] if result else 0
            
        except Exception as e:
            logger.error(f"Error getting ROM count: {e}")
            return 0
    
    async def get_platform_statistics(self) -> Dict[str, int]:
        """
        Get ROM count by platform
        
        Returns:
            Dict[str, int]: Platform statistics
        """
        try:
            query = """
            SELECT platform, COUNT(*) as count 
            FROM roms 
            GROUP BY platform 
            ORDER BY count DESC
            """
            
            results = await self.db.fetch_all(query)
            return {row['platform']: row['count'] for row in results}
            
        except Exception as e:
            logger.error(f"Error getting platform statistics: {e}")
            return {}
    
    async def get_region_statistics(self) -> Dict[str, int]:
        """
        Get ROM count by region
        
        Returns:
            Dict[str, int]: Region statistics
        """
        try:
            # This is a simplified version - in a real implementation,
            # you might want to parse the JSON regions field
            query = """
            SELECT regions, COUNT(*) as count 
            FROM roms 
            WHERE regions IS NOT NULL AND regions != '[]'
            GROUP BY regions 
            ORDER BY count DESC
            """
            
            results = await self.db.fetch_all(query)
            stats = {}
            
            for row in results:
                regions = self._deserialize_json_field(row['regions'])
                for region in regions:
                    stats[region] = stats.get(region, 0) + row['count']
            
            return dict(sorted(stats.items(), key=lambda x: x[1], reverse=True))
            
        except Exception as e:
            logger.error(f"Error getting region statistics: {e}")
            return {}

    async def get_recent_roms(self, limit: int = 100) -> List[ROM]:
        """Get the most recently created ROMs from the database"""
        try:
            query = """
                SELECT * FROM roms 
                ORDER BY id DESC 
                LIMIT ?
            """
            
            result = await self.db.fetch_all(query, (limit,))
            roms = []
            
            for row in result:
                rom = self._rom_dict_to_model(row)
                if rom:
                    roms.append(rom)
            
            return roms
            
        except Exception as e:
            logger.error(f"Error getting recent ROMs: {e}")
            return []
