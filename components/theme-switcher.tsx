'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { Palette } from 'lucide-react'
import {
  BACKGROUND_THEMES,
  BACKGROUND_THEME_EVENT,
  BACKGROUND_THEME_STORAGE_KEY,
  DEFAULT_BACKGROUND_THEME,
  isBackgroundTheme,
  setBackgroundTheme,
  type BackgroundThemeId,
} from '@/lib/background-themes'
import { sandbox } from '@/lib/sandbox/store'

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
    setBackgroundTheme(initial)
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
    const applied = setBackgroundTheme(id)
    setTheme(applied.id)
    sandbox.toast(`Theme switched to ${applied.name}`, 'info')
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
