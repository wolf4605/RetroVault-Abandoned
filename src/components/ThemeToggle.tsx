import React, { useState, useEffect } from 'react';
import { useTheme } from '../hooks/useTheme';
import { apiService } from '../services/api';
import { applyTheme } from '../lib/themes';
import { Sun, Moon, Palette } from 'lucide-react';
import { toast } from 'sonner';

interface ThemeToggleProps {
  className?: string;
}

const themes = [
  { id: 'system', name: 'System (Auto)', icon: Palette, type: 'system', group: 'System' },
  { id: 'light', name: 'Light (Default)', icon: Sun, type: 'light', group: 'Default' },
  { id: 'dark', name: 'Dark (Default)', icon: Moon, type: 'dark', group: 'Default' },
  { id: 'dracula-light', name: 'Dracula Light', icon: Sun, type: 'light', group: 'Dracula' },
  { id: 'dracula-dark', name: 'Dracula Dark', icon: Moon, type: 'dark', group: 'Dracula' },
  { id: 'blue-light', name: 'Blue Light', icon: Sun, type: 'light', group: 'Blue' },
  { id: 'blue-dark', name: 'Blue Dark', icon: Moon, type: 'dark', group: 'Blue' },
  { id: 'green-light', name: 'Green Light', icon: Sun, type: 'light', group: 'Green' },
  { id: 'green-dark', name: 'Green Dark', icon: Moon, type: 'dark', group: 'Green' },
  { id: 'purple-light', name: 'Purple Light', icon: Sun, type: 'light', group: 'Purple' },
  { id: 'purple-dark', name: 'Purple Dark', icon: Moon, type: 'dark', group: 'Purple' },
  { id: 'orange-light', name: 'Orange Light', icon: Sun, type: 'light', group: 'Orange' },
  { id: 'orange-dark', name: 'Orange Dark', icon: Moon, type: 'dark', group: 'Orange' },
];

export function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const [currentTheme, setCurrentTheme] = useState('system');
  const [isOpen, setIsOpen] = useState(false);
  const { changeTheme } = useTheme();

  // Load current theme from localStorage and backend
  useEffect(() => {
    const loadCurrentTheme = async () => {
      try {
        // First try to get from backend
        const backendSettings = await apiService.getUserSettings();
        if (backendSettings?.theme) {
          setCurrentTheme(backendSettings.theme);
        } else {
          // Fallback to localStorage
          const savedTheme = localStorage.getItem('theme') || 'system';
          setCurrentTheme(savedTheme);
        }
      } catch (error) {
        // Fallback to localStorage if backend fails
        const savedTheme = localStorage.getItem('theme') || 'system';
        setCurrentTheme(savedTheme);
      }
    };

    loadCurrentTheme();
  }, []);

  // Listen for theme changes from settings component
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'theme') {
        setCurrentTheme(e.newValue || 'system');
      }
    };

    const handleThemeChange = (event: Event) => {
      const customEvent = event as CustomEvent;
      const newTheme = customEvent.detail || localStorage.getItem('theme') || 'system';
      setCurrentTheme(newTheme);
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('themeChanged', handleThemeChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('themeChanged', handleThemeChange);
    };
  }, []);

  const handleThemeChange = async (themeId: string) => {
    try {
      console.log('Changing theme to:', themeId);
      
      // Apply theme immediately
      applyTheme(themeId);
      
      // Update local state
      setCurrentTheme(themeId);
      setIsOpen(false);

      // Save to backend immediately - only update the theme field
      const result = await apiService.updateUserSettings({ theme: themeId });
      
      if (result.success) {
        console.log('Theme saved to backend successfully');
        // Dispatch custom event to notify other components
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: themeId }));
      } else {
        console.error('Failed to save theme to backend:', result.message);
        toast.error('Failed to save theme to settings');
      }
    } catch (error) {
      console.error('Error saving theme:', error);
      toast.error('Failed to save theme to settings');
    }
  };

  const currentThemeData = themes.find(theme => theme.id === currentTheme) || themes[0];
  const CurrentIcon = currentThemeData.icon;

  return (
    <div className={`relative ${className}`}>
      {/* Theme trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-center p-2 rounded-xl bg-card border border-border shadow-lg hover:bg-accent transition-all duration-300 hover:shadow-xl h-10 w-10"
        title={`Current theme: ${currentThemeData.name}`}
      >
        <CurrentIcon className="h-4 w-4" />
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <div className="absolute top-12 right-0 w-56 max-h-96 overflow-y-auto bg-card border border-border shadow-xl rounded-lg z-50">
          {['System', 'Default', 'Dracula', 'Blue', 'Green', 'Purple', 'Orange'].map(group => (
            <div key={group} className="pb-2">
              <div className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider border-b border-border/50">
                {group}
              </div>
              {themes.filter(t => t.group === group).map(theme => {
                const IconComponent = theme.icon;
                return (
                  <div
                    key={theme.id}
                    onClick={() => handleThemeChange(theme.id)}
                    className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-accent/50 transition-colors duration-200 ${
                      currentTheme === theme.id ? 'bg-accent/30' : ''
                    }`}
                  >
                    <IconComponent className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{theme.name}</span>
                    {currentTheme === theme.id && (
                      <div className="ml-auto w-2 h-2 rounded-full bg-primary"></div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}