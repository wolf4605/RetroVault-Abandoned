// Splash Screen JavaScript with Dynamic Loading Bar and Stats System
import { SPLASH_CONFIG } from './splash-config.js';
import { NotificationSystem } from './notification-system.js';
import { ApiService } from './api-service.js';

class SplashScreen {
    constructor() {
        this.progress = 0;
        this.currentStage = null;
        this.notificationSystem = new NotificationSystem();
        this.apiService = new ApiService(SPLASH_CONFIG.api.baseUrl);
        this.isFirstRun = false;
        this.retryCount = 0;
        this.maxRetries = 3;
        this.isPaused = false;
        this.needsProcessing = false;
        this.totalRomsToProcess = 0;
        
        // Check if Electron API is available
        console.log('Electron API available:', !!window.electronAPI);
        if (window.electronAPI) {
            console.log('Electron API methods:', Object.keys(window.electronAPI));
        }
        
        this.elements = {
            loadingBar: document.getElementById('loadingBar'),
            loadingBarWrapper: document.getElementById('loadingBarWrapper'),
            statsContainer: document.getElementById('statsContainer'),
            errorContainer: document.getElementById('errorContainer'),
            errorMessage: document.getElementById('errorMessage'),
            retryBtn: document.getElementById('retryBtn')
        };
        
        this.statItems = document.querySelectorAll('.stat-item');
        this.currentStatIndex = 0;
        this.onComplete = null;
        
        this.setupEventListeners();
    }

    async loadAppMetadata() {
        try {
            if (window.electronAPI && window.electronAPI.getAppMetadata) {
                const metadata = await window.electronAPI.getAppMetadata();
                console.log('Splash screen app metadata:', metadata);
                
                if (metadata && metadata.success && metadata.data) {
                    const { name, version, slogan } = metadata.data;
                    
                    // Update the app name, slogan, and version in the splash screen
                    const nameElement = document.getElementById('app-name');
                    const sloganElement = document.getElementById('app-slogan');
                    const versionElement = document.getElementById('app-version');
                    
                    if (nameElement) nameElement.textContent = name;
                    if (sloganElement) sloganElement.textContent = slogan;
                    if (versionElement) versionElement.textContent = `${name} v${version}`;
                    
                    // Also update the page title
                    document.title = `${name} - Loading`;
                    
                    console.log(`Splash screen metadata loaded: ${name} v${version} - ${slogan}`);
                }
            } else {
                console.warn('electronAPI.getAppMetadata not available in splash screen');
            }
        } catch (error) {
            console.error('Failed to load app metadata in splash screen:', error);
        }
    }
    
    setupEventListeners() {
        if (this.elements.retryBtn) {
            this.elements.retryBtn.addEventListener('click', () => {
                this.retryCurrentStage();
            });
        }
    }

    async start(onComplete) {
        console.log('Splash screen starting...');
        this.onComplete = onComplete;
        this.progress = 0;
        this.currentStatIndex = 0;
        
        // Load app metadata first
        await this.loadAppMetadata();
        
        this.updateUI();
        
        // Add a global timeout as fallback
        setTimeout(() => {
            console.log('Global timeout reached, forcing navigation to main...');
            this.forceNavigateToMain();
        }, 45000); // 45 seconds total timeout
        
        try {
            await this.runProgressStages();
        } catch (error) {
            console.error('Splash screen error:', error);
            this.showError('Unexpected error occurred', error.message);
        }
    }

    async runProgressStages() {
        const stages = [
            { id: 'internet_check', description: 'Checking Internet Connection...', progress: 20 },
            { id: 'backend_start', description: 'Starting Backend Server...', progress: 40 },
            { id: 'backend_auth', description: 'Authenticating with Server...', progress: 60 },
            { id: 'database_check', description: 'Checking Database Connection...', progress: 80 },
            { id: 'data_initialization', description: 'Initializing Data...', progress: 90 },
            { id: 'processing_data', description: 'Processing Data...', progress: 95 },
            { id: 'final_check', description: 'Performing Final Checks...', progress: 98 },
            { id: 'ready', description: 'Ready to Go!', progress: 100 }
        ];
        
        // Add a timeout to prevent hanging
        const timeout = setTimeout(() => {
            console.log('Splash screen timeout reached, forcing completion...');
            this.completeSplash();
        }, 30000); // 30 seconds timeout
        
        for (let i = 0; i < stages.length; i++) {
            if (this.isPaused) {
                return; // Stop execution if paused
            }
            
            const stage = stages[i];
            this.currentStage = stage;
            
            // Skip processing_data stage if not needed
            if (stage.id === 'processing_data' && !this.needsProcessing) {
                console.log('Skipping processing_data stage - not needed');
                continue;
            }
            
            try {
                await this.updateStageUI(stage);
                await this.executeStage(stage);
                await this.delay(stage.duration || 1500);
            } catch (error) {
                await this.handleStageError(stage, error);
                return; // Stop execution on error
            }
        }
        
        // All stages completed successfully
        console.log('All stages completed, calling completeSplash...');
        clearTimeout(timeout); // Clear the timeout
        await this.completeSplash();
    }

