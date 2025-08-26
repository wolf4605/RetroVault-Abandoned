/**
 * RetroVault Theme Manager
 * Handles dynamic theme loading, switching, and management
 */

class ThemeManager {
    constructor() {
        this.themes = new Map();
        this.currentTheme = 'forest-dark';
        this.themeDropdown = null;
        this.themeContainer = null;
        this.init();
    }

    async init() {
        try {
            // Always load fallback themes first as a safety net
            this.loadFallbackThemes();
            
            // Then try to load additional themes
            await this.loadThemes();
            this.setupThemeSelector();
            this.loadSavedTheme();
            this.populateSettingsThemeSelect();
        } catch (error) {
            console.error('Error initializing theme manager:', error);
            // Ensure we have at least fallback themes
            if (this.themes.size === 0) {
                this.loadFallbackThemes();
            }
            this.setupThemeSelector();
            this.loadSavedTheme();
            this.populateSettingsThemeSelect();
        }
    }

    /**
     * Load all theme files from the themes directory
     */
    async loadThemes() {
        try {
            // Get all CSS files in the themes directory
            const themeFiles = await this.getThemeFiles();
            
            // Load themes in parallel for better performance
            const loadPromises = themeFiles.map(file => this.loadThemeFile(file));
            const results = await Promise.allSettled(loadPromises);
            
            // Log successful and failed theme loads
            const successful = results.filter(r => r.status === 'fulfilled').length;
            const failed = results.filter(r => r.status === 'rejected').length;
            // Theme loading complete
            
            // If no themes were loaded, try a fallback approach
            if (this.themes.size === 0) {
                console.warn('No themes loaded, trying fallback approach...');
                await this.loadFallbackThemes();
            }
            
            // Populate settings theme select after themes are loaded
            this.populateSettingsThemeSelect();
        } catch (error) {
            console.error('Error loading themes:', error);
            // Try fallback approach
            await this.loadFallbackThemes();
        }
    }

    /**
     * Get list of theme files from the themes directory
     */
    async getThemeFiles() {
        // First, try to get the list from index.json for better performance
        try {
            const response = await fetch('css/themes/index.json');
            if (response.ok) {
                const index = await response.json();
                return index.themes || [];
            }
        } catch (error) {
            console.log('No theme index found, using dynamic discovery...');
        }

        // Fallback: Define all possible theme files that might exist
        const possibleThemeFiles = [
            // Dark themes
            'css/themes/rose-dark.css',
            'css/themes/ocean-dark.css',
            'css/themes/amber-warm.css',
            'css/themes/cyberpunk-neon.css',
            'css/themes/forest-nature.css',
            'css/themes/sunset-warm.css',
            'css/themes/forest-dark.css',
            'css/themes/amber-dark.css',
            'css/themes/midnight-dark.css',
            'css/themes/slate-dark.css',
            'css/themes/cyberpunk.css',
            'css/themes/neon.css',
            
            // Light themes
            'css/themes/light-theme.css',
            'css/themes/modern-light.css',
            'css/themes/pearl-light.css',
            'css/themes/sage-light.css',
            'css/themes/sky-light.css',
            'css/themes/cream-light.css',
            'css/themes/lavender-light.css'
        ];

        // Check which theme files actually exist by trying to fetch them
        const existingThemes = [];
        
        for (const themeFile of possibleThemeFiles) {
            try {
                const response = await fetch(themeFile, { method: 'HEAD' });
                if (response.ok) {
                    existingThemes.push(themeFile);
                }
            } catch (error) {
                // Theme file doesn't exist, skip it
                continue;
            }
        }

        return existingThemes;
    }

    /**
     * Load a single theme file and extract theme information
     */
    async loadThemeFile(filePath) {
        try {
            const response = await fetch(filePath);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            const cssContent = await response.text();
            
            // Extract theme information from CSS content
            const themeInfo = this.parseThemeCSS(cssContent);
            
            if (themeInfo) {
                this.themes.set(themeInfo.id, themeInfo);
                
                // Add CSS to document if not already present
                if (!document.querySelector(`link[href="${filePath}"]`)) {
                    const link = document.createElement('link');
                    link.rel = 'stylesheet';
                    link.href = filePath;
                    document.head.appendChild(link);
                }
            }
        } catch (error) {
            console.warn(`Failed to load theme file ${filePath}:`, error);
        }
    }

