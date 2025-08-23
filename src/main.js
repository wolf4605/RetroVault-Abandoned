const { app, BrowserWindow, ipcMain, dialog, globalShortcut } = require('electron');
const path = require('path');
const axios = require('axios');
const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow;
let backendProcess = null;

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
    maximizable: true
  });

  // Start with splash screen
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));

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

// Force reload function - restarts the entire app from scratch
function forceReloadApp() {
  console.log('Force reloading application...');
  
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

app.whenReady().then(() => {
  createWindow();
  startBackendServer();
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
ipcMain.handle('navigate-to-main', () => {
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
  stopBackendServer();
  setTimeout(() => {
    startBackendServer();
  }, 1000);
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