    async executeStage(stage) {
        switch (stage.id) {
            case 'internet_check':
                return await this.checkInternetConnection();
            case 'backend_start':
                return await this.startBackendServer();
            case 'backend_auth':
                return await this.authenticateWithServer();
            case 'database_check':
                return await this.checkDatabaseConnection();
            case 'data_initialization':
                return await this.initializeData();
            case 'processing_data':
                return await this.processData();
            case 'final_check':
                return await this.performFinalCheck();
            case 'ready':
                return true;
            default:
                throw new Error(`Unknown stage: ${stage.id}`);
        }
    }

    async checkInternetConnection() {
        try {
            await this.apiService.testInternetConnection();
            return true;
        } catch (error) {
            throw new Error('No internet connection available');
        }
    }

    async startBackendServer() {
        try {
            await this.apiService.healthCheck();
            return true;
        } catch (error) {
            throw new Error('Backend server is not running or not accessible');
        }
    }

    async authenticateWithServer() {
        try {
            await this.apiService.authenticate();
            return true;
        } catch (error) {
            throw new Error('Failed to authenticate with server');
        }
    }

    async checkDatabaseConnection() {
        try {
            const response = await this.apiService.getDatabaseStatus();
            if (!response.success || response.data.status !== "connected") {
                throw new Error('Database is not connected');
            }
            return true;
        } catch (error) {
            throw new Error('Database connection failed');
        }
    }

    async initializeData() {
        try {
            // Check if database has existing data
            const countResponse = await this.apiService.getRomsCount();
            if (countResponse.success && countResponse.data.count > 0) {
                this.isFirstRun = false;
                this.needsProcessing = false; // No processing needed for existing data
                // Update the current stat to show existing data found
                this.updateStatText('Existing data found. Skipping initialization.');
                await this.delay(2000);
                return true;
            }
            
            // No existing data, start direct scraping and processing
            this.isFirstRun = true;
            this.updateStatText('First run detected. Initializing ROM database...');
            await this.delay(1000);
            
            return await this.startScrapingProcess();
        } catch (error) {
            throw new Error('Failed to initialize data');
        }
    }

    async startScrapingProcess() {
        try {
            // Show single "Downloading ROMs Data" state
            this.updateStatText('Downloading ROMs Data...');
            await this.delay(1000);
            
            // Start direct scraping and processing
            const scrapingResponse = await this.apiService.startScraping();
            
            if (scrapingResponse && scrapingResponse.success && scrapingResponse.data) {
                const { total_roms, new_roms, platforms } = scrapingResponse.data;
                const sourcesCount = platforms ? platforms.length : 0;
                
                // Check if at least one source was successful and entries were found
                if (sourcesCount > 0 && total_roms > 0) {
                    // Success case - show "ROMs Data Loaded"
                    this.updateStatText('ROMs Data Loaded');
                    await this.delay(2000);
                    
                    // If this is first run and we have new ROMs to process, trigger processing stage
                    if (this.isFirstRun && new_roms > 0) {
                        this.needsProcessing = true;
                        this.totalRomsToProcess = new_roms;
                    }
                    
                    return true;
                } else {
                    // No sources successful or 0 entries found - show error
                    throw new Error('No ROM data found. Please check your internet connection and try again.');
                }
            } else {
                // Fallback to old method if response format is different
                const sources = SPLASH_CONFIG.scraping.sources;
                for (let i = 0; i < sources.length; i++) {
                    this.updateStatText(`Downloading ROMs Data... (${i + 1}/${sources.length})`);
                    await this.delay(1000); // Simulate scraping time
                }
                
                // Get final results and check if successful
                const countResponse = await this.apiService.getRomsCount();
                const romsCount = countResponse.data.count;
                
                if (romsCount > 0) {
                    // Success case - show "ROMs Data Loaded"
                    this.updateStatText('ROMs Data Loaded');
                    await this.delay(2000);
                    
                    // If this is first run, trigger processing stage
                    if (this.isFirstRun) {
                        this.needsProcessing = true;
                        this.totalRomsToProcess = romsCount;
                    }
                    
                    return true;
                } else {
                    // No entries found - show error
                    throw new Error('No ROM data found. Please check your internet connection and try again.');
                }
            }
        } catch (error) {
            // Only throw error if it's our custom error or if scraping completely failed
            if (error.message.includes('No ROM data found')) {
                throw error;
            } else {
                throw new Error('Failed to download ROM data. Please check your internet connection and try again.');
            }
        }
    }

