# RetroVault Themes

This directory contains all the theme files for RetroVault. Each theme provides a unique visual experience with carefully crafted color palettes that are both modern and soothing to the eyes.

## Available Themes

### Dark Themes (5)

1. **Midnight Dark** (`midnight-dark.css`)
   - Deep midnight blues with purple accents
   - Perfect for late-night gaming sessions
   - Accent: Purple (#7c3aed)

2. **Forest Dark** (`forest-dark.css`)
   - Deep forest greens with natural earth tones
   - Nature-inspired calming experience
   - Accent: Green (#10b981)

3. **Amber Dark** (`amber-dark.css`)
   - Warm amber and golden tones for cozy vibes
   - Comforting and warm atmosphere
   - Accent: Amber (#f59e0b)

4. **Slate Dark** (`slate-dark.css`)
   - Cool slate grays with modern sophistication
   - Professional and clean appearance
   - Accent: Indigo (#6366f1)

5. **Rose Dark** (`rose-dark.css`)
   - Deep rose and burgundy tones for elegance
   - Sophisticated and romantic feel
   - Accent: Pink (#ec4899)

### Light Themes (5)

6. **Pearl Light** (`pearl-light.css`)
   - Soft pearl whites with elegant gray accents
   - Clean and minimalist design
   - Accent: Indigo (#6366f1)

7. **Sage Light** (`sage-light.css`)
   - Soft sage greens with natural earth tones
   - Fresh and natural appearance
   - Accent: Green (#10b981)

8. **Sky Light** (`sky-light.css`)
   - Soft sky blues with refreshing airy tones
   - Bright and uplifting experience
   - Accent: Blue (#3b82f6)

9. **Cream Light** (`cream-light.css`)
   - Warm cream and beige tones for cozy comfort
   - Warm and inviting atmosphere
   - Accent: Amber (#d97706)

10. **Lavender Light** (`lavender-light.css`)
    - Soft lavender purples with gentle elegance
    - Calming and peaceful vibe
    - Accent: Purple (#8b5cf6)

### Special Themes (2)

11. **Cyberpunk** (`cyberpunk.css`)
    - Futuristic neon cyberpunk with high contrast
    - Electric green text on black background
    - Accent: Hot Pink (#ff0080) with Cyan (#00ffff)

12. **Neon** (`neon.css`)
    - Vibrant neon colors with electric energy
    - Magenta text on black background
    - Accent: Cyan (#00ffff) with Yellow (#ffff00)

## Theme Features

### Color Variables

Each theme includes comprehensive CSS custom properties:

- **Core Colors**: Background, text, and border colors
- **Component Colors**: Button, input, and UI element colors
- **Semantic Colors**: Success, error, warning, and info states
- **Gradient Colors**: For beautiful gradient effects
- **Glass Morphism**: For modern glass-like effects
- **Scrollbar Colors**: Themed scrollbars for consistency

### Accent Color Integration

All ROM cards and interactive elements use the theme's accent colors:

- **Grid View**: Region and language tags use accent colors
- **List View**: Tags use accent colors with glass morphism effects
- **Buttons**: Hover states and active elements use accent colors
- **Scrollbars**: Themed to match the accent color

### Accessibility

- High contrast support for all themes
- Reduced motion support for users with motion sensitivity
- Proper color contrast ratios for readability
- Consistent focus indicators

## Usage

### Switching Themes

Users can switch themes through:

1. **Settings Page**: Dropdown menu in the settings section
2. **Theme Manager**: Palette icon in the header
3. **Backend Settings**: Themes are saved to the database

### Default Theme

The application defaults to **Midnight Dark** theme, providing a sophisticated dark experience out of the box.

### Theme Persistence

- Themes are saved to the backend database
- Settings persist across application restarts
- Theme changes are applied immediately without restart

## Technical Details

### File Structure

```
themes/
├── midnight-dark.css      # Default dark theme
├── forest-dark.css        # Nature-inspired dark
├── amber-dark.css         # Warm dark theme
├── slate-dark.css         # Professional dark
├── rose-dark.css          # Elegant dark theme
├── pearl-light.css        # Clean light theme
├── sage-light.css         # Natural light theme
├── sky-light.css          # Bright light theme
├── cream-light.css        # Warm light theme
├── lavender-light.css     # Calming light theme
├── cyberpunk.css          # Futuristic theme
├── neon.css               # Electric neon theme
└── theme-template.css     # Template for new themes
```

### CSS Structure

Each theme file follows this structure:

```css
[data-theme="theme-name"] {
    /* Theme Metadata */
    --themeType: "dark" | "light";
    --themeName: "Display Name";
    --themeDescription: "Description";
    
    /* Core Colors */
    --bg-primary: #color;
    --bg-secondary: #color;
    --text-primary: #color;
    /* ... more variables */
}
```

### Adding New Themes

1. Copy `theme-template.css`
2. Rename to your theme name
3. Update the `[data-theme="your-theme"]` selector
4. Set theme metadata (type, name, description)
5. Customize all color variables
6. Add to `theme-manager.js` file list
7. Test across all application views

## Performance

- Themes are loaded on-demand
- CSS variables provide efficient theming
- No JavaScript required for theme switching
- Minimal performance impact

## Browser Support

- Modern browsers with CSS custom properties support
- Graceful fallback to default theme for older browsers
- Progressive enhancement approach
