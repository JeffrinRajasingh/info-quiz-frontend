import { createContext, useLayoutEffect, useState } from 'react'

const THEME_STORAGE_KEY = 'info-quiz-theme'

const themeOptions = [
  {
    id: 'amethyst',
    label: 'Amethyst',
    note: 'Soft violet glow',
    preview: ['#8b5cf6', '#c084fc', '#6d28d9'],
  },
  {
    id: 'indigo',
    label: 'Indigo',
    note: 'Classic navy luxury',
    preview: ['#243b6b', '#5d77a9', '#c8a96b'],
  },
  {
    id: 'forest',
    label: 'Forest',
    note: 'Calm green balance',
    preview: ['#4f7a65', '#79a08f', '#2f4858'],
  },
  {
    id: 'midnight',
    label: 'Midnight',
    note: 'Moody plum contrast',
    preview: ['#6e4b8b', '#9b74b5', '#1f2340'],
  },
]

const supportedThemeIds = new Set(themeOptions.map((theme) => theme.id))

function readStoredTheme() {
  if (typeof window === 'undefined') {
    return themeOptions[0].id
  }

  const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
  return supportedThemeIds.has(storedTheme) ? storedTheme : themeOptions[0].id
}

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(readStoredTheme)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = themeId
    window.localStorage.setItem(THEME_STORAGE_KEY, themeId)
  }, [themeId])

  const activeTheme = themeOptions.find((theme) => theme.id === themeId) ?? themeOptions[0]

  const value = {
    activeTheme,
    themeId,
    themes: themeOptions,
    setTheme: setThemeId,
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export { ThemeContext }
