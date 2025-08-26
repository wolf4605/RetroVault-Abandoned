/**
 * Centralized Settings Service
 * Manages all settings access and caching to prevent redundant API calls
 */

class SettingsService {
    constructor() {
        this.settingsCache = null;
        this.settingsCacheTime = 0;
        this.settingsCacheDuration = 5 * 60 * 1000; // 5 minutes
        this.isLoadingSettings = false;
        this.settingsLoaded = false;
        this.pendingRequests = [];
    }

    /**
     * Initialize with preloaded settings from main process
     * @param {Object} settings - Preloaded settings object
     */
    initializeWithSettings(settings) {
        if (settings && typeof settings === 'object') {
            // Always use preloaded settings if they're provided (they're fresh from backend)
            this.settingsCache = settings;
            this.settingsCacheTime = Date.now();
            this.settingsLoaded = true;
            console.log('SettingsService: Initialized with preloaded settings');
            
            // Resolve all pending requests
            this.pendingRequests.forEach(resolve => resolve(this.settingsCache));
            this.pendingRequests = [];
        }
    }

    /**
     * Get settings with caching
     * @param {boolean} forceRefresh - Force refresh from backend
     * @returns {Promise<Object>} Settings object
     */
    async getSettings(forceRefresh = false) {
        // If already loading, wait for the current request
        if (this.isLoadingSettings && !forceRefresh) {
            return new Promise((resolve) => {
                this.pendingRequests.push(resolve);
            });
        }

        const currentTime = Date.now();
        
        // Use cached settings if available and not expired, unless force refresh is requested
        // Also force refresh if cache is older than 1 minute to ensure we get recent changes
        const cacheAge = currentTime - this.settingsCacheTime;
        const shouldUseCache = !forceRefresh && this.settingsCache && cacheAge < this.settingsCacheDuration && cacheAge < 60000; // 1 minute max
        
        if (shouldUseCache) {
            return this.settingsCache;
        }

        try {
            this.isLoadingSettings = true;
            // Loading settings from backend
            
            // First try to get settings from main process (faster)
            let settingsResponse = null;
            if (window.electronAPI && window.electronAPI.getUserSettings) {
                try {
                    settingsResponse = await window.electronAPI.getUserSettings();
                } catch (error) {
                    console.warn('SettingsService: Could not load settings from main process:', error);
                }
            }
            
            // Fallback to backend API if main process failed
            if (!settingsResponse || !settingsResponse.success) {
                if (window.apiService) {
                    settingsResponse = await window.apiService.getUserSettings();
                } else if (window.splashScreenInstance && window.splashScreenInstance.apiService) {
                    // Use splash screen's API service if available
                    settingsResponse = await window.splashScreenInstance.apiService.getUserSettings();
                } else {
                    throw new Error('No API service available');
                }
            }
            
            if (settingsResponse && settingsResponse.success && settingsResponse.data) {
                this.settingsCache = settingsResponse.data;
                this.settingsCacheTime = currentTime;
                this.settingsLoaded = true;
                
                // Settings loaded and cached
                console.log('SettingsService: Settings fetched from database:', this.settingsCache);
                
                // Resolve all pending requests
                this.pendingRequests.forEach(resolve => resolve(this.settingsCache));
                this.pendingRequests = [];
                
                return this.settingsCache;
            } else {
                throw new Error('Failed to load settings from backend');
            }
        } catch (error) {
            console.error('SettingsService: Error loading settings:', error);
            throw error;
        } finally {
            this.isLoadingSettings = false;
        }
    }

    /**
     * Get a specific setting value
     * @param {string} key - Setting key
     * @param {any} defaultValue - Default value if setting not found
     * @returns {Promise<any>} Setting value
     */
    async getSetting(key, defaultValue = null) {
        try {
            const settings = await this.getSettings();
            return settings[key] !== undefined ? settings[key] : defaultValue;
        } catch (error) {
            console.warn(`SettingsService: Could not get setting '${key}':`, error);
            return defaultValue;
        }
    }

    /**
     * Update settings
     * @param {Object} updates - Settings to update
     * @returns {Promise<boolean>} Success status
     */
    async updateSettings(updates) {
        try {
            // Send update to backend first
            if (window.electronAPI && window.electronAPI.updateUserSettings) {
                await window.electronAPI.updateUserSettings(updates);
            } else if (window.apiService) {
                await window.apiService.updateUserSettings(updates);
            } else if (window.splashScreenInstance && window.splashScreenInstance.apiService) {
                // Use splash screen's API service if available
                await window.splashScreenInstance.apiService.updateUserSettings(updates);
            } else {
                throw new Error('No API service available');
            }
            
            console.log('SettingsService: Settings saved to database:', updates);
            
            // Update local cache with the new settings
            if (this.settingsCache) {
                this.settingsCache = { ...this.settingsCache, ...updates };
                this.settingsCacheTime = Date.now(); // Update cache time
            }
            
            return true;
        } catch (error) {
            console.error('SettingsService: Error updating settings:', error);
            throw error;
        }
    }

    /**
     * Invalidate the settings cache
     */
    invalidateCache() {
        this.settingsCache = null;
        this.settingsCacheTime = 0;
        this.settingsLoaded = false;
        console.log('SettingsService: Cache invalidated');
    }

    /**
     * Force refresh settings from backend
     * @returns {Promise<Object>} Fresh settings from backend
     */
    async forceRefresh() {
        console.log('SettingsService: Force refreshing settings from backend');
        this.invalidateCache();
        return await this.getSettings(true);
    }
    
    /**
     * Refresh settings if cache is stale (older than 1 minute)
     * @returns {Promise<Object>} Fresh settings from backend if needed
     */
    async refreshIfStale() {
        const currentTime = Date.now();
        const cacheAge = currentTime - this.settingsCacheTime;
        
        if (cacheAge > 60000) { // 1 minute
            console.log('SettingsService: Cache is stale, refreshing from backend');
            return await this.getSettings(true);
        }
        
        return this.settingsCache;
    }

    /**
     * Get cached settings without forcing a refresh
     * @returns {Object|null} Cached settings or null if not available
     */
    getCachedSettings() {
        if (this.settingsCache && this.settingsLoaded) {
            return this.settingsCache;
        }
        return null;
    }

    /**
     * Check if settings are currently loading
     * @returns {boolean} Loading status
     */
    isLoading() {
        return this.isLoadingSettings;
    }

    /**
     * Check if settings are loaded
     * @returns {boolean} Loaded status
     */
    isLoaded() {
        return this.settingsLoaded;
    }
}

// Create global instance
window.settingsService = new SettingsService();

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SettingsService;
}
