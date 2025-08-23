# RetroVault Theming System

This directory contains the modular theming system for RetroVault. Users can create custom themes by adding CSS files to this folder.

## 📁 File Structure

```
themes/
├── README.md              # This documentation file
├── theme-template.css     # Template for creating new themes
├── dark-theme.css         # Default dark theme
├── light-theme.css        # Default light theme
└── your-custom-theme.css  # Your custom themes go here
```

## 🎨 Creating Custom Themes

### Step 1: Copy the Template

Copy `theme-template.css` and rename it to your theme name (e.g., `my-awesome-theme.css`).

### Step 2: Modify Theme Metadata

Update the theme metadata at the top of your CSS file:

```css
[data-theme="my-awesome-theme"] {
    /* Theme Metadata - Required for theme system */
    --themeType: "dark"; /* "dark" or "light" */
    --themeName: "My Awesome Theme";
    --themeDescription: "A beautiful custom theme with amazing colors";
    
    /* Your color variables go here... */
}
```

### Step 3: Customize Colors

Modify the color variables to create your desired theme. See the color reference below.

### Step 4: Save and Restart

Save your file and restart RetroVault to load your new theme.

## 🎯 Color Variables Reference

### Core Colors

| Variable | Description | Usage |
|----------|-------------|-------|
| `--bg-primary` | Main background | Body, main containers |
| `--bg-secondary` | Secondary background | Sidebar, header |
| `--bg-tertiary` | Tertiary background | Cards, inputs, buttons |
| `--text-primary` | Primary text | Headings, main text |
| `--text-secondary` | Secondary text | Subtitles, descriptions |
| `--text-muted` | Muted text | Placeholders, disabled text |
| `--border-color` | Border color | All borders |
| `--accent-color` | Primary accent | Buttons, links, highlights |
| `--accent-secondary` | Secondary accent | Gradients, secondary highlights |
| `--hover-bg` | Hover background | Hover states |
| `--card-bg` | Card background | Card containers |
| `--sidebar-bg` | Sidebar background | Sidebar container |
| `--header-bg` | Header background | Top bar |

### Component Colors

| Variable | Description | Usage |
|----------|-------------|-------|
| `--button-bg` | Button background | All buttons |
| `--button-hover-bg` | Button hover | Button hover states |
| `--button-text` | Button text | Button text color |
| `--input-bg` | Input background | Search, form inputs |
| `--input-border` | Input border | Input field borders |
| `--input-focus-border` | Input focus | Input focus state |
| `--shadow-color` | Shadow color | All shadows |
| `--overlay-bg` | Overlay background | Modals, overlays |
| `--tooltip-bg` | Tooltip background | Tooltip containers |
| `--tooltip-border` | Tooltip border | Tooltip borders |

### Semantic Colors

| Variable | Description | Usage |
|----------|-------------|-------|
| `--success-color` | Success state | Success messages, green elements |
| `--error-color` | Error state | Error messages, red elements |
| `--warning-color` | Warning state | Warning messages, orange elements |
| `--info-color` | Info state | Info messages, blue elements |

### Special Effects

| Variable | Description | Usage |
|----------|-------------|-------|
| `--gradient-start` | Gradient start | Gradient backgrounds |
| `--gradient-end` | Gradient end | Gradient backgrounds |
| `--glass-bg` | Glass background | Glass morphism effects |
| `--glass-border` | Glass border | Glass morphism borders |

## 🌈 Theme Examples

### Dark Theme with Blue Accents

```css
[data-theme="blue-dark"] {
    --themeType: "dark";
    --themeName: "Blue Dark";
    --themeDescription: "Dark theme with blue accents";
    
    --bg-primary: #0a0e1a;
    --bg-secondary: #1a1f2e;
    --bg-tertiary: #2a2f3e;
    --text-primary: #e8eaed;
    --text-secondary: #9aa0a6;
    --accent-color: #4285f4;
    --accent-secondary: #34a853;
    /* ... other variables */
}
```

### Light Theme with Green Accents

```css
[data-theme="green-light"] {
    --themeType: "light";
    --themeName: "Green Light";
    --themeDescription: "Light theme with green accents";
    
    --bg-primary: #f8fafc;
    --bg-secondary: #f1f5f9;
    --bg-tertiary: #e2e8f0;
    --text-primary: #1e293b;
    --text-secondary: #64748b;
    --accent-color: #10b981;
    --accent-secondary: #059669;
    /* ... other variables */
}
```

## 🔧 Theme System Features

### Automatic Loading

- All `.css` files in the themes folder are automatically loaded
- Themes are categorized as "dark" or "light" based on `--themeType`
- Invalid themes are ignored with console warnings

### Theme Selector

- Dropdown menu in the top bar shows all available themes
- Themes are grouped by type (Dark/Light)
- Current theme is highlighted
- Theme changes are saved to localStorage

### Validation

- Themes must have valid CSS syntax
- Required metadata: `--themeType`, `--themeName`
- Invalid themes are skipped with warnings

## 🚨 Important Notes

### File Naming

- Use lowercase letters, numbers, and hyphens only
- Avoid spaces and special characters
- Example: `my-theme.css`, `dark-blue.css`, `retro-theme.css`

### CSS Syntax

- Ensure all CSS is valid
- Use proper CSS variable syntax: `--variable-name: value;`
- Include semicolons after each variable

### Performance

- Keep theme files small and efficient
- Avoid complex calculations in CSS variables
- Use standard color formats (hex, rgb, rgba)

### Compatibility

- Themes work with all RetroVault features
- Responsive design is maintained
- All UI components respect theme colors

## 🐛 Troubleshooting

### Theme Not Appearing

1. Check file extension is `.css`
2. Verify CSS syntax is valid
3. Ensure theme metadata is correct
4. Restart the application

### Colors Not Working

1. Check variable names match exactly
2. Verify color values are valid
3. Ensure no typos in CSS variables
4. Check browser console for errors

### Theme Switching Issues

1. Clear localStorage and restart
2. Check theme file permissions
3. Verify theme metadata format
4. Ensure no conflicting CSS

## 📝 Best Practices

1. **Test Your Theme**: Preview in both light and dark modes
2. **Use Semantic Colors**: Leverage success, error, warning, info colors
3. **Maintain Contrast**: Ensure text is readable on backgrounds
4. **Be Consistent**: Use similar colors for similar elements
5. **Document Your Theme**: Add clear descriptions and usage notes
6. **Keep It Simple**: Don't overcomplicate color schemes
7. **Test Responsiveness**: Ensure theme works on all screen sizes

## 🎨 Color Palette Suggestions

### Dark Themes

- **Midnight**: Deep blacks with blue accents
- **Forest**: Dark greens with nature-inspired colors
- **Amber**: Dark backgrounds with warm orange/yellow accents
- **Ocean**: Deep blues with aquatic color schemes

### Light Themes

- **Minimal**: Clean whites with subtle grays
- **Sunset**: Warm light backgrounds with orange/pink accents
- **Mint**: Light greens with fresh, clean colors
- **Sky**: Light blues with airy, open feeling

## 🔄 Theme Updates

When RetroVault updates, new color variables may be added. Check the template file for the latest variables and update your themes accordingly.

---

**Happy Theming! 🎨**

Create beautiful themes and share them with the RetroVault community!
