/**
 * Download Manager for RetroVault
 * Handles aria2 downloads with queue system and progress tracking
 */

class DownloadManager {
    constructor() {
        this.downloads = new Map(); // Map of download ID to download object
        this.queue = []; // Queue of pending downloads
        this.activeDownloads = []; // Array of currently active downloads (tracked from aria2)
        this.downloadPath = '';
        
        // UI Elements
        this.elements = {
            downloadBtn: null,
            downloadCount: null,
            downloadPanel: null,
            downloadList: null,
            downloadStatus: null
        };
        
        // Throttling for UI updates
        this.lastUIUpdate = 0;
        this.uiUpdateThrottle = 200; // Update UI at most every 200ms
        
        this.init();
    }
    
    async init() {
        await this.loadSettings();
        this.setupUI();
        await this.updateUI();
        
        // Test aria2 connection
        await this.testAria2Connection();
        
        this.startStatusPolling();
    }
    
    async loadSettings() {
        try {
            const settings = await window.electronAPI.getUserSettings();
            
            // Get the absolute path for downloads
            if (settings.success && settings.data && settings.data.download_path) {
                this.downloadPath = settings.data.download_path;
            } else {
                // Use default downloads folder
                const defaultPathResult = await window.electronAPI.getDefaultDownloadPath();
                if (defaultPathResult.success) {
                    this.downloadPath = defaultPathResult.path;
                } else {
                    throw new Error('Failed to get default download path');
                }
            }
            
            // Note: Parallel downloads are now handled by aria2's --max-concurrent-downloads parameter
            // This setting is loaded in the main process when starting aria2

        } catch (error) {
            console.error('Failed to load download settings:', error);
            // Fallback to user's downloads folder
            try {
                const defaultPathResult = await window.electronAPI.getDefaultDownloadPath();
                if (defaultPathResult.success) {
                    this.downloadPath = defaultPathResult.path;
                } else {
                    throw new Error('Failed to get default download path');
                }
            } catch (fallbackError) {
                console.error('Failed to get default download path:', fallbackError);
                this.downloadPath = 'Downloads/ROMs';
            }
        }
    }
    
    setupUI() {
        this.elements.downloadBtn = document.getElementById('download-btn');
        this.elements.downloadCount = document.getElementById('download-count');
        this.elements.downloadPanel = document.getElementById('download-panel');
        this.elements.downloadList = document.getElementById('download-list');
        this.elements.downloadStatus = document.getElementById('download-status');
        
        // Check if all required elements are found
        const missingElements = [];
        if (!this.elements.downloadBtn) missingElements.push('download-btn');
        if (!this.elements.downloadCount) missingElements.push('download-count');
        if (!this.elements.downloadPanel) missingElements.push('download-panel');
        if (!this.elements.downloadList) missingElements.push('download-list');
        if (!this.elements.downloadStatus) missingElements.push('download-status');
        
        if (missingElements.length > 0) {
            console.error('❌ Missing download UI elements:', missingElements.join(', '));
            console.error('Make sure the download panel HTML is loaded before initializing the download manager');
        } else {
            console.log('✅ All download UI elements found successfully');
        }
    }
    
    // Throttled UI update to prevent flickering
    shouldUpdateUI() {
        const now = Date.now();
        if (now - this.lastUIUpdate >= this.uiUpdateThrottle) {
            this.lastUIUpdate = now;
            return true;
        }
        return false;
    }

