const { app, BrowserWindow, ipcMain, dialog, globalShortcut } = require('electron');
const path = require('path');
const axios = require('axios');
const { spawn } = require('child_process');
const fs = require('fs');

// Import aria2.js with error handling
let Aria2;
try {
  Aria2 = require('aria2');
  
} catch (error) {
  console.error('Failed to load aria2.js library:', error);
  Aria2 = null;
}

let mainWindow;
let backendProcess = null;
let processes = new Map(); // Global processes map for aria2c
let aria2Process = null; // aria2 background process
let aria2Client = null; // aria2.js client
let downloadThreads = 16; // Default thread count
let aria2Restarting = false; // Flag to track aria2 restart state

// Utility function to get the appropriate download path
function getDownloadPath() {
  // If the backend is packaged, use the user data directory
  const backendExePath = path.join(process.resourcesPath, 'bin', 'backend.exe');
  if (require('fs').existsSync(backendExePath)) {
    const userDataDir = app.getPath('userData');
    return path.join(userDataDir, 'downloads');
  }
  
  // Otherwise, use the default downloads directory
  return path.join(app.getPath('downloads'), 'ROMs');
}

// Settings are now handled by the renderer process

// Function to pre-load settings before splash screen
async function preloadSettings() {
  try {
    console.log('Pre-loading settings before splash screen...');
    const response = await axios.get('http://localhost:8000/api/settings/user');
    if (response.data && response.data.success) {
      console.log('Settings pre-loaded successfully');
      return response.data.data;
    } else {
      console.warn('Failed to pre-load settings, using defaults');
      return null;
    }
  } catch (error) {
    console.warn('Could not pre-load settings, using defaults:', error.message);
    return null;
  }
}

// Function to load user settings from backend (now handled by renderer process)
async function loadUserSettings(forceRefresh = false) {
  // Settings are now handled by the renderer process through SettingsService
  // This function is kept for backward compatibility but delegates to renderer
  return null;
}

// Function to invalidate settings cache (now handled by renderer process)
function invalidateSettingsCache() {
  // Settings cache invalidation is now handled by the renderer process
  console.log('Settings cache invalidation delegated to renderer process');
}

function createWindow(preloadedSettings = null) {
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
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: appTitle,
    show: false, // Don't show until ready
    center: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: false,
    frame: false
  });

  // Start with splash screen
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));

  // Pass preloaded settings to renderer process
  mainWindow.webContents.once('dom-ready', async () => {
    console.log('Splash screen DOM ready, passing preloaded settings to renderer process');
    
    if (preloadedSettings) {
      try {
        await mainWindow.webContents.executeJavaScript(`
          // Initialize SettingsService with preloaded settings
          if (window.settingsService) {
            window.settingsService.initializeWithSettings(${JSON.stringify(preloadedSettings)});
            console.log('SettingsService initialized with preloaded settings');
          } else {
            console.warn('SettingsService not available in renderer process');
          }
        `);
      } catch (error) {
        console.warn('Could not pass preloaded settings to renderer:', error);
      }
    }
  });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Handle window state changes
  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-state-changed', true);
    }
  });

  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-state-changed', false);
    }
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

// Force reload function - reloads the frontend and restarts aria2 service
async function forceReloadApp() {
  console.log('Force reloading frontend and restarting aria2 service...');
  
  // Stop aria2 service first
  console.log('Stopping aria2 service...');
  stopAria2Service();
  
  // Settings are now handled by the renderer process
  
  // Reload the main window to splash screen
  if (mainWindow) {
    console.log('Reloading main window to splash screen...');
    mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));
    
    // Theme application is now handled by the renderer process
    mainWindow.webContents.once('dom-ready', async () => {
      console.log('Splash screen DOM ready after force reload, theme will be applied by renderer process');
    });
  }
  
  // Restart aria2 service with current settings
  console.log('Restarting aria2 service...');
  try {
    await startAria2Service();
    console.log('aria2 service restarted successfully');
  } catch (error) {
    console.error('Failed to restart aria2 service:', error);
  }
  
  // Note: Backend is kept running for better performance
  console.log('Backend server kept running for faster reload');
}

// Full reload function - restarts both frontend and backend
function forceReloadAppWithBackend() {
  // Kill backend process if running
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
  
  // Reload the main window to splash screen
  if (mainWindow) {
    mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));
  }
  
  // Restart backend server
  setTimeout(() => {
    startBackendServer();
  }, 1000);
}


// Handle process termination signals
process.on('SIGINT', () => {
  console.log('Received SIGINT, cleaning up processes...');
  cleanupAllProcesses().then(() => {
    process.exit(0);
  }).catch(error => {
    console.error('Error during cleanup:', error);
    process.exit(1);
  });
});

