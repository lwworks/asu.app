import type { Theme } from "@/livestore/schema/ui-settings";

/**
 * The theme lives in the LiveStore ui settings, which load only after sign-in.
 * A copy in localStorage lets the inline script in index.html apply it before
 * the first paint (and on pages outside the store, like sign-in).
 */
export const THEME_STORAGE_KEY = "asu-theme";

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

const resolve = (theme: Theme) =>
  theme === "system" ? (darkQuery().matches ? "dark" : "light") : theme;

const apply = (theme: Theme) => {
  const resolved = resolve(theme);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
};

/** Applies the theme to <html> and follows the OS while it is "system". */
export function applyTheme(theme: Theme): () => void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked: the theme still applies once the store has loaded.
  }
  apply(theme);
  if (theme !== "system") return () => {};
  const query = darkQuery();
  const onChange = () => apply(theme);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