    async updateUI() {
        // Throttle UI updates to prevent flickering
        if (!this.shouldUpdateUI()) {
            return;
        }
        
        const totalDownloads = this.downloads.size;
        const activeDownloads = Array.from(this.downloads.values()).filter(d => d.status === 'downloading').length;
        const queuedDownloads = Array.from(this.downloads.values()).filter(d => d.status === 'queued').length;
        
        // Update download count
        if (this.elements.downloadCount) {
            if (totalDownloads > 0) {
                this.elements.downloadCount.textContent = totalDownloads;
                this.elements.downloadCount.classList.remove('hidden');
            } else {
                this.elements.downloadCount.classList.add('hidden');
            }
        }
        
        // Update download count badge
        const downloadCount = document.getElementById('download-count');
        if (downloadCount) {
            downloadCount.textContent = totalDownloads;
        }
        
        // Get thread count from settings (use cached value if available)
        let threadCount = 16; // Default fallback
        try {
            const settings = await window.electronAPI.getUserSettings();
            if (settings.success && settings.data) {
                threadCount = settings.data.download_threads || 16;
            } else {
                console.warn('Settings response not successful:', settings);
            }
        } catch (error) {
            console.warn('Failed to get thread count from settings, using default:', error);
        }
        
        // Update status with thread info
        if (this.elements.downloadStatus) {
            if (activeDownloads > 0) {
                this.elements.downloadStatus.textContent = `${activeDownloads} downloading (${threadCount} threads)`;
            } else if (queuedDownloads > 0) {
                this.elements.downloadStatus.textContent = `${queuedDownloads} in queue`;
            } else {
                this.elements.downloadStatus.textContent = 'No active downloads';
            }
        }
        
        this.renderDownloadList();
    }
    
    renderDownloadList() {
        if (!this.elements.downloadList) {
            console.error('❌ Download list element not found');
            return;
        }
        
        this.elements.downloadList.innerHTML = '';
        
        // Get all downloads and sort them by status priority
        const allDownloads = Array.from(this.downloads.values());
        
        // Sort downloads: active first, then queued, then completed/failed
        const sortedDownloads = allDownloads.sort((a, b) => {
            const statusPriority = {
                'downloading': 1,
                'queued': 2,
                'paused': 3,
                'completed': 4,
                'failed': 5
            };
            return (statusPriority[a.status] || 6) - (statusPriority[b.status] || 6);
        });
        
        // Show all downloads (limit completed/failed to last 5)
        let completedCount = 0;
        sortedDownloads.forEach(download => {
            if ((download.status === 'completed' || download.status === 'failed') && completedCount >= 5) {
                return; // Skip if we've already shown 5 completed/failed downloads
            }
            if (download.status === 'completed' || download.status === 'failed') {
                completedCount++;
            }
            this.renderDownloadItem(download);
        });
    }
    
    renderDownloadItem(download) {
        // Check if item already exists
        let downloadItem = document.getElementById(`download-${download.id}`);
        
        if (!downloadItem) {
            // Create new item
            downloadItem = document.createElement('div');
            downloadItem.className = `download-item ${download.status}`;
            downloadItem.id = `download-${download.id}`;
            
            // Add event listeners only once
            downloadItem.addEventListener('click', (e) => {
                if (e.target.classList.contains('cancel-btn')) {
                    this.cancelDownload(download.id);
                } else if (e.target.classList.contains('pause-btn')) {
                    this.pauseDownload(download.id);
                } else if (e.target.classList.contains('resume-btn')) {
                    this.resumeDownload(download.id);
                }
            });
            
            this.elements.downloadList.appendChild(downloadItem);
        }
        
        // Update existing item content
        this.updateDownloadItemContent(downloadItem, download);
    }
    
    updateDownloadItemContent(downloadItem, download) {
        // Update class for status
        downloadItem.className = `download-item ${download.status}`;
        
        const actions = this.createActions(download);
        
        // Only show progress and speed for downloading and paused downloads
        const showProgress = download.status === 'downloading' || download.status === 'paused';
        
        // Create the main structure (this stays stable)
        downloadItem.innerHTML = `
            <div class="download-item-header">
                <h4 class="download-item-title" title="${download.filename}">${download.filename}</h4>
                <div class="download-item-actions">
                    ${actions}
                </div>
            </div>
            ${showProgress ? `
            <div class="download-progress">
                <div class="progress-bar-container">
                    <div class="progress-bar"></div>
                </div>
                <div class="progress-text">
                    <span class="progress-percentage"></span>
                    <span class="progress-status">${this.getStatusText(download.status)}</span>
                </div>
            </div>
            <div class="download-info">
                <span class="download-speed"></span>
                <span class="download-size"></span>
            </div>
            ` : `
            <div class="download-status-only">
                <span class="status-text">${this.getStatusText(download.status)}</span>
            </div>
            `}
        `;
        
        // Update the progress components separately (child components)
        if (showProgress) {
            this.updateProgressComponents(downloadItem, download);
        }
    }
    