    async processData() {
        try {
            // Only process if this is first run and we have data to process
            if (!this.needsProcessing || !this.totalRomsToProcess) {
                this.updateStatText('Processing Data...');
                await this.delay(1000);
                return true;
            }
            
            // Add processing data class for loading effect
            const currentStatItem = this.statItems[this.currentStatIndex];
            if (currentStatItem) {
                currentStatItem.classList.add('processing-data');
            }
            
            // Show processing with progress
            this.updateStatText('Processing Data...');
            await this.delay(1000);
            
            // For direct processing, the actual processing happens during scraping
            // So we just need to show progress and verify completion
            const processingTime = Math.min(Math.max(this.totalRomsToProcess * 5, 2000), 8000); // Faster for direct processing
            const steps = Math.ceil(processingTime / 500); // Update every 500ms
            
            for (let i = 1; i <= steps; i++) {
                const progress = Math.round((i / steps) * 100);
                this.updateStatText(`Processing Data... ${progress}%`);
                await this.delay(500);
            }
            
            // Verify data was actually processed by checking database count
            try {
                const countResponse = await this.apiService.getRomsCount();
                if (countResponse.success && countResponse.data.count > 0) {
                    this.updateStatText(`Processing Complete - ${countResponse.data.count} ROMs Ready`);
                } else {
                    this.updateStatText('Processing Complete');
                }
            } catch (error) {
                this.updateStatText('Processing Complete');
            }
            
            await this.delay(1000);
            
            // Remove processing class
            if (currentStatItem) {
                currentStatItem.classList.remove('processing-data');
            }
            
            return true;
        } catch (error) {
            throw new Error('Failed to process data');
        }
    }

    async performFinalCheck() {
        // Perform any final verification
        await this.delay(500);
        return true;
    }

    async handleStageError(stage, error) {
        console.error(`Stage ${stage.id} failed:`, error);
        this.isPaused = true;
        this.showError(stage.description, error.message);
    }

    async retryCurrentStage() {
        this.isPaused = false;
        this.hideError();
        
        if (this.currentStage) {
            try {
                await this.executeStage(this.currentStage);
                await this.delay(this.currentStage.duration || 1500);
                // Continue with next stages
                await this.runProgressStages();
            } catch (error) {
                await this.handleStageError(this.currentStage, error);
            }
        }
    }

    updateStageUI(stage) {
        this.progress = stage.progress;
        this.currentStatIndex++;
        this.updateStats();
        this.updateUI();
    }

    updateStats() {
        this.statItems.forEach((item, index) => {
            item.classList.remove('past', 'recent-past', 'current', 'next', 'future', 'hidden', 'welcome');
            
            // Special handling for the final state (index 7)
            if (index === 7) {
                if (this.currentStatIndex === 7) {
                    // When final state becomes current, immediately show as welcome
                    item.classList.add('welcome');
                } else if (this.currentStatIndex > 7) {
                    // After final state, keep it as welcome (for move-up animation)
                    item.classList.add('welcome');
                } else {
                    // Before final state, keep it hidden
                    item.classList.add('hidden');
                }
            } else if (index === 6 && this.currentStatIndex === 7) {
                // When final state becomes current, hide the second last state
                item.classList.add('hidden');
            } else if (index < this.currentStatIndex - 1) {
                item.classList.add('past');
            } else if (index === this.currentStatIndex - 1) {
                item.classList.add('recent-past');
            } else if (index === this.currentStatIndex) {
                item.classList.add('current');
            } else if (index === this.currentStatIndex + 1) {
                item.classList.add('next');
            } else if (index === this.currentStatIndex + 2) {
                item.classList.add('future');
            } else {
                item.classList.add('hidden');
            }
        });
    }

    updateStatText(text) {
        const currentItem = this.statItems[this.currentStatIndex];
        if (currentItem) {
            currentItem.textContent = text;
        }
    }

    showError(title, message) {
        if (this.elements.errorContainer && this.elements.errorMessage) {
            this.elements.errorMessage.textContent = `${title}: ${message}`;
            this.elements.errorContainer.style.display = 'block';
        }
    }

    hideError() {
        if (this.elements.errorContainer) {
            this.elements.errorContainer.style.display = 'none';
        }
    }