process.on('SIGTERM', () => {
  console.log('Received SIGTERM, cleaning up processes...');
  cleanupAllProcesses().then(() => {
    process.exit(0);
  }).catch(error => {
    console.error('Error during cleanup:', error);
    process.exit(1);
  });
});

process.on('SIGQUIT', () => {
  console.log('Received SIGQUIT, cleaning up processes...');
  cleanupAllProcesses().then(() => {
    process.exit(0);
  }).catch(error => {
    console.error('Error during cleanup:', error);
    process.exit(1);
  });
});

app.whenReady().then(async () => {
  console.log('Electron app is ready');
  
  // Start backend server first
  const backendStarted = startBackendServer();
  
  if (!backendStarted) {
    console.error('Failed to start backend server. Application may not function properly.');
    // Still create window but show error in UI
    createWindow();
    return;
  }
  
  // Wait for backend to be ready
  let backendReady = false;
  let attempts = 0;
  const maxAttempts = 30; // 30 seconds timeout
  
  const checkBackend = async () => {
    try {
      const response = await axios.get('http://localhost:8000/health', { timeout: 2000 });
      if (response.status === 200) {
        backendReady = true;
        console.log('Backend server is ready');
      }
    } catch (error) {
      attempts++;
      if (attempts >= maxAttempts) {
        console.error('Backend server failed to start within timeout period');
        createWindow();
        return;
      }
      // Retry after 1 second
      setTimeout(checkBackend, 1000);
      return;
    }
    
    if (backendReady) {
      // Pre-load settings before creating the window
      console.log('Backend ready, pre-loading settings...');
      
      // Pre-load settings
      const preloadedSettings = await preloadSettings();
      
      // Start aria2 service
      await startAria2Service();
      
      // Create window after everything is ready
      createWindow(preloadedSettings);
    }
  };
  
  // Start checking backend status
  setTimeout(checkBackend, 1000);
});

