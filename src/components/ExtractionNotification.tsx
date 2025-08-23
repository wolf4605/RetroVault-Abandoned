import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { FileArchive, CheckCircle, AlertTriangle, X } from 'lucide-react';
import { Button } from './ui/button';
import { Progress } from './ui/progress';

interface ExtractionNotificationProps {
  fileName: string;
  progress: number;
  isExtracting: boolean;
  isCompleted: boolean;
  isError: boolean;
  errorMessage?: string;
  onDismiss?: () => void;
}

export function ExtractionNotification({
  fileName,
  progress,
  isExtracting,
  isCompleted,
  isError,
  errorMessage,
  onDismiss
}: ExtractionNotificationProps) {
  // Auto-dismiss after 5 seconds if completed successfully
  useEffect(() => {
    if (isCompleted && !isError) {
      const timer = setTimeout(() => {
        onDismiss?.();
      }, 5000);
      
      return () => clearTimeout(timer);
    }
  }, [isCompleted, isError, onDismiss]);

  const getIcon = () => {
    if (isCompleted && !isError) {
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    }
    if (isError) {
      return <AlertTriangle className="h-5 w-5 text-red-500" />;
    }
    return <FileArchive className="h-5 w-5 text-blue-500 animate-pulse" />;
  };

  const getTitle = () => {
    if (isCompleted && !isError) {
      return "Extraction Successful";
    }
    if (isError) {
      return "Extraction Failed";
    }
    return "Extracting ZIP File";
  };

  const getMessage = () => {
    if (isCompleted && !isError) {
      return `${fileName} has been extracted successfully`;
    }
    if (isError) {
      return errorMessage || `Failed to extract ${fileName}`;
    }
    return `Extracting ${fileName}...`;
  };

  const getBgColor = () => {
    if (isCompleted && !isError) {
      return "bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800";
    }
    if (isError) {
      return "bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800";
    }
    return "bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800";
  };

  return (
    <div className={`fixed top-4 right-4 z-50 max-w-sm w-full`}>
      <div className={`p-4 rounded-lg border shadow-lg backdrop-blur-sm ${getBgColor()}`}>
        <div className="flex items-start gap-3">
          {getIcon()}
          
          <div className="flex-1 min-w-0">
            <h4 className="font-medium text-sm">{getTitle()}</h4>
            <p className="text-xs text-muted-foreground mt-1 break-words">
              {getMessage()}
            </p>
            
            {isExtracting && !isError && (
              <div className="mt-3">
                <Progress value={progress} className="h-2" />
                <p className="text-xs text-muted-foreground mt-1">
                  {progress}% complete
                </p>
              </div>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={onDismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// Hook for managing extraction notifications
export function useExtractionNotifications() {
  const [extractions, setExtractions] = React.useState<Map<string, ExtractionNotificationProps>>(new Map());

  const startExtraction = (fileName: string) => {
    setExtractions(prev => new Map(prev.set(fileName, {
      fileName,
      progress: 0,
      isExtracting: true,
      isCompleted: false,
      isError: false
    })));
  };

  const updateProgress = (fileName: string, progress: number, message?: string) => {
    setExtractions(prev => {
      const current = prev.get(fileName);
      if (!current) return prev;
      
      return new Map(prev.set(fileName, {
        ...current,
        progress,
        // You could use message for more detailed status
      }));
    });
  };

  const completeExtraction = (fileName: string, success: boolean, errorMessage?: string) => {
    setExtractions(prev => {
      const current = prev.get(fileName);
      if (!current) return prev;
      
      return new Map(prev.set(fileName, {
        ...current,
        progress: success ? 100 : current.progress,
        isExtracting: false,
        isCompleted: true,
        isError: !success,
        errorMessage
      }));
    });
  };

  const dismissExtraction = (fileName: string) => {
    setExtractions(prev => {
      const newMap = new Map(prev);
      newMap.delete(fileName);
      return newMap;
    });
  };

  // Show toast notifications for key events
  const showExtractionToast = (fileName: string, type: 'start' | 'success' | 'error', message?: string) => {
    switch (type) {
      case 'start':
        toast.info(`Extracting ${fileName}...`, {
          icon: <FileArchive className="h-4 w-4" />,
          duration: 2000,
        });
        break;
      case 'success':
        toast.success(`Extraction completed: ${fileName}`, {
          icon: <CheckCircle className="h-4 w-4" />,
          duration: 4000,
        });
        break;
      case 'error':
        toast.error(message || `Extraction failed: ${fileName}`, {
          icon: <AlertTriangle className="h-4 w-4" />,
          duration: 6000,
        });
        break;
    }
  };

  return {
    extractions: Array.from(extractions.values()),
    startExtraction,
    updateProgress,
    completeExtraction,
    dismissExtraction,
    showExtractionToast
  };
}
