import React from 'react';
import { Button } from './ui/button';
import { Progress } from './ui/progress';
import { Badge } from './ui/badge';
import { 
  Download, 
  Pause, 
  Play, 
  X, 
  CheckCircle,
  AlertCircle,
  Clock
} from 'lucide-react';
import { useDownloadManager } from '../hooks/useDownloadManager';

interface DownloadButtonProps {
  romId: string;
  romName: string;
  romUrl: string;
  downloadPath: string;
  isDownloaded: boolean;
  className?: string;
}

const DownloadButton: React.FC<DownloadButtonProps> = ({
  romId,
  romName,
  romUrl,
  downloadPath,
  isDownloaded,
  className = ''
}) => {
  const {
    downloadRom,
    getDownloadStatus,
    pauseDownload,
    resumeDownload,
    cancelDownload
  } = useDownloadManager();

  const downloadStatus = getDownloadStatus(romId);

  const handleDownload = async () => {
    // Get download path from settings, use default if not set
    let finalDownloadPath = downloadPath;
    
    if (!finalDownloadPath) {
      const pathFromSettings = await window.electronAPI.getDownloadPath();
      finalDownloadPath = pathFromSettings || '';
    }
    
    await downloadRom(romId, romName, romUrl, finalDownloadPath);
  };

  const handlePause = () => pauseDownload(romId);
  const handleResume = () => resumeDownload(romId);
  const handleCancel = () => cancelDownload(romId);

  // If ROM is already downloaded, show checkmark
  if (isDownloaded && !downloadStatus) {
    return (
      <Button variant="outline" size="sm" className={className} disabled>
        <CheckCircle className="h-4 w-4 mr-2 text-green-500" />
        Downloaded
      </Button>
    );
  }

  // If there's an active download status
  if (downloadStatus) {
    const { status, progress, error, queuePosition } = downloadStatus;

    switch (status) {
      case 'queued':
        return (
          <div className={`flex items-center gap-2 ${className}`}>
            <Button variant="outline" size="sm" onClick={handleCancel}>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Badge variant="secondary" className="bg-gray-500">
              <Clock className="h-3 w-3 mr-1" />
              Queued #{queuePosition}
            </Badge>
          </div>
        );

      case 'downloading':
        return (
          <div className={`space-y-2 ${className}`}>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handlePause}>
                <Pause className="h-4 w-4 mr-2" />
                Pause
              </Button>
              <Button variant="outline" size="sm" onClick={handleCancel}>
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Badge variant="secondary" className="bg-blue-500">
                {progress}%
              </Badge>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        );

      case 'paused':
        return (
          <div className={`space-y-2 ${className}`}>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleResume}>
                <Play className="h-4 w-4 mr-2" />
                Resume
              </Button>
              <Button variant="outline" size="sm" onClick={handleCancel}>
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Badge variant="secondary" className="bg-yellow-500">
                Paused
              </Badge>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        );

      case 'failed':
        return (
          <div className={`space-y-2 ${className}`}>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-2" />
                Retry
              </Button>
              <Badge variant="secondary" className="bg-red-500">
                <AlertCircle className="h-3 w-3 mr-1" />
                Failed
              </Badge>
            </div>
            {error && (
              <p className="text-xs text-red-500 truncate" title={error}>
                {error}
              </p>
            )}
          </div>
        );

      case 'completed':
        return (
          <Button variant="outline" size="sm" className={className} disabled>
            <CheckCircle className="h-4 w-4 mr-2 text-green-500" />
            Completed
          </Button>
        );

      default:
        return (
          <Button variant="outline" size="sm" onClick={handleDownload} className={className}>
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
        );
    }
  }

  // Default download button
  return (
    <Button variant="outline" size="sm" onClick={handleDownload} className={className}>
      <Download className="h-4 w-4 mr-2" />
      Download
    </Button>
  );
};

export default DownloadButton;
