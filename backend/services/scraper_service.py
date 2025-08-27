"""
Async Scraper Service for ROM Downloader
Handles web scraping of ROM data from various sources
Based on the provided Myrient scraper implementation
"""

import aiohttp
import asyncio
import logging
import re
import hashlib
from typing import List, Optional, Dict
from bs4 import BeautifulSoup
from datetime import datetime

from models.rom import ROM, ROMCreate
from services.rom_service import ROMService
from config.settings_manager import get_system_setting
from config.rom_sources import (
    get_myrient_urls, map_region, map_language, map_platform, is_ignore_term
)

logger = logging.getLogger(__name__)

class ROMData:
    """ROM data class matching the provided implementation"""
    def __init__(self, data: dict[str, str]) -> None:
        self._data: dict[str, str] = data
        x = self._get_region_and_language()
        self.name: str = self._set_name()
        self.url: str = self._set_url()
        self.image_url: str = ""
        self.upload_date: str = self._set_upload_date()
        self.size: str = self._set_size()
        self.year: str = self._set_year()
        self.is_fav: int = 0
        self.platform: str = self._set_platform()
        self.regions: list[str] = x[1]
        self.languages: list[str] = x[2]

    def _set_name(self) -> str:
        return self._data["name"]

    def _set_url(self) -> str:
        return self._data["url"]

    def _set_upload_date(self) -> str:
        return self._data["date"]

    def _set_size(self) -> str:
        return self._data["size"]

    def _set_year(self) -> str:
        return self._data["date"][:4]

    def _set_platform(self) -> str:
        return self._data["platform"]
    
    def _get_region_and_language(self) -> tuple[str, list[str], list[str]]:
        """
        Parse ROM name to extract regions and languages
        Expected format: "Game Name (Region1, Region2) (Lang1, Lang2)"
        Handles multiple regions and languages separated by commas
        """
        text = self._data["name"]
        
        # Find all parentheses groups in the filename
        paren_pattern = r'\(([^)]+)\)'
        matches = re.findall(paren_pattern, text)
        
        if len(matches) < 1:
            # If no match, return original name with N/A defaults
            return text.strip(), ["N/A"], ["N/A"]
        
        # Extract name (everything before the first parenthesis)
        name = re.split(r'\s*\(', text)[0].strip()
        
        # Try to determine which is region and which is language
        regions_raw = ""
        langs_raw = ""
        
        # Improved logic: analyze all parentheses to find languages and regions
        # Comprehensive region patterns for all countries and regions
        region_patterns = [
            # Major Regions
            'USA', 'United States', 'US', 'America', 'North America',
            'Europe', 'EU', 'European Union', 'European',
            'Asia', 'Asian', 'Asia-Pacific', 'APAC',
            'Africa', 'African',
            'South America', 'Latin America', 'LATAM',
            'Oceania', 'Pacific',
            'World', 'Worldwide', 'International', 'INT', 'Global',
            
            # North America
            'Canada', 'CA', 'Canadian',
            'Mexico', 'MX', 'Mexican',
            
            # Europe
            'Germany', 'DE', 'German',
            'France', 'FR', 'French',
            'United Kingdom', 'UK', 'GB', 'England', 'English', 'British',
            'Italy', 'IT', 'Italian',
            'Spain', 'ES', 'Spanish',
            'Netherlands', 'NL', 'Dutch',
            'Belgium', 'BE', 'Belgian',
            'Switzerland', 'CH', 'Swiss',
            'Austria', 'AT', 'Austrian',
            'Sweden', 'SE', 'Swedish',
            'Norway', 'NO', 'Norwegian',
            'Denmark', 'DK', 'Danish',
            'Finland', 'FI', 'Finnish',
            'Poland', 'PL', 'Polish',
            'Czech Republic', 'CZ', 'Czech',
            'Hungary', 'HU', 'Hungarian',
            'Romania', 'RO', 'Romanian',
            'Bulgaria', 'BG', 'Bulgarian',
            'Greece', 'GR', 'Greek',
            'Portugal', 'PT', 'Portuguese',
            'Ireland', 'IE', 'Irish',
            'Iceland', 'IS', 'Icelandic',
            'Luxembourg', 'LU', 'Luxembourgish',
            'Slovakia', 'SK', 'Slovak',
            'Slovenia', 'SI', 'Slovenian',
            'Croatia', 'HR', 'Croatian',
            'Serbia', 'RS', 'Serbian',
            'Bosnia', 'BA', 'Bosnian',
            'Montenegro', 'ME', 'Montenegrin',
            'Albania', 'AL', 'Albanian',
            'North Macedonia', 'MK', 'Macedonian',
            'Kosovo', 'XK', 'Kosovar',
            'Estonia', 'EE', 'Estonian',
            'Latvia', 'LV', 'Latvian',
            'Lithuania', 'LT', 'Lithuanian',
            'Malta', 'MT', 'Maltese',
            'Cyprus', 'CY', 'Cypriot',
            
            # Asia
            'Japan', 'JP', 'Japanese',
            'Korea', 'KR', 'South Korea', 'Korean',
            'North Korea', 'KP', 'North Korean',
            'China', 'CN', 'Chinese',
            'Taiwan', 'TW', 'Taiwanese',
            'Hong Kong', 'HK', 'Hong Kongese',
            'Macau', 'MO', 'Macanese',
            'India', 'IN', 'Indian',
            'Pakistan', 'PK', 'Pakistani',
            'Bangladesh', 'BD', 'Bangladeshi',
            'Sri Lanka', 'LK', 'Sri Lankan',
            'Nepal', 'NP', 'Nepalese',
            'Bhutan', 'BT', 'Bhutanese',
            'Maldives', 'MV', 'Maldivian',
            'Afghanistan', 'AF', 'Afghan',
            'Iran', 'IR', 'Iranian',
            'Iraq', 'IQ', 'Iraqi',
            'Syria', 'SY', 'Syrian',
            'Lebanon', 'LB', 'Lebanese',
            'Jordan', 'JO', 'Jordanian',
            'Israel', 'IL', 'Israeli',
            'Palestine', 'PS', 'Palestinian',
            'Saudi Arabia', 'SA', 'Saudi',
            'Yemen', 'YE', 'Yemeni',
            'Oman', 'OM', 'Omani',
            'UAE', 'United Arab Emirates', 'Emirati',
            'Qatar', 'QA', 'Qatari',
            'Kuwait', 'KW', 'Kuwaiti',
            'Bahrain', 'BH', 'Bahraini',
            'Thailand', 'TH', 'Thai',
            'Vietnam', 'VN', 'Vietnamese',
            'Laos', 'LA', 'Lao',
            'Cambodia', 'KH', 'Cambodian',
            'Myanmar', 'MM', 'Burmese',
            'Malaysia', 'MY', 'Malaysian',
            'Singapore', 'SG', 'Singaporean',
            'Indonesia', 'ID', 'Indonesian',
            'Philippines', 'PH', 'Filipino',
            'Brunei', 'BN', 'Bruneian',
            'East Timor', 'TL', 'Timorese',
            'Mongolia', 'MN', 'Mongolian',
            'Kazakhstan', 'KZ', 'Kazakh',
            'Uzbekistan', 'UZ', 'Uzbek',
            'Kyrgyzstan', 'KG', 'Kyrgyz',
            'Tajikistan', 'TJ', 'Tajik',
            'Turkmenistan', 'TM', 'Turkmen',
            'Azerbaijan', 'AZ', 'Azerbaijani',
            'Georgia', 'GE', 'Georgian',
            'Armenia', 'AM', 'Armenian',
            'Turkey', 'TR', 'Turkish',
            
            # Africa
            'South Africa', 'ZA', 'South African',
            'Egypt', 'EG', 'Egyptian',
            'Morocco', 'MA', 'Moroccan',
            'Algeria', 'DZ', 'Algerian',
            'Tunisia', 'TN', 'Tunisian',
            'Libya', 'LY', 'Libyan',
            'Sudan', 'SD', 'Sudanese',
            'South Sudan', 'SS', 'South Sudanese',
            'Ethiopia', 'ET', 'Ethiopian',
            'Eritrea', 'ER', 'Eritrean',
            'Somalia', 'SO', 'Somali',
            'Djibouti', 'DJ', 'Djiboutian',
            'Kenya', 'KE', 'Kenyan',
            'Uganda', 'UG', 'Ugandan',
            'Tanzania', 'TZ', 'Tanzanian',
            'Rwanda', 'RW', 'Rwandan',
            'Burundi', 'BI', 'Burundian',
            'Democratic Republic of Congo', 'DRC', 'Congolese',
            'Republic of Congo', 'CG', 'Congolese',
            'Central African Republic', 'CF', 'Central African',
            'Chad', 'TD', 'Chadian',
            'Niger', 'NE', 'Nigerien',
            'Nigeria', 'NG', 'Nigerian',
            'Cameroon', 'CM', 'Cameroonian',
            'Gabon', 'GA', 'Gabonese',
            'Equatorial Guinea', 'GQ', 'Equatorial Guinean',
            'Sao Tome and Principe', 'ST', 'Sao Tomean',
            'Mali', 'ML', 'Malian',
            'Burkina Faso', 'BF', 'Burkinabe',
            'Senegal', 'SN', 'Senegalese',
            'Gambia', 'GM', 'Gambian',
            'Guinea-Bissau', 'GW', 'Guinea-Bissauan',
            'Guinea', 'GN', 'Guinean',
            'Sierra Leone', 'SL', 'Sierra Leonean',
            'Liberia', 'LR', 'Liberian',
            'Ivory Coast', 'CI', 'Ivorian',
            'Ghana', 'GH', 'Ghanaian',
            'Togo', 'TG', 'Togolese',
            'Benin', 'BJ', 'Beninese',
            'Mauritania', 'MR', 'Mauritanian',
            'Cape Verde', 'CV', 'Cape Verdean',
            'Angola', 'AO', 'Angolan',
            'Namibia', 'NA', 'Namibian',
            'Botswana', 'BW', 'Botswanan',
            'Zimbabwe', 'ZW', 'Zimbabwean',
            'Zambia', 'ZM', 'Zambian',
            'Malawi', 'MW', 'Malawian',
            'Mozambique', 'MZ', 'Mozambican',
            'Madagascar', 'MG', 'Malagasy',
            'Comoros', 'KM', 'Comorian',
            'Seychelles', 'SC', 'Seychellois',
            'Mauritius', 'MU', 'Mauritian',
            'Lesotho', 'LS', 'Basotho',
            'Eswatini', 'SZ', 'Swazi',
            
            # South America
            'Brazil', 'BR', 'Brazilian',
            'Argentina', 'AR', 'Argentine',
            'Chile', 'CL', 'Chilean',
            'Peru', 'PE', 'Peruvian',
            'Colombia', 'CO', 'Colombian',
            'Venezuela', 'VE', 'Venezuelan',
            'Ecuador', 'EC', 'Ecuadorian',
            'Bolivia', 'BO', 'Bolivian',
            'Paraguay', 'PY', 'Paraguayan',
            'Uruguay', 'UY', 'Uruguayan',
            'Guyana', 'GY', 'Guyanese',
            'Suriname', 'SR', 'Surinamese',
            'French Guiana', 'GF', 'French Guianese',
            
            # Central America & Caribbean
            'Costa Rica', 'CR', 'Costa Rican',
            'Panama', 'PA', 'Panamanian',
            'Nicaragua', 'NI', 'Nicaraguan',
            'Honduras', 'HN', 'Honduran',
            'El Salvador', 'SV', 'Salvadoran',
            'Guatemala', 'GT', 'Guatemalan',
            'Belize', 'BZ', 'Belizean',
            'Cuba', 'CU', 'Cuban',
            'Jamaica', 'JM', 'Jamaican',
            'Haiti', 'HT', 'Haitian',
            'Dominican Republic', 'DO', 'Dominican',
            'Puerto Rico', 'PR', 'Puerto Rican',
            'Trinidad and Tobago', 'TT', 'Trinidadian',
            'Barbados', 'BB', 'Barbadian',
            'Bahamas', 'BS', 'Bahamian',
            'Grenada', 'GD', 'Grenadian',
            'Saint Lucia', 'LC', 'Saint Lucian',
            'Saint Vincent and the Grenadines', 'VC', 'Vincentian',
            'Antigua and Barbuda', 'AG', 'Antiguan',
            'Saint Kitts and Nevis', 'KN', 'Kittitian',
            'Dominica', 'DM', 'Dominican',
            
            # Oceania
            'Australia', 'AU', 'Australian',
            'New Zealand', 'NZ', 'New Zealander',
            'Papua New Guinea', 'PG', 'Papua New Guinean',
            'Fiji', 'FJ', 'Fijian',
            'Solomon Islands', 'SB', 'Solomon Islander',
            'Vanuatu', 'VU', 'Ni-Vanuatu',
            'New Caledonia', 'NC', 'New Caledonian',
            'French Polynesia', 'PF', 'French Polynesian',
            'Samoa', 'WS', 'Samoan',
            'American Samoa', 'AS', 'American Samoan',
            'Tonga', 'TO', 'Tongan',
            'Tuvalu', 'TV', 'Tuvaluan',
            'Kiribati', 'KI', 'I-Kiribati',
            'Nauru', 'NR', 'Nauruan',
            'Palau', 'PW', 'Palauan',
            'Marshall Islands', 'MH', 'Marshallese',
            'Micronesia', 'FM', 'Micronesian',
            'Northern Mariana Islands', 'MP', 'Northern Mariana Islander',
            'Guam', 'GU', 'Guamanian',
            
            # Other Territories
            'Greenland', 'GL', 'Greenlandic',
            'Faroe Islands', 'FO', 'Faroese',
            'Bermuda', 'BM', 'Bermudian',
            'Cayman Islands', 'KY', 'Caymanian',
            'British Virgin Islands', 'VG', 'British Virgin Islander',
            'US Virgin Islands', 'VI', 'US Virgin Islander',
            'Aruba', 'AW', 'Aruban',
            'Curacao', 'CW', 'Curacaoan',
            'Sint Maarten', 'SX', 'Sint Maartenian',
            'Falkland Islands', 'FK', 'Falkland Islander',
            'French Southern Territories', 'TF', 'French Southern Territorian',
            'Antarctica', 'AQ', 'Antarctic'
        ]
        language_patterns = [
            # Major Languages (ISO 639-1 codes and common names)
            'En', 'English',
            'Fr', 'French', 'Français',
            'De', 'German', 'Deutsch',
            'Es', 'Spanish', 'Español',
            'It', 'Italian', 'Italiano',
            'Pt', 'Portuguese', 'Português',
            'Ru', 'Russian', 'Русский',
            'Zh', 'Chinese', '中文',
            'Ja', 'Japanese', '日本語',
            'Ko', 'Korean', '한국어',
            'Ar', 'Arabic', 'العربية',
            'Hi', 'Hindi', 'हिन्दी',
            'Bn', 'Bengali', 'বাংলা',
            'Ur', 'Urdu', 'اردو',
            'Fa', 'Persian', 'فارسی',
            'Tr', 'Turkish', 'Türkçe',
            'Th', 'Thai', 'ไทย',
            'Vi', 'Vietnamese', 'Tiếng Việt',
            'Id', 'Indonesian', 'Bahasa Indonesia',
            'Ms', 'Malay', 'Bahasa Melayu',
            'Fil', 'Filipino', 'Tagalog',
            'Nl', 'Dutch', 'Nederlands',
            'Sv', 'Swedish', 'Svenska',
            'Da', 'Danish', 'Dansk',
            'No', 'Norwegian', 'Norsk',
            'Fi', 'Finnish', 'Suomi',
            'Pl', 'Polish', 'Polski',
            'Cs', 'Czech', 'Čeština',
            'Sk', 'Slovak', 'Slovenčina',
            'Hu', 'Hungarian', 'Magyar',
            'Ro', 'Romanian', 'Română',
            'Bg', 'Bulgarian', 'Български',
            'Hr', 'Croatian', 'Hrvatski',
            'Sr', 'Serbian', 'Српски',
            'Sl', 'Slovenian', 'Slovenščina',
            'Et', 'Estonian', 'Eesti',
            'Lv', 'Latvian', 'Latviešu',
            'Lt', 'Lithuanian', 'Lietuvių',
            'El', 'Greek', 'Ελληνικά',
            'He', 'Hebrew', 'עברית',
            'Uk', 'Ukrainian', 'Українська',
            'Be', 'Belarusian', 'Беларуская',
            'Kk', 'Kazakh', 'Қазақ',
            'Uz', 'Uzbek', 'O\'zbek',
            'Ky', 'Kyrgyz', 'Кыргызча',
            'Tj', 'Tajik', 'Тоҷикӣ',
            'Tm', 'Turkmen', 'Türkmençe',
            'Az', 'Azerbaijani', 'Azərbaycan',
            'Ka', 'Georgian', 'ქართული',
            'Hy', 'Armenian', 'Հայերեն',
            'Mn', 'Mongolian', 'Монгол',
            'Ne', 'Nepali', 'नेपाली',
            'Si', 'Sinhala', 'සිංහල',
            'My', 'Burmese', 'မြန်မာ',
            'Km', 'Khmer', 'ខ្មែរ',
            'Lo', 'Lao', 'ລາວ',
            'Am', 'Amharic', 'አማርኛ',
            'Sw', 'Swahili', 'Kiswahili',
            'Yor', 'Yoruba', 'Yorùbá',
            'Ig', 'Igbo', 'Igbo',
            'Hausa', 'هَوُسَ',
            'Zulu', 'isiZulu',
            'Xhosa', 'isiXhosa',
            'Af', 'Afrikaans',
            'Is', 'Icelandic', 'Íslenska',
            'Fo', 'Faroese', 'Føroyskt',
            'Ga', 'Irish', 'Gaeilge',
            'Cy', 'Welsh', 'Cymraeg',
            'Br', 'Breton', 'Brezhoneg',
            'Gd', 'Scottish Gaelic', 'Gàidhlig',
            'Mt', 'Maltese', 'Malti',
            'Eu', 'Basque', 'Euskara',
            'Ca', 'Catalan', 'Català',
            'Gl', 'Galician', 'Galego',
            'Ast', 'Asturian', 'Asturianu',
            'An', 'Aragonese', 'Aragonés',
            'Oc', 'Occitan', 'Occitan',
            'Co', 'Corsican', 'Corsu',
            'Fur', 'Friulian', 'Furlan',
            'Lad', 'Ladin', 'Ladin',
            'Rm', 'Romansh', 'Rumantsch',
            'Lb', 'Luxembourgish', 'Lëtzebuergesch',
            'Li', 'Limburgish', 'Limburgs',
            'Fy', 'West Frisian', 'Frysk',
            'St', 'Southern Sotho', 'Sesotho',
            'Tswana', 'Setswana',
            'Ts', 'Tsonga', 'Xitsonga',
            'Venda', 'Tshivenda',
            'Ndebele', 'isiNdebele',
            'Sesotho', 'Sesotho',
            'Setswana', 'Setswana',
            'Xitsonga', 'Xitsonga',
            'Tshivenda', 'Tshivenda',
            'isiNdebele', 'isiNdebele',
            'Quechua', 'Runa Simi',
            'Guarani', 'Avañe\'ẽ',
            'Aymara', 'Aymar aru',
            'Mapuche', 'Mapudungun',
            'Hawaiian', 'ʻŌlelo Hawaiʻi',
            'Maori', 'Te Reo Māori',
            'Samoan', 'Gagana Samoa',
            'Tongan', 'Lea faka-Tonga',
            'Fijian', 'Vosa Vakaviti',
            'Tahitian', 'Reo Tahiti',
            'Maori', 'Te Reo Māori',
            'Samoan', 'Gagana Samoa',
            'Tongan', 'Lea faka-Tonga',
            'Fijian', 'Vosa Vakaviti',
            'Tahitian', 'Reo Tahiti'
        ]
        
        def count_language_matches(text):
            """Count language matches more accurately"""
            parts = [part.strip() for part in text.split(',')]
            matches = 0
            for part in parts:
                # Check for exact matches first
                if part in language_patterns:
                    matches += 1
                elif '+' in part:
                    subparts = [subpart.strip() for subpart in part.split('+')]
                    for subpart in subparts:
                        if subpart in language_patterns:
                            matches += 1
            return matches
        
        def count_region_matches(text):
            """Count region matches more accurately"""
            parts = [part.strip() for part in text.split(',')]
            matches = 0
            for part in parts:
                # Check for exact matches first
                if part in region_patterns:
                    matches += 1
            return matches
        
        # Analyze each parenthesis
        language_candidates = []
        region_candidates = []
        
        for match in matches:
            lang_matches = count_language_matches(match)
            region_matches = count_region_matches(match)
            
            if lang_matches > 0:
                language_candidates.append((match, lang_matches))
            elif region_matches > 0:
                region_candidates.append((match, region_matches))
        
        # Select the best candidates
        if language_candidates:
            # Sort by number of matches (descending) and take the first
            language_candidates.sort(key=lambda x: x[1], reverse=True)
            langs_raw = language_candidates[0][0]
        else:
            langs_raw = "N/A"
        
        if region_candidates:
            # Sort by number of matches (descending) and take the first
            region_candidates.sort(key=lambda x: x[1], reverse=True)
            regions_raw = region_candidates[0][0]
        else:
            regions_raw = "N/A"
        
        # Handle single parenthesis case if no candidates found
        if len(matches) == 1:
            # Only one parenthesis - check if it's a region first, then language
            single = matches[0]
            if any(pattern in single for pattern in region_patterns):
                regions_raw = single
                langs_raw = "N/A"
            elif any(pattern in single for pattern in language_patterns):
                langs_raw = single
                regions_raw = "N/A"
            else:
                # If it doesn't look like a language or region, check if it's in ignore terms
                if is_ignore_term(single):
                    regions_raw = "N/A"
                    langs_raw = "N/A"
                else:
                    regions_raw = single
                    langs_raw = "N/A"

        # Process regions - handle multiple regions separated by commas
        regions = []
        if regions_raw and regions_raw != "N/A":
            for region in regions_raw.split(","):
                region_clean = region.strip()
                if region_clean:
                    if is_ignore_term(region_clean):
                        continue
                    
                    # Only map regions that contain "+" (like "Rev1+Rev2")
                    if "+" in region_clean:
                        parts = region_clean.split("+")
                        last_part = parts[-1].strip()
                        # For "+" cases, still use mapping but accept any result
                        mapped_region = map_region(last_part)
                        if mapped_region != "N/A" and mapped_region not in regions:
                            regions.append(mapped_region)
                    else:
                        # Use the region as-is without any mapping
                        if region_clean not in regions:
                            regions.append(region_clean)
        
        if not regions:
            regions = ["N/A"]
        
        # Process languages - handle multiple languages separated by commas
        languages = []
        if langs_raw and langs_raw != "N/A":
            for lang in langs_raw.split(","):
                lang_clean = lang.strip()
                if lang_clean:
                    if is_ignore_term(lang_clean):
                        continue
                    
                    # Handle "+X" format - keep only the last part after "+"
                    if "+" in lang_clean:
                        # Split by "+" and take only the last part
                        parts = lang_clean.split("+")
                        last_part = parts[-1].strip()  # Get the last part
                        # For "+" cases, still use mapping but accept any result
                        mapped_lang = map_language(last_part)
                        if mapped_lang != "N/A" and mapped_lang not in languages:
                            languages.append(mapped_lang)
                    else:
                        # Use the language as-is without any mapping
                        if lang_clean not in languages:
                            languages.append(lang_clean)
        
        if not languages:
            languages = ["N/A"]
            
        return (name, regions, languages)

