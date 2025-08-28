#!/usr/bin/env python3
"""
RetroVault Complete System Packaging Script
Handles the entire packaging process for both backend and frontend components
"""
import os
import sys
import subprocess
import shutil
import json
import platform
from pathlib import Path
import argparse
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler('packaging.log')
    ]
)
logger = logging.getLogger(__name__)

class RetroVaultPackager:
    def __init__(self, args):
        self.project_root = Path(__file__).parent
        self.backend_dir = self.project_root / "backend"
        self.dist_dir = self.project_root / "dist"
        self.build_dir = self.project_root / "build"
        
        # Configuration
        self.clean_build = args.clean
        self.skip_backend = args.skip_backend
        self.skip_frontend = args.skip_frontend
        self.backend_only = args.backend_only
        self.frontend_only = args.frontend_only
        self.verbose = args.verbose
        
        # Platform detection
        self.platform = platform.system().lower()
        self.is_windows = self.platform == "windows"
        self.is_macos = self.platform == "darwin"
        self.is_linux = self.platform == "linux"
        
        # Executable names
        self.backend_exe = "backend.exe" if self.is_windows else "backend"
        self.aria2_exe = "aria2c.exe" if self.is_windows else "aria2c"
        
        logger.info(f"RetroVault Packager initialized for {self.platform}")
        logger.info(f"Project root: {self.project_root}")
        logger.info(f"Backend directory: {self.backend_dir}")
        logger.info(f"Distribution directory: {self.dist_dir}")

    def find_executable(self, name):
        """Find executable in PATH or common installation locations"""
        import shutil
        
        # Try to find in PATH first
        try:
            return shutil.which(name)
        except:
            pass
        
        # Common Node.js installation paths on Windows
        if self.is_windows:
            common_paths = [
                r"C:\Program Files\nodejs",
                r"C:\Program Files (x86)\nodejs",
                os.path.expanduser(r"~\AppData\Roaming\npm"),
                os.path.expanduser(r"~\AppData\Local\Programs\nodejs")
            ]
            
            for path in common_paths:
                exe_path = os.path.join(path, f"{name}.exe")
                if os.path.exists(exe_path):
                    return exe_path
        
        return None

    def check_prerequisites(self):
        """Check if all required tools are available"""
        logger.info("Checking prerequisites...")
        
        # Check Python
        try:
            python_version = subprocess.run([sys.executable, "--version"], 
                                          capture_output=True, text=True, check=True)
            logger.info(f"Python: {python_version.stdout.strip()}")
        except subprocess.CalledProcessError:
            logger.error("Python not found or not working")
            return False
        
        # Check Node.js
        node_path = self.find_executable("node")
        if not node_path:
            logger.error("Node.js not found. Please install Node.js from https://nodejs.org/")
            logger.error("Make sure to add Node.js to your system PATH")
            return False
        
        try:
            node_version = subprocess.run([node_path, "--version"], 
                                        capture_output=True, text=True, check=True)
            logger.info(f"Node.js: {node_version.stdout.strip()} (found at {node_path})")
        except subprocess.CalledProcessError:
            logger.error("Node.js found but not working properly")
            return False
        
        # Check npm
        npm_path = self.find_executable("npm")
        if not npm_path:
            logger.error("npm not found. Please install npm or ensure Node.js installation includes npm")
            logger.error("Try reinstalling Node.js from https://nodejs.org/")
            return False
        
        try:
            npm_version = subprocess.run([npm_path, "--version"], 
                                       capture_output=True, text=True, check=True)
            logger.info(f"npm: {npm_version.stdout.strip()} (found at {npm_path})")
        except subprocess.CalledProcessError:
            logger.error("npm found but not working properly")
            return False
        
        # Check PyInstaller
        try:
            import PyInstaller
            logger.info(f"PyInstaller: {PyInstaller.__version__}")
        except ImportError:
            logger.warning("PyInstaller not found. Installing...")
            try:
                subprocess.run([sys.executable, "-m", "pip", "install", "pyinstaller"], 
                             check=True, capture_output=not self.verbose)
                logger.info("PyInstaller installed successfully")
            except subprocess.CalledProcessError:
                logger.error("Failed to install PyInstaller")
                return False
        
        # Check electron-builder
        try:
            result = subprocess.run([npm_path, "exec", "electron-builder", "--version"], 
                                  capture_output=True, text=True, check=True)
            logger.info(f"electron-builder: {result.stdout.strip()}")
        except subprocess.CalledProcessError:
            logger.warning("electron-builder not found. Installing...")
            try:
                subprocess.run([npm_path, "install", "--save-dev", "electron-builder"], 
                             check=True, capture_output=not self.verbose)
                logger.info("electron-builder installed successfully")
            except subprocess.CalledProcessError:
                logger.error("Failed to install electron-builder")
                return False
        
        logger.info("All prerequisites satisfied")
        return True

    def clean_directories(self):
        """Clean build and distribution directories"""
        logger.info("Cleaning build directories...")
        
        directories_to_clean = [
            self.dist_dir,
            self.build_dir,
            self.backend_dir / "dist",
            self.backend_dir / "build",
            self.backend_dir / "__pycache__"
        ]
        
        for directory in directories_to_clean:
            if directory.exists():
                logger.info(f"Removing {directory}")
                shutil.rmtree(directory)
        
        # Clean Python cache files
        for pycache in self.project_root.rglob("__pycache__"):
            if pycache.is_dir():
                logger.info(f"Removing {pycache}")
                shutil.rmtree(pycache)
        
        logger.info("Cleanup completed")

    def install_dependencies(self):
        """Install all project dependencies"""
        logger.info("Installing dependencies...")
        
        # Install Node.js dependencies
        logger.info("Installing Node.js dependencies...")
        try:
            npm_path = self.find_executable("npm")
            if not npm_path:
                logger.error("npm not found")
                return False
            subprocess.run([npm_path, "install"], 
                         cwd=self.project_root, 
                         check=True, 
                         capture_output=not self.verbose)
            logger.info("Node.js dependencies installed")
        except subprocess.CalledProcessError as e:
            logger.error(f"Failed to install Node.js dependencies: {e}")
            return False
        
        # Install Python dependencies
        logger.info("Installing Python dependencies...")
        try:
            subprocess.run([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"], 
                         cwd=self.backend_dir, 
                         check=True, 
                         capture_output=not self.verbose)
            logger.info("Python dependencies installed")
        except subprocess.CalledProcessError as e:
            logger.error(f"Failed to install Python dependencies: {e}")
            return False
        
        return True

    def build_backend(self):
        """Build the backend executable using PyInstaller"""
        if self.skip_backend:
            logger.info("Skipping backend build")
            return True
        
        logger.info("Building backend executable...")
        
        try:
            # Run the backend build script
            result = subprocess.run([sys.executable, "build.py"], 
                                  cwd=self.backend_dir, 
                                  check=True, 
                                  capture_output=not self.verbose)
            
            if self.verbose:
                logger.info(result.stdout)
            
            # Check if executable was created
            backend_exe_path = self.backend_dir / "dist" / self.backend_exe
            if not backend_exe_path.exists():
                logger.error(f"Backend executable not found at {backend_exe_path}")
                return False
            
            # Get file size
            size_mb = backend_exe_path.stat().st_size / (1024 * 1024)
            logger.info(f"Backend executable created: {backend_exe_path}")
            logger.info(f"Backend executable size: {size_mb:.1f} MB")
            
            return True
            
        except subprocess.CalledProcessError as e:
            logger.error(f"Backend build failed: {e}")
            if self.verbose and e.stderr:
                logger.error(f"Error output: {e.stderr}")
            return False

    def build_frontend(self):
        """Build the frontend using electron-builder"""
        if self.skip_frontend:
            logger.info("Skipping frontend build")
            return True
        
        logger.info("Building frontend application...")
        
        try:
            # Build the application
            npm_path = self.find_executable("npm")
            if not npm_path:
                logger.error("npm not found")
                return False
            build_command = [npm_path, "run", "dist"]
            result = subprocess.run(build_command, 
                                  cwd=self.project_root, 
                                  check=True, 
                                  capture_output=not self.verbose)
            
            if self.verbose:
                logger.info(result.stdout)
            
            # Check for built application
            if self.is_windows:
                installer_pattern = "*.exe"
            elif self.is_macos:
                installer_pattern = "*.dmg"
            else:
                installer_pattern = "*.AppImage"
            
            installers = list(self.dist_dir.glob(installer_pattern))
            if not installers:
                logger.warning(f"No installer found matching pattern: {installer_pattern}")
                # Check for unpacked app
                unpacked_apps = list(self.dist_dir.glob("*"))
                if unpacked_apps:
                    logger.info(f"Found unpacked applications: {[app.name for app in unpacked_apps]}")
            else:
                for installer in installers:
                    size_mb = installer.stat().st_size / (1024 * 1024)
                    logger.info(f"Installer created: {installer}")
                    logger.info(f"Installer size: {size_mb:.1f} MB")
            
            return True
            
        except subprocess.CalledProcessError as e:
            logger.error(f"Frontend build failed: {e}")
            if self.verbose and e.stderr:
                logger.error(f"Error output: {e.stderr}")
            return False

    def verify_build(self):
        """Verify that the build was successful"""
        logger.info("Verifying build...")
        
        # Check backend executable
        backend_exe_path = self.backend_dir / "dist" / self.backend_exe
        if not self.skip_backend and not backend_exe_path.exists():
            logger.error(f"Backend executable not found: {backend_exe_path}")
            return False
        
        # Check aria2 binary
        aria2_path = self.project_root / "src" / "bin" / self.aria2_exe
        if not aria2_path.exists():
            logger.warning(f"Aria2 binary not found: {aria2_path}")
            logger.warning("You may need to download aria2 binary manually")
        
        # Check for installers or unpacked apps
        if not self.skip_frontend:
            if self.is_windows:
                installers = list(self.dist_dir.glob("*.exe"))
            elif self.is_macos:
                installers = list(self.dist_dir.glob("*.dmg"))
            else:
                installers = list(self.dist_dir.glob("*.AppImage"))
            
            if not installers:
                logger.warning("No installer found in dist directory")
                # Check for unpacked app
                unpacked_apps = list(self.dist_dir.glob("*"))
                if unpacked_apps:
                    logger.info(f"Found unpacked applications: {[app.name for app in unpacked_apps]}")
        
        logger.info("Build verification completed")
        return True

    def create_package_info(self):
        """Create package information file"""
        logger.info("Creating package information...")
        
        # Get versions using found paths
        node_path = self.find_executable("node")
        npm_path = self.find_executable("npm")
        
        try:
            node_version = subprocess.run([node_path, "--version"], capture_output=True, text=True).stdout.strip() if node_path else "Not found"
            npm_version = subprocess.run([npm_path, "--version"], capture_output=True, text=True).stdout.strip() if npm_path else "Not found"
        except:
            node_version = "Error getting version"
            npm_version = "Error getting version"
        
        package_info = {
            "name": "RetroVault",
            "version": "0.2.0",
            "platform": self.platform,
            "build_date": subprocess.run(["date"], capture_output=True, text=True).stdout.strip() if not self.is_windows else "Windows build",
            "python_version": sys.version,
            "node_version": node_version,
            "npm_version": npm_version,
            "components": {
                "backend": {
                    "built": not self.skip_backend,
                    "executable": str(self.backend_dir / "dist" / self.backend_exe) if not self.skip_backend else None
                },
                "frontend": {
                    "built": not self.skip_frontend,
                    "dist_directory": str(self.dist_dir) if not self.skip_frontend else None
                }
            }
        }
        
        # Save package info
        package_info_path = self.dist_dir / "package-info.json"
        package_info_path.parent.mkdir(exist_ok=True)
        
        with open(package_info_path, 'w') as f:
            json.dump(package_info, f, indent=2)
        
        logger.info(f"Package information saved to {package_info_path}")
        return True

    def run(self):
        """Run the complete packaging process"""
        logger.info("Starting RetroVault packaging process...")
        
        # Step 1: Check prerequisites
        if not self.check_prerequisites():
            logger.error("Prerequisites check failed")
            return False
        
        # Step 2: Clean directories if requested
        if self.clean_build:
            self.clean_directories()
        
        # Step 3: Install dependencies
        if not self.install_dependencies():
            logger.error("Dependency installation failed")
            return False
        
        # Step 4: Build backend
        if not self.backend_only and not self.frontend_only:
            if not self.build_backend():
                logger.error("Backend build failed")
                return False
        
        # Step 5: Build frontend
        if not self.backend_only and not self.frontend_only:
            if not self.build_frontend():
                logger.error("Frontend build failed")
                return False
        
        # Step 6: Verify build
        if not self.verify_build():
            logger.error("Build verification failed")
            return False
        
        # Step 7: Create package info
        self.create_package_info()
        
        logger.info("🎉 RetroVault packaging completed successfully!")
        logger.info(f"Distribution directory: {self.dist_dir}")
        
        # Show final results
        if not self.skip_backend:
            backend_exe_path = self.backend_dir / "dist" / self.backend_exe
            if backend_exe_path.exists():
                size_mb = backend_exe_path.stat().st_size / (1024 * 1024)
                logger.info(f"✅ Backend executable: {backend_exe_path} ({size_mb:.1f} MB)")
        
        if not self.skip_frontend:
            logger.info(f"✅ Frontend build: {self.dist_dir}")
            installers = list(self.dist_dir.glob("*"))
            for installer in installers:
                if installer.is_file():
                    size_mb = installer.stat().st_size / (1024 * 1024)
                    logger.info(f"   📦 {installer.name} ({size_mb:.1f} MB)")
        
        return True

def main():
    parser = argparse.ArgumentParser(description="RetroVault Complete System Packager")
    parser.add_argument("--clean", action="store_true", help="Clean build directories before building")
    parser.add_argument("--skip-backend", action="store_true", help="Skip backend build")
    parser.add_argument("--skip-frontend", action="store_true", help="Skip frontend build")
    parser.add_argument("--backend-only", action="store_true", help="Build only the backend")
    parser.add_argument("--frontend-only", action="store_true", help="Build only the frontend")
    parser.add_argument("--verbose", "-v", action="store_true", help="Enable verbose output")
    
    args = parser.parse_args()
    
    # Validate arguments
    if args.backend_only and args.frontend_only:
        logger.error("Cannot specify both --backend-only and --frontend-only")
        return 1
    
    if args.skip_backend and args.skip_frontend:
        logger.error("Cannot skip both backend and frontend builds")
        return 1
    
    # Create packager and run
    packager = RetroVaultPackager(args)
    success = packager.run()
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())
