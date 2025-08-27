"""
ROM Sources Configuration Module
Contains URLs and mappings for ROM scraping sources
"""

# All Myrient URLs as a list for batch processing
# The full list of supported platforms comes from MYRIENT_ALL_URLS
MYRIENT_ALL_URLS = [
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Family%20Computer%20Disk%20System%20(QD)/", "Nintendo QD"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Family%20Computer%20Disk%20System%20(FDS)/", "Nintendo FDS"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Game%20Boy%20Advance/", "Nintendo GBA"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Game%20Boy%20Color/", "Nintendo GBC"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Game%20Boy/", "Nintendo GB"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%2064%20(BigEndian)/", "Nintendo 64 (BigEndian)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%2064%20(ByteSwapped)/", "Nintendo 64 (ByteSwapped)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%2064DD/", "Nintendo 64DD"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20Entertainment%20System%20(Headerless)/", "Nintendo NES (Headerless)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20Entertainment%20System%20(Headered)/", "Nintendo NES (Headered)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Super%20Nintendo%20Entertainment%20System/", "Nintendo SNES"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Pokemon%20Mini/", "Nintendo Pokemon Mini"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Virtual%20Boy/", "Nintendo Virtual Boy"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DS%20(Decrypted)/", "Nintendo DS (Decrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DS%20(Encrypted)/", "Nintendo DS (Encrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DS%20(Download%20Play)/", "Nintendo DS (Download Play)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DSi%20(Decrypted)/", "Nintendo DSi (Decrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DSi%20(Encrypted)/", "Nintendo DSi (Encrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DSi%20(Digital)/", "Nintendo DSi (Digital)"),
    ("https://myrient.erista.me/files/Internet%20Archive/chadmaster/nds_apfix/apfix/", "Nintendo DS (Anti-Piracy Fixed)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Decrypted)/", "Nintendo 3DS (Decrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Encrypted)/", "Nintendo 3DS (Encrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20New%20Nintendo%203DS%20(Decrypted)/", "Nintendo New 3DS (Decrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20New%20Nintendo%203DS%20(Encrypted)/", "Nintendo New 3DS (Encrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Digital)%20(Deprecated)/", "Nintendo 3DS (Digital)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20New%20Nintendo%203DS%20(Digital)%20(Deprecated)/", "Nintendo New 3DS (Digital)"),
    ("https://myrient.erista.me/files/No-Intro/Unofficial%20-%20Nintendo%20-%20Nintendo%203DS%20(Digital)%20(Updates%20and%20DLC)%20(Decrypted)/", "Nintendo 3DS (Digital) (Updates and DLC) (Decrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Unofficial%20-%20Nintendo%20-%20Nintendo%203DS%20(Digital)%20(Updates%20and%20DLC)%20(Encrypted)/", "Nintendo 3DS (Digital) (Updates and DLC) (Encrypted)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Digital)%20(CDN)/", "Nintendo 3DS (Digital) (CDN)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Digital)%20(Pre-Install)/", "Nintendo 3DS (Digital) (Pre-Install)"),
    ("https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Digital)%20(Dev%20ROMs)/", "Nintendo 3DS (Digital) (Dev ROMs)"),
    ("https://myrient.erista.me/files/Redump/Nintendo%20-%20GameCube%20-%20NKit%20RVZ%20[zstd-19-128k]/", "Nintendo GameCube (NKit RVZ)"),
    ("https://myrient.erista.me/files/Internet%20Archive/Unknown/RedumpNintendoGameCubeAmerica/", "Nintendo GameCube"),
    ("https://myrient.erista.me/files/Internet%20Archive/Unknown/RedumpNintendoGameCubeAmericaPart2/", "Nintendo GameCube"),
    ("https://myrient.erista.me/files/Internet%20Archive/Unknown/RedumpNintendoGameCubeAmericaPart3/", "Nintendo GameCube"),
    ("https://myrient.erista.me/files/Redump/Nintendo%20-%20Wii%20-%20NKit%20RVZ%20[zstd-19-128k]/", "Nintendo Wii (NKit RVZ)"),
    ("https://myrient.erista.me/files/Internet%20Archive/kodi_amp_spmc_canada/WiiRomSetByGhostware/", "Nintendo Wii"),
    ("https://myrient.erista.me/files/Internet%20Archive/kodi_amp_spmc_canada/WiiRomSetByGhostwarePart2/", "Nintendo Wii"),
    ("https://myrient.erista.me/files/Internet%20Archive/kodi_amp_spmc_canada/WiiRomSetByGhostwarePart3/", "Nintendo Wii")
]

# Cached platform list for O(1) access
_SUPPORTED_PLATFORMS = [platform for _, platform in MYRIENT_ALL_URLS]

# Dictionary for O(1) URL lookups by platform
_PLATFORM_URL_MAP = {platform: url for url, platform in MYRIENT_ALL_URLS}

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

# Supported regions for validation - now loaded from Settings.ini
SUPPORTED_REGIONS = {
    "USA", "Europe", "Germany", "Japan", "Korea", "Australia", "World"
}