    /**
     * Load fallback themes if the main loading fails
     */
    async loadFallbackThemes() {
        // Create fallback themes for all available theme files
        const fallbackThemes = [
            {
                id: 'forest-dark',
                type: 'dark',
                name: 'Forest Dark',
                description: 'Natural green tones with dark background',
                cssContent: '[data-theme="forest-dark"] { --bg-primary: #0a0f0a; --text-primary: #e8f5e8; }'
            },
            {
                id: 'amber-dark',
                type: 'dark',
                name: 'Amber Dark',
                description: 'Warm amber tones with dark background',
                cssContent: '[data-theme="amber-dark"] { --bg-primary: #1a0f00; --text-primary: #fff3e0; }'
            },
            {
                id: 'midnight-dark',
                type: 'dark',
                name: 'Midnight Dark',
                description: 'Default dark theme',
                cssContent: '[data-theme="midnight-dark"] { --bg-primary: #0f0f23; --text-primary: #ffffff; }'
            },
            {
                id: 'slate-dark',
                type: 'dark',
                name: 'Slate Dark',
                description: 'Cool slate grays with modern sophistication',
                cssContent: '[data-theme="slate-dark"] { --bg-primary: #0f172a; --text-primary: #f1f5f9; }'
            },
            {
                id: 'rose-dark',
                type: 'dark',
                name: 'Rose Dark',
                description: 'Elegant deep rose and burgundy tones with glass morphism',
                cssContent: '[data-theme="rose-dark"] { --bg-primary: #0f0a0f; --text-primary: #f8f0f8; }'
            },
            {
                id: 'cyberpunk',
                type: 'dark',
                name: 'Cyberpunk',
                description: 'Futuristic neon cyberpunk theme',
                cssContent: '[data-theme="cyberpunk"] { --bg-primary: #0a0a0a; --text-primary: #00ff00; }'
            },
            {
                id: 'neon',
                type: 'dark',
                name: 'Neon',
                description: 'Bright neon colors on dark background',
                cssContent: '[data-theme="neon"] { --bg-primary: #000000; --text-primary: #ff00ff; }'
            },
            {
                id: 'ocean-dark',
                type: 'dark',
                name: 'Ocean Dark',
                description: 'Deep ocean blues with modern glass morphism',
                cssContent: '[data-theme="ocean-dark"] { --bg-primary: #0a0f1a; --text-primary: #f0f8ff; }'
            },
            {
                id: 'amber-warm',
                type: 'dark',
                name: 'Amber Warm',
                description: 'Warm amber and golden tones with elegant glass morphism',
                cssContent: '[data-theme="amber-warm"] { --bg-primary: #1a0f0a; --text-primary: #fff8f0; }'
            },
            {
                id: 'cyberpunk-neon',
                type: 'dark',
                name: 'Cyberpunk Neon',
                description: 'Vibrant cyberpunk aesthetic with neon accents and glass morphism',
                cssContent: '[data-theme="cyberpunk-neon"] { --bg-primary: #0a0a0f; --text-primary: #f0f0ff; }'
            },
            {
                id: 'forest-nature',
                type: 'dark',
                name: 'Forest Nature',
                description: 'Earthy forest greens with natural glass morphism',
                cssContent: '[data-theme="forest-nature"] { --bg-primary: #0a1a0a; --text-primary: #f0f8f0; }'
            },
            {
                id: 'sunset-warm',
                type: 'dark',
                name: 'Sunset Warm',
                description: 'Beautiful sunset gradients with warm glass morphism',
                cssContent: '[data-theme="sunset-warm"] { --bg-primary: #1a0a1a; --text-primary: #fff8f0; }'
            },
            {
                id: 'pearl-light',
                type: 'light',
                name: 'Pearl Light',
                description: 'Soft pearl white theme',
                cssContent: '[data-theme="pearl-light"] { --bg-primary: #fafafa; --text-primary: #333333; }'
            },
            {
                id: 'sage-light',
                type: 'light',
                name: 'Sage Light',
                description: 'Calming sage green theme',
                cssContent: '[data-theme="sage-light"] { --bg-primary: #f0f5f0; --text-primary: #2d4a2d; }'
            },
            {
                id: 'sky-light',
                type: 'light',
                name: 'Sky Light',
                description: 'Bright sky blue theme',
                cssContent: '[data-theme="sky-light"] { --bg-primary: #f0f8ff; --text-primary: #1e3a8a; }'
            },
            {
                id: 'cream-light',
                type: 'light',
                name: 'Cream Light',
                description: 'Warm cream theme',
                cssContent: '[data-theme="cream-light"] { --bg-primary: #fefefe; --text-primary: #4a4a4a; }'
            },
            {
                id: 'lavender-light',
                type: 'light',
                name: 'Lavender Light',
                description: 'Soft lavender theme',
                cssContent: '[data-theme="lavender-light"] { --bg-primary: #f8f4ff; --text-primary: #5b4b8a; }'
            },
            {
                id: 'light',
                type: 'light',
                name: 'Modern Light',
                description: 'Clean modern design with fresh colors and glass morphism',
                cssContent: '[data-theme="light"] { --bg-primary: #fafbfc; --text-primary: #0f172a; }'
            },
            {
                id: 'modern-light',
                type: 'light',
                name: 'Modern Light',
                description: 'Clean modern design with fresh colors and glass morphism',
                cssContent: '[data-theme="modern-light"] { --bg-primary: #f8fafc; --text-primary: #0f172a; }'
            }
        ];
        
        for (const theme of fallbackThemes) {
            this.themes.set(theme.id, theme);
        }
    }