    // Child component: Update only the progress-related elements
    updateProgressComponents(downloadItem, download) {
        const progressBar = downloadItem.querySelector('.progress-bar');
        const percentageText = downloadItem.querySelector('.progress-percentage');
        const speedText = downloadItem.querySelector('.download-speed');
        const sizeText = downloadItem.querySelector('.download-size');
        
        if (progressBar) {
            progressBar.style.width = `${download.progress || 0}%`;
        }
        
        if (percentageText) {
            const progressText = download.status === 'completed' ? '100%' : `${Math.round(download.progress || 0)}%`;
            percentageText.textContent = progressText;
        }
        
        if (speedText) {
            speedText.textContent = download.speed || '0 B/s';
        }
        
        if (sizeText) {
            sizeText.textContent = `${download.downloadedSize || '0 B'} / ${download.totalSize || 'Unknown'}`;
        }
    }
    
    getStatusIcon(status) {
        const icons = {
            'queued': 'fas fa-clock',
            'downloading': 'fas fa-download',
            'paused': 'fas fa-pause',
            'completed': 'fas fa-check',
            'failed': 'fas fa-times'
        };
        return icons[status] || 'fas fa-question';
    }
    

    
    getStatusText(status) {
        const statusTexts = {
            'queued': 'Queued',
            'downloading': 'Downloading...',
            'paused': 'Paused',
            'completed': 'Completed',
            'failed': 'Failed'
        };
        return statusTexts[status] || 'Unknown';
    }
    
    createActions(download) {
        switch (download.status) {
            case 'queued':
                return `<button class="download-item-btn cancel-btn" title="Cancel"><i class="fas fa-trash"></i></button>`;
            case 'downloading':
                return `<button class="download-item-btn pause-btn" title="Pause"><i class="fas fa-pause"></i></button>
                        <button class="download-item-btn cancel-btn" title="Cancel"><i class="fas fa-trash"></i></button>`;
            case 'paused':
                return `<button class="download-item-btn resume-btn" title="Resume"><i class="fas fa-play"></i></button>
                        <button class="download-item-btn cancel-btn" title="Cancel"><i class="fas fa-trash"></i></button>`;
            case 'completed':
                return `<button class="download-item-btn" title="Completed"><i class="fas fa-check"></i></button>`;
            case 'failed':
                return `<button class="download-item-btn cancel-btn" title="Remove"><i class="fas fa-trash"></i></button>`;
            default:
                return '';
        }
    }
    
    async addDownload(romData) {
        const downloadId = this.generateId();
        const filename = romData.name || 'unknown.rom';
        const downloadUrl = romData.url;
        
        // Validate that we have a download URL
        if (!downloadUrl || downloadUrl.trim() === '') {
            this.showNotification(`No download URL available for "${filename}"`, 'error');
            return null;
        }
        
        const download = {
            id: downloadId,
            romId: romData.id,
            filename: filename,
            url: downloadUrl,
            status: 'queued',
            progress: 0,
            downloadedSize: '0 B',
            totalSize: 'Unknown',
            speed: '0 B/s',
            startTime: null,
            endTime: null,
            error: null,
            gid: null // aria2 gid
        };
        
        this.downloads.set(downloadId, download);
        this.queue.push(download);
        
        // Download added successfully
        
        this.showNotification(`Added "${filename}" to download queue`, 'info');
        await this.updateUI();
        
        // Process queue - aria2 will handle parallel downloads automatically
        await this.processQueue();
        
        return downloadId;
    }
    
    async processQueue() {
        // aria2 handles parallel downloads automatically via --max-concurrent-downloads
        // We just need to add downloads to aria2 and let it manage the queue
        if (this.queue.length === 0) {
            return;
        }
        
        const download = this.queue.shift();
        
        download.status = 'downloading';
        download.startTime = Date.now();
        
        await this.updateUI();
        
        try {
            await this.startDownload(download);
            // aria2 will automatically start this download when a slot is available
            // The download will be tracked by updateDownloadStatuses
        } catch (error) {
            console.error('Download failed:', error);
            download.status = 'failed';
            download.error = error.message;
            
            this.showNotification(`Failed to download "${download.filename}"`, 'error');
            await this.updateUI();
            await this.processQueue(); // Process next download
        }
    }
    
