import React from 'react';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Tabs, TabsList, TabsTrigger } from './ui/tabs';
import { Badge } from './ui/badge';
import { Search, RefreshCw, Gamepad2, Heart, Download, List } from 'lucide-react';

import { ThemeToggle } from './ThemeToggle';

interface SearchBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedPlatform: string;
  onPlatformChange: (platform: string) => void;
  onReload?: () => void;
  isLoading?: boolean;
  sidebarCollapsed?: boolean;
  // Tab props
  activeTab: string;
  onTabChange: (tab: string) => void;
  displayedFilteredRoms: any[];
  favoritedRoms: any[];
  downloadedRoms: any[];
  filteredFavoritedRoms: any[];
  filteredDownloadedRoms: any[];
  // Download manager props
  onOpenDownloadManager?: () => void;
  activeDownloadCount?: number;
}

export function SearchBar({
  searchQuery,
  onSearchChange,
  selectedPlatform,
  onPlatformChange,
  onReload,
  isLoading = false,
  sidebarCollapsed = false,
  activeTab,
  onTabChange,
  displayedFilteredRoms,
  favoritedRoms,
  downloadedRoms,
  filteredFavoritedRoms,
  filteredDownloadedRoms,
  onOpenDownloadManager,
  activeDownloadCount = 0,
}: SearchBarProps) {
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Always update the input value to allow typing
    onSearchChange(value);
  };

  return (
    <div className={`fixed top-0 right-0 z-40 bg-background border-b border-border shadow-lg transition-all duration-300 ${activeTab === "browse" ? (sidebarCollapsed ? 'left-16' : 'left-64') : 'left-0'}`}>
      {/* Title Section */}
      <div className="p-4 border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-full bg-primary/10">
            <Gamepad2 className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-semibold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
              Nintendo ROM Downloader
            </h1>
            <p className="text-sm text-muted-foreground">
              Download and manage your favorite Nintendo handheld ROMs
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Section */}
      <div className="p-4 border-b border-border/50">
        <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
          <TabsList className="grid w-full grid-cols-3 bg-card shadow-lg border-0">
            <TabsTrigger
              value="browse"
              className="flex items-center gap-2 transition-all duration-300 hover:scale-[1.02]"
            >
              <Gamepad2 className="h-4 w-4" />
              Browse
              <Badge variant="secondary" className="ml-1 shadow-sm">
                {displayedFilteredRoms.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger
              value="favorites"
              className="flex items-center gap-2 transition-all duration-300 hover:scale-[1.02]"
            >
              <Heart className="h-4 w-4" />
              Favourites
              <Badge variant="secondary" className="ml-1 shadow-sm">
                {favoritedRoms.length > 0 && filteredFavoritedRoms.length !== favoritedRoms.length 
                  ? `${filteredFavoritedRoms.length}/${favoritedRoms.length}` 
                  : favoritedRoms.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger
              value="downloaded"
              className="flex items-center gap-2 transition-all duration-300 hover:scale-[1.02]"
            >
              <Download className="h-4 w-4" />
              Downloaded
              <Badge variant="secondary" className="ml-1 shadow-sm">
                {downloadedRoms.length > 0 && filteredDownloadedRoms.length !== downloadedRoms.length 
                  ? `${filteredDownloadedRoms.length}/${downloadedRoms.length}` 
                  : downloadedRoms.length}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Search Bar Section */}
      <div className="p-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder={
                activeTab === "browse" 
                  ? "Search ROMs (min. 4 characters)..." 
                  : activeTab === "favorites"
                  ? "Search favorites (min. 4 characters)..."
                  : "Search downloads (min. 4 characters)..."
              }
              value={searchQuery}
              onChange={handleSearchChange}
              className="pl-12 pr-4 h-10 text-base shadow-lg border-0 bg-input hover:shadow-xl transition-all duration-300 border-primary/20 focus:border-primary focus:ring-primary/20 rounded-xl"
            />
            {searchQuery.length > 0 && searchQuery.length < 4 && (
              <div className="absolute right-4 top-1/2 transform -translate-y-1/2 text-sm text-muted-foreground font-medium">
                {4 - searchQuery.length} more
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Download Manager Button */}
            {onOpenDownloadManager && (
              <button
                onClick={onOpenDownloadManager}
                className="p-2 bg-secondary text-secondary-foreground rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center h-10 w-10 relative"
                title="Download Manager"
              >
                <List className="h-4 w-4" />
                {activeDownloadCount > 0 && (
                  <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 text-xs bg-primary text-primary-foreground">
                    {activeDownloadCount}
                  </Badge>
                )}
              </button>
            )}
            {/* Theme Toggle */}
            <div className="h-10 w-10">
              <ThemeToggle className="h-10 w-10" />
            </div>
            {/* Reload Button */}
            {onReload && (
              <button
                onClick={onReload}
                disabled={isLoading}
                className="p-2 bg-primary text-primary-foreground rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center h-10 w-10"
                title="Reload ROMs (Ctrl+R)"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Platform Filter Row - Only show when not in browse tab (since sidebar handles it) */}
      {activeTab !== "browse" && (
        <div className="px-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Select value={selectedPlatform} onValueChange={onPlatformChange}>
              <SelectTrigger className="flex-1 sm:w-48 shadow-md border-0 bg-input hover:shadow-lg transition-all duration-300 border-primary/20 focus:border-primary focus:ring-primary/20 rounded-lg h-10">
                <SelectValue placeholder="All Platforms" />
              </SelectTrigger>
              <SelectContent className="bg-card border border-border shadow-xl">
                <SelectItem value="all">🎮 All Platforms</SelectItem>
                <SelectItem value="GBA">🟣 GBA</SelectItem>
                <SelectItem value="NDS">🔵 NDS</SelectItem>
                <SelectItem value="3DS">🟢 3DS</SelectItem>
                <SelectItem value="N64">🟡 N64</SelectItem>
                <SelectItem value="SNES">🟠 SNES</SelectItem>
                <SelectItem value="GBC">🔴 GBC</SelectItem>
                <SelectItem value="GB">⚫ GB</SelectItem>
                <SelectItem value="NES">🟤 NES</SelectItem>
                <SelectItem value="WII">🟦 WII</SelectItem>
                <SelectItem value="WIIU">🟪 WIIU</SelectItem>
                <SelectItem value="SWITCH">🟥 SWITCH</SelectItem>
                <SelectItem value="PSP">🟩 PSP</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  );
}