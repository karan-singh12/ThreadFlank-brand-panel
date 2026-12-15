/**
 * The brand panel's light / dark theme. The choice lives in localStorage and is applied as
 * <html data-theme="light|dark">; globals.css swaps the colour tokens on that attribute.
 * Only the signed-in brand panel follows it: the landing page and auth screens stay dark.
 */
export type Theme = "light" | "dark";

export const THEME_KEY = "tf-brand-theme";

/** First visit, nothing stored: the panel's original dark look. */
export const DEFAULT_THEME: Theme = "dark";

/** Browser chrome colour (the phone status bar) per theme. */
export const THEME_COLOR: Record<Theme, string> = { dark: "#010214", light: "#f4f4f2" };

/**
 * Runs while the HTML is parsed, before the first paint, so a light-theme page never flashes dark.
 * Mirrors readStoredTheme() and applyTheme() in useTheme.tsx.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});t=t==="light"||t==="dark"?t:${JSON.stringify(DEFAULT_THEME)};document.documentElement.setAttribute("data-theme",t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="light"?${JSON.stringify(THEME_COLOR.light)}:${JSON.stringify(THEME_COLOR.dark)})}catch(e){}})()`;
