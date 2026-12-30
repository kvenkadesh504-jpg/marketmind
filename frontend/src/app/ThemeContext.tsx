import { useEffect, useState, type ReactNode } from 'react';
import { THEME_OPTIONS, ThemeContext, type ThemeMode } from './themeContextDef';

const STORAGE_KEY = 'marketmind-emerald-atelier-theme';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'emerald-atelier';
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return THEME_OPTIONS.some((opt) => opt.id === saved) ? (saved as ThemeMode) : 'emerald-atelier';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = THEME_OPTIONS.find((opt) => opt.id === theme)?.isDark ?? false;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', isDark);
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = () =>
    setThemeState((prev) => {
      if (prev === 'light') return 'dark';
      if (prev === 'dark') return 'light';
      if (prev === 'cobalt') return 'emerald-noir';
      return 'cobalt';
    });

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme: setThemeState }}>
      {children}
    </ThemeContext.Provider>
  );
}
