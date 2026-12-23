'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { Palette } from 'lucide-react'
import {
  BACKGROUND_THEMES,
  BACKGROUND_THEME_EVENT,
  BACKGROUND_THEME_STORAGE_KEY,
  DEFAULT_BACKGROUND_THEME,
  getBackgroundTheme,
  isBackgroundTheme,
  type BackgroundThemeId,
} from '@/lib/background-themes'

function applyBackgroundTheme(id: BackgroundThemeId) {
  const root = document.documentElement
  root.dataset.theme = id

  const { themeColor } = getBackgroundTheme(id)
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', themeColor)
  })
}

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState<BackgroundThemeId>(DEFAULT_BACKGROUND_THEME)

  useEffect(() => {
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem(BACKGROUND_THEME_STORAGE_KEY)
    } catch {
      stored = null
    }

    const domTheme = document.documentElement.dataset.theme
    const initial = isBackgroundTheme(stored)
      ? stored
      : isBackgroundTheme(domTheme)
        ? domTheme
        : DEFAULT_BACKGROUND_THEME

    setTheme(initial)
    applyBackgroundTheme(initial)
  }, [])

  useEffect(() => {
    const onThemeChange = (event: Event) => {
      const next = (event as CustomEvent<BackgroundThemeId>).detail
      if (isBackgroundTheme(next)) setTheme(next)
    }

    window.addEventListener(BACKGROUND_THEME_EVENT, onThemeChange)
    return () => window.removeEventListener(BACKGROUND_THEME_EVENT, onThemeChange)
  }, [])

  const chooseTheme = (id: BackgroundThemeId) => {
    setTheme(id)
    applyBackgroundTheme(id)
    try {
      window.localStorage.setItem(BACKGROUND_THEME_STORAGE_KEY, id)
    } catch {
      // Theme still applies for this visit when storage is unavailable.
    }
  }

  return (
    <div className="statusbar-theme">
      <div className="theme-switch" role="group" aria-label="Background theme">
        <span className="theme-switch-label" aria-hidden="true">
          <Palette size={12} /> Theme
        </span>
        {BACKGROUND_THEMES.map((option) => {
          const selected = option.id === theme
          return (
            <button
              key={option.id}
              type="button"
              className="theme-chip"
              aria-pressed={selected}
              aria-label={`${option.name} background theme${option.isDefault ? ' (default)' : ''}`}
              title={`${option.name} — ${option.tagline}`}
              onClick={() => chooseTheme(option.id)}
              style={
                {
                  '--swatch-bg': option.swatchBg,
                  '--swatch-accent': option.swatchAccent,
                } as CSSProperties
              }
            >
              <span className="theme-chip-dot" aria-hidden="true" />
              <span className="theme-chip-name">{option.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
