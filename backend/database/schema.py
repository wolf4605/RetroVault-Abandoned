"""
Database Schema Manager for ROM Downloader
Handles database initialization and schema management
"""

import logging

from typing import List

logger = logging.getLogger(__name__)

class SchemaManager:
    """Manages database schema and initialization"""
    
    @staticmethod
    def get_schema_sql() -> List[str]:
        """
        Get the complete database schema SQL statements
        
        Returns:
            List[str]: List of SQL schema statements
        """
        return [
            """
            CREATE TABLE IF NOT EXISTS roms (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                regions TEXT,  -- JSON array of regions (e.g., ["USA", "Europe", "Japan"])
                languages TEXT,  -- JSON array of languages (e.g., ["En", "Fr", "De", "Es"])
                size TEXT,
                year TEXT,
                platform TEXT,
                date_uploaded TEXT,
                image_url TEXT,
                url TEXT,
                is_favorited INTEGER DEFAULT 0
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_roms_platform ON roms(platform)",
            "CREATE INDEX IF NOT EXISTS idx_roms_name ON roms(name)",
            "CREATE INDEX IF NOT EXISTS idx_roms_year ON roms(year)",
            "CREATE INDEX IF NOT EXISTS idx_roms_is_favorited ON roms(is_favorited)",
            "CREATE INDEX IF NOT EXISTS idx_roms_regions ON roms(regions)",
            "CREATE INDEX IF NOT EXISTS idx_roms_languages ON roms(languages)"
        ]
    
    @staticmethod
    def get_migration_sql() -> List[str]:
        """
        Get database migration SQL statements
        
        Returns:
            List[str]: List of migration SQL statements
        """
        return [
            # Migration 1: Add missing indexes
            "CREATE INDEX IF NOT EXISTS idx_roms_regions ON roms(regions)",
            "CREATE INDEX IF NOT EXISTS idx_roms_languages ON roms(languages)",
            
            # Migration 2: Ensure is_favorited has default value
            "UPDATE roms SET is_favorited = 0 WHERE is_favorited IS NULL"
        ]
    
    @staticmethod
    async def initialize_database(db_manager) -> bool:
        """
        Initialize the database with schema
        
        Args:
            db_manager: Database manager instance
            
        Returns:
            bool: True if successful, False otherwise
        """
        try:
            # Create tables and indexes
            schema_statements = SchemaManager.get_schema_sql()
            for statement in schema_statements:
                await db_manager.execute(statement)
            
            # Run migrations
            migrations = SchemaManager.get_migration_sql()
            for migration in migrations:
                await db_manager.execute(migration)
            
            logger.info("Database schema initialized successfully")
            return True
            
        except Exception as e:
            logger.error(f"Error initializing database schema: {e}")
            return False
    
    @staticmethod
    async def check_schema_version(db_manager) -> int:
        """
        Check current schema version
        
        Args:
            db_manager: Database manager instance
            
        Returns:
            int: Schema version number
        """
        try:
            # Check if version table exists
            version_exists = await db_manager.table_exists("schema_version")
            
            if not version_exists:
                # Create version table
                await db_manager.execute("""
                    CREATE TABLE schema_version (
                        version INTEGER PRIMARY KEY,
                        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                """)
                # Set initial version
                await db_manager.execute("INSERT INTO schema_version (version) VALUES (1)")
                return 1
            
            # Get current version
            result = await db_manager.fetch_one("SELECT MAX(version) as version FROM schema_version")
            return result['version'] if result else 0
            
        except Exception as e:
            logger.error(f"Error checking schema version: {e}")
            return 0
    
    @staticmethod
    async def update_schema_version(db_manager, version: int) -> bool:
        """
        Update schema version
        
        Args:
            db_manager: Database manager instance
            version (int): New version number
            
        Returns:
            bool: True if successful, False otherwise
        """
        try:
            await db_manager.execute(
                "INSERT INTO schema_version (version) VALUES (?)",
                (version,)
            )
            logger.info(f"Schema version updated to {version}")
            return True
            
        except Exception as e:
            logger.error(f"Error updating schema version: {e}")
            return False
