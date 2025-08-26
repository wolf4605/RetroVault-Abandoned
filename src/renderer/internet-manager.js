/**
 * Internet Manager - Handles internet connection monitoring and status display
 */
class InternetManager {
    constructor() {
        this.isOnline = navigator.onLine;
        this.lastCheck = null;
        this.checkInterval = null;
        this.statusCallbacks = [];
        this.statusElement = null;
        this.internetStatusElement = null;
        this.testUrls = [
            'https://www.google.com/favicon.ico',
            'https://www.cloudflare.com/favicon.ico',
            'https://httpbin.org/get',
            'https://api.github.com/zen'
        ]; // Multiple fallback endpoints
    }

    /**
     * Initialize internet monitoring
     */
    async init() {
        // Set up UI elements
        this.setupUI();
        
        // Start periodic connection checking
        this.startConnectionMonitoring();
        
        // Initial status check
        await this.checkConnection();
        
        // Listen for online/offline events
        window.addEventListener('online', () => this.handleOnlineEvent());
        window.addEventListener('offline', () => this.handleOfflineEvent());
    }

    /**
     * Set up UI elements
     */
    setupUI() {
        // Try to get title bar elements first, fall back to header elements
        const titleBarElements = window.titleBarManager ? window.titleBarManager.getStatusElements() : null;
        
        if (titleBarElements && titleBarElements.internetIndicator) {
            this.statusElement = titleBarElements.internetIndicator;
            this.internetStatusElement = titleBarElements.internetStatus;
        } else {
            this.statusElement = document.getElementById('internet-indicator');
            this.internetStatusElement = document.getElementById('internet-status');
        }
        
        if (this.internetStatusElement) {
            this.internetStatusElement.addEventListener('click', () => {
                this.handleStatusClick();
            });
        }
    }

    /**
     * Start periodic connection monitoring
     */
    startConnectionMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }
        
        this.checkInterval = setInterval(async () => {
            await this.checkConnection();
        }, 30000); // Check every 30 seconds
    }

    /**
     * Stop connection monitoring
     */
    stopConnectionMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }

    /**
     * Check internet connection
     */
    async checkConnection() {
        try {
            // Show checking state if this is the first check
            if (this.lastCheck === null && this.statusElement) {
                this.statusElement.className = 'status-indicator connecting';
            }
            
            // Try the actual connection test
            let isConnected = await this.testConnection();
            
            // If connection test fails, fall back to browser's online status
            if (!isConnected && navigator.onLine) {
                console.log('Connection test failed but browser reports online, using browser status');
                isConnected = true;
            }
            
            const wasOnline = this.isOnline;
            this.isOnline = isConnected;
            this.lastCheck = new Date();

            // Notify callbacks if status changed
            if (wasOnline !== this.isOnline) {
                this.notifyStatusChange(this.isOnline);
            }
            
            this.updateStatusUI(this.isOnline);

            return { success: true, isOnline: this.isOnline };
        } catch (error) {
            console.error('Error checking internet connection:', error);
            this.isOnline = false;
            this.lastCheck = new Date();
            this.updateStatusUI(false);
            return { success: false, error: error.message };
        }
    }

    /**
     * Test actual internet connection with multiple fallback URLs
     */
    async testConnection() {
        // Try external endpoints
        for (const url of this.testUrls) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout per URL
                
                const response = await fetch(url, {
                    method: 'GET',
                    signal: controller.signal,
                    cache: 'no-cache'
                });
                
                clearTimeout(timeoutId);
                
                if (response.ok) {
                    console.log(`Internet check successful using: ${url}`);
                    return true;
                }
            } catch (error) {
                console.log(`Internet check failed for ${url}:`, error.message);
                continue; // Try next URL
            }
        }
        
        console.log('All internet check endpoints failed');
        return false;
    }

    /**
     * Handle online event
     */
    async handleOnlineEvent() {
        console.log('Browser detected online status');
        await this.checkConnection();
    }

    /**
     * Handle offline event
     */
    async handleOfflineEvent() {
        console.log('Browser detected offline status');
        this.isOnline = false;
        this.updateStatusUI(false);
        this.notifyStatusChange(false);
    }

    /**
     * Add status change callback
     */
    onStatusChange(callback) {
        this.statusCallbacks.push(callback);
    }

    /**
     * Remove status change callback
     */
    offStatusChange(callback) {
        const index = this.statusCallbacks.indexOf(callback);
        if (index > -1) {
            this.statusCallbacks.splice(index, 1);
        }
    }

    /**
     * Notify all status change callbacks
     */
    notifyStatusChange(isOnline) {
        // Update UI
        this.updateStatusUI(isOnline);
        
        // Notify callbacks
        this.statusCallbacks.forEach(callback => {
            try {
                callback(isOnline);
            } catch (error) {
                console.error('Error in status change callback:', error);
            }
        });
    }

    /**
     * Update status UI
     */
    updateStatusUI(isOnline) {
        if (!this.statusElement || !this.internetStatusElement) return;
        
        this.statusElement.className = 'status-indicator';
        
        if (isOnline) {
            this.statusElement.classList.add('online');
            this.internetStatusElement.title = 'Internet connection available';
        } else {
            this.statusElement.classList.add('offline');
            this.internetStatusElement.title = 'No internet connection - Click to test';
        }
    }

    /**
     * Handle status click
     */
    async handleStatusClick() {
        // Show connecting state
        if (this.statusElement) {
            this.statusElement.className = 'status-indicator connecting';
        }
        
        // Test connection
        const result = await this.checkConnection();
        
        if (!result.success) {
            // Show error notification
            if (window.mainPage && window.mainPage.showNotification) {
                window.mainPage.showNotification('Failed to test internet connection', 'error');
            }
        } else if (result.isOnline) {
            // Show success notification
            if (window.mainPage && window.mainPage.showNotification) {
                window.mainPage.showNotification('Internet connection restored!', 'success');
            }
        } else {
            // Show offline notification
            if (window.mainPage && window.mainPage.showNotification) {
                window.mainPage.showNotification('No internet connection detected', 'error');
            }
        }
    }

    /**
     * Get current status
     */
    getStatus() {
        return {
            isOnline: this.isOnline,
            lastCheck: this.lastCheck,
            monitoring: !!this.checkInterval
        };
    }

    /**
     * Cleanup
     */
    destroy() {
        this.stopConnectionMonitoring();
        this.statusCallbacks = [];
        
        // Remove event listeners
        window.removeEventListener('online', () => this.handleOnlineEvent());
        window.removeEventListener('offline', () => this.handleOfflineEvent());
    }
}

// Create global instance
window.internetManager = new InternetManager();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (window.internetManager) {
        window.internetManager.init();
    }
});