    async startDownload(download) {
        try {
            console.log('Starting download for:', download.filename);
            console.log('Download URL:', download.url);
            console.log('Download path:', this.downloadPath);
            
            // Ensure the download directory exists
            await window.electronAPI.ensureDirectoryExists(this.downloadPath);
            
            // Add download to aria2
            const result = await window.electronAPI.aria2AddDownload({
                url: download.url,
                filename: download.filename,
                downloadPath: this.downloadPath
            });
            
            console.log('aria2AddDownload result:', result);
            
            if (!result.success) {
                throw new Error(result.error || 'Failed to add download to aria2');
            }
            
            download.gid = result.gid;
            console.log('Download GID assigned:', download.gid);
            
        } catch (error) {
            console.error('Error in startDownload:', error);
            throw error;
        }
    }
    
    async cancelDownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download) return;
        
        // Remove from queue if queued
        const queueIndex = this.queue.findIndex(d => d.id === downloadId);
        if (queueIndex !== -1) {
            this.queue.splice(queueIndex, 1);
        }
        
        // Remove from aria2 if active
        if (download.gid) {
            try {
                await window.electronAPI.aria2RemoveDownload({ gid: download.gid });
            } catch (error) {
                console.error('Failed to remove download from aria2:', error);
            }
        }
        
        // Update status
        download.status = 'failed';
        download.error = 'Cancelled by user';
        
        this.showNotification(`Cancelled download of "${download.filename}"`, 'warning');
        await this.updateUI();
    }
    
    async pauseDownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download || download.status !== 'downloading' || !download.gid) return;
        
        try {
            await window.electronAPI.aria2PauseDownload({ gid: download.gid });
            download.status = 'paused';
            this.showNotification(`Paused download of "${download.filename}"`, 'info');
            await this.updateUI();
        } catch (error) {
            console.error('Failed to pause download:', error);
            this.showNotification(`Failed to pause download`, 'error');
        }
    }
    
    async resumeDownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download || download.status !== 'paused' || !download.gid) return;
        
        try {
            await window.electronAPI.aria2ResumeDownload({ gid: download.gid });
            download.status = 'downloading';
            this.showNotification(`Resumed download of "${download.filename}"`, 'info');
            await this.updateUI();
        } catch (error) {
            console.error('Failed to resume download:', error);
            this.showNotification(`Failed to resume download`, 'error');
        }
    }
    
    startStatusPolling() {
        // Poll aria2 status every 1000ms to reduce flickering
        setInterval(async () => {
            await this.updateDownloadStatuses();
        }, 1000);
    }
    
    // async updateDownloadStatuses() {
    //     try {
    //         // Get active downloads from aria2
    //         const activeResult = await window.electronAPI.aria2GetActiveDownloads();
            
    //         if (activeResult.success && activeResult.downloads) {
    //             console.log('🔄 aria2 reports', activeResult.downloads.length, 'active downloads');
    //             for (const aria2Download of activeResult.downloads) {
    //                 const download = this.findDownloadByGid(aria2Download.gid);
    //                 if (download) {
    //                     this.updateDownloadFromAria2(download, aria2Download);
    //                 }
    //             }
    //         } else {
    //             console.log('🔄 aria2 reports no active downloads');
    //         }
            
    //         // Get waiting downloads from aria2
    //         const waitingResult = await window.electronAPI.aria2GetWaitingDownloads();
            
    //         if (waitingResult.success && waitingResult.downloads) {
    //             console.log('⏳ aria2 reports', waitingResult.downloads.length, 'waiting downloads');
    //             for (const aria2Download of waitingResult.downloads) {
    //                 const download = this.findDownloadByGid(aria2Download.gid);
    //                 if (download) {
    //                     this.updateDownloadFromAria2(download, aria2Download);
    //                 }
    //             }
    //         } else {
    //             console.log('⏳ aria2 reports no waiting downloads');
    //         }
            
    //         // Check if any downloads should be marked as complete
    //         // If a download has 99%+ progress but is not in active/waiting, it's likely complete
    //         for (const download of this.downloads.values()) {
    //             if (download.status === 'downloading' && download.progress >= 99.0) {
    //                 console.log('🎯 Download appears complete:', download.filename, 'Progress:', download.progress + '%', 'GID:', download.gid);
    //                 // Check if it's still in aria2
    //                 const stillActive = activeResult.success && activeResult.downloads && 
    //                     activeResult.downloads.some(d => d.gid === download.gid);
    //                 const stillWaiting = waitingResult.success && waitingResult.downloads && 
    //                     waitingResult.downloads.some(d => d.gid === download.gid);
                    
    //                 console.log('🎯 Still active:', stillActive, 'Still waiting:', stillWaiting);
                    
    //                 if (!stillActive && !stillWaiting) {
    //                     console.log('✅ Marking download as complete:', download.filename);
    //                     download.status = 'completed';
    //                     download.progress = 100;
    //                     download.endTime = Date.now();
    //                     // Clear active download when completed
    //                     if (this.activeDownload && this.activeDownload.id === download.id) {
    //                         this.activeDownload = null;
    //                     }
    //                     this.showNotification(`Downloaded "${download.filename}" successfully`, 'success');
    //                     // Process next download in queue
    //                     this.processQueue();
    //                 }
    //             } else if (download.status === 'downloading') {
    //                 // Debug: Show progress for downloading files
    //                 console.log('📊 Download in progress:', download.filename, 'Progress:', download.progress + '%', 'GID:', download.gid);
    //             }
    //         }
            
    //         await this.updateUI();
    //     } catch (error) {
    //         console.error('Failed to update download statuses:', error);
    //     }
    // }
    
    async updateDownloadStatuses() {
        try {
            // Clear active downloads array - will be repopulated from aria2
            this.activeDownloads = [];
            
            // Get active downloads
            const activeResult = await window.electronAPI.aria2GetActiveDownloads();
            if (activeResult.success && activeResult.downloads) {
                for (const aria2Download of activeResult.downloads) {
                    const download = this.findDownloadByGid(aria2Download.gid);
                    if (download) {
                        this.activeDownloads.push(download);
                        this.updateDownloadFromAria2(download, aria2Download);
                    }
                }
            }
    
            // Get waiting downloads
            const waitingResult = await window.electronAPI.aria2GetWaitingDownloads();
            if (waitingResult.success && waitingResult.downloads) {
                for (const aria2Download of waitingResult.downloads) {
                    const download = this.findDownloadByGid(aria2Download.gid);
                    if (download) {
                        this.updateDownloadFromAria2(download, aria2Download);
                    }
                }
            }
    
            // Verify completion status
            for (const download of this.downloads.values()) {
                if (download.status === 'downloading') {
                    const stillActive = activeResult.success && activeResult.downloads &&
                        activeResult.downloads.some(d => d.gid === download.gid);
                    const stillWaiting = waitingResult.success && waitingResult.downloads &&
                        waitingResult.downloads.some(d => d.gid === download.gid);
    
                    if (!stillActive && !stillWaiting) {
                        // Ask aria2 directly about this download
                        const tellStatusResult = await window.electronAPI.aria2TellStatus(download.gid);
                        if (tellStatusResult.success && tellStatusResult.download) {
                            const aria2Download = tellStatusResult.download;
    
                            // Update local object with the latest aria2 info
                            this.updateDownloadFromAria2(download, aria2Download);
    
                            if (aria2Download.status === 'complete' || parseFloat(aria2Download.completedLength) === parseFloat(aria2Download.totalLength)) {
                                download.status = 'completed';
                                download.progress = 100;
                                download.endTime = Date.now();
    
                                // Remove from active downloads if it was there
                                const index = this.activeDownloads.findIndex(d => d.id === download.id);
                                if (index !== -1) {
                                    this.activeDownloads.splice(index, 1);
                                }
                                // Note: Notification is handled by aria2 status detection in updateDownloadFromAria2
                                this.processQueue();
                            }
                        }
                    }
                }
            }
    
            await this.updateUI();
        } catch (error) {
            console.error('Failed to update download statuses:', error);
        }
    }
    
    findDownloadByGid(gid) {
        return Array.from(this.downloads.values()).find(d => d.gid === gid);
    }
    
    updateDownloadFromAria2(download, aria2Download) {
        // Update progress data (this happens every time)
        if (aria2Download.totalLength && aria2Download.completedLength) {
            download.progress = (aria2Download.completedLength / aria2Download.totalLength) * 100;
            download.downloadedSize = this.formatBytes(aria2Download.completedLength);
            download.totalSize = this.formatBytes(aria2Download.totalLength);
        }
        
        // Update speed
        if (aria2Download.downloadSpeed) {
            download.speed = this.formatBytes(aria2Download.downloadSpeed) + '/s';
        }
        
        // Update only the progress components (child components) - no throttling needed
        if (download.status === 'downloading' || download.status === 'paused') {
            const downloadItem = document.getElementById(`download-${download.id}`);
            if (downloadItem) {
                this.updateProgressComponents(downloadItem, download);
            }
        }
        
        // Update status based on aria2 status
        switch (aria2Download.status) {
            case 'active':
                download.status = 'downloading';
                break;
            case 'waiting':
                download.status = 'queued';
                break;
            case 'paused':
                download.status = 'paused';
                break;
            case 'complete':
                download.status = 'completed';
                download.progress = 100;
                download.endTime = Date.now();
                this.showNotification(`Downloaded "${download.filename}" successfully`, 'success');
                // Process next download in queue
                this.processQueue();
                break;
            case 'error':
                download.status = 'failed';
                download.error = aria2Download.errorMessage || 'Download failed';
                this.showNotification(`Failed to download "${download.filename}"`, 'error');
                // Process next download in queue
                this.processQueue();
                break;
            case 'removed':
                download.status = 'failed';
                download.error = 'Download was removed';
                break;
        }
    }
    
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
    
    async testAria2Connection() {
        try {
            const result = await window.electronAPI.aria2TestConnection();
            
            if (result.success) {
                // Get thread count from settings
                const settings = await window.electronAPI.getUserSettings();
                let threadCount = 16;
                if (settings.success && settings.data) {
                    threadCount = settings.data.download_threads || 16;
                }
            } else {
                console.error('aria2 connection failed:', result.error);
                this.showNotification('aria2 service not available. Downloads will not work.', 'warning');
            }
        } catch (error) {
            console.error('Failed to test aria2 connection:', error);
            this.showNotification('aria2 service not available. Downloads will not work.', 'warning');
        }
    }
    
    showNotification(message, type = 'info') {
        // Use the existing notification system
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`[${type.toUpperCase()}] ${message}`);
        }
    }
    
    // Public methods for external use
    async downloadROM(romData) {
        return await this.addDownload(romData);
    }
    
    getDownloadStatus(downloadId) {
        return this.downloads.get(downloadId);
    }
    
    getAllDownloads() {
        return Array.from(this.downloads.values());
    }
    
    async clearCompletedDownloads() {
        const completedIds = Array.from(this.downloads.entries())
            .filter(([id, download]) => download.status === 'completed' || download.status === 'failed')
            .map(([id]) => id);
            
        completedIds.forEach(id => this.downloads.delete(id));
        await this.updateUI();
    }
    

    
    // Get aria2 configuration info
    async getAria2Info() {
        try {
            const result = await window.electronAPI.aria2TestConnection();
            if (result.success) {
                // Get thread count from settings
                const settings = await window.electronAPI.getUserSettings();
                let threadCount = 16;
                if (settings.success && settings.data) {
                    threadCount = settings.data.download_threads || 16;
                }
                
                return {
                    version: result.version,
                    threads: threadCount,
                    connections: threadCount,
                    status: 'ready'
                };
            } else {
                return {
                    status: 'error',
                    error: result.error
                };
            }
        } catch (error) {
            return {
                status: 'error',
                error: error.message
            };
        }
    }
}



// Make aria2 info function globally accessible
window.getAria2Info = async () => {
    if (window.downloadManager) {
        const info = await window.downloadManager.getAria2Info();
        console.log('aria2 Info:', info);
        return info;
    } else {
        console.error('Download manager not available');
        return null;
    }
};



// Initialize download manager when DOM is loaded
let downloadManager;

document.addEventListener('DOMContentLoaded', () => {
    downloadManager = new DownloadManager();
    window.downloadManager = downloadManager; // Make it globally accessible
});

// Also initialize if DOM is already loaded
if (document.readyState === 'loading') {
    // DOM is still loading, wait for DOMContentLoaded
} else {
    // DOM is already loaded, initialize immediately
    downloadManager = new DownloadManager();
    window.downloadManager = downloadManager;
}
