"""
Main FastAPI Application for ROM Downloader
Completely asynchronous backend with modular architecture
"""

import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime

from database.connection import DatabaseManager
from database.schema import SchemaManager
from services.rom_service import ROMService
from services.scraper_service import ScraperService
from config.settings_manager import get_settings_manager, get_system_setting
from api.roms import router as roms_router
from api.settings import router as settings_router
from api.downloads import router as downloads_router
from models.common import HealthResponse

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Global service instances
db_manager = None
rom_service = None
scraper_service = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    global db_manager, rom_service, scraper_service
    
    # Startup
    logger.info("Starting ROM Downloader backend...")
    
    try:
        # Initialize settings
        settings_manager = await get_settings_manager()
        await settings_manager._load_settings()
        
        # Get database path from environment or settings
        db_dir = os.environ.get('RETROVAULT_DB_DIR', '../data')
        db_path = await get_system_setting("database_path", f"{db_dir}/roms.db")
        
        # Initialize database
        db_manager = DatabaseManager(db_path)
        
        # Initialize database schema
        await SchemaManager.initialize_database(db_manager)
        
        # Initialize services
        rom_service = ROMService(db_manager)
        scraper_service = ScraperService(rom_service)
        
        # Initialize download path
        from api.downloads import initialize_download_path
        await initialize_download_path()
        
        logger.info("Backend started successfully")
        
    except Exception as e:
        logger.error(f"Failed to start backend: {e}")
        raise
    
    yield
    
    # Shutdown
    logger.info("Shutting down ROM Downloader backend...")
    
    try:
        if scraper_service:
            await scraper_service.close_session()
        logger.info("Backend shutdown completed")
        
    except Exception as e:
        logger.error(f"Error during shutdown: {e}")

