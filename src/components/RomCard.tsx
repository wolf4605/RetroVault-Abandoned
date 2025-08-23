import React from 'react';
import { Card, CardContent, CardFooter } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';

import { Heart } from 'lucide-react';
import DownloadButton from './DownloadButton';
import { formatRegionsWithFlags } from '../utils/regionUtils';
import { formatLanguagesWithFlags } from '../utils/languageUtils';
import { getPlatformConfig } from '../config/platforms';

export interface Rom {
  id: string;
  name: string;
  regions: string[];  // Multiple regions supported
  languages: string[];  // Multiple languages supported
  size: string;
  year: string;
  platform: string;
  dateUploaded: string;
  imageUrl: string;
  url: string;
  isFavorited: boolean;
  isDownloaded: boolean;
  downloadProgress?: number;
  isDownloading?: boolean;
}

interface RomCardProps {
  rom: Rom;
  onFavorite: (id: string) => void;
  onDownload: (id: string) => void;
  showDownloadButton?: boolean;
}

// Platform styling is now handled by the centralized platform configuration

export function RomCard({ rom, onFavorite, onDownload, showDownloadButton = true }: RomCardProps) {

  // Get platform configuration
  const platformConfig = getPlatformConfig(rom.platform);

  return (
    <Card className="overflow-hidden hover:shadow-xl transition-all duration-300 hover:scale-[1.02] floating-shadow border-0 bg-gradient-to-br from-card to-card/80 backdrop-blur-sm">
      <div className="aspect-square bg-gradient-to-br from-muted/50 to-muted overflow-hidden relative">
        <img
          src={rom.imageUrl}
          alt={rom.name}
          className="w-full h-full object-cover transition-transform duration-300 hover:scale-110"
        />
        {/* Platform Badge - Top Right */}
        <div className="absolute top-2 right-2">
          <div className={`${platformConfig.bg} px-3 py-1.5 rounded-full shadow-lg backdrop-blur-sm border border-white/20`}>
            <span className={`${platformConfig.text} font-bold text-sm tracking-wide`}>
              {rom.platform}
            </span>
          </div>
        </div>
        {/* Platform Corner Accent */}
        <div className={`absolute top-0 left-0 w-12 h-12 bg-gradient-to-br ${platformConfig.gradient} opacity-60`}></div>
      </div>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="space-y-2">
            <h3 className="line-clamp-2 font-semibold leading-tight">{rom.name}</h3>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="shadow-sm">
              {formatRegionsWithFlags(rom.regions)}
            </Badge>
            {/* Display multiple language badges */}
            {rom.languages && rom.languages.length > 0 ? (
              rom.languages.map((language, index) => (
                <Badge key={`${rom.id}-lang-${index}`} variant="outline" className="shadow-sm">
                  {formatLanguagesWithFlags([language])}
                </Badge>
              ))
            ) : (
              <Badge variant="outline" className="shadow-sm">
                ❓ Unknown
              </Badge>
            )}
          </div>
          <div className="space-y-1 text-sm">
            <p className="text-muted-foreground flex justify-between">
              <span>Size:</span> 
              <span className="font-medium">{rom.size}</span>
            </p>
            <p className="text-muted-foreground flex justify-between">
              <span>Uploaded:</span> 
              <span className="font-medium">{rom.dateUploaded}</span>
            </p>
          </div>
        </div>
      </CardContent>
      <CardFooter className="p-4 pt-0 space-y-3">
        <div className="flex gap-2 w-full">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onFavorite(rom.id)}
            className={`transition-all duration-300 hover:scale-105 ${
              rom.isFavorited 
                ? 'text-red-500 border-red-200 bg-red-50 dark:bg-red-500/10 shadow-md' 
                : 'hover:shadow-md'
            }`}
          >
            <Heart className={`h-4 w-4 ${rom.isFavorited ? 'fill-current' : ''}`} />
          </Button>
          {showDownloadButton && (
            <DownloadButton
              romId={rom.id}
              romName={rom.name}
              romUrl={rom.url}
              downloadPath={''}
              isDownloaded={rom.isDownloaded}
              className="flex-1 transition-all duration-300 hover:scale-[1.02] shadow-md hover:shadow-lg"
            />
          )}
        </div>
      </CardFooter>
    </Card>
  );
}
