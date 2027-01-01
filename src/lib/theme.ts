/**
 * Appearance: System / Light / Dark (Jakob audit macro 13).
 *
 * Components keep their light colors as the fallback of a token, e.g.
 * `background: var(--theme-surface, #fff)`. Light mode defines only
 * LIGHT_THEME_TOKENS; dark mode defines them all on <html> from
 * DARK_THEME_TOKENS below. The resolved theme lives on
 * `<html data-theme="light|dark">`, set before first paint by the inline
 * script in Layout.astro (which cannot import this module, so it repeats
 * THEME_STORAGE_KEY by hand; theme.test.ts keeps the two in step).
 *
 * Plain module, not `.svelte.ts`, so the bun unit suite and Map.svelte can
 * both use it; Svelte consumers subscribe with onThemeChange().
 */

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "room-tba:theme";
/** Fired on window whenever the resolved theme may have changed. */
export const THEME_CHANGE_EVENT = "room-tba:themechange";

export const THEME_PREFERENCES: readonly ThemePreference[] = [
  "system",
  "light",
  "dark",
];

export function parseThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemDark: boolean,
): ResolvedTheme {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}

export function readThemePreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function systemPrefersDark(): boolean {
  return (
    typeof matchMedia === "function" &&
    matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function getResolvedTheme(): ResolvedTheme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset["theme"] === "dark"
    ? "dark"
    : "light";
}

/** Persist the choice and repaint immediately. */
export function setThemePreference(preference: ThemePreference): void {
  try {
    if (preference === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Private mode: still apply for this page view.
  }
  document.documentElement.dataset["theme"] = resolveTheme(
    preference,
    systemPrefersDark(),
  );
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

/** Subscribe to resolved-theme changes. Returns an unsubscribe function. */
export function onThemeChange(
  listener: (theme: ResolvedTheme) => void,
): () => void {
  const handler = () => listener(getResolvedTheme());
  window.addEventListener(THEME_CHANGE_EVENT, handler);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, handler);
}

/**
 * Dark values for every `--theme-*` token the components reference. Warm
 * neutrals to sit with the maroon brand. Text pairs are held to WCAG AA
 * (4.5:1) on every surface in theme.test.ts. The maroon brand (#7b1113) is
 * ~1.4:1 on these surfaces, so maroon text/icons use the lighter tint
 * `accent-text`, and filled maroon buttons use a brighter `accent-fill` that
 * still carries white text above 4.5:1.
 */
export const DARK_THEME_TOKENS = {
  page: "#0c0a09",
  surface: "#1d1816",
  "surface-2": "#2b2422",
  "surface-3": "#382f2c",
  "surface-translucent": "rgb(29 24 22 / 0.9)",
  "surface-faint": "rgb(29 24 22 / 0.35)",
  text: "#f3f1f1",
  "text-2": "#cec6c3",
  "text-muted": "#aba09c",
  "text-faint": "#8e8580",
  border: "#2b2422",
  "border-strong": "#7a716d",
  "accent-text": "#ffa4a0",
  "accent-soft": "#4b1210",
  "accent-border": "#8a4a44",
  "accent-fill": "#bf3d37",
  "danger-text": "#f28888",
  "amber-text": "#f0b44c",
  "amber-soft": "#3a3020",
  "amber-border": "#7a6233",
  "green-text": "#66cc90",
  "green-soft": "#1d332b",
  "green-border": "#3c6b58",
  "blue-text": "#7ebff1",
  "blue-soft": "#1f2b3d",
  "blue-border": "#40597d",
  "purple-text": "#d7b4f2",
  "purple-soft": "#33263d",
  "purple-border": "#634a78",
  // Campus map redesign. Names and values match Dev Mode in Figma.
  soft: "#2b2422",
  line: "#473c39",
  "line-strong": "#7c6d67",
  "action-hover": "#9c2a26",
  "action-pressed": "#791a18",
  "action-soft-hover": "#611413",
  focus: "#51a2ff",
  "pin-class": "#ec7069",
  "on-pin-class": "#2a0908",
  "pin-dorm": "#66cc90",
  "pin-place": "#d8d2d0",
  "pin-event": "#c27aff",
  "on-pin": "#1d1816",
  "pin-ring": "#1d1816",
  you: "#51a2ff",
} as const;

export type ThemeToken = keyof typeof DARK_THEME_TOKENS;

/** Tokens shared with GradeSim (gradesim-website src/lib/styles/tokens.css). */
export const LIGHT_THEME_TOKENS: Partial<Record<ThemeToken, string>> = {
  text: "#1d1816",
  "text-2": "#5b4f4b",
  "text-muted": "#5b4f4b",
  page: "#f3f1f1",
  surface: "#ffffff",
  "surface-2": "#ffffff",
  "surface-3": "#e8e4e3",
  "accent-text": "#821e1c",
  "accent-fill": "#791a18",
  "accent-soft": "#fff2f1",
  border: "#e8e4e3",
  "danger-text": "#b12525",
  "amber-text": "#8a5d0f",
  "green-text": "#1a7440",
  "blue-text": "#2962a3",
  soft: "#f3f1f1",
  line: "#e8e4e3",
  "line-strong": "#7c6d67",
  "action-hover": "#9c2a26",
  "action-pressed": "#4b1210",
  "action-soft-hover": "#ffe3e1",
  focus: "#155dfc",
  "pin-class": "#791a18",
  "on-pin-class": "#ffffff",
  "pin-dorm": "#1a7440",
  "pin-place": "#5b4f4b",
  "pin-event": "#63149d",
  "on-pin": "#ffffff",
  "pin-ring": "#ffffff",
  you: "#155dfc",
};

const tokenDecls = (tokens: Partial<Record<ThemeToken, string>>) =>
  Object.entries(tokens)
    .map(([name, value]) => `--theme-${name}:${value};`)
    .join("");

/**
 * CSS for the light and dark tokens. Dark is screen only, so printing a page
 * always comes out light. Dark is scoped to app pages (data-app-page); static
 * pages such as /donate still have only light styles.
 */
export function themeCss(): string {
  const decls = tokenDecls(DARK_THEME_TOKENS);
  return (
    `:root{${tokenDecls(LIGHT_THEME_TOKENS)}}` +
    "@media screen{" +
    `:root[data-theme="dark"][data-app-page]{color-scheme:dark;${decls}}` +
    ':root[data-theme="dark"][data-app-page] body{background:var(--theme-surface);color:var(--theme-text);}' +
    "}"
  );
}
