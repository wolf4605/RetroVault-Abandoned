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
        if (window.electronAPI) {
            // Electron API is available
        }
        
        this.elements = {
            // Premium splash screen elements
            progressRing: document.querySelector('.progress-ring-fill'),
            percentage: document.getElementById('percentage'),
            loadingText: document.getElementById('loadingText'),
            
            // Legacy splash screen elements
            progressBar: document.getElementById('progressBar'),
            loadingTextLegacy: document.getElementById('loadingTextLegacy'),
            stage1: document.getElementById('stage1'),
            stage2: document.getElementById('stage2'),
            stage3: document.getElementById('stage3'),
            stage4: document.getElementById('stage4')
        };
        
        // Original RetroVault legacy stage messages
        this.stages = [
            { 
                id: 'stage1', 
                text: 'Checking Internet Connection...', 
                progress: 25, 
                duration: 2000, 
                func: this.connectStage.bind(this),
                substages: [
                    'Checking Internet Connection...',
                    'Verifying network stability...',
                    'Testing connection speed...'
                ]
            },
            { 
                id: 'stage2', 
                text: 'Starting Backend Server...', 
                progress: 50, 
                duration: 1500, 
                func: this.setupStage.bind(this),
                substages: [
                    'Starting Backend Server...'
                ]
            },
            { 
                id: 'stage3', 
                text: 'Loading ROM Database...', 
                progress: 75, 
                duration: 3000, 
                func: this.loadStage.bind(this),
                substages: [
                    'Loading ROM Database...',
                    'Processing ROM metadata...'
                ]
            },
            { 
                id: 'stage4', 
                text: 'Ready to Go!', 
                progress: 100, 
                duration: 1000, 
                func: this.readyStage.bind(this),
                substages: [
                    'Finalizing setup...',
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
                
                if (metadata && metadata.success && metadata.data) {
                    const { name, version, slogan } = metadata.data;
                    
                    // Update the app name and slogan in the splash screen
                    const nameElement = document.querySelector('.app-name');
                    const sloganElement = document.querySelector('.tagline');
                    
                    if (nameElement) nameElement.textContent = name;
                    if (sloganElement) sloganElement.textContent = slogan;
                    
                    // Also update the page title
                    document.title = `${name} - Loading`;
                    

                }
            } else {
                console.warn('electronAPI.getAppMetadata not available in splash screen');
            }
        } catch (error) {
            console.error('Failed to load app metadata in splash screen:', error);
        }
    }
    
    async loadAndApplySplashTheme() {
        try {
            // Try to get settings from electronAPI first (most reliable during splash)
            let settings = null;
            
            if (window.electronAPI && window.electronAPI.getUserSettings) {
                try {
                    const settingsResponse = await window.electronAPI.getUserSettings();
                    if (settingsResponse && settingsResponse.success && settingsResponse.data) {
                        settings = settingsResponse.data;
                    }
                } catch (error) {
                    console.warn('Could not load settings from electronAPI:', error);
                }
            }
            
            // Fallback to SettingsService if electronAPI failed
            if (!settings && window.settingsService) {
                try {
                    settings = await window.settingsService.getSettings();
                } catch (error) {
                    console.warn('Could not load settings from SettingsService:', error);
                }
            }
            
            if (settings && settings.splash_theme) {
                // Apply the splash theme
                const splashTheme = settings.splash_theme;
                this.applySplashTheme(splashTheme);
            } else {
                // No splash theme found in settings, using default premium splash screen
                this.applySplashTheme('dark'); // Default to premium dark
            }
        } catch (error) {
            console.warn('Could not load user settings for splash theme:', error);
            // Fall back to premium splash screen
            this.applySplashTheme('dark');
        }
    }
    
    applySplashTheme(splashTheme) {
        try {
            const splashStylesheet = document.getElementById('splash-stylesheet');
            if (!splashStylesheet) {
                console.warn('Splash stylesheet element not found');
                return;
            }
            
            let cssFile = '';
            if (splashTheme === 'light') {
                cssFile = `css/splash-premium-light.css?v=${Date.now()}`;
            } else if (splashTheme === 'dark') {
                cssFile = `css/splash-premium.css?v=${Date.now()}`;
            } else if (splashTheme === 'legacy-light') {
                cssFile = `css/splash-light.css?v=${Date.now()}`;
            } else if (splashTheme === 'legacy-dark') {
                cssFile = `css/splash-dark.css?v=${Date.now()}`;
            } else {
                // Default to premium dark
                cssFile = `css/splash-premium.css?v=${Date.now()}`;
            }
            
            splashStylesheet.href = cssFile;
            console.log('Splash theme applied:', splashTheme);
        } catch (error) {
            console.error('Error applying splash theme:', error);
        }
    }
    
    setupEventListeners() {
        // Add any event listeners if needed
    }

    async start(onComplete) {

        this.onComplete = onComplete;
        this.progress = 0;
        this.currentStage = 0;
        this.hasCriticalError = false;
        this.globalTimeoutId = null;
        
        // Load app metadata first
        await this.loadAppMetadata();
        
        // Load and apply splash theme using SettingsService
        await this.loadAndApplySplashTheme();
        
        this.updateUI();
        
        // Add a global timeout as fallback
        this.globalTimeoutId = setTimeout(() => {
            if (!this.hasCriticalError) {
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
            
            // Initialize the stage UI with starting progress
            const startProgress = this.currentStage === 0 ? 0 : this.stages[this.currentStage - 1].progress;
            this.updateStageUI(stage, startProgress);
            
            try {
                // Execute the stage function (which will handle its own progress updates)
                await stage.func();
                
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

    updateStageUI(stage, progressPercent = null) {
        // Calculate the actual progress percentage
        let actualProgress = progressPercent !== null ? progressPercent : stage.progress;
        
        // Update progress ring and percentage (Premium splash screen)
        if (this.elements.progressRing) {
            // Use the exact same value as CSS stroke-dasharray: 226
            const circumference = 226;
            const offset = circumference - (actualProgress / 100) * circumference;
            this.elements.progressRing.style.strokeDashoffset = offset;
        }
        
        if (this.elements.percentage) {
            this.elements.percentage.textContent = `${Math.round(actualProgress)}%`;
        }
        
        if (this.elements.loadingText) {
            this.elements.loadingText.textContent = stage.text;
        }
        
        // Update progress bar (Legacy splash screen)
        if (this.elements.progressBar) {
            this.elements.progressBar.style.width = actualProgress + '%';
        }
        
        if (this.elements.loadingTextLegacy) {
            this.elements.loadingTextLegacy.textContent = stage.text;
        }
        
        // Update stage indicators (Legacy splash screen)
        if (this.elements.stage1 && this.elements.stage2 && this.elements.stage3 && this.elements.stage4) {
            // Mark current stage as active
            const stageElement = this.elements[`stage${this.currentStage + 1}`];
            if (stageElement) {
                stageElement.classList.add('active');
            }
            
            // Mark previous stages as completed
            if (this.currentStage > 0) {
                const prevStage = this.elements[`stage${this.currentStage}`];
                if (prevStage) {
                    prevStage.classList.remove('active');
                    prevStage.classList.add('completed');
                }
            }
        }
    }

    // Helper method to update progress smoothly within a stage
    updateProgressSmoothly(startProgress, endProgress, duration = 1000) {
        return new Promise((resolve) => {
            const startTime = Date.now();
            const progressDiff = endProgress - startProgress;
            
            const updateProgress = () => {
                const elapsed = Date.now() - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const currentProgress = startProgress + (progressDiff * progress);
                
                const currentStage = this.stages[this.currentStage];
                this.updateStageUI(currentStage, currentProgress);
                
                if (progress < 1) {
                    requestAnimationFrame(updateProgress);
                } else {
                    resolve();
                }
            };
            
            requestAnimationFrame(updateProgress);
        });
    }

    // Stage 1: Connect (Internet, Backend, Auth)
    async connectStage() {
        const startProgress = 0;
        const endProgress = 25;
        const substageCount = this.stages[0].substages.length;
        const progressPerSubstage = (endProgress - startProgress) / substageCount;
        
        // Show substages with timing and smooth progress
        for (let i = 0; i < substageCount; i++) {
            const substage = this.stages[0].substages[i];
            const substageStartProgress = startProgress + (i * progressPerSubstage);
            const substageEndProgress = startProgress + ((i + 1) * progressPerSubstage);
            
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
            
            // Smooth progress update for this substage
            await this.updateProgressSmoothly(substageStartProgress, substageEndProgress, 800);
            
            // Small delay between substages
            if (i < substageCount - 1) {
                await this.delay(300);
            }
        }
    }

    // Stage 2: Setup (Database)
    async setupStage() {
        const startProgress = 25;
        const endProgress = 50;
        
        // Smooth progress from 25% to 50%
        await this.updateProgressSmoothly(startProgress, endProgress, 1000);
        
        await this.checkDatabaseConnection();
    }

    // Stage 3: Load (Data initialization and processing)
    async loadStage() {
        const startProgress = 50;
        const endProgress = 75;
        const substageCount = this.stages[2].substages.length;
        const progressPerSubstage = (endProgress - startProgress) / substageCount;
        
        // Show substages with timing and smooth progress
        for (let i = 0; i < substageCount; i++) {
            const substage = this.stages[2].substages[i];
            const substageStartProgress = startProgress + (i * progressPerSubstage);
            const substageEndProgress = startProgress + ((i + 1) * progressPerSubstage);
            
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
            
            // Smooth progress update for this substage
            await this.updateProgressSmoothly(substageStartProgress, substageEndProgress, 1000);
            
            // Small delay between substages
            if (i < substageCount - 1) {
                await this.delay(300);
            }
        }
    }

    // Stage 4: Ready (Final checks and completion)
    async readyStage() {
        const startProgress = 75;
        const endProgress = 100;
        
        // Smooth progress from 75% to 100%
        await this.updateProgressSmoothly(startProgress, endProgress, 800);
        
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
                    this.elements.loadingText.textContent = `Synchronizing reality layers... ${progress}%`;
                }
                await this.delay(500);
            }
            
            try {
                const countResponse = await this.apiService.getRomsCount();
                if (countResponse.success && countResponse.data.count > 0) {
                    if (this.elements.loadingText) {
                        this.elements.loadingText.textContent = `Synchronization Complete - ${countResponse.data.count} ROMs Ready`;
                    }
                } else {
                    if (this.elements.loadingText) {
                        this.elements.loadingText.textContent = 'Synchronization Complete';
                    }
                }
            } catch (error) {
                if (this.elements.loadingText) {
                    this.elements.loadingText.textContent = 'Synchronization Complete';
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
        // Initialize progress ring (Premium splash screen)
        if (this.elements.progressRing) {
            const circumference = 2 * Math.PI * 36; // r=36
            this.elements.progressRing.style.strokeDasharray = circumference;
            this.elements.progressRing.style.strokeDashoffset = circumference;
        }
        
        if (this.elements.percentage) {
            this.elements.percentage.textContent = '0%';
        }
        
        // Initialize progress bar (Legacy splash screen)
        if (this.elements.progressBar) {
            this.elements.progressBar.style.width = '0%';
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
    
    const splashScreen = new SplashScreen();
    
    // Make splash screen instance globally accessible
    window.splashScreenInstance = splashScreen;
    
    // Start the splash screen with navigation callback
    splashScreen.start(async () => {

        try {
            if (window.electronAPI && window.electronAPI.navigateToMain) {
                await window.electronAPI.navigateToMain();
                // Navigation to main page successful
            } else {
                // Electron API not available, using window.location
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
        
        if (window.electronAPI && window.electronAPI.forceReload) {
            window.electronAPI.forceReload();
        }
    }
});
