// Stored in localStorage and applied as <html data-theme>; only the signed-in panel follows it
export type Theme = "light" | "dark";

export const THEME_KEY = "tf-brand-theme";

// First visit, nothing stored: the panel's original dark look
export const DEFAULT_THEME: Theme = "dark";

// Browser chrome colour (the phone status bar) per theme
export const THEME_COLOR: Record<Theme, string> = { dark: "#010214", light: "#f4f4f2" };

// Runs before first paint so light pages never flash dark; mirrors useTheme.tsx
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});t=t==="light"||t==="dark"?t:${JSON.stringify(DEFAULT_THEME)};document.documentElement.setAttribute("data-theme",t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="light"?${JSON.stringify(THEME_COLOR.light)}:${JSON.stringify(THEME_COLOR.dark)})}catch(e){}})()`;
