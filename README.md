# ROM Downloader Desktop App

A modern desktop application for downloading ROMs from multiple platforms, built with Electron and FastAPI.

## Features

- 🎮 **Multi-Platform Support**: GBA, DS, 3DS, PSP, and more
- 🚀 **Modern UI**: Beautiful splash screen with progress tracking
- 🔄 **Real-time Scraping**: Automatic ROM database initialization
- 📱 **Desktop App**: Native desktop experience with Electron
- 🔧 **Modular Design**: Easy to customize and extend
- ⚡ **Integrated Backend**: Backend runs as subprocess - no manual setup needed
- 🟢 **Status Monitoring**: Visual backend status indicator with click-to-restart
- 🔄 **Auto Recovery**: Backend automatically restarts if it crashes

## Prerequisites

Before running the app, make sure you have the following installed:

- **Node.js** (v16 or higher)
- **Python** (v3.8 or higher)
- **pip** (Python package manager)

## Installation

1. **Clone the repository** (if you haven't already):

   ```bash
   git clone <repository-url>
   cd ROM_Downloader
   ```

2. **Install all dependencies**:

   ```bash
   npm run setup
   ```

   This command will:
   - Install Node.js dependencies (Electron, etc.)
   - Install Python dependencies (FastAPI, etc.)

## Running the Desktop App

### Simple Start (Recommended)

```bash
npm start
# or
npm run dev
```

This will:

- **Automatically start the backend** as a subprocess
- **Launch the Electron desktop app**
- **Show the splash screen** with progress tracking
- **Navigate to the main app** when ready
- **Monitor backend status** with visual indicator in header

### Backend-Only Mode (For Development)

If you need to run just the backend server for development:

```bash
npm run backend-only
```

This starts only the FastAPI backend server on `http://localhost:8000`.

### Backend Status Monitoring

The app now includes:

- **Visual status indicator** in the header (green dot = online, red = offline)
- **Click to restart** - Click the server icon to restart backend
- **Automatic recovery** - Backend restarts if it crashes
- **Process monitoring** - Shows backend PID and status

## App Structure

```
ROM_Downloader/
├── src/
│   ├── main.js              # Electron main process
│   ├── preload.js           # Preload script for security
│   └── renderer/
│       ├── splash.html      # Splash screen
│       ├── splash.js        # Splash screen logic
│       ├── splash.css       # Splash screen styles
│       ├── main.html        # Main app page
│       ├── main.js          # Main app logic
│       ├── main.css         # Main app styles
│       ├── splash-config.js # Configuration
│       ├── notification-system.js # Notification system
│       ├── notification.css # Notification styles
│       ├── api-service.js   # API communication
│       └── backend-manager.js # Backend process management
├── backend/                 # FastAPI backend
├── package.json            # Node.js dependencies
└── README.md              # This file
```

## Configuration

### Splash Screen Configuration

Edit `src/renderer/splash-config.js` to customize:

- Progress stages and messages
- Notification texts
- API endpoints
- Timing settings
- Scraping sources

### App Settings

- **Backend URL**: Defaults to `http://localhost:8000`
- **Window Size**: 1200x800 pixels
- **Development Mode**: Set `NODE_ENV=development` to enable DevTools

## Building for Distribution

### Create a Packaged App

```bash
npm run pack
```

### Create Installable Distributions

```bash
npm run dist
```

This creates platform-specific installers in the `dist/` folder.

## Troubleshooting

### Common Issues

1. **Backend Server Won't Start**
   - Make sure Python is installed and in PATH
   - Check if port 8000 is available
   - Verify backend dependencies are installed

2. **App Won't Launch**
   - Ensure Node.js dependencies are installed: `npm install`
   - Check if Electron is properly installed

3. **Splash Screen Stuck**
   - Press `Escape` to skip splash screen
   - Check browser console for errors
   - Verify backend is running on port 8000

4. **Module Import Errors**
   - Make sure all files use ES6 module syntax
   - Check file paths are correct

### Development Tips

- **Enable DevTools**: Set `NODE_ENV=development` before running
- **Hot Reload**: Use `npm run dev` for development
- **Backend Logs**: Check terminal output for backend errors
- **Frontend Logs**: Use DevTools console for frontend errors

## Customization

### Adding New Platforms

1. Update `splash-config.js` with new scraping sources
2. Add platform icons to `src/assets/img/`
3. Update the UI components

### Modifying Notifications

Edit the `notifications` section in `splash-config.js` to customize:

- Error messages
- Success messages
- Button texts
- Notification timing

### Changing App Icon

Replace `src/assets/icon.png` with your custom icon (512x512 recommended).

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:

1. Check the troubleshooting section above
2. Review the console logs for error messages
3. Ensure all dependencies are properly installed
