"""
Downloads API Routes for ROM Downloader
Handles download-related HTTP endpoints
"""

import os
import logging
from pathlib import Path
from typing import List
from fastapi import APIRouter, HTTPException

from models.common import SuccessResponse
from config.settings_manager import get_settings_manager

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Downloads"])

from pydantic import BaseModel

class CleanupFilesRequest(BaseModel):
    files: List[str]

class MoveFileRequest(BaseModel):
    source: str
    destination: str

@router.post("/cleanup-download-files", response_model=SuccessResponse)
async def cleanup_download_files(request: CleanupFilesRequest):
    """Clean up partial download files and aria2 metadata files"""
    try:
        deleted_files = []
        failed_files = []
        
        # Get the download path from settings
        settings_manager = await get_settings_manager()
        download_path = settings_manager.user_settings.download_path
        
        # Convert to absolute path
        if not os.path.isabs(download_path):
            # If it's a relative path, make it absolute relative to the backend directory
            download_path = os.path.abspath(download_path)
        
        downloads_dir = Path(download_path)
        
        for file_path in request.files:
            try:
                # Convert to Path object for better handling
                path = Path(file_path)
                
                # Security check: ensure file is within downloads directory
                if not path.resolve().is_relative_to(downloads_dir.resolve()):
                    logger.warning(f"Access denied: File path is outside downloads directory: {file_path}")
                    logger.warning(f"Downloads dir: {downloads_dir.resolve()}")
                    logger.warning(f"File path: {path.resolve()}")
                    failed_files.append({"file": file_path, "error": "Access denied: File outside downloads directory"})
                    continue
                
                # Check if path exists
                if path.exists():
                    try:
                        if path.is_file():
                            # Delete file
                            path.unlink()
                            deleted_files.append(file_path)
                            logger.info(f"Successfully deleted file: {file_path}")
                        elif path.is_dir():
                            # Delete directory and all contents
                            import shutil
                            shutil.rmtree(path)
                            deleted_files.append(file_path)
                            logger.info(f"Successfully deleted directory: {file_path}")
                        else:
                            # Handle other file types (symlinks, etc.)
                            path.unlink()
                            deleted_files.append(file_path)
                            logger.info(f"Successfully deleted: {file_path}")
                    except PermissionError as e:
                        error_msg = f"Permission denied: {str(e)}"
                        logger.warning(f"Failed to delete (permission error): {file_path} - {error_msg}")
                        failed_files.append({"file": file_path, "error": error_msg})
                    except OSError as e:
                        error_msg = f"OS error: {str(e)}"
                        logger.warning(f"Failed to delete (OS error): {file_path} - {error_msg}")
                        failed_files.append({"file": file_path, "error": error_msg})
                else:
                    # Don't count as failed if path doesn't exist
                    pass
                    
            except Exception as e:
                error_msg = f"Unexpected error: {str(e)}"
                logger.error(f"Error processing file {file_path}: {error_msg}")
                failed_files.append({"file": file_path, "error": error_msg})
        
        # Prepare response data
        response_data = {
            "deleted": deleted_files,
            "failed": failed_files,
            "total_requested": len(request.files),
            "successfully_deleted": len(deleted_files),
            "failed_to_delete": len(failed_files)
        }
        
        # Cleanup completed
        
        return SuccessResponse(
            success=True,
            data=response_data,
            message=f"Cleanup completed: {len(deleted_files)} files deleted, {len(failed_files)} failed"
        )
        
    except Exception as e:
        logger.error(f"Failed to cleanup download files: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to cleanup download files: {str(e)}")

@router.post("/move-file", response_model=SuccessResponse)
async def move_file(request: MoveFileRequest):
    """Move a file from source to destination"""
    try:
        # Get the download path from settings
        settings_manager = await get_settings_manager()
        download_path = settings_manager.user_settings.download_path
        
        # Convert to absolute path
        if not os.path.isabs(download_path):
            # If it's a relative path, make it absolute relative to the backend directory
            download_path = os.path.abspath(download_path)
        
        downloads_dir = Path(download_path)
        
        # Convert paths to Path objects
        source_path = Path(request.source)
        dest_path = Path(request.destination)
        
        # Security check: ensure both paths are within downloads directory
        if not source_path.resolve().is_relative_to(downloads_dir.resolve()):
            logger.warning(f"Access denied: Source file path is outside downloads directory: {request.source}")
            raise HTTPException(status_code=403, detail="Access denied: Source file outside downloads directory")
        
        if not dest_path.resolve().is_relative_to(downloads_dir.resolve()):
            logger.warning(f"Access denied: Destination file path is outside downloads directory: {request.destination}")
            raise HTTPException(status_code=403, detail="Access denied: Destination file outside downloads directory")
        
        # Check if source file exists
        if not source_path.exists():
            raise HTTPException(status_code=404, detail=f"Source file not found: {request.source}")
        
        # Create destination directory if it doesn't exist
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        
        # Check if destination already exists
        if dest_path.exists():
            # Remove existing file
            dest_path.unlink()
            logger.info(f"Removed existing file at destination: {request.destination}")
        
        # Move the file
        source_path.rename(dest_path)
        
        logger.info(f"Successfully moved file: {request.source} -> {request.destination}")
        
        return SuccessResponse(
            success=True,
            data={
                "source": request.source,
                "destination": request.destination
            },
            message=f"File moved successfully: {request.source} -> {request.destination}"
        )
        
    except HTTPException:
        # Re-raise HTTP exceptions
        raise
    except Exception as e:
        logger.error(f"Failed to move file: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to move file: {str(e)}")
