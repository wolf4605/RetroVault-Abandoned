"""
ROM Sources Configuration Module
Contains URLs and mappings for ROM scraping sources
"""

# Myrient Server URLs for different platforms
MYRIENT_URLS = {
    "GBA": "https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Game%20Boy%20Advance/",
    "NDS": "https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DS%20(Decrypted)/",
    "3DS": "https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Decrypted)/",
    "PSP": "https://myrient.erista.me/files/No-Intro/Sony%20-%20PlayStation%20Portable/"
}

# All Myrient URLs as a list for batch processing
MYRIENT_ALL_URLS = [
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Game%20Boy%20Advance/", "GBA"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DS%20(Decrypted)/", "NDS"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Decrypted)/", "3DS"),
    ("https://myrient.erista.me/files/No-Intro/Sony%20-%20PlayStation%20Portable/", "PSP")
]

# Region mapping for parsing ROM filenames
REGION_MAP = {
    "USA": "USA",
    "US": "USA", 
    "Europe": "Europe",
    "EU": "Europe",
    "Germany": "Germany",
    "Japan": "Japan",
    "JP": "Japan",
    "Korea": "Korea",
    "KR": "Korea",
    "Australia": "Australia",
    "AU": "Australia",
    "World": "World",
    "INT": "World",
    "International": "World"
}

# Supported regions for validation
SUPPORTED_REGIONS = {
    "USA", "Europe", "Germany", "Japan", "Korea", "Australia", "World"
}

# Language mapping for parsing ROM filenames
LANGUAGE_MAP = {
    "English": "En",
    "EN": "En",
    "French": "Fr", 
    "FR": "Fr",
    "German": "De",
    "DE": "De",
    "Spanish": "Es",
    "ES": "Es",
    "Italian": "It",
    "IT": "It",
    "Dutch": "Nl",
    "NL": "Nl",
    "Swedish": "Sv",
    "SV": "Sv",
    "Danish": "Da",
    "DA": "Da",
    "Japanese": "Ja",
    "JA": "Ja",
    "Korean": "Ko",
    "KO": "Ko",
    "Chinese": "Zh",
    "ZH": "Zh",
    "Portuguese": "Pt",
    "PT": "Pt",
    "Russian": "Ru",
    "RU": "Ru",
    "Polish": "Pl",
    "PL": "Pl",
    "Turkish": "Tr",
    "TR": "Tr",
    "Arabic": "Ar",
    "AR": "Ar"
}

# Supported languages for validation
SUPPORTED_LANGUAGES = {
    "En", "Fr", "De", "Es", "It", "Nl", "Sv", "Da",
    "Ja", "Ko", "Zh", "Pt", "Ru", "Pl", "Tr", "Ar"
}

# Terms to ignore when parsing regions and languages from filenames
IGNORE_TERMS = {
    "GameCube", "GC", "Rev1", "Rev2", "Rev3", "Rev4", "Rev5",
    "Update", "Update1", "Update2", "Update3", "Update4", "Update5",
    "DLC", "DLC1", "DLC2", "DLC3", "DLC4", "DLC5",
    "Patch", "Patch1", "Patch2", "Patch3", "Patch4", "Patch5",
    "Version", "Ver", "V1", "V2", "V3", "V4", "V5",
    "Beta", "Alpha", "Demo", "Trial", "Sample",
    "Clean", "Dirty", "Hack", "Mod", "Modded",
    "Unlocked", "Locked", "Cracked", "Fixed", "Repack",
    "Rip", "Full", "Complete", "Deluxe", "Premium",
    "Plus", "Pro", "Ultimate", "Special", "Limited",
    "Collector", "Anniversary", "Remaster", "Remake",
    "HD", "SD", "4K", "1080p", "720p", "480p",
    "NTSC", "PAL", "SECAM", "60Hz", "50Hz"
}

def get_myrient_urls():
    """Get all Myrient URLs as a list of tuples (url, platform)"""
    return MYRIENT_ALL_URLS

def get_myrient_url(platform: str) -> str:
    """Get Myrient URL for a specific platform"""
    return MYRIENT_URLS.get(platform, "")

def get_supported_platforms() -> list[str]:
    """Get list of supported platforms"""
    return list(MYRIENT_URLS.keys())

def map_region(region: str) -> str:
    """Map a region name to supported region"""
    mapped = REGION_MAP.get(region, region)
    if mapped not in SUPPORTED_REGIONS:
        return "N/A"
    return mapped

def map_language(language: str) -> str:
    """Map a language name to supported language code"""
    mapped = LANGUAGE_MAP.get(language, language)
    if mapped not in SUPPORTED_LANGUAGES:
        return "N/A"
    return mapped

def is_ignore_term(term: str) -> bool:
    """Check if a term should be ignored during parsing"""
    return term in IGNORE_TERMS
