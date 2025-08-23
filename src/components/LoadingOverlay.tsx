import React from 'react';
import { RefreshCw, Database } from 'lucide-react';

interface LoadingOverlayProps {
  isVisible: boolean;
  message: string;
  progress?: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ 
  isVisible, 
  message, 
  progress 
}) => {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border rounded-lg p-8 shadow-lg max-w-md w-full mx-4">
        <div className="flex flex-col items-center space-y-4 text-center">
          {/* Icon */}
          <div className="relative">
            <Database className="h-12 w-12 text-primary" />
            <RefreshCw className="h-6 w-6 text-primary animate-spin absolute -top-1 -right-1" />
          </div>
          
          {/* Title */}
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Database Reload</h3>
            <p className="text-sm text-muted-foreground">{message}</p>
          </div>
          
          {/* Progress */}
          {progress && (
            <div className="w-full space-y-2">
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>{progress}</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div className="bg-primary h-2 rounded-full animate-pulse" style={{ width: '100%' }} />
              </div>
            </div>
          )}
          
          {/* Warning */}
          <div className="text-xs text-muted-foreground bg-muted/50 rounded-md p-3 w-full">
            <p>⚠️ The application is currently unresponsive</p>
            <p>Please wait for the process to complete...</p>
          </div>
        </div>
      </div>
    </div>
  );
};
