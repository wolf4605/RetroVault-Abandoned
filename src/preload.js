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
  restartAria2: () => ipcRenderer.invoke('restart-aria2'),
  checkBackendStatus: () => ipcRenderer.invoke('check-backend-status'),
  getBackendInfo: () => ipcRenderer.invoke('get-backend-info'),
  
  // Force reload
  forceReload: () => ipcRenderer.invoke('force-reload'),
  
  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  toggleMaximize: () => ipcRenderer.invoke('toggle-maximize'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  onWindowStateChange: (callback) => {
    ipcRenderer.on('window-state-changed', (event, isMaximized) => {
      callback(isMaximized);
    });
    return () => ipcRenderer.removeListener('window-state-changed', callback);
  },
  
  // File system
  selectDownloadDirectory: () => ipcRenderer.invoke('select-download-directory'),
  getDefaultDownloadPath: () => ipcRenderer.invoke('get-default-download-path'),
  ensureDirectoryExists: (dirPath) => ipcRenderer.invoke('ensure-directory-exists', dirPath),
  checkFileExists: (filePath) => ipcRenderer.invoke('check-file-exists', filePath),
  
  // API requests
  apiRequest: (request) => ipcRenderer.invoke('api-request', request),
  
  // Download progress events
  onDownloadProgress: (callback) => {
    ipcRenderer.on('download-progress', callback);
    return () => ipcRenderer.removeListener('download-progress', callback);
  },
  offDownloadProgress: (callback) => ipcRenderer.removeListener('download-progress', callback),
  
    // aria2 management
  aria2AddDownload: (params) => ipcRenderer.invoke('aria2-add-download', params),
  aria2GetStatus: (params) => ipcRenderer.invoke('aria2-get-status', params),
  aria2PauseDownload: (params) => ipcRenderer.invoke('aria2-pause-download', params),
  aria2ResumeDownload: (params) => ipcRenderer.invoke('aria2-resume-download', params),
  aria2RemoveDownload: (params) => ipcRenderer.invoke('aria2-remove-download', params),
  aria2RemoveDownloadResult: (params) => ipcRenderer.invoke('aria2-remove-download-result', params),
  aria2GetActiveDownloads: () => ipcRenderer.invoke('aria2-get-active-downloads'),
  aria2GetWaitingDownloads: () => ipcRenderer.invoke('aria2-get-waiting-downloads'),
  aria2TellStatus: (gid) => ipcRenderer.invoke('aria2-tell-status', gid),
  aria2TestConnection: () => ipcRenderer.invoke('aria2-test-connection'),
  readAria2Session: () => ipcRenderer.invoke('read-aria2-session'),
  getAria2DownloadPath: () => ipcRenderer.invoke('get-aria2-download-path'),
  
  // File operations
  deleteFile: (filePath) => ipcRenderer.invoke('delete-file', filePath)
});
