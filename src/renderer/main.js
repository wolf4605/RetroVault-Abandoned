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
        
        // Favorites tracking
        this.favoriteRoms = [];
        this.currentView = 'all'; // 'all', 'favorites'
        
        // Settings
        this.currentSettings = {};
        this.isRebuilding = false;
        
        // Downloaded files tracking
        this.downloadedFiles = [];
        this.downloadedFileNames = new Set();
        

        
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
        
        // Load settings once at startup
        await this.loadSettings();
        
        // Apply theme after settings are loaded
        await this.loadAndApplyTheme();
        
        await this.loadAllRoms();
        
        // Load downloaded files to check download status
        await this.loadDownloadedRoms();
        
        // Restore downloads from aria2.session after ROMs are loaded
        if (window.downloadManager) {
            await window.downloadManager.restoreDownloadsFromSession();
        }
        
        // Setup infinite scroll after loading data
        setTimeout(() => {
            this.setupInfiniteScroll();
            // Ensure loading indicator is visible for infinite scroll
            this.updateLoadingIndicatorVisibility();
        }, 100);
    }
    
    async loadAppMetadata() {
        try {
            if (window.electronAPI && window.electronAPI.getAppMetadata) {
                const metadata = await window.electronAPI.getAppMetadata();
                
                if (metadata && metadata.success && metadata.data) {
                    const { name, version, slogan } = metadata.data;
                    
                    // Update the page title to show only the application name
                    document.title = name || 'RetroVault';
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
        
        // Sidebar navigation functionality
        this.setupSidebarNavigation();
        
        // Theme functionality is now handled by theme-manager.js
        
        // Add manual test for infinite scroll (temporary)
        document.addEventListener('keydown', (e) => {
            if (e.key === 'L' && e.ctrlKey) {
                this.loadRomsBatch(true);
            }
            if (e.key === 'T' && e.ctrlKey) {
                // Simulate intersection observer trigger
                const event = new Event('intersection');
                this.elements.loadingIndicator.dispatchEvent(event);
            }
            // Force reload with Ctrl+Shift+R
            if (e.key === 'R' && e.ctrlKey && e.shiftKey) {
                this.showNotification('Force reloading application...', 'info');
                if (window.electronAPI && window.electronAPI.forceReload) {
                    window.electronAPI.forceReload();
                }
            }
        });
        
        // Setup keyboard navigation for scrolling
        this.setupKeyboardNavigation();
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
            // Add transitioning class to prevent animation distortion
            sidebar.classList.add('transitioning');
            
            sidebar.classList.toggle('collapsed');
            
            // Save state to localStorage
            const isNowCollapsed = sidebar.classList.contains('collapsed');
            localStorage.setItem('sidebarCollapsed', isNowCollapsed);
            
            // Remove transitioning class after sidebar animation completes
            setTimeout(() => {
                sidebar.classList.remove('transitioning');
            }, 300); // Match the sidebar transition duration
            
            // Icon remains static hamburger menu
        });
        
        // Add keyboard shortcut (Ctrl+B) for toggling sidebar
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'b') {
                e.preventDefault();
                sidebarToggle.click();
            }
        });
    }
    

    
    setupKeyboardNavigation() {
        // Handle keyboard navigation for scrolling
        document.addEventListener('keydown', (e) => {
            // Only handle if not in an input field
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.contentEditable === 'true') {
                return;
            }
            
            const scrollableElements = [
                document.querySelector('.content-body'),
                document.querySelector('.sidebar'),
                document.querySelector('.rom-grid'),
                document.querySelector('.settings-container'),
                document.querySelector('.modal-content')
            ].filter(el => el && el.scrollHeight > el.clientHeight);
            
            let targetElement = null;
            
            // Find the currently focused or most relevant scrollable element
            if (document.activeElement && document.activeElement.closest('.content-body, .sidebar, .rom-grid, .settings-container, .modal-content')) {
                targetElement = document.activeElement.closest('.content-body, .sidebar, .rom-grid, .settings-container, .modal-content');
            } else {
                // Default to content-body if no specific element is focused
                targetElement = document.querySelector('.content-body');
            }
            
            if (!targetElement) return;
            
            const scrollAmount = 100; // Pixels to scroll per key press
            const smoothScroll = true;
            
            switch (e.key) {
                case 'ArrowUp':
                    e.preventDefault();
                    if (smoothScroll) {
                        targetElement.scrollBy({
                            top: -scrollAmount,
                            behavior: 'smooth'
                        });
                    } else {
                        targetElement.scrollTop -= scrollAmount;
                    }
                    break;
                    
                case 'ArrowDown':
                    e.preventDefault();
                    if (smoothScroll) {
                        targetElement.scrollBy({
                            top: scrollAmount,
                            behavior: 'smooth'
                        });
                    } else {
                        targetElement.scrollTop += scrollAmount;
                    }
                    break;
                    
                case 'PageUp':
                    e.preventDefault();
                    if (smoothScroll) {
                        targetElement.scrollBy({
                            top: -targetElement.clientHeight,
                            behavior: 'smooth'
                        });
                    } else {
                        targetElement.scrollTop -= targetElement.clientHeight;
                    }
                    break;
                    
                case 'PageDown':
                    e.preventDefault();
                    if (smoothScroll) {
                        targetElement.scrollBy({
                            top: targetElement.clientHeight,
                            behavior: 'smooth'
                        });
                    } else {
                        targetElement.scrollTop += targetElement.clientHeight;
                    }
                    break;
                    
                case 'Home':
                    e.preventDefault();
                    if (smoothScroll) {
                        targetElement.scrollTo({
                            top: 0,
                            behavior: 'smooth'
                        });
                    } else {
                        targetElement.scrollTop = 0;
                    }
                    break;
                    
                case 'End':
                    e.preventDefault();
                    if (smoothScroll) {
                        targetElement.scrollTo({
                            top: targetElement.scrollHeight,
                            behavior: 'smooth'
                        });
                    } else {
                        targetElement.scrollTop = targetElement.scrollHeight;
                    }
                    break;
            }
        });
    }
    
    setupSidebarNavigation() {
        const navLinks = document.querySelectorAll('.nav-link');
        
        navLinks.forEach(link => {
            link.addEventListener('click', async (e) => {
                e.preventDefault();
                
                // Remove active class from all links
                navLinks.forEach(l => l.parentElement.classList.remove('active'));
                
                // Add active class to clicked link
                link.parentElement.classList.add('active');
                
                const tab = link.getAttribute('data-tab');
                
                // Handle different tabs
                switch (tab) {
                    case 'settings':
                        this.showSettingsSection();
                        break;
                    case 'browse-all':
                        this.showRomSection();
                        break;
                    case 'favorites':
                        this.showFavoritesSection();
                        break;
                    case 'downloaded':
                        await this.showDownloadedSection();
                        break;
                    case 'platforms':
                    
                        break;
                    default:
                        // Unknown tab
                        break;
                }
            });
        });
    }
    
    // Theme functionality is now handled by theme-manager.js
    
    async loadInitialData() {
        try {
            // First check if backend is accessible
            
            // Try health check first (but don't fail if it doesn't work)
            try {
                const healthCheck = await this.apiService.healthCheck();
                
                if (healthCheck.success) {
                    // Backend health check passed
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
        } catch (error) {
            console.error('Failed to load initial data:', error);
            // Show error notification
            this.showNotification('Backend server is not running. Please start the backend first.', 'error');
        }
    }
    
    async loadAllRoms() {
        try {
            this.showLoading(true);
            
            // Settings are already loaded in init()
            
            // Request all ROMs in a single call (no limit specified)
            const response = await this.apiService.request('/api/roms/', {
                params: {} // No limit specified, database will return all ROMs
            });
            
            if (response && response.success && response.data) {
                this.allRoms = Array.isArray(response.data) ? response.data : [];
                
                // Set filtered ROMs to all ROMs initially
                this.filteredRoms = [...this.allRoms];
                
                // Update total ROMs count with abbreviated format
                this.elements.totalRoms.textContent = this.formatRomCount(this.allRoms.length);
                
                // Update favorites count
                this.updateFavoritesCount();
                
                // Load favorites for count display
                await this.loadFavoriteRomsForCount();
                
                // Apply view preference before loading first batch
                if (this.currentSettings.view_preference) {
                    this.applyViewPreference(this.currentSettings.view_preference);
                }
                
                // Load first batch
                this.loadRomsBatch();
                
                // Ensure loading indicator is visible if there are more items
                this.updateLoadingIndicatorVisibility();
                
            } else {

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
        if (this.isLoading) {
            return;
        }
        
        // Additional safeguard: check if we're trying to append but there are no more items
        if (append && !this.hasMoreItems) {
            return;
        }
        
        this.isLoading = true;
        this.showLoading(true);
        
        try {
            // Calculate start and end indices for current batch
            let startIndex, endIndex;
            
            if (append) {
                // For append, we want the next batch (current page)
                startIndex = this.currentPage * this.itemsPerPage;
                endIndex = startIndex + this.itemsPerPage;
            } else {
                // For initial load, we want the first batch
                startIndex = 0;
                endIndex = this.itemsPerPage;
            }
            
            // Get the batch of ROMs from filtered data
            const romsBatch = this.filteredRoms.slice(startIndex, endIndex);
            
            // Check if there are more items
            this.hasMoreItems = endIndex < this.filteredRoms.length;
            
            if (append) {
                // For append, we need to check if we actually have new ROMs to add
                if (romsBatch.length > 0) {
                this.appendRoms(romsBatch);
                // Increment page after successful append
                this.currentPage++;
                } else {
                    // No more ROMs to append, update hasMoreItems
                    this.hasMoreItems = false;
                }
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
        }
    }
    
    // Keep the old method name for backward compatibility
    async loadRoms(append = false) {
        this.loadRomsBatch(append);
    }
    
    renderRoms(roms) {
        this.elements.romGrid.innerHTML = '';
        this.appendRoms(roms);
        
        // Apply current view after ROMs are rendered
        if (window.viewToggleManager) {
            window.viewToggleManager.applyCurrentView();
        }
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
        
        // Apply current view after ROMs are appended
        if (window.viewToggleManager) {
            window.viewToggleManager.applyCurrentView();
        }
    }
    
    createRomCard(rom) {
        // Check if we're in list view
        const isListView = this.elements.romGrid.classList.contains('list-view');
        
        if (isListView) {
            return this.createListRomCard(rom);
        } else {
            return this.createGridRomCard(rom);
        }
    }
    
    createGridRomCard(rom) {
        const template = this.cardTemplate.content.cloneNode(true);
        const card = template.querySelector('.rom-card');
        
        // Cache all DOM queries to avoid repeated lookups
        const elements = {
            img: card.querySelector('.rom-img'),
            title: card.querySelector('.rom-title'),
            platformTag: card.querySelector('.rom-platform-tag'),
            year: card.querySelector('.rom-year .year-text'),
            size: card.querySelector('.rom-size .size-text'),
            regionsContainer: card.querySelector('.rom-regions'),
            languagesContainer: card.querySelector('.rom-languages'),
            favoriteBtn: card.querySelector('.favorite-btn'),
            downloadBtn: card.querySelector('.download-btn')
        };
        
        // Handle image with placeholder fallback
        if (rom.image_url && rom.image_url.trim() !== '') {
            elements.img.src = rom.image_url;
            elements.img.alt = rom.name;
        } else {
            elements.img.src = '../assets/placeholder.svg';
            elements.img.alt = 'No Image';
        }
        
        // Display clean name without .zip extension and region/language info
        const cleanName = this.getCleanRomName(rom.name, rom.regions, rom.languages);
        elements.title.textContent = cleanName;
        
        // Set platform tag beneath the title
        const platform = rom.platform || 'Unknown';
        elements.platformTag.textContent = platform;
        elements.platformTag.className = 'rom-platform-tag';
        
        elements.year.textContent = rom.year || 'Unknown';
        elements.size.textContent = this.formatFileSize(rom.size);
        
        // Create regions and languages in batch
        if (rom.regions && rom.regions.length > 0) {
            const regionFragment = document.createDocumentFragment();
            rom.regions.forEach(regionName => {
                const regionTag = document.createElement('span');
                regionTag.className = 'region-tag';
                regionTag.textContent = regionName;
                regionFragment.appendChild(regionTag);
            });
            elements.regionsContainer.appendChild(regionFragment);
        }
        
        if (rom.languages && rom.languages.length > 0) {
            const languageFragment = document.createDocumentFragment();
            rom.languages.forEach(languageName => {
                const languageTag = document.createElement('span');
                languageTag.className = 'language-tag';
                languageTag.textContent = languageName;
                languageFragment.appendChild(languageTag);
            });
            elements.languagesContainer.appendChild(languageFragment);
        }
        
        if (rom.is_favorited) {
            elements.favoriteBtn.classList.add('favorited');
        }
        
        // Check if ROM is already downloaded and disable download button
        if (this.isRomDownloaded(rom)) {
            elements.downloadBtn.disabled = true;
            elements.downloadBtn.classList.add('downloaded');
            elements.downloadBtn.innerHTML = '<i class="fas fa-check"></i>';
            elements.downloadBtn.title = 'This ROM is already downloaded';
        }
        
        elements.favoriteBtn.setAttribute('data-rom-id', rom.id);
        elements.downloadBtn.setAttribute('data-rom-id', rom.id);
        
        // Optimize initial styling to prevent layout thrashing
        card.style.cssText = 'opacity: 0; transform: translateY(20px); will-change: opacity, transform;';
        
        // Use requestAnimationFrame for smooth animation
        requestAnimationFrame(() => {
            card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        });
        
        return card;
    }
    
    createListRomCard(rom) {
        // Use the same template structure as grid view for consistency
        const template = this.cardTemplate.content.cloneNode(true);
        const card = template.querySelector('.rom-card');
        
        // Cache all DOM queries to avoid repeated lookups
        const elements = {
            img: card.querySelector('.rom-img'),
            title: card.querySelector('.rom-title'),
            platformTag: card.querySelector('.rom-platform-tag'),
            year: card.querySelector('.rom-year .year-text'),
            size: card.querySelector('.rom-size .size-text'),
            regionsContainer: card.querySelector('.rom-regions'),
            languagesContainer: card.querySelector('.rom-languages'),
            favoriteBtn: card.querySelector('.favorite-btn'),
            downloadBtn: card.querySelector('.download-btn')
        };
        
        // Handle image with placeholder fallback
        if (rom.image_url && rom.image_url.trim() !== '') {
            elements.img.src = rom.image_url;
            elements.img.alt = rom.name;
        } else {
            elements.img.src = '../assets/placeholder.svg';
            elements.img.alt = 'No Image';
        }
        
        // Display clean name without .zip extension and region/language info
        const cleanName = this.getCleanRomName(rom.name, rom.regions, rom.languages);
        elements.title.textContent = cleanName;
        
        // Set platform tag beneath the title
        const platform = rom.platform || 'Unknown';
        elements.platformTag.textContent = platform;
        elements.platformTag.className = 'rom-platform-tag';
        
        elements.year.textContent = rom.year || 'Unknown';
        elements.size.textContent = this.formatFileSize(rom.size);
        
        // Create regions and languages in batch
        if (rom.regions && rom.regions.length > 0) {
            const regionFragment = document.createDocumentFragment();
            rom.regions.forEach(regionName => {
                const regionTag = document.createElement('span');
                regionTag.className = 'region-tag';
                regionTag.textContent = regionName;
                regionFragment.appendChild(regionTag);
            });
            elements.regionsContainer.appendChild(regionFragment);
        }
        
        if (rom.languages && rom.languages.length > 0) {
            const languageFragment = document.createDocumentFragment();
            rom.languages.forEach(languageName => {
                const languageTag = document.createElement('span');
                languageTag.className = 'language-tag';
                languageTag.textContent = languageName;
                languageFragment.appendChild(languageTag);
            });
            elements.languagesContainer.appendChild(languageFragment);
        }
        
        if (rom.is_favorited) {
            elements.favoriteBtn.classList.add('favorited');
        }
        
        // Check if ROM is already downloaded and disable download button
        if (this.isRomDownloaded(rom)) {
            elements.downloadBtn.disabled = true;
            elements.downloadBtn.classList.add('downloaded');
            elements.downloadBtn.innerHTML = '<i class="fas fa-check"></i>';
            elements.downloadBtn.title = 'This ROM is already downloaded';
        }
        
        elements.favoriteBtn.setAttribute('data-rom-id', rom.id);
        elements.downloadBtn.setAttribute('data-rom-id', rom.id);
        
        // Add animation
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        
        setTimeout(() => {
            card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, 10);
        
        return card;
    }
    
    regenerateRomCards() {
        // Store current scroll position
        const scrollTop = this.elements.romGrid.scrollTop;
        
        // Create a document fragment to batch DOM operations
        const fragment = document.createDocumentFragment();
        
        // Get the currently displayed ROMs (based on current page and items per page)
        const startIndex = 0;
        const endIndex = this.currentPage * this.itemsPerPage;
        const currentRoms = this.filteredRoms.slice(startIndex, endIndex);
        
        // Create all cards in the fragment first
        currentRoms.forEach(rom => {
            const card = this.createRomCard(rom);
            fragment.appendChild(card);
        });
        
        // Remove only the ROM cards, not the loading indicator
        const romCards = this.elements.romGrid.querySelectorAll('.rom-card');
        romCards.forEach(card => card.remove());
        
        // Add all new cards at once using the fragment
        this.elements.romGrid.appendChild(fragment);
        
        // Restore scroll position
        this.elements.romGrid.scrollTop = scrollTop;
    }
    
    setupInfiniteScroll() {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting && this.hasMoreItems && !this.isLoading) {
                        this.loadRomsBatch(true);
                    }
                });
            },
            { threshold: 0.1, rootMargin: '100px' }
        );
        
        observer.observe(this.elements.loadingIndicator);
    }
    

    
    handleSearch() {
        this.currentSearch = this.elements.searchInput.value.trim();
        this.applySearch();
    }
    
    applySearch() {
        // Start with appropriate ROMs based on current view
        let baseRoms = this.currentView === 'favorites' ? this.favoriteRoms : this.allRoms;
        let filtered = [...baseRoms];
        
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
        
        // Reset pagination and load first batch
        this.resetPagination();
        this.loadRomsBatch();
        // Update loading indicator visibility after filtering
        this.updateLoadingIndicatorVisibility();
    }
    
    async handleViewToggle(clickedBtn) {
        this.elements.viewToggleBtns.forEach(btn => btn.classList.remove('active'));
        clickedBtn.classList.add('active');
        
        const view = clickedBtn.getAttribute('data-view');
        
        // Save view preference to settings
        await this.saveViewPreference(view);
        
        // Use a more efficient approach with multiple frames to avoid blocking
        this.switchViewWithChunking(view);
    }
    
    async saveViewPreference(view) {
        try {
            // Update current settings
            this.currentSettings.view_preference = view;
            
            // Save view preference using centralized settings service
            if (window.settingsService) {
                await window.settingsService.updateSettings({ view_preference: view });
                // View preference saved successfully
                this.showNotification(`View changed to ${view}`, 'success');
            } else {
                this.showNotification('Failed to save view preference', 'error');
            }
        } catch (error) {
            console.error('Error saving view preference:', error);
            this.showNotification('Failed to save view preference', 'error');
        }
    }
    
    applyViewPreference(view) {
        // Update view toggle buttons
        this.elements.viewToggleBtns.forEach(btn => {
            btn.classList.remove('active');
            if (btn.getAttribute('data-view') === view) {
                btn.classList.add('active');
            }
        });
        
        // Apply the view class to the grid
        this.elements.romGrid.className = `rom-grid ${view}-view`;
        
        // Only recreate cards if there are ROMs already displayed
        const existingCards = this.elements.romGrid.querySelectorAll('.rom-card');
        if (existingCards.length > 0) {
            this.recreateCardsForView(view);
        }
    }
    
    switchViewWithChunking(view) {
        // Update the grid class first
        this.elements.romGrid.className = `rom-grid ${view}-view`;
        
        // Recreate cards with the correct structure for the new view
        this.recreateCardsForView(view);
    }
    
    recreateCardsForView(view) {
        // Get the currently displayed ROMs - only include ROMs that have actually been loaded
        const startIndex = 0;
        const loadedRomsCount = (this.currentPage - 1) * this.itemsPerPage;
        const currentRoms = this.filteredRoms.slice(startIndex, loadedRomsCount);
        
        // Store current scroll position
        const scrollTop = this.elements.romGrid.scrollTop;
        
        // Remove existing cards
        const existingCards = this.elements.romGrid.querySelectorAll('.rom-card');
        existingCards.forEach(card => card.remove());
        
        // Create new cards with the correct structure for the view
        const fragment = document.createDocumentFragment();
        currentRoms.forEach(rom => {
            const card = this.createRomCard(rom);
            fragment.appendChild(card);
        });
        
        // Add all new cards at once
        this.elements.romGrid.appendChild(fragment);
        
        // Restore scroll position
        this.elements.romGrid.scrollTop = scrollTop;
    }
    

    
    async handleCardClick(e) {
        const target = e.target.closest('button');
        if (!target) return;
        
        const romId = target.getAttribute('data-rom-id');
        if (!romId) return;
        
        if (target.classList.contains('favorite-btn')) {
            this.toggleFavorite(romId, target);
        } else if (target.classList.contains('download-btn')) {
            try {
                await this.downloadRom(romId);
            } catch (error) {
                console.error('downloadRom failed with error:', error);
            }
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
                
                // Update the ROM data in our arrays
                this.updateRomFavoriteStatus(romId, isFavorited);
                
                // If we're in favorites view and the ROM was unfavorited, remove it from view
                if (this.currentView === 'favorites' && !isFavorited) {
                    this.filteredRoms = this.filteredRoms.filter(rom => rom.id !== romId);
                    this.loadRomsBatch();
                }
                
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
            // Find the ROM data
            const rom = this.allRoms.find(r => r.id === romId) || 
                       this.filteredRoms.find(r => r.id === romId) ||
                       this.favoriteRoms.find(r => r.id === romId);
            
            if (!rom) {
                this.showNotification('ROM not found', 'error');
                return;
            }
            
            // Check if download manager is available
            if (!window.downloadManager) {
                console.error('Download manager not available');
                this.showNotification('Download manager not available', 'error');
                return;
            }
            
            // Check if ROM is already being downloaded
            if (window.downloadManager.isRomDownloading(romId)) {
                this.showNotification('ROM is already being downloaded', 'warning');
                return;
            }
            
            // Disable the download button immediately
            const downloadBtn = document.querySelector(`[data-rom-id="${romId}"].download-btn`);
            if (downloadBtn) {
                downloadBtn.disabled = true;
                downloadBtn.classList.add('downloading');
                downloadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                downloadBtn.title = 'Downloading...';
            }
            
            // Add to download queue
            const downloadId = await window.downloadManager.downloadROM(rom);
            
            // If download failed to start, re-enable the button
            if (!downloadId) {
                if (downloadBtn) {
                    downloadBtn.disabled = false;
                    downloadBtn.classList.remove('downloading');
                    downloadBtn.innerHTML = '<i class="fas fa-download"></i>';
                    downloadBtn.title = 'Download ROM';
                }
            }
            
        } catch (error) {
            console.error('Failed to add ROM to download queue:', error);
            this.showNotification('Failed to add ROM to download queue', 'error');
            
            // Re-enable the download button on error
            const downloadBtn = document.querySelector(`[data-rom-id="${romId}"].download-btn`);
            if (downloadBtn) {
                downloadBtn.disabled = false;
                downloadBtn.classList.remove('downloading');
                downloadBtn.innerHTML = '<i class="fas fa-download"></i>';
                downloadBtn.title = 'Download ROM';
            }
        }
    }
    
    updateRomFavoriteStatus(romId, isFavorited) {
        // Update in allRoms array
        const romInAll = this.allRoms.find(rom => rom.id === romId);
        if (romInAll) {
            romInAll.is_favorited = isFavorited;
        }
        
        // Update in filteredRoms array
        const romInFiltered = this.filteredRoms.find(rom => rom.id === romId);
        if (romInFiltered) {
            romInFiltered.is_favorited = isFavorited;
        }
        
        // Update in favoriteRoms array
        if (isFavorited) {
            if (!this.favoriteRoms.find(rom => rom.id === romId)) {
                this.favoriteRoms.push(romInAll || romInFiltered);
            }
        } else {
            this.favoriteRoms = this.favoriteRoms.filter(rom => rom.id !== romId);
        }
        
        // Update favorites count
        this.updateFavoritesCount();
    }
    
    async loadFavoriteRoms() {
        try {
            this.showLoading(true);
            
            const response = await this.apiService.request('/api/roms/favorites');
            
            if (response && response.success && response.data) {
                this.favoriteRoms = Array.isArray(response.data) ? response.data : [];
                this.filteredRoms = [...this.favoriteRoms];
                
                // Update favorites count
                this.updateFavoritesCount();
                
                // Reset pagination and load first batch
                this.resetPagination();
                this.loadRomsBatch();
                
                // Update loading indicator visibility
                this.updateLoadingIndicatorVisibility();
                
                if (this.favoriteRoms.length === 0) {
                    this.showNoFavorites();
                    this.hideNoResults();
                } else {
                    this.hideNoFavorites();
                    this.hideNoResults();
                }
                
            } else {
                this.favoriteRoms = [];
                this.filteredRoms = [];
                this.showNoFavorites();
                this.hideNoResults();
            }
            
        } catch (error) {
            console.error('Failed to load favorite ROMs:', error);
            this.showNotification('Failed to load favorites', 'error');
            this.favoriteRoms = [];
            this.filteredRoms = [];
            this.showNoFavorites();
            this.hideNoResults();
        } finally {
            this.showLoading(false);
        }
    }
    
    updateFavoritesCount() {
        const favoritesCountElement = document.getElementById('favorites-count');
        if (favoritesCountElement) {
            const count = this.favoriteRoms.length;
            favoritesCountElement.textContent = count.toString();
            
            // Hide count if zero
            if (count === 0) {
                favoritesCountElement.style.display = 'none';
            } else {
                favoritesCountElement.style.display = 'inline-block';
            }
        }
    }
    
    async loadFavoriteRomsForCount() {
        try {
            const response = await this.apiService.request('/api/roms/favorites');
            
            if (response && response.success && response.data) {
                this.favoriteRoms = Array.isArray(response.data) ? response.data : [];
                this.updateFavoritesCount();
            }
        } catch (error) {
            console.error('Failed to load favorites for count:', error);
            // Don't show notification for this, as it's just for the count
        }
    }
    

    
    resetPagination() {
        this.currentPage = 1;
        this.hasMoreItems = true;
    }
    
    showLoading(show) {
        this.elements.loadingIndicator.style.display = show ? 'flex' : 'none';
    }
    
    updateLoadingIndicatorVisibility() {
        // Show loading indicator if there are more items to load
        const shouldShow = this.hasMoreItems && this.filteredRoms.length > 0;
        this.elements.loadingIndicator.style.display = shouldShow ? 'flex' : 'none';
    }
    
    showNoResults() {
        this.elements.noResults.style.display = 'block';
    }
    
    hideNoResults() {
        this.elements.noResults.style.display = 'none';
    }
    
    showNoFavorites() {
        const noFavorites = document.getElementById('no-favorites');
        if (noFavorites) {
            noFavorites.style.display = 'block';
        }
    }
    
    hideNoFavorites() {
        const noFavorites = document.getElementById('no-favorites');
        if (noFavorites) {
            noFavorites.style.display = 'none';
        }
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
        // Remove .zip and .wbfs extensions
        let cleanName = fullName.replace(/\.(zip|wbfs)$/i, '');
        
        // Use the actual regions and languages data from the API to intelligently
        // remove only the parentheses that contain region/language information
        // while preserving other parentheses (like Rev1, Disc 1, etc.)
        
        // Process all parentheses in the name, removing those that contain region/language info
        let previousCleanName = '';
        while (previousCleanName !== cleanName) {
            previousCleanName = cleanName;
            
            // Find all parentheses in the name
            const parenPattern = /\s*\(([^)]*)\)\s*/g;
            let match;
            
            while ((match = parenPattern.exec(cleanName)) !== null) {
                const content = match[1].trim();
                let shouldRemove = false;
                
                // Check if this parenthesis contains region/language info
                if (Array.isArray(regions)) {
                    for (const region of regions) {
                        if (region && (content === region || content.includes(region))) {
                            shouldRemove = true;
                            break;
                        }
                    }
                }
                
                if (!shouldRemove && Array.isArray(languages)) {
                    for (const language of languages) {
                        if (language && (content === language || content.includes(language))) {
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
                
                // Also check for comma-separated regions/languages like "USA, Europe" or "En,Fr,De,Es,It"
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
                
                // Additional check for common region/language patterns that might not be in the arrays
                if (!shouldRemove) {
                    const commonRegions = ['USA', 'Europe', 'Japan', 'Asia', 'Australia', 'Brazil', 'China', 'Korea'];
                    const commonLanguages = ['En', 'Fr', 'De', 'Es', 'It', 'Ja', 'Ko', 'Zh', 'Pt', 'Ru'];
                    
                    if (commonRegions.includes(content) || commonLanguages.includes(content)) {
                        shouldRemove = true;
                    }
                }
                
                // Additional check for common ROM metadata that should be preserved
                if (!shouldRemove) {
                    const preservePatterns = [
                        /^Rev\s*\d+$/i,           // Rev 1, Rev 2, etc.
                        /^Disc\s*\d+$/i,          // Disc 1, Disc 2, etc.
                        /^Demo$/i,                // Demo
                        /^Kiosk$/i,               // Kiosk
                        /^Beta$/i,                // Beta
                        /^Alpha$/i,               // Alpha
                        /^Proto$/i,               // Proto
                        /^Sample$/i,              // Sample
                        /^Unl$/i,                 // Unl (Unlicensed)
                        /^Hack$/i,                // Hack
                        /^Homebrew$/i,            // Homebrew
                        /^Aftermarket$/i,         // Aftermarket
                        /^Pirate$/i,              // Pirate
                        /^Bootleg$/i,             // Bootleg
                        /^Version\s*\d+$/i,       // Version 1, Version 2, etc.
                        /^v\d+\.\d+/i,            // v1.0, v2.1, etc.
                        /^Update\s*\d+$/i,        // Update 1, Update 2, etc.
                        /^Patch\s*\d+$/i          // Patch 1, Patch 2, etc.
                    ];
                    
                    shouldRemove = !preservePatterns.some(pattern => pattern.test(content));
                }
                
                if (shouldRemove) {
                    // Remove this specific parenthesis and its content
                    const toRemove = match[0];
                    cleanName = cleanName.replace(toRemove, ' ');
                }
            }
        }
        
        // Clean up extra spaces
        cleanName = cleanName.replace(/\s+/g, ' ').trim();
        
        return cleanName;
    }
    
    getPlatformBadgeClass(platform) {
        // Convert platform to lowercase for class name
        const platformKey = platform.toLowerCase();
        
        // Platform badge class mapping
        const platformBadgeMap = {
            'gba': 'platform-badge-gba',
            'nds': 'platform-badge-nds',
            '3ds': 'platform-badge-3ds',
            'n64': 'platform-badge-n64',
            'snes': 'platform-badge-snes',
            'gbc': 'platform-badge-gbc',
            'gb': 'platform-badge-gb',
            'nes': 'platform-badge-nes',
            'psp': 'platform-badge-psp',
            'genesis': 'platform-badge-genesis',
            'dreamcast': 'platform-badge-dreamcast',
            'xbox': 'platform-badge-xbox',
            'atari2600': 'platform-badge-atari2600',
            'unknown': 'platform-badge-unknown'
        };
        
        // Return the appropriate badge class or default to unknown
        return platformBadgeMap[platformKey] || 'platform-badge-unknown';
    }
    
    isRomDownloaded(rom) {
        if (!rom || !rom.name) return false;
        
        // Remove .zip and .wbfs extensions from ROM name for comparison
        let romNameWithoutExt = rom.name;
        if (rom.name.endsWith('.zip')) {
            romNameWithoutExt = rom.name.slice(0, -4);
        } else if (rom.name.endsWith('.wbfs')) {
            romNameWithoutExt = rom.name.slice(0, -5);
        }
        const romNameLower = romNameWithoutExt.toLowerCase();
        
        return this.downloadedFileNames.has(romNameLower);
    }
    
    // Settings Methods
    showSettingsSection() {
        const romSection = document.getElementById('rom-section');
        const settingsSection = document.getElementById('settings-section');
        const viewToggle = document.querySelector('.view-toggle');
        
        if (romSection) romSection.style.display = 'none';
        if (settingsSection) {
            settingsSection.style.display = 'block';
            this.loadSettings();
        }
        
        // Hide view toggle when settings are active
        if (viewToggle) {
            viewToggle.style.display = 'none';
        }
    }
    
    showRomSection() {
        const romSection = document.getElementById('rom-section');
        const settingsSection = document.getElementById('settings-section');
        const viewToggle = document.querySelector('.view-toggle');
        
        if (settingsSection) settingsSection.style.display = 'none';
        if (romSection) romSection.style.display = 'block';
        
        // Show view toggle when ROM section is active
        if (viewToggle) {
            viewToggle.style.display = 'flex';
        }
        
        // Reset to all ROMs view
        this.currentView = 'all';
        this.filteredRoms = [...this.allRoms];
        this.resetPagination();
        this.loadRomsBatch();
        
        // Hide no favorites message when switching to all ROMs
        this.hideNoFavorites();
    }
    
    async showFavoritesSection() {
        const romSection = document.getElementById('rom-section');
        const settingsSection = document.getElementById('settings-section');
        const viewToggle = document.querySelector('.view-toggle');
        
        if (settingsSection) settingsSection.style.display = 'none';
        if (romSection) romSection.style.display = 'block';
        
        // Show view toggle when favorites section is active
        if (viewToggle) {
            viewToggle.style.display = 'flex';
        }
        
        // Switch to favorites view
        this.currentView = 'favorites';
        await this.loadFavoriteRoms();
    }
    
    async showDownloadedSection() {
        const romSection = document.getElementById('rom-section');
        const settingsSection = document.getElementById('settings-section');
        const downloadedSection = document.getElementById('downloaded-section');
        const viewToggle = document.querySelector('.view-toggle');
        
        if (settingsSection) settingsSection.style.display = 'none';
        if (romSection) romSection.style.display = 'none';
        if (downloadedSection) downloadedSection.style.display = 'block';
        
        // Hide view toggle when downloaded section is active
        if (viewToggle) {
            viewToggle.style.display = 'none';
        }
        
        // Load downloaded ROMs data
        await this.loadDownloadedRoms();
    }
    
    async loadSettings(forceRefresh = false) {
        try {
            if (window.settingsService) {
                // Use refreshIfStale to ensure we get fresh settings if cache is old
                const settings = forceRefresh 
                    ? await window.settingsService.getSettings(true)
                    : await window.settingsService.refreshIfStale();
                this.currentSettings = settings;
                this.settingsLoaded = true;
                
                // Notify ViewToggleManager that settings are loaded
                if (window.viewToggleManager) {
                    await window.viewToggleManager.loadViewPreference();
                }
                
                // Update UI with loaded settings
                const downloadPathElement = document.getElementById('download-path');
                if (downloadPathElement) {
                    downloadPathElement.textContent = this.currentSettings.download_path || 'Not set';
                }
                
                const themeSelect = document.getElementById('theme-select');
                if (themeSelect) {
                    themeSelect.value = this.currentSettings.theme || 'dark';
                }
                
                const splashThemeSelect = document.getElementById('splash-theme-select');
                if (splashThemeSelect) {
                    splashThemeSelect.value = this.currentSettings.splash_theme || 'dark';
                }
                
                // Apply view preference if available
                if (this.currentSettings.view_preference) {
                    this.applyViewPreference(this.currentSettings.view_preference);
                }
                
                // Update view preference selector
                const viewPreferenceSelect = document.getElementById('view-preference-select');
                if (viewPreferenceSelect) {
                    viewPreferenceSelect.value = this.currentSettings.view_preference || 'grid';
                }
                
                // Update download threads selector
                const downloadThreadsSelect = document.getElementById('download-threads-select');
                if (downloadThreadsSelect) {
                    downloadThreadsSelect.value = this.currentSettings.download_threads || '16';
                }
                
                // Update parallel downloads selector
                const parallelDownloadsSelect = document.getElementById('parallel-downloads-select');
                if (parallelDownloadsSelect) {
                    parallelDownloadsSelect.value = this.currentSettings.parallel_downloads || '2';
                }
            }
        } catch (error) {
            console.error('Error loading settings:', error);
            this.showNotification('Failed to load settings', 'error');
        }
    }
    
    async loadAndApplyTheme() {
        try {
            // Use already loaded settings from MainPage
            let theme = this.currentSettings?.theme;
            
            if (theme) {
                // Use theme manager's changeTheme method for consistent theme handling
                // Don't show notification when loading theme from settings
                if (window.themeManager && window.themeManager.changeTheme) {
                    await window.themeManager.changeTheme(theme, false);
                } else {
                    // Fallback: apply theme directly
                    document.documentElement.setAttribute('data-theme', theme);
                    
                    // Update theme stylesheet
                    const themeStylesheet = document.getElementById('theme-stylesheet');
                    if (themeStylesheet) {
                        themeStylesheet.href = `css/themes/${theme}-theme.css?v=${Date.now()}`;
                    }
                }
            } else {
                // No theme found in settings, using default forest dark theme
                if (window.themeManager && window.themeManager.changeTheme) {
                    await window.themeManager.changeTheme('forest-dark', false);
                } else {
                    // Fallback: apply default theme directly
                    document.documentElement.setAttribute('data-theme', 'forest-dark');
                }
            }
        } catch (error) {
            console.error('Error loading theme:', error);
            // Fallback to forest dark theme
            if (window.themeManager && window.themeManager.changeTheme) {
                await window.themeManager.changeTheme('forest-dark', false);
            } else {
                document.documentElement.setAttribute('data-theme', 'forest-dark');
            }
        }
    }
    
    async selectDownloadPath() {
        try {
            if (window.electronAPI && window.electronAPI.selectDownloadDirectory) {
                const newPath = await window.electronAPI.selectDownloadDirectory();
                if (newPath) {
                    const pathDisplay = document.getElementById('download-path');
                    if (pathDisplay) pathDisplay.textContent = newPath;
                    this.currentSettings.download_path = newPath;
                    
                    // Save the new path using centralized settings service
                    if (window.settingsService) {
                        await window.settingsService.updateSettings({ download_path: newPath });
                        
                        // Update download manager's path
                        if (window.downloadManager && window.downloadManager.updateDownloadPath) {
                            await window.downloadManager.updateDownloadPath();
                        }
                        
                        // Restart aria2 to use the new download path
                        if (window.electronAPI && window.electronAPI.restartAria2) {
                            try {
                                await window.electronAPI.restartAria2();
                                console.log('aria2 restarted successfully with new download path');
                            } catch (error) {
                                console.warn('Failed to restart aria2 with new download path:', error);
                                // Don't show error to user as this is not critical
                            }
                        }
                        
                        this.showNotification('Download path updated', 'success');
                    } else {
                        this.showNotification('Failed to save download path', 'error');
                    }
                }
            } else {
                this.showNotification('Download directory selection not available', 'error');
            }
        } catch (error) {
            console.error('Error selecting download path:', error);
            this.showNotification('Failed to select download path', 'error');
        }
    }
    

    
    async changeSplashTheme(splashTheme) {
        try {
            
            
            // Update current settings
            this.currentSettings.splash_theme = splashTheme;
            
            // Save splash theme using centralized settings service
            if (window.settingsService) {
                await window.settingsService.updateSettings({ splash_theme: splashTheme });
                
                // Show appropriate notification based on theme type
                let themeName = splashTheme;
                if (splashTheme === 'dark') themeName = 'Premium Dark';
                else if (splashTheme === 'light') themeName = 'Premium Light';
                else if (splashTheme === 'legacy-dark') themeName = 'Legacy Dark';
                else if (splashTheme === 'legacy-light') themeName = 'Legacy Light';
                
                // Show success message
                this.showNotification(`Splash theme changed to ${themeName}`, 'success');
            } else {
                this.showNotification('Failed to save splash theme to settings', 'error');
            }
        } catch (error) {
            console.error('Error changing splash theme:', error);
            this.showNotification('Failed to change splash theme', 'error');
        }
    }
    
    async changeViewPreference(viewPreference) {
        try {
            // Update current settings
            this.currentSettings.view_preference = viewPreference;
            
            // Save view preference using centralized settings service
            if (window.settingsService) {
                await window.settingsService.updateSettings({ view_preference: viewPreference });
                
                // Show appropriate notification based on view type
                let viewName = viewPreference;
                if (viewPreference === 'grid') viewName = 'Grid View';
                else if (viewPreference === 'list') viewName = 'List View';
                
                // Show success message
                this.showNotification(`Default view changed to ${viewName}`, 'success');
            } else {
                this.showNotification('Failed to save view preference to settings', 'error');
            }
        } catch (error) {
            console.error('Error changing view preference:', error);
            this.showNotification('Failed to change view preference', 'error');
        }
    }
    
    async changeDownloadThreads(threadCount) {
        try {
            const threads = parseInt(threadCount);
            
            // Update current settings
            this.currentSettings.download_threads = threads;
            
            // Save download threads using centralized settings service
            if (window.settingsService) {
                await window.settingsService.updateSettings({ download_threads: threads });
                this.showNotification(`Download threads changed to ${threads}. Restarting aria2 with new settings...`, 'info');
                
                // Restart aria2 with new settings
                if (window.electronAPI && window.electronAPI.restartAria2) {
                    try {
                        const result = await window.electronAPI.restartAria2();
                        if (result.success) {
                            this.showNotification('aria2 restarted successfully with new thread settings', 'success');
                            
                            // Wait a moment for aria2 to fully start
                            await new Promise(resolve => setTimeout(resolve, 2000));
                            
                            // Test aria2 connection
                            try {
                                const testResult = await window.electronAPI.aria2TestConnection();
                                if (testResult.success) {
                                    console.log('aria2 connection test successful after restart');
                                } else {
                                    console.warn('aria2 connection test failed after restart:', testResult.error);
                                }
                            } catch (testError) {
                                console.warn('aria2 connection test error after restart:', testError);
                            }
                            
                            // Refresh settings to ensure we have the latest
                            await this.loadSettings(true);
                            
                            // Update download manager with new settings
                            if (window.downloadManager) {
                                await window.downloadManager.loadSettings();
                                
                                // Wait a moment for aria2 to be fully ready, then restore downloads
                                await new Promise(resolve => setTimeout(resolve, 1000));
                                await window.downloadManager.restoreDownloadsFromSession();
                            }
                        } else {
                            this.showNotification('Failed to restart aria2: ' + (result.error || 'Unknown error'), 'error');
                        }
                    } catch (error) {
                        console.error('Error restarting aria2:', error);
                        this.showNotification('Failed to restart aria2 with new settings', 'error');
                    }
                } else {
                    this.showNotification('aria2 restart functionality not available', 'error');
                }
            } else {
                this.showNotification('Failed to save download threads to settings', 'error');
            }
        } catch (error) {
            console.error('Error changing download threads:', error);
            this.showNotification('Failed to change download threads', 'error');
        }
    }
    
    async changeParallelDownloads(downloadCount) {
        try {
            const downloads = parseInt(downloadCount);
            
            // Validate the value
            if (downloads < 1 || downloads > 6) {
                this.showNotification('Parallel downloads must be between 1 and 6', 'error');
                return;
            }
            
            // Update current settings
            this.currentSettings.parallel_downloads = downloads;
            
            // Save parallel downloads using centralized settings service
            if (window.settingsService) {
                await window.settingsService.updateSettings({ parallel_downloads: downloads });
                this.showNotification(`Parallel downloads changed to ${downloads}. Restarting aria2 with new settings...`, 'info');
                
                // Restart aria2 with new settings
                if (window.electronAPI && window.electronAPI.restartAria2) {
                    try {
                        const result = await window.electronAPI.restartAria2();
                        if (result.success) {
                            this.showNotification('aria2 restarted successfully with new parallel download settings', 'success');
                            
                            // Wait a moment for aria2 to fully start
                            await new Promise(resolve => setTimeout(resolve, 2000));
                            
                            // Test aria2 connection
                            try {
                                const testResult = await window.electronAPI.aria2TestConnection();
                                if (testResult.success) {
                                    console.log('aria2 connection test successful after restart');
                                } else {
                                    console.warn('aria2 connection test failed after restart:', testResult.error);
                                }
                            } catch (testError) {
                                console.warn('aria2 connection test error after restart:', testError);
                            }
                            
                            // Refresh settings to ensure we have the latest
                            await this.loadSettings(true);
                            
                            // Update download manager with new settings
                            if (window.downloadManager) {
                                await window.downloadManager.loadSettings();
                                
                                // Wait a moment for aria2 to be fully ready, then restore downloads
                                await new Promise(resolve => setTimeout(resolve, 1000));
                                await window.downloadManager.restoreDownloadsFromSession();
                            }
                        } else {
                            this.showNotification('Failed to restart aria2: ' + (result.error || 'Unknown error'), 'error');
                        }
                    } catch (error) {
                        console.error('Error restarting aria2:', error);
                        this.showNotification('Failed to restart aria2 with new settings', 'error');
                    }
                } else {
                    this.showNotification('aria2 restart functionality not available', 'error');
                }
            } else {
                this.showNotification('Failed to save parallel downloads to settings', 'error');
            }
        } catch (error) {
            console.error('Error changing parallel downloads:', error);
            this.showNotification('Failed to change parallel downloads', 'error');
        }
    }
    

    
    async saveSettings() {
        try {
            const saveBtn = document.getElementById('save-btn');
            if (saveBtn) {
                saveBtn.innerHTML = '<div class="loading-spinner"></div> Saving...';
                saveBtn.disabled = true;
            }
            
            // Save settings using centralized settings service
            if (window.settingsService) {
                await window.settingsService.updateSettings(this.currentSettings);
                this.showNotification('Settings saved successfully', 'success');
            } else {
                this.showNotification('Failed to save settings', 'error');
            }
        } catch (error) {
            console.error('Error saving settings:', error);
            this.showNotification('Failed to save settings', 'error');
        } finally {
            const saveBtn = document.getElementById('save-btn');
            if (saveBtn) {
                saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Settings';
                saveBtn.disabled = false;
            }
        }
    }
    
    async resetSettings() {
        this.showConfirmationModal(
            'Reset Settings',
            'Are you sure you want to reset all settings to defaults?',
            async () => {
            try {
                const response = await this.apiService.resetUserSettings();
                if (response && response.success) {
                    await this.loadSettings();
                    
                        // Apply current theme if theme manager is available
                        if (this.currentSettings.theme && window.themeManager && window.themeManager.setTheme) {
                            await window.themeManager.setTheme(this.currentSettings.theme);
                        }
                        
                        // Restart aria2 with new default settings
                        if (window.electronAPI && window.electronAPI.restartAria2) {
                            try {
                                this.showNotification('Restarting aria2 with default settings...', 'info');
                                const result = await window.electronAPI.restartAria2();
                                if (result.success) {
                                    this.showNotification('aria2 restarted successfully with default settings', 'success');
                                    
                                    // Update download manager with new settings
                                    if (window.downloadManager) {
                                        await window.downloadManager.loadSettings();
                                        
                                        // Wait a moment for aria2 to be fully ready, then restore downloads
                                        await new Promise(resolve => setTimeout(resolve, 1000));
                                        await window.downloadManager.restoreDownloadsFromSession();
                                    }
                                } else {
                                    this.showNotification('Failed to restart aria2: ' + (result.error || 'Unknown error'), 'error');
                                }
                            } catch (aria2Error) {
                                console.error('Error restarting aria2:', aria2Error);
                                this.showNotification('Failed to restart aria2 with default settings', 'error');
                            }
                        }
                    
                    this.showNotification('Settings reset to defaults', 'success');
                } else {
                    this.showNotification('Failed to reset settings', 'error');
                }
            } catch (error) {
                console.error('Error resetting settings:', error);
                this.showNotification('Failed to reset settings', 'error');
            }
        }
        );
    }
    
    async forceReloadSettings() {
        try {
            // Show loading notification
            this.showNotification('Reloading settings...', 'info');
            
            // Invalidate cache and force reload settings
            if (window.settingsService) {
                window.settingsService.invalidateCache();
            }
            await this.loadSettings(true);
            
            // Apply current theme if theme manager is available
            if (this.currentSettings.theme && window.themeManager && window.themeManager.setTheme) {
                await window.themeManager.setTheme(this.currentSettings.theme);
            }
            
            this.showNotification('Settings reloaded successfully', 'success');
        } catch (error) {
            console.error('Error force reloading settings:', error);
            this.showNotification('Failed to reload settings', 'error');
        }
    }
    
    async rebuildDatabase() {
        if (this.isRebuilding) return;
        
        this.showConfirmationModal(
            'Rebuild Database',
            'This will rebuild the entire database. The app will become unresponsive during this process. Continue?',
            async () => {
            this.isRebuilding = true;
            this.showRebuildModal();
            
            try {
                // Start the rebuild process
                const response = await this.apiService.rebuildDatabase();
                
                if (response && response.success) {
                    this.showRebuildSuccess();
                } else {
                    this.showRebuildError('Failed to rebuild database');
                }
            } catch (error) {
                console.error('Error rebuilding database:', error);
                this.showRebuildError('Failed to rebuild database. Please try again later.');
            } finally {
                this.isRebuilding = false;
            }
        }
        );
    }
    
    showRebuildModal() {
        const modal = document.getElementById('rebuild-modal');
        const title = document.getElementById('modal-title');
        const message = document.getElementById('modal-message');
        const status = document.getElementById('modal-status');
        const buttons = document.getElementById('modal-buttons');
        const progressBar = document.getElementById('progress-bar');
        
        if (title) title.textContent = 'Rebuilding Database';
        if (message) message.textContent = 'Please wait while we rebuild the database. This may take several minutes.';
        if (status) status.textContent = 'Initializing...';
        if (buttons) buttons.style.display = 'none';
        if (progressBar) progressBar.style.width = '0%';
        
        if (modal) modal.style.display = 'block';
        
        // Simulate progress
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += Math.random() * 10;
            if (progress > 90) progress = 90;
            
            if (progressBar) progressBar.style.width = progress + '%';
            
            if (status) {
                if (progress < 30) {
                    status.textContent = 'Checking sources...';
                } else if (progress < 60) {
                    status.textContent = 'Downloading ROM data...';
                } else if (progress < 90) {
                    status.textContent = 'Processing data...';
                }
            }
        }, 1000);
        
        // Store interval for cleanup
        if (modal) modal.progressInterval = progressInterval;
    }
    
    showRebuildSuccess() {
        const modal = document.getElementById('rebuild-modal');
        const title = document.getElementById('modal-title');
        const message = document.getElementById('modal-message');
        const status = document.getElementById('modal-status');
        const buttons = document.getElementById('modal-buttons');
        const progressBar = document.getElementById('progress-bar');
        
        // Clear progress interval
        if (modal && modal.progressInterval) {
            clearInterval(modal.progressInterval);
        }
        
        if (title) title.textContent = 'Process Complete';
        if (message) message.textContent = 'Database has been successfully rebuilt!';
        if (status) status.textContent = 'All ROM data has been updated.';
        if (progressBar) progressBar.style.width = '100%';
        if (buttons) buttons.style.display = 'flex';
        
        // Show close button only
        const retryBtn = document.getElementById('retry-btn');
        if (retryBtn) retryBtn.style.display = 'none';
    }
    
    showRebuildError(errorMessage) {
        const modal = document.getElementById('rebuild-modal');
        const title = document.getElementById('modal-title');
        const message = document.getElementById('modal-message');
        const status = document.getElementById('modal-status');
        const buttons = document.getElementById('modal-buttons');
        const progressBar = document.getElementById('progress-bar');
        
        // Clear progress interval
        if (modal && modal.progressInterval) {
            clearInterval(modal.progressInterval);
        }
        
        if (title) title.textContent = 'Error';
        if (message) message.textContent = errorMessage;
        if (status) status.textContent = 'Please try again or contact support if the problem persists.';
        if (progressBar) progressBar.style.width = '0%';
        if (buttons) buttons.style.display = 'flex';
        
        // Show retry button
        const retryBtn = document.getElementById('retry-btn');
        if (retryBtn) retryBtn.style.display = 'block';
    }
    
    closeModal() {
        const modal = document.getElementById('rebuild-modal');
        if (modal) {
            modal.style.display = 'none';
            
            // Clear progress interval
            if (modal.progressInterval) {
                clearInterval(modal.progressInterval);
            }
        }
    }
    
    retryRebuild() {
        this.closeModal();
        this.rebuildDatabase();
    }
    
    showConfirmationModal(title, message, onConfirm) {
        const modal = document.getElementById('confirmation-modal');
        const titleElement = document.getElementById('confirmation-title');
        const messageElement = document.getElementById('confirmation-message');
        const confirmBtn = document.getElementById('confirmation-confirm-btn');
        
        if (titleElement) titleElement.textContent = title;
        if (messageElement) messageElement.textContent = message;
        
        // Set up the confirm button action
        if (confirmBtn) {
            // Remove any existing event listeners
            const newConfirmBtn = confirmBtn.cloneNode(true);
            confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
            
            // Add new event listener
            newConfirmBtn.addEventListener('click', () => {
                this.closeConfirmationModal();
                if (onConfirm) onConfirm();
            });
        }
        
        // Add click outside to close functionality
        const handleOutsideClick = (event) => {
            if (event.target === modal) {
                this.closeConfirmationModal();
                modal.removeEventListener('click', handleOutsideClick);
            }
        };
        
        // Add keyboard support (Escape key to close)
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                this.closeConfirmationModal();
                document.removeEventListener('keydown', handleKeyDown);
            }
        };
        
        if (modal) {
            modal.style.display = 'block';
            modal.addEventListener('click', handleOutsideClick);
            document.addEventListener('keydown', handleKeyDown);
        }
    }
    
    closeConfirmationModal() {
        const modal = document.getElementById('confirmation-modal');
        if (modal) {
            modal.style.display = 'none';
            
            // Clean up any remaining event listeners
            const confirmBtn = document.getElementById('confirmation-confirm-btn');
            if (confirmBtn) {
                // Remove any existing event listeners by cloning
                const newConfirmBtn = confirmBtn.cloneNode(true);
                confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
            }
        }
    }
    
    showNotification(message, type = 'info', duration = 3000) {
        // Create notification container if it doesn't exist
        let notificationContainer = document.getElementById('notification-container');
        if (!notificationContainer) {
            notificationContainer = document.createElement('div');
            notificationContainer.id = 'notification-container';
            notificationContainer.className = 'notification-container';
            document.body.appendChild(notificationContainer);
        }
        
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-header">
            <div class="notification-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
                <button class="notification-close" onclick="this.parentElement.parentElement.remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="notification-progress"></div>
        `;
        
        // Add to container
        notificationContainer.appendChild(notification);
        
        // Get the progress bar element
        const progressBar = notification.querySelector('.notification-progress');
        
        // Animate in from the right side
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        }, 10);
        
        // Start the progress bar animation
        const startTime = Date.now();
        const updateProgress = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min((elapsed / duration) * 100, 100);
            progressBar.style.width = `${progress}%`;
            
            if (elapsed < duration) {
                requestAnimationFrame(updateProgress);
            }
        };
        requestAnimationFrame(updateProgress);
        
        // Remove after duration with side transition out
        const timeoutId = setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
                if (notification.parentElement && notification.parentElement.contains(notification)) {
                    notification.remove();
                }
            }, 300);
        }, duration);
        
        // Store timeout ID for manual close
        notification.dataset.timeoutId = timeoutId;
        
        // Add manual close functionality
        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => {
            clearTimeout(parseInt(notification.dataset.timeoutId));
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentElement && notification.parentElement.contains(notification)) {
                    notification.remove();
                }
            }, 300);
        });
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
    
    // Format ROM count to abbreviated format with more granular ranges
    formatRomCount(count) {
        if (count < 1000) {
            return count.toString();
        } else if (count < 10000) {
            // For thousands, show the first digit
            const thousands = Math.floor(count / 1000);
            return `${thousands}k+`;
        } else if (count < 100000) {
            // For tens of thousands, show the first two digits
            const tens = Math.floor(count / 1000);
            return `${tens}k+`;
        } else if (count < 1000000) {
            // For hundreds of thousands, show the first three digits
            const hundreds = Math.floor(count / 1000);
            return `${hundreds}k+`;
        } else {
            // For millions, show with one decimal place
            const millions = (count / 1000000).toFixed(1);
            // Remove trailing .0 if it's a whole number
            const cleanMillions = millions.endsWith('.0') ? millions.slice(0, -2) : millions;
            return `${cleanMillions}M+`;
        }
    }
    
    // Format file size to KB, MB, GB format (converting from binary units)
    formatFileSize(sizeString) {
        if (!sizeString || sizeString === 'Unknown') {
            return 'Unknown';
        }
        
        // Remove any non-numeric characters except decimal points
        const cleanSize = sizeString.replace(/[^\d.]/g, '');
        const size = parseFloat(cleanSize);
        
        if (isNaN(size)) {
            return sizeString; // Return original if parsing fails
        }
        
        // Check if the original string contains size units to determine the base unit
        const originalLower = sizeString.toLowerCase();
        let baseSize = size;
        
        // Handle binary units (KiB, MiB, GiB) and convert to decimal units
        if (originalLower.includes('kib') || originalLower.includes('ki')) {
            // Convert KiB to KB (KiB * 1.024 = KB)
            return `${(size * 1.024).toFixed(1)} KB`;
        } else if (originalLower.includes('mib') || originalLower.includes('mi')) {
            // Convert MiB to MB (MiB * 1.048576 = MB)
            return `${(size * 1.048576).toFixed(1)} MB`;
        } else if (originalLower.includes('gib') || originalLower.includes('gi')) {
            // Convert GiB to GB (GiB * 1.073741824 = GB)
            return `${(size * 1.073741824).toFixed(1)} GB`;
        } else if (originalLower.includes('tib') || originalLower.includes('ti')) {
            // Convert TiB to TB (TiB * 1.099511627776 = TB)
            return `${(size * 1.099511627776).toFixed(1)} TB`;
        } else if (originalLower.includes('kb') || originalLower.includes('k')) {
            baseSize = size * 1000; // Convert KB to bytes (decimal)
        } else if (originalLower.includes('mb') || originalLower.includes('m')) {
            baseSize = size * 1000 * 1000; // Convert MB to bytes (decimal)
        } else if (originalLower.includes('gb') || originalLower.includes('g')) {
            baseSize = size * 1000 * 1000 * 1000; // Convert GB to bytes (decimal)
        } else if (originalLower.includes('bytes') || originalLower.includes('b')) {
            baseSize = size; // Already in bytes
        } else {
            // Assume it's already in bytes if no unit is specified
            baseSize = size;
        }
        
        // Convert to appropriate decimal unit
        if (baseSize < 1000) {
            return `${baseSize.toFixed(0)} B`;
        } else if (baseSize < 1000 * 1000) {
            return `${(baseSize / 1000).toFixed(1)} KB`;
        } else if (baseSize < 1000 * 1000 * 1000) {
            return `${(baseSize / (1000 * 1000)).toFixed(1)} MB`;
        } else {
            return `${(baseSize / (1000 * 1000 * 1000)).toFixed(1)} GB`;
        }
    }
    

    
    // Downloaded ROMs Methods
    async loadDownloadedRoms() {
        try {
            console.log('🔄 Loading downloaded ROMs...');
            
            // Step 1: Fetch the download path from cache
            let downloadPath = '';
            if (window.downloadManager) {
                downloadPath = window.downloadManager.downloadPath;
            } else if (this.currentSettings && this.currentSettings.download_path) {
                downloadPath = this.currentSettings.download_path;
            } else {
                console.error('Download path not available');
                this.showEmptyDownloadedState();
                return;
            }
            
            console.log('📁 Download path:', downloadPath);
            
            // Step 2: Use the backend to fetch a list of all files inside the download path
            const response = await this.apiService.getDownloadedFiles();
            if (!response || !response.success || !response.data) {
                console.error('Failed to fetch downloaded files from backend');
                this.showEmptyDownloadedState();
                return;
            }
            
            const downloadedFiles = response.data.files || [];
            console.log(`📄 Found ${downloadedFiles.length} files in download directory`);
            
            // Step 3: Remove the extension from the files received from the backend
            const fileNamesWithoutExt = downloadedFiles.map(file => {
                const filename = file.filename;
                const lastDotIndex = filename.lastIndexOf('.');
                return lastDotIndex !== -1 ? filename.substring(0, lastDotIndex) : filename;
            });
            
            console.log('📝 File names without extensions:', fileNamesWithoutExt);
            
            // Step 4: Get ROMs list cached during startup and remove .zip and .wbfs from filenames
            const allRoms = this.allRoms || [];
            const romNamesWithoutExt = allRoms.map(rom => {
                const romName = rom.name || '';
                // Remove .zip or .wbfs extension if present
                if (romName.endsWith('.zip')) {
                    return romName.slice(0, -4);
                } else if (romName.endsWith('.wbfs')) {
                    return romName.slice(0, -5);
                }
                return romName;
            });
            
            console.log(`🎮 Found ${allRoms.length} ROMs in cache`);
            
            // Step 5: Match the names in file list with the names from ROM list
            const matchedDownloads = [];
            
            downloadedFiles.forEach((file, index) => {
                const fileNameWithoutExt = fileNamesWithoutExt[index];
                
                // Find matching ROM
                const matchingRomIndex = romNamesWithoutExt.findIndex(romName => 
                    romName.toLowerCase() === fileNameWithoutExt.toLowerCase()
                );
                
                if (matchingRomIndex !== -1) {
                    const matchingRom = allRoms[matchingRomIndex];
                    matchedDownloads.push({
                        ...file,
                        romData: matchingRom,
                        displayName: matchingRom.name || file.filename
                    });
                }
            });
            
            console.log(`✅ Matched ${matchedDownloads.length} downloaded files with ROM data`);
            
            // Store downloaded files for checking download status
            this.downloadedFiles = matchedDownloads;
            this.downloadedFileNames = new Set(fileNamesWithoutExt.map(name => name.toLowerCase()));
            
            // Update UI with matched downloads
            this.updateDownloadedStats(matchedDownloads);
            this.renderDownloadedRoms(matchedDownloads);
            this.updateDownloadedCount(matchedDownloads.length);
            
        } catch (error) {
            console.error('Error loading downloaded ROMs:', error);
            this.showEmptyDownloadedState();
        }
    }
    
    updateDownloadedStats(downloadedRoms) {
        const completedDownloads = document.getElementById('completed-downloads');
        const totalDownloads = document.getElementById('total-downloads');
        const totalSize = document.getElementById('total-size');
        
        if (completedDownloads) {
            completedDownloads.textContent = downloadedRoms.length;
        }
        
        if (totalDownloads) {
            totalDownloads.textContent = downloadedRoms.length;
        }
        
        if (totalSize) {
            const totalSizeBytes = downloadedRoms.reduce((sum, rom) => {
                return sum + (rom.size || 0);
            }, 0);
            totalSize.textContent = this.formatBytes(totalSizeBytes);
        }
    }
    
    renderDownloadedRoms(downloadedRoms) {
        const downloadedGrid = document.getElementById('downloaded-grid');
        const noDownloaded = document.getElementById('no-downloaded');
        const downloadedRomsSection = document.querySelector('.downloaded-roms');
        
        if (!downloadedGrid) return;
        
        if (downloadedRoms.length === 0) {
            // Hide the downloaded ROMs section and show empty state
        if (downloadedRomsSection) {
            downloadedRomsSection.style.display = 'none';
        }
            downloadedGrid.style.display = 'none';
            if (noDownloaded) noDownloaded.style.display = 'block';
            return;
        }
        
        // Show the downloaded ROMs section
        if (downloadedRomsSection) {
            downloadedRomsSection.style.display = 'block';
        }
        downloadedGrid.style.display = 'grid';
        if (noDownloaded) noDownloaded.style.display = 'none';
        
        downloadedGrid.innerHTML = '';
        
        downloadedRoms.forEach(rom => {
            const romCard = this.createDownloadedRomCard(rom);
            downloadedGrid.appendChild(romCard);
        });
    }
    
    createDownloadedRomCard(rom) {
        const card = document.createElement('div');
        card.className = 'downloaded-rom-card';
        
        const downloadDate = rom.modified ? new Date(rom.modified * 1000).toLocaleDateString() : 'Unknown';
        const size = this.formatBytes(rom.size || 0);
        const displayName = rom.displayName || rom.filename;
        
        // Get platform info from ROM data if available
        const platform = rom.romData?.platform || 'Unknown';
        const platformBadge = this.getPlatformBadge(platform);
        
        card.innerHTML = `
            <div class="downloaded-rom-image">
                <div class="placeholder">
                    <i class="fas fa-gamepad"></i>
                </div>
                <div class="downloaded-rom-badge">Downloaded</div>
                ${platformBadge}
            </div>
            <div class="downloaded-rom-info">
                <h4 class="downloaded-rom-title" title="${displayName}">${displayName}</h4>
                <div class="downloaded-rom-details">
                    <span class="downloaded-rom-size">${size}</span>
                    <span class="downloaded-rom-date">${downloadDate}</span>
                    <span class="downloaded-rom-platform">${platform}</span>
                </div>
                <div class="downloaded-rom-actions">
                    <button class="btn open-location-btn" title="Open Download Folder">
                        <i class="fas fa-folder-open"></i> Open Folder
                    </button>
                    <button class="btn delete-file-btn" title="Delete File">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        `;
        
        // Store file data in the card element
        card.dataset.filePath = rom.path;
        card.dataset.fileName = rom.filename;
        
        // Add event listeners
        const openBtn = card.querySelector('.open-location-btn');
        const deleteBtn = card.querySelector('.delete-file-btn');
        
        openBtn.addEventListener('click', () => {
            this.openDownloadLocation();
        });
        
        deleteBtn.addEventListener('click', () => {
            this.deleteDownloadedFile(rom.filename);
        });
        
        return card;
    }
    
    showEmptyDownloadedState() {
        const downloadedGrid = document.getElementById('downloaded-grid');
        const noDownloaded = document.getElementById('no-downloaded');
        
        if (downloadedGrid) downloadedGrid.style.display = 'none';
        if (noDownloaded) noDownloaded.style.display = 'block';
        
        // Reset stats
        this.updateDownloadedStats([]);
        this.updateDownloadedCount(0);
    }
    
    updateDownloadedCount(count) {
        const downloadedCount = document.getElementById('downloaded-count');
        if (downloadedCount) {
            if (count > 0) {
                downloadedCount.textContent = count;
                downloadedCount.classList.remove('hidden');
            } else {
                downloadedCount.classList.add('hidden');
            }
        }
    }
    
    refreshDownloaded() {
        this.loadDownloadedRoms();
        this.showNotification('Downloaded ROMs refreshed', 'success');
    }
    
    clearDownloaded() {
        if (confirm('Are you sure you want to clear all downloaded ROMs from the list? This will not delete the actual files.')) {
            if (window.downloadManager) {
                window.downloadManager.clearCompletedDownloads();
                this.loadDownloadedRoms();
                this.showNotification('Downloaded ROMs cleared', 'success');
            }
        }
    }
    

    
    removeDownloadedRom(romId) {
        if (confirm('Are you sure you want to remove this ROM from the downloaded list?')) {
            if (window.downloadManager) {
                // Remove from download manager
                const downloads = window.downloadManager.getAllDownloads();
                const download = downloads.find(d => d.id === romId);
                if (download) {
                    downloads.delete(romId);
                    this.loadDownloadedRoms();
                    this.showNotification('ROM removed from downloaded list', 'success');
                }
            }
        }
    }
    
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    getPlatformBadge(platform) {
        const platformMap = {
            'Nintendo DS': 'nds',
            'Nintendo 3DS': '3ds',
            'Game Boy Advance': 'gba',
            'Game Boy Color': 'gbc',
            'Game Boy': 'gb',
            'Nintendo 64': 'n64',
            'Super Nintendo': 'snes',
            'Nintendo Entertainment System': 'nes',
            'PlayStation': 'psx',
            'PlayStation 2': 'ps2',
            'PlayStation Portable': 'psp',
            'Sega Genesis': 'genesis',
            'Sega Dreamcast': 'dreamcast',
            'Sega Saturn': 'saturn',
            'Sega Game Gear': 'gamegear',
            'Sega Master System': 'mastersystem',
            'Sega CD': 'segacd',
            'Sega 32X': 'sega32x',
            'Neo Geo': 'neogeo',
            'Neo Geo Pocket': 'ngp',
            'Atari 2600': 'atari2600',
            'Atari 7800': 'atari7800',
            'Atari Lynx': 'atarilynx',
            'TurboGrafx-16': 'turbografx',
            'PC Engine': 'pcengine',
            'WonderSwan': 'wonderswan',
            'WonderSwan Color': 'wonderswancolor',
            'Virtual Boy': 'virtualboy',
            'GameCube': 'gamecube',
            'Wii': 'wii',
            'Wii U': 'wiiu',
            'Switch': 'switch',
            'Xbox': 'xbox',
            'Xbox 360': 'xbox360',
            'Xbox One': 'xboxone',
            'PC': 'pc',
            'Arcade': 'arcade',
            'MSX': 'msx',
            'Commodore 64': 'c64',
            'Amiga': 'amiga',
            'ZX Spectrum': 'zxspectrum',
            'Amstrad CPC': 'amstrad',
            'Atari ST': 'atarist',
            'Apple II': 'apple2',
            'Macintosh': 'macintosh',
            'DOS': 'dos',
            'Windows': 'windows',
            'Linux': 'linux',
            'Android': 'android',
            'iOS': 'ios',
            'Web': 'web',
            'Other': 'other'
        };
        
        const platformKey = platformMap[platform] || 'other';
        return `<div class="platform-badge platform-${platformKey}">${platform}</div>`;
    }
    
    async openDownloadLocation() {
        try {
            // Get the download path from settings or download manager
            let downloadPath = '';
            if (window.downloadManager) {
                downloadPath = window.downloadManager.downloadPath;
            } else if (this.currentSettings && this.currentSettings.download_path) {
                downloadPath = this.currentSettings.download_path;
            } else {
                this.showNotification('Download path not available', 'error');
                return;
            }
            
            // Use Electron API to open the download directory
            if (window.electronAPI && window.electronAPI.openFileLocation) {
                await window.electronAPI.openFileLocation(downloadPath);
            } else {
                // Fallback: show download path in notification
                this.showNotification(`Download directory: ${downloadPath}`, 'info');
            }
        } catch (error) {
            console.error('Error opening download directory:', error);
            this.showNotification('Failed to open download directory', 'error');
        }
    }
    
    async deleteDownloadedFile(filename) {
        try {
            console.log('🗑️ Attempting to delete file:', filename);
            
            // Show confirmation dialog
            const confirmed = confirm(`Are you sure you want to delete this file?\n\n${filename}`);
            if (!confirmed) return;
            
            // Delete the file using the backend API with just the filename
            const response = await this.apiService.deleteDownloadedFile(filename);
            if (response && response.success) {
                this.showNotification('File deleted successfully', 'success');
                // Refresh the downloaded ROMs list
                await this.loadDownloadedRoms();
                // Regenerate ROM cards to update download button states
                this.regenerateRomCards();
            } else {
                this.showNotification('Failed to delete file', 'error');
            }
        } catch (error) {
            console.error('Error deleting downloaded file:', error);
            console.error('Filename that caused the error:', filename);
            this.showNotification('Failed to delete file', 'error');
        }
    }
    

}

// Create mainPage instance immediately
let mainPage = new MainPage();

// Make mainPage available globally immediately
window.mainPage = mainPage;

// Notification styles are now handled by css/14-notifications.css

document.addEventListener('DOMContentLoaded', async () => {
    // Theme is already applied in MainPage.init() after settings are loaded
    
    // Expose showNotification globally for React components
    window.showNotification = (message, type = 'info') => {
        if (mainPage && mainPage.showNotification) {
            mainPage.showNotification(message, type);
        }
    };
    

    
    // Expose apiService globally for React components
    window.apiService = mainPage.apiService;
});
