const { app, BrowserWindow, ipcMain, dialog, globalShortcut } = require('electron');
const path = require('path');
const axios = require('axios');
const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow;
let backendProcess = null;
let userSettings = null;

// Function to load user settings from backend
async function loadUserSettings() {
  try {
    const response = await axios.get('http://localhost:8000/api/settings/user');
    if (response.data && response.data.success) {
      userSettings = response.data.data;
      return userSettings;
    }
  } catch (error) {
    console.warn('Could not load user settings, using defaults:', error.message);
    // Return default settings if backend is not available
    userSettings = {
      theme: 'dark',
      splash_theme: 'dark',
      view_preference: 'grid',
      download_path: path.join(app.getPath('downloads'), 'ROMs'),
      language: 'en',
      notification_duration: 5000
    };
    return userSettings;
  }
}

function createWindow() {
  // Read package.json for dynamic title
  let appTitle = 'ROM Downloader';
  try {
    const packagePath = path.join(__dirname, '..', 'package.json');
    const packageData = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    appTitle = packageData.name || 'ROM Downloader';
  } catch (error) {
    console.error('Error reading package.json for title:', error);
  }
  


  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 850,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'assets', 'icon.svg'),
    title: appTitle,
    show: false, // Don't show until ready
    center: true,
    resizable: true,
    minimizable: true,
    maximizable: true
  });

  // Start with splash screen
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));

  // Apply user theme to splash screen once it's loaded
  mainWindow.webContents.once('dom-ready', async () => {
    if (userSettings && userSettings.theme) {
      try {
        // Wait a bit for the DOM to be fully ready
        setTimeout(async () => {
          console.log('Initial window creation - userSettings:', userSettings);
          if (userSettings && userSettings.splash_theme) {
            console.log('Initial window creation - applying splash theme:', userSettings.splash_theme);
            await mainWindow.webContents.executeJavaScript(`
              if (window.applySplashThemeFromMain) {
                // Apply the user's splash theme setting
                window.applySplashThemeFromMain('${userSettings.splash_theme}');
              } else if (window.switchSplashTheme) {
                // Fallback to switchSplashTheme
                window.switchSplashTheme('${userSettings.splash_theme}');
              } else if (window.switchTheme) {
                // Fallback: map main theme to splash theme
                const isLightTheme = '${userSettings.theme}'.includes('light') || '${userSettings.theme}' === 'light';
                const splashTheme = isLightTheme ? 'light' : 'dark';
                window.switchTheme('${userSettings.theme}');
              } else {
                console.warn('switchTheme function not available');
              }
            `);
          } else {
            console.log('Initial window creation - no splash theme found in userSettings');
          }
        }, 100);
      } catch (error) {
        console.warn('Could not apply splash theme to splash screen:', error);
      }
    }
  });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  // Register Ctrl+Shift+R for force reload
  globalShortcut.register('CommandOrControl+Shift+R', () => {
    console.log('Force reload triggered');
    forceReloadApp();
  });
}

// Force reload function - only reloads the frontend, keeps backend running
async function forceReloadApp() {
  console.log('Force reloading frontend...');
  
  // Refetch latest settings from backend
  try {
    await loadUserSettings();
    console.log('Settings refreshed:', userSettings);
  } catch (error) {
    console.warn('Could not refresh settings:', error);
  }
  
  // Reload the main window to splash screen
  if (mainWindow) {
    console.log('Reloading main window to splash screen...');
    mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));
    
    // Apply user splash theme to splash screen once it's loaded
    mainWindow.webContents.once('dom-ready', async () => {
      console.log('Splash screen DOM ready, userSettings:', userSettings);
      if (userSettings && userSettings.splash_theme) {
        console.log('Applying splash theme from main process:', userSettings.splash_theme);
        try {
          // Wait a bit for the DOM to be fully ready
          setTimeout(async () => {
            await mainWindow.webContents.executeJavaScript(`
              if (window.applySplashThemeFromMain) {
                // Apply the user's splash theme setting
                window.applySplashThemeFromMain('${userSettings.splash_theme}');
              } else if (window.switchSplashTheme) {
                // Fallback to switchSplashTheme
                window.switchSplashTheme('${userSettings.splash_theme}');
              } else if (window.switchTheme) {
                // Fallback: map main theme to splash theme
                const isLightTheme = '${userSettings.theme}'.includes('light') || '${userSettings.theme}' === 'light';
                const splashTheme = isLightTheme ? 'light' : 'dark';
                window.switchTheme('${userSettings.theme}');
              } else {
                console.warn('switchTheme function not available');
              }
            `);
          }, 100);
        } catch (error) {
          console.warn('Could not apply splash theme to splash screen after force reload:', error);
        }
      } else {
        console.log('No splash theme found in userSettings:', userSettings);
      }
    });
  }
  
  // Note: Backend is kept running for better performance
  console.log('Backend server kept running for faster reload');
}

