'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Command,
  Crosshair,
  ExternalLink,
  Layers3,
  Network,
  Palette,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  TerminalSquare,
  Zap,
} from 'lucide-react'
import { BOOT_REPLAY_EVENT } from '@/lib/sandbox/boot-event'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import {
  BACKGROUND_THEMES,
  BACKGROUND_THEME_EVENT,
  DEFAULT_BACKGROUND_THEME,
  isBackgroundTheme,
  setBackgroundTheme,
  type BackgroundThemeId,
} from '@/lib/background-themes'
import { INCIDENT_DEFS, type IncidentType, type View } from '@/lib/sandbox/types'
import { useOverlay } from './use-overlay'

type Group = 'Pages' | 'Themes' | 'Sandbox actions' | 'Companion projects'

type PaletteItem = {
  id: string
  group: Group
  label: string
  hint?: string
  keywords?: string
  icon: typeof Search
  swatch?: string
  active?: boolean
  run: () => void
}

const PAGE_ITEMS: { label: View; hint: string; icon: typeof Search }[] = [
  { label: 'Home', hint: 'g then h', icon: Layers3 },
  { label: 'Missions', hint: 'g then m', icon: Crosshair },
  { label: 'Network Map', hint: 'g then n', icon: Network },
  { label: 'Terminal', hint: 'g then t', icon: TerminalSquare },
  { label: 'Labs', hint: 'g then l', icon: Sparkles },
]

function fuzzyScore(query: string, text: string): number | null {
  const needle = query.toLowerCase().trim()
  if (!needle) return 0
  const haystack = text.toLowerCase()
  let score = 0
  let queryIndex = 0
  let lastMatch = -1

  for (let index = 0; index < haystack.length && queryIndex < needle.length; index++) {
    if (haystack[index] !== needle[queryIndex]) continue
    score += 1
    if (index === lastMatch + 1) score += 2
    if (index === 0 || /[\s\-_/·]/.test(haystack[index - 1])) score += 3
    lastMatch = index
    queryIndex += 1
  }

  if (queryIndex < needle.length) return null
  return score - haystack.length * 0.01
}

