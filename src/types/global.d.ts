// Global type declarations for the application

declare global {
  interface Window {
    electronAPI?: {
      selectDownloadDirectory?: () => Promise<string | null>;
      getUserSettings?: () => Promise<any>;
      getAppMetadata?: () => Promise<any>;
    };
    apiService?: any;
    showNotification?: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
    switchTheme?: (theme: string) => void;
  }
}

export {};
