// Splash Screen JavaScript with Dynamic Loading Bar and Stats System
import { SPLASH_CONFIG } from './splash-config.js';
import { NotificationSystem } from './notification-system.js';
import { ApiService } from './api-service.js';

class SplashScreen {
    constructor() {
        this.progress = 0;
        this.currentStage = 0;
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
            progressBar: document.getElementById('progressBar'),
            loadingText: document.getElementById('loadingText')
        };
        
        // 4 stages with logical groupings of original 8 stages
        this.stages = [
            { 
                id: 'stage1', 
                text: 'Checking Internet Connection...', 
                progress: 25, 
                duration: 2000, 
                func: this.connectStage.bind(this),
                substages: [
                    'Checking Internet Connection...',
                    'Starting Backend Server...',
                    'Authenticating with Server...'
                ]
            },
            { 
                id: 'stage2', 
                text: 'Setting up database connection...', 
                progress: 50, 
                duration: 1500, 
                func: this.setupStage.bind(this),
                substages: [
                    'Checking Database Connection...'
                ]
            },
            { 
                id: 'stage3', 
                text: 'Loading and processing data...', 
                progress: 75, 
                duration: 3000, 
                func: this.loadStage.bind(this),
                substages: [
                    'Initializing Data...',
                    'Processing Data...'
                ]
            },
            { 
                id: 'stage4', 
                text: 'Ready to Go!', 
                progress: 100, 
                duration: 1000, 
                func: this.readyStage.bind(this),
                substages: [
                    'Performing Final Checks...',
                    'Ready to Go!'
                ]
            }
        ];
        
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
                    
                    // Update the app name and slogan in the splash screen
                    const nameElement = document.querySelector('.app-name');
                    const sloganElement = document.querySelector('.tagline');
                    
