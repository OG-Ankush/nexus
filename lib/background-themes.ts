export const BACKGROUND_THEME_IDS = ['cyan', 'amber', 'crimson', 'neon'] as const

export type BackgroundThemeId = (typeof BACKGROUND_THEME_IDS)[number]

export type ThemeCssVars = {
  '--bg-canvas': string
  '--bg-surface': string
  '--bg-elevated': string
  '--border-subtle': string
  '--accent-primary': string
  '--accent-soft': string
  '--accent-ring': string
}

export type BackgroundTheme = {
  id: BackgroundThemeId
  label: string
  modeLabel: string
  description: string
  themeColor: string
  swatch: {
    base: string
    surface: string
    accent: string
  }
  cssVars: ThemeCssVars
  isDefault?: boolean
}

export const DEFAULT_BACKGROUND_THEME: BackgroundThemeId = 'cyan'
export const BACKGROUND_THEME_STORAGE_KEY = 'nexus-background-theme'

export const BACKGROUND_THEMES: readonly BackgroundTheme[] = [
  {
    id: 'cyan',
    label: 'Telemetry Cyan',
    modeLabel: 'BASELINE',
    description: 'Deep navy ops canvas with high-clarity cyan telemetry accents',
    themeColor: '#090d16',
    swatch: {
      base: '#090d16',
      surface: '#0f172a',
      accent: '#06b6d4',
    },
    cssVars: {
      '--bg-canvas': '#090d16',
      '--bg-surface': '#0f172a',
      '--bg-elevated': '#152038',
      '--border-subtle': 'rgba(56, 189, 248, 0.16)',
      '--accent-primary': '#06b6d4',
      '--accent-soft': 'rgba(6, 182, 212, 0.14)',
      '--accent-ring': 'rgba(6, 182, 212, 0.36)',
    },
    isDefault: true,
  },
  {
    id: 'amber',
    label: 'Vault Amber',
    modeLabel: 'CAUTION',
    description: 'Warm obsidian surface with controlled amber lock & inspection cues',
    themeColor: '#120c07',
    swatch: {
      base: '#120c07',
      surface: '#1b120b',
      accent: '#f59e0b',
    },
    cssVars: {
      '--bg-canvas': '#120c07',
      '--bg-surface': '#1b120b',
      '--bg-elevated': '#26190f',
      '--border-subtle': 'rgba(245, 158, 11, 0.18)',
      '--accent-primary': '#f59e0b',
      '--accent-soft': 'rgba(245, 158, 11, 0.14)',
      '--accent-ring': 'rgba(245, 158, 11, 0.36)',
    },
  },
  {
    id: 'crimson',
    label: 'Alert Crimson',
    modeLabel: 'THREAT DRILL',
    description: 'Dark rose-slate backdrop tuned for high-contrast incident simulation',
    themeColor: '#12060a',
    swatch: {
      base: '#12060a',
      surface: '#1c0a11',
      accent: '#f43f5e',
    },
    cssVars: {
      '--bg-canvas': '#12060a',
      '--bg-surface': '#1c0a11',
      '--bg-elevated': '#280e18',
      '--border-subtle': 'rgba(244, 63, 94, 0.18)',
      '--accent-primary': '#f43f5e',
      '--accent-soft': 'rgba(244, 63, 94, 0.14)',
      '--accent-ring': 'rgba(244, 63, 94, 0.36)',
    },
  },
  {
    id: 'neon',
    label: 'Signal Phosphor',
    modeLabel: 'SYNTH LAB',
    description: 'Deep forest-charcoal matrix with crisp phosphor green highlights',
    themeColor: '#040908',
    swatch: {
      base: '#040908',
      surface: '#081310',
      accent: '#39ff88',
    },
    cssVars: {
      '--bg-canvas': '#040908',
      '--bg-surface': '#081310',
      '--bg-elevated': '#0d1d18',
      '--border-subtle': 'rgba(57, 255, 136, 0.18)',
      '--accent-primary': '#39ff88',
      '--accent-soft': 'rgba(57, 255, 136, 0.12)',
      '--accent-ring': 'rgba(57, 255, 136, 0.34)',
    },
  },
]

const THEME_MAP = new Map<BackgroundThemeId, BackgroundTheme>(
  BACKGROUND_THEMES.map((theme) => [theme.id, theme]),
)

export function isBackgroundTheme(value: unknown): value is BackgroundThemeId {
  return (
    typeof value === 'string' &&
    (BACKGROUND_THEME_IDS as readonly string[]).includes(value)
  )
}

export function getBackgroundTheme(id: BackgroundThemeId): BackgroundTheme {
  return THEME_MAP.get(id) ?? THEME_MAP.get(DEFAULT_BACKGROUND_THEME)!
}

export function applyBackgroundTheme(themeId: BackgroundThemeId): BackgroundTheme {
  const theme = getBackgroundTheme(themeId)

  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.dataset.nexusTheme = theme.id

    for (const [prop, val] of Object.entries(theme.cssVars)) {
      root.style.setProperty(prop, val)
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme.themeColor)
    }
  }

  return theme
}

export function readStoredBackgroundTheme(): BackgroundThemeId {
  if (typeof window === 'undefined') return DEFAULT_BACKGROUND_THEME

  try {
    const saved = window.localStorage.getItem(BACKGROUND_THEME_STORAGE_KEY)
    return isBackgroundTheme(saved) ? saved : DEFAULT_BACKGROUND_THEME
  } catch {
    return DEFAULT_BACKGROUND_THEME
  }
}

export function persistBackgroundTheme(themeId: BackgroundThemeId): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(BACKGROUND_THEME_STORAGE_KEY, themeId)
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}