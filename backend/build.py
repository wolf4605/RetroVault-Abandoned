#!/usr/bin/env python3
"""
Build script for RetroVault Backend
Packages the backend as a single executable using PyInstaller
"""

import os
import sys
import subprocess
import shutil
from pathlib import Path

def main():
    """Build the backend executable"""
    print("Building RetroVault Backend...")
    
    # Get the backend directory
    backend_dir = Path(__file__).parent
    dist_dir = backend_dir / "dist"
    
    # Clean previous builds
    if dist_dir.exists():
        print("Cleaning previous builds...")
        shutil.rmtree(dist_dir)
    
    # Install PyInstaller if not available
    try:
        import PyInstaller
        print("PyInstaller found")
    except ImportError:
        print("Installing PyInstaller...")
        subprocess.run([sys.executable, "-m", "pip", "install", "pyinstaller"], check=True)
    
    # Build the executable
    print("Building executable...")
    result = subprocess.run([
        sys.executable, "-m", "PyInstaller",
        "backend.spec",
        "--clean",
        "--noconfirm"
    ], cwd=backend_dir, check=True)
    
    if result.returncode == 0:
        print("Build completed successfully!")
        
        # Check if executable was created
        exe_path = dist_dir / "backend.exe"
        if exe_path.exists():
            print(f"Executable created: {exe_path}")
            print(f"Size: {exe_path.stat().st_size / (1024*1024):.1f} MB")
        else:
            print("Warning: Executable not found in dist directory")
    else:
        print("Build failed!")
        sys.exit(1)

if __name__ == "__main__":
    main()

