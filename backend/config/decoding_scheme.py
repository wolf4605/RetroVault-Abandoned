"""
Decoding Scheme Configuration
Contains the encoding/decoding scheme for protecting settings files
"""

import hashlib
import base64
import json
import logging
from typing import Dict, Any, Optional
from pathlib import Path

logger = logging.getLogger(__name__)

class DecodingScheme:
    """Decoding scheme for settings file protection"""
    
    # Scheme version - increment when changing the encoding method
    SCHEME_VERSION = "1.0"
    
    # Algorithm used for checksum generation
    CHECKSUM_ALGORITHM = "sha256"
    
    # Encoding method used
    ENCODING_METHOD = "base64"
    
    # File extensions
    ENCODED_EXTENSION = ".enc"
    BACKUP_EXTENSION = ".backup"
    
    # Scheme metadata
    SCHEME_NAME = "RetroVault_Settings_Protection"
    SCHEME_DESCRIPTION = "Multi-layer encoding with checksum verification"
    
    @staticmethod
    def get_scheme_info() -> Dict[str, Any]:
        """Get information about the current decoding scheme"""
        return {
            "name": DecodingScheme.SCHEME_NAME,
            "version": DecodingScheme.SCHEME_VERSION,
            "description": DecodingScheme.SCHEME_DESCRIPTION,
            "checksum_algorithm": DecodingScheme.CHECKSUM_ALGORITHM,
            "encoding_method": DecodingScheme.ENCODING_METHOD,
            "file_extensions": {
                "encoded": DecodingScheme.ENCODED_EXTENSION,
                "backup": DecodingScheme.BACKUP_EXTENSION
            }
        }
    
    @staticmethod
    def generate_checksum(data: str) -> str:
        """Generate checksum using the configured algorithm"""
        if DecodingScheme.CHECKSUM_ALGORITHM == "sha256":
            return hashlib.sha256(data.encode('utf-8')).hexdigest()
        elif DecodingScheme.CHECKSUM_ALGORITHM == "sha1":
            return hashlib.sha1(data.encode('utf-8')).hexdigest()
        elif DecodingScheme.CHECKSUM_ALGORITHM == "md5":
            return hashlib.md5(data.encode('utf-8')).hexdigest()
        else:
            raise ValueError(f"Unsupported checksum algorithm: {DecodingScheme.CHECKSUM_ALGORITHM}")
    
    @staticmethod
    def encode_data(data: str) -> str:
        """Encode data using the configured method"""
        if DecodingScheme.ENCODING_METHOD == "base64":
            return base64.b64encode(data.encode('utf-8')).decode('utf-8')
        else:
            raise ValueError(f"Unsupported encoding method: {DecodingScheme.ENCODING_METHOD}")
    
    @staticmethod
    def decode_data(encoded_data: str) -> str:
        """Decode data using the configured method"""
        if DecodingScheme.ENCODING_METHOD == "base64":
            return base64.b64decode(encoded_data.encode('utf-8')).decode('utf-8')
        else:
            raise ValueError(f"Unsupported encoding method: {DecodingScheme.ENCODING_METHOD}")
    
    @staticmethod
    def create_protected_structure(data: str, additional_metadata: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Create the protected data structure"""
        # Generate checksum
        checksum = DecodingScheme.generate_checksum(data)
        
        # Create base structure
        protected_data = {
            "data": data,
            "checksum": checksum,
            "version": DecodingScheme.SCHEME_VERSION,
            "algorithm": DecodingScheme.CHECKSUM_ALGORITHM,
            "encoding": DecodingScheme.ENCODING_METHOD,
            "scheme_name": DecodingScheme.SCHEME_NAME,
            "metadata": additional_metadata or {}
        }
        
        return protected_data
    
    @staticmethod
    def encode_settings(settings_data: str, additional_metadata: Optional[Dict[str, Any]] = None) -> str:
        """Encode settings data with the current scheme"""
        try:
            # Create protected structure
            protected_data = DecodingScheme.create_protected_structure(settings_data, additional_metadata)
            
            # Convert to JSON
            json_data = json.dumps(protected_data, ensure_ascii=False, indent=None)
            
            # Encode the JSON
            encoded_data = DecodingScheme.encode_data(json_data)
            
            return encoded_data
            
        except Exception as e:
            logger.error(f"Failed to encode settings with scheme: {e}")
            raise ValueError(f"Settings encoding failed: {e}")
    
    @staticmethod
    def decode_settings(encoded_data: str) -> str:
        """Decode settings data and verify integrity"""
        try:
            # Decode the data
            json_data = DecodingScheme.decode_data(encoded_data)
            protected_data = json.loads(json_data)
            
            # Verify scheme compatibility
            if protected_data.get("scheme_name") != DecodingScheme.SCHEME_NAME:
                raise ValueError(f"Incompatible scheme: {protected_data.get('scheme_name')}")
            
            if protected_data.get("version") != DecodingScheme.SCHEME_VERSION:
                logger.warning(f"Scheme version mismatch: expected {DecodingScheme.SCHEME_VERSION}, got {protected_data.get('version')}")
            
            # Verify checksum
            expected_checksum = protected_data["checksum"]
            actual_checksum = DecodingScheme.generate_checksum(protected_data["data"])
            
            if expected_checksum != actual_checksum:
                raise ValueError("Settings file has been tampered with - checksum mismatch")
            
            return protected_data["data"]
            
        except Exception as e:
            logger.error(f"Failed to decode settings with scheme: {e}")
            raise ValueError(f"Settings file is corrupted or invalid: {e}")
    
    @staticmethod
    def is_encoded_file(file_path: str) -> bool:
        """Check if a file is encoded using this scheme"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read().strip()
            
            # Try to decode - if it works, it's encoded
            DecodingScheme.decode_settings(content)
            return True
            
        except Exception:
            return False
    
    @staticmethod
    def get_file_info(file_path: str) -> Optional[Dict[str, Any]]:
        """Get information about an encoded file"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read().strip()
            
            # Decode to get metadata
            json_data = DecodingScheme.decode_data(content)
            protected_data = json.loads(json_data)
            
            return {
                "scheme_name": protected_data.get("scheme_name"),
                "version": protected_data.get("version"),
                "algorithm": protected_data.get("algorithm"),
                "encoding": protected_data.get("encoding"),
                "data_length": len(protected_data.get("data", "")),
                "metadata": protected_data.get("metadata", {}),
                "file_size": len(content)
            }
            
        except Exception as e:
            logger.error(f"Failed to get file info: {e}")
            return None
    
    @staticmethod
    def validate_scheme_compatibility(encoded_data: str) -> bool:
        """Validate if encoded data is compatible with current scheme"""
        try:
            json_data = DecodingScheme.decode_data(encoded_data)
            protected_data = json.loads(json_data)
            
            # Check scheme name
            if protected_data.get("scheme_name") != DecodingScheme.SCHEME_NAME:
                return False
            
            # Check version compatibility (allow same major version)
            current_major = DecodingScheme.SCHEME_VERSION.split('.')[0]
            file_major = protected_data.get("version", "0").split('.')[0]
            
            return current_major == file_major
            
        except Exception:
            return False

# Convenience functions
def get_scheme_info() -> Dict[str, Any]:
    """Get current scheme information"""
    return DecodingScheme.get_scheme_info()

def encode_settings(settings_data: str, additional_metadata: Optional[Dict[str, Any]] = None) -> str:
    """Encode settings using current scheme"""
    return DecodingScheme.encode_settings(settings_data, additional_metadata)

def decode_settings(encoded_data: str) -> str:
    """Decode settings using current scheme"""
    return DecodingScheme.decode_settings(encoded_data)

def is_encoded_file(file_path: str) -> bool:
    """Check if file is encoded with current scheme"""
    return DecodingScheme.is_encoded_file(file_path)

def get_file_info(file_path: str) -> Optional[Dict[str, Any]]:
    """Get information about encoded file"""
    return DecodingScheme.get_file_info(file_path)