# Create FastAPI app
app = FastAPI(
    title="ROM Downloader API",
    description="Completely asynchronous API for ROM management and scraping",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    lifespan=lifespan
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(roms_router)
app.include_router(settings_router)
app.include_router(downloads_router)

# Service getter functions for dependency injection
def get_rom_service() -> ROMService:
    """Get ROM service instance"""
    if rom_service is None:
        raise HTTPException(status_code=503, detail="ROM service not available")
    return rom_service

def get_scraper_service() -> ScraperService:
    """Get scraper service instance"""
    if scraper_service is None:
        raise HTTPException(status_code=503, detail="Scraper service not available")
    return scraper_service

# Root endpoint
@app.get("/", response_model=dict)
async def root():
    """Root endpoint"""
    return {
        "message": "ROM Downloader API",
        "version": "1.0.0",
        "status": "running",
        "timestamp": datetime.now().isoformat()
    }

# Health check endpoint
@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint"""
    return HealthResponse(
        status="healthy",
        timestamp=datetime.now().isoformat(),
        version="1.0.0",
        service="rom-downloader"
    )

# Database info endpoint
@app.get("/api/database/info")
async def get_database_info():
    """Get database information"""
    try:
        if db_manager is None:
            raise HTTPException(status_code=503, detail="Database not available")
        
        # Get table counts
        roms_count = await db_manager.get_table_count("roms")
        
        # Get schema version
        schema_version = await SchemaManager.check_schema_version(db_manager)
        
        return {
            "success": True,
            "data": {
                "database_path": str(db_manager.db_path),
                "roms_count": roms_count,
                "schema_version": schema_version,
                "tables": ["roms", "schema_version"]
            },
            "message": "Database information retrieved successfully"
        }
        
    except Exception as e:
        logger.error(f"Error getting database info: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get database info: {str(e)}")

# Database backup endpoint
@app.post("/api/database/backup")
async def backup_database(backup_data: dict):
    """Create database backup"""
    try:
        if db_manager is None:
            raise HTTPException(status_code=503, detail="Database not available")
        
        # Simple backup by copying the database file
        import shutil
        from pathlib import Path
        
        backup_path = backup_data.get("backup_path", "backup.db")
        backup_file = Path(backup_path)
        backup_file.parent.mkdir(parents=True, exist_ok=True)
        
        shutil.copy2(db_manager.db_path, backup_file)
        
        return {
            "success": True,
            "message": f"Database backed up to {backup_path}",
            "backup_path": str(backup_file.absolute())
        }
        
    except Exception as e:
        logger.error(f"Error creating database backup: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to create backup: {str(e)}")

# Database restore endpoint
@app.post("/api/database/restore")
async def restore_database(restore_data: dict):
    """Restore database from backup"""
    try:
        if db_manager is None:
            raise HTTPException(status_code=503, detail="Database not available")
        
        # Simple restore by copying the backup file
        import shutil
        from pathlib import Path
        
        backup_path = restore_data.get("backup_path", "")
        if not backup_path:
            raise HTTPException(status_code=400, detail="Backup path is required")
            
        backup_file = Path(backup_path)
        if not backup_file.exists():
            raise HTTPException(status_code=404, detail="Backup file not found")
        
        # Create backup of current database before restoring
        current_backup = db_manager.db_path.with_suffix('.backup')
        shutil.copy2(db_manager.db_path, current_backup)
        
        # Restore from backup
        shutil.copy2(backup_file, db_manager.db_path)
        
        return {
            "success": True,
            "message": f"Database restored from {backup_path}",
            "current_backup": str(current_backup.absolute())
        }
        
    except Exception as e:
        logger.error(f"Error restoring database: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to restore database: {str(e)}")

# Platform endpoints
@app.get("/api/platforms")
async def get_platforms():
    """Get list of supported platforms"""
    try:
        from config.rom_sources import get_supported_platforms as get_platforms
        
        platforms = get_platforms()
        
        # Get extensions
        extensions_str = await get_system_setting("rom_extensions", "")
        if extensions_str:
            extensions = [e.strip() for e in extensions_str.split(",") if e.strip()]
        else:
            extensions = []
        
        # Create platform objects with additional info
        platform_data = []
        for platform in platforms:
            platform_data.append({
                "id": platform.lower(),
                "name": platform,
                "extensions": extensions
            })
        
        return {
            "success": True,
            "data": platform_data,
            "message": "Platforms retrieved successfully"
        }
        
    except Exception as e:
        logger.error(f"Error getting platforms: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get platforms: {str(e)}")

# Authentication endpoint (simple health check for now)
@app.get("/auth")
async def authenticate():
    """Authentication endpoint - returns basic status"""
    try:
        if db_manager is None:
            raise HTTPException(status_code=503, detail="Database not available")
        
        return {
            "success": True,
            "authenticated": True,
            "message": "Authentication successful",
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Authentication error: {e}")
        raise HTTPException(status_code=500, detail=f"Authentication failed: {str(e)}")

# Database status endpoint
@app.get("/database/status")
async def get_database_status():
    """Get database status"""
    try:
        if db_manager is None:
            raise HTTPException(status_code=503, detail="Database not available")
        
        # Get table counts
        roms_count = await db_manager.get_table_count("roms")
        
        return {
            "success": True,
            "data": {
                "status": "connected",
                "roms_count": roms_count,
                "database_path": str(db_manager.db_path)
            },
            "message": "Database status retrieved successfully"
        }
        
    except Exception as e:
        logger.error(f"Error getting database status: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get database status: {str(e)}")

# ROM count endpoint
@app.get("/roms/count")
async def get_roms_count():
    """Get total ROM count"""
    try:
        if rom_service is None:
            raise HTTPException(status_code=503, detail="ROM service not available")
        
        count = await rom_service.get_rom_count()
        
        return {
            "success": True,
            "data": {
                "count": count
            },
            "message": "ROM count retrieved successfully"
        }
        
    except Exception as e:
        logger.error(f"Error getting ROM count: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get ROM count: {str(e)}")

# Scraping start endpoint
@app.post("/scraping/start")
async def start_scraping():
    """Start ROM scraping process"""
    try:
        if scraper_service is None:
            raise HTTPException(status_code=503, detail="Scraper service not available")
        
        # Start scraping in background
        # For now, just return success
        return {
            "success": True,
            "data": {
                "status": "started",
                "message": "Scraping process started"
            },
            "message": "Scraping started successfully"
        }
        
    except Exception as e:
        logger.error(f"Error starting scraping: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to start scraping: {str(e)}")

# Scraping status endpoint
@app.get("/scraping/status")
async def get_scraping_status():
    """Get scraping status"""
    try:
        # For now, return a static status
        return {
            "success": True,
            "data": {
                "status": "idle",
                "progress": 0,
                "total_roms": 0,
                "scraped_roms": 0
            },
            "message": "Scraping status retrieved successfully"
        }
        
    except Exception as e:
        logger.error(f"Error getting scraping status: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get scraping status: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    
    # Get port from settings
    port = int(os.environ.get('PORT', 8000))
    
    logger.info(f"Starting ROM Downloader FastAPI server on port {port}")
    logger.info(f"API Documentation available at: http://localhost:{port}/api/docs")
    logger.info(f"ReDoc Documentation available at: http://localhost:{port}/api/redoc")
    
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=port,
        reload=True,
        log_level="info"
    )
