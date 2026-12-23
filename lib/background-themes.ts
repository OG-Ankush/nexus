export const BACKGROUND_THEME_IDS = ['cyan', 'amber', 'crimson', 'neon'] as const

export type BackgroundThemeId = (typeof BACKGROUND_THEME_IDS)[number]

export type ThemeCssVars = {
  '--bg-canvas': string
  '--bg-surface': string
  '--bg-elevated': string
  '--bg-glass': string
  '--bg-gradient': string
  '--grid-line': string
  '--border-subtle': string
  '--border-strong': string
  '--text-primary': string
  '--text-muted': string
  '--accent-primary': string
  '--accent-secondary': string
  '--accent-soft': string
  '--accent-glow': string
  '--accent-ring': string
}

export type BackgroundTheme = {
  id: BackgroundThemeId
  /** Short color name (keeps existing homepage badges/selectors working) */
  name: string
  /** High-impact codename for hero/theme switcher */
  title: string
  /** Short operational tag */
  mode: string
  tagline: string
  themeColor: string
  swatchBg: string
  swatchAccent: string
  swatchSecondary: string
  cssVars: ThemeCssVars
  isDefault?: boolean
}

export const DEFAULT_BACKGROUND_THEME: BackgroundThemeId = 'cyan'
export const BACKGROUND_THEME_STORAGE_KEY = 'nexus-background-theme'
export const BACKGROUND_THEME_EVENT = 'nexus:theme-change'