// Full reload function - restarts both frontend and backend (for debugging)
function forceReloadAppWithBackend() {
  console.log('Force reloading entire application (frontend + backend)...');
  
  // Kill backend process if running
  if (backendProcess) {
    console.log('Stopping backend process...');
    backendProcess.kill();
    backendProcess = null;
  }
  
  // Reload the main window to splash screen
  if (mainWindow) {
    console.log('Reloading main window to splash screen...');
    mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));
  }
  
  // Restart backend server
  setTimeout(() => {
    console.log('Restarting backend server...');
    startBackendServer();
  }, 1000);
}


app.whenReady().then(async () => {
  // Start backend server first
  startBackendServer();
  
  // Wait a moment for backend to start, then load settings
  setTimeout(async () => {
    try {
      await loadUserSettings();
      console.log('User settings loaded:', userSettings);
    } catch (error) {
      console.warn('Could not load user settings, using defaults:', error);
    }
    
    // Create window after settings are loaded
    createWindow();
  }, 2000); // Give backend time to start
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  if (backendProcess) {
    backendProcess.kill();
  }
});

// Backend server management
function startBackendServer() {
  const backendPath = path.join(__dirname, '..', 'backend');
  const pythonPath = process.platform === 'win32' ? 'python' : 'python3';
  
  backendProcess = spawn(pythonPath, ['-m', 'uvicorn', 'main:app', '--host', '0.0.0.0', '--port', '8000'], {
    cwd: backendPath,
    stdio: 'pipe'
  });

  backendProcess.stdout.on('data', (data) => {
    console.log('Backend stdout:', data.toString());
  });

  backendProcess.stderr.on('data', (data) => {
    console.log('Backend stderr:', data.toString());
  });

  backendProcess.on('close', (code) => {
    console.log('Backend process exited with code:', code);
  });

  backendProcess.on('error', (error) => {
    console.error('Backend process error:', error);
  });
}

function stopBackendServer() {
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
}

// IPC handlers for communication with renderer process
ipcMain.handle('select-download-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select Download Directory'
  });
  
  if (!result.canceled) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('api-request', async (event, { method, endpoint, data }) => {
  try {
    const response = await axios({
      method,
      url: `http://localhost:8000${endpoint}`,
      data,
      timeout: 30000
    });
    return { success: true, data: response.data };
  } catch (error) {
    return { 
      success: false, 
      error: error.response?.data?.detail || error.message 
    };
  }
});

// Navigation handlers
ipcMain.handle('navigate-to-main', async () => {
  console.log('Navigation to main requested');
  const mainPath = path.join(__dirname, 'renderer', 'main.html');
  console.log('Loading main file from:', mainPath);
  
  // Check if file exists
  const fs = require('fs');
  if (!fs.existsSync(mainPath)) {
    console.error('Main.html file does not exist at:', mainPath);
    throw new Error('Main.html file not found');
  }
  
  try {
    mainWindow.loadFile(mainPath);
    console.log('Navigation to main completed');
    
    // Apply user theme to main application once it's loaded
    mainWindow.webContents.once('dom-ready', async () => {
      if (userSettings && userSettings.theme) {
        try {
          // Wait a bit for the DOM to be fully ready
          setTimeout(async () => {
            await mainWindow.webContents.executeJavaScript(`
              if (window.switchTheme) {
                window.switchTheme('${userSettings.theme}');
              } else {
                console.warn('switchTheme function not available in main application');
              }
            `);
          }, 100);
        } catch (error) {
          console.warn('Could not apply theme to main application:', error);
        }
      }
    });
  } catch (error) {
    console.error('Navigation to main failed:', error);
    throw error;
  }
});

