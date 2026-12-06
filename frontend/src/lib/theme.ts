import { createContext, useContext } from 'react'

export type Theme = 'light' | 'dark' | 'system'

export const themeStorageKey = 'notiva-theme'
export const systemThemeQuery = '(prefers-color-scheme: dark)'

export const ThemeContext = createContext<{ theme: Theme; setTheme: (theme: Theme) => void } | null>(null)

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('ThemeProvider is missing.')
  return context
}

export function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(themeStorageKey)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // The system theme still works when browser storage is unavailable.
  }
  return 'system'
}
