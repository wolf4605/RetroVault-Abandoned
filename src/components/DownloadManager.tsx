import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Progress } from './ui/progress';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { ScrollArea } from './ui/scroll-area';
import { 
  Download, 
  Pause, 
  Play, 
  X, 
  Trash2, 
  Settings, 
  Clock,
  CheckCircle,
  AlertCircle,
  FileText
} from 'lucide-react';
import { toast } from 'sonner';

interface DownloadItem {
  romId: string;
  romName: string;
  status: 'queued' | 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  receivedBytes: number;
  totalBytes: number;
  error?: string;
  startTime?: number;
  queuePosition?: number;
}

interface DownloadManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

const DownloadManager: React.FC<DownloadManagerProps> = ({ isOpen, onClose }) => {
  const [activeDownloads, setActiveDownloads] = useState<DownloadItem[]>([]);
  const [queue, setQueue] = useState<DownloadItem[]>([]);

  const [downloadPath, setDownloadPath] = useState<string>('');
  const [maxConcurrent, setMaxConcurrent] = useState(1);
  const setupEventListenersRef = useRef<(() => void) | null>(null);

  const isElectron = typeof window !== 'undefined' && (window as any).electronAPI;

  const loadDownloadData = useCallback(async () => {
    if (!isElectron) return;
    
    try {
      const downloads = await window.electronAPI.getActiveDownloads();
      setActiveDownloads(downloads.activeDownloads);
      setQueue(downloads.queue);
      
      const path = await window.electronAPI.getDownloadPath();
      setDownloadPath(path || '');
      
      const max = await window.electronAPI.getMaxConcurrentDownloads();
      setMaxConcurrent(max);
    } catch (error) {
      console.error('Error loading download data:', error);
    }
  }, [isElectron]);

  // Load initial data
  useEffect(() => {
    if (isOpen) {
      loadDownloadData();
      if (setupEventListenersRef.current) {
        setupEventListenersRef.current();
      }
    }
  }, [isOpen, loadDownloadData]);

  const setupEventListeners = useCallback(() => {
    if (!isElectron) return;

    // Download started
    window.electronAPI.onDownloadStarted((data) => {
      // Remove from queue if it exists there
      setQueue(prev => prev.filter(item => item.romId !== data.romId));
      
      // Add to active downloads if not already there
      setActiveDownloads(prev => {
        const exists = prev.some(download => download.romId === data.romId);
        if (exists) {
          return prev.map(download => 
            download.romId === data.romId 
              ? { ...download, status: 'downloading', progress: 0 }
              : download
          );
        }
        return [...prev, {
          romId: data.romId,
          romName: data.romName,
          status: 'downloading',
          progress: 0,
          receivedBytes: 0,
          totalBytes: 0,
          startTime: Date.now()
        }];
      });
      toast.success(`${data.romName} download started`);
    });

    // Download updated
    window.electronAPI.onDownloadUpdated((data) => {
      setActiveDownloads(prev => prev.map(download => 
        download.romId === data.romId 
          ? { ...download, ...data, status: data.status as DownloadItem['status'] }
          : download
      ));
    });

    // Download completed
    window.electronAPI.onDownloadCompleted((data) => {
      setActiveDownloads(prev => prev.filter(download => download.romId !== data.romId));
      toast.success(`${data.romName} download completed`);
    });

    // Download failed
    window.electronAPI.onDownloadFailed((data) => {
      setActiveDownloads(prev => prev.map(download => 
        download.romId === data.romId 
          ? { ...download, status: 'failed', error: data.error }
          : download
      ));
      toast.error(`${data.romName} download failed: ${data.error}`);
    });

    // Download cancelled
    window.electronAPI.onDownloadCancelled((data) => {
      setActiveDownloads(prev => prev.filter(download => download.romId !== data.romId));
      setQueue(prev => prev.filter(item => item.romId !== data.romId));
      toast.info(`${data.romName} download cancelled`);
    });

    // Download queued
    window.electronAPI.onDownloadQueued((data) => {
      // Only add if not already in queue or active downloads
      setQueue(prev => {
        const exists = prev.some(item => item.romId === data.romId);
        if (exists) return prev;
        
        return [...prev, {
          romId: data.romId,
          romName: data.romName,
          status: 'queued',
          progress: 0,
          receivedBytes: 0,
          totalBytes: 0,
          queuePosition: data.queuePosition
        }];
      });
      
      // Also check if not in active downloads
      setActiveDownloads(prev => {
        const exists = prev.some(download => download.romId === data.romId);
        if (!exists) {
          toast.info(`${data.romName} added to download queue`);
        }
        return prev;
      });
    });

    // Queue cleared
    window.electronAPI.onDownloadQueueCleared((data) => {
      setQueue([]);
      toast.info(`Download queue cleared (${data.cancelledCount} items cancelled)`);
    });
  }, [isElectron]);

  // Store the function reference
  setupEventListenersRef.current = setupEventListeners;

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };



  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'downloading':
        return <Download className="h-4 w-4 animate-pulse" />;
      case 'paused':
        return <Pause className="h-4 w-4" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'queued':
        return <Clock className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'downloading':
        return 'bg-blue-500';
      case 'paused':
        return 'bg-yellow-500';
      case 'completed':
        return 'bg-green-500';
      case 'failed':
        return 'bg-red-500';
      case 'queued':
        return 'bg-gray-500';
      default:
        return 'bg-gray-500';
    }
  };

  const handlePauseDownload = async (romId: string) => {
    if (!isElectron) {
      toast.error('Download functionality is only available in Electron app');
      return;
    }

    try {
      const result = await window.electronAPI.pauseDownload(romId);
      if (result.success) {
        toast.info('Download paused');
      } else {
        toast.error(result.error);
      }
    } catch (error) {
      toast.error('Failed to pause download');
    }
  };

  const handleResumeDownload = async (romId: string) => {
    if (!isElectron) {
      toast.error('Download functionality is only available in Electron app');
      return;
    }

    try {
      const result = await window.electronAPI.resumeDownload(romId);
      if (result.success) {
        toast.info('Download resumed');
      } else {
        toast.error(result.error);
      }
    } catch (error) {
      toast.error('Failed to resume download');
    }
  };

  const handleCancelDownload = async (romId: string) => {
    if (!isElectron) {
      toast.error('Download functionality is only available in Electron app');
      return;
    }

    try {
      const result = await window.electronAPI.cancelDownload(romId);
      if (result.success) {
        toast.info('Download cancelled');
      } else {
        toast.error(result.error);
      }
    } catch (error) {
      toast.error('Failed to cancel download');
    }
  };

  const handleClearQueue = async () => {
    if (!isElectron) {
      toast.error('Download functionality is only available in Electron app');
      return;
    }

    try {
      const result = await window.electronAPI.clearDownloadQueue();
      if (result.success) {
        toast.info(`Queue cleared (${result.cancelledCount} items cancelled)`);
      }
    } catch (error) {
      toast.error('Failed to clear queue');
    }
  };

  const handleSetDownloadPath = async () => {
    if (!isElectron) {
      toast.error('Download functionality is only available in Electron app');
      return;
    }

    try {
      const path = await window.electronAPI.selectDownloadDirectory();
      if (path) {
        await window.electronAPI.setDownloadPath(path);
        setDownloadPath(path);
        toast.success('Download path updated');
      }
    } catch (error) {
      toast.error('Failed to set download path');
    }
  };

  const allDownloads = [...activeDownloads, ...queue];
  const hasDownloads = allDownloads.length > 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background rounded-lg shadow-lg w-full max-w-4xl h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-2xl font-bold">Download Manager</h2>
            <p className="text-muted-foreground">
              {activeDownloads.length} active, {queue.length} queued
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSetDownloadPath}
            >
              <Settings className="h-4 w-4 mr-2" />
              Download Path
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearQueue}
              disabled={queue.length === 0}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Clear Queue
            </Button>
            <Button variant="outline" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {!hasDownloads ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Download className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Downloads</h3>
                <p className="text-muted-foreground">
                  Start downloading ROMs to see them here
                </p>
              </div>
            </div>
          ) : (
            <ScrollArea className="h-full p-6">
              <div className="space-y-4">
                {/* Active Downloads */}
                {activeDownloads.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Active Downloads</h3>
                    <div className="space-y-3">
                      {activeDownloads.map((download) => (
                        <Card key={`active-${download.romId}`}>
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-3">
                                {getStatusIcon(download.status)}
                                <div>
                                  <h4 className="font-medium">{download.romName}</h4>
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Badge variant="secondary" className={getStatusColor(download.status)}>
                                      {download.status}
                                    </Badge>
                                    {download.receivedBytes > 0 && download.totalBytes > 0 && (
                                      <span>
                                        {formatBytes(download.receivedBytes)} / {formatBytes(download.totalBytes)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {download.status === 'downloading' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handlePauseDownload(download.romId)}
                                  >
                                    <Pause className="h-4 w-4" />
                                  </Button>
                                )}
                                {download.status === 'paused' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleResumeDownload(download.romId)}
                                  >
                                    <Play className="h-4 w-4" />
                                  </Button>
                                )}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleCancelDownload(download.romId)}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                            <Progress value={download.progress} className="mb-2" />
                            <div className="flex justify-between text-sm text-muted-foreground">
                              <span>{download.progress}%</span>
                              {download.error && (
                                <span className="text-red-500">{download.error}</span>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* Queue */}
                {queue.length > 0 && (
                  <div>
                    {activeDownloads.length > 0 && <Separator className="my-6" />}
                    <h3 className="text-lg font-semibold mb-3">Download Queue</h3>
                    <div className="space-y-3">
                      {queue.map((item) => (
                        <Card key={`queue-${item.romId}`}>
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                {getStatusIcon(item.status)}
                                <div>
                                  <h4 className="font-medium">{item.romName}</h4>
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Badge variant="secondary" className={getStatusColor(item.status)}>
                                      Queued #{item.queuePosition}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleCancelDownload(item.romId)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t bg-muted/50">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <div>
              <span>Download Path: </span>
              <span className="font-mono">{downloadPath || 'Not set'}</span>
            </div>
            <div>
              <span>Downloads: </span>
              <span className="font-medium">One at a time</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DownloadManager;
