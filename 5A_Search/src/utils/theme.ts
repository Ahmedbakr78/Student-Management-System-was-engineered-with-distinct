export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'sms-theme';
const THEME_CHANGE_EVENT = 'sms-theme-change';

export function getCurrentTheme(): ThemeMode {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function getSavedTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';

  try {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (storedTheme === 'dark' || storedTheme === 'light') return storedTheme;
  } catch {
    return 'light';
  }

  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme: ThemeMode): ThemeMode {
  if (typeof document === 'undefined') return theme;

  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.dataset.theme = theme;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Theme still applies for the current session if persistence is unavailable.
    }
    window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_CHANGE_EVENT, { detail: theme }));
  }

  return theme;
}

export function toggleTheme(): ThemeMode {
  const nextTheme: ThemeMode = getCurrentTheme() === 'dark' ? 'light' : 'dark';
  return applyTheme(nextTheme);
}

export function onThemeChange(callback: (theme: ThemeMode) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleThemeChange = (event: Event) => {
    callback((event as CustomEvent<ThemeMode>).detail ?? getCurrentTheme());
  };

  window.addEventListener(THEME_CHANGE_EVENT, handleThemeChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange);
}
