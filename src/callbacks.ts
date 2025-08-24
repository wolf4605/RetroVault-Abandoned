import { apiService } from './services/api';

// Settings callbacks
export const useSettingsCallbacks = (
  settings: any,
  setSettings: (settings: any) => void,
  onClose: () => void
) => {
  const handleSettingChange = (key: string, value: any) => {
    setSettings((prev: any) => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSave = async () => {
    try {
      // Convert frontend settings to backend format
      const backendSettings = {
        download_path: settings.downloadPath,
        theme: settings.theme,
        language: 'en', // Default language
        notification_duration: 5000, // Default duration
        auto_check_updates: true, // Default value
        enable_logging: true, // Default value
        log_level: 'INFO' // Default level
      };

      const response = await apiService.updateUserSettings(backendSettings);
      
      if (response && response.success) {
        // Show success notification
        if (window.showNotification) {
          window.showNotification('Settings saved successfully!', 'success');
        }
        onClose();
      } else {
        throw new Error('Failed to save settings');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      // Show error notification
      if (window.showNotification) {
        window.showNotification('Failed to save settings. Please try again.', 'error');
      }
    }
  };

  const handleReset = async () => {
    try {
      const response = await apiService.resetUserSettings();
      
      if (response && response.success) {
        // Reload settings from backend
        const backendSettings = await apiService.getUserSettings();
        if (backendSettings) {
          const frontendSettings = {
            autoDownload: false,
            downloadPath: backendSettings.download_path || '/Downloads/ROMs',
            extractZips: true,
            chunkSize: 1024 * 1024,
            downloadNotifications: true,
            notificationPosition: 'bottom-right',
            theme: backendSettings.theme || 'system',
            showThumbnails: true,
            rememberFavorites: true,
          };
          setSettings(frontendSettings);
        }
        
        // Show success notification
        if (window.showNotification) {
          window.showNotification('Settings reset to defaults!', 'success');
        }
      } else {
        throw new Error('Failed to reset settings');
      }
    } catch (error) {
      console.error('Error resetting settings:', error);
      // Show error notification
      if (window.showNotification) {
        window.showNotification('Failed to reset settings. Please try again.', 'error');
      }
    }
  };

  return {
    handleSettingChange,
    handleSave,
    handleReset
  };
};

// Platform sidebar callbacks
export const usePlatformSidebarCallbacks = () => {
  const handleGithubClick = () => {
    window.open('https://github.com/your-repo', '_blank');
  };

  const handleDonateClick = () => {
    window.open('https://your-donate-link', '_blank');
  };

  const handleSettingsClick = () => {
    // This will be handled by the parent component
  };

  return {
    handleGithubClick,
    handleDonateClick,
    handleSettingsClick
  };
};

// Image callbacks
export const useImageCallbacks = (setDidError: (error: boolean) => void) => {
  const handleError = () => {
    setDidError(true);
  };

  return {
    handleError
  };
};
