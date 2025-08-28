#!/usr/bin/env python3
"""
RetroVault Backend Entry Point
Handles path management for both development and packaged environments
"""

import os
import sys
import argparse
import asyncio
import logging
from pathlib import Path
import platform

# -------- Path handling --------
if getattr(sys, 'frozen', False):
    # Running as EXE (PyInstaller)
    BASE_DIR = sys._MEIPASS
    BACKEND_DIR = BASE_DIR
else:
    # Running as script
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    BACKEND_DIR = BASE_DIR

def get_user_data_dir(appname="RetroVault"):
    """Return OS-specific user-writable directory."""
    if platform.system() == "Windows":
        return Path(os.getenv("APPDATA")) / appname
    elif platform.system() == "Darwin":
        return Path.home() / "Library" / "Application Support" / appname
    else:  # Linux
        return Path.home() / ".config" / appname

# -------- Arg parsing --------
parser = argparse.ArgumentParser(description="RetroVault Backend Server")
parser.add_argument("--data-dir", default=None, help="Custom data directory")
parser.add_argument("--port", type=int, default=8000, help="Server port")
parser.add_argument("--host", default="0.0.0.0", help="Server host")
parser.add_argument("--log-level", default="info", help="Log level")
args = parser.parse_args()

# Set up directories
DATA_DIR = Path(args.data_dir) if args.data_dir else get_user_data_dir()
DATA_DIR.mkdir(parents=True, exist_ok=True)

# Create subdirectories
LOGS_DIR = DATA_DIR / "logs"
LOGS_DIR.mkdir(exist_ok=True)

DB_DIR = DATA_DIR / "database"
DB_DIR.mkdir(exist_ok=True)

DOWNLOADS_DIR = DATA_DIR / "downloads"
DOWNLOADS_DIR.mkdir(exist_ok=True)

# Set environment variables for the backend
os.environ['RETROVAULT_DATA_DIR'] = str(DATA_DIR)
os.environ['RETROVAULT_LOGS_DIR'] = str(LOGS_DIR)
os.environ['RETROVAULT_DB_DIR'] = str(DB_DIR)
os.environ['RETROVAULT_DOWNLOADS_DIR'] = str(DOWNLOADS_DIR)

# Configure logging
log_file = LOGS_DIR / "backend.log"
logging.basicConfig(
    level=getattr(logging, args.log_level.upper()),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler(log_file)
    ]
)

logger = logging.getLogger(__name__)

async def main():
    """Main startup function"""
    try:
        logger.info("Starting RetroVault Backend...")
        logger.info(f"Base dir (read-only assets): {BASE_DIR}")
        logger.info(f"Backend dir: {BACKEND_DIR}")
        logger.info(f"User data dir (writable): {DATA_DIR}")
        logger.info(f"Logs dir: {LOGS_DIR}")
        logger.info(f"Database dir: {DB_DIR}")
        logger.info(f"Downloads dir: {DOWNLOADS_DIR}")
        
        # Add backend directory to Python path
        if BACKEND_DIR not in sys.path:
            sys.path.insert(0, str(BACKEND_DIR))
        
        # Import and run the FastAPI app
        from main import app
        import uvicorn
        
        logger.info(f"Starting server on {args.host}:{args.port}")
        logger.info(f"API Documentation: http://localhost:{args.port}/api/docs")
        logger.info(f"ReDoc Documentation: http://localhost:{args.port}/api/redoc")
        
        # Start the server
        config = uvicorn.Config(
            app=app,
            host=args.host,
            port=args.port,
            reload=False,  # Disable reload in packaged mode
            log_level=args.log_level,
            access_log=True
        )
        
        server = uvicorn.Server(config)
        await server.serve()
        
    except KeyboardInterrupt:
        logger.info("Received interrupt signal, shutting down...")
    except Exception as e:
        logger.error(f"Error starting backend: {e}")
        sys.exit(1)

if __name__ == "__main__":
    # Run the async main function
    asyncio.run(main())