export const BACKGROUND_THEMES: readonly BackgroundTheme[] = [
  {
    id: 'cyan',
    name: 'Cyan',
    title: 'Zero-Day Arctic',
    mode: 'OPS · BASELINE',
    tagline: 'Deep obsidian navy with ice-cyan telemetry & cool violet rim glow',
    themeColor: '#050814',
    swatchBg: '#091124',
    swatchAccent: '#06b6d4',
    swatchSecondary: '#3b82f6',
    cssVars: {
      '--bg-canvas': '#050814',
      '--bg-surface': '#0a1224',
      '--bg-elevated': '#111c36',
      '--bg-glass': 'rgba(10, 18, 36, 0.72)',
      '--bg-gradient':
        'radial-gradient(circle at 18% 0%, rgba(6, 182, 212, 0.16), transparent 46%), radial-gradient(circle at 86% 12%, rgba(59, 130, 246, 0.12), transparent 42%), linear-gradient(180deg, #050814 0%, #070d1d 100%)',
      '--grid-line': 'rgba(56, 189, 248, 0.06)',
      '--border-subtle': 'rgba(56, 189, 248, 0.16)',
      '--border-strong': 'rgba(6, 182, 212, 0.42)',
      '--text-primary': '#f1f5f9',
      '--text-muted': '#8aa4c2',
      '--accent-primary': '#06b6d4',
      '--accent-secondary': '#3b82f6',
      '--accent-soft': 'rgba(6, 182, 212, 0.14)',
      '--accent-glow': '0 0 28px rgba(6, 182, 212, 0.28)',
      '--accent-ring': 'rgba(6, 182, 212, 0.45)',
    },
    isDefault: true,
  },
  {
    id: 'amber',
    name: 'Amber',
    title: 'Solar Forge',
    mode: 'LOCK · INSPECTION',
    tagline: 'Smoked volcanic charcoal with molten gold & copper telemetry flares',
    themeColor: '#0e0905',
    swatchBg: '#1a1108',
    swatchAccent: '#f59e0b',
    swatchSecondary: '#ea580c',
    cssVars: {
      '--bg-canvas': '#0e0905',
      '--bg-surface': '#181008',
      '--bg-elevated': '#24170b',
      '--bg-glass': 'rgba(24, 16, 8, 0.76)',
      '--bg-gradient':
        'radial-gradient(circle at 20% 0%, rgba(245, 158, 11, 0.18), transparent 45%), radial-gradient(circle at 82% 10%, rgba(234, 88, 12, 0.13), transparent 42%), linear-gradient(180deg, #0e0905 0%, #140c06 100%)',
      '--grid-line': 'rgba(245, 158, 11, 0.065)',
      '--border-subtle': 'rgba(245, 158, 11, 0.18)',
      '--border-strong': 'rgba(245, 158, 11, 0.48)',
      '--text-primary': '#fef6e8',
      '--text-muted': '#c2a482',
      '--accent-primary': '#f59e0b',
      '--accent-secondary': '#ea580c',
      '--accent-soft': 'rgba(245, 158, 11, 0.15)',
      '--accent-glow': '0 0 28px rgba(245, 158, 11, 0.28)',
      '--accent-ring': 'rgba(245, 158, 11, 0.46)',
    },
  },
  {
    id: 'crimson',
    name: 'Crimson',
    title: 'Redline Breach',
    mode: 'ALERT · DRILL',
    tagline: 'Velvet obsidian with sharp rose-crimson & magenta radar sweeps',
    themeColor: '#0e0408',
    swatchBg: '#1c0810',
    swatchAccent: '#f43f5e',
    swatchSecondary: '#ec4899',
    cssVars: {
      '--bg-canvas': '#0e0408',
      '--bg-surface': '#190810',
      '--bg-elevated': '#260c18',
      '--bg-glass': 'rgba(25, 8, 16, 0.76)',
      '--bg-gradient':
        'radial-gradient(circle at 18% 0%, rgba(244, 63, 94, 0.19), transparent 46%), radial-gradient(circle at 84% 12%, rgba(236, 72, 153, 0.12), transparent 40%), linear-gradient(180deg, #0e0408 0%, #15060d 100%)',
      '--grid-line': 'rgba(244, 63, 94, 0.065)',
      '--border-subtle': 'rgba(244, 63, 94, 0.19)',
      '--border-strong': 'rgba(244, 63, 94, 0.48)',
      '--text-primary': '#fff1f3',
      '--text-muted': '#c48d9b',
      '--accent-primary': '#f43f5e',
      '--accent-secondary': '#ec4899',
      '--accent-soft': 'rgba(244, 63, 94, 0.15)',
      '--accent-glow': '0 0 30px rgba(244, 63, 94, 0.3)',
      '--accent-ring': 'rgba(244, 63, 94, 0.46)',
    },
  },
  {
    id: 'neon',
    name: 'Neon',
    title: 'Phantom Phosphor',
    mode: 'SYNTH · TERMINAL',
    tagline: 'Pitch-emerald shadow with hyper-crisp phosphor green & teal edge light',
    themeColor: '#030806',
    swatchBg: '#06140f',
    swatchAccent: '#39ff88',
    swatchSecondary: '#14b8a6',
    cssVars: {
      '--bg-canvas': '#030806',
      '--bg-surface': '#07130e',
      '--bg-elevated': '#0c2018',
      '--bg-glass': 'rgba(7, 19, 14, 0.78)',
      '--bg-gradient':
        'radial-gradient(circle at 18% 0%, rgba(57, 255, 136, 0.15), transparent 44%), radial-gradient(circle at 86% 12%, rgba(20, 184, 166, 0.12), transparent 42%), linear-gradient(180deg, #030806 0%, #050d0a 100%)',
      '--grid-line': 'rgba(57, 255, 136, 0.06)',
      '--border-subtle': 'rgba(57, 255, 136, 0.18)',
      '--border-strong': 'rgba(57, 255, 136, 0.45)',
      '--text-primary': '#ecfff4',
      '--text-muted': '#7eb899',
      '--accent-primary': '#39ff88',
      '--accent-secondary': '#14b8a6',
      '--accent-soft': 'rgba(57, 255, 136, 0.12)',
      '--accent-glow': '0 0 28px rgba(57, 255, 136, 0.25)',
      '--accent-ring': 'rgba(57, 255, 136, 0.44)',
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
    // Ignore storage errors in private browsing
  }
}

/**
 * Applies a background theme to the document, persists it, and notifies listeners.
 * Shared by the status-bar switcher and the command palette.
 */
export function setBackgroundTheme(themeId: BackgroundThemeId): BackgroundTheme {
  const theme = getBackgroundTheme(themeId)

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme.id
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', theme.themeColor)
    })
  }

  persistBackgroundTheme(themeId)

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<BackgroundThemeId>(BACKGROUND_THEME_EVENT, { detail: themeId }))
  }

  return theme
}
