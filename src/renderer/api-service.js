// API Service for backend communication
export class ApiService {
    constructor(baseUrl = 'http://localhost:8000') {
        this.baseUrl = baseUrl;
        this.timeout = 10000; // 10 seconds for regular requests
        this.scrapingTimeout = 300000; // 5 minutes for scraping operations
    }

    async request(endpoint, options = {}, customTimeout = null) {
        const url = `${this.baseUrl}${endpoint}`;
        const timeout = customTimeout || this.timeout;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            timeout: timeout,
            ...options
        };

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), timeout);
            
            const response = await fetch(url, {
                ...config,
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            // Check if response is JSON
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            } else {
                // If not JSON, return a structured response
                const text = await response.text();
                console.warn('Non-JSON response received:', text.substring(0, 100));
                return {
                    success: false,
                    error: 'Invalid response format',
                    data: null
                };
            }
        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('Request timeout');
            }
            if (error.name === 'TypeError' && error.message.includes('JSON')) {
                console.error('JSON parsing error:', error);
                return {
                    success: false,
                    error: 'Invalid JSON response',
                    data: null
                };
            }
            throw error;
        }
    }

    // Health check
    async healthCheck() {
        try {
            const response = await this.request('/health');

            
            // The health endpoint returns {status, timestamp, version, service}
            // We need to convert it to our expected format
            if (response && response.status === 'healthy') {
                return {
                    success: true,
                    data: response,
                    message: 'Backend is healthy'
                };
            } else {
                return {
                    success: false,
                    error: 'Backend health check failed',
                    data: response
                };
            }
        } catch (error) {
            console.error('Health check failed:', error);
            return {
                success: false,
                error: 'Backend not accessible',
                data: null
            };
        }
    }

    // Authentication
    async authenticate() {
        return this.request('/auth');
    }

    // Database status
    async getDatabaseStatus() {
        return this.request('/database/status');
    }

    // ROM count
    async getRomsCount() {
        return this.request('/roms/count');
    }

    // Get ROMs with pagination and filters
    async getRoms(params = {}) {
        const queryParams = new URLSearchParams();
        Object.keys(params).forEach(key => {
            if (params[key] !== undefined && params[key] !== null) {
                queryParams.append(key, params[key]);
            }
        });
        
        const endpoint = `/api/roms/?${queryParams.toString()}`;
        return this.request(endpoint);
    }

    // Start scraping
    async startScraping() {
        try {
            // Call the new endpoint that automatically scrapes all configured sources
            // Use a longer timeout for scraping operations
            const response = await this.request('/api/roms/scrape/all', {
                method: 'POST'
            }, this.scrapingTimeout);
            return response;
        } catch (error) {
            throw error;
        }
    }

    // Get scraping status
    async getScrapingStatus() {
        return this.request('/scraping/status');
    }

    // Test internet connection
    async testInternetConnection() {
        try {
            const response = await fetch('https://httpbin.org/get', {
                method: 'GET',
                mode: 'no-cors',
                cache: 'no-cache'
            });
            return true;
        } catch (error) {
            throw new Error('No internet connection');
        }
    }

    // Settings API methods
    async getUserSettings() {
        return this.request('/api/settings/user');
    }

    async updateUserSettings(settings) {
        return this.request('/api/settings/user', {
            method: 'POST',
            body: JSON.stringify(settings)
        });
    }

    async resetUserSettings() {
        return this.request('/api/settings/reset', {
            method: 'POST'
        });
    }

    // Database rebuild
    async rebuildDatabase() {
        try {
            const response = await this.request('/api/roms/scrape/all', {
                method: 'POST'
            }, this.scrapingTimeout);
            return response;
        } catch (error) {
            throw error;
        }
    }

    // Get downloaded files
    async getDownloadedFiles() {
        return this.request('/api/downloaded-files');
    }

    // Delete downloaded file
    async deleteDownloadedFile(filePath) {
        return this.request('/api/delete-downloaded-file', {
            method: 'POST',
            body: JSON.stringify({ file_path: filePath })
        });
    }
}