ipcMain.handle('navigate-to-splash', () => {
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));
});



// Backend management handlers
ipcMain.handle('restart-backend', () => {
  console.log('Backend restart requested via IPC');
  stopBackendServer();
  setTimeout(() => {
    startBackendServer();
  }, 1000);
  return { success: true };
});

// Full app restart (including backend) - for debugging purposes
ipcMain.handle('restart-full-app', () => {
  console.log('Full app restart requested via IPC');
  forceReloadAppWithBackend();
  return { success: true };
});

ipcMain.handle('check-backend-status', async () => {
  try {
    const response = await axios.get('http://localhost:8000/health', { timeout: 5000 });
    return { success: true, status: response.status };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Get app metadata from package.json
ipcMain.handle('get-app-metadata', () => {
  try {
    const packagePath = path.join(__dirname, '..', 'package.json');
    const packageData = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    
    return {
      success: true,
      data: {
        name: packageData.name || 'ROM Downloader',
        version: packageData.version || '1.0.0',
        slogan: packageData.slogan || 'Unlock the Classics',
        description: packageData.description || 'A ROM downloader for multiple platforms'
      }
    };
  } catch (error) {
    console.error('Error reading package.json:', error);
    return {
      success: false,
      error: error.message,
      data: {
        name: 'ROM Downloader',
        version: '1.0.0',
        slogan: 'Unlock the Classics',
        description: 'A ROM downloader for multiple platforms'
      }
    };
  }
});

// Force reload handler
ipcMain.handle('force-reload', () => {
  console.log('Force reload requested via IPC');
  forceReloadApp();
  return { success: true };
});

// Get user settings handler
ipcMain.handle('get-user-settings', async () => {
  try {
    if (!userSettings) {
      await loadUserSettings();
    }
    return { success: true, data: userSettings };
  } catch (error) {
    console.error('Error getting user settings:', error);
    return { success: false, error: error.message };
  }
});

// Update user settings handler
ipcMain.handle('update-user-settings', async (event, settings) => {
  try {
    // Update local settings
    userSettings = { ...userSettings, ...settings };
    
    // Send update to backend
    const response = await axios.put('http://localhost:8000/api/settings/user', settings);
    
    if (response.data && response.data.success) {
      console.log('User settings updated successfully:', settings);
      return { success: true, data: response.data.data };
    } else {
      throw new Error('Backend update failed');
    }
  } catch (error) {
    console.error('Error updating user settings:', error);
    return { success: false, error: error.message };
  }
});

// Refresh user settings handler
ipcMain.handle('refresh-user-settings', async () => {
  try {
    await loadUserSettings();
    console.log('Settings refreshed via IPC:', userSettings);
    
    // Apply updated theme to current window if theme changed
    if (userSettings && userSettings.theme && mainWindow) {
      try {
        await mainWindow.webContents.executeJavaScript(`
          if (window.switchTheme) {
            window.switchTheme('${userSettings.theme}');
            console.log('Theme updated in current window: ${userSettings.theme}');
          } else {
            console.warn('switchTheme function not available in current window');
          }
        `);
      } catch (error) {
        console.warn('Could not apply updated theme to current window:', error);
      }
    }
    
    return { success: true, data: userSettings };
  } catch (error) {
    console.error('Error refreshing user settings:', error);
    return { success: false, error: error.message };
  }
});

// Download progress handler
ipcMain.handle('download-progress', (event, data) => {
  if (mainWindow) {
    mainWindow.webContents.send('download-progress', data);
  }
});
