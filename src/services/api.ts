// API Service for communicating with the backend
class ApiService {
  private baseUrl: string = 'http://localhost:8000';

  constructor(baseUrl?: string) {
    if (baseUrl) {
      this.baseUrl = baseUrl;
    }
  }

  private async request(endpoint: string, options: RequestInit = {}): Promise<any> {
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Settings methods
  async getUserSettings(): Promise<any> {
    try {
      const response = await this.request('/api/settings/user');
      return response.data;
    } catch (error) {
      console.error('Failed to get user settings:', error);
      return null;
    }
  }

  async updateUserSettings(settings: any): Promise<any> {
    try {
      const response = await this.request('/api/settings/user', {
        method: 'POST',
        body: JSON.stringify(settings),
      });
      return response;
    } catch (error) {
      console.error('Failed to update user settings:', error);
      return { success: false, error: error.message };
    }
  }

  async resetUserSettings(): Promise<any> {
    try {
      const response = await this.request('/api/settings/reset', {
        method: 'POST',
      });
      return response;
    } catch (error) {
      console.error('Failed to reset user settings:', error);
      return { success: false, error: error.message };
    }
  }

  // Health check
  async healthCheck(): Promise<any> {
    try {
      const response = await this.request('/health');
      return response;
    } catch (error) {
      console.error('Health check failed:', error);
      return { success: false, error: error.message };
    }
  }
}

// Export singleton instance
export const apiService = new ApiService();