class ScraperService:
    """Service for scraping ROM data from websites using multi-threaded approach"""
    
    def __init__(self, rom_service: ROMService):
        """
        Initialize scraper service
        
        Args:
            rom_service (ROMService): ROM service instance
        """
        self.rom_service = rom_service
        self.session = None
        
    async def _get_session(self) -> aiohttp.ClientSession:
        """Get or create aiohttp session with optimized settings"""
        if self.session is None or self.session.closed:
            # Create a shared session with connection pooling for better performance
            connector = aiohttp.TCPConnector(
                limit=100,  # Total connection pool size
                limit_per_host=30,  # Connections per host 
                ttl_dns_cache=300,  # DNS cache TTL
                use_dns_cache=True,
                keepalive_timeout=30,
                enable_cleanup_closed=True
            )
            
            timeout = aiohttp.ClientTimeout(total=60, connect=10, sock_read=30)
            
            self.session = aiohttp.ClientSession(
                connector=connector,
                timeout=timeout,
                headers={
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                }
            )
        return self.session
    
    async def close_session(self):
        """Close the aiohttp session"""
        if self.session and not self.session.closed:
            await self.session.close()
    
    def _generate_rom_id(self, name: str, platform: str) -> str:
        """Generate unique ROM ID"""
        # Create a hash from name and platform
        content = f"{name}_{platform}".lower()
        return hashlib.md5(content.encode()).hexdigest()[:12]
    
    async def format_date(self, date: str) -> str:
        """Format date from Myrient format to ISO format"""
        try:
            dt = datetime.strptime(date, "%d-%b-%Y %H:%M")
            # Convert it into desired format: YYYY-MM-DD
            formatted_date = dt.strftime("%Y-%m-%d")
            return formatted_date
        except Exception as e:
            logger.error(f"Error formatting date {date}: {e}")
            return datetime.now().strftime("%Y-%m-%d")
    
    async def scrap_single_platform_with_session(self, session: aiohttp.ClientSession, url: str, platform: str, max_retries: int = 2) -> list[dict[str, str]]:
        """Scrape a single platform URL using a shared session for better performance with retry mechanism"""
        roms: list[dict[str, str]] = []
        
        for attempt in range(max_retries + 1):
            try:
                # Set timeout for the request to handle slow responses
                timeout = aiohttp.ClientTimeout(total=30, connect=10)
                async with session.get(url, timeout=timeout) as response:
                    if response.status != 200:
                        logger.warning(f"Failed to fetch {url}: HTTP {response.status}")
                        return roms
                    soup = BeautifulSoup(await response.text(), "html.parser")
                # If we get here, the request was successful
                break
                
            except asyncio.TimeoutError:
                if attempt < max_retries:
                    logger.warning(f"Connection timeout for {url} (attempt {attempt + 1}/{max_retries + 1}), retrying...")
                    await asyncio.sleep(2 ** attempt)  # Exponential backoff
                    continue
                else:
                    logger.warning(f"Connection timeout for {url} after {max_retries + 1} attempts - platform {platform} will be skipped")
                    return roms
            except aiohttp.ClientConnectorError as e:
                if attempt < max_retries:
                    logger.warning(f"Connection error for {url} (attempt {attempt + 1}/{max_retries + 1}), retrying...: {e}")
                    await asyncio.sleep(2 ** attempt)  # Exponential backoff
                    continue
                else:
                    logger.warning(f"Connection error for {url} after {max_retries + 1} attempts - platform {platform} will be skipped: {e}")
                    return roms

            except aiohttp.ClientError as e:
                if attempt < max_retries:
                    logger.warning(f"Client error for {url} (attempt {attempt + 1}/{max_retries + 1}), retrying...: {e}")
                    await asyncio.sleep(2 ** attempt)  # Exponential backoff
                    continue
                else:
                    logger.warning(f"Client error for {url} after {max_retries + 1} attempts - platform {platform} will be skipped: {e}")
                    return roms
            except Exception as e:
                logger.error(f"Unexpected error processing {url} - platform {platform}: {e}")
                return roms

        # Process the successfully fetched content
        try:
            table = soup.find("table", id="list")
            if not table:
                logger.warning(f"No table found for {url}")
                return roms
                
            rows = table.find_all("tr")
            if len(rows) < 3:
                logger.warning(f"Not enough rows in table for {url}")
                return roms
                
            for row in rows[2:]:  # Skip header rows
                try:
                    link_cell = row.find("td", class_="link")
                    size_cell = row.find("td", class_="size")
                    date_cell = row.find("td", class_="date")
                    
                    if not link_cell or not size_cell or not date_cell:
                        continue
                        
                    link_tag = link_cell.find("a")
                    if not link_tag:
                        continue
                        
                    name = link_tag.text.strip()
                    size = size_cell.text.strip()
                    date_str = date_cell.text.strip()
                    
                    # Skip files that don't have .zip or .wbfs extensions
                    if not (name.lower().endswith('.zip') or name.lower().endswith('.wbfs')):
                        continue
                    
                    # Create ROM object to parse regions and languages
                    rom_obj = ROMData({
                        "name": name,
                        "url": url + link_tag.get("href", ""),
                        "size": size,
                        "date": date_str,
                        "year": date_str,  # Use date as year for now
                        "platform": platform
                    })
                    
                    date = await self.format_date(date_str)
                    
                    rom = {
                        "name": rom_obj.name,
                        "url": rom_obj.url,
                        "size": rom_obj.size,
                        "date": date,
                        "platform": map_platform(rom_obj.platform),
                        "regions": rom_obj.regions,
                        "languages": rom_obj.languages
                    }
                    roms.append(rom)
                    
                except Exception as e:
                    logger.error(f"Error processing row in {url}: {e}")
                    continue
                    
        except Exception as e:
            logger.error(f"Error processing content from {url} - platform {platform}: {e}")
        
        return roms
    
    async def scrap_roms_batch(self, batch_size: int = 10) -> list[dict[str, str]]:
        """Advanced multi-threaded scraping with batch processing for large datasets"""
        # Get Myrient URLs from the configuration module
        urls: list[tuple[str, str]] = get_myrient_urls()
        
        logger.info(f"Starting batch concurrent scraping of {len(urls)} platforms...")
        start_time = asyncio.get_event_loop().time()
        
        all_roms: list[dict[str, str]] = []
        
        session = await self._get_session()
        
        try:
            # Process URLs in batches for better memory management
            for i in range(0, len(urls), batch_size):
                batch = urls[i:i + batch_size]
                logger.info(f"Processing batch {i//batch_size + 1}/{(len(urls) + batch_size - 1)//batch_size} ({len(batch)} platforms)")
                
                # Create tasks for current batch
                tasks = [self.scrap_single_platform_with_session(session, url, platform) for url, platform in batch]
                
                # Execute batch concurrently
                results = await asyncio.gather(*tasks, return_exceptions=True)
                
                # Process batch results
                successful_platforms = 0
                failed_platforms = 0
                
                for j, result in enumerate(results):
                    if isinstance(result, Exception):
                        failed_platforms += 1
                        logger.warning(f"Failed to scrape platform {batch[j][1]} ({batch[j][0]}): {result}")
                    elif isinstance(result, list):
                        successful_platforms += 1
                        all_roms.extend(result)
                        logger.info(f"Successfully scraped {len(result)} ROMs from {batch[j][1]}")
                    else:
                        failed_platforms += 1
                        logger.warning(f"Unexpected result type for platform {batch[j][1]}: {type(result)}")
                
                logger.info(f"Batch {i//batch_size + 1}: {successful_platforms} successful, {failed_platforms} failed platforms")
                
                # Small delay between batches to be respectful to the server
                if i + batch_size < len(urls):
                    await asyncio.sleep(0.5)
        
        finally:
            await self.close_session()
        
        end_time = asyncio.get_event_loop().time()
        duration = end_time - start_time
        logger.info(f"Total ROMs scraped: {len(all_roms)} in {duration:.2f} seconds")
        logger.info(f"Average speed: {len(all_roms)/duration:.1f} ROMs/second")
        return all_roms
    
    async def scrape_roms_from_website(self, website_url: str, platform: str, max_pages: int = 10) -> List[ROM]:
        """
        Scrape ROMs from a website using the multi-threaded approach
        
        Args:
            website_url (str): Website URL to scrape
            platform (str): Platform to scrape for
            max_pages (int): Maximum number of pages to scrape (not used for Myrient)
            
        Returns:
            List[ROM]: List of scraped ROMs
        """
        scraped_roms = []
        
        try:
            # Check if this is Myrient server
            if "myrient.erista.me" in website_url:
                # Use the new direct scraping and processing approach for Myrient
                result = await self.scrap_and_process_roms_directly()
                
                logger.info(f"Scraping completed. Total ROMs processed: {result['total_roms_processed']}")
                
                # Get the recently created ROMs for compatibility
                if result['total_roms_processed'] > 0:
                    scraped_roms = await self.rom_service.get_recent_roms(result['total_roms_processed'])
                else:
                    scraped_roms = []
                
                return scraped_roms
            else:
                # For other websites, use the generic approach
                return await self._scrape_generic_website(website_url, platform, max_pages)
                
        except Exception as e:
            logger.error(f"Error in scrape_roms_from_website: {e}")
            return scraped_roms
    
    async def _scrape_generic_website(self, website_url: str, platform: str, max_pages: int = 10) -> List[ROM]:
        """Generic scraping for non-Myrient websites"""
        scraped_roms = []
        
        try:
            session = await self._get_session()
            
            for page in range(1, max_pages + 1):
                try:
                    # Construct page URL (customize based on website structure)
                    page_url = f"{website_url}/page/{page}" if page > 1 else website_url
                    
                    logger.info(f"Scraping page {page}: {page_url}")
                    
                    async with session.get(page_url) as response:
                        if response.status != 200:
                            logger.warning(f"Failed to fetch page {page}: {response.status}")
                            break
                        
                        content = await response.text()
                        soup = BeautifulSoup(content, 'html.parser')
                        
                        # Find ROM elements (customize selector based on website)
                        rom_elements = soup.find_all('div', class_='rom-item') or \
                                     soup.find_all('article') or \
                                     soup.find_all('div', class_='game-item')
                        
                        if not rom_elements:
                            logger.info(f"No ROM elements found on page {page}")
                            break
                        
                        page_roms = []
                        for element in rom_elements:
                            rom_data = await self._parse_generic_rom_data(element, platform)
                            if rom_data:
                                # Check if ROM already exists
                                existing_rom = await self.rom_service.get_rom_by_id(rom_data.id)
                                if not existing_rom:
                                    # Create new ROM
                                    created_rom = await self.rom_service.create_rom(rom_data)
                                    if created_rom:
                                        page_roms.append(created_rom)
                                        scraped_roms.append(created_rom)
                                        logger.info(f"Scraped ROM: {created_rom.name}")
                                    else:
                                        logger.warning(f"Failed to create ROM: {rom_data.name}")
                                else:
                                    pass
                        
                        logger.info(f"Page {page}: Found {len(page_roms)} new ROMs")
                        
                        # If no new ROMs found, stop scraping
                        if not page_roms:
                            logger.info(f"No new ROMs found on page {page}, stopping")
                            break
                        
                        # Add delay between requests
                        await asyncio.sleep(1)
                        
                except Exception as e:
                    logger.error(f"Error scraping page {page}: {e}")
                    break
            
            logger.info(f"Scraping completed. Total new ROMs: {len(scraped_roms)}")
            return scraped_roms
            
        except Exception as e:
            logger.error(f"Error in _scrape_generic_website: {e}")
            return scraped_roms
    
    async def _parse_generic_rom_data(self, element, platform: str) -> Optional[ROMCreate]:
        """
        Parse ROM data using generic parser for other websites
        
        Args:
            element: BeautifulSoup element
            platform (str): Platform name
            
        Returns:
            Optional[ROMCreate]: Parsed ROM data or None
        """
        try:
            # Extract name
            name_elem = element.find('h3') or element.find('h2') or element.find('a')
            if not name_elem:
                return None
            
            name = name_elem.get_text(strip=True)
            if not name:
                return None
            
            # Generate ID
            rom_id = self._generate_rom_id(name, platform)
            
            # Extract other data (customize based on website structure)
            size = ""
            year = ""
            regions = []
            languages = []
            image_url = ""
            url = ""
            
            # Try to extract size
            size_elem = element.find(text=re.compile(r'\d+\.?\d*\s*(MB|GB|KB)', re.I))
            if size_elem:
                size = str(size_elem).strip()
            
            # Try to extract year
            year_elem = element.find(text=re.compile(r'\b(19|20)\d{2}\b'))
            if year_elem:
                year = str(year_elem).strip()
            
            # Try to extract regions
            region_text = element.get_text()
            supported_regions = await get_system_setting("supported_regions", [])
            for region in supported_regions:
                if region.lower() in region_text.lower():
                    regions.append(region)
            
            # Try to extract languages
            language_text = element.get_text()
            supported_languages = await get_system_setting("supported_languages", [])
            for lang in supported_languages:
                if lang.lower() in language_text.lower():
                    languages.append(lang)
            
            # Try to extract image URL
            img_elem = element.find('img')
            if img_elem and img_elem.get('src'):
                image_url = img_elem['src']
            
            # Try to extract URL
            link_elem = element.find('a')
            if link_elem and link_elem.get('href'):
                url = link_elem['href']
            
            return ROMCreate(
                id=rom_id,
                name=name,
                regions=regions,
                languages=languages,
                size=size,
                year=year,
                platform=platform,
                date_uploaded=datetime.now().isoformat(),
                image_url=image_url,
                url=url
            )
            
        except Exception as e:
            logger.error(f"Error parsing generic ROM data: {e}")
            return None
    
    async def scrape_rom_details(self, rom_url: str) -> Optional[ROMCreate]:
        """
        Scrape detailed ROM information from a specific URL
        
        Args:
            rom_url (str): ROM detail page URL
            
        Returns:
            Optional[ROMCreate]: Detailed ROM data or None
        """
        try:
            session = await self._get_session()
            
            async with session.get(rom_url) as response:
                if response.status != 200:
                    logger.error(f"Failed to fetch ROM details: {response.status}")
                    return None
                
                content = await response.text()
                soup = BeautifulSoup(content, 'html.parser')
                
                # Extract detailed information (customize based on website structure)
                name = ""
                platform = ""
                size = ""
                year = ""
                regions = []
                languages = []
                image_url = ""
                
                # Extract name
                name_elem = soup.find('h1') or soup.find('h2')
                if name_elem:
                    name = name_elem.get_text(strip=True)
                
                # Extract platform
                platform_elem = soup.find(text=re.compile(r'platform|console', re.I))
                if platform_elem:
                    platform = str(platform_elem).strip()
                
                # Extract size
                size_elem = soup.find(text=re.compile(r'\d+\.?\d*\s*(MB|GB|KB)', re.I))
                if size_elem:
                    size = str(size_elem).strip()
                
                # Extract year
                year_elem = soup.find(text=re.compile(r'\b(19|20)\d{2}\b'))
                if year_elem:
                    year = str(year_elem).strip()
                
                # Extract regions and languages
                content_text = soup.get_text()
                supported_regions = await get_system_setting("supported_regions", [])
                supported_languages = await get_system_setting("supported_languages", [])
                
                for region in supported_regions:
                    if region.lower() in content_text.lower():
                        regions.append(region)
                
                for lang in supported_languages:
                    if lang.lower() in content_text.lower():
                        languages.append(lang)
                
                # Extract image
                img_elem = soup.find('img')
                if img_elem and img_elem.get('src'):
                    image_url = img_elem['src']
                
                if not name:
                    logger.warning("No name found in ROM details")
                    return None
                
                rom_id = self._generate_rom_id(name, platform)
                
                return ROMCreate(
                    id=rom_id,
                    name=name,
                    regions=regions,
                    languages=languages,
                    size=size,
                    year=year,
                    platform=platform,
                    date_uploaded=datetime.now().isoformat(),
                    image_url=image_url,
                    url=rom_url
                )
                
        except Exception as e:
            logger.error(f"Error scraping ROM details from {rom_url}: {e}")
            return None
    
    async def scrape_multiple_platforms(self, website_url: str, platforms: List[str], max_pages: int = 5) -> Dict[str, List[ROM]]:
        """
        Scrape ROMs for multiple platforms
        
        Args:
            website_url (str): Base website URL
            platforms (List[str]): List of platforms to scrape
            max_pages (int): Maximum pages per platform
            
        Returns:
            Dict[str, List[ROM]]: ROMs organized by platform
        """
        results = {}
        
        for platform in platforms:
            try:
                logger.info(f"Scraping platform: {platform}")
                platform_url = f"{website_url}/{platform.lower()}"
                roms = await self.scrape_roms_from_website(platform_url, platform, max_pages)
                results[platform] = roms
                
                # Add delay between platforms
                await asyncio.sleep(2)
                
            except Exception as e:
                logger.error(f"Error scraping platform {platform}: {e}")
                results[platform] = []
        
        return results

    async def process_roms_to_database(self, rom_data_list: list[dict[str, str]]) -> int:
        """
        Memory efficient processing of ROMs with transaction batching
        Processes ROMs in chunks of 10000 to balance memory usage and performance
        Optimized for large datasets (1M+ ROMs)
        """
        chunk_size = 10000
        total_processed = 0
        total_chunks = (len(rom_data_list) + chunk_size - 1) // chunk_size
        
        logger.info(f"Starting memory-efficient processing of {len(rom_data_list)} ROMs in {total_chunks} chunks")
        
        for chunk_index in range(0, len(rom_data_list), chunk_size):
            chunk = rom_data_list[chunk_index:chunk_index + chunk_size]
            chunk_num = (chunk_index // chunk_size) + 1
            
            logger.info(f"Processing chunk {chunk_num}/{total_chunks} ({len(chunk)} ROMs)")
            
            # Use transaction for each chunk
            chunk_processed = 0
            try:
                # Start database transaction for this chunk
                async with self.rom_service.database.transaction():
                    for rom_data in chunk:
                        try:
                            # Generate ROM ID
                            rom_id = self._generate_rom_id(rom_data["name"], rom_data["platform"])
                            
                            # Create ROMCreate object
                            rom_create = ROMCreate(
                                id=rom_id,
                                name=rom_data["name"],
                                regions=rom_data["regions"] if isinstance(rom_data["regions"], list) else [rom_data["regions"]],
                                languages=rom_data["languages"] if isinstance(rom_data["languages"], list) else [rom_data["languages"]],
                                size=rom_data["size"],
                                year=rom_data["date"][:4],  # Extract year from date
                                platform=map_platform(rom_data["platform"]),
                                date_uploaded=rom_data["date"],
                                image_url="",  # Myrient doesn't have images
                                url=rom_data["url"]
                            )
                            
                            # Check if ROM already exists
                            existing_rom = await self.rom_service.get_rom_by_id(rom_create.id)
                            if not existing_rom:
                                # Create new ROM
                                created_rom = await self.rom_service.create_rom(rom_create)
                                if created_rom:
                                    chunk_processed += 1
                            else:
                                # ROM already exists, skip
                                pass
                                
                        except Exception as e:
                            logger.error(f"Error processing ROM {rom_data.get('name', 'Unknown')}: {e}")
                            continue
                
                # Transaction committed successfully
                total_processed += chunk_processed
                logger.info(f"Chunk {chunk_num}/{total_chunks} completed: {chunk_processed} new ROMs processed")
                
            except Exception as e:
                logger.error(f"Error processing chunk {chunk_num}/{total_chunks}: {e}")
                # Continue with next chunk even if this one failed
                continue
            
            finally:
                # Free memory after each chunk
                del chunk
        
        logger.info(f"Memory-efficient processing completed: {total_processed} new ROMs processed out of {len(rom_data_list)} total")
        return total_processed

    async def scrap_and_process_roms_directly(self, batch_size: int = 10, db_batch_size: int = 10000) -> dict[str, int]:
        """
        Scrape ROMs and process them directly to database in batches
        This eliminates the need to hold all ROMs in memory
        
        Args:
            batch_size (int): Number of platforms to scrape concurrently
            db_batch_size (int): Number of ROMs to process to database before next batch
            
        Returns:
            dict[str, int]: Statistics about the scraping operation
        """
        # Get Myrient URLs from the configuration module
        urls: list[tuple[str, str]] = get_myrient_urls()
        
        logger.info(f"Starting direct scraping and processing of {len(urls)} platforms...")
        logger.info(f"Database batch size: {db_batch_size} ROMs")
        
        start_time = asyncio.get_event_loop().time()
        total_roms_scraped = 0
        total_roms_processed = 0
        current_batch: list[dict[str, str]] = []
        
        session = await self._get_session()
        
        try:
            # Process URLs in batches for better memory management
            for i in range(0, len(urls), batch_size):
                batch = urls[i:i + batch_size]
                logger.info(f"Processing batch {i//batch_size + 1}/{(len(urls) + batch_size - 1)//batch_size} ({len(batch)} platforms)")
                
                # Create tasks for current batch
                tasks = [self.scrap_single_platform_with_session(session, url, platform) for url, platform in batch]
                
                # Execute batch concurrently
                results = await asyncio.gather(*tasks, return_exceptions=True)
                
                # Process batch results and add to current database batch
                for j, result in enumerate(results):
                    if isinstance(result, Exception):
                        logger.error(f"Error in platform {batch[j][1]}: {result}")
                    else:
                        total_roms_scraped += len(result)
                        current_batch.extend(result)
                        logger.info(f"Scraped {len(result)} ROMs from {batch[j][1]}")
                        
                        # Process to database if we've reached the batch size
                        if len(current_batch) >= db_batch_size:
                            processed_count = await self._process_rom_batch_to_db(current_batch)
                            total_roms_processed += processed_count
                            current_batch = []  # Clear the batch
                            logger.info(f"Processed {processed_count} ROMs to database (Total: {total_roms_processed})")
                
                # Small delay between batches to be respectful to the server
                if i + batch_size < len(urls):
                    await asyncio.sleep(0.5)
            
            # Process any remaining ROMs in the final batch
            if current_batch:
                processed_count = await self._process_rom_batch_to_db(current_batch)
                total_roms_processed += processed_count
                logger.info(f"Final batch: Processed {processed_count} ROMs to database (Total: {total_roms_processed})")
        
        finally:
            await self.close_session()
        
        end_time = asyncio.get_event_loop().time()
        duration = end_time - start_time
        
        logger.info("Direct scraping completed:")
        logger.info(f"  - Total ROMs scraped: {total_roms_scraped}")
        logger.info(f"  - Total ROMs processed to database: {total_roms_processed}")
        logger.info(f"  - Time taken: {duration:.2f} seconds")
        logger.info(f"  - Average speed: {total_roms_scraped/duration:.1f} ROMs/second")
        
        return {
            "total_roms_scraped": total_roms_scraped,
            "total_roms_processed": total_roms_processed,
            "duration": duration,
            "platforms": [platform for _, platform in urls]
        }
    
    async def _process_rom_batch_to_db(self, rom_batch: list[dict[str, str]]) -> int:
        """
        Process a batch of ROMs directly to the database using true batch operations
        
        Args:
            rom_batch (list[dict[str, str]]): Batch of ROM data to process
            
        Returns:
            int: Number of ROMs successfully processed
        """
        if not rom_batch:
            return 0
            
        try:
            # Convert ROM data to ROMCreate objects
            roms_to_create = []
            for rom_data in rom_batch:
                try:
                    # Generate ROM ID
                    rom_id = self._generate_rom_id(rom_data["name"], rom_data["platform"])
                    
                    # Create ROMCreate object
                    rom_create = ROMCreate(
                        id=rom_id,
                        name=rom_data["name"],
                        regions=rom_data["regions"] if isinstance(rom_data["regions"], list) else [rom_data["regions"]],
                        languages=rom_data["languages"] if isinstance(rom_data["languages"], list) else [rom_data["languages"]],
                        size=rom_data["size"],
                        year=rom_data["date"][:4],  # Extract year from date
                        platform=map_platform(rom_data["platform"]),
                        date_uploaded=rom_data["date"],
                        image_url="",  # Myrient doesn't have images
                        url=rom_data["url"]
                    )
                    
                    roms_to_create.append(rom_create)
                        
                except Exception as e:
                    logger.error(f"Error preparing ROM {rom_data.get('name', 'Unknown')}: {e}")
                    continue
            
            # Use batch create operation
            if roms_to_create:
                processed_count = await self.rom_service.create_roms_batch(roms_to_create)
                logger.info(f"Batch processed: {processed_count} new ROMs out of {len(rom_batch)} total")
                return processed_count
            else:
                logger.warning("No valid ROMs to process in batch")
                return 0
            
        except Exception as e:
            logger.error(f"Error processing ROM batch: {e}")
            return 0
