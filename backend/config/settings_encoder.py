"""
Settings Encoder Module
Provides encoding/decoding functionality to protect configuration files from tampering
"""

import hashlib
import base64
import json
import logging
from typing import Dict, Any

logger = logging.getLogger(__name__)

class SettingsEncoder:
    """Encoder for protecting settings files from tampering"""
    
    @staticmethod
    def _generate_checksum(data: str) -> str:
        """Generate SHA-256 checksum for data integrity"""
        return hashlib.sha256(data.encode('utf-8')).hexdigest()
    
    @staticmethod
    def encode_settings(settings_data: str) -> str:
        """Encode settings data with checksum for tamper protection"""
        try:
            # Generate checksum
            checksum = SettingsEncoder._generate_checksum(settings_data)
            
            # Create protected data structure
            protected_data = {
                "data": settings_data,
                "checksum": checksum,
                "version": "1.0",
                "timestamp": str(hash(settings_data))  # Additional integrity check
            }
            
            # Convert to JSON and encode with base64
            json_data = json.dumps(protected_data, ensure_ascii=False)
            encoded_data = base64.b64encode(json_data.encode('utf-8')).decode('utf-8')
            
            return encoded_data
            
        except Exception as e:
            logger.error(f"Failed to encode settings: {e}")
            raise ValueError(f"Settings encoding failed: {e}")
    
    @staticmethod
    def decode_settings(encoded_data: str) -> str:
        """Decode settings data and verify integrity"""
        try:
            # Decode from base64
            json_data = base64.b64decode(encoded_data.encode('utf-8')).decode('utf-8')
            protected_data = json.loads(json_data)
            
            # Verify checksum
            expected_checksum = protected_data["checksum"]
            actual_checksum = SettingsEncoder._generate_checksum(protected_data["data"])
            
            if expected_checksum != actual_checksum:
                raise ValueError("Settings file has been tampered with - checksum mismatch")
            
            # Additional integrity check
            expected_timestamp = protected_data.get("timestamp", "")
            actual_timestamp = str(hash(protected_data["data"]))
            
            if expected_timestamp != actual_timestamp:
                raise ValueError("Settings file integrity compromised - timestamp mismatch")
            
            return protected_data["data"]
            
        except Exception as e:
            logger.error(f"Failed to decode settings: {e}")
            raise ValueError(f"Settings file is corrupted or invalid: {e}")
    
    @staticmethod
    def is_encoded_file(file_path: str) -> bool:
        """Check if a file is encoded"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read().strip()
            
            # Try to decode - if it works, it's encoded
            SettingsEncoder.decode_settings(content)
            return True
            
        except Exception:
            return False
