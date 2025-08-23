// Global state
let currentPlatform = 'ds';
let downloadPath = '';
let searchResults = [];
let downloads = [];

// DOM elements
const platformButtons = document.querySelectorAll('.platform-btn');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const downloadPathInput = document.getElementById('download-path');
const selectPathBtn = document.getElementById('select-path-btn');
const resultsList = document.getElementById('results-list');
const resultsCount = document.getElementById('results-count');
const downloadsList = document.getElementById('downloads-list');

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadSettings();
});

function initializeEventListeners() {
    // Platform selection
    platformButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            setActivePlatform(btn.dataset.platform);
        });
    });

    // Search functionality
    searchBtn.addEventListener('click', performSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            performSearch();
        }
    });

    // Download path selection
    selectPathBtn.addEventListener('click', selectDownloadPath);
}

function setActivePlatform(platform) {
    currentPlatform = platform;
    
    // Update UI
    platformButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.platform === platform) {
            btn.classList.add('active');
        }
    });
    
    // Save setting
    saveSettings();
}

async function selectDownloadPath() {
    try {
        const path = await window.electronAPI.selectDownloadDirectory();
        if (path) {
            downloadPath = path;
            downloadPathInput.value = path;
            saveSettings();
        }
    } catch (error) {
        console.error('Error selecting download path:', error);
        showNotification('Error selecting download directory', 'error');
    }
}

async function performSearch() {
    const query = searchInput.value.trim();
    if (!query) {
        showNotification('Please enter a search term', 'warning');
        return;
    }

    if (!downloadPath) {
        showNotification('Please select a download directory first', 'warning');
        return;
    }

    try {
        showLoading(true);
        
        const response = await window.electronAPI.apiRequest({
            method: 'GET',
            endpoint: `/search?query=${encodeURIComponent(query)}&platform=${currentPlatform}`
        });

        if (response.success) {
            searchResults = response.data.results || [];
            displaySearchResults();
        } else {
            showNotification(`Search failed: ${response.error}`, 'error');
        }
    } catch (error) {
        console.error('Search error:', error);
        showNotification('Search failed. Please try again.', 'error');
    } finally {
        showLoading(false);
    }
}

function displaySearchResults() {
    resultsCount.textContent = `${searchResults.length} results`;
    
    if (searchResults.length === 0) {
        resultsList.innerHTML = `
            <div class="no-results">
                <i class="bi bi-search"></i>
                <p>No ROMs found for your search</p>
            </div>
        `;
        return;
    }

    const resultsHTML = searchResults.map(rom => `
        <div class="rom-item">
            <div class="rom-info">
                <h4>${rom.title}</h4>
                <p class="rom-details">
                    <span class="rom-size">${formatFileSize(rom.size)}</span>
                    <span class="rom-region">${rom.region || 'Unknown'}</span>
                </p>
            </div>
            <div class="rom-actions">
                <button class="btn-primary download-btn" data-rom-id="${rom.id}">
                    <i class="bi bi-download"></i> Download
                </button>
            </div>
        </div>
    `).join('');

    resultsList.innerHTML = resultsHTML;

    // Add download event listeners
    document.querySelectorAll('.download-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const romId = btn.dataset.romId;
            downloadROM(romId);
        });
    });
}

async function downloadROM(romId) {
    const rom = searchResults.find(r => r.id === romId);
    if (!rom) return;

    try {
        const response = await window.electronAPI.apiRequest({
            method: 'POST',
            endpoint: '/download',
            data: {
                rom_id: romId,
                platform: currentPlatform,
                download_path: downloadPath
            }
        });

        if (response.success) {
            const downloadId = response.data.download_id;
            addDownloadToQueue(downloadId, rom);
            showNotification(`Started downloading ${rom.title}`, 'success');
        } else {
            showNotification(`Download failed: ${response.error}`, 'error');
        }
    } catch (error) {
        console.error('Download error:', error);
        showNotification('Download failed. Please try again.', 'error');
    }
}

function addDownloadToQueue(downloadId, rom) {
    const download = {
        id: downloadId,
        rom: rom,
        status: 'downloading',
        progress: 0
    };
    
    downloads.push(download);
    updateDownloadsDisplay();
}

function updateDownloadsDisplay() {
    if (downloads.length === 0) {
        downloadsList.innerHTML = `
            <div class="no-downloads">
                <i class="bi bi-download"></i>
                <p>No downloads in progress</p>
            </div>
        `;
        return;
    }

    const downloadsHTML = downloads.map(download => `
        <div class="download-item">
            <div class="download-info">
                <h4>${download.rom.title}</h4>
                <div class="download-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${download.progress}%"></div>
                    </div>
                    <span class="progress-text">${download.progress}%</span>
                </div>
            </div>
            <div class="download-status">
                <span class="status-badge ${download.status}">${download.status}</span>
            </div>
        </div>
    `).join('');

    downloadsList.innerHTML = downloadsHTML;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function showLoading(show) {
    if (show) {
        searchBtn.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Searching...';
        searchBtn.disabled = true;
    } else {
        searchBtn.innerHTML = '<i class="bi bi-search"></i> Search';
        searchBtn.disabled = false;
    }
}

function showNotification(message, type = 'info') {
    // Simple notification system - you can enhance this
    console.log(`${type.toUpperCase()}: ${message}`);
    
    // Create a temporary notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem;
        border-radius: 8px;
        color: white;
        z-index: 1000;
        background: ${type === 'error' ? '#f44336' : type === 'warning' ? '#ff9800' : '#4caf50'};
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

function saveSettings() {
    const settings = {
        platform: currentPlatform,
        downloadPath: downloadPath
    };
    localStorage.setItem('romDownloaderSettings', JSON.stringify(settings));
}

function loadSettings() {
    try {
        const settings = JSON.parse(localStorage.getItem('romDownloaderSettings') || '{}');
        if (settings.platform) {
            setActivePlatform(settings.platform);
        }
        if (settings.downloadPath) {
            downloadPath = settings.downloadPath;
            downloadPathInput.value = downloadPath;
        }
    } catch (error) {
        console.error('Error loading settings:', error);
    }
}

// Listen for download progress updates
window.electronAPI.onDownloadProgress((event, data) => {
    const download = downloads.find(d => d.id === data.download_id);
    if (download) {
        download.progress = data.progress;
        download.status = data.status;
        updateDownloadsDisplay();
    }
});