    /**
     * Parse CSS content to extract theme information
     */
    parseThemeCSS(cssContent) {
        // Find theme selector and metadata
        const themeMatch = cssContent.match(/\[data-theme="([^"]+)"\]\s*\{([^}]+)\}/);
        
        if (!themeMatch) {
            return null;
        }

        const themeId = themeMatch[1];
        const themeContent = themeMatch[2];

        // Extract metadata using regex
        const themeTypeMatch = themeContent.match(/--themeType:\s*"([^"]+)"/);
        const themeNameMatch = themeContent.match(/--themeName:\s*"([^"]+)"/);
        const themeDescMatch = themeContent.match(/--themeDescription:\s*"([^"]+)"/);

        if (!themeTypeMatch || !themeNameMatch) {
            console.warn(`Invalid theme metadata for ${themeId}`);
            return null;
        }

        return {
            id: themeId,
            type: themeTypeMatch[1],
            name: themeNameMatch[1],
            description: themeDescMatch ? themeDescMatch[1] : '',
            cssContent: cssContent
        };
    }

    /**
     * Setup the theme selector dropdown
     */
    setupThemeSelector() {
        // Create theme selector container
        this.themeContainer = document.createElement('div');
        this.themeContainer.className = 'theme-selector-container';
        this.themeContainer.style.cssText = `
            position: relative;
            display: inline-block;
            margin-left: 1rem;
        `;

        // Create theme button
        const themeButton = document.createElement('button');
        themeButton.className = 'theme-selector-btn';
        themeButton.innerHTML = '<i class="fas fa-palette"></i>';
        themeButton.style.cssText = `
            width: 36px;
            height: 36px;
            background: transparent;
            border: none;
            border-radius: 50%;
            color: var(--text-secondary);
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.3s ease;
            font-size: 0.875rem;
        `;

        // Create dropdown
        this.themeDropdown = document.createElement('div');
        this.themeDropdown.className = 'theme-dropdown';
        this.themeDropdown.style.cssText = `
            position: absolute;
            top: 100%;
            right: 0;
            background: var(--bg-secondary);
            border: 1px solid var(--border-color);
            border-radius: 8px;
            box-shadow: 0 4px 12px var(--shadow-color);
            min-width: 200px;
            max-height: 400px;
            overflow-y: auto;
            z-index: 1000;
            display: none;
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
        `;

        // Add event listeners
        themeButton.addEventListener('click', () => this.toggleDropdown());
        themeButton.addEventListener('mouseenter', () => {
            themeButton.style.background = 'var(--hover-bg)';
            themeButton.style.color = 'var(--text-primary)';
        });
        themeButton.addEventListener('mouseleave', () => {
            themeButton.style.background = 'transparent';
            themeButton.style.color = 'var(--text-secondary)';
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!this.themeContainer.contains(e.target)) {
                this.hideDropdown();
            }
        });

        // Assemble and add to header
        this.themeContainer.appendChild(themeButton);
        this.themeContainer.appendChild(this.themeDropdown);

        // Add to header right section
        const headerRight = document.querySelector('.header-right');
        if (headerRight) {
            headerRight.appendChild(this.themeContainer);
        }

        this.populateDropdown();
    }

    /**
     * Populate the theme dropdown with available themes
     */
    populateDropdown() {
        if (!this.themeDropdown) return;

        this.themeDropdown.innerHTML = '';

        // Group themes by type
        const darkThemes = [];
        const lightThemes = [];

        for (const theme of this.themes.values()) {
            if (theme.type === 'dark') {
                darkThemes.push(theme);
            } else {
                lightThemes.push(theme);
            }
        }

        // Create sections
        if (darkThemes.length > 0) {
            this.createThemeSection('Dark Themes', darkThemes);
        }

        if (lightThemes.length > 0) {
            this.createThemeSection('Light Themes', lightThemes);
        }
    }

    /**
     * Create a section in the dropdown for a theme type
     */
    createThemeSection(title, themes) {
        const section = document.createElement('div');
        section.className = 'theme-section';

        const sectionTitle = document.createElement('div');
        sectionTitle.className = 'theme-section-title';
        sectionTitle.textContent = title;
        sectionTitle.style.cssText = `
            padding: 0.5rem 1rem;
            font-size: 0.75rem;
            font-weight: 600;
            color: var(--text-muted);
            text-transform: uppercase;
            letter-spacing: 0.05em;
            border-bottom: 1px solid var(--border-color);
        `;

        section.appendChild(sectionTitle);

        // Add theme options
        themes.forEach(theme => {
            const themeOption = this.createThemeOption(theme);
            section.appendChild(themeOption);
        });

        this.themeDropdown.appendChild(section);
    }

    /**
     * Create a theme option in the dropdown
     */
    createThemeOption(theme) {
        const option = document.createElement('div');
        option.className = 'theme-option';
        option.style.cssText = `
            padding: 0.75rem 1rem;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: space-between;
        `;

        const themeInfo = document.createElement('div');
        themeInfo.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 0.25rem;
        `;

        const themeName = document.createElement('div');
        themeName.textContent = theme.name;
        themeName.style.cssText = `
            font-size: 0.875rem;
            font-weight: 500;
            color: var(--text-primary);
        `;

        const themeDesc = document.createElement('div');
        themeDesc.textContent = theme.description;
        themeDesc.style.cssText = `
            font-size: 0.75rem;
            color: var(--text-secondary);
        `;

        const currentIndicator = document.createElement('div');
        currentIndicator.innerHTML = '<i class="fas fa-check"></i>';
        currentIndicator.style.cssText = `
            color: var(--accent-color);
            font-size: 0.75rem;
            opacity: ${theme.id === this.currentTheme ? '1' : '0'};
        `;

        themeInfo.appendChild(themeName);
        themeInfo.appendChild(themeDesc);
        option.appendChild(themeInfo);
        option.appendChild(currentIndicator);

        // Add hover effect
        option.addEventListener('mouseenter', () => {
            option.style.background = 'var(--hover-bg)';
        });
        option.addEventListener('mouseleave', () => {
            option.style.background = 'transparent';
        });

        // Add click handler
        option.addEventListener('click', async () => {
            await this.changeTheme(theme.id);
            this.hideDropdown();
        });

        return option;
    }

    /**
     * Toggle the theme dropdown visibility
     */
    toggleDropdown() {
        if (this.themeDropdown.style.display === 'none' || !this.themeDropdown.style.display) {
            this.showDropdown();
        } else {
            this.hideDropdown();
        }
    }

    /**
     * Show the theme dropdown
     */
    showDropdown() {
        if (this.themeDropdown) {
            this.themeDropdown.style.display = 'block';
        }
    }

    /**
     * Hide the theme dropdown
     */
    hideDropdown() {
        if (this.themeDropdown) {
            this.themeDropdown.style.display = 'none';
        }
    }



    /**
     * Change theme and save to backend
     * @param {string} themeId - Theme ID to change to
     * @param {boolean} showNotification - Whether to show notification (default: true)
     */
    async changeTheme(themeId, showNotification = true) {
        try {
            // If themes haven't been loaded yet, try to load them first
            if (this.themes.size === 0) {
                await this.loadThemes();
            }
            
            // If still no themes, load fallback themes
            if (this.themes.size === 0) {
                console.warn('No themes loaded, loading fallback themes...');
                this.loadFallbackThemes();
            }
            
            if (!this.themes.has(themeId)) {
                console.warn(`Theme ${themeId} not found. Available themes:`, Array.from(this.themes.keys()));
                // Fall back to a default theme
                const fallbackTheme = 'forest-dark';
                themeId = fallbackTheme;
            }

            // Apply theme immediately
            this.currentTheme = themeId;
            document.documentElement.setAttribute('data-theme', themeId);
            
            // Save to localStorage
            localStorage.setItem('retrovault-theme', themeId);
            
            // Update dropdowns
            this.populateDropdown();
            this.populateSettingsThemeSelect();
            
            // Update MainPage settings if available
            if (window.mainPage && window.mainPage.currentSettings) {
                window.mainPage.currentSettings.theme = themeId;
            }
            
            // Save to backend via settings service
            if (window.settingsService) {
                await window.settingsService.updateSettings({ theme: themeId });
                console.log('ThemeManager: Theme saved to backend:', themeId);
                
                // Show success notification only if requested and MainPage is available
                if (showNotification && window.mainPage && window.mainPage.showNotification) {
                    window.mainPage.showNotification(`Theme changed to ${themeId}`, 'success');
                }
            } else {
                console.warn('SettingsService not available, theme not saved to backend');
                if (showNotification && window.mainPage && window.mainPage.showNotification) {
                    window.mainPage.showNotification('Failed to save theme to settings', 'error');
                }
            }
        } catch (error) {
            console.error('ThemeManager: Error changing theme:', error);
            if (showNotification && window.mainPage && window.mainPage.showNotification) {
                window.mainPage.showNotification('Failed to change theme', 'error');
            }
        }
    }

    /**
     * Load the saved theme from localStorage
     */
    loadSavedTheme() {
        const savedTheme = localStorage.getItem('retrovault-theme');
        
        // Ensure we have themes loaded before checking
        if (this.themes.size === 0) {
            console.warn('No themes available, loading fallback themes...');
            this.loadFallbackThemes();
        }
        
        if (savedTheme && this.themes.has(savedTheme)) {
            // Use our own changeTheme method without notification (loading saved theme)
            this.changeTheme(savedTheme, false);
        } else {
            // If saved theme doesn't exist, clear it and use default
            if (savedTheme) {
                console.warn(`Saved theme "${savedTheme}" not available, clearing from localStorage`);
                localStorage.removeItem('retrovault-theme');
            }
            // Default to forest dark theme without notification (loading default)
            this.changeTheme('forest-dark', false);
        }
    }

    /**
     * Get all available themes
     */
    getThemes() {
        return Array.from(this.themes.values());
    }

    /**
     * Get current theme
     */
    getCurrentTheme() {
        return this.themes.get(this.currentTheme);
    }

    /**
     * Get themes by type
     */
    getThemesByType(type) {
        return Array.from(this.themes.values()).filter(theme => theme.type === type);
    }

    /**
     * Populate the settings page theme select dropdown
     */
    populateSettingsThemeSelect() {
        const themeSelect = document.getElementById('theme-select');
        if (!themeSelect) return;

        // Clear existing options
        themeSelect.innerHTML = '';

        // Group themes by type
        const darkThemes = [];
        const lightThemes = [];

        for (const theme of this.themes.values()) {
            if (theme.type === 'dark') {
                darkThemes.push(theme);
            } else {
                lightThemes.push(theme);
            }
        }

        // Add dark themes
        if (darkThemes.length > 0) {
            const darkOptgroup = document.createElement('optgroup');
            darkOptgroup.label = 'Dark Themes';
            
            darkThemes.forEach(theme => {
                const option = document.createElement('option');
                option.value = theme.id;
                option.textContent = `${theme.emoji || '🌑'} ${theme.name}`;
                darkOptgroup.appendChild(option);
            });
            
            themeSelect.appendChild(darkOptgroup);
        }

        // Add light themes
        if (lightThemes.length > 0) {
            const lightOptgroup = document.createElement('optgroup');
            lightOptgroup.label = 'Light Themes';
            
            lightThemes.forEach(theme => {
                const option = document.createElement('option');
                option.value = theme.id;
                option.textContent = `${theme.emoji || '☀️'} ${theme.name}`;
                lightOptgroup.appendChild(option);
            });
            
            themeSelect.appendChild(lightOptgroup);
        }

        // Set the current theme as selected
        if (this.currentTheme) {
            themeSelect.value = this.currentTheme;
        }
    }
}

// Initialize theme manager immediately for immediate availability
window.themeManager = new ThemeManager();

// Also initialize when DOM is loaded for UI setup
document.addEventListener('DOMContentLoaded', () => {
    if (!window.themeManager) {
        window.themeManager = new ThemeManager();
    }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ThemeManager;
}
