// Main Page JavaScript - ROM Downloader
import { ApiService } from './api-service.js';

class MainPage {
    constructor() {
        this.apiService = new ApiService('http://localhost:8000');
        this.currentPage = 1;
        this.itemsPerPage = 20;
        this.isLoading = false;
        this.hasMoreItems = true;
        this.currentFilters = {};
        
        // Store all ROMs data
        this.allRoms = [];
        this.filteredRoms = [];
        
        this.elements = {
            romGrid: document.getElementById('rom-grid'),
            loadingIndicator: document.getElementById('loading-indicator'),
            noResults: document.getElementById('no-results'),
            searchInput: document.getElementById('search-input'),
            viewToggleBtns: document.querySelectorAll('.view-btn'),
            totalRoms: document.getElementById('total-roms')
        };
        
        this.cardTemplate = document.getElementById('rom-card-template');
        this.init();
    }
    
    async init() {
        this.setupEventListeners();
        await this.loadAppMetadata();
        await this.loadInitialData();
        await this.loadAllRoms();
        // Setup infinite scroll after loading data
        setTimeout(() => {
            this.setupInfiniteScroll();
            // Ensure loading indicator is visible for infinite scroll
            this.updateLoadingIndicatorVisibility();
            // Add scroll event listener as fallback
            this.setupScrollFallback();
        }, 100);
    }
    
    async loadAppMetadata() {
        try {
            console.log('Loading app metadata...');
            if (window.electronAPI && window.electronAPI.getAppMetadata) {
                const metadata = await window.electronAPI.getAppMetadata();
                console.log('App metadata response:', metadata);
                
                if (metadata && metadata.success && metadata.data) {
                    const { name, version, slogan } = metadata.data;
                    console.log('Extracted metadata:', { name, version, slogan });
                    
                    // Update the page title only (logo and name are now in top bar)
                    console.log('App metadata loaded:', { name, version, slogan });
                    
                    // Also update the page title
                    document.title = `${name} - Main`;
                    console.log('Updated page title to:', document.title);
                    
                    console.log(`App metadata loaded successfully: ${name} v${version} - ${slogan}`);
                } else {
                    console.warn('Metadata response was not successful:', metadata);
                }
            } else {
                console.warn('electronAPI.getAppMetadata not available');
            }
        } catch (error) {
            console.error('Failed to load app metadata:', error);
        }
    }
    
    setupEventListeners() {
        this.elements.searchInput.addEventListener('input', this.debounce(() => {
            this.handleSearch();
        }, 300));
        
        this.elements.viewToggleBtns.forEach(btn => {
            btn.addEventListener('click', () => this.handleViewToggle(btn));
        });
        
        this.elements.romGrid.addEventListener('click', (e) => this.handleCardClick(e));
        
        // Sidebar toggle functionality
        this.setupSidebarToggle();
        
        // Theme toggle functionality
        this.setupThemeToggle();
        
        // Add manual test for infinite scroll (temporary)
        document.addEventListener('keydown', (e) => {
            if (e.key === 'L' && e.ctrlKey) {
                console.log('Manual trigger for loading more ROMs');
                this.loadRomsBatch(true);
            }
            if (e.key === 'T' && e.ctrlKey) {
                console.log('Manual test - triggering intersection observer');
                // Simulate intersection observer trigger
                const event = new Event('intersection');
                this.elements.loadingIndicator.dispatchEvent(event);
            }
            // Force reload with Ctrl+Shift+R
            if (e.key === 'R' && e.ctrlKey && e.shiftKey) {
                console.log('Force reload triggered from main page');
                this.showNotification('Force reloading application...', 'info');
                if (window.electronAPI && window.electronAPI.forceReload) {
                    window.electronAPI.forceReload();
                }
            }
        });
    }
    
