import React from 'react';
import { Button } from './ui/button';
import { RefreshCw, AlertTriangle, Globe, Database } from 'lucide-react';
import { toast } from 'sonner';

interface ScrapingNotificationProps {
  isScrapingFailed: boolean;
  isRetrying: boolean;
  retryCount: number;
  onRetry: () => Promise<number>;
  onReload: () => void;
}

export function ScrapingNotification({
  isScrapingFailed,
  isRetrying,
  retryCount,
  onRetry,
  onReload
}: ScrapingNotificationProps) {
  const handleRetry = async () => {
    try {
      const result = await onRetry();
      if (result === 1) {
        toast.success('Web scraping restored!', {
          icon: <Globe className="h-4 w-4" />,
          duration: 3000,
        });
      } else {
        toast.error('Web scraping still failed. Please check your connection.', {
          duration: 5000,
        });
      }
    } catch (error) {
      toast.error('Failed to retry web scraping');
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

  // Show persistent popup when scraping fails
  if (isScrapingFailed && !isRetrying) {
    return (
      <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] max-w-sm">
        <div className="bg-destructive text-destructive-foreground p-4 rounded-lg shadow-lg border border-destructive/20">
          <div className="flex items-center gap-3">
            <Database className="h-5 w-5 flex-shrink-0" />
            
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">Web Scraping Failed</p>
              <p className="text-xs opacity-90 mt-1">
                Unable to fetch ROM data from sources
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
  if (isRetrying) {
    return (
      <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] max-w-sm">
        <div className="bg-blue-500 text-white p-3 rounded-lg shadow-lg">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span className="text-sm font-medium">Retrying web scraping...</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