function openExternal(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

export default function CommandPalette({
  onClose,
  onDisclaimer,
  onRequestReset,
}: {
  onClose: () => void
  onDisclaimer: () => void
  onRequestReset: () => void
}) {
  const packetsPaused = useSandbox((snapshot) => snapshot.packetsPaused)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [activeTheme, setActiveTheme] = useState<BackgroundThemeId>(DEFAULT_BACKGROUND_THEME)
  const modalRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useOverlay(modalRef, true, onClose)

  useEffect(() => {
    const domTheme = document.documentElement.dataset.theme
    if (isBackgroundTheme(domTheme)) setActiveTheme(domTheme)
    const onChange = (event: Event) => {
      const next = (event as CustomEvent<BackgroundThemeId>).detail
      if (isBackgroundTheme(next)) setActiveTheme(next)
    }
    window.addEventListener(BACKGROUND_THEME_EVENT, onChange)
    return () => window.removeEventListener(BACKGROUND_THEME_EVENT, onChange)
  }, [])

  const items = useMemo<PaletteItem[]>(() => {
    const pages: PaletteItem[] = PAGE_ITEMS.map((page) => ({
      id: `page-${page.label}`,
      group: 'Pages',
      label: page.label,
      hint: page.hint,
      keywords: `navigate open view ${page.label}`,
      icon: page.icon,
      run: () => sandbox.setActiveView(page.label),
    }))

    const themes: PaletteItem[] = BACKGROUND_THEMES.map((theme) => ({
      id: `theme-${theme.id}`,
      group: 'Themes',
      label: `Theme · ${theme.name}`,
      hint: theme.title,
      keywords: `background color ${theme.name} ${theme.title} ${theme.mode}`,
      icon: Palette,
      swatch: theme.swatchAccent,
      active: theme.id === activeTheme,
      run: () => {
        const applied = setBackgroundTheme(theme.id)
        sandbox.toast(`Theme switched to ${applied.name}`, 'info')
      },
    }))

    const actions: PaletteItem[] = [
      {
        id: 'action-pause',
        group: 'Sandbox actions',
        label: packetsPaused ? 'Resume packets' : 'Pause packets',
        hint: 'Freeze the synthetic capture stream',
        keywords: 'pause resume freeze capture stream packets',
        icon: packetsPaused ? Zap : RotateCcw,
        run: () => sandbox.setPacketsPaused(!packetsPaused),
      },
      ...INCIDENT_DEFS.map((incident, index) => ({
        id: `action-incident-${incident.id}`,
        group: 'Sandbox actions' as Group,
        label: index === 0 ? 'Inject Mock Incident' : `Inject Mock Incident · ${incident.label}`,
        hint: `${incident.label} · ${incident.nodeId}`,
        keywords: `inject simulate mock incident ${incident.label} ${incident.id}`,
        icon: ShieldAlert,
        run: () => sandbox.injectIncident(incident.id as IncidentType, 'palette'),
      })),
      {
        id: 'action-reset',
        group: 'Sandbox actions',
        label: 'Reset Sandbox',
        hint: 'Restore baseline nodes, packets, logs, and missions',
        keywords: 'reset restore baseline sandbox clear',
        icon: RotateCcw,
        run: () => onRequestReset(),
      },
      {
        id: 'action-disclaimer',
        group: 'Sandbox actions',
        label: 'Open Disclaimer',
        hint: 'Read simulation boundaries',
        keywords: 'usage disclaimer boundaries safety',
        icon: Shield,
        run: () => onDisclaimer(),
      },
      {
        id: 'action-boot',
        group: 'Sandbox actions',
        label: 'Replay boot sequence',
        hint: 'Re-run the NEXUS intro animation',
        keywords: 'replay boot loader intro animation',
        icon: Sparkles,
        run: () => window.dispatchEvent(new Event(BOOT_REPLAY_EVENT)),
      },
    ]

    const companions: PaletteItem[] = [
      {
        id: 'link-verifi',
        group: 'Companion projects',
        label: 'Verifi.AI',
        hint: 'novus-verifi-ai.vercel.app',
        keywords: 'verifi trust verification companion link',
        icon: ExternalLink,
        run: () => openExternal('https://novus-verifi-ai.vercel.app'),
      },
      {
        id: 'link-astranova',
        group: 'Companion projects',
        label: 'AstraNOVA',
        hint: 'novus-astranova.vercel.app',
        keywords: 'astranova ideas possibility companion link',
        icon: ExternalLink,
        run: () => openExternal('https://novus-astranova.vercel.app'),
      },
    ]

    return [...pages, ...themes, ...actions, ...companions]
  }, [packetsPaused, activeTheme, onDisclaimer, onRequestReset])

  const filtered = useMemo(() => {
    if (!query.trim()) return items
    return items
      .map((item) => ({
        item,
        score: fuzzyScore(query, `${item.label} ${item.hint ?? ''} ${item.keywords ?? ''} ${item.group}`),
      }))
      .filter((entry): entry is { item: PaletteItem; score: number } => entry.score !== null)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item)
  }, [items, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>('[data-active="true"]')
    active?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, filtered.length])

  const runItem = (item: PaletteItem) => {
    onClose()
    item.run()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, Math.max(0, filtered.length - 1)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(0, index - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const item = filtered[activeIndex]
      if (item) runItem(item)
    }
  }

  let previousGroup: Group | null = null

  return (
    <div
      className="modal-backdrop palette-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="palette-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        ref={modalRef}
        tabIndex={-1}
      >
        <div className="palette-search">
          <Search size={17} />
          <input
            autoFocus
            placeholder="Search pages, themes, sandbox actions…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Search commands"
            aria-controls="nx-palette-list"
            aria-activedescendant={filtered[activeIndex] ? `palette-${filtered[activeIndex].id}` : undefined}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            spellCheck={false}
          />
          <kbd>ESC</kbd>
        </div>

        <div className="palette-options nx-palette-options" ref={listRef} id="nx-palette-list" role="listbox" aria-label="Command results">
          {filtered.map((item, index) => {
            const Icon = item.icon
            const showGroupLabel = item.group !== previousGroup
            previousGroup = item.group
            const active = index === activeIndex
            return (
              <div key={item.id} className="nx-palette-entry">
                {showGroupLabel && <span className="palette-label">{item.group}</span>}
                <button
                  type="button"
                  id={`palette-${item.id}`}
                  role="option"
                  aria-selected={active}
                  data-active={active}
                  className={active ? 'is-active' : ''}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => runItem(item)}
                >
                  <Icon size={16} />
                  <span className="nx-palette-copy">
                    <b>{item.label}</b>
                    {item.hint && <small>{item.hint}</small>}
                  </span>
                  {item.swatch && (
                    <i className="nx-palette-swatch" style={{ background: item.swatch }} aria-hidden="true" />
                  )}
                  {item.active && <span className="nx-palette-active">CURRENT</span>}
                  <span className="nx-palette-enter" aria-hidden="true">↵</span>
                </button>
              </div>
            )
          })}
          {filtered.length === 0 && (
            <p className="palette-empty">
              No matching commands. Try “theme”, “packets”, “terminal”, or “reset”.
            </p>
          )}
        </div>

        <div className="palette-foot">
          <span className="nx-palette-foot-brand">
            <Command size={12} /> NEXUS QUICK JUMP
          </span>
          <span>↑ ↓ TO NAVIGATE <i /> ↵ TO SELECT <i /> ESC TO CLOSE</span>
        </div>
      </section>
    </div>
  )
}
