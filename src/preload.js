const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // App metadata
  getAppMetadata: () => ipcRenderer.invoke('get-app-metadata'),
  
  // Navigation
  navigateToMain: () => ipcRenderer.invoke('navigate-to-main'),
  navigateToSplash: () => ipcRenderer.invoke('navigate-to-splash'),
  
  // Settings
  getUserSettings: () => ipcRenderer.invoke('get-user-settings'),
  refreshUserSettings: () => ipcRenderer.invoke('refresh-user-settings'),
  updateUserSettings: (settings) => ipcRenderer.invoke('update-user-settings', settings),
  
  // Backend management
  restartBackend: () => ipcRenderer.invoke('restart-backend'),
  restartFullApp: () => ipcRenderer.invoke('restart-full-app'),
  checkBackendStatus: () => ipcRenderer.invoke('check-backend-status'),
  
  // Force reload
  forceReload: () => ipcRenderer.invoke('force-reload'),
  
  // File system
  selectDownloadDirectory: () => ipcRenderer.invoke('select-download-directory'),
  
  // API requests
  apiRequest: (request) => ipcRenderer.invoke('api-request', request),
  
  // Download progress events
  onDownloadProgress: (callback) => {
    ipcRenderer.on('download-progress', callback);
    return () => ipcRenderer.removeListener('download-progress', callback);
  },
  offDownloadProgress: (callback) => ipcRenderer.removeListener('download-progress', callback)
});
