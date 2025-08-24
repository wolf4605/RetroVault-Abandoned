import { useCallback } from 'react';

export const useTheme = () => {
  const changeTheme = useCallback((theme: string) => {
    try {
      // Update localStorage
      localStorage.setItem('theme', theme);
      
      // Dispatch custom event for theme change
      window.dispatchEvent(new CustomEvent('themeChanged', { detail: theme }));
      
      // Apply theme to document
      const root = document.documentElement;
      root.setAttribute('data-theme', theme);
      
      // Update backend settings
      if (window.apiService) {
        window.apiService.updateUserSettings({ theme });
      }
      
      console.log('Theme changed to:', theme);
    } catch (error) {
      console.error('Error changing theme:', error);
    }
  }, []);

  return {
    changeTheme
  };
};
