// Splash Screen Configuration - Modular and easily editable
export const SPLASH_CONFIG = {
    // Progress stages configuration
    stages: {
        internet_check: {
            id: 'internet_check',
            title: 'Checking Internet Connection',
            description: 'Verifying network connectivity...',
            duration: 1000,
            progress: 20
        },
        backend_start: {
            id: 'backend_start',
            title: 'Starting Backend Server',
            description: 'Initializing backend services...',
            duration: 2000,
            progress: 40
        },
        backend_auth: {
            id: 'backend_auth',
            title: 'Authenticating with Server',
            description: 'Establishing secure connection...',
            duration: 1000,
            progress: 60
        },
        database_check: {
            id: 'database_check',
            title: 'Checking Database Connection',
            description: 'Verifying database connectivity...',
            duration: 1000,
            progress: 80
        },
        data_initialization: {
            id: 'data_initialization',
            title: 'Initializing Data',
            description: 'Setting up application data...',
            duration: 3000,
            progress: 90
        },
        roms_data_loading: {
            id: 'roms_data_loading',
            title: 'Downloading ROMs Data',
            description: 'Downloading and processing ROM data from sources...',
            duration: 5000,
            progress: 95
        },
        roms_data_loaded: {
            id: 'roms_data_loaded',
            title: 'ROMs Data Loaded',
            description: 'ROM data successfully downloaded and processed.',
            duration: 2000,
            progress: 95
        },
        processing_data: {
            id: 'processing_data',
            title: 'Processing Data',
            description: 'Adding ROM data to database...',
            duration: 10000,
            progress: 98
        },
        final_check: {
            id: 'final_check',
            title: 'Final Verification',
            description: 'Performing final checks...',
            duration: 500,
            progress: 100
        },
        ready: {
            id: 'ready',
            title: 'Ready to Go!',
            description: 'All systems are ready. Welcome to RetroVault!',
            duration: 1000,
            progress: 100
        }
    },

    // Notification messages
    notifications: {
        internet_check: {
            type: 'info',
            title: 'Checking Internet Connection',
            message: 'Verifying network connectivity...',
            action: null,
            actionType: null
        },
        backend_start: {
            type: 'info',
            title: 'Starting Backend Server',
            message: 'Initializing backend services...',
            action: null,
            actionType: null
        },
        backend_auth: {
            type: 'info',
            title: 'Authenticating with Server',
            message: 'Establishing secure connection...',
            action: null,
            actionType: null
        },
        database_check: {
            type: 'info',
            title: 'Checking Database Connection',
            message: 'Verifying database connectivity...',
            action: null,
            actionType: null
        },
        data_initialization: {
            type: 'info',
            title: 'Initializing Data',
            message: 'Setting up application data...',
            action: null,
            actionType: null
        },
        roms_data_loading: {
            type: 'info',
            title: 'Downloading ROMs Data',
            message: 'Downloading and processing ROM data from sources...',
            action: null,
            actionType: null
        },
        roms_data_loaded: {
            type: 'success',
            title: 'ROMs Data Loaded',
            message: 'ROM data successfully downloaded and processed.',
            action: null,
            actionType: null
        },
        processing_data: {
            type: 'info',
            title: 'Processing Data',
            message: 'Adding ROM data to database...',
            action: null,
            actionType: null
        },
        roms_data_error: {
            type: 'error',
            title: 'ROM Data Download Failed',
            message: 'Failed to download ROM data. Please check your internet connection and try again.',
            action: 'Retry',
            actionType: 'retry'
        },
        existing_data: {
            type: 'info',
            title: 'Existing Data Found',
            message: 'ROM database already contains data. Skipping initialization.',
            action: null,
            actionType: null
        },
        processing_error: {
            type: 'error',
            title: 'Data Processing Failed',
            message: 'Failed to process ROM data. Please try again.',
            action: 'Retry',
            actionType: 'retry'
        },
        final_check: {
            type: 'info',
            title: 'Final Verification',
            message: 'Performing final system checks...',
            action: null,
            actionType: null
        },
        ready: {
            type: 'success',
            title: 'Ready to Go!',
            message: 'All systems are ready. Welcome to RetroVault!',
            action: null,
            actionType: null
        }
    },

    // Scraping configuration
    scraping: {
        sources: [
            { name: 'Myrient GBA', url: 'https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Game%20Boy%20Advance/' },
            { name: 'Myrient NDS', url: 'https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%20DS%20(Decrypted)/' },
            { name: 'Myrient 3DS', url: 'https://myrient.erista.me/files/No-Intro/Nintendo%20-%20Nintendo%203DS%20(Decrypted)/' },
            { name: 'Myrient PSP', url: 'https://myrient.erista.me/files/No-Intro/Sony%20-%20PlayStation%20Portable/' }
        ],
        timeout: 30000, // 30 seconds per source
        retryAttempts: 3
    },

    // API endpoints
    api: {
        baseUrl: 'http://localhost:8000',
        endpoints: {
            health: '/health',
            auth: '/auth',
            database: '/database/status',
            scraping: '/scraping/start',
            scrapingStatus: '/scraping/status',
            romsCount: '/roms/count'
        }
    },

    // Timing configuration
    timing: {
        notificationDuration: 5000, // 5 seconds
        retryDelay: 2000, // 2 seconds
        transitionDelay: 500, // 0.5 seconds
        stageDelay: 300 // 0.3 seconds between stages
    }
};
