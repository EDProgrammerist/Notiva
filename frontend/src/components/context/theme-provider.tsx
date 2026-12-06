import { useEffect, useState, type ReactNode } from 'react'
import { readTheme, systemThemeQuery, ThemeContext, themeStorageKey, type Theme } from '@/lib/theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, updateTheme] = useState(readTheme)

  useEffect(() => {
    const system = matchMedia(systemThemeQuery)
    function applyTheme() {
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && system.matches))
    }

    applyTheme()
    if (theme !== 'system') return

    system.addEventListener('change', applyTheme)
    return () => system.removeEventListener('change', applyTheme)
  }, [theme])

  function setTheme(next: Theme) {
    updateTheme(next)
    try {
      localStorage.setItem(themeStorageKey, next)
    } catch {
      // A private browsing session can still use the selected theme.
    }
  }

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
}