                    if (nameElement) nameElement.textContent = name;
                    if (sloganElement) sloganElement.textContent = slogan;
                    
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
        // Add any event listeners if needed
    }

    async start(onComplete) {
        console.log('Splash screen starting...');
        this.onComplete = onComplete;
        this.progress = 0;
        this.currentStage = 0;
        this.hasCriticalError = false;
        this.globalTimeoutId = null;
        
        // Load app metadata first
        await this.loadAppMetadata();
        
        this.updateUI();
        
        // Add a global timeout as fallback
        this.globalTimeoutId = setTimeout(() => {
            if (!this.hasCriticalError) {
                console.log('Global timeout reached, forcing navigation to main...');
                this.forceNavigateToMain();
            }
        }, 45000);
        
        try {
            await this.runProgressStages();
        } catch (error) {
            console.error('Splash screen error:', error);
            this.hasCriticalError = true;
            
            if (this.globalTimeoutId) {
                clearTimeout(this.globalTimeoutId);
                this.globalTimeoutId = null;
            }
            
            this.showError('Unexpected error occurred', error.message);
        }
    }

    async runProgressStages() {
        // Start the loading sequence after a delay
        setTimeout(() => {
            this.updateStage();
        }, 1000);
    }

    async updateStage() {
        if (this.currentStage < this.stages.length) {
            const stage = this.stages[this.currentStage];
            
            // Update UI first
            this.updateStageUI(stage);
            
            try {
                // Execute the stage function
                await stage.func();
                
                // Mark current stage as completed
                const stageElement = document.getElementById(stage.id);
                if (stageElement) {
                    stageElement.classList.remove('active');
                    stageElement.classList.add('completed');
                }
                
                this.currentStage++;
                
                // Continue to next stage
                setTimeout(() => {
                    this.updateStage();
                }, stage.duration);
                
            } catch (error) {
                console.error(`Stage ${stage.id} failed:`, error);
                this.hasCriticalError = true;
                this.showError(stage.text, error.message);
            }
        } else {
            // All stages completed
            setTimeout(() => {
                this.completeSplash();
            }, 500);
        }
    }

    updateStageUI(stage) {
        // Mark current stage as active
        const stageElement = document.getElementById(stage.id);
        if (stageElement) {
            stageElement.classList.add('active');
        }
        
        // Update progress bar and text
        if (this.elements.progressBar) {
            this.elements.progressBar.style.width = stage.progress + '%';
        }
        if (this.elements.loadingText) {
            this.elements.loadingText.textContent = stage.text;
        }
        
        // Mark previous stages as completed
        if (this.currentStage > 0) {
            const prevStage = document.getElementById(this.stages[this.currentStage - 1].id);
            if (prevStage) {
                prevStage.classList.remove('active');
                prevStage.classList.add('completed');
            }
        }
    }

    // Stage 1: Connect (Internet, Backend, Auth)
    async connectStage() {
        // Show substages with timing
        for (let i = 0; i < this.stages[0].substages.length; i++) {
            const substage = this.stages[0].substages[i];
            if (this.elements.loadingText) {
                this.elements.loadingText.textContent = substage;
            }
            
            // Execute the corresponding function
            switch (i) {
                case 0: // Internet check
                    await this.checkInternetConnection();
                    break;
                case 1: // Backend check
                    await this.startBackendServer();
                    break;
                case 2: // Auth check
                    await this.authenticateWithServer();
                    break;
            }
            
            // Small delay between substages
            if (i < this.stages[0].substages.length - 1) {
                await this.delay(500);
            }
        }
    }

    // Stage 2: Setup (Database)
    async setupStage() {
        await this.checkDatabaseConnection();
    }

    // Stage 3: Load (Data initialization and processing)
    async loadStage() {
        // Show substages with timing
        for (let i = 0; i < this.stages[2].substages.length; i++) {
            const substage = this.stages[2].substages[i];
            if (this.elements.loadingText) {
                this.elements.loadingText.textContent = substage;
            }
            
            // Execute the corresponding function
            switch (i) {
                case 0: // Data initialization
                    await this.initializeData();
                    break;
                case 1: // Data processing
                    await this.processData();
                    break;
            }
            
            // Small delay between substages
            if (i < this.stages[2].substages.length - 1) {
                await this.delay(500);
            }
        }
    }

    // Stage 4: Ready (Final checks and completion)
    async readyStage() {
        await this.performFinalCheck();
        if (this.elements.loadingText) {
            this.elements.loadingText.textContent = 'Ready to Go!';
        }
    }

    // Original RetroVault stage functions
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
                this.needsProcessing = false;
                return true;
            }
            
            // No existing data, start direct scraping and processing
            this.isFirstRun = true;
            
            return await this.startScrapingProcess();
        } catch (error) {
            try {
                const countResponse = await this.apiService.getRomsCount();
                if (countResponse.success && countResponse.data.count > 0) {
                    return true;
                }
            } catch (countError) {
                // Count check failed, continue with error handling
            }
            
            throw new Error('Failed to initialize data');
        }
    }

    async startScrapingProcess() {
        try {
            const scrapingResponse = await this.apiService.startScraping();
            
            if (scrapingResponse && scrapingResponse.success && scrapingResponse.data) {
                const { total_roms, new_roms, platforms } = scrapingResponse.data;
                
                if (total_roms > 0 || new_roms > 0) {
                    if (this.isFirstRun && new_roms > 0) {
                        this.needsProcessing = true;
                        this.totalRomsToProcess = new_roms;
                    }
                    return true;
                } else {
                    throw new Error('Failed to initialize data');
                }
            } else {
                // Fallback to old method
                const sources = SPLASH_CONFIG.scraping.sources;
                for (let i = 0; i < sources.length; i++) {
                    await this.delay(1000);
                }
                
                const countResponse = await this.apiService.getRomsCount();
                const romsCount = countResponse.data.count;
                
                if (romsCount > 0) {
                    if (this.isFirstRun) {
                        this.needsProcessing = true;
                        this.totalRomsToProcess = romsCount;
                    }
                    return true;
                } else {
                    throw new Error('Failed to initialize data');
                }
            }
        } catch (error) {
            // Check if we have any ROMs in the database
            try {
                const countResponse = await this.apiService.getRomsCount();
                if (countResponse.success && countResponse.data.count > 0) {
                    return true;
                }
            } catch (countError) {
                // If we can't even check the count, it might be a network issue
            }
            
            if (error.message.includes('Backend not accessible') || 
                error.message.includes('No internet connection') ||
                error.message.includes('fetch') ||
                error.message.includes('Network error:')) {
                throw new Error('Network error: Unable to connect to ROM sources');
            } else {
                throw new Error('Failed to initialize data');
            }
        }
    }

    async processData() {
        try {
            if (!this.needsProcessing || !this.totalRomsToProcess) {
                await this.delay(1000);
                return true;
            }
            
            const processingTime = Math.min(Math.max(this.totalRomsToProcess * 5, 2000), 8000);
            const steps = Math.ceil(processingTime / 500);
            
            for (let i = 1; i <= steps; i++) {
                const progress = Math.round((i / steps) * 100);
                if (this.elements.loadingText) {
                    this.elements.loadingText.textContent = `Processing Data... ${progress}%`;
                }
                await this.delay(500);
            }
            
            try {
                const countResponse = await this.apiService.getRomsCount();
                if (countResponse.success && countResponse.data.count > 0) {
                    if (this.elements.loadingText) {
                        this.elements.loadingText.textContent = `Processing Complete - ${countResponse.data.count} ROMs Ready`;
                    }
                } else {
                    if (this.elements.loadingText) {
                        this.elements.loadingText.textContent = 'Processing Complete';
                    }
                }
            } catch (error) {
                if (this.elements.loadingText) {
                    this.elements.loadingText.textContent = 'Processing Complete';
                }
            }
            
            await this.delay(1000);
            return true;
        } catch (error) {
            throw new Error('Failed to process data');
        }
    }

    async performFinalCheck() {
        await this.delay(500);
        return true;
    }

    async completeSplash() {
        console.log('Starting splash completion...');
        
        // Fade out splash screen
        document.body.style.transition = 'opacity 0.5s ease-out';
        document.body.style.opacity = '0';
        
        setTimeout(() => {
            // Navigate to main page via callback
            if (this.onComplete) {
                this.onComplete();
            } else {
                this.forceNavigateToMain();
            }
        }, 500);
    }

    showError(title, message) {
        console.error(`${title}: ${message}`);
        // For now, just log the error. You can add error display UI later if needed
    }

    updateUI() {
        if (this.elements.progressBar) {
            this.elements.progressBar.style.width = `${this.progress}%`;
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    cancelAllTimeouts() {
        if (this.globalTimeoutId) {
            clearTimeout(this.globalTimeoutId);
            this.globalTimeoutId = null;
        }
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
    
    // Make splash screen instance globally accessible
    window.splashScreenInstance = splashScreen;
    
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
            window.location.href = 'main.html';
        }
    });
});

// Handle keyboard shortcuts
document.addEventListener('keydown', (e) => {
    const splashScreen = window.splashScreenInstance;
    
    if (e.key === 'Escape') {
        if (!splashScreen || !splashScreen.hasCriticalError) {
            console.log('Splash screen skipped');
            if (splashScreen) {
                splashScreen.cancelAllTimeouts();
            }
            if (window.electronAPI && window.electronAPI.navigateToMain) {
                window.electronAPI.navigateToMain();
            } else {
                window.location.href = 'main.html';
            }
        }
    }
    
    if (e.key === 'm' || e.key === 'M') {
        if (!splashScreen || !splashScreen.hasCriticalError) {
            console.log('Manual navigation test triggered');
            if (splashScreen) {
                splashScreen.cancelAllTimeouts();
            }
            if (window.electronAPI && window.electronAPI.navigateToMain) {
                window.electronAPI.navigateToMain();
            } else {
                window.location.href = 'main.html';
            }
        }
    }
    
    if (e.key === 'R' && e.ctrlKey && e.shiftKey) {
        console.log('Force reload triggered from splash screen');
        if (window.electronAPI && window.electronAPI.forceReload) {
            window.electronAPI.forceReload();
        }
    }
});
