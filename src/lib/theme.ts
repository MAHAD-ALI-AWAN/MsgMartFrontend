// The app's colour themes. Each is two scales the whole UI is built from:
// "shade" for surfaces and greys (950 is the page) and "brand" for the theme colour.
// A theme is applied by setting these as CSS variables on <html>.

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

export interface Theme {
  id: string;
  name: string;
  /** Eleven colours each, from 50 to 950. */
  shade: readonly string[];
  brand: readonly string[];
}

export const THEMES: readonly Theme[] = [
  {
    id: "midnight",
    name: "Midnight",
    shade: ["#f5f7fc", "#e8ecf6", "#d3d9eb", "#b4bdd8", "#8e98ba", "#67729a", "#464f74", "#313a5c", "#222b47", "#161e35", "#0d1326"],
    brand: ["#f3f0ff", "#e7e1ff", "#d0c5ff", "#b5a5ff", "#9c86ff", "#8569fb", "#6e50ea", "#5b40c8", "#49349f", "#3a2c7c", "#22194b"],
  },
  {
    id: "ocean",
    name: "Ocean",
    shade: ["#f5f9fa", "#e9f1f2", "#d4e3e6", "#b1cacf", "#84a6ad", "#557f89", "#315e69", "#1f4650", "#14333b", "#0c252c", "#071a1f"],
    brand: ["#f0fdfa", "#ccfbf1", "#99f6e4", "#5eead4", "#2dd4bf", "#14b8a6", "#0f766e", "#0e6a63", "#115e59", "#134e4a", "#042f2e"],
  },
  {
    id: "royal",
    name: "Royal",
    shade: ["#f6f8fb", "#edf1f6", "#d9e0eb", "#bcc7da", "#93a2bf", "#64779c", "#3c5178", "#283a5c", "#1a2742", "#111b31", "#0a1222"],
    brand: ["#eff6ff", "#dbeafe", "#bfdbfe", "#93c5fd", "#60a5fa", "#3b82f6", "#2563eb", "#1d4ed8", "#1e40af", "#1e3a8a", "#172554"],
  },
  {
    id: "rose",
    name: "Rose",
    shade: ["#faf7fa", "#f3edf3", "#e6dae6", "#d1bfd1", "#b198b2", "#8a6c8c", "#624665", "#47304a", "#332135", "#251626", "#1a0f1a"],
    brand: ["#fdf2f8", "#fce7f3", "#fbcfe8", "#f9a8d4", "#f472b6", "#ec4899", "#c81e6c", "#be185d", "#9d174d", "#831843", "#500724"],
  },
  {
    id: "forest",
    name: "Forest",
    shade: ["#f6f9f8", "#edf2f0", "#dae4e0", "#bccbc6", "#91a8a0", "#627d74", "#3d5850", "#283f38", "#1a2c27", "#111f1b", "#0b1512"],
    brand: ["#ecfdf5", "#d1fae5", "#a7f3d0", "#6ee7b7", "#34d399", "#10b981", "#047857", "#046c4f", "#065f46", "#064e3b", "#022c22"],
  },
  {
    id: "sunset",
    name: "Sunset",
    shade: ["#faf7f5", "#f3eeea", "#e5dbd5", "#cfc0b7", "#ae9a8f", "#866e62", "#5f4a3f", "#44342b", "#30241e", "#221915", "#17110e"],
    brand: ["#fff7ed", "#ffedd5", "#fed7aa", "#fdba74", "#fb923c", "#f97316", "#c2410c", "#9a3412", "#7c2d12", "#6b2710", "#431407"],
  },
];

export const DEFAULT_THEME = "midnight";
export const THEME_KEY = "msgmart:theme";
export const THEME_STEPS = STEPS;

/** Shared by the page script that runs before React, so the first paint has the right colours. */
export function applyTheme(themes: readonly Theme[], id: string, steps: readonly number[]) {
  const theme = themes.find((item) => item.id === id) ?? themes[0];
  const root = document.documentElement;
  steps.forEach((step, index) => {
    root.style.setProperty(`--color-shade-${step}`, theme.shade[index]);
    root.style.setProperty(`--color-brand-${step}`, theme.brand[index]);
  });
  root.dataset.theme = theme.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.shade[10]);
}

/** A script for <head>: applies the saved theme before anything is drawn. */
export const themeScript = `(function(){try{var raw=localStorage.getItem(${JSON.stringify(THEME_KEY)});(${applyTheme.toString()})(${JSON.stringify(THEMES)},raw?JSON.parse(raw):${JSON.stringify(DEFAULT_THEME)},${JSON.stringify(STEPS)})}catch(e){}})()`;
