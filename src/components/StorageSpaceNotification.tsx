import React from 'react';
import { toast } from 'sonner';
import { HardDrive, Info } from 'lucide-react';

interface StorageSpaceInfo {
  fileName: string;
  requiredSpace: number;
  availableSpace: number;
  totalSpace: number;
}

export function showStorageSpaceError(info: StorageSpaceInfo) {
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const requiredFormatted = formatBytes(info.requiredSpace);
  const availableFormatted = formatBytes(info.availableSpace);
  const shortageFormatted = formatBytes(info.requiredSpace - info.availableSpace);

  toast.error(
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <HardDrive className="h-4 w-4" />
        <span className="font-medium">Insufficient Storage Space</span>
      </div>
      <div className="text-sm space-y-1">
        <p><strong>File:</strong> {info.fileName}</p>
        <p><strong>Required:</strong> {requiredFormatted}</p>
        <p><strong>Available:</strong> {availableFormatted}</p>
        <p className="text-red-600 dark:text-red-400">
          <strong>Short by:</strong> {shortageFormatted}
        </p>
      </div>
      <p className="text-xs text-muted-foreground mt-2">
        The ZIP file will be kept for manual extraction later.
      </p>
    </div>,
    {
      duration: 10000,
      position: 'top-center',
      style: {
        minWidth: '320px',
      },
    }
  );
}

export function showStorageSpaceWarning(info: StorageSpaceInfo, warningThreshold: number = 0.1) {
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const usagePercentage = ((info.totalSpace - info.availableSpace) / info.totalSpace) * 100;
  
  if (usagePercentage > (1 - warningThreshold) * 100) {
    toast.warning(
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4" />
          <span className="font-medium">Low Storage Space</span>
        </div>
        <div className="text-sm">
          <p>Available: {formatBytes(info.availableSpace)}</p>
          <p>Disk usage: {usagePercentage.toFixed(1)}%</p>
        </div>
        <p className="text-xs text-muted-foreground">
          Consider freeing up space before downloading large files.
        </p>
      </div>,
      {
        duration: 6000,
      }
    );
  }
}

// Hook for storage space management
export function useStorageSpace() {
  const checkSpaceBeforeExtraction = async (zipPath: string, extractPath: string): Promise<boolean> => {
    try {
      // This would call the backend API to check ZIP info and storage space
      const response = await fetch('/api/zip/info', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ zipPath }),
      });

      if (!response.ok) {
        throw new Error('Failed to get ZIP info');
      }

      const zipInfo = await response.json();
      
      // Check storage space
      const storageResponse = await fetch('/api/storage/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          path: extractPath,
          requiredSpace: zipInfo.total_size,
        }),
      });

      if (!storageResponse.ok) {
        throw new Error('Failed to check storage space');
      }

      const storageInfo = await storageResponse.json();
      
      if (!storageInfo.hasSpace) {
        const fileName = zipPath.split(/[\\/]/).pop() || 'Unknown file';
        showStorageSpaceError({
          fileName,
          requiredSpace: zipInfo.total_size,
          availableSpace: storageInfo.freeSpace,
          totalSpace: storageInfo.totalSpace,
        });
        return false;
      }

      // Show warning if space is getting low
      const fileName = zipPath.split(/[\\/]/).pop() || 'Unknown file';
      showStorageSpaceWarning({
        fileName,
        requiredSpace: zipInfo.total_size,
        availableSpace: storageInfo.freeSpace,
        totalSpace: storageInfo.totalSpace,
      });

      return true;
    } catch (error) {
      console.error('Error checking storage space:', error);
      toast.error('Failed to check storage space. Proceeding with caution.');
      return true; // Proceed if we can't check
    }
  };

  return {
    checkSpaceBeforeExtraction,
    showStorageSpaceError,
    showStorageSpaceWarning,
  };
}
