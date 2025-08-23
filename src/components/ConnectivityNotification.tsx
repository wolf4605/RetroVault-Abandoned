import React, { useEffect } from 'react';
import { Button } from './ui/button';
import { WifiOff, RefreshCw, AlertTriangle, Wifi } from 'lucide-react';
import { toast } from 'sonner';

interface ConnectivityNotificationProps {
  isOnline: boolean;
  isChecking: boolean;
  retryCount: number;
  onRetry: () => Promise<boolean>;
  onReload: () => void;
}

export function ConnectivityNotification({
  isOnline,
  isChecking,
  retryCount,
  onRetry,
  onReload
}: ConnectivityNotificationProps) {
  const handleRetry = async () => {
    try {
      const result = await onRetry();
      if (result) {
        toast.success('Connection restored!', {
          icon: <Wifi className="h-4 w-4" />,
          duration: 3000,
        });
      } else {
        toast.error('Still no connection. Please check your internet.', {
          duration: 5000,
        });
      }
    } catch (error) {
      toast.error('Failed to check connection');
    }
  };

  const handleReload = () => {
    toast.info('Reloading application...', {
      duration: 2000,
    });
    setTimeout(() => {
      onReload();
    }, 1000);
  };

  // Show toast notifications for connectivity changes
  useEffect(() => {
    if (!isOnline && !isChecking && retryCount === 1) {
      // First time going offline
      toast.error('Connection lost', {
        icon: <WifiOff className="h-4 w-4" />,
        description: 'Please check your internet connection',
        action: {
          label: 'Retry',
          onClick: handleRetry,
        },
        duration: Infinity, // Keep showing until resolved
        id: 'connectivity-error',
      });
    } else if (isOnline && retryCount > 0) {
      // Coming back online
      toast.dismiss('connectivity-error');
      toast.success('Connection restored!', {
        icon: <Wifi className="h-4 w-4" />,
        duration: 3000,
      });
    }
  }, [isOnline, isChecking, retryCount]);

  // Show persistent popup when offline
  if (!isOnline && !isChecking) {
    return (
      <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] max-w-sm">
        <div className="bg-destructive text-destructive-foreground p-4 rounded-lg shadow-lg border border-destructive/20">
          <div className="flex items-center gap-3">
            <WifiOff className="h-5 w-5 flex-shrink-0" />
            
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">No Internet Connection</p>
              <p className="text-xs opacity-90 mt-1">
                Check your network and try again
              </p>
              {retryCount > 1 && (
                <p className="text-xs opacity-75 mt-1">
                  Attempts: {retryCount}
                </p>
              )}
            </div>

            <div className="flex gap-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleRetry}
                className="h-8 px-2 text-xs bg-white/10 hover:bg-white/20 text-white border-white/10"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Retry
              </Button>
              
              <Button
                variant="secondary"
                size="sm"
                onClick={handleReload}
                className="h-8 px-2 text-xs bg-white/20 hover:bg-white/30 text-white border-white/20"
              >
                <AlertTriangle className="h-3 w-3 mr-1" />
                Reload
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Show checking state
  if (isChecking) {
    return (
      <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] max-w-sm">
        <div className="bg-blue-500/95 text-white p-3 rounded-lg shadow-lg backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span className="text-sm font-medium">Checking connection...</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
