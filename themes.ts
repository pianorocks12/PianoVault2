/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Converts a hex color string (#RGB or #RRGGBB) and an alpha value (0 to 1) into an RGBA string.
 */
export function hexToRgba(hex: string, alpha: number = 1): string {
  if (!hex) return `rgba(0, 0, 0, ${alpha})`;
  let c = hex.replace(/^#/, "").trim();
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  if (c.length !== 6) {
    return `rgba(0, 0, 0, ${alpha})`;
  }
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) {
    return `rgba(0, 0, 0, ${alpha})`;
  }
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
}

export interface ThemeColors {
  bgApp: string;
  bgCard: string;
  bgCardHover: string;
  bgInput: string;
  borderColor: string;
  borderColorHover: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textMuted: string;
  colorAccent: string;
  colorAccentHover: string;
  shadowCard: string;
}

export interface PremiumTheme {
  id: string;
  name: string;
  type: "light" | "dark";
  colors: ThemeColors;
  tagline: string;
  accentLabel: string;
  accentPreview: string; // Hex color for the theme selector preview circle
  woodGrain: {
    patternType: 
      | "rosewood" 
      | "walnut" 
      | "macassar" 
      | "bubinga" 
      | "koa" 
      | "cherry" 
      | "birdseye" 
      | "satin-maple" 
      | "mahogany" 
      | "claro-walnut" 
      | "olive-ash" 
      | "santos-rosewood" 
      | "concert-ebony";
    opacity: number; // 0.04 to 0.09 to keep it extremely subtle and highly readable
    color1: string;  // Main grain vein color
    color2?: string; // Highlight vein color
  };
}

export const PREMIUM_THEMES: PremiumTheme[] = [
  {
    id: "concert-ebony",
    name: "Concert Ebony",
    type: "dark",
    tagline: "The flagship Steinway Model D aesthetic. Deep multi-layered obsidian lacquer with polished 24K gold hardwares.",
    accentLabel: "Steinway Gold",
    accentPreview: "#D4AF37",
    colors: {
      bgApp: "#050505", // Deep, glossy obsidian black
      bgCard: "#0E0E0E", // Multi-layered lacquer surface
      bgCardHover: "#161616", // Reflective polish
      bgInput: "#080808",
      borderColor: "#201D1A", // Warm metallic brass edge
      borderColorHover: "#332E29",
      textPrimary: "#FDFBF7", // Elegant warm ivory white
      textSecondary: "#D9D1C5", // Refined soundboard gold-silver
      textTertiary: "#9E9485", // Aged brass bronze
      textMuted: "#696155", // Cast shadow
      colorAccent: "#D4AF37", // Pure Steinway gold leaf
      colorAccentHover: "#F3CD5F", // Dynamic keybed gold highlight
      shadowCard: "0 20px 48px -15px rgba(0, 0, 0, 0.95), 0 1px 4px rgba(212, 175, 55, 0.04)"
    },
    woodGrain: {
      patternType: "concert-ebony",
      opacity: 0.08,
      color1: "#D4AF37", // Golden light beams
      color2: "#F3CD5F"
    }
  },
  {
    id: "rosewood",
    name: "Rosewood",
    type: "dark",
    tagline: "Warm, lustrous reddish brown grain with shimmering rose-gold accents.",
    accentLabel: "Antique Brass",
    accentPreview: "#CD9D64",
    colors: {
      bgApp: "#180D0E",
      bgCard: "#241516",
      bgCardHover: "#2F1B1D",
      bgInput: "#1D0F10",
      borderColor: "#3D2426",
      borderColorHover: "#553235",
      textPrimary: "#FCEFEF",
      textSecondary: "#E2BFC1",
      textTertiary: "#C39497",
      textMuted: "#9E7174",
      colorAccent: "#CD9D64",
      colorAccentHover: "#E6B579",
      shadowCard: "0 10px 30px -10px rgba(138, 74, 80, 0.15), 0 1px 3px rgba(0, 0, 0, 0.4)"
    },
    woodGrain: {
      patternType: "rosewood",
      opacity: 0.06,
      color1: "#5A2225",
      color2: "#CD9D64"
    }
  },
  {
    id: "walnut",
    name: "Walnut",
    type: "dark",
    tagline: "Rich, medium walnut casing. Warm and majestic, featuring polished bronze key-blocks.",
    accentLabel: "Warm Bronze",
    accentPreview: "#C59B6D",
    colors: {
      bgApp: "#1A1410",
      bgCard: "#271E18",
      bgCardHover: "#352920",
      bgInput: "#1F1611",
      borderColor: "#413227",
      borderColorHover: "#5B4637",
      textPrimary: "#F6F0EB",
      textSecondary: "#D3C2B3",
      textTertiary: "#B29F8F",
      textMuted: "#8D7869",
      colorAccent: "#C59B6D",
      colorAccentHover: "#DCB893",
      shadowCard: "0 10px 30px -10px rgba(65, 50, 39, 0.2), 0 1px 3px rgba(0, 0, 0, 0.4)"
    },
    woodGrain: {
      patternType: "walnut",
      opacity: 0.05,
      color1: "#513D2F",
      color2: "#C59B6D"
    }
  },
  {
    id: "macassar-ebony",
    name: "Macassar Ebony",
    type: "dark",
    tagline: "Dramatically striped exotic Macassar, blending inky black ribbons with delicate champagne accents.",
    accentLabel: "Champagne Gold",
    accentPreview: "#E5C185",
    colors: {
      bgApp: "#0F0C0A",
      bgCard: "#191411",
      bgCardHover: "#241D19",
      bgInput: "#120E0B",
      borderColor: "#2F2520",
      borderColorHover: "#42342D",
      textPrimary: "#FAF7F5",
      textSecondary: "#DCD0C7",
      textTertiary: "#BCAEA3",
      textMuted: "#8A7D73",
      colorAccent: "#E5C185",
      colorAccentHover: "#F0D5AA",
      shadowCard: "0 12px 35px -10px rgba(0, 0, 0, 0.95), 0 2px 6px rgba(0, 0, 0, 0.6)"
    },
    woodGrain: {
      patternType: "macassar",
      opacity: 0.07,
      color1: "#392A21",
      color2: "#E5C185"
    }
  },
  {
    id: "bubinga",
    name: "Bubinga",
    type: "dark",
    tagline: "Rare, highly figured African Bubinga with shimmering crimson swirls and hand-polished copper highlights.",
    accentLabel: "Rich Copper",
    accentPreview: "#D36C45",
    colors: {
      bgApp: "#1A0909",
      bgCard: "#291212",
      bgCardHover: "#371A1A",
      bgInput: "#1E0B0B",
      borderColor: "#4B1F1F",
      borderColorHover: "#642D2D",
      textPrimary: "#FDF0F0",
      textSecondary: "#E6C1C1",
      textTertiary: "#C99191",
      textMuted: "#A36464",
      colorAccent: "#D36C45",
      colorAccentHover: "#E68B64",
      shadowCard: "0 10px 30px -10px rgba(120, 20, 20, 0.25), 0 1px 3px rgba(0, 0, 0, 0.5)"
    },
    woodGrain: {
      patternType: "bubinga",
      opacity: 0.06,
      color1: "#6F2222",
      color2: "#D36C45"
    }
  },
  {
    id: "koa",
    name: "Koa",
    type: "dark",
    tagline: "Exquisite Hawaiian Koa displaying golden-brown curls, deep amber reflections, and brass highlights.",
    accentLabel: "Amber Gold",
    accentPreview: "#D97706",
    colors: {
      bgApp: "#161008",
      bgCard: "#241B10",
      bgCardHover: "#312517",
      bgInput: "#1B130B",
      borderColor: "#41301C",
      borderColorHover: "#594227",
      textPrimary: "#FDF8F2",
      textSecondary: "#EADAC9",
      textTertiary: "#CEB59D",
      textMuted: "#9C836C",
      colorAccent: "#D97706",
      colorAccentHover: "#F59E0B",
      shadowCard: "0 10px 30px -10px rgba(217, 119, 6, 0.15), 0 1px 3px rgba(0, 0, 0, 0.4)"
    },
    woodGrain: {
      patternType: "koa",
      opacity: 0.05,
      color1: "#573D1E",
      color2: "#D97706"
    }
  },
  {
    id: "cherry",
    name: "Cherry",
    type: "light",
    tagline: "Classic, warm American Cherry casework. Highly radiant and soft, offset by delicate cream hardware linings.",
    accentLabel: "Cherry Red",
    accentPreview: "#A63A2B",
    colors: {
      bgApp: "#F7F3EE",
      bgCard: "#FFFFFF",
      bgCardHover: "#FAF5F0",
      bgInput: "#FAF5F0",
      borderColor: "#E9DFD5",
      borderColorHover: "#D6C3B3",
      textPrimary: "#36241D",
      textSecondary: "#4E372E",
      textTertiary: "#6E5347",
      textMuted: "#8E7265",
      colorAccent: "#A63A2B",
      colorAccentHover: "#C44B3A",
      shadowCard: "0 10px 30px -10px rgba(166, 58, 43, 0.08), 0 1px 3px rgba(0, 0, 0, 0.02)"
    },
    woodGrain: {
      patternType: "cherry",
      opacity: 0.04,
      color1: "#D6BFB1",
      color2: "#A63A2B"
    }
  },
  {
    id: "birdseye-maple",
    name: "Birdseye Maple",
    type: "light",
    tagline: "Spectacular swirling Birdseye Maple. Warm cream and soft vanilla tones, finished with champagne metallic accents.",
    accentLabel: "Champagne Metallic",
    accentPreview: "#CCA772",
    colors: {
      bgApp: "#FAF8F5",
      bgCard: "#FFFFFF",
      bgCardHover: "#FDFBF7",
      bgInput: "#FDFBF7",
      borderColor: "#ECE5DB",
      borderColorHover: "#DCCEB8",
      textPrimary: "#2D261E",
      textSecondary: "#443C34",
      textTertiary: "#675E54",
      textMuted: "#877E74",
      colorAccent: "#CCA772",
      colorAccentHover: "#DFBD8A",
      shadowCard: "0 10px 30px -10px rgba(204, 167, 114, 0.12), 0 1px 3px rgba(0, 0, 0, 0.02)"
    },
    woodGrain: {
      patternType: "birdseye",
      opacity: 0.05,
      color1: "#E2D9CD",
      color2: "#CCA772"
    }
  },
  {
    id: "satin-maple",
    name: "Satin Maple",
    type: "light",
    tagline: "A pure, minimalist northern white maple in satin luster. Elegant beige highlights and warm sand-tone hardware.",
    accentLabel: "Honey Maple",
    accentPreview: "#C19E6D",
    colors: {
      bgApp: "#F9F6F0",
      bgCard: "#FFFFFF",
      bgCardHover: "#FBF9F4",
      bgInput: "#FBF9F4",
      borderColor: "#E9E3D6",
      borderColorHover: "#D8CCB5",
      textPrimary: "#332C24",
      textSecondary: "#4D4539",
      textTertiary: "#6F6656",
      textMuted: "#8E8575",
      colorAccent: "#C19E6D",
      colorAccentHover: "#D9B887",
      shadowCard: "0 8px 24px -6px rgba(51, 44, 36, 0.05), 0 1px 2px rgba(51, 44, 36, 0.02)"
    },
    woodGrain: {
      patternType: "satin-maple",
      opacity: 0.04,
      color1: "#E8DEC9",
      color2: "#C19E6D"
    }
  },
  {
    id: "mahogany",
    name: "Mahogany",
    type: "dark",
    tagline: "Deep Cuban-style reddish-brown solid mahogany paneling with antiqued gold hardware.",
    accentLabel: "Muted Gold",
    accentPreview: "#C59755",
    colors: {
      bgApp: "#150C0A",
      bgCard: "#231411",
      bgCardHover: "#301D19",
      bgInput: "#1B0F0C",
      borderColor: "#3D2520",
      borderColorHover: "#54332D",
      textPrimary: "#FAF4F2",
      textSecondary: "#D9BDB5",
      textTertiary: "#B4958D",
      textMuted: "#8F7068",
      colorAccent: "#C59755",
      colorAccentHover: "#DCB174",
      shadowCard: "0 12px 36px -12px rgba(0, 0, 0, 0.8), 0 2px 8px rgba(0, 0, 0, 0.4)"
    },
    woodGrain: {
      patternType: "mahogany",
      opacity: 0.05,
      color1: "#4F261F",
      color2: "#C59755"
    }
  },
  {
    id: "claro-walnut",
    name: "Claro Walnut",
    type: "dark",
    tagline: "Highly sought-after luxury Claro Walnut from northern California. Gorgeous chocolate marbling and copper-bronze accents.",
    accentLabel: "Claro Bronze",
    accentPreview: "#A87C53",
    colors: {
      bgApp: "#110D0B",
      bgCard: "#1D1612",
      bgCardHover: "#29201B",
      bgInput: "#15100E",
      borderColor: "#352A24",
      borderColorHover: "#493A32",
      textPrimary: "#FAF6F4",
      textSecondary: "#D9C7BD",
      textTertiary: "#B4A196",
      textMuted: "#8B7970",
      colorAccent: "#A87C53",
      colorAccentHover: "#C4986C",
      shadowCard: "0 12px 36px -10px rgba(0, 0, 0, 0.9), 0 2px 8px rgba(0, 0, 0, 0.4)"
    },
    woodGrain: {
      patternType: "claro-walnut",
      opacity: 0.06,
      color1: "#3D2B21",
      color2: "#A87C53"
    }
  },
  {
    id: "olive-ash",
    name: "Olive Ash",
    type: "light",
    tagline: "Breathtaking light olive ash burl. Silky ash-white hues interspersed with organic sage-green wood bands.",
    accentLabel: "Olive Sage",
    accentPreview: "#878E65",
    colors: {
      bgApp: "#F5F3EC",
      bgCard: "#FFFFFF",
      bgCardHover: "#FAF8F4",
      bgInput: "#FAF8F4",
      borderColor: "#E3DFD3",
      borderColorHover: "#CECAB9",
      textPrimary: "#292921",
      textSecondary: "#414238",
      textTertiary: "#606254",
      textMuted: "#7E8070",
      colorAccent: "#878E65",
      colorAccentHover: "#9DA57A",
      shadowCard: "0 10px 30px -10px rgba(135, 142, 101, 0.1), 0 1px 3px rgba(0, 0, 0, 0.02)"
    },
    woodGrain: {
      patternType: "olive-ash",
      opacity: 0.05,
      color1: "#D2CCA9",
      color2: "#878E65"
    }
  },
  {
    id: "santos-rosewood",
    name: "Santos Rosewood",
    type: "dark",
    tagline: "Strikingly dense South American Santos rosewood. Incredibly dark reddish lines set against warm espresso finishes.",
    accentLabel: "Espresso Copper",
    accentPreview: "#AD4F4F",
    colors: {
      bgApp: "#0E0909",
      bgCard: "#1B1111",
      bgCardHover: "#281A1A",
      bgInput: "#120B0B",
      borderColor: "#332222",
      borderColorHover: "#483030",
      textPrimary: "#FAF5F5",
      textSecondary: "#D9BEBE",
      textTertiary: "#B49393",
      textMuted: "#8F6E6E",
      colorAccent: "#AD4F4F",
      colorAccentHover: "#C76868",
      shadowCard: "0 12px 36px -12px rgba(0, 0, 0, 0.9), 0 2px 8px rgba(0, 0, 0, 0.5)"
    },
    woodGrain: {
      patternType: "santos-rosewood",
      opacity: 0.06,
      color1: "#4E2121",
      color2: "#AD4F4F"
    }
  }
];

export function getThemeById(id: string): PremiumTheme {
  return PREMIUM_THEMES.find((t) => t.id === id) || PREMIUM_THEMES[0];
}

/**
 * Calculates the relative luminance of a color (represented as a Hex string).
 * WCAG 2.0 relative luminance formula.
 */
export function getLuminance(hex: string): number {
  let c = hex.replace(/^#/, "");
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const rgb = parseInt(c, 16);
  if (isNaN(rgb)) return 0; // fallback if invalid

  const r = (rgb >> 16) & 0xff;
  const g = (rgb >> 8) & 0xff;
  const b = (rgb >> 0) & 0xff;

  const [rl, gl, bl] = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

/**
 * Calculates the contrast ratio between two colors.
 * WCAG 2.0 contrast ratio formula: (L1 + 0.05) / (L2 + 0.05).
 */
export function getContrastRatio(color1: string, color2: string): number {
  const lum1 = getLuminance(color1);
  const lum2 = getLuminance(color2);
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

/**
 * Selects the highest contrast foreground color against a background color,
 * starting with a default preferred option, and falling back to light/dark extremes if needed.
 */
export function getBestContrastColor(background: string, defaultColor: string, targetRatio: number = 4.5): string {
  // If the default preferred color already passes contrast requirements, keep it!
  if (getContrastRatio(background, defaultColor) >= targetRatio) {
    return defaultColor;
  }
  // Otherwise, choose the absolute best fallback between high-contrast white and dark charcoal
  const whiteContrast = getContrastRatio(background, "#FAFBFD");
  const darkContrast = getContrastRatio(background, "#110D0B");
  return whiteContrast > darkContrast ? "#FAFBFD" : "#110D0B";
}

/**
 * Helper to get readable text color based on background.
 */
export function getReadableTextColor(background: string, defaultColor: string = "#FAFBFD"): string {
  return getBestContrastColor(background, defaultColor, 4.5);
}

/**
 * Helper to get readable icon color based on background.
 */
export function getReadableIconColor(background: string, defaultColor: string = "#D4AF37"): string {
  return getBestContrastColor(background, defaultColor, 3.5);
}

/**
 * Helper to get readable border color based on background.
 */
export function getReadableBorderColor(background: string, defaultColor: string = "#332E29"): string {
  return getBestContrastColor(background, defaultColor, 2.0);
}

/**
 * Injects frosted glass CSS variables into document root based on theme card colors and opacity settings.
 */
export function injectFrostedGlassVariables(
  bgCardHex: string,
  bgCardHoverHex: string,
  cardOpacity: number = 0.60,
  woodGrainOpacity: number = 0.22
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  const bgCardGlass = hexToRgba(bgCardHex, cardOpacity);
  const hoverOpacity = Math.min(1, cardOpacity + 0.15);
  const bgCardHoverGlass = hexToRgba(bgCardHoverHex, hoverOpacity);

  root.style.setProperty("--bg-card-glass", bgCardGlass);
  root.style.setProperty("--bg-card-hover-glass", bgCardHoverGlass);
  root.style.setProperty("--card-opacity", String(cardOpacity));
  root.style.setProperty("--wood-grain-opacity", String(woodGrainOpacity));
}

/**
 * Dynamically computes and applies all semantic design-system variables as CSS properties on document.documentElement.
 * Scopes root, card, and input variables independently to guarantee perfect legibility inside every container.
 */
export function applyThemeSemanticTokens(settings: {
  theme: "light" | "dark";
  accentColor: string;
  premiumThemeId?: string;
  cardOpacity?: number;
  woodGrainOpacity?: number;
}) {
  const activeThemeId = settings.premiumThemeId || (settings.theme === "light" ? "cherry" : "concert-ebony");
  const theme = getThemeById(activeThemeId);
  const root = document.documentElement;

  // Active base colors from theme definition
  const bgApp = theme.colors.bgApp;
  const bgCard = theme.colors.bgCard;
  const bgCardHover = theme.colors.bgCardHover;
  const bgInput = theme.colors.bgInput;
  const borderColor = theme.colors.borderColor;
  const borderColorHover = theme.colors.borderColorHover;
  const defaultTextPrimary = theme.colors.textPrimary;
  const defaultTextSecondary = theme.colors.textSecondary;
  const defaultTextMuted = theme.colors.textMuted;
  const defaultTextTertiary = theme.colors.textTertiary;

  const accentColor = settings.accentColor || theme.colors.colorAccent;
  const accentColorHover = settings.accentColor === theme.colors.colorAccent 
    ? theme.colors.colorAccentHover 
    : `${accentColor}dd`;

  const cardOpacity = settings.cardOpacity !== undefined ? settings.cardOpacity : 0.60;
  const woodGrainOpacity = settings.woodGrainOpacity !== undefined ? settings.woodGrainOpacity : 0.22;

  // Inject frosted glass RGBA variables
  injectFrostedGlassVariables(bgCard, bgCardHover, cardOpacity, woodGrainOpacity);

  // Apply classic variables for backward compatibility
  root.style.setProperty("--bg-app", bgApp);
  root.style.setProperty("--bg-card", bgCard);
  root.style.setProperty("--bg-card-hover", bgCardHover);
  root.style.setProperty("--bg-input", bgInput);
  root.style.setProperty("--border-color", borderColor);
  root.style.setProperty("--border-color-hover", borderColorHover);
  root.style.setProperty("--text-primary", defaultTextPrimary);
  root.style.setProperty("--text-secondary", defaultTextSecondary);
  root.style.setProperty("--text-tertiary", defaultTextTertiary);
  root.style.setProperty("--text-muted", defaultTextMuted);
  root.style.setProperty("--color-accent", accentColor);
  root.style.setProperty("--color-accent-hover", accentColorHover);
  root.style.setProperty("--shadow-card", theme.colors.shadowCard);

  // Core semantic tokens mappings (Surface Colors)
  root.style.setProperty("--app-background", bgApp);
  root.style.setProperty("--page-background", bgApp);
  root.style.setProperty("--surface", bgCard);
  root.style.setProperty("--surface-secondary", bgCardHover);
  root.style.setProperty("--surface-elevated", bgCardHover);
  root.style.setProperty("--surface-overlay", theme.type === "light" ? "#FCFAF7" : "#1B1715");
  root.style.setProperty("--input-background", bgInput);
  root.style.setProperty("--card-background", bgCard);
  root.style.setProperty("--modal-background", bgCard);
  root.style.setProperty("--sidebar-background", bgApp);

  // Contrast-based automated calculations:
  // Root level text colors (for app background)
  const rootTextPrimary = getBestContrastColor(bgApp, defaultTextPrimary, 4.5);
  const rootTextSecondary = getBestContrastColor(bgApp, defaultTextSecondary, 4.0);
  const rootTextMuted = getBestContrastColor(bgApp, defaultTextMuted, 3.0);

  // Card level text colors (for card background)
  const cardTextPrimary = getBestContrastColor(bgCard, defaultTextPrimary, 4.5);
  const cardTextSecondary = getBestContrastColor(bgCard, defaultTextSecondary, 4.0);
  const cardTextMuted = getBestContrastColor(bgCard, defaultTextMuted, 3.0);

  // Input level text colors (for input background)
  const inputTextPrimary = getBestContrastColor(bgInput, defaultTextPrimary, 4.5);
  const inputTextSecondary = getBestContrastColor(bgInput, defaultTextSecondary, 4.0);
  const inputTextMuted = getBestContrastColor(bgInput, defaultTextMuted, 3.0);

  // Inject root, card, and input variants as variables
  root.style.setProperty("--root-text-primary", rootTextPrimary);
  root.style.setProperty("--root-text-secondary", rootTextSecondary);
  root.style.setProperty("--root-text-muted", rootTextMuted);

  root.style.setProperty("--card-text-primary", cardTextPrimary);
  root.style.setProperty("--card-text-secondary", cardTextSecondary);
  root.style.setProperty("--card-text-muted", cardTextMuted);

  root.style.setProperty("--input-text-primary", inputTextPrimary);
  root.style.setProperty("--input-text-secondary", inputTextSecondary);
  root.style.setProperty("--input-text-muted", inputTextMuted);

  // Accent and Interactive
  const textOnAccent = getBestContrastColor(accentColor, "#FFFFFF", 4.5);
  root.style.setProperty("--text-on-accent", textOnAccent);

  root.style.setProperty("--accent", accentColor);
  root.style.setProperty("--accent-hover", accentColorHover);
  root.style.setProperty("--accent-pressed", theme.type === "light" ? `${accentColor}cc` : `${accentColor}ee`);
  root.style.setProperty("--accent-disabled", theme.type === "light" ? "#E3DFD3" : "#2E2824");

  // Primary Buttons
  root.style.setProperty("--primary-button-background", accentColor);
  root.style.setProperty("--primary-button-text", textOnAccent);

  // Secondary Buttons
  root.style.setProperty("--secondary-button-background", bgCardHover);
  root.style.setProperty("--secondary-button-text", getBestContrastColor(bgCardHover, defaultTextPrimary, 4.5));

  // Destructive Buttons
  const destBg = theme.type === "light" ? "#DC2626" : "#EF4444";
  root.style.setProperty("--destructive-button-background", destBg);
  root.style.setProperty("--destructive-button-text", getBestContrastColor(destBg, "#FFFFFF", 4.5));

  // Status variables (Semantic standard values)
  root.style.setProperty("--success", "#10B981");
  root.style.setProperty("--warning", "#F59E0B");
  root.style.setProperty("--error", "#EF4444");
  root.style.setProperty("--info", "#3B82F6");

  // Status text colors with high contrast against the app background
  root.style.setProperty("--text-success", getBestContrastColor(bgApp, "#10B981", 4.5));
  root.style.setProperty("--text-warning", getBestContrastColor(bgApp, "#F59E0B", 4.5));
  root.style.setProperty("--text-danger", getBestContrastColor(bgApp, "#EF4444", 4.5));

  // Map markers
  root.style.setProperty("--played-pin", accentColor);
  root.style.setProperty("--seen-pin", theme.type === "light" ? "#4B5563" : "#9CA3AF");
  root.style.setProperty("--cluster-background", accentColor);
  root.style.setProperty("--cluster-text", textOnAccent);

  // Charts
  root.style.setProperty("--chart-text", cardTextSecondary);
  root.style.setProperty("--chart-grid", getBestContrastColor(bgCard, borderColor, 1.5));
  root.style.setProperty("--chart-axis", cardTextMuted);
  root.style.setProperty("--chart-background", bgCard);

  // Analytics
  root.style.setProperty("--analytics-text", cardTextPrimary);
  root.style.setProperty("--analytics-secondary", cardTextSecondary);
  root.style.setProperty("--analytics-border", getBestContrastColor(bgCard, borderColor, 2.0));

  // Achievements
  root.style.setProperty("--achievement-title", cardTextPrimary);
  root.style.setProperty("--achievement-subtitle", cardTextSecondary);
  root.style.setProperty("--achievement-border", getBestContrastColor(bgCard, borderColor, 1.8));

  // Navigation bar
  const navBg = theme.type === "light" ? "#FAF8F5" : "#0A0A0A";
  root.style.setProperty("--nav-background", navBg);
  root.style.setProperty("--nav-text", getBestContrastColor(navBg, defaultTextSecondary, 4.5));
  root.style.setProperty("--nav-selected", accentColor);
  root.style.setProperty("--nav-unselected", getBestContrastColor(navBg, defaultTextMuted, 4.0));
}
