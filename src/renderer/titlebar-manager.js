/**
 * Title Bar Manager - Handles custom title bar functionality
 */
class TitleBarManager {
    constructor() {
        this.isMaximized = false;
        this.titleElement = null;
        this.minimizeBtn = null;
        this.maximizeBtn = null;
        this.closeBtn = null;
    }

    /**
     * Initialize title bar
     */
    init() {
        this.setupElements();
        this.setupEventListeners();
        this.updateTitle();
    }

    /**
     * Set up DOM elements
     */
    setupElements() {
        this.titleElement = document.getElementById('titlebar-title');
        this.minimizeBtn = document.getElementById('minimize-btn');
        this.maximizeBtn = document.getElementById('maximize-btn');
        this.closeBtn = document.getElementById('close-btn');
        this.settingsBtn = document.getElementById('titlebar-settings-btn');
        this.downloadsBtn = document.getElementById('titlebar-downloads-btn');
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        if (this.minimizeBtn) {
            this.minimizeBtn.addEventListener('click', () => {
                this.minimizeWindow();
            });
        }

        if (this.maximizeBtn) {
            this.maximizeBtn.addEventListener('click', () => {
                this.toggleMaximize();
            });
        }

        if (this.closeBtn) {
            this.closeBtn.addEventListener('click', () => {
                this.closeWindow();
            });
        }

        if (this.settingsBtn) {
            this.settingsBtn.addEventListener('click', () => {
                this.openSettings();
            });
        }

        if (this.downloadsBtn) {
            this.downloadsBtn.addEventListener('click', () => {
                this.openDownloads();
            });
        }

        // Listen for window state changes
        window.addEventListener('resize', () => {
            this.updateMaximizeButton();
        });

        // Listen for window state changes from main process
        if (window.electronAPI && window.electronAPI.onWindowStateChange) {
            window.electronAPI.onWindowStateChange((isMaximized) => {
                this.setMaximized(isMaximized);
            });
        }
    }

    /**
     * Minimize window
     */
    minimizeWindow() {
        if (window.electronAPI && window.electronAPI.minimizeWindow) {
            window.electronAPI.minimizeWindow();
        }
    }

    /**
     * Toggle maximize/restore
     */
    toggleMaximize() {
        if (window.electronAPI && window.electronAPI.toggleMaximize) {
            window.electronAPI.toggleMaximize();
        }
    }

    /**
     * Close window
     */
    closeWindow() {
        if (window.electronAPI && window.electronAPI.closeWindow) {
            window.electronAPI.closeWindow();
        }
    }

    /**
     * Open settings
     */
    openSettings() {
        // Hide all content sections first
        const contentSections = document.querySelectorAll('.content-section');
        contentSections.forEach(section => {
            section.style.display = 'none';
        });
        
        // Show settings section
        const settingsSection = document.getElementById('settings-section');
        if (settingsSection) {
            settingsSection.style.display = 'block';
            
            // Update page title
            this.updateTitle('Settings');
            
            // Update active state in sidebar if needed
            const sidebarLinks = document.querySelectorAll('.sidebar-nav a');
            sidebarLinks.forEach(link => {
                link.classList.remove('active');
            });
            
            console.log('Settings section opened');
        } else {
            console.log('Settings section not found');
        }
    }

    /**
     * Open downloads
     */
    openDownloads() {
        // Show download panel instead of navigating
        if (window.downloadManager) {
            window.downloadManager.toggleDownloadPanel();
        } else {
            console.log('Download manager not available');
        }
    }

    /**
     * Update maximize button icon
     */
    updateMaximizeButton() {
        if (!this.maximizeBtn) return;

        if (this.isMaximized) {
            this.maximizeBtn.classList.remove('maximize');
            this.maximizeBtn.classList.add('restore');
            this.maximizeBtn.title = 'Restore';
        } else {
            this.maximizeBtn.classList.remove('restore');
            this.maximizeBtn.classList.add('maximize');
            this.maximizeBtn.title = 'Maximize';
        }
    }

    /**
     * Set window maximized state
     */
    setMaximized(maximized) {
        this.isMaximized = maximized;
        this.updateMaximizeButton();
    }

    /**
     * Update title
     */
    updateTitle(title = null) {
        if (!this.titleElement) return;

        if (title) {
            this.titleElement.textContent = title;
        } else {
            // Get current page title
            const pageTitle = document.getElementById('page-title');
            if (pageTitle) {
                this.titleElement.textContent = pageTitle.textContent;
            }
        }
    }

    /**
     * Get title bar elements for status managers
     */
    getStatusElements() {
        return {
            internetStatus: document.getElementById('titlebar-internet-status'),
            internetIndicator: document.getElementById('titlebar-internet-indicator'),
            backendStatus: document.getElementById('titlebar-backend-status'),
            backendIndicator: document.getElementById('titlebar-status-indicator')
        };
    }
}

// Create global instance
window.titleBarManager = new TitleBarManager();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (window.titleBarManager) {
        window.titleBarManager.init();
    }
});
