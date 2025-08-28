"""
Downloads API Routes for ROM Downloader
Handles download-related HTTP endpoints
"""

import os
import sys
import logging
from pathlib import Path
from typing import List
from fastapi import APIRouter, HTTPException

from models.common import SuccessResponse
from config.settings_manager import get_settings_manager
from pydantic import BaseModel
logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Downloads"])

# Global variable to store the current download path
_current_download_path = None

# Initialize the global download path when the module is imported
async def initialize_download_path():
    """Initialize the global download path from settings"""
    global _current_download_path
    try:
        settings_manager = await get_settings_manager()
        _current_download_path = settings_manager.user_settings.download_path
        logger.info(f"Initialized global download path: {_current_download_path}")
    except Exception as e:
        logger.warning(f"Failed to initialize global download path: {e}")
        _current_download_path = None

def resolve_download_path(download_path: str) -> Path:
    """Resolve download path using the provided download_path parameter"""
    # Always use the download_path parameter (from settings) instead of environment variable
    # This ensures consistency between backend and aria2
    logger.info(f"Using download path from settings: {download_path}")
    
    # Check if we're running as a packaged executable
    try:
        if getattr(sys, 'frozen', False):
            # Running as EXE (PyInstaller) - use current working directory
            logger.info("Running as packaged executable, using current working directory")
            if os.path.isabs(download_path):
                resolved_path = Path(download_path).resolve()
            else:
                # For relative paths, use current working directory
                resolved_path = Path.cwd() / download_path
                resolved_path = resolved_path.resolve()
        else:
            # Running as script - use original logic
            logger.info("Running as script, using original path resolution")
            if not os.path.isabs(download_path):
                # If it's a relative path, make it absolute relative to the app root directory
                # This matches the logic used by aria2 in main.js
                app_root = Path(__file__).parent.parent.parent  # Go up to app root
                resolved_path = app_root / download_path
                resolved_path = resolved_path.resolve()
            else:
                # If it's already absolute, ensure it's resolved
                resolved_path = Path(download_path).resolve()
    except Exception as e:
        logger.warning(f"Error detecting executable status, using fallback: {e}")
        # Fallback to absolute path resolution
        resolved_path = Path(download_path).resolve()
    
    logger.info(f"Resolved download path: {download_path} -> {resolved_path}")
    return resolved_path
    
        # Check if we're running as a packaged executable
    try:
        if getattr(sys, 'frozen', False):
            # Running as EXE (PyInstaller) - use current working directory
            logger.info("Running as packaged executable, using current working directory")
            if os.path.isabs(download_path):
                resolved_path = Path(download_path).resolve()
            else:
                # For relative paths, use current working directory
                resolved_path = Path.cwd() / download_path
                resolved_path = resolved_path.resolve()
        else:
            # Running as script - use original logic
            logger.info("Running as script, using original path resolution")
            if not os.path.isabs(download_path):
                # If it's a relative path, make it absolute relative to the app root directory
                # This matches the logic used by aria2 in main.js
                app_root = Path(__file__).parent.parent.parent  # Go up to app root
                resolved_path = app_root / download_path
                resolved_path = resolved_path.resolve()
            else:
                # If it's already absolute, ensure it's resolved
                resolved_path = Path(download_path).resolve()
    except Exception as e:
        logger.warning(f"Error detecting executable status, using fallback: {e}")
        # Fallback to absolute path resolution
        resolved_path = Path(download_path).resolve()
    
    logger.info(f"Resolved download path: {download_path} -> {resolved_path}")
    return resolved_path

async def update_backend_download_path(new_download_path: str):
    """Update the backend's download path"""
    global _current_download_path
    _current_download_path = new_download_path
    logger.info(f"Backend download path updated to: {new_download_path}")
    
    # Ensure the new download directory exists
    try:
        resolved_path = resolve_download_path(new_download_path)
        resolved_path.mkdir(parents=True, exist_ok=True)
        logger.info(f"Ensured download directory exists: {resolved_path}")
    except Exception as e:
        logger.error(f"Failed to create download directory: {e}")
        raise


