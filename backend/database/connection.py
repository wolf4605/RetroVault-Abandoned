"""
Async Database Connection Manager for ROM Downloader
Handles SQLite database connections asynchronously
"""

import aiosqlite
import logging
from pathlib import Path
from typing import Optional
from contextlib import asynccontextmanager

logger = logging.getLogger(__name__)

class DatabaseManager:
    """Manages async database connections"""
    
    def __init__(self, db_path: str):
        """
        Initialize database manager
        
        Args:
            db_path (str): Path to SQLite database file
        """
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
    
    @asynccontextmanager
    async def get_connection(self):
        """
        Get async database connection
        
        Yields:
            aiosqlite.Connection: Database connection
        """
        async with aiosqlite.connect(self.db_path) as conn:
            # Enable foreign keys
            await conn.execute("PRAGMA foreign_keys = ON")
            # Set row factory to return dictionaries
            conn.row_factory = aiosqlite.Row
            yield conn
    
    async def execute(self, query: str, params: tuple = ()) -> aiosqlite.Cursor:
        """
        Execute a query
        
        Args:
            query (str): SQL query
            params (tuple): Query parameters
            
        Returns:
            aiosqlite.Cursor: Query result cursor
        """
        async with self.get_connection() as conn:
            cursor = await conn.execute(query, params)
            await conn.commit()
            return cursor
    
    async def execute_many(self, query: str, params_list: list) -> aiosqlite.Cursor:
        """
        Execute a query with multiple parameter sets
        
        Args:
            query (str): SQL query
            params_list (list): List of parameter tuples
            
        Returns:
            aiosqlite.Cursor: Query result cursor
        """
        async with self.get_connection() as conn:
            cursor = await conn.executemany(query, params_list)
            await conn.commit()
            return cursor
    
    async def fetch_one(self, query: str, params: tuple = ()) -> Optional[dict]:
        """
        Fetch a single row
        
        Args:
            query (str): SQL query
            params (tuple): Query parameters
            
        Returns:
            Optional[dict]: Row data or None
        """
        async with self.get_connection() as conn:
            cursor = await conn.execute(query, params)
            row = await cursor.fetchone()
            return dict(row) if row else None
    
    async def fetch_all(self, query: str, params: tuple = ()) -> list:
        """
        Fetch all rows
        
        Args:
            query (str): SQL query
            params (tuple): Query parameters
            
        Returns:
            list: List of row dictionaries
        """
        async with self.get_connection() as conn:
            cursor = await conn.execute(query, params)
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]
    
    async def table_exists(self, table_name: str) -> bool:
        """
        Check if a table exists
        
        Args:
            table_name (str): Name of the table
            
        Returns:
            bool: True if table exists, False otherwise
        """
        query = """
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name=?
        """
        result = await self.fetch_one(query, (table_name,))
        return result is not None
    
    async def get_table_info(self, table_name: str) -> list:
        """
        Get table schema information
        
        Args:
            table_name (str): Name of the table
            
        Returns:
            list: List of column information
        """
        query = "PRAGMA table_info(?)"
        return await self.fetch_all(query, (table_name,))
    
    async def get_table_count(self, table_name: str) -> int:
        """
        Get row count for a table
        
        Args:
            table_name (str): Name of the table
            
        Returns:
            int: Number of rows in the table
        """
        query = f"SELECT COUNT(*) as count FROM {table_name}"
        result = await self.fetch_one(query)
        return result['count'] if result else 0
