const THEMES = ["light", "dark", "purple", "emerald", "midnight-blue", "black"];

export function applyTheme(theme) {
  const name = String(theme || "").toLowerCase();
  const safe = THEMES.includes(name) ? name : "light";
  document.documentElement.setAttribute("data-theme", safe);
  localStorage.setItem("conexa_theme", safe);
}

export function loadSavedTheme() {
  applyTheme(localStorage.getItem("conexa_theme") || "light");
}