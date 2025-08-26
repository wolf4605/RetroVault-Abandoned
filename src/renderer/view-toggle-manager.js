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
        
        // Debug logging
        console.log('ViewToggleManager setupElements:', {
            toggleBtn: !!this.toggleBtn,
            toggleIcon: !!this.toggleIcon,
            romsContainer: !!this.romsContainer
        });
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        if (this.toggleBtn) {
            this.toggleBtn.addEventListener('click', () => {
                this.toggleView();
            });
        }
    }

    /**
     * Toggle between grid and list view
     */
    toggleView() {
        this.currentView = this.currentView === 'grid' ? 'list' : 'grid';
        this.updateView();
        this.saveViewPreference();
    }

    /**
     * Update the view and UI
     */
    updateView() {
        console.log('ViewToggleManager updateView - currentView:', this.currentView, 'romsContainer:', !!this.romsContainer);
        
        if (!this.romsContainer) {
            console.warn('ViewToggleManager updateView - romsContainer not found');
            return;
        }

        // Update container class
        this.romsContainer.className = `rom-grid ${this.currentView}-view`;
        console.log('ViewToggleManager updateView - updated container class:', this.romsContainer.className);

        // Update button state
        if (this.toggleBtn) {
            this.toggleBtn.classList.toggle('active', this.currentView === 'list');
            console.log('ViewToggleManager updateView - button active state:', this.currentView === 'list');
        }

        // Update icon
        if (this.toggleIcon) {
            this.toggleIcon.className = this.currentView === 'grid' 
                ? 'fas fa-th-large' 
                : 'fas fa-list';
            console.log('ViewToggleManager updateView - updated icon:', this.toggleIcon.className);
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
            if (window.electronAPI && window.electronAPI.updateUserSettings) {
                await window.electronAPI.updateUserSettings({
                    view_preference: this.currentView
                });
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
            if (window.electronAPI && window.electronAPI.getUserSettings) {
                const settings = await window.electronAPI.getUserSettings();
                console.log('ViewToggleManager loadViewPreference - settings:', settings);
                
                if (settings && settings.success && settings.data && settings.data.view_preference) {
                    this.currentView = settings.data.view_preference;
                    console.log('ViewToggleManager - loaded preference:', this.currentView);
                    this.updateView();
                } else {
                    console.log('ViewToggleManager - no saved preference found, using default:', this.currentView);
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
            console.log('ViewToggleManager applyCurrentView - applied:', this.currentView);
        }
    }
}

// Create global instance
window.viewToggleManager = new ViewToggleManager();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (window.viewToggleManager) {
        window.viewToggleManager.init();
        // Load saved preference after initialization
        window.viewToggleManager.loadViewPreference();
    }
});

// Also try to initialize when the page content is loaded (in case ROMs container is added dynamically)
window.addEventListener('load', () => {
    if (window.viewToggleManager) {
        // Retry setup elements in case they weren't available during DOMContentLoaded
        window.viewToggleManager.setupElements();
        window.viewToggleManager.loadViewPreference();
    }
});
