# CSS Modules Structure

This directory contains modular CSS files organized by functionality for better maintainability and organization.

## Module Structure

### Core Modules (01-10)

- **01-theme.css** - CSS variables, theme definitions, and base styles
- **02-layout.css** - Main layout containers and app structure
- **03-sidebar.css** - Sidebar navigation and footer styles
- **04-header.css** - Top bar, header, and toggle button styles
- **05-search.css** - Search bar and input field styles
- **06-view-toggle.css** - Grid/List view toggle button styles
- **07-rom-grid.css** - ROM grid layout and card styles
- **08-list-view.css** - List view specific styles and overrides
- **09-utilities.css** - Loading indicators, no results, and utility classes
- **10-responsive.css** - Responsive design and media queries

### Splash Screen Modules (11-13)

- **11-splash-base.css** - Splash screen base styles and background
- **12-splash-logo.css** - Logo and branding styles
- **13-splash-loading.css** - Loading bar, progress, and error states

### Shared Modules (14)

- **14-notifications.css** - Notification system styles (used by both main and splash)

## Main CSS Files

### main.css

Imports all core modules for the main application interface.

### splash.css

Imports splash-specific modules and shared notification styles.

## Benefits

1. **Modularity** - Each file has a single responsibility
2. **Maintainability** - Easy to find and modify specific styles
3. **Reusability** - Modules can be imported as needed
4. **Organization** - Clear naming convention with numbered prefixes
5. **Scalability** - Easy to add new modules or modify existing ones

## Usage

To use these modules in HTML files, simply link to the main CSS files:

- Main app: `<link rel="stylesheet" href="css/main.css">`
- Splash screen: `<link rel="stylesheet" href="css/splash.css">`

The main CSS files will automatically import all necessary modules in the correct order.