    async completeSplash() {
        console.log('Starting splash completion...');
        // Show ready state immediately without fade
        this.currentStatIndex = 7;
        this.updateStats();
        
        // Start loading bar collapse immediately
        setTimeout(() => {
            if (this.elements.loadingBarWrapper) {
                this.elements.loadingBarWrapper.classList.add('collapse');
            }
        }, 100);
        
        // Move welcome message up just before loading bar disappears (around 2.2s into collapse animation)
        setTimeout(() => {
            const welcomeItem = this.statItems[7];
            if (welcomeItem) {
                welcomeItem.classList.add('move-up');
            }
        }, 2300);
        
        // Wait for animations to complete
        console.log('Waiting for animations to complete...');
        await this.delay(4000);
        
        // Fade out splash screen
        console.log('Fading out splash screen...');
        document.body.style.opacity = '0';
        document.body.style.transition = 'opacity 0.5s ease';
        
        await this.delay(500);
        
        // Navigate to main page via callback
        console.log('Calling onComplete callback...');
        if (this.onComplete) {
            await this.onComplete();
        } else {
            console.log('No onComplete callback, using fallback navigation...');
            this.forceNavigateToMain();
        }
    }

    updateUI() {
        if (this.elements.loadingBar) {
            this.elements.loadingBar.style.width = `${this.progress}%`;
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    forceNavigateToMain() {
        console.log('Force navigating to main page...');
        if (window.electronAPI && window.electronAPI.navigateToMain) {
            window.electronAPI.navigateToMain().catch(error => {
                console.error('Force navigation failed:', error);
                window.location.href = 'main.html';
            });
        } else {
            window.location.href = 'main.html';
        }
    }
}

// Initialize splash screen when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, initializing splash screen...');
    const splashScreen = new SplashScreen();
    
    // Start the splash screen with navigation callback
    splashScreen.start(async () => {
        console.log('Splash screen complete! Navigating to main page...');
        try {
            if (window.electronAPI && window.electronAPI.navigateToMain) {
                await window.electronAPI.navigateToMain();
                console.log('Navigation to main page successful');
            } else {
                console.log('Electron API not available, using window.location...');
                window.location.href = 'main.html';
            }
        } catch (error) {
            console.error('Navigation failed:', error);
            // Fallback to window.location
            window.location.href = 'main.html';
        }
    });
});

// Add entrance animations
document.addEventListener('DOMContentLoaded', () => {
    const elements = document.querySelectorAll('.logo-container, .tagline, .platforms-grid, .loading-section');
    
    elements.forEach((element, index) => {
        element.style.opacity = '0';
        element.style.transform = 'translateY(20px)';
        element.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        
        setTimeout(() => {
            element.style.opacity = '1';
            element.style.transform = 'translateY(0)';
        }, index * 200);
    });
    
    // Add hover effects to platform cards
    const platformCards = document.querySelectorAll('.platform-card');
    platformCards.forEach(card => {
        card.addEventListener('mouseenter', () => {
            card.style.transform = 'translateY(-2px)';
            card.style.transition = 'transform 0.2s ease';
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'translateY(0)';
        });
    });
});

// Handle keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        console.log('Splash screen skipped');
        if (window.electronAPI && window.electronAPI.navigateToMain) {
            window.electronAPI.navigateToMain();
        } else {
            window.location.href = 'main.html';
        }
    }
    
    // Test navigation with 'M' key
    if (e.key === 'm' || e.key === 'M') {
        console.log('Manual navigation test triggered');
        if (window.electronAPI && window.electronAPI.navigateToMain) {
            console.log('Testing Electron API navigation...');
            window.electronAPI.navigateToMain().then(() => {
                console.log('Manual navigation successful');
            }).catch(error => {
                console.error('Manual navigation failed:', error);
            });
        } else {
            console.log('Testing window.location navigation...');
            window.location.href = 'main.html';
        }
    }
    
    // Force reload with Ctrl+Shift+R
    if (e.key === 'R' && e.ctrlKey && e.shiftKey) {
        console.log('Force reload triggered from splash screen');
        // Show a brief notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #161b22;
            border: 1px solid #58a6ff;
            border-radius: 8px;
            padding: 1rem;
            color: #f0f6fc;
            z-index: 1000;
            opacity: 0;
            transform: translateY(-20px);
            transition: opacity 0.3s ease, transform 0.3s ease;
            max-width: 300px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        `;
        notification.textContent = 'Force reloading application...';
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateY(0)';
        }, 10);
        
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-20px)';
            setTimeout(() => {
                if (document.body.contains(notification)) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, 2000);
        
        if (window.electronAPI && window.electronAPI.forceReload) {
            window.electronAPI.forceReload();
        }
    }
});