# Platform mapping with abbreviations while preserving important bracket info
PLATFORM_MAP = {
    # Nintendo Family Computer Disk System
    "Nintendo QD": "Nintendo FDS (QD)",
    "Nintendo FDS": "Nintendo FDS",
    
    # Nintendo Game Boy series
    "Nintendo GB": "Nintendo GB",
    "Nintendo GBC": "Nintendo GBC", 
    "Nintendo GBA": "Nintendo GBA",
    
    # Nintendo 64 series
    "Nintendo 64 (BigEndian)": "Nintendo 64 (BigEndian)",
    "Nintendo 64 (ByteSwapped)": "Nintendo 64 (ByteSwapped)",
    "Nintendo 64DD": "Nintendo 64DD",
    
    # Nintendo Entertainment System
    "Nintendo NES (Headerless)": "Nintendo NES (Headerless)",
    "Nintendo NES (Headered)": "Nintendo NES (Headered)",
    
    # Super Nintendo
    "Nintendo SNES": "Nintendo SNES",
    
    # Nintendo DS series
    "Nintendo DS (Decrypted)": "Nintendo DS (Decrypted)",
    "Nintendo DS (Encrypted)": "Nintendo DS (Encrypted)",
    "Nintendo DS (Download Play)": "Nintendo DS (Download Play)",
    "Nintendo DS (Anti-Piracy Fixed)": "Nintendo DS (AP Fixed)",
    
    # Nintendo DSi series
    "Nintendo DSi (Decrypted)": "Nintendo DSi (Decrypted)",
    "Nintendo DSi (Encrypted)": "Nintendo DSi (Encrypted)",
    "Nintendo DSi (Digital)": "Nintendo DSi (Digital)",
    
    # Nintendo 3DS series
    "Nintendo 3DS (Decrypted)": "Nintendo 3DS (Decrypted)",
    "Nintendo 3DS (Encrypted)": "Nintendo 3DS (Encrypted)",
    "Nintendo 3DS (Digital)": "Nintendo 3DS (Digital)",
    "Nintendo 3DS (Digital) (CDN)": "Nintendo 3DS (Digital CDN)",
    "Nintendo 3DS (Digital) (Pre-Install)": "Nintendo 3DS (Digital Pre-Install)",
    "Nintendo 3DS (Digital) (Dev ROMs)": "Nintendo 3DS (Digital Dev)",
    "Nintendo 3DS (Digital) (Updates and DLC) (Decrypted)": "Nintendo 3DS (Digital Updates DLC Decrypted)",
    "Nintendo 3DS (Digital) (Updates and DLC) (Encrypted)": "Nintendo 3DS (Digital Updates DLC Encrypted)",
    
    # New Nintendo 3DS series
    "Nintendo New 3DS (Decrypted)": "Nintendo New 3DS (Decrypted)",
    "Nintendo New 3DS (Encrypted)": "Nintendo New 3DS (Encrypted)",
    "Nintendo New 3DS (Digital)": "Nintendo New 3DS (Digital)",
    
    # Nintendo GameCube
    "Nintendo GameCube (NKit RVZ)": "Nintendo GameCube (NKit RVZ)",
    "Nintendo GameCube": "Nintendo GameCube",
    
    # Nintendo Wii
    "Nintendo Wii (NKit RVZ)": "Nintendo Wii (NKit RVZ)",
    "Nintendo Wii": "Nintendo Wii",
    
    # Other Nintendo platforms
    "Nintendo Pokemon Mini": "Nintendo Pokemon Mini",
    "Nintendo Virtual Boy": "Nintendo Virtual Boy"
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

# Supported languages for validation - now loaded from Settings.ini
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
    """Get Myrient URL for a specific platform - O(1) lookup"""
    return _PLATFORM_URL_MAP.get(platform, "")

def get_supported_platforms() -> list[str]:
    """Get list of supported platforms from MYRIENT_ALL_URLS - O(1) access"""
    return _SUPPORTED_PLATFORMS.copy()

def get_myrient_supported_platforms() -> list[str]:
    """Get list of platforms that have Myrient URLs - O(1) access"""
    return _SUPPORTED_PLATFORMS.copy()

async def get_supported_regions_from_settings() -> set[str]:
    """Get supported regions from Settings.ini"""
    from config.settings_manager import get_system_setting
    
    regions_str = await get_system_setting("supported_regions", "")
    if regions_str:
        regions = {r.strip() for r in regions_str.split(",") if r.strip()}
        return regions
    else:
        # Fallback to hardcoded list
        return SUPPORTED_REGIONS

async def get_supported_languages_from_settings() -> set[str]:
    """Get supported languages from Settings.ini"""
    from config.settings_manager import get_system_setting
    
    languages_str = await get_system_setting("supported_languages", "")
    if languages_str:
        languages = {l.strip() for l in languages_str.split(",") if l.strip()}
        return languages
    else:
        # Fallback to hardcoded list
        return SUPPORTED_LANGUAGES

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

def map_platform(platform: str) -> str:
    """Map a platform name to a standardized platform name with abbreviations while preserving important bracket info"""
    return PLATFORM_MAP.get(platform, platform)

def is_ignore_term(term: str) -> bool:
    """Check if a term should be ignored during parsing"""
    return term in IGNORE_TERMS