    setupSidebarToggle() {
        const sidebar = document.getElementById('sidebar');
        const sidebarToggle = document.getElementById('sidebar-toggle');
        
        if (!sidebar || !sidebarToggle) {
            console.warn('Sidebar elements not found');
            return;
        }
        
        // Load saved state from localStorage
        const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
        if (isCollapsed) {
            sidebar.classList.add('collapsed');
        }
        
        // Icon is now static hamburger menu (no direction changes needed)
        
        sidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            
            // Save state to localStorage
            const isNowCollapsed = sidebar.classList.contains('collapsed');
            localStorage.setItem('sidebarCollapsed', isNowCollapsed);
            
            // Icon remains static hamburger menu
            
            console.log('Sidebar toggled:', isNowCollapsed ? 'collapsed' : 'expanded');
        });
        
        // Add keyboard shortcut (Ctrl+B) for toggling sidebar
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'b') {
                e.preventDefault();
                sidebarToggle.click();
            }
        });
    }
    
    setupThemeToggle() {
        const themeToggle = document.getElementById('theme-toggle');
        const themeIcon = themeToggle?.querySelector('i');
        
        if (!themeToggle || !themeIcon) {
            console.warn('Theme toggle elements not found');
            return;
        }
        
        // Load saved theme from localStorage
        const savedTheme = localStorage.getItem('theme') || 'dark';
        this.setTheme(savedTheme);
        
        themeToggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            this.setTheme(newTheme);
        });
        
        // Add keyboard shortcut (Ctrl+T) for toggling theme
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 't') {
                e.preventDefault();
                themeToggle.click();
            }
        });
    }
    
    setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        
        const themeIcon = document.querySelector('#theme-toggle i');
        if (themeIcon) {
            themeIcon.className = theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
        }
        
        console.log('Theme changed to:', theme);
    }
    
    async loadInitialData() {
        try {
            // First check if backend is accessible
            console.log('Checking backend connectivity...');
            
            // Try health check first (but don't fail if it doesn't work)
            try {
                const healthCheck = await this.apiService.healthCheck();
                console.log('Health check result:', healthCheck);
                
                if (healthCheck.success) {
                    console.log('Backend health check passed:', healthCheck.data);
                } else {
                    console.warn('Backend health check failed:', healthCheck.error);
                    console.warn('Health check details:', healthCheck);
                    // Don't return here, continue to try the actual API endpoints
                }
            } catch (healthError) {
                console.warn('Health check threw an error:', healthError);
                // Continue anyway, the actual API might still work
            }
            
            // Platform statistics are no longer displayed in the sidebar
            console.log('Platform statistics loading skipped - no longer displayed in UI');
        } catch (error) {
            console.error('Failed to load initial data:', error);
            // Show error notification
            this.showNotification('Backend server is not running. Please start the backend first.', 'error');
        }
    }
    
    async loadAllRoms() {
        try {
            console.log('Loading all ROMs data...');
            this.showLoading(true);
            
            // Request all ROMs in a single call (no limit specified)
            const response = await this.apiService.request('/api/roms/', {
                params: {} // No limit specified, database will return all ROMs
            });
            
            console.log('API Response:', response);
            
            if (response && response.success && response.data) {
                this.allRoms = Array.isArray(response.data) ? response.data : [];
                console.log(`Loaded ${this.allRoms.length} ROMs total`);
                
                // Set filtered ROMs to all ROMs initially
                this.filteredRoms = [...this.allRoms];
                
                // Update total ROMs count
                this.elements.totalRoms.textContent = this.allRoms.length.toLocaleString();
                
                // Load first batch
                this.loadRomsBatch();
                
                // Ensure loading indicator is visible if there are more items
                this.updateLoadingIndicatorVisibility();
                
            } else {
                console.log('No ROMs data available or API error:', response);
                this.allRoms = [];
                this.filteredRoms = [];
                this.showNoResults();
                
                if (response && response.error) {
                    this.showError(`API Error: ${response.error}`);
                }
            }
            
        } catch (error) {
            console.error('Failed to load all ROMs:', error);
            this.showError('Failed to load ROMs. Please check if the backend server is running.');
            this.allRoms = [];
            this.filteredRoms = [];
            this.showNoResults();
        } finally {
            // Don't hide loading indicator here - let updateLoadingIndicatorVisibility handle it
            this.updateLoadingIndicatorVisibility();
        }
    }
    

    
    loadRomsBatch(append = false) {
        console.log('loadRomsBatch called with append:', append);
        console.log('Current state:', {
            isLoading: this.isLoading,
            currentPage: this.currentPage,
            hasMoreItems: this.hasMoreItems,
            filteredRomsLength: this.filteredRoms.length
        });
        
        if (this.isLoading) {
            console.log('Already loading, returning early');
            return;
        }
        
        this.isLoading = true;
        this.showLoading(true);
        
        try {
            // Calculate start and end indices for current batch
            const startIndex = (this.currentPage - 1) * this.itemsPerPage;
            const endIndex = startIndex + this.itemsPerPage;
            
            console.log(`Loading batch: page ${this.currentPage}, items ${startIndex}-${endIndex} of ${this.filteredRoms.length}`);
            
            // Get the batch of ROMs from filtered data
            const romsBatch = this.filteredRoms.slice(startIndex, endIndex);
            
            // Check if there are more items
            this.hasMoreItems = endIndex < this.filteredRoms.length;
            
            console.log(`Loaded ${romsBatch.length} ROMs for batch ${this.currentPage}, hasMoreItems: ${this.hasMoreItems}`);
            
            if (append) {
                this.appendRoms(romsBatch);
                // Increment page after successful append
                this.currentPage++;
                console.log(`Incremented to page ${this.currentPage}`);
            } else {
                this.renderRoms(romsBatch);
            }
            
            if (romsBatch.length === 0 && !append) {
                this.showNoResults();
            } else {
                this.hideNoResults();
            }
        } catch (error) {
            console.error('Failed to load ROMs batch:', error);
            if (!append) {
                this.showError('Failed to load ROMs batch.');
                this.showNoResults();
            }
        } finally {
            this.isLoading = false;
            // Update loading indicator visibility based on whether there are more items
            this.updateLoadingIndicatorVisibility();
            console.log('loadRomsBatch completed, isLoading set to false, hasMoreItems:', this.hasMoreItems);
        }
    }
    
    // Keep the old method name for backward compatibility
    async loadRoms(append = false) {
        this.loadRomsBatch(append);
    }
    
    renderRoms(roms) {
        this.elements.romGrid.innerHTML = '';
        this.appendRoms(roms);
    }
    
    appendRoms(roms) {
        if (!Array.isArray(roms)) {
            console.warn('ROMs is not an array:', roms);
            return;
        }
        
        roms.forEach(rom => {
            if (rom) {
                const card = this.createRomCard(rom);
                this.elements.romGrid.appendChild(card);
            }
        });
    }
    
    createRomCard(rom) {
        const template = this.cardTemplate.content.cloneNode(true);
        const card = template.querySelector('.rom-card');
        
        const img = card.querySelector('.rom-img');
        const title = card.querySelector('.rom-title');
        const platformBadge = card.querySelector('.rom-platform-badge');
        const year = card.querySelector('.rom-year .year-text');
        const size = card.querySelector('.rom-size .size-text');
        const regionsContainer = card.querySelector('.rom-regions');
        const languagesContainer = card.querySelector('.rom-languages');
        const favoriteBtn = card.querySelector('.favorite-btn');
        const downloadBtn = card.querySelector('.download-btn');
        
        // Handle image with placeholder fallback
        if (rom.image_url && rom.image_url.trim() !== '') {
            img.src = rom.image_url;
            img.alt = rom.name;
        } else {
            img.src = '../assets/placeholder.png';
            img.alt = 'No Image';
        }
        
        // Display clean name without .zip extension and region/language info
        const cleanName = this.getCleanRomName(rom.name, rom.regions, rom.languages);
        title.textContent = cleanName;
        platformBadge.textContent = rom.platform || 'Unknown';
        year.textContent = `Year: ${rom.year || 'Unknown'}`;
        size.textContent = `Size: ${rom.size || 'Unknown'}`;
        
        // Populate regions
        if (rom.regions && rom.regions.length > 0) {
            rom.regions.forEach(regionName => {
                const regionTag = document.createElement('span');
                regionTag.className = 'region-tag';
                regionTag.textContent = regionName;
                regionsContainer.appendChild(regionTag);
            });
        }
        
        // Populate languages
        if (rom.languages && rom.languages.length > 0) {
            rom.languages.forEach(languageName => {
                const languageTag = document.createElement('span');
                languageTag.className = 'language-tag';
                languageTag.textContent = languageName;
                languagesContainer.appendChild(languageTag);
            });
        }
        
        if (rom.is_favorited) {
            favoriteBtn.classList.add('favorited');
        }
        
        favoriteBtn.setAttribute('data-rom-id', rom.id);
        downloadBtn.setAttribute('data-rom-id', rom.id);
        
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        
    setTimeout(() => {
            card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, 10);
        
        return card;
    }
    
    setupInfiniteScroll() {
        console.log('Setting up infinite scroll...');
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach(entry => {
                    console.log('Intersection observed:', {
                        isIntersecting: entry.isIntersecting,
                        hasMoreItems: this.hasMoreItems,
                        isLoading: this.isLoading,
                        currentPage: this.currentPage,
                        filteredRomsLength: this.filteredRoms.length
                    });
                    
                    if (entry.isIntersecting && this.hasMoreItems && !this.isLoading) {
                        console.log('Loading more ROMs, current page:', this.currentPage);
                        this.loadRomsBatch(true);
                    }
                });
            },
            { threshold: 0.1, rootMargin: '100px' }
        );
        
        observer.observe(this.elements.loadingIndicator);
        console.log('Infinite scroll observer set up for:', this.elements.loadingIndicator);
    }
    
    setupScrollFallback() {
        console.log('Setting up scroll fallback...');
        window.addEventListener('scroll', () => {
            if (this.hasMoreItems && !this.isLoading) {
                const rect = this.elements.loadingIndicator.getBoundingClientRect();
                const isVisible = rect.top <= window.innerHeight && rect.bottom >= 0;
                
                if (isVisible) {
                    console.log('Scroll fallback triggered - loading more ROMs');
                    this.loadRomsBatch(true);
                }
            }
        });
    }
    
    handleSearch() {
        this.currentSearch = this.elements.searchInput.value.trim();
        this.applySearch();
    }
    
    applySearch() {
        console.log('Applying search...');
        console.log('Current search:', this.currentSearch);
        
        // Start with all ROMs
        let filtered = [...this.allRoms];
        
        // Apply search filter
        if (this.currentSearch) {
            const searchTerm = this.currentSearch.toLowerCase();
            filtered = filtered.filter(rom => {
                // Search in full name (including regions/languages)
                const fullNameMatch = rom.name && rom.name.toLowerCase().includes(searchTerm);
                
                // Search in clean name (without regions/languages)
                const cleanName = this.getCleanRomName(rom.name, rom.regions, rom.languages);
                const cleanNameMatch = cleanName.toLowerCase().includes(searchTerm);
                
                // Search in platform
                const platformMatch = rom.platform && rom.platform.toLowerCase().includes(searchTerm);
                
                return fullNameMatch || cleanNameMatch || platformMatch;
            });
        }
        
        // Update filtered ROMs
        this.filteredRoms = filtered;
        console.log(`Filtered from ${this.allRoms.length} to ${this.filteredRoms.length} ROMs`);
        
        // Reset pagination and load first batch
        this.resetPagination();
        this.loadRomsBatch();
        // Update loading indicator visibility after filtering
        this.updateLoadingIndicatorVisibility();
    }
    
    handleViewToggle(clickedBtn) {
        this.elements.viewToggleBtns.forEach(btn => btn.classList.remove('active'));
        clickedBtn.classList.add('active');
        
        const view = clickedBtn.getAttribute('data-view');
        this.elements.romGrid.className = `rom-grid ${view}-view`;
    }
    
    handleCardClick(e) {
        const target = e.target.closest('button');
        if (!target) return;
        
        const romId = target.getAttribute('data-rom-id');
        if (!romId) return;
        
        if (target.classList.contains('favorite-btn')) {
            this.toggleFavorite(romId, target);
        } else if (target.classList.contains('download-btn')) {
            this.downloadRom(romId);
        }
    }
    
    async toggleFavorite(romId, button) {
        try {
            const response = await this.apiService.request(`/api/roms/${romId}/favorite`, {
                method: 'POST'
            });
            
            if (response.success) {
                const isFavorited = response.data.is_favorited;
                button.classList.toggle('favorited', isFavorited);
                this.showNotification(
                    isFavorited ? 'Added to favorites' : 'Removed from favorites',
                    'success'
                );
            }
        } catch (error) {
            console.error('Failed to toggle favorite:', error);
            this.showNotification('Failed to update favorite status', 'error');
        }
    }
    
    async downloadRom(romId) {
        try {
            this.showNotification('Starting download...', 'info');
            
            setTimeout(() => {
                this.showNotification('Download completed!', 'success');
            }, 2000);
            
        } catch (error) {
            console.error('Failed to download ROM:', error);
            this.showNotification('Download failed', 'error');
        }
    }
    
    resetPagination() {
        console.log('Resetting pagination, current page was:', this.currentPage);
        this.currentPage = 1;
        this.hasMoreItems = true;
        console.log('Pagination reset, current page is now:', this.currentPage);
    }
    
    showLoading(show) {
        console.log('showLoading called with:', show);
        this.elements.loadingIndicator.style.display = show ? 'flex' : 'none';
        console.log('Loading indicator display set to:', this.elements.loadingIndicator.style.display);
    }
    
    updateLoadingIndicatorVisibility() {
        // Show loading indicator if there are more items to load
        const shouldShow = this.hasMoreItems && this.filteredRoms.length > 0;
        console.log('updateLoadingIndicatorVisibility - shouldShow:', shouldShow, 'hasMoreItems:', this.hasMoreItems, 'filteredRomsLength:', this.filteredRoms.length);
        this.elements.loadingIndicator.style.display = shouldShow ? 'flex' : 'none';
        console.log('Loading indicator display set to:', this.elements.loadingIndicator.style.display);
        console.log('Loading indicator element:', this.elements.loadingIndicator);
    }
    
    showNoResults() {
        this.elements.noResults.style.display = 'block';
    }
    
    hideNoResults() {
        this.elements.noResults.style.display = 'none';
    }
    
    showError(message) {
        this.showNotification(message, 'error');
    }
    
    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `<div class="notification-content"><span>${message}</span></div>`;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateY(0)';
        }, 10);
        
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-20px)';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }
    
    getCleanRomName(fullName, regions = [], languages = []) {
        // Remove .zip extension
        let cleanName = fullName.replace(/\.zip$/i, '');
        
        // Use the actual regions and languages data from the API to intelligently
        // remove only the parentheses that contain region/language information
        // while preserving other parentheses (like Rev1, Disc 1, etc.)
        
        // Process from the end, removing parentheses that contain known regions/languages
        // Keep processing until no more region/language parentheses are found
        while (true) {
            const lastParenPattern = /\s*\(([^)]*)\)\s*$/;
            const lastParenMatch = cleanName.match(lastParenPattern);
            
            if (!lastParenMatch) {
                break;
            }
            
            const content = lastParenMatch[1].trim();
            let shouldRemove = false;
            
            // Check if this parenthesis contains region/language info
            if (Array.isArray(regions)) {
                for (const region of regions) {
                    if (region && content.includes(region)) {
                        shouldRemove = true;
                        break;
                    }
                }
            }
            
            if (!shouldRemove && Array.isArray(languages)) {
                for (const language of languages) {
                    if (language && content.includes(language)) {
                        shouldRemove = true;
                        break;
                    }
                }
            }
            
            // Also check for language combinations like "Fr+En"
            if (!shouldRemove && content.includes('+')) {
                const parts = content.split('+');
                if (Array.isArray(languages)) {
                    shouldRemove = parts.every(part => 
                        languages.some(lang => lang && (part.trim() === lang || lang === part.trim()))
                    );
                }
            }
            
            // Also check for comma-separated regions/languages like "USA, Europe"
            if (!shouldRemove && content.includes(',')) {
                const parts = content.split(',').map(p => p.trim());
                if (Array.isArray(regions)) {
                    shouldRemove = parts.every(part => 
                        regions.some(region => region && (part === region || region === part))
                    );
                }
                if (!shouldRemove && Array.isArray(languages)) {
                    shouldRemove = parts.every(part => 
                        languages.some(lang => lang && (part === lang || lang === part))
                    );
                }
            }
            
            if (shouldRemove) {
                cleanName = cleanName.replace(lastParenPattern, '');
            } else {
                // If this parenthesis doesn't contain region/language info, stop
                break;
            }
        }
        
        return cleanName.trim();
    }
    
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new MainPage();
});

const notificationStyles = `
.notification {
    position: fixed;
    top: 20px;
    right: 20px;
    background: #161b22;
    border: 1px solid #30363d;
    border-radius: 8px;
    padding: 1rem;
    color: #f0f6fc;
    z-index: 1000;
    opacity: 0;
    transform: translateY(-20px);
    transition: opacity 0.3s ease, transform 0.3s ease;
    max-width: 300px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}
.notification-success { border-color: #238636; background: #0d1117; }
.notification-error { border-color: #da3633; background: #0d1117; }
.notification-info { border-color: #58a6ff; background: #0d1117; }
.notification-content { display: flex; align-items: center; gap: 0.5rem; }
`;

const styleSheet = document.createElement('style');
styleSheet.textContent = notificationStyles;
document.head.appendChild(styleSheet); 
