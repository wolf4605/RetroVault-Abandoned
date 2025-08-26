/**
 * View Toggle Manager - Handles grid/list view switching
 */
class ViewToggleManager {
    constructor() {
        this.currentView = 'grid'; // Default view
        this.toggleBtn = null;
        this.toggleIcon = null;
        this.romsContainer = null;
    }

    /**
     * Initialize view toggle
     */
    init() {
        this.setupElements();
        this.setupEventListeners();
        this.updateView();
    }

    /**
     * Set up DOM elements
     */
    setupElements() {
        this.toggleBtn = document.getElementById('view-toggle-btn');
        this.toggleIcon = document.getElementById('view-toggle-icon');
        this.romsContainer = document.querySelector('.rom-grid');
        
        // Setup elements
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        if (this.toggleBtn) {
            this.toggleBtn.addEventListener('click', async () => {
                await this.toggleView();
            });
        }
    }

    /**
     * Toggle between grid and list view
     */
    async toggleView() {
        this.currentView = this.currentView === 'grid' ? 'list' : 'grid';
        this.updateView();
        await this.saveViewPreference();
        
        // Small delay to ensure settings are saved before any potential reload
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    /**
     * Update the view and UI
     */
    updateView() {
        if (!this.romsContainer) {
            console.warn('ViewToggleManager updateView - romsContainer not found');
            return;
        }

        // Update container class
        this.romsContainer.className = `rom-grid ${this.currentView}-view`;

        // Update button state
        if (this.toggleBtn) {
            this.toggleBtn.classList.toggle('active', this.currentView === 'list');
        }

        // Update icon
        if (this.toggleIcon) {
            this.toggleIcon.className = this.currentView === 'grid' 
                ? 'fas fa-th-large' 
                : 'fas fa-list';
        }

        // Update button title
        if (this.toggleBtn) {
            this.toggleBtn.title = this.currentView === 'grid' ? 'Switch to List View' : 'Switch to Grid View';
        }
    }

    /**
     * Save view preference to settings
     */
    async saveViewPreference() {
        try {
            if (window.settingsService) {
                await window.settingsService.updateSettings({
                    view_preference: this.currentView
                });
            } else {
                console.error('SettingsService not available');
            }
        } catch (error) {
            console.warn('Could not save view preference:', error);
        }
    }

    /**
     * Load view preference from settings
     */
    async loadViewPreference() {
        try {
            // Wait for MainPage to be available and settings to be loaded
            let attempts = 0;
            const maxAttempts = 50; // 5 seconds max wait
            
            while (attempts < maxAttempts) {
                if (window.mainPage && window.mainPage.currentSettings && window.mainPage.settingsLoaded) {
                    const settings = window.mainPage.currentSettings;
                    
                    if (settings && settings.view_preference) {
                        this.currentView = settings.view_preference;
                        this.updateView();
                        console.log('ViewToggleManager: Applied view preference from MainPage:', this.currentView);
                        return;
                    }
                    break;
                }
                
                // Wait 100ms before next attempt
                await new Promise(resolve => setTimeout(resolve, 100));
                attempts++;
            }
            
            // Fallback to settings service if MainPage not available
            if (window.settingsService) {
                const settings = await window.settingsService.getSettings();
                
                if (settings && settings.view_preference) {
                    this.currentView = settings.view_preference;
                    this.updateView();
                    console.log('ViewToggleManager: Applied view preference from SettingsService:', this.currentView);
                }
            }
        } catch (error) {
            console.warn('Could not load view preference:', error);
        }
    }

    /**
     * Set view programmatically
     */
    setView(view) {
        if (view === 'grid' || view === 'list') {
            this.currentView = view;
            this.updateView();
        }
    }

    /**
     * Get current view
     */
    getCurrentView() {
        return this.currentView;
    }

    /**
     * Apply current view to ROM grid (called after ROMs are rendered)
     */
    applyCurrentView() {
        if (this.romsContainer) {
            // Remove any existing view classes
            this.romsContainer.classList.remove('grid-view', 'list-view');
            // Add current view class
            this.romsContainer.classList.add(`${this.currentView}-view`);
            // View applied
        }
    }
}

// Create global instance
window.viewToggleManager = new ViewToggleManager();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (window.viewToggleManager) {
        window.viewToggleManager.init();
        // Load saved preference after initialization (will wait for MainPage settings)
        setTimeout(() => {
            window.viewToggleManager.loadViewPreference();
        }, 100);
    }
});

// Also try to initialize when the page content is loaded (in case ROMs container is added dynamically)
window.addEventListener('load', () => {
    if (window.viewToggleManager) {
        // Retry setup elements in case they weren't available during DOMContentLoaded
        window.viewToggleManager.setupElements();
        // Load saved preference after initialization (will wait for MainPage settings)
        setTimeout(() => {
            window.viewToggleManager.loadViewPreference();
        }, 100);
    }
});