class CleanupFilesRequest(BaseModel):
    files: List[str]

class MoveFileRequest(BaseModel):
    source: str
    destination: str

class DeleteFileRequest(BaseModel):
    file_path: str  # This will now be just the filename

@router.get("/downloaded-files", response_model=SuccessResponse)
async def get_downloaded_files():
    """Get list of downloaded files from the download directory"""
    try:
        # Use the global download path if available, otherwise get from settings
        global _current_download_path
        if _current_download_path is not None:
            download_path = _current_download_path
            logger.info(f"Using updated download path: {download_path}")
        else:
            # Get the download path from settings
            settings_manager = await get_settings_manager()
            download_path = settings_manager.user_settings.download_path
            logger.info(f"Using download path from settings: {download_path}")
        
        # Resolve download path using the same logic as aria2
        downloads_dir = resolve_download_path(download_path)
        
        # Check if directory exists
        if not downloads_dir.exists():
            logger.warning(f"Download directory does not exist: {downloads_dir}")
            return SuccessResponse(
                success=True,
                data={"files": []},
                message="Download directory not found"
            )
        
        # Get all files in the download directory
        downloaded_files = []
        for file_path in downloads_dir.iterdir():
            if file_path.is_file():
                # Only include .zip files to avoid duplicates with extracted content
                if file_path.suffix.lower() == '.zip':
                    # Get file info
                    stat = file_path.stat()
                    downloaded_files.append({
                        "filename": file_path.name,
                        "size": stat.st_size,
                        "modified": stat.st_mtime,
                        "path": str(file_path)
                    })
        
        logger.info(f"Found {len(downloaded_files)} downloaded files")
        
        return SuccessResponse(
            success=True,
            data={"files": downloaded_files},
            message=f"Found {len(downloaded_files)} downloaded files"
        )
        
    except Exception as e:
        logger.error(f"Failed to get downloaded files: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to get downloaded files: {str(e)}")

