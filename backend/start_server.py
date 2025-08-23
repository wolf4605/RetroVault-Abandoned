#!/usr/bin/env python3
"""
Startup script for ROM Downloader Backend
Handles initialization and startup of the async FastAPI server
"""

import os
import sys
import asyncio
import logging
from pathlib import Path


# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler('../logs/backend.log')
    ]
)

logger = logging.getLogger(__name__)

async def main():
    """Main startup function"""
    try:
        # Ensure logs directory exists
        logs_dir = Path('../logs')
        logs_dir.mkdir(exist_ok=True)
        
        # Ensure data directory exists
        data_dir = Path('../data')
        data_dir.mkdir(exist_ok=True)
        
        backend_dir = Path(__file__).parent
        
        logger.info("Starting ROM Downloader Backend...")
        logger.info(f"Backend directory: {backend_dir}")
        logger.info(f"Data directory: {data_dir}")
        
        # Import and run the FastAPI app
        from main import app
        import uvicorn
        
        # Get port from environment or use default
        port = int(os.environ.get('PORT', 8000))
        host = os.environ.get('HOST', '0.0.0.0')
        
        logger.info(f"Starting server on {host}:{port}")
        logger.info(f"API Documentation: http://localhost:{port}/api/docs")
        logger.info(f"ReDoc Documentation: http://localhost:{port}/api/redoc")
        
        # Start the server
        config = uvicorn.Config(
            app=app,
            host=host,
            port=port,
            reload=True,
            log_level="info",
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
