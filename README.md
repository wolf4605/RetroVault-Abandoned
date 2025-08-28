# RetroVault

**Unlock the Classics**

> **DISCLAIMER**: This application is entirely built for my own personal use. It may or may not be updated in the future. You are free to submit feature requests or bug fix requests, but they may or may not be entertained. You are welcome to download and use this app, and can even distribute it, but please remember to give credits to the original author.

## Overview

RetroVault is a modern desktop application for downloading ROMs from multiple gaming platforms. Built with Electron and FastAPI, it provides a beautiful, user-friendly interface for managing and downloading classic game ROMs with advanced features like download management, theme customization, and real-time scraping.

## Features

### 🎮 **Platform ROM Support**

- **Nintendo**: Game Boy Advance (GBA), Nintendo DS (NDS), Nintendo 3DS (3DS), Game Boy Color (GBC), Game Boy (GB) and more.


### 🚀 **Advanced Download Management**

- **aria2 Integration**: High-speed downloads with multi-threading support
- **Download Queue**: Manage multiple downloads simultaneously
- **Resume Support**: Resume interrupted downloads
- **Progress Tracking**: Real-time download progress with speed and ETA
- **Download History**: Track completed and failed downloads
- **Custom Download Paths**: Set your preferred download directory

### 🎨 **Modern User Interface**

- **Beautiful Splash Screen**: Animated loading with progress tracking
- **Theme System**: Multiple themes including dark, light, and custom options
- **Responsive Design**: Adapts to different screen sizes
- **Grid and List Views**: Choose your preferred ROM display format
- **Search and Filter**: Find ROMs quickly with advanced search
- **Favorites System**: Mark and organize your favorite ROMs

### ⚡ **Real-time Data Management**

- **Live Scraping**: Automatic ROM database updates from Myrient
- **Database Management**: Local SQLite database for fast access
- **Offline Support**: Browse ROMs even without internet connection
- **Data Synchronization**: Keep your ROM database up to date

### 🔧 **Advanced Configuration**

- **Download Settings**: Configure thread count and parallel downloads
- **Backend Management**: Visual backend status with one-click restart
- **Process Monitoring**: Real-time backend and aria2 process monitoring
- **Auto Recovery**: Automatic restart of crashed services
- **Session Persistence**: Save and restore download sessions

### 🛡️ **Security & Performance**

- **Process Isolation**: Secure communication between frontend and backend
- **Error Handling**: Comprehensive error handling and recovery
- **Memory Management**: Efficient resource usage
- **Cross-Platform**: Works on Windows, macOS, and Linux

## Installation

### Prerequisites

- **Node.js** (v16 or higher)
- **Python** (v3.8 or higher)
- **pip** (Python package manager)

### Quick Start

1. **Clone the repository**:

   ```bash
   git clone <repository-url>
   cd RetroVault
   ```

2. **Install dependencies**:

   ```bash
   npm run setup
   ```

3. **Start the application**:

   ```bash
   npm start
   ```

## Usage

### Getting Started

1. **Launch the App**: Run `npm start` to launch RetroVault
2. **Wait for Initialization**: The splash screen will show progress as the app initializes
3. **Browse ROMs**: Use the search and filter options to find your desired ROMs
4. **Download ROMs**: Click the download button to add ROMs to your queue
5. **Monitor Downloads**: Track progress in the downloads panel
6. **Customize Settings**: Access settings to configure download paths, themes, and more

### Download Management

- **Add to Queue**: Click download buttons to add ROMs to the queue
- **Pause/Resume**: Control active downloads with pause and resume buttons
- **Cancel Downloads**: Remove downloads from the queue
- **View Progress**: Monitor download speed, progress, and ETA
- **Download History**: Review completed and failed downloads

### Settings Configuration

- **Download Path**: Set your preferred download directory
- **Download Threads**: Configure the number of download threads (1-16)
- **Parallel Downloads**: Set the number of simultaneous downloads
- **Theme Selection**: Choose from available themes
- **View Preference**: Select grid or list view for ROMs

## Technical Architecture

### Frontend (Electron)

- **Main Process**: Manages application lifecycle and backend communication
- **Renderer Process**: Handles UI rendering and user interactions
- **Preload Scripts**: Secure IPC communication between processes
- **Theme System**: Modular CSS-based theming system

### Backend (FastAPI)

- **API Server**: RESTful API for ROM management and downloads
- **Database Layer**: SQLite database with SQLAlchemy ORM
- **Scraping Service**: Automated ROM data collection from Myrient
- **Download Service**: aria2 integration for high-speed downloads
- **Settings Management**: Persistent configuration storage

### Key Components

```
RetroVault/
├── src/                          # Frontend (Electron)
│   ├── main.js                   # Main process
│   ├── preload.js                # Preload scripts
│   └── renderer/                 # UI components
│       ├── splash.html/js/css    # Splash screen
│       ├── main.html/js/css      # Main application
│       ├── api-service.js        # API communication
│       ├── download-manager.js   # Download management
│       ├── theme-manager.js      # Theme system
│       └── notification-system.js # Notifications
├── backend/                      # Backend (FastAPI)
│   ├── main.py                   # FastAPI application
│   ├── api/                      # API routes
│   ├── models/                   # Data models
│   ├── services/                 # Business logic
│   └── config/                   # Configuration
├── dist/                         # Built executables
└── downloads/                    # Download directory
```

## Building and Distribution

### Development Build

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

### Create Distributables

```bash
npm run dist
```

This creates platform-specific installers in the `dist/` folder.

## Troubleshooting

### Common Issues

1. **Backend Won't Start**
   - Ensure Python and dependencies are installed
   - Check if port 8000 is available
   - Verify backend executable exists

2. **Downloads Not Working**
   - Check aria2 process status
   - Verify download path permissions
   - Ensure internet connection

3. **App Won't Launch**
   - Verify Node.js dependencies: `npm install`
   - Check Electron installation
   - Review console logs for errors

4. **Database Issues**
   - Check database file permissions
   - Verify SQLite installation
   - Review backend logs

### Debug Mode

Enable debug mode for detailed logging:

```bash
NODE_ENV=development npm start
```

## Credits

### Original Creator

- **Wolf4605** - Main developer and creator of RetroVault

### Data Sources

- **Myrient** - For hosting and providing the ROM files and metadata
- **Reddit ROM Community** - For keeping the ROM data up to date and maintaining the community

### Technologies Used

- **Electron** - Desktop application framework
- **FastAPI** - Backend API framework
- **aria2** - High-speed download manager
- **SQLite** - Database management
- **Bootstrap** - UI framework

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Contributing

While this project is primarily for personal use, contributions are welcome:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

**Remember to give credits to the original creator and data sources mentioned above.**

## Support

For issues, questions, or feature requests:

1. Check the troubleshooting section
2. Review console logs for error messages
3. Ensure all dependencies are properly installed
4. Submit an issue on the repository

---

**Note**: This application is designed for downloading ROMs for games you own. Please respect copyright laws and only download ROMs for games you have purchased legally.