app.on('window-all-closed', () => {
  console.log('All windows closed, cleaning up processes...');
  cleanupAllProcesses().then(() => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  }).catch(error => {
    console.error('Error during cleanup:', error);
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  console.log('App quitting, cleaning up all processes...');
  cleanupAllProcesses().catch(error => {
    console.error('Error during cleanup:', error);
  });
});

// Comprehensive cleanup function for all child processes
async function cleanupAllProcesses() {
  console.log('Starting comprehensive process cleanup...');
  
  // Save aria2 session before stopping
  if (aria2Client) {
    try {
      console.log('Saving aria2 session...');
      // Try different methods to save the session
      try {
        await aria2Client.call('saveSession');
        console.log('aria2 session saved successfully using call method');
      } catch (callError) {
        console.warn('Call method failed, trying alternative:', callError.message);
        // Try using the saveSession method directly if available
        if (typeof aria2Client.saveSession === 'function') {
          await aria2Client.saveSession();
          console.log('aria2 session saved successfully using saveSession method');
        } else {
          console.warn('No saveSession method available, skipping session save');
        }
      }
    } catch (error) {
      console.warn('Failed to save aria2 session:', error);
    }
  }
  
  // Stop aria2 service
  if (aria2Process) {
    console.log('Stopping aria2 service...');
    try {
      // Try graceful shutdown first
      aria2Process.kill('SIGTERM');
      
      // Force kill after 3 seconds if still running
      setTimeout(() => {
        if (aria2Process && !aria2Process.killed) {
          console.log('Force killing aria2 process...');
          aria2Process.kill('SIGKILL');
        }
      }, 3000);
      
      aria2Process = null;
      aria2Client = null;
    } catch (error) {
      console.error('Error stopping aria2 service:', error);
    }
  }
  
  // Stop backend server
  if (backendProcess) {
    console.log('Stopping backend server...');
    try {
      // Try graceful shutdown first
      backendProcess.kill('SIGTERM');
      
      // Force kill after 3 seconds if still running
      setTimeout(() => {
        if (backendProcess && !backendProcess.killed) {
          console.log('Force killing backend process...');
          backendProcess.kill('SIGKILL');
        }
      }, 3000);
      
      backendProcess = null;
    } catch (error) {
      console.error('Error stopping backend server:', error);
    }
  }
  
  // Clean up any remaining child processes from the processes map
  if (processes && processes.size > 0) {
    console.log(`Cleaning up ${processes.size} remaining child processes...`);
    for (const [processId, childProcess] of processes) {
      try {
        if (childProcess && !childProcess.killed) {
          console.log(`Killing child process ${processId}...`);
          childProcess.kill('SIGTERM');
          
          // Force kill after 2 seconds
          setTimeout(() => {
            if (childProcess && !childProcess.killed) {
              childProcess.kill('SIGKILL');
            }
          }, 2000);
        }
      } catch (error) {
        console.error(`Error killing child process ${processId}:`, error);
      }
    }
    processes.clear();
  }
  
  console.log('Process cleanup completed');
}

// Backend server management
function startBackendServer() {
  // Use packaged backend executable if available, fallback to Python script
  const backendExePath = path.join(process.resourcesPath, 'bin', 'backend.exe');
  const localBackendExePath = path.join(__dirname, 'bin', 'backend.exe');
  const backendScriptPath = path.join(__dirname, '..', 'backend', 'backend.py');
  const pythonPath = process.platform === 'win32' ? 'python' : 'python3';
  
  let backendPath, args, options;
  
  // Get user data directory for backend
  const userDataDir = app.getPath('userData');
  const backendDataDir = path.join(userDataDir, 'backend');
  
  // Check if local executable exists first (for development)
  if (require('fs').existsSync(localBackendExePath)) {
    console.log('Using local backend executable');
    backendPath = localBackendExePath;
    args = ['--port', '8000', '--data-dir', backendDataDir];
    options = {
      stdio: 'pipe',
      env: { ...process.env }
    };
  } else if (require('fs').existsSync(backendExePath)) {
    console.log('Using packaged backend executable');
    backendPath = backendExePath;
    args = ['--port', '8000', '--data-dir', backendDataDir];
    options = {
      stdio: 'pipe',
      env: { ...process.env }
    };
  } else {
    console.log('Using Python backend script');
    
    // Check if Python is available
    try {
      require('child_process').execSync(`${pythonPath} --version`, { stdio: 'pipe' });
    } catch (error) {
      console.error('Python not found. Please ensure Python is installed and in PATH.');
      return false;
    }
    
    // Check if backend script exists
    if (!require('fs').existsSync(backendScriptPath)) {
      console.error('Backend script not found:', backendScriptPath);
      return false;
    }
    
    // Check if requirements are installed
    const backendDir = path.join(__dirname, '..', 'backend');
    const requirementsPath = path.join(backendDir, 'requirements.txt');
    if (require('fs').existsSync(requirementsPath)) {
      try {
        require('child_process').execSync(`${pythonPath} -c "import fastapi, uvicorn"`, { 
          cwd: backendDir, 
          stdio: 'pipe' 
        });
      } catch (error) {
        console.warn('Backend dependencies not installed. Installing...');
        try {
          require('child_process').execSync(`${pythonPath} -m pip install -r requirements.txt`, { 
            cwd: backendDir, 
            stdio: 'pipe' 
          });
        } catch (installError) {
          console.error('Failed to install backend dependencies:', installError.message);
          return false;
        }
      }
    }
    
    backendPath = pythonPath;
    args = [backendScriptPath, '--port', '8000'];
    options = {
      cwd: backendDir,
      stdio: 'pipe',
      env: { ...process.env, PYTHONPATH: backendDir }
    };
  }
  
  console.log('Starting backend server...');
  console.log('Backend path:', backendPath);
  console.log('Backend args:', args);
  console.log('Backend data dir:', backendDataDir);
  
  backendProcess = spawn(backendPath, args, options);

  backendProcess.stdout.on('data', (data) => {
    const output = data.toString().trim();
    if (output) {
      console.log('Backend:', output);
    }
  });

  backendProcess.stderr.on('data', (data) => {
    const output = data.toString().trim();
    if (output && !output.includes('INFO:') && !output.includes('WARNING:')) {
      console.error('Backend Error:', output);
    }
  });

  backendProcess.on('close', (code) => {
    if (code !== 0) {
      console.error('Backend process exited with code:', code);
    }
  });

  backendProcess.on('error', (error) => {
    console.error('Backend process error:', error);
  });
  
  return true;
}

function stopBackendServer() {
  if (backendProcess) {
    try {
      // Try graceful shutdown first
      backendProcess.kill('SIGTERM');
      
      // Force kill after 5 seconds if still running
      setTimeout(() => {
        if (backendProcess && !backendProcess.killed) {
          backendProcess.kill('SIGKILL');
        }
      }, 5000);
      
      backendProcess = null;
    } catch (error) {
      console.error('Error stopping backend server:', error);
    }
  }
}

// Function to restart backend server
function restartBackendServer() {
  console.log('Restarting backend server...');
  stopBackendServer();
  
  // Wait a moment before restarting
  setTimeout(() => {
    const success = startBackendServer();
    if (!success) {
      console.error('Failed to restart backend server');
    }
  }, 1000);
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

// Get default download path handler
ipcMain.handle('get-default-download-path', async () => {
  try {
    const defaultPath = path.join(app.getPath('downloads'), 'ROMs');
    
    // Ensure the directory exists
    const fs = require('fs');
    if (!fs.existsSync(defaultPath)) {
      fs.mkdirSync(defaultPath, { recursive: true });
    }
    
    return { success: true, path: defaultPath };
  } catch (error) {
    console.error('Error getting default download path:', error);
    return { success: false, error: error.message };
  }
});

// Ensure directory exists handler
ipcMain.handle('ensure-directory-exists', async (event, dirPath) => {
  try {
    const fs = require('fs');
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log('Created directory:', dirPath);
    }
    return { success: true };
  } catch (error) {
    console.error('Error ensuring directory exists:', error);
    return { success: false, error: error.message };
  }
});

// Check file exists handler
ipcMain.handle('check-file-exists', async (event, filePath) => {
  try {
    const fs = require('fs');
    const exists = fs.existsSync(filePath);
    console.log('File exists check:', filePath, '->', exists);
    return { success: true, exists: exists };
  } catch (error) {
    console.error('Error checking file exists:', error);
    return { success: false, error: error.message };
  }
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
    
    // Theme application is now handled by the renderer process
    mainWindow.webContents.once('dom-ready', async () => {
      console.log('Main application DOM ready, theme will be applied by renderer process');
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
  restartBackendServer();
  return { success: true };
});

// Full app restart (including backend) - for debugging purposes
ipcMain.handle('restart-full-app', () => {
  console.log('Full app restart requested via IPC');
  forceReloadAppWithBackend();
  return { success: true };
});

// Restart aria2 service with current settings
ipcMain.handle('restart-aria2', async () => {
  console.log('aria2 restart requested via IPC');
  
  // Set restarting flag
  aria2Restarting = true;
  
  try {
    // Save current session before restarting
    if (aria2Client) {
      try {
        console.log('Saving aria2 session before restart...');
        // Try different methods to save the session
        try {
          await aria2Client.call('saveSession');
          console.log('aria2 session saved successfully using call method');
        } catch (callError) {
          console.warn('Call method failed, trying alternative:', callError.message);
          // Try using the saveSession method directly if available
          if (typeof aria2Client.saveSession === 'function') {
            await aria2Client.saveSession();
            console.log('aria2 session saved successfully using saveSession method');
          } else {
            console.warn('No saveSession method available, skipping session save');
          }
        }
      } catch (error) {
        console.warn('Failed to save aria2 session before restart:', error);
      }
    }
    
    // Stop current aria2 service
    stopAria2Service();
    
    // Wait longer for the process to fully stop and port to be released
    console.log('Waiting for aria2 process to fully stop...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Double-check that port 6800 is available
    try {
      const net = require('net');
      const testSocket = new net.Socket();
      
      await new Promise((resolve, reject) => {
        testSocket.setTimeout(2000);
        testSocket.on('connect', () => {
          testSocket.destroy();
          reject(new Error('Port 6800 is still in use after stopping aria2'));
        });
        testSocket.on('timeout', () => {
          testSocket.destroy();
          resolve();
        });
        testSocket.on('error', () => {
          resolve(); // Port is available
        });
        testSocket.connect(6800, 'localhost');
      });
      
      console.log('Port 6800 is available after stopping aria2');
    } catch (error) {
      console.warn('Port check after stop failed:', error.message);
    }
    
    // Start aria2 service with new settings
    await startAria2Service();
    console.log('aria2 service restarted successfully');
    
    // Clear restarting flag
    aria2Restarting = false;
    
    return { success: true };
  } catch (error) {
    console.error('Failed to restart aria2 service:', error);
    
    // Clear restarting flag on error
    aria2Restarting = false;
    
    return { success: false, error: error.message };
  }
});

ipcMain.handle('check-backend-status', async () => {
  try {
    const response = await axios.get('http://localhost:8000/health', { timeout: 5000 });
    return { 
      success: true, 
      status: response.status,
      data: response.data,
      backendRunning: true
    };
  } catch (error) {
    return { 
      success: false, 
      error: error.message,
      backendRunning: false,
      backendProcess: !!backendProcess
    };
  }
});

// Get backend process info
ipcMain.handle('get-backend-info', () => {
  return {
    running: !!backendProcess,
    pid: backendProcess ? backendProcess.pid : null,
    killed: backendProcess ? backendProcess.killed : null
  };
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



// Window controls
ipcMain.handle('minimize-window', async () => {
  try {
    if (mainWindow) {
      mainWindow.minimize();
      return { success: true };
    }
    return { success: false, error: 'Main window not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('toggle-maximize', async () => {
  try {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
      // Notify renderer of state change
      mainWindow.webContents.send('window-state-changed', mainWindow.isMaximized());
      return { success: true, isMaximized: mainWindow.isMaximized() };
    }
    return { success: false, error: 'Main window not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('close-window', async () => {
  try {
    if (mainWindow) {
      mainWindow.close();
      return { success: true };
    }
    return { success: false, error: 'Main window not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Get user settings handler
ipcMain.handle('get-user-settings', async () => {
  try {
    // Fetch settings from backend
    const response = await axios.get('http://localhost:8000/api/settings/user');
    
    if (response.data && response.data.success) {
      console.log('Settings fetched successfully from backend');
      return { success: true, data: response.data.data };
    } else {
      console.error('Failed to fetch settings from backend');
      return { success: false, error: 'Backend fetch failed' };
    }
  } catch (error) {
    console.error('Error getting user settings:', error);
    return { success: false, error: error.message };
  }
});

// Update user settings handler
ipcMain.handle('update-user-settings', async (event, settings) => {
  try {
    // Send settings update to backend
    const response = await axios.post('http://localhost:8000/api/settings/user', settings);
    
    if (response.data && response.data.success) {
      console.log('Settings updated successfully in backend');
      return { success: true, data: response.data.data };
    } else {
      console.error('Failed to update settings in backend');
      return { success: false, error: 'Backend update failed' };
    }
  } catch (error) {
    console.error('Error updating user settings:', error);
    return { success: false, error: error.message };
  }
});

// Refresh user settings handler
ipcMain.handle('refresh-user-settings', async () => {
  try {
    // Fetch fresh settings from backend
    const response = await axios.get('http://localhost:8000/api/settings/user');
    
    if (response.data && response.data.success) {
      console.log('Settings refreshed successfully from backend');
      return { success: true, data: response.data.data };
    } else {
      console.error('Failed to refresh settings from backend');
      return { success: false, error: 'Backend refresh failed' };
    }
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

// Process management for aria2c
ipcMain.handle('spawn-process', async (event, command, args) => {
  try {
    const fullPath = path.isAbsolute(command) ? command : path.join(__dirname, '..', command);
    
    const childProcess = spawn(fullPath, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false
    });
    
    // Store process reference for later use
    const processId = childProcess.pid;
    processes.set(processId, childProcess);
    
    // Set up event listeners
    childProcess.stdout.on('data', (data) => {
      event.sender.send('process-data', { processId, data: data.toString() });
    });
    
    childProcess.stderr.on('data', (data) => {
      event.sender.send('process-data', { processId, data: data.toString() });
    });
    
    childProcess.on('close', (code) => {
      event.sender.send('process-close', { processId, code });
      processes.delete(processId);
    });
    
    childProcess.on('error', (error) => {
      event.sender.send('process-error', { processId, error: error.message });
      processes.delete(processId);
    });
    
    return { success: true, processId: processId };
  } catch (error) {
    console.error('Error spawning process:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('kill-process', async (event, processId) => {
  try {
    const childProcess = processes.get(processId);
    if (childProcess) {
      childProcess.kill('SIGTERM');
      processes.delete(processId);
      return { success: true };
    } else {
      // Fallback: try to kill by PID
      const { exec } = require('child_process');
      
      if (process.platform === 'win32') {
        exec(`taskkill /PID ${processId} /F`, (error) => {
          if (error) {
            console.error('Error killing process:', error);
          }
        });
      } else {
        exec(`kill -9 ${processId}`, (error) => {
          if (error) {
            console.error('Error killing process:', error);
          }
        });
      }
      
      return { success: true };
    }
  } catch (error) {
    console.error('Error killing process:', error);
    return { success: false, error: error.message };
  }
});

// aria2 Service Management


async function startAria2Service() {
  try {
    // Stop existing aria2 process if running
    if (aria2Process && !aria2Process.killed) {
      console.log('Stopping existing aria2 process...');
      stopAria2Service();
      // Wait a moment for the process to fully stop
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    // Check if aria2.js library is available
    if (!Aria2) {
      throw new Error('aria2.js library is not available');
    }
    
    // Get absolute path to aria2c.exe in bin folder
    const aria2cPath = path.join(__dirname, 'bin', 'aria2c.exe');
    
    // Check if aria2c.exe exists
    if (!fs.existsSync(aria2cPath)) {
      throw new Error(`aria2c.exe not found at: ${aria2cPath}`);
    }
    
    // Check if port 6800 is already in use
    try {
      const net = require('net');
      const testSocket = new net.Socket();
      
      await new Promise((resolve, reject) => {
        testSocket.setTimeout(1000);
        testSocket.on('connect', () => {
          testSocket.destroy();
          reject(new Error('Port 6800 is already in use by another aria2 process'));
        });
        testSocket.on('timeout', () => {
          testSocket.destroy();
          resolve();
        });
        testSocket.on('error', () => {
          resolve(); // Port is not in use
        });
        testSocket.connect(6800, 'localhost');
      });
      
      console.log('Port 6800 is available');
    } catch (error) {
      console.warn('Port check failed:', error.message);
    }
    
    // Create empty session file if it doesn't exist
    const sessionFile = path.join(app.getPath('userData'), 'aria2.session');
    if (!fs.existsSync(sessionFile)) {
      fs.writeFileSync(sessionFile, '');
    }
    
    // Get current settings from backend for aria2 configuration
    let downloadThreads = 16; // Default value
    let parallelDownloads = 2; // Default value
    let downloadPath = getDownloadPath(); // Default path
    
    try {
      const response = await axios.get('http://localhost:8000/api/settings/user');
      if (response.data && response.data.success && response.data.data) {
        const settings = response.data.data;
        downloadThreads = settings.download_threads || 16;
        parallelDownloads = settings.parallel_downloads || 2;
        
        // Use the download path from settings to ensure consistency between aria2 and backend
        downloadPath = settings.download_path || getDownloadPath();
        
        console.log(`aria2 starting with settings: threads=${downloadThreads}, parallel=${parallelDownloads}, path=${downloadPath}`);
        console.log(`Using download path from settings: ${downloadPath}`);
      }
    } catch (error) {
      console.warn('Could not fetch settings for aria2, using defaults:', error.message);
    }
    
    // Start aria2 as background process with RPC enabled
    const aria2Args = [
      '--enable-rpc',
      '--rpc-listen-all=false',  // only localhost
      '--rpc-listen-port=6800',  // default port
      '--rpc-allow-origin-all',  // allow frontend
      `--save-session=${sessionFile}`,
      `--input-file=${sessionFile}`,
      '--continue=true',         // resume downloads
      `--max-concurrent-downloads=${parallelDownloads}`,
      `--max-connection-per-server=${downloadThreads}`,
      '--save-session-interval=10',
      '--min-split-size=1M',
      `--split=${downloadThreads}`,
      '--max-tries=3',
      '--retry-wait=3',
      '--timeout=30',
      '--connect-timeout=30',
      '--no-conf',               // Don't load config file
      `--dir=${downloadPath}`
    ];
    

    
    aria2Process = spawn(aria2cPath, aria2Args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false,
      cwd: app.getPath('userData') // Set working directory to user data directory
    });
    
    console.log(`aria2 process started with PID: ${aria2Process.pid}`);
    
    aria2Process.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        console.log(`aria2c stdout: ${output}`);
      }
    });
    
    aria2Process.stderr.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        console.error(`aria2c stderr: ${output}`);
      }
    });
    
    aria2Process.on('close', (code) => {
      console.log(`aria2 process closed with code: ${code}`);
      aria2Process = null;
      aria2Client = null;
    });
    
    aria2Process.on('error', (error) => {
      console.error('aria2 process error:', error);
      aria2Process = null;
      aria2Client = null;
    });
    
    aria2Process.on('exit', (code, signal) => {
      console.log(`aria2 process exited with code: ${code}, signal: ${signal}`);
      aria2Process = null;
      aria2Client = null;
    });
    
    // Wait for aria2 to start
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Check if process is still running
    if (!aria2Process || aria2Process.killed) {
      throw new Error('aria2 process failed to start or was killed');
    }
    

    
    // Initialize aria2.js client
    console.log('Initializing aria2 client...');
    aria2Client = new Aria2({
      host: 'localhost',
      port: 6800,
      secure: false,
      secret: '',
      path: '/jsonrpc'
    });
    
    // Open websocket connection
    console.log('Opening aria2 websocket connection...');
    await aria2Client.open();
    
    // Test connection
    console.log('Testing aria2 connection...');
    const version = await aria2Client.getVersion();
    console.log(`aria2 version: ${version.version}`);
    
    // Wait a moment for aria2 to be fully ready
    console.log('Waiting for aria2 to be fully ready...');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Log aria2 startup configuration
    console.log('🚀 Aria2 started with configuration:');
    console.log(`   - Threads: ${downloadThreads}`);
    console.log(`   - Parallel downloads: 2`);
    console.log(`   - Version: ${version.version}`);
    console.log(`   - Download path: ${downloadPath}`);
    
    // Set up before-quit handler to save aria2 session
    app.on('before-quit', async (event) => {
      if (!aria2Client) return;

      event.preventDefault(); // stop Electron from quitting immediately
      try {
        // Try different methods to save the session
        try {
          await aria2Client.call('saveSession');
          console.log('aria2 session saved successfully using call method');
        } catch (callError) {
          console.warn('Call method failed, trying alternative:', callError.message);
          // Try using the saveSession method directly if available
          if (typeof aria2Client.saveSession === 'function') {
            await aria2Client.saveSession();
            console.log('aria2 session saved successfully using saveSession method');
          } else {
            console.warn('No saveSession method available, skipping session save');
          }
        }
      } catch (err) {
        console.error('⚠️ Failed to save aria2 session:', err);
      } finally {
        app.exit(); // now actually quit
      }
    });
    
  } catch (error) {
    console.error('Failed to start aria2 service:', error);
    aria2Process = null;
    aria2Client = null;
    
    // Log detailed error information
    console.error('aria2 service startup failed. This will disable download functionality.');
    console.error('Error details:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

function stopAria2Service() {
  if (aria2Process) {
    console.log('Stopping aria2 service...');
    try {
      // Try graceful shutdown first
      aria2Process.kill('SIGTERM');
      
      // Force kill after 3 seconds if still running
      setTimeout(() => {
        if (aria2Process && !aria2Process.killed) {
          console.log('Force killing aria2 process...');
          aria2Process.kill('SIGKILL');
        }
      }, 3000);
      
      aria2Process = null;
      aria2Client = null;
    } catch (error) {
      console.error('Error stopping aria2 service:', error);
    }
  }
}

// aria2 IPC handlers
ipcMain.handle('aria2-add-download', async (event, { url, filename, downloadPath }) => {
  try {
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    const options = {
      dir: downloadPath,
      out: filename,
      continue: true
    };
    
    const gid = await aria2Client.addUri([url], options);

    
    return { success: true, gid: gid };
  } catch (error) {
    console.error('Failed to add download to aria2:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-get-status', async (event, { gid }) => {
  try {
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    // Ensure gid is a string
    const gidString = String(gid);
    const status = await aria2Client.tellStatus(gidString);
    return { success: true, status: status };
  } catch (error) {
    console.error('Failed to get aria2 status:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-pause-download', async (event, { gid }) => {
  try {
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    // Ensure gid is a string
    const gidString = String(gid);
    await aria2Client.pause(gidString);

    
    return { success: true };
  } catch (error) {
    console.error('Failed to pause download:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-resume-download', async (event, { gid }) => {
  try {
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    // Ensure gid is a string
    const gidString = String(gid);
    await aria2Client.unpause(gidString);

    
    return { success: true };
  } catch (error) {
    console.error('Failed to resume download:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-remove-download', async (event, { gid }) => {
  try {
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    // Ensure gid is a string
    const gidString = String(gid);
    await aria2Client.remove(gidString);

    
    return { success: true };
  } catch (error) {
    console.error('Failed to remove download:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-remove-download-result', async (event, { gid }) => {
  try {
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    // Ensure gid is a string
    const gidString = String(gid);
    
    // Use the call method to execute aria2.removeDownloadResult command
    try {
      await aria2Client.call('aria2.removeDownloadResult', gidString);
    } catch (methodError) {
      // If that doesn't work, try the alternative method name
      try {
        await aria2Client.call('aria2.purgeDownloadResult', gidString);
      } catch (purgeError) {
        // If neither method exists, just log it and continue
    
      }
    }
    

    
    return { success: true };
  } catch (error) {
    console.error('Failed to remove download result:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-file', async (event, filePath) => {
  try {
    const fs = require('fs');
    const path = require('path');
    
    // Ensure the path is safe (within the app's download directory)
    const downloadPath = getDownloadPath();
    
    const targetPath = path.resolve(filePath);
    
    // Security check: ensure the file is within the download directory
    if (!targetPath.startsWith(downloadPath)) {
      throw new Error('Access denied: File path is outside the download directory');
    }
    

    
    // Check if file exists before attempting to delete
    if (fs.existsSync(targetPath)) {
      // For files with special characters, use Windows command directly
      if (process.platform === 'win32' && /[@#$%^&*()+=<>:"|?]/.test(targetPath)) {
    
        try {
          const { execSync } = require('child_process');
          
          // Use Windows del command with proper quoting
          execSync(`del "${targetPath}"`, { stdio: 'pipe' });
          
          // Verify the file was actually deleted
          if (!fs.existsSync(targetPath)) {

            return { success: true };
          } else {
            
            return { success: false, error: 'File still exists after deletion attempt' };
          }
        } catch (execError) {
          
          return { success: false, error: `Windows del command failed: ${execError.message}` };
        }
      } else {
        // For files without special characters, use standard Node.js method
        try {
          fs.unlinkSync(targetPath);
          return { success: true };
        } catch (deleteError) {
          
          // For .aria2 files, try to force delete after a short delay
          if (targetPath.endsWith('.aria2')) {
            try {
              // Wait a bit for aria2c to release the file
              await new Promise(resolve => setTimeout(resolve, 1000));
              fs.unlinkSync(targetPath);
              return { success: true };
            } catch (forceDeleteError) {
              return { success: false, error: `File locked by aria2c: ${deleteError.message}` };
            }
          }
          
          return { success: false, error: deleteError.message };
        }
      }
    } else {
      return { success: true }; // Not an error if file doesn't exist
    }
  } catch (error) {
    console.error('Failed to delete file:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-get-active-downloads', async () => {
  try {
    if (aria2Restarting) {
      return { success: false, error: 'aria2 service is restarting, please try again in a moment.' };
    }
    
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    const downloads = await aria2Client.tellActive();
    return { success: true, downloads: downloads };
  } catch (error) {
    console.error('Failed to get active downloads:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-get-waiting-downloads', async () => {
  try {
    if (aria2Restarting) {
      return { success: false, error: 'aria2 service is restarting, please try again in a moment.' };
    }
    
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    const downloads = await aria2Client.tellWaiting(0, 1000);
    return { success: true, downloads: downloads };
  } catch (error) {
    console.error('Failed to get waiting downloads:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('aria2-tell-status', async (event, gid) => {
  try {
    if (!aria2Client) {
      throw new Error('aria2 service is not available. Please restart the application.');
    }
    
    // Ensure gid is a string
    const gidString = String(gid);
    const result = await aria2Client.tellStatus(gidString, ['gid', 'status', 'completedLength', 'totalLength', 'files']);
    return { success: true, download: result };
  } catch (error) {
    console.error('aria2 tellStatus error:', error);
    return { success: false, error: error.message };
  }
});

// Test aria2 connection
ipcMain.handle('aria2-test-connection', async () => {
  try {
    if (!aria2Client) {
      if (!aria2Process) {
        return { success: false, error: 'aria2 service is not available' };
      } else {
        return { success: false, error: 'aria2 client not initialized' };
      }
    }
    
    const version = await aria2Client.getVersion();
    return { success: true, version: version };
  } catch (error) {
    console.error('aria2 connection test failed:', error);
    return { success: false, error: error.message };
  }
});

// Get aria2 download path
ipcMain.handle('get-aria2-download-path', async () => {
  try {
    // Get current settings from backend for aria2 configuration
    let downloadPath = getDownloadPath(); // Default path
    
    try {
      const response = await axios.get('http://localhost:8000/api/settings/user');
      if (response.data && response.data.success && response.data.data) {
        const settings = response.data.data;
        downloadPath = settings.download_path || getDownloadPath();
      }
    } catch (error) {
      console.warn('Could not fetch settings for aria2 download path, using default:', error.message);
    }
    
    return { success: true, path: downloadPath };
  } catch (error) {
    console.error('Failed to get aria2 download path:', error);
    return { success: false, error: error.message };
  }
});

// Get backend download directory
ipcMain.handle('get-backend-download-dir', async () => {
  try {
    // Get the backend's download directory (same as used by aria2)
    const backendDataDir = path.join(app.getPath('userData'), 'backend');
    const backendDownloadsDir = path.join(backendDataDir, 'downloads');
    
    return { success: true, path: backendDownloadsDir };
  } catch (error) {
    console.error('Failed to get backend download directory:', error);
    return { success: false, error: error.message };
  }
});

// Read aria2.session file to restore persistent downloads
ipcMain.handle('read-aria2-session', async () => {
  try {
    const sessionPath = path.join(app.getPath('userData'), 'aria2.session');
    
    // Check if session file exists
    if (!fs.existsSync(sessionPath)) {
      return { success: true, downloads: [] };
    }
    
    // Read the session file
    const sessionContent = fs.readFileSync(sessionPath, 'utf8');
    
    if (!sessionContent.trim()) {
      return { success: true, downloads: [] };
    }
    
    // Parse the session file content
    const downloads = [];
    const lines = sessionContent.split('\n');
    let currentDownload = null;
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      if (!trimmedLine) {
        // Empty line, save current download if exists
        if (currentDownload) {
          downloads.push(currentDownload);
          currentDownload = null;
        }
        continue;
      }
      
      if (trimmedLine.startsWith('http')) {
        // This is a URL line, start a new download
        if (currentDownload) {
          downloads.push(currentDownload);
        }
        currentDownload = { url: trimmedLine };
      } else if (currentDownload && trimmedLine.includes('=')) {
        // This is a parameter line
        const [key, value] = trimmedLine.split('=', 2);
        const trimmedKey = key.trim();
        const trimmedValue = value.trim();
        
        switch (trimmedKey) {
          case 'gid':
            currentDownload.gid = trimmedValue;
            break;
          case 'out':
            currentDownload.filename = trimmedValue;
            break;
          case 'dir':
            currentDownload.directory = trimmedValue;
            break;
          case 'pause':
            currentDownload.paused = trimmedValue === 'true';
            break;
          default:
            // Store other parameters
            if (!currentDownload.parameters) {
              currentDownload.parameters = {};
            }
            currentDownload.parameters[trimmedKey] = trimmedValue;
        }
      }
    }
    
    // Don't forget the last download
    if (currentDownload) {
      downloads.push(currentDownload);
    }
    
    console.log(`Found ${downloads.length} downloads in aria2.session file`);
    return { success: true, downloads: downloads };
    
  } catch (error) {
    console.error('Failed to read aria2.session file:', error);
    return { success: false, error: error.message };
  }
});