@router.post("/delete-downloaded-file", response_model=SuccessResponse)
async def delete_downloaded_file(request: DeleteFileRequest):
    """Delete a specific downloaded file by filename"""
    try:
        # Use the global download path if available, otherwise get from settings
        global _current_download_path
        if _current_download_path is not None:
            download_path = _current_download_path
            logger.info(f"Using updated download path: {download_path}")
        else:
            # Get the download path from settings
            settings_manager = await get_settings_manager()
            download_path = settings_manager.user_settings.download_path
            logger.info(f"Using download path from settings: {download_path}")
        
        # Resolve download path using the same logic as aria2
        downloads_dir = resolve_download_path(download_path)
        
        # Construct the full file path by joining the downloads directory with the filename
        file_path = downloads_dir / request.file_path
        
        logger.info(f"Attempting to delete file: {file_path}")
        
        # Security check: ensure file is within downloads directory
        file_resolved = file_path.resolve()
        downloads_resolved = downloads_dir.resolve()
        
        try:
            file_in_downloads = file_resolved.is_relative_to(downloads_resolved)
        except ValueError:
            file_in_downloads = False
        
        if not file_in_downloads:
            logger.warning(f"Access denied: File path is outside downloads directory: {file_path}")
            raise HTTPException(status_code=403, detail="Access denied: File outside downloads directory")
        
        # Check if file exists
        if not file_path.exists():
            raise HTTPException(status_code=404, detail=f"File not found: {file_path}")
        
        # Delete the file
        file_path.unlink()
        
        logger.info(f"Successfully deleted file: {file_path}")
        
        return SuccessResponse(
            success=True,
            data={"deleted_file": str(file_path)},
            message=f"File deleted successfully: {request.file_path}"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete downloaded file: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete file: {str(e)}")

@router.post("/cleanup-download-files", response_model=SuccessResponse)
async def cleanup_download_files(request: CleanupFilesRequest):
    """Clean up partial download files and aria2 metadata files"""
    try:
        deleted_files = []
        failed_files = []
        
        # Use the global download path if available, otherwise get from settings
        global _current_download_path
        if _current_download_path is not None:
            download_path = _current_download_path
            logger.info(f"Using updated download path: {download_path}")
        else:
            # Get the download path from settings
            settings_manager = await get_settings_manager()
            download_path = settings_manager.user_settings.download_path
            logger.info(f"Using download path from settings: {download_path}")
        
        # Resolve download path using the same logic as aria2
        downloads_dir = resolve_download_path(download_path)
        
        for file_path in request.files:
            try:
                # Convert to Path object for better handling
                path = Path(file_path)
                
                # Security check: ensure file is within downloads directory
                path_resolved = path.resolve()
                downloads_resolved = downloads_dir.resolve()
                
                # Check if path is within downloads directory
                path_in_downloads = False
                try:
                    path_in_downloads = path_resolved.is_relative_to(downloads_resolved)
                except ValueError:
                    # If path is not relative to downloads, check if it's a temp folder
                    # that might be from a restored download
                    if "temp_" in str(path_resolved):
                        # Check if the parent directory is within downloads
                        try:
                            path_parent = path_resolved.parent
                            if path_parent.is_relative_to(downloads_resolved):
                                path_in_downloads = True
                        except ValueError:
                            pass
                
                if not path_in_downloads:
                    logger.warning(f"Access denied: File path is outside downloads directory: {file_path}")
                    logger.warning(f"Downloads dir: {downloads_resolved}")
                    logger.warning(f"File path: {path_resolved}")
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
        # Use the global download path if available, otherwise get from settings
        global _current_download_path
        if _current_download_path is not None:
            download_path = _current_download_path
            logger.info(f"Using updated download path: {download_path}")
        else:
            # Get the download path from settings
            settings_manager = await get_settings_manager()
            download_path = settings_manager.user_settings.download_path
            logger.info(f"Using download path from settings: {download_path}")
        
        # Resolve download path using the same logic as aria2
        downloads_dir = resolve_download_path(download_path)
        
        # Convert paths to Path objects
        source_path = Path(request.source)
        dest_path = Path(request.destination)
        
        # Security check: ensure both paths are within downloads directory
        # For source path, check if it's within downloads directory or if it's a temp folder within downloads
        source_resolved = source_path.resolve()
        dest_resolved = dest_path.resolve()
        downloads_resolved = downloads_dir.resolve()
        
        # Check if source is within downloads directory
        source_in_downloads = False
        
        # Log the paths for debugging
        logger.info(f"Move file request - Source: {request.source}, Destination: {request.destination}")
        logger.info(f"Downloads directory: {downloads_dir}")
        logger.info(f"Source resolved: {source_resolved}, Dest resolved: {dest_resolved}")
        
        # Check if we're running as a packaged executable
        is_packaged = getattr(sys, 'frozen', False)
        logger.info(f"Running as packaged executable: {is_packaged}")
        
        # Log environment variables for debugging
        logger.info(f"Environment variables:")
        logger.info(f"  RETROVAULT_DOWNLOADS_DIR: {os.environ.get('RETROVAULT_DOWNLOADS_DIR', 'Not set')}")
        logger.info(f"  RETROVAULT_DATA_DIR: {os.environ.get('RETROVAULT_DATA_DIR', 'Not set')}")
        logger.info(f"  Current working directory: {Path.cwd()}")
        logger.info(f"  __file__: {__file__}")
        if is_packaged:
            logger.info(f"  sys._MEIPASS: {getattr(sys, '_MEIPASS', 'Not available')}")
        
        try:
            source_in_downloads = source_resolved.is_relative_to(downloads_resolved)
            if source_in_downloads:
                logger.info(f"Source is within downloads directory: {source_resolved}")
        except ValueError:
            logger.info(f"Source is not directly within downloads directory, checking alternatives...")
            
            # If source is not relative to downloads, check if it's a temp folder
            # that might be from a restored download or from a previous download directory
            if "temp_" in str(source_resolved):
                logger.info(f"Source contains 'temp_', checking for temp file permissions...")
                
                # Check if the parent directory is within downloads
                try:
                    source_parent = source_resolved.parent
                    if source_parent.is_relative_to(downloads_resolved):
                        source_in_downloads = True
                        logger.info(f"Source parent is within downloads directory: {source_parent}")
                except ValueError:
                    logger.info(f"Source parent is not within downloads directory, checking common locations...")
                    
                    # If not in current downloads, check if it's in a common downloads location
                    # This handles the case where user changed download directory but aria2 still has temp files in old location
                    common_downloads_locations = [
                        Path.home() / "Downloads" / "ROMs",
                        Path.home() / "Downloads",
                        Path.cwd() / "downloads",
                        Path.cwd() / "Downloads",
                        Path.home() / "Documents" / "Downloads",
                        Path.home() / "Desktop" / "Downloads"
                    ]
                    
                    for common_location in common_downloads_locations:
                        try:
                            if source_resolved.is_relative_to(common_location.resolve()):
                                source_in_downloads = True
                                logger.info(f"Allowing temp file from common downloads location: {source_resolved}")
                                break
                        except ValueError:
                            continue
                    
                    # If still not found, be more permissive for temp files
                    if not source_in_downloads:
                        source_str = str(source_resolved).lower()
                        # Check if it's a temp file in any reasonable location
                        if (source_resolved.name.startswith("temp_") or 
                            "temp_" in str(source_resolved.parent) or
                            any(keyword in source_str for keyword in ["download", "rom", "temp", "aria2"])):
                            
                            # Additional safety check: ensure it's not in a system directory
                            system_dirs = ["windows", "system32", "program files", "programdata", "users"]
                            if not any(sys_dir in source_str for sys_dir in system_dirs):
                                source_in_downloads = True
                                logger.info(f"Allowing temp file from download-related location: {source_resolved}")
                            else:
                                logger.warning(f"Blocking temp file from system directory: {source_resolved}")
                    
                    # For packaged executables, be even more permissive with temp files
                    if not source_in_downloads and is_packaged:
                        if "temp_" in str(source_resolved) or source_resolved.name.startswith("temp_"):
                            # Allow temp files from any location when running as packaged executable
                            # as long as they're not in system directories
                            source_str = str(source_resolved).lower()
                            system_dirs = ["windows", "system32", "program files", "programdata"]
                            if not any(sys_dir in source_str for sys_dir in system_dirs):
                                source_in_downloads = True
                                logger.info(f"Allowing temp file in packaged executable from: {source_resolved}")
                            else:
                                logger.warning(f"Blocking temp file from system directory in packaged executable: {source_resolved}")
        
        if not source_in_downloads:
            logger.warning(f"Access denied: Source file path is outside downloads directory: {request.source}")
            logger.warning(f"Source resolved: {source_resolved}")
            logger.warning(f"Downloads directory: {downloads_resolved}")
            
            # For packaged executables, try a more permissive approach
            if is_packaged:
                logger.info("Attempting permissive move for packaged executable...")
                # Check if the source file actually exists and is a temp file
                if source_resolved.exists() and ("temp_" in str(source_resolved) or source_resolved.name.startswith("temp_")):
                    logger.info(f"Allowing move for temp file in packaged executable: {source_resolved}")
                    source_in_downloads = True
                else:
                    # Last resort: if it's a temp file and exists, allow it regardless of location
                    if source_resolved.exists() and "temp_" in str(source_resolved):
                        logger.warning(f"Allowing temp file move as last resort: {source_resolved}")
                        source_in_downloads = True
                    else:
                        raise HTTPException(status_code=403, detail="Access denied: Source file outside downloads directory")
            else:
                raise HTTPException(status_code=403, detail="Access denied: Source file outside downloads directory")
        
        if not dest_resolved.is_relative_to(downloads_resolved):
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
