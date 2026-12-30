import { createContext } from 'react';

export type ThemeMode = 'emerald-atelier' | 'light' | 'dark' | 'cobalt' | 'emerald-noir';

export const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  swatch: string;
  isDark: boolean;
}> = [
  { id: 'emerald-atelier', label: 'Emerald Atelier', swatch: '#62B99A', isDark: true },
  { id: 'light', label: 'Terracotta Ink', swatch: '#B65338', isDark: false },
  { id: 'dark', label: 'Dark Ink', swatch: '#202124', isDark: true },
  { id: 'cobalt', label: 'Cobalt Slate', swatch: '#2563EB', isDark: false },
  { id: 'emerald-noir', label: 'Midnight Emerald', swatch: '#14B8A6', isDark: true },
];

export interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (next: ThemeMode) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);
