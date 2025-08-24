import { useState, useCallback } from 'react';

export const useElectron = () => {
  const [isLoading, setIsLoading] = useState(false);

  const selectDownloadDirectory = useCallback(async (): Promise<string | null> => {
    setIsLoading(true);
    try {
      // Use electron IPC to open directory dialog
      if (window.electronAPI && window.electronAPI.selectDownloadDirectory) {
        const result = await window.electronAPI.selectDownloadDirectory();
        return result;
      } else {
        // Fallback for non-electron environment
        console.warn('Electron API not available, using fallback');
        return '/Downloads/ROMs';
      }
    } catch (error) {
      console.error('Error selecting download directory:', error);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    selectDownloadDirectory,
    isLoading
  };
};
