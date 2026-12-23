export const BACKGROUND_THEME_IDS = ['cyan', 'amber', 'crimson', 'neon'] as const

export type BackgroundThemeId = (typeof BACKGROUND_THEME_IDS)[number]

export type BackgroundTheme = {
  id: BackgroundThemeId
  name: string
  tagline: string
  themeColor: string
  swatchBg: string
  swatchAccent: string
  isDefault?: boolean
}

export const DEFAULT_BACKGROUND_THEME: BackgroundThemeId = 'cyan'
export const BACKGROUND_THEME_STORAGE_KEY = 'nexus-background-theme'

export const BACKGROUND_THEMES: readonly BackgroundTheme[] = [
  {
    id: 'cyan',
    name: 'Cyan',
    tagline: 'Base · deep navy',
    themeColor: '#090d16',
    swatchBg: '#0c1424',
    swatchAccent: '#06b6d4',
    isDefault: true,
  },
  {
    id: 'amber',
    name: 'Amber',
    tagline: 'Warm ember',
    themeColor: '#120c07',
    swatchBg: '#1b1107',
    swatchAccent: '#f59e0b',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    tagline: 'Rose signal',
    themeColor: '#12060a',
    swatchBg: '#1e0911',
    swatchAccent: '#f43f5e',
  },
  {
    id: 'neon',
    name: 'Neon',
    tagline: 'Acid glow',
    themeColor: '#040908',
    swatchBg: '#07130e',
    swatchAccent: '#39ff88',
  },
]

export function isBackgroundTheme(value: unknown): value is BackgroundThemeId {
  return typeof value === 'string' && BACKGROUND_THEME_IDS.includes(value as BackgroundThemeId)
}

export function getBackgroundTheme(id: BackgroundThemeId): BackgroundTheme {
  return BACKGROUND_THEMES.find((theme) => theme.id === id) ?? BACKGROUND_THEMES[0]
}
