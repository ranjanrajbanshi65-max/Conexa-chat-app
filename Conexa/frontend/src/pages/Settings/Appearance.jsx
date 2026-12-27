import { DEFAULTS } from "./settingsConfig";
import "./Settings.css";

export const CACHE_KEY = "conexa_settings";

export function readCache() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(CACHE_KEY) || "{}") }; }
  catch { return { ...DEFAULTS }; }
}

// Puts the theme on <html>, so the whole app can use the CSS variables.
export function applyAppearance(v = readCache()) {
  const root = document.documentElement;
  const theme = v.appearance_theme.toLowerCase().replace(" ", "-");
  root.dataset.theme = theme;
  root.classList.toggle("dark", theme !== "light");
  root.classList.toggle("cx-contrast", v.accessibility_high_contrast_mode);
  root.classList.toggle("cx-still", v.accessibility_reduced_motion);
  root.classList.toggle("cx-focus", v.accessibility_clear_focus_indicators);
  root.style.setProperty("--cx-accent", v.appearance_custom_accent_color);
  root.style.setProperty("--cx-chat", v.appearance_customize_chat_background);
  root.style.setProperty("--cx-bubble", v.appearance_customize_message_bubble_colors);
  const base = { Small: 14, Medium: 16, Large: 18 }[v.appearance_font_size_selection] || 16;
  const zoom = parseInt(v.accessibility_adjustable_font_size, 10) / 100;
  root.style.fontSize = `${base * zoom + (v.accessibility_larger_text ? 2 : 0)}px`;
}