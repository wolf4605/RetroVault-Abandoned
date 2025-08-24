const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectDownloadDirectory: () => ipcRenderer.invoke('select-download-directory'),
  apiRequest: (config) => ipcRenderer.invoke('api-request', config),
  onDownloadProgress: (callback) => {
    ipcRenderer.on('download-progress', callback);
    return () => ipcRenderer.removeAllListeners('download-progress');
  },
  // Navigation functions
  navigateToMain: () => ipcRenderer.invoke('navigate-to-main'),
  navigateToSplash: () => ipcRenderer.invoke('navigate-to-splash'),
  // Backend management
  restartBackend: () => ipcRenderer.invoke('restart-backend'),
  checkBackendStatus: () => ipcRenderer.invoke('check-backend-status'),
  // App metadata
  getAppMetadata: () => ipcRenderer.invoke('get-app-metadata'),
  // Force reload
  forceReload: () => ipcRenderer.invoke('force-reload'),
  // Full app restart (including backend)
  restartFullApp: () => ipcRenderer.invoke('restart-full-app'),
  // User settings
  getUserSettings: () => ipcRenderer.invoke('get-user-settings'),
  refreshUserSettings: () => ipcRenderer.invoke('refresh-user-settings')
});
