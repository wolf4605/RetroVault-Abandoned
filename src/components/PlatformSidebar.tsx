import React, { useState } from 'react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { Settings } from './Settings';
import { usePlatformSidebarCallbacks } from '../callbacks';
import { ChevronLeft, Menu, Github, Heart, Settings as SettingsIcon, Grid3X3 } from 'lucide-react';

interface Platform {
  id: string;
  name: string;
  icon: React.ReactNode;
}

interface PlatformSidebarProps {
  selectedPlatform: string;
  onPlatformSelect: (platform: string) => void;
  platforms: Platform[];
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function PlatformSidebar({
  selectedPlatform,
  onPlatformSelect,
  platforms,
  isCollapsed,
  onToggleCollapse
}: PlatformSidebarProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const { handleGithubClick, handleDonateClick, handleSettingsClick } = usePlatformSidebarCallbacks();

  return (
    <div className={`${isCollapsed ? 'w-16' : 'w-64'} bg-gradient-to-b from-sidebar to-sidebar/80 backdrop-blur-sm border-r border-sidebar-border/50 flex flex-col h-screen transition-all duration-300 ease-in-out shadow-xl fixed left-0 top-0 z-50`}>
      {/* Fixed Header Section */}
      <div className="flex-shrink-0 p-4 border-b border-sidebar-border/30">
        <div className="flex items-center justify-between">
          {!isCollapsed && (
            <div className="space-y-2">
              <h2 className="text-sidebar-foreground font-semibold">Platforms</h2>
              <p className="text-sm text-sidebar-foreground/70">Choose your gaming platform</p>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground h-8 w-8 ml-auto transition-all duration-300 hover:scale-110 rounded-full"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <Menu className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
      
      {/* Scrollable Platform Selection */}
      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-sidebar-accent scrollbar-track-transparent">
        <div className="p-4 space-y-2">
          {/* All Platforms Option */}
          <Button
            variant={selectedPlatform === "all" ? "default" : "ghost"}
            className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start gap-3'} transition-all duration-300 hover:scale-[1.02] ${
              selectedPlatform === "all" 
                ? 'bg-primary text-primary-foreground shadow-lg hover:shadow-xl' 
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-md'
            }`}
            onClick={() => onPlatformSelect("all")}
            title={isCollapsed ? "All Platforms" : undefined}
          >
            <Grid3X3 className="h-4 w-4" />
            {!isCollapsed && (
              <span className="flex-1 text-left font-medium">All Platforms</span>
            )}
          </Button>

          {platforms.map((platform) => (
            <Button
              key={platform.id}
              variant={selectedPlatform === platform.id ? "default" : "ghost"}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start gap-3'} transition-all duration-300 hover:scale-[1.02] ${
                selectedPlatform === platform.id 
                  ? 'bg-primary text-primary-foreground shadow-lg hover:shadow-xl' 
                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-md'
              }`}
              onClick={() => onPlatformSelect(platform.id)}
              title={isCollapsed ? platform.name : undefined}
            >
              {platform.icon}
              {!isCollapsed && (
                <span className="flex-1 text-left font-medium">{platform.name}</span>
              )}
            </Button>
          ))}
        </div>
      </div>

      {/* Fixed Bottom Section - Action Buttons and Version */}
      <div className="flex-shrink-0 p-4 space-y-3 border-t border-sidebar-border/30">
        {/* Separator */}
        {!isCollapsed && <Separator className="bg-sidebar-border/50" />}

        {/* Action Buttons */}
        <div className="space-y-3">
          <Button
            variant="outline"
            onClick={() => handleSettingsClick(setIsSettingsOpen)}
            className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start gap-3'} text-sidebar-foreground border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all duration-300 hover:scale-[1.02] hover:shadow-md`}
            title={isCollapsed ? 'Settings' : undefined}
          >
            <SettingsIcon className="h-4 w-4" />
            {!isCollapsed && <span className="font-medium">Settings</span>}
          </Button>

          <Button
            variant="outline"
            onClick={handleGithubClick}
            className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start gap-3'} text-sidebar-foreground border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all duration-300 hover:scale-[1.02] hover:shadow-md`}
            title={isCollapsed ? 'View on GitHub' : undefined}
          >
            <Github className="h-4 w-4" />
            {!isCollapsed && <span className="font-medium">View on GitHub</span>}
          </Button>

          <Button
            variant="outline"
            onClick={handleDonateClick}
            className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start gap-3'} text-red-500 border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-red-800 dark:hover:bg-red-900/20 dark:hover:text-red-400 transition-all duration-300 hover:scale-[1.02] hover:shadow-md`}
            title={isCollapsed ? 'Support the project' : undefined}
          >
            <Heart className="h-4 w-4" />
            {!isCollapsed && <span className="font-medium">Support Project</span>}
          </Button>
        </div>

        {/* Footer Info */}
        {!isCollapsed && (
          <div className="pt-4 border-t border-sidebar-border/50">
            <div className="text-xs text-sidebar-foreground/60 text-center space-y-1">
              <p>Nintendo ROM Downloader</p>
              <p className="text-sidebar-foreground/40">v1.0.0</p>
            </div>
          </div>
        )}
      </div>

      {/* Settings Dialog */}
      <Settings
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
