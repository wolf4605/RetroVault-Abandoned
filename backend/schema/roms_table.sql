-- ROMs Database Schema
-- This file defines the complete structure for the roms table

CREATE TABLE IF NOT EXISTS roms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    regions TEXT, 
    languages TEXT, 
    size TEXT,
    year TEXT,
    platform TEXT,
    date_uploaded TEXT,
    image_url TEXT,
    url TEXT,
    downloads_count INTEGER,
    file_hash TEXT,
    is_favorited INTEGER DEFAULT 0
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_roms_platform ON roms(platform);
CREATE INDEX IF NOT EXISTS idx_roms_name ON roms(name);
CREATE INDEX IF NOT EXISTS idx_roms_year ON roms(year);
CREATE INDEX IF NOT EXISTS idx_roms_is_favorited ON roms(is_favorited);

-- Example data structure:
-- regions: ["USA", "Europe", "Japan"]
-- languages: ["En", "Fr", "De", "Es", "It", "Nl", "Sv", "Da"]
-- 
-- Supported regions: USA, Europe, Japan, Korea, Australia, Taiwan, Germany, World
-- Supported languages: En, Fr, De, Es, It, Nl, Sv, Da, Ja, Ko, Zh, Pt, Ru, Pl, Tr,ctioted