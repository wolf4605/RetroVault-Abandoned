import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Switch } from './ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Separator } from './ui/separator';

import { useSettingsCallbacks } from '../callbacks';
import { useElectron } from '../hooks/useElectron';
import { useTheme } from '../hooks/useTheme';
import { useDatabaseReload } from '../hooks/useDatabaseReload';
import { apiService } from '../services/api';
import { 
  Download, 
  Bell, 
  Palette, 
  HardDrive, 
  Shield, 
  Save,
  RotateCcw,
  Database,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
  onDownloadPathChange?: (path: string) => void;
}

interface UserSettings {
  // Download preferences
  autoDownload: boolean;
  downloadPath: string;
  extractZips: boolean;
  chunkSize: number; // Download chunk size in bytes
  
  // Notifications
  downloadNotifications: boolean;
  notificationPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  
  // Display preferences
  theme: string;
  showThumbnails: boolean;
  
  // Privacy & Security
  rememberFavorites: boolean;
}

export function Settings({ isOpen, onClose, onDownloadPathChange }: SettingsProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [settings, setSettings] = useState<UserSettings>({
    autoDownload: false,
    downloadPath: '/Downloads/ROMs',
    extractZips: true,
    chunkSize: 1024 * 1024, // 1MB default
    downloadNotifications: true,
    notificationPosition: 'bottom-right',
    theme: 'system',
    showThumbnails: true,
    rememberFavorites: true,
  });

  const { handleSettingChange, handleSave, handleReset } = useSettingsCallbacks(
    settings,
    setSettings,
    onClose
  );

  const { changeTheme } = useTheme();
  const { isReloading, progress, error, reloadDatabase } = useDatabaseReload();

  // Wrapper functions to handle loading state
  const handleSaveWithLoading = async () => {
    setIsLoading(true);
    try {
      await handleSave();
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetWithLoading = async () => {
    setIsLoading(true);
    try {
      await handleReset();
    } finally {
      setIsLoading(false);
    }
  };

  // Load settings from backend when component mounts
  useEffect(() => {
    const loadSettings = async () => {
      if (!isOpen) return;
      
      setIsInitialLoading(true);
      try {
        const backendSettings = await apiService.getUserSettings();
        if (backendSettings) {
                                // Convert backend settings to frontend format
            const frontendSettings: UserSettings = {
              autoDownload: false, // Not in backend
              downloadPath: backendSettings.download_path || '/Downloads/ROMs',
              extractZips: backendSettings.extract_zips || true,
              chunkSize: backendSettings.chunk_size || 1024 * 1024,
              downloadNotifications: backendSettings.show_download_progress || true,
              notificationPosition: 'bottom-right', // Not in backend
              theme: backendSettings.theme || 'system',
              showThumbnails: true, // Not in backend
              rememberFavorites: true, // Not in backend
            };
          setSettings(frontendSettings);
        }
      } catch (error) {
        console.error('Error loading settings:', error);
        // Keep default settings if loading fails
      } finally {
        setIsInitialLoading(false);
      }
    };

    loadSettings();
  }, [isOpen, setSettings]);

  const { selectDownloadDirectory } = useElectron();

  const handleChangeDownloadPath = async () => {
    const newPath = await selectDownloadDirectory();
    if (newPath) {
      handleSettingChange('downloadPath', newPath);
      // Update localStorage and notify parent component
      localStorage.setItem('downloadPath', newPath);
      onDownloadPathChange?.(newPath);
    }
  };



  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="p-2 rounded-full bg-primary/10">
              <Palette className="h-5 w-5 text-primary" />
            </div>
            User Settings
          </DialogTitle>
          <DialogDescription>
            Customize your ROM downloading experience and preferences.
          </DialogDescription>
        </DialogHeader>

        {isInitialLoading && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center z-10">
            <div className="flex items-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
              <span className="text-sm">Loading settings...</span>
            </div>
          </div>
        )}
        
        <div className="space-y-6 py-4">
          {/* Download Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-primary" />
              <h3 className="font-semibold">Download Preferences</h3>
            </div>
            
                         <div className="grid gap-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label>Auto-download on click</Label>
                  <p className="text-sm text-muted-foreground">
                    Start downloads immediately without confirmation
                  </p>
                </div>
                <Switch
                  checked={settings.autoDownload}
                  onCheckedChange={(checked) => handleSettingChange('autoDownload', checked)}
                  disabled={isLoading || isInitialLoading}
                />
              </div>

              <div className="space-y-2">
                <Label>Download Path</Label>
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm bg-muted px-3 py-1 rounded-md flex-1">
                    {settings.downloadPath}
                  </span>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleChangeDownloadPath}
                    disabled={isLoading || isInitialLoading}
                  >
                    Change
                  </Button>
                </div>
              </div>

              

              <div className="space-y-2">
                <Label>Download chunk size</Label>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Larger chunks can improve download speed but use more memory
                  </p>
                  <Select 
                    value={settings.chunkSize.toString()}
                    onValueChange={(value) => handleSettingChange('chunkSize', parseInt(value))}
                    disabled={isLoading || isInitialLoading}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="524288">512 KB (Conservative)</SelectItem>
                      <SelectItem value="1048576">1 MB (Recommended)</SelectItem>
                      <SelectItem value="2097152">2 MB (Fast)</SelectItem>
                      <SelectItem value="5242880">5 MB (Very Fast)</SelectItem>
                      <SelectItem value="10485760">10 MB (Maximum)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label>Extract downloaded files</Label>
                  <p className="text-sm text-muted-foreground">
                    Automatically extract ZIP files and delete the archive after successful extraction
                  </p>
                </div>
                <Switch
                  checked={settings.extractZips}
                  onCheckedChange={(checked) => handleSettingChange('extractZips', checked)}
                  disabled={isLoading || isInitialLoading}
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Notification Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              <h3 className="font-semibold">Notifications</h3>
            </div>
            
            <div className="grid gap-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label>Download notifications</Label>
                  <p className="text-sm text-muted-foreground">
                    Show progress and completion notifications
                  </p>
                </div>
                                 <Switch
                   checked={settings.downloadNotifications}
                   onCheckedChange={(checked) => handleSettingChange('downloadNotifications', checked)}
                   disabled={isLoading || isInitialLoading}
                 />
              </div>

              

              <div className="space-y-2">
                <Label>Notification position</Label>
                                 <Select 
                   value={settings.notificationPosition}
                   onValueChange={(value: any) => handleSettingChange('notificationPosition', value)}
                   disabled={isLoading || isInitialLoading}
                 >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="top-right">Top Right</SelectItem>
                    <SelectItem value="top-left">Top Left</SelectItem>
                    <SelectItem value="bottom-right">Bottom Right</SelectItem>
                    <SelectItem value="bottom-left">Bottom Left</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <Separator />

          {/* Display Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-primary" />
              <h3 className="font-semibold">Display & Interface</h3>
            </div>
            
            <div className="grid gap-4">
                             <div className="space-y-2">
                 <Label>Theme</Label>
                 <Select 
                   value={settings.theme}
                   onValueChange={(value: any) => {
                     handleSettingChange('theme', value);
                     changeTheme(value);
                   }}
                   disabled={isLoading || isInitialLoading}
                 >
                   <SelectTrigger>
                     <SelectValue />
                   </SelectTrigger>
                   <SelectContent>
                     <SelectItem value="system">🌙 System (Auto)</SelectItem>
                     
                     {/* Light Themes */}
                     <SelectItem value="light">☀️ Light (Default)</SelectItem>
                     <SelectItem value="dracula-light">🧛 Dracula Light</SelectItem>
                     <SelectItem value="blue-light">🔵 Blue Light</SelectItem>
                     <SelectItem value="green-light">🟢 Green Light</SelectItem>
                     <SelectItem value="purple-light">🟣 Purple Light</SelectItem>
                     <SelectItem value="orange-light">🟠 Orange Light</SelectItem>
                     
                     {/* Dark Themes */}
                     <SelectItem value="dark">🌑 Dark (Default)</SelectItem>
                     <SelectItem value="dracula-dark">🧛 Dracula Dark</SelectItem>
                     <SelectItem value="blue-dark">🔵 Blue Dark</SelectItem>
                     <SelectItem value="green-dark">🟢 Green Dark</SelectItem>
                     <SelectItem value="purple-dark">🟣 Purple Dark</SelectItem>
                     <SelectItem value="orange-dark">🟠 Orange Dark</SelectItem>
                   </SelectContent>
                 </Select>
               </div>

              

              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label>Show thumbnails</Label>
                  <p className="text-sm text-muted-foreground">
                    Display ROM cover images
                  </p>
                </div>
                                 <Switch
                   checked={settings.showThumbnails}
                   onCheckedChange={(checked) => handleSettingChange('showThumbnails', checked)}
                   disabled={isLoading || isInitialLoading}
                 />
              </div>
            </div>
          </div>

          

          {/* Privacy Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <h3 className="font-semibold">Privacy & Data</h3>
            </div>
            
            <div className="grid gap-4">
              

              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label>Remember favorites</Label>
                  <p className="text-sm text-muted-foreground">
                    Save your favorite ROMs locally
                  </p>
                </div>
                                 <Switch
                   checked={settings.rememberFavorites}
                   onCheckedChange={(checked) => handleSettingChange('rememberFavorites', checked)}
                   disabled={isLoading || isInitialLoading}
                 />
              </div>
            </div>
          </div>
        </div>

        {/* Database Management Section */}
        <div className="space-y-4 pt-4 border-t">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <h3 className="font-semibold">Database Management</h3>
          </div>
          
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Reload Database</Label>
                <p className="text-sm text-muted-foreground">
                  Clear existing database and fetch fresh ROM data from all sources. 
                  This process may take several minutes.
                </p>
              </div>
              
              {error && (
                <div className="flex items-center space-x-2 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}
              
              {progress && !error && (
                <div className="flex items-center space-x-2 p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-md">
                  <RefreshCw className="h-4 w-4 text-blue-600 dark:text-blue-400 animate-spin" />
                  <p className="text-sm text-blue-700 dark:text-blue-300">{progress}</p>
                </div>
              )}
              
              <Button
                onClick={reloadDatabase}
                disabled={isReloading || isLoading}
                variant="outline"
                className="w-full"
              >
                {isReloading ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Reloading Database...
                  </>
                ) : (
                  <>
                    <Database className="mr-2 h-4 w-4" />
                    Reload Database
                  </>
                )}
              </Button>
              
              <p className="text-xs text-muted-foreground text-center">
                ⚠️ This will make the app unresponsive during the process
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between pt-4 border-t">
          <Button 
            variant="outline" 
            onClick={handleResetWithLoading} 
            disabled={isLoading}
            className="flex items-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Reset to Default
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveWithLoading} 
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {isLoading ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
