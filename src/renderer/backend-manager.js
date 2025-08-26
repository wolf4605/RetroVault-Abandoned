/**
 * Backend Manager - Handles backend process management and status monitoring
 */
class BackendManager {
    constructor() {
        this.isRunning = false;
        this.lastCheck = null;
        this.checkInterval = null;
        this.statusCallbacks = [];
    }

    /**
     * Initialize backend monitoring
     */
    async init() {
        // Set up UI elements
        this.setupUI();
        
        // Start periodic status checking
        this.startStatusMonitoring();
        
        // Initial status check
        await this.checkStatus();
    }

    /**
     * Set up UI elements
     */
    setupUI() {
        // Try to get title bar elements first, fall back to header elements
        const titleBarElements = window.titleBarManager ? window.titleBarManager.getStatusElements() : null;
        
        if (titleBarElements && titleBarElements.backendIndicator) {
            this.statusElement = titleBarElements.backendIndicator;
            this.backendStatusElement = titleBarElements.backendStatus;
        } else {
            this.statusElement = document.getElementById('status-indicator');
            this.backendStatusElement = document.getElementById('backend-status');
        }
        
        if (this.backendStatusElement) {
            this.backendStatusElement.addEventListener('click', () => {
                this.handleStatusClick();
            });
        }
    }

    /**
     * Start periodic status monitoring
     */
    startStatusMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }
        
        this.checkInterval = setInterval(async () => {
            await this.checkStatus();
        }, 30000); // Check every 30 seconds
    }

    /**
     * Stop status monitoring
     */
    stopStatusMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }

    /**
     * Check backend status
     */
    async checkStatus() {
        try {
            // Show connecting state if this is the first check
            if (this.lastCheck === null && this.statusElement) {
                this.statusElement.className = 'status-indicator connecting';
            }
            
            const status = await window.electronAPI.checkBackendStatus();
            const wasRunning = this.isRunning;
            this.isRunning = status.backendRunning;
            this.lastCheck = new Date();

            // Notify callbacks if status changed
            if (wasRunning !== this.isRunning) {
                this.notifyStatusChange(this.isRunning, status);
            }

            return status;
        } catch (error) {
            console.error('Error checking backend status:', error);
            this.isRunning = false;
            this.lastCheck = new Date();
            this.updateStatusUI(false);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get backend process info
     */
    async getBackendInfo() {
        try {
            return await window.electronAPI.getBackendInfo();
        } catch (error) {
            console.error('Error getting backend info:', error);
            return { running: false, pid: null, killed: null };
        }
    }

    /**
     * Restart backend server
     */
    async restartBackend() {
        try {
            console.log('Restarting backend server...');
            const result = await window.electronAPI.restartBackend();
            
            if (result.success) {
                // Wait a moment for restart
                setTimeout(async () => {
                    await this.checkStatus();
                }, 2000);
            }
            
            return result;
        } catch (error) {
            console.error('Error restarting backend:', error);
            return { success: false, error: error.message };
        }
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
    notifyStatusChange(isRunning, status) {
        // Update UI
        this.updateStatusUI(isRunning);
        
        // Notify callbacks
        this.statusCallbacks.forEach(callback => {
            try {
                callback(isRunning, status);
            } catch (error) {
                console.error('Error in status change callback:', error);
            }
        });
    }

    /**
     * Update status UI
     */
    updateStatusUI(isRunning) {
        if (!this.statusElement) return;
        
        this.statusElement.className = 'status-indicator';
        
        if (isRunning) {
            this.statusElement.classList.add('online');
            this.backendStatusElement.title = 'Backend is running';
        } else {
            this.statusElement.classList.add('offline');
            this.backendStatusElement.title = 'Backend is offline - Click to restart';
        }
    }

    /**
     * Handle status click
     */
    async handleStatusClick() {
        if (!this.isRunning) {
            // Show connecting state
            if (this.statusElement) {
                this.statusElement.className = 'status-indicator connecting';
            }
            
            // Try to restart backend
            const result = await this.restartBackend();
            
            if (!result.success) {
                // Show error notification
                if (window.mainPage && window.mainPage.showNotification) {
                    window.mainPage.showNotification('Failed to restart backend', 'error');
                }
            }
        } else {
            // Show backend info
            const info = await this.getBackendInfo();
            if (window.mainPage && window.mainPage.showNotification) {
                window.mainPage.showNotification(`Backend PID: ${info.pid || 'Unknown'}`, 'info');
            }
        }
    }

    /**
     * Get current status
     */
    getStatus() {
        return {
            isRunning: this.isRunning,
            lastCheck: this.lastCheck,
            monitoring: !!this.checkInterval
        };
    }

    /**
     * Cleanup
     */
    destroy() {
        this.stopStatusMonitoring();
        this.statusCallbacks = [];
    }
}

// Create global instance
window.backendManager = new BackendManager();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (window.backendManager) {
        window.backendManager.init();
    }
});
