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
        this.downloadingRoms = new Set(); // Set of ROM IDs that are being downloaded (queued, downloading, or paused)
        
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
            // Get the download path from settings to ensure consistency
            let settings = null;
            if (window.mainPage && window.mainPage.currentSettings) {
                settings = window.mainPage.currentSettings;
            } else if (window.settingsService) {
                settings = await window.settingsService.getSettings();
            }
            
            if (settings && settings.download_path) {
                this.downloadPath = settings.download_path;
                console.log('DownloadManager: Using download path from settings:', this.downloadPath);
                
                // Ensure the directory exists
                await window.electronAPI.ensureDirectoryExists(this.downloadPath);
            } else {
                // Fallback to aria2 path
                const aria2PathResult = await window.electronAPI.getAria2DownloadPath();
                if (aria2PathResult.success) {
                    this.downloadPath = aria2PathResult.path;
                    console.log('DownloadManager: Using aria2 download path:', this.downloadPath);
                } else {
                    throw new Error('Failed to get download path');
                }
            }
            
            // Note: Parallel downloads are handled by aria2's --max-concurrent-downloads parameter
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
    
    /**
     * Restore downloads from aria2.session file
     */
    async restoreDownloadsFromSession() {
        try {
            console.log('🔄 Restoring downloads from aria2.session file...');
            
            const result = await window.electronAPI.readAria2Session();
            
            if (!result.success) {
                console.error('Failed to read aria2.session file:', result.error);
                return;
            }
            
            if (!result.downloads || result.downloads.length === 0) {
                console.log('No downloads found in aria2.session file');
                return;
            }
            
            console.log(`Found ${result.downloads.length} downloads in session file`);
            
            // Get all ROMs data to match URLs with ROM information
            let allRoms = [];
            if (window.mainPage && window.mainPage.allRoms) {
                allRoms = window.mainPage.allRoms;
            } else {
                // Try to get ROMs from API if not available in mainPage
                try {
                    const response = await window.electronAPI.apiRequest({
                        method: 'GET',
                        endpoint: '/api/roms/',
                        params: {}
                    });
                    if (response.success && response.data) {
                        allRoms = Array.isArray(response.data) ? response.data : [];
                    }
                } catch (error) {
                    console.error('Failed to get ROMs for session restoration:', error);
                }
            }
            
            // Process each download from the session file
            for (const sessionDownload of result.downloads) {
                await this.restoreDownloadFromSession(sessionDownload, allRoms);
            }
            
            console.log('✅ Download restoration completed');
            
        } catch (error) {
            console.error('Failed to restore downloads from session:', error);
        }
    }
    
    /**
     * Restore a single download from session data
     */
    async restoreDownloadFromSession(sessionDownload, allRoms) {
        try {
            // Find matching ROM by URL
            const matchingRom = allRoms.find(rom => rom.url === sessionDownload.url);
            
            if (!matchingRom) {
                console.warn(`No matching ROM found for URL: ${sessionDownload.url}`);
                return;
            }
            
            // Check if ROM is already being downloaded
            if (this.downloadingRoms.has(matchingRom.id)) {
                console.log(`ROM ${matchingRom.name} is already being downloaded, skipping restoration`);
                return;
            }
            
            // Create download object
            const downloadId = this.generateId();
            const filename = sessionDownload.filename || matchingRom.name || 'unknown.rom';
            
            // Extract temp folder name from directory path
            let tempFolderName = '';
            if (sessionDownload.directory) {
                const pathParts = sessionDownload.directory.split(/[\\/]/);
                tempFolderName = pathParts[pathParts.length - 1] || `temp_${downloadId}`;
            } else {
                tempFolderName = `temp_${downloadId}`;
            }
            
            const download = {
                id: downloadId,
                romId: matchingRom.id,
                filename: filename,
                url: sessionDownload.url,
                status: sessionDownload.paused ? 'paused' : 'queued',
                progress: 0,
                downloadedSize: '0 B',
                totalSize: 'Unknown',
                speed: '0 B/s',
                startTime: null,
                endTime: null,
                error: null,
                gid: sessionDownload.gid, // Use the GID from session file
                tempFolderPath: sessionDownload.directory || `${this.downloadPath}/${tempFolderName}`,
                tempFolderName: tempFolderName,
                restoredFromSession: true // Flag to indicate this was restored
            };
            
            // Add to downloads map
            this.downloads.set(downloadId, download);
            this.downloadingRoms.add(matchingRom.id);
            
            // Add to queue if not paused
            if (!sessionDownload.paused) {
                this.queue.push(download);
            }
            
            console.log(`Restored download: ${filename} (GID: ${sessionDownload.gid})`);
            
        } catch (error) {
            console.error('Failed to restore download from session:', error);
        }
    }
    
    /**
     * Update download path from aria2 configuration
     */
    async updateDownloadPath() {
        try {
            // Get the download path from settings to ensure consistency
            let settings = null;
            if (window.mainPage && window.mainPage.currentSettings) {
                settings = window.mainPage.currentSettings;
            } else if (window.settingsService) {
                settings = await window.settingsService.getSettings();
            }
            
            if (settings && settings.download_path) {
                this.downloadPath = settings.download_path;
                console.log('DownloadManager: Updated download path to settings path:', this.downloadPath);
                
                // Ensure the directory exists
                await window.electronAPI.ensureDirectoryExists(this.downloadPath);
            } else {
                // Fallback to aria2 path
                const aria2PathResult = await window.electronAPI.getAria2DownloadPath();
                if (aria2PathResult.success) {
                    this.downloadPath = aria2PathResult.path;
                    console.log('DownloadManager: Updated download path to aria2 path:', this.downloadPath);
                } else {
                    throw new Error('Failed to get download path');
                }
            }
        } catch (error) {
            console.error('Failed to update download path:', error);
        }
    }
    
    setupUI() {
        // Look for download elements in both old and new locations
        this.elements.downloadBtn = document.getElementById('titlebar-downloads-btn') || document.getElementById('download-btn');
        this.elements.downloadCount = document.getElementById('titlebar-download-count') || document.getElementById('download-count');
        this.elements.downloadPanel = document.getElementById('download-panel');
        this.elements.downloadList = document.getElementById('download-list');
        this.elements.downloadStatus = document.getElementById('download-status');
        
        // Check if all required elements are found
        const missingElements = [];
        if (!this.elements.downloadBtn) missingElements.push('download-btn (or titlebar-downloads-btn)');
        if (!this.elements.downloadCount) missingElements.push('download-count (or titlebar-download-count)');
        if (!this.elements.downloadPanel) missingElements.push('download-panel');
        if (!this.elements.downloadList) missingElements.push('download-list');
        if (!this.elements.downloadStatus) missingElements.push('download-status');
        
        if (missingElements.length > 0) {
            console.error('❌ Missing download UI elements:', missingElements.join(', '));
            console.error('Make sure the download panel HTML is loaded before initializing the download manager');
            
            // Try again after a short delay in case DOM is still loading
            setTimeout(() => {
                this.setupUI();
            }, 100);
        } else {
            
            // Set up event delegation for download actions
            this.setupEventDelegation();
            
            // Set up click outside to close panel
            this.setupClickOutside();
            
            // Set up click handler for download dropdown
            this.setupDownloadDropdownClick();
        }
    }
    
    setupEventDelegation() {
        // Use event delegation for download action buttons
        // This ensures buttons work even when innerHTML is updated
        this.elements.downloadList.addEventListener('click', (e) => {
            const target = e.target;
            
            // Handle button clicks
            if (target.classList.contains('cancel-btn') || 
                target.closest('.cancel-btn')) {
                e.preventDefault();
                e.stopPropagation();
                
                const downloadItem = target.closest('.download-item');
                if (downloadItem) {
                    const downloadId = downloadItem.id.replace('download-', '');
                    this.cancelDownload(downloadId);
                }
            } else if (target.classList.contains('pause-btn') || 
                       target.closest('.pause-btn')) {
                e.preventDefault();
                e.stopPropagation();
                
                const downloadItem = target.closest('.download-item');
                if (downloadItem) {
                    const downloadId = downloadItem.id.replace('download-', '');
                    this.pauseDownload(downloadId);
                }
            } else if (target.classList.contains('resume-btn') || 
                       target.closest('.resume-btn')) {
                e.preventDefault();
                e.stopPropagation();
                
                const downloadItem = target.closest('.download-item');
                if (downloadItem) {
                    const downloadId = downloadItem.id.replace('download-', '');
                    this.resumeDownload(downloadId);
                }
            } else if (target.classList.contains('remove-btn') || 
                       target.closest('.remove-btn')) {
                e.preventDefault();
                e.stopPropagation();
                
                const downloadItem = target.closest('.download-item');
                if (downloadItem) {
                    const downloadId = downloadItem.id.replace('download-', '');
                    this.removeDownload(downloadId);
                }
            } else if (target.classList.contains('redownload-btn') || 
                       target.closest('.redownload-btn')) {
                e.preventDefault();
                e.stopPropagation();
                
                const downloadItem = target.closest('.download-item');
                if (downloadItem) {
                    const downloadId = downloadItem.id.replace('download-', '');
                    this.redownload(downloadId);
                }
            }
        });
    }

    setupClickOutside() {
        // Close panel when clicking outside
        document.addEventListener('click', (e) => {
            const downloadDropdown = document.getElementById('download-dropdown');
            const titlebarDownloadBtn = document.getElementById('titlebar-downloads-btn');
            
            // Don't close if clicking on the titlebar download button
            if (titlebarDownloadBtn && titlebarDownloadBtn.contains(e.target)) {
                return;
            }
            
            if (downloadDropdown && !downloadDropdown.contains(e.target)) {
                this.closeDownloadPanel();
            }
        });
    }

    toggleDownloadPanel() {
        if (this.elements.downloadPanel) {
            const isVisible = this.elements.downloadPanel.classList.contains('show');
            if (isVisible) {
                this.closeDownloadPanel();
            } else {
                this.openDownloadPanel();
            }
        }
    }

    openDownloadPanel() {
        if (this.elements.downloadPanel) {
            this.elements.downloadPanel.classList.add('show');
        }
    }

    closeDownloadPanel() {
        if (this.elements.downloadPanel) {
            this.elements.downloadPanel.classList.remove('show');
        }
    }

    setupDownloadDropdownClick() {
        const downloadDropdown = document.getElementById('download-dropdown');
        if (downloadDropdown) {
            downloadDropdown.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleDownloadPanel();
            });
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
        const titlebarDownloadCount = document.getElementById('titlebar-download-count');
        
        if (downloadCount) {
            downloadCount.textContent = totalDownloads;
        }
        
        if (titlebarDownloadCount) {
            titlebarDownloadCount.textContent = totalDownloads;
        }
        
        // Get thread count from settings (use cached value if available)
        let threadCount = 16; // Default fallback
        try {
            let settings = null;
            if (window.mainPage && window.mainPage.currentSettings) {
                settings = window.mainPage.currentSettings;
            } else if (window.settingsService) {
                settings = await window.settingsService.getSettings();
            }
            threadCount = settings?.download_threads || 16;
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
        
        await this.renderDownloadList();
    }
    
    async renderDownloadList() {
        if (!this.elements.downloadList) {
            console.error('❌ Download list element not found');
            return;
        }
        
        // Get all downloads and sort them by status priority
        const allDownloads = Array.from(this.downloads.values());
        
        // Sort downloads: active first, then queued, then completed/failed/cancelled
        const sortedDownloads = allDownloads.sort((a, b) => {
            const statusPriority = {
                'downloading': 1,
                'queued': 2,
                'paused': 3,
                'completed': 4,
                'cancelled': 5,
                'failed': 6
            };
            return (statusPriority[a.status] || 7) - (statusPriority[b.status] || 7);
        });
        
        // Track which downloads should be shown and their order
        const downloadsToShow = new Set();
        const downloadOrder = [];
        let completedCount = 0;
        
        for (const download of sortedDownloads) {
            if ((download.status === 'completed' || download.status === 'failed' || download.status === 'cancelled') && completedCount >= 5) {
                continue; // Skip if we've already shown 5 completed/failed/cancelled downloads
            }
            if (download.status === 'completed' || download.status === 'failed' || download.status === 'cancelled') {
                completedCount++;
            }
            downloadsToShow.add(download.id);
            downloadOrder.push(download.id);
            await this.renderDownloadItem(download);
        }
        
        // Remove downloads that are no longer in the list
        const existingItems = this.elements.downloadList.querySelectorAll('.download-item');
        existingItems.forEach(item => {
            const downloadId = item.id.replace('download-', '');
            if (!downloadsToShow.has(downloadId)) {
                item.remove();
            }
        });
        
        // Ensure correct order (move items to their proper positions)
        downloadOrder.forEach((downloadId, index) => {
            const item = document.getElementById(`download-${downloadId}`);
            if (item) {
                const currentIndex = Array.from(this.elements.downloadList.children).indexOf(item);
                if (currentIndex !== index) {
                    // Move item to correct position
                    if (index === 0) {
                        this.elements.downloadList.insertBefore(item, this.elements.downloadList.firstChild);
                    } else {
                        const nextItem = this.elements.downloadList.children[index];
                        if (nextItem && nextItem !== item) {
                            this.elements.downloadList.insertBefore(item, nextItem);
                        } else {
                            this.elements.downloadList.appendChild(item);
                        }
                    }
                }
            }
        });
    }
    
    async renderDownloadItem(download) {
        // Check if item already exists
        let downloadItem = document.getElementById(`download-${download.id}`);
        
        if (!downloadItem) {
            // Create new item only once
            downloadItem = document.createElement('div');
            downloadItem.className = `download-item ${download.status}`;
            downloadItem.id = `download-${download.id}`;
            
            // Create the initial card structure
            this.createDownloadCardStructure(downloadItem, download);
            
            this.elements.downloadList.appendChild(downloadItem);
        } else {
            // For existing items, only update status and actions if needed
            await this.updateDownloadCardStatus(downloadItem, download);
        }
    }
    
    createDownloadCardStructure(downloadItem, download) {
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
        
        // Card structure created with progress elements
        
        // Update the progress components separately (child components)
        if (showProgress) {
            this.updateProgressComponents(downloadItem, download);
        }
    }
    
    async updateDownloadCardStatus(downloadItem, download) {
        // Only update status class and actions if they changed
        const currentStatus = downloadItem.className.includes(download.status);
        
        if (!currentStatus) {
            // Check if we need to recreate the card structure for progress elements
            const needsProgressElements = download.status === 'downloading' || download.status === 'paused';
            const hasProgressElements = downloadItem.querySelector('.progress-bar') !== null;
            
            if (needsProgressElements && !hasProgressElements) {
                this.createDownloadCardStructure(downloadItem, download);
            } else {
                // Just update class and actions
                downloadItem.className = `download-item ${download.status}`;
                
                // Update actions if status changed
                const actionsContainer = downloadItem.querySelector('.download-item-actions');
                if (actionsContainer) {
                    actionsContainer.innerHTML = this.createActions(download);
                }
            }
        }
        
        // Always update status text elements when status changes
        this.updateStatusText(downloadItem, download);
        
        // Always update progress components for downloading/paused items
        if (download.status === 'downloading' || download.status === 'paused') {
            this.updateProgressComponents(downloadItem, download);
        }
    }
    
    // Update status text elements
    updateStatusText(downloadItem, download) {
        // Update progress status text (for downloading/paused items)
        const progressStatus = downloadItem.querySelector('.progress-status');
        if (progressStatus) {
            const newStatusText = this.getStatusText(download.status);
            progressStatus.textContent = newStatusText;
        }
        
        // Update status-only text (for queued/completed/failed items)
        const statusText = downloadItem.querySelector('.status-text');
        if (statusText) {
            const newStatusText = this.getStatusText(download.status);
            statusText.textContent = newStatusText;
        }
    }

    async updateDownloadStatuses() {
        try {
            this.activeDownloads = [];

            const [activeResult, waitingResult] = await Promise.all([
                window.electronAPI.aria2GetActiveDownloads(),
                window.electronAPI.aria2GetWaitingDownloads()
            ]);

            const allAria2 = [
                ...(activeResult.success ? activeResult.downloads : []),
                ...(waitingResult.success ? waitingResult.downloads : [])
            ];

            for (const download of this.downloads.values()) {
                if (!download.gid) continue;

                const aria2Download = allAria2.find(d => d.gid === download.gid);

                if (aria2Download) {
                    if (aria2Download.status === 'active') {
                        this.activeDownloads.push(download);
                    }
                    await this.updateDownloadFromAria2(download, aria2Download);
                } else {
                    // Download not found in active/waiting lists - this could mean:
                    // 1. It completed very quickly and aria2 removed it from lists
                    // 2. It failed and was removed
                    // 3. It's still starting up
                    // 4. It was restored from session but aria2 hasn't picked it up yet
                    
                    if (download.status === 'starting') {
                        // The download was added but not yet active/waiting in aria2, assume queued
                        download.status = 'queued';
                        const item = document.getElementById(`download-${download.id}`);
                        if (item) this.updateDownloadCardStatus(item, download);
                    } else if (download.status === 'downloading' || download.status === 'queued') {
                        // Download was previously active/queued but now missing from lists
                        // This often means it completed or failed - check with tellStatus
                        try {
                            const tellResult = await window.electronAPI.aria2TellStatus(download.gid);
                            if (tellResult.success && tellResult.download) {
                                await this.updateDownloadFromAria2(download, tellResult.download);
                            } else {
                                // If tellStatus fails, the download might have been removed/cancelled
                                // For restored downloads, this might be normal if aria2 hasn't fully restored them yet
                                if (download.restoredFromSession) {
                                    // For restored downloads, keep them in their current status
                                    // aria2 will pick them up when it's ready
                                    continue;
                                }
                                
                                download.status = 'failed';
                                download.error = 'Download not found in aria2';
                                const item = document.getElementById(`download-${download.id}`);
                                if (item) this.updateDownloadCardStatus(item, download);
                            }
                        } catch (error) {
                            console.error('Error checking tellStatus for missing download:', error);
                            // For restored downloads, don't mark as failed immediately
                            if (!download.restoredFromSession) {
                                download.status = 'failed';
                                download.error = 'Download not found in aria2';
                                const item = document.getElementById(`download-${download.id}`);
                                if (item) this.updateDownloadCardStatus(item, download);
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
            const sizeTextValue = `${download.downloadedSize || '0 B'} / ${download.totalSize || 'Unknown'}`;
            sizeText.textContent = sizeTextValue;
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
            'starting': 'Starting...',
            'queued': 'Queued',
            'downloading': 'Downloading...',
            'paused': 'Paused',
            'completed': 'Completed',
            'cancelled': 'Cancelled',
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
                return `<button class="download-item-btn completed-btn" title="Completed"><i class="fas fa-check"></i></button>
                        <button class="download-item-btn remove-btn" title="Remove from list"><i class="fas fa-times"></i></button>`;
            case 'cancelled':
                return `<button class="download-item-btn redownload-btn" title="Redownload"><i class="fas fa-redo"></i></button>
                        <button class="download-item-btn remove-btn" title="Remove from list"><i class="fas fa-times"></i></button>`;
            case 'failed':
                return `<button class="download-item-btn redownload-btn" title="Redownload"><i class="fas fa-redo"></i></button>
                        <button class="download-item-btn remove-btn" title="Remove from list"><i class="fas fa-times"></i></button>`;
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
        
        // Check if ROM is already being downloaded
        if (this.downloadingRoms.has(romData.id)) {
            this.showNotification(`"${filename}" is already being downloaded`, 'warning');
            return null;
        }
        
        // Ensure we have the latest download path
        await this.updateDownloadPath();
        
        // Create temporary folder path for this download
        const tempFolderName = `temp_${downloadId}`;
        const tempFolderPath = `${this.downloadPath}/${tempFolderName}`;
        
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
            gid: null, // aria2 gid
            tempFolderPath: tempFolderPath,
            tempFolderName: tempFolderName
        };
        
        this.downloads.set(downloadId, download);
        this.queue.push(download);
        this.downloadingRoms.add(romData.id); // Add to downloading set
        
        this.showNotification(`Added "${filename}" to download queue`, 'info');
        await this.updateUI();
        
        // Process queue - aria2 will handle parallel downloads automatically
        await this.processQueue();
        
        return downloadId;
    }
    
    async processQueue() {
        while (this.queue.length > 0) {
            const download = this.queue.shift();
    
            try {
                // Skip if this is a restored download that already has a GID
                if (download.restoredFromSession && download.gid) {
                    console.log(`Skipping restored download ${download.filename} - already has GID: ${download.gid}`);
                    continue;
                }
                
                // Create temporary folder for this download
                await this.createTempFolder(download);
                
                // Add to aria2 without changing local status
                const result = await window.electronAPI.aria2AddDownload({
                    url: download.url,
                    filename: download.filename,
                    downloadPath: download.tempFolderPath
                });
    
                if (!result.success) {
                    download.status = 'failed';
                    download.error = result.error || 'Failed to add download to aria2';
                    this.showNotification(`Failed to download "${download.filename}"`, 'error');
                    // Clean up temp folder on failure
                    await this.cleanupTempFolder(download);
                    await this.updateUI();
                    continue;
                }
    
                download.gid = result.gid;
                // status remains "queued"; UI will update in polling
            } catch (err) {
                download.status = 'failed';
                download.error = err.message;
                this.showNotification(`Failed to download "${download.filename}"`, 'error');
                // Clean up temp folder on error
                await this.cleanupTempFolder(download);
            }
        }
    }
    
    async startDownload(download) {
        try {
            // Create temporary folder for this download
            await this.createTempFolder(download);
            
            // Add download to aria2 - keep your original IPC shape
            const result = await window.electronAPI.aria2AddDownload({
                url: download.url,
                filename: download.filename,
                downloadPath: download.tempFolderPath
            });
            
            if (!result.success) {
                throw new Error(result.error || 'Failed to add download to aria2');
            }
            
            download.gid = result.gid;
        } catch (error) {
            console.error('Error in startDownload:', error);
            throw error;
        }
    }
    
    async cancelDownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download) {
            console.error('Download not found for ID:', downloadId);
            return;
        }
        
        // Remove from queue if queued
        const queueIndex = this.queue.findIndex(d => d.id === downloadId);
        if (queueIndex !== -1) {
            this.queue.splice(queueIndex, 1);
        }
        
        // Remove from aria2 if active
        if (download.gid) {
            try {
                // Remove from active downloads (doesn't delete file)
                await window.electronAPI.aria2RemoveDownload({ gid: download.gid });
                
                // Try to remove download result from aria2 memory (optional)
                // Note: This requires app restart to work properly
                if (window.electronAPI.aria2RemoveDownloadResult) {
                    try {
                        await window.electronAPI.aria2RemoveDownloadResult({ gid: download.gid });
                    } catch (resultError) {
                
                    }
                } else {
            
                }
                
                // Clean up partially downloaded files
                await this.cleanupPartialDownload(download);
                
            } catch (error) {
                console.error('Failed to remove download from aria2:', error);
                // Still try to cleanup files even if aria2 removal fails
                try {
                    await this.cleanupPartialDownload(download);
                } catch (cleanupError) {
                    console.error('Failed to cleanup files:', cleanupError);
                }
            }
        }
        
        // Update status
        download.status = 'cancelled';
        download.error = 'Cancelled by user';
        this.downloadingRoms.delete(download.romId); // Remove from downloading set
        
        // Re-enable the download button
        this.reenableDownloadButton(download.romId);
        
        // Clean up temp folder for cancelled download
        await this.cleanupTempFolder(download);
        
        // Update the card to reflect the cancelled status
        const downloadItem = document.getElementById(`download-${download.id}`);
        if (downloadItem) {
            this.updateDownloadCardStatus(downloadItem, download);
        }
        
        this.showNotification(`Cancelled download of "${download.filename}"`, 'warning');
        await this.updateUI();
    }
    
    async removeDownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download) {
            console.error('Download not found for ID:', downloadId);
            return;
        }
        
        // Only allow removal of completed, cancelled, or failed downloads
        if (!['completed', 'cancelled', 'failed'].includes(download.status)) {
            console.error('Cannot remove download - not in final state. Status:', download.status);
            return;
        }
        
        // Remove from downloads map
        this.downloads.delete(downloadId);
        
        // Remove from queue if present
        const queueIndex = this.queue.findIndex(d => d.id === downloadId);
        if (queueIndex !== -1) {
            this.queue.splice(queueIndex, 1);
        }
        
        // Remove the DOM element
        const downloadItem = document.getElementById(`download-${download.id}`);
        if (downloadItem) {
            downloadItem.remove();
        }
        
        this.showNotification(`Removed "${download.filename}" from download list`, 'info');
        await this.updateUI();
    }
    
    async redownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download) {
            console.error('Download not found for ID:', downloadId);
            return;
        }
        
        // Only allow redownload of cancelled or failed downloads
        if (!['cancelled', 'failed'].includes(download.status)) {
            console.error('Cannot redownload - not in failed/cancelled state. Status:', download.status);
            return;
        }
        
        // Check if ROM is already being downloaded
        if (this.downloadingRoms.has(download.romId)) {
            this.showNotification(`"${download.filename}" is already being downloaded`, 'warning');
            return;
        }
        
        // Reset download data
        download.status = 'queued';
        download.progress = 0;
        download.downloadedSize = '0 B';
        download.totalSize = 'Unknown';
        download.speed = '0 B/s';
        download.startTime = null;
        download.endTime = null;
        download.error = null;
        download.gid = null;
        
        // Create new temporary folder
        const newDownloadId = this.generateId();
        const tempFolderName = `temp_${newDownloadId}`;
        const tempFolderPath = `${this.downloadPath}/${tempFolderName}`;
        download.id = newDownloadId;
        download.tempFolderPath = tempFolderPath;
        download.tempFolderName = tempFolderName;
        
        // Remove old download from map and add new one
        this.downloads.delete(downloadId);
        this.downloads.set(newDownloadId, download);
        
        // Add to queue
        this.queue.push(download);
        this.downloadingRoms.add(download.romId);
        
        // Update the DOM element ID
        const downloadItem = document.getElementById(`download-${downloadId}`);
        if (downloadItem) {
            downloadItem.id = `download-${newDownloadId}`;
        }
        
        this.showNotification(`Re-added "${download.filename}" to download queue`, 'info');
        await this.updateUI();
        
        // Process queue
        await this.processQueue();
    }
    
    async createTempFolder(download) {
        try {
            // Ensure the main download directory exists
            await window.electronAPI.ensureDirectoryExists(this.downloadPath);
            
            // Create the temporary folder for this download
            await window.electronAPI.ensureDirectoryExists(download.tempFolderPath);
            
            console.log(`Created temp folder: ${download.tempFolderPath}`);
        } catch (error) {
            console.error('Failed to create temp folder:', error);
            throw new Error(`Failed to create temporary folder: ${error.message}`);
        }
    }
    
    async cleanupTempFolder(download) {
        try {
            if (download.tempFolderPath) {
                const cleanupResult = await window.electronAPI.apiRequest({
                    method: 'POST',
                    endpoint: '/api/cleanup-download-files',
                    data: {
                        files: [download.tempFolderPath]
                    }
                });
                
                if (cleanupResult.success) {
                    console.log(`Cleaned up temp folder: ${download.tempFolderPath}`);
                } else {
                    console.error('Failed to cleanup temp folder via Python backend:', cleanupResult.error);
                }
            }
        } catch (error) {
            console.error('Failed to cleanup temp folder:', error);
            // Don't throw error - cleanup failure shouldn't prevent other operations
        }
    }
    
    async moveCompletedDownload(download) {
        try {
            const tempFilePath = `${download.tempFolderPath}/${download.filename}`;
            const finalFilePath = `${this.downloadPath}/${download.filename}`;
            
            console.log(`Moving completed download: ${tempFilePath} -> ${finalFilePath}`);
            
            // First, check if the temp file exists at the expected location
            const fileExistsResult = await window.electronAPI.checkFileExists(tempFilePath);
            
            if (!fileExistsResult.success) {
                console.error('Failed to check if temp file exists:', fileExistsResult.error);
                throw new Error(`Failed to check temp file: ${fileExistsResult.error}`);
            }
            
            if (!fileExistsResult.exists) {
                console.warn(`Temp file not found at expected location: ${tempFilePath}`);
                console.log('This might be due to aria2 using a different download path. Attempting to find the file...');
                
                // Try to find the file in common download locations
                const commonPaths = [
                    `${this.downloadPath}/${download.filename}`,
                    `${download.tempFolderPath}/${download.filename}`,
                    `Downloads/ROMs/${download.filename}`,
                    `Downloads/${download.filename}`
                ];
                
                let foundPath = null;
                for (const path of commonPaths) {
                    const existsResult = await window.electronAPI.checkFileExists(path);
                    if (existsResult.success && existsResult.exists) {
                        foundPath = path;
                        console.log(`Found file at: ${foundPath}`);
                        break;
                    }
                }
                
                if (foundPath) {
                    // If the file is already in the final location, just clean up
                    if (foundPath === finalFilePath) {
                        console.log('File is already in final location, cleaning up temp folder');
                        await this.cleanupTempFolder(download);
                        return;
                    } else {
                        // Move from found location to final location
                        console.log(`Moving from found location: ${foundPath} -> ${finalFilePath}`);
                        const moveResult = await window.electronAPI.apiRequest({
                            method: 'POST',
                            endpoint: '/api/move-file',
                            data: {
                                source: foundPath,
                                destination: finalFilePath
                            }
                        });
                        
                        if (moveResult.success) {
                            console.log(`Moved completed download: ${foundPath} -> ${finalFilePath}`);
                            await this.cleanupTempFolder(download);
                            return;
                        } else {
                            throw new Error(`Failed to move from found location: ${moveResult.error}`);
                        }
                    }
                } else {
                    throw new Error(`Could not find completed download file: ${download.filename}`);
                }
            }
            
            // Move the completed file from temp folder to final location
            const moveResult = await window.electronAPI.apiRequest({
                method: 'POST',
                endpoint: '/api/move-file',
                data: {
                    source: tempFilePath,
                    destination: finalFilePath
                }
            });
            
            if (moveResult.success) {
                console.log(`Moved completed download: ${tempFilePath} -> ${finalFilePath}`);
                
                // Clean up the temp folder after successful move
                await this.cleanupTempFolder(download);
            } else {
                console.error('Failed to move completed download:', moveResult.error);
                throw new Error(`Failed to move completed download: ${moveResult.error}`);
            }
        } catch (error) {
            console.error('Error moving completed download:', error);
            throw error;
        }
    }
    
    async cleanupPartialDownload(download) {
        try {
            // Clean up the entire temp folder instead of individual files
            await this.cleanupTempFolder(download);
        } catch (error) {
            console.error('Failed to cleanup partial download files:', error);
            // Don't throw error - cleanup failure shouldn't prevent cancellation
        }
    }
    
    async pauseDownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download) {
            console.error('Download not found for ID:', downloadId);
            return;
        }
        
        if (download.status !== 'downloading') {
            console.error('Cannot pause download - not downloading. Status:', download.status);
            return;
        }
        
        if (!download.gid) {
            console.error('Cannot pause download - no GID');
            return;
        }
        
        try {
            await window.electronAPI.aria2PauseDownload({ gid: download.gid });
            download.status = 'paused';
            
            // Update the card to reflect the paused status
            const downloadItem = document.getElementById(`download-${download.id}`);
            if (downloadItem) {
                this.updateDownloadCardStatus(downloadItem, download);
            }
            
            this.showNotification(`Paused download of "${download.filename}"`, 'info');
            await this.updateUI();
        } catch (error) {
            console.error('Failed to pause download:', error);
            this.showNotification(`Failed to pause download`, 'error');
        }
    }
    
    async resumeDownload(downloadId) {
        const download = this.downloads.get(downloadId);
        if (!download) {
            console.error('Download not found for ID:', downloadId);
            return;
        }
        
        if (download.status !== 'paused') {
            console.error('Cannot resume download - not paused. Status:', download.status);
            return;
        }
        
        if (!download.gid) {
            console.error('Cannot resume download - no GID');
            return;
        }
        
        try {
            await window.electronAPI.aria2ResumeDownload({ gid: download.gid });
            download.status = 'downloading';
            
            // Update the card to reflect the downloading status
            const downloadItem = document.getElementById(`download-${download.id}`);
            if (downloadItem) {
                this.updateDownloadCardStatus(downloadItem, download);
            }
            
            this.showNotification(`Resumed download of "${download.filename}"`, 'info');
            await this.updateUI();
        } catch (error) {
            console.error('Failed to resume download:', error);
            this.showNotification(`Failed to resume download`, 'error');
        }
    }
    
    startStatusPolling() {
        // Poll aria2 status every 500ms for faster completion detection
        // This helps catch fast downloads that complete before the next 1-second poll
        setInterval(async () => {
            await this.updateDownloadStatuses();
        }, 500);
    }
    
    async updateDownloadStatuses() {
        try {
            this.activeDownloads = [];
    
            // Get all downloads from aria2 (active + waiting)
            const [activeResult, waitingResult] = await Promise.all([
                window.electronAPI.aria2GetActiveDownloads(),
                window.electronAPI.aria2GetWaitingDownloads()
            ]);
    
            const allAria2Downloads = [];
            if (activeResult.success) allAria2Downloads.push(...activeResult.downloads);
            if (waitingResult.success) allAria2Downloads.push(...waitingResult.downloads);
    
            // Update local downloads
            for (const download of this.downloads.values()) {
                if (!download.gid) continue; // not yet added to aria2
    
                const aria2Download = allAria2Downloads.find(d => d.gid === download.gid);
                if (aria2Download) {
                    if (aria2Download.status === 'active') this.activeDownloads.push(download);
                    await this.updateDownloadFromAria2(download, aria2Download);
                } else {
                    // Download not found in active/waiting lists - this could mean:
                    // 1. It completed very quickly and aria2 removed it from lists
                    // 2. It failed and was removed
                    // 3. It's still starting up
                    
                    if (download.status === 'starting') {
                        // The download was added but not yet active/waiting in aria2, assume queued
                        download.status = 'queued';
                        const item = document.getElementById(`download-${download.id}`);
                        if (item) this.updateDownloadCardStatus(item, download);
                    } else if (download.status === 'downloading' || download.status === 'queued') {
                        // Download was previously active/queued but now missing from lists
                        // This often means it completed or failed - check with tellStatus
                        try {
                            const tellResult = await window.electronAPI.aria2TellStatus(download.gid);
                            if (tellResult.success && tellResult.download) {
                                await this.updateDownloadFromAria2(download, tellResult.download);
                            } else {
                                // If tellStatus fails, the download might have been removed/cancelled
                                download.status = 'failed';
                                download.error = 'Download not found in aria2';
                                const item = document.getElementById(`download-${download.id}`);
                                if (item) this.updateDownloadCardStatus(item, download);
                            }
                        } catch (error) {
                            console.error('Error checking tellStatus for missing download:', error);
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
    
    /**
     * FIXED: Dedup notifications — only act when status actually changes.
     * Also keep progress/speed updates lightweight when status is unchanged.
     */
    async updateDownloadFromAria2(download, aria2Download) {
        // Keep the old status to detect transitions
        const oldStatus = download.status;
        
        // Update progress data (safe even if status unchanged)
        if (aria2Download.totalLength && aria2Download.completedLength) {
            // Note: aria2 values may be strings; ensure numeric division
            const total = Number(aria2Download.totalLength);
            const completed = Number(aria2Download.completedLength);
            if (total > 0) {
                download.progress = (completed / total) * 100;
            }
            download.downloadedSize = this.formatBytes(completed);
            download.totalSize = this.formatBytes(total);
        }
        
        // Update speed
        if (aria2Download.downloadSpeed != null) {
            download.speed = this.formatBytes(Number(aria2Download.downloadSpeed)) + '/s';
        }
        
        // Map aria2 status to local status
        let newStatus = oldStatus;
        
        switch (aria2Download.status) {
            case 'active':
                newStatus = 'downloading';
                break;
            case 'waiting':
                newStatus = 'queued';
                break;
            case 'paused':
                newStatus = 'paused';
                break;
            case 'complete':
            case 'completed':
                newStatus = 'completed';
                break;
            case 'error':
            case 'removed':
                newStatus = 'failed';
                break;
            default:
                // Keep previous status if aria2 returns something unexpected
                newStatus = oldStatus;
        }
        
        // Enhanced completion detection: handle downloads that get stuck at high percentages
        if (newStatus === 'downloading') {
            // Track progress stagnation for any high percentage download
            const currentTime = Date.now();
            
            // Initialize progress tracking if not exists
            if (!download.progressTracking) {
                download.progressTracking = {
                    lastProgress: download.progress,
                    lastProgressTime: currentTime,
                    lastSpeed: download.speed
                };
            }
            
            const progressTracking = download.progressTracking;
            const progressStagnant = download.progress === progressTracking.lastProgress;
            const speedStagnant = download.speed === progressTracking.lastSpeed;
            const timeSinceLastProgress = currentTime - progressTracking.lastProgressTime;
            
            // Always check aria2 tellStatus for downloads at 99%+ (aria2 may not report complete in active lists)
            if (download.progress >= 99.0) {
                try {
                    const tellResult = await window.electronAPI.aria2TellStatus(download.gid);
                    if (tellResult.success && tellResult.download) {
                        if (tellResult.download.status === 'complete' || tellResult.download.status === 'completed') {
                            newStatus = 'completed';
                        }
                    }
                } catch (error) {
                    console.error('Error checking aria2 tellStatus for completion:', error);
                }
            }
            
            // Check if download is stuck (no progress or speed change for 8 seconds)
            if (progressStagnant && speedStagnant && timeSinceLastProgress > 8000) {
                // For downloads at 90%+ that are stuck, check aria2 tellStatus again
                if (download.progress >= 90.0) {
                    try {
                        const tellResult = await window.electronAPI.aria2TellStatus(download.gid);
                        if (tellResult.success && tellResult.download) {
                            if (tellResult.download.status === 'complete' || tellResult.download.status === 'completed') {
                                newStatus = 'completed';
                            }
                        }
                    } catch (error) {
                        console.error('Error checking aria2 tellStatus for completion:', error);
                    }
                }
                
                // Force completion if stuck for more than 20 seconds at 90%+
                if (download.progress >= 90.0 && timeSinceLastProgress > 20000) {
                    newStatus = 'completed';
                }
            }
            
            // Update progress tracking
            if (!progressStagnant || !speedStagnant) {
                progressTracking.lastProgress = download.progress;
                progressTracking.lastProgressTime = currentTime;
                progressTracking.lastSpeed = download.speed;
            }
        } else {
            // Reset progress tracking for non-downloading statuses
            download.progressTracking = null;
        }
        
        // Only react if status actually changed
        if (newStatus !== oldStatus) {
            // Don't change status if we've already cancelled the download
            if (oldStatus === 'cancelled') {
                return;
            }
            
            download.status = newStatus;
            
            // Clear restoredFromSession flag once aria2 has properly picked up the download
            if (download.restoredFromSession && (newStatus === 'downloading' || newStatus === 'queued' || newStatus === 'paused')) {
                download.restoredFromSession = false;
                console.log(`Download ${download.filename} successfully restored from session`);
            }

            if (newStatus === 'completed') {
                download.progress = 100;
                download.endTime = Date.now();
                this.downloadingRoms.delete(download.romId); // Remove from downloading set
                
                // Re-enable the download button
                this.reenableDownloadButton(download.romId);
                
                // Move the completed download from temp folder to final location
                try {
                    await this.moveCompletedDownload(download);
                    this.showNotification(`Downloaded "${download.filename}" successfully`, 'success');
                    
                    // Refresh downloaded files list to update download button states
                    if (window.mainPage && window.mainPage.loadDownloadedRoms) {
                        await window.mainPage.loadDownloadedRoms();
                        // Regenerate ROM cards to update download button states
                        window.mainPage.regenerateRomCards();
                    }
                } catch (moveError) {
                    console.error('Failed to move completed download:', moveError);
                    this.showNotification(`Downloaded "${download.filename}" but failed to move to final location`, 'warning');
                }
                
                this.processQueue(); // trigger next queued download
            } else if (newStatus === 'failed') {
                download.error = aria2Download.errorMessage || 'Download failed';
                this.downloadingRoms.delete(download.romId); // Remove from downloading set
                
                // Re-enable the download button
                this.reenableDownloadButton(download.romId);
                
                this.showNotification(`Failed to download "${download.filename}"`, 'error');
                // Clean up temp folder on failure
                await this.cleanupTempFolder(download);
                this.processQueue();
            }

            // Update card on status change
            const downloadItem = document.getElementById(`download-${download.id}`);
            if (downloadItem) {
                // For completed/failed status, recreate the entire card structure
                if (newStatus === 'completed' || newStatus === 'failed') {
                    this.createDownloadCardStructure(downloadItem, download);
                } else {
                    await this.updateDownloadCardStatus(downloadItem, download);
                }
            }
        } else {
            if (newStatus === 'downloading' || newStatus === 'paused') {
                // Status unchanged but progress/speed may update
                const downloadItem = document.getElementById(`download-${download.id}`);
                if (downloadItem) {
                    this.updateProgressComponents(downloadItem, download);
                }
            }
        }
    }
    
    formatBytes(bytes) {
        if (bytes === 0 || bytes === '0' || bytes == null || isNaN(Number(bytes))) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(Number(bytes)) / Math.log(k));
        return parseFloat((Number(bytes) / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
    
    isRomDownloading(romId) {
        return this.downloadingRoms.has(romId);
    }
    
    reenableDownloadButton(romId) {
        const downloadBtn = document.querySelector(`[data-rom-id="${romId}"].download-btn`);
        if (downloadBtn) {
            downloadBtn.disabled = false;
            downloadBtn.classList.remove('downloading');
            downloadBtn.innerHTML = '<i class="fas fa-download"></i>';
            downloadBtn.title = 'Download ROM';
        }
    }
    
    async testAria2Connection() {
        try {
            const result = await window.electronAPI.aria2TestConnection();
            
            if (result.success) {
                // Get thread count from settings
                let settings = null;
                if (window.mainPage && window.mainPage.currentSettings) {
                    settings = window.mainPage.currentSettings;
                } else if (window.settingsService) {
                    settings = await window.settingsService.getSettings();
                }
                let threadCount = settings?.download_threads || 16;
                // Optional: Display somewhere or log
                // aria2 OK with configured threads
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
            // Notification logged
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
            .filter(([id, download]) => download.status === 'completed' || download.status === 'failed' || download.status === 'cancelled')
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
                let settings = null;
                if (window.mainPage && window.mainPage.currentSettings) {
                    settings = window.mainPage.currentSettings;
                } else if (window.settingsService) {
                    settings = await window.settingsService.getSettings();
                }
                let threadCount = settings?.download_threads || 16;
                let parallelDownloads = settings?.parallel_downloads || 2;
                
                const info = {
                    version: result.version,
                    threads: threadCount,
                    connections: threadCount,
                    parallelDownloads: parallelDownloads,
                    status: 'ready'
                };
                
                console.log('📊 Aria2 current configuration:', info);
                return info;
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
        // aria2 Info logged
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
