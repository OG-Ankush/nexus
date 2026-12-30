'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import {
  ArrowRight,
  BookOpen,
  Check,
  Command,
  Crosshair,
  ExternalLink,
  Globe2,
  Hexagon,
  Layers3,
  LockKeyhole,
  Menu,
  Network,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  TerminalSquare,
  X,
  Zap,
} from 'lucide-react'
import { BOOT_REPLAY_EVENT } from '@/lib/sandbox/boot-event'
import ThemeSwitcher from './theme-switcher'
import BinaryRain from './binary-rain'
import HomeView from './nexus/home-view'
import MissionsView from './nexus/missions-view'
import NetworkView from './nexus/network-view'
import TerminalView from './nexus/terminal-view'
import LabsView from './nexus/labs-view'
import CommandPalette from './nexus/command-palette'
import ShortcutModal from './nexus/shortcut-modal'
import Toasts from './nexus/toasts'
import { useOverlay } from './nexus/use-overlay'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import type { View } from '@/lib/sandbox/types'

const views: { name: View; icon: typeof Network }[] = [
  { name: 'Home', icon: Layers3 },
  { name: 'Missions', icon: Crosshair },
  { name: 'Network Map', icon: Network },
  { name: 'Terminal', icon: TerminalSquare },
  { name: 'Labs', icon: BookOpen },
]

function Mark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <Hexagon size={23} strokeWidth={1.6} />
      <span />
    </div>
  )
}

function Disclaimer({ onClose }: { onClose: () => void }) {
  const modalRef = useRef<HTMLElement>(null)
  useOverlay(modalRef, true, onClose)

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="disclaimer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="disclaimer-title"
        ref={modalRef}
        tabIndex={-1}
      >
        <button
          type="button"
          className="icon-button modal-close"
          onClick={onClose}
          aria-label="Close disclaimer"
        >
          <X size={18} />
        </button>
        <span className="eyebrow">
          <ShieldCheck size={14} /> SIMULATION BOUNDARIES
        </span>
        <h2 id="disclaimer-title">A safe space to learn.</h2>
        <p>
          Usage Disclaimer: This website is a fictional, browser-based simulation built solely for
          educational exploration, cybersecurity concept practice, and interactive UI/UX
          demonstration. All networks, targets, traffic, and scenarios are simulated; do not apply
          simulation concepts outside authorized, legal learning environments.
        </p>
        <div className="disclaimer-rule">
          <LockKeyhole size={16} />
          <span>No external targets, live scanning, or real-world credentials.</span>
        </div>
        <button type="button" className="primary-button" onClick={onClose}>
          Understood <Check size={15} />
        </button>
      </section>
    </div>
  )
}

function ConfirmResetDialog({
  onClose,
  onConfirm,
}: {
  onClose: () => void
  onConfirm: () => void
}) {
  const modalRef = useRef<HTMLElement>(null)
  useOverlay(modalRef, true, onClose)

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="disclaimer-modal nx-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nx-confirm-title"
        aria-describedby="nx-confirm-desc"
        ref={modalRef}
        tabIndex={-1}
      >
        <button
          type="button"
          className="icon-button modal-close"
          onClick={onClose}
          aria-label="Close reset dialog"
        >
          <X size={18} />
        </button>
        <span className="eyebrow">
          <RefreshCw size={14} /> RESET SANDBOX
        </span>
        <h2 id="nx-confirm-title">Restore the baseline?</h2>
        <p id="nx-confirm-desc">
          Every fictional node, packet, log entry, and mission objective returns to its starting
          state. Your theme and boot-loader preference are kept.
        </p>
        <div className="nx-confirm-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary-button nx-danger-button" onClick={onConfirm}>
            Reset sandbox <RotateCcw size={15} />
          </button>
        </div>
      </section>
    </div>
  )
}

function Header({
  active,
  onNavigate,
  onDisclaimer,
  onPalette,
}: {
  active: View
  onNavigate: (view: View) => void
  onDisclaimer: () => void
  onPalette: () => void
}) {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [active])

  return (
    <header className="topbar">
      <a
        className="brand"
        href="#home"
        onClick={(event) => {
          event.preventDefault()
          onNavigate('Home')
        }}
      >
        <span className="brand-mark">
          <Image
            src="/nexus-logo.png"
            alt="NEXUS logo"
            width={32}
            height={32}
            className="brand-logo"
            priority
          />
        </span>
        <span className="brand-copy">
          <b>
            NEXUS<span className="brand-period">.</span>
          </b>
          <small>FICTIONAL CYBER SIMULATION</small>
        </span>
      </a>
      <div className="sandbox-pill">
        <span className="live-dot" /> SANDBOX MODE <i /> FICTIONAL DATA
      </div>
      <nav className={`main-nav ${mobileOpen ? 'nav-open' : ''}`} aria-label="Main navigation">
        {views.map(({ name, icon: Icon }) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              onNavigate(name)
              setMobileOpen(false)
            }}
            className={`nav-item ${active === name ? 'nav-active' : ''}`}
            aria-current={active === name ? 'page' : undefined}
          >
            <Icon size={15} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      <div className="header-tools">
        <button
          type="button"
          className="palette-button"
          onClick={onPalette}
          aria-label="Open command palette"
        >
          <Command size={14} />
          <span>Quick jump</span>
          <kbd>⌘ K</kbd>
        </button>
        <button type="button" className="disclaimer-trigger" onClick={onDisclaimer}>
          <Shield size={15} />
          <span>Usage disclaimer</span>
        </button>
        <button
          type="button"
          className="icon-button mobile-menu"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>
    </header>
  )
}

function Footer({ onDisclaimer }: { onDisclaimer: () => void }) {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      setNow(new Date())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const time = useMemo(
    () =>
      now
        ? new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(now)
        : '--:--:--',
    [now],
  )
  const date = useMemo(
    () =>
      now
        ? new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            weekday: 'long',
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          }).format(now)
        : '—',
    [now],
  )

  return (
    <footer className="footer">
      <div className="footer-col footer-brand">
        <a className="brand" href="#home">
          <Mark />
          <span className="brand-copy">
            <b>
              NEXUS<span className="brand-period">.</span>
            </b>
            <small>FICTIONAL CYBER SIMULATION</small>
          </span>
        </a>
        <p>
          Learn safely. Think critically.
          <br />
          Every system here is simulated.
        </p>
        <button type="button" className="footer-disclaimer" onClick={onDisclaimer}>
          Read usage disclaimer <ArrowRight size={13} />
        </button>
      </div>
      <div className="footer-col footer-clock">
        <span className="metric-label">LOCAL TIME, SIMULATED GLOBALLY</span>
        <div className="clock-time">
          {time}
          <span> IST</span>
        </div>
        <div className="clock-date">{date}</div>
        <div className="timezone">TIME ZONE: IST · UTC+5:30 ·</div>
      </div>
      <div className="footer-col footer-credits">
        <span className="metric-label">INDEPENDENTLY BUILT</span>
        <b className="creator-credit">Created &amp; Engineered by Ankush Pal</b>
        <span className="metric-label projects-label">MORE FROM THE STUDIO</span>
        <div className="project-links">
          <a href="https://novus-verifi-ai.vercel.app" target="_blank" rel="noopener noreferrer">
            Verifi.AI <ExternalLink size={12} />
          </a>
          <a href="https://novus-astranova.vercel.app" target="_blank" rel="noopener noreferrer">
            AstraNOVA <ExternalLink size={12} />
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          ©{' '}
          {now
            ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(
                now,
              )
            : '2026'}{' '}
          NEXUS
        </span>
        <span>
          <span className="live-dot" /> ALL SYSTEMS FICTIONAL
        </span>
        <span>MADE FOR LEARNING, NEVER TARGETING.</span>
      </div>
    </footer>
  )
}

export default function NexusDashboard() {
  const active = useSandbox((snapshot) => snapshot.activeView)
  const [disclaimerOpen, setDisclaimerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [shortcutOpen, setShortcutOpen] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [motionOn, setMotionOn] = useState(true)

  const modalOpenRef = useRef(false)
  modalOpenRef.current = disclaimerOpen || paletteOpen || shortcutOpen || confirmResetOpen

  useEffect(() => {
    sandbox.hydrate()
    return sandbox.start()
  }, [])

  const navigate = useCallback((view: View) => {
    sandbox.setActiveView(view)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    let pendingG = false
    let pendingTimer: number | null = null

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
    }

    const clearPending = () => {
      pendingG = false
      if (pendingTimer) {
        window.clearTimeout(pendingTimer)
        pendingTimer = null
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return
      const key = event.key.toLowerCase()

      if ((event.metaKey || event.ctrlKey) && key === 'k') {
        event.preventDefault()
        if (disclaimerOpen || shortcutOpen || confirmResetOpen) return
        setPaletteOpen((open) => !open)
        return
      }

      if (modalOpenRef.current) return
      if (isEditableTarget(event.target)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (key === '?') {
        event.preventDefault()
        setShortcutOpen(true)
        return
      }

      if (pendingG) {
        const destinations: Record<string, View> = {
          h: 'Home',
          m: 'Missions',
          n: 'Network Map',
          t: 'Terminal',
          l: 'Labs',
        }
        if (destinations[key]) {
          event.preventDefault()
          clearPending()
          navigate(destinations[key])
          return
        }
        clearPending()
      }

      if (key === 'g') {
        pendingG = true
        if (pendingTimer) window.clearTimeout(pendingTimer)
        pendingTimer = window.setTimeout(clearPending, 900)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (pendingTimer) window.clearTimeout(pendingTimer)
    }
  }, [disclaimerOpen, shortcutOpen, confirmResetOpen, navigate])

  return (
  <div className={`app-shell ${motionOn ? '' : 'motion-off'}`}>
    <div className="ambient-field" aria-hidden="true">
      <BinaryRain paused={!motionOn} />
      <span className="ambient-dots" />
        <span className="ambient-scan" />
      </div>

      <Header
        active={active}
        onNavigate={navigate}
        onDisclaimer={() => setDisclaimerOpen(true)}
        onPalette={() => setPaletteOpen(true)}
      />

      <div className="disclaimer-strip">
        <ShieldCheck size={14} />
        <span>
          <b>Learning environment only.</b> Every network, event, and address is fictional and
          simulated.
        </span>
        <button type="button" onClick={() => setDisclaimerOpen(true)}>
          Read boundaries <ArrowRight size={13} />
        </button>
      </div>

      <div className="statusbar">
        <span>
          <span className="live-dot" /> ENVIRONMENT OPERATIONAL
        </span>
        <span>
          <Globe2 size={12} /> EXTERNAL ACCESS DISABLED
        </span>
        <button
          type="button"
          onClick={() => setMotionOn(!motionOn)}
          aria-label={motionOn ? 'Turn off motion' : 'Turn on motion'}
        >
          <Zap size={12} /> MOTION {motionOn ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(BOOT_REPLAY_EVENT))}
          aria-label="Replay boot sequence"
        >
          <RotateCcw size={12} /> REPLAY BOOT
        </button>
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          aria-label="Reset sandbox to baseline"
        >
          <RefreshCw size={12} /> RESET SANDBOX
        </button>
        <ThemeSwitcher />
        <span className="statusbar-build">
          NXS.01 <i /> BROWSER SANDBOX
        </span>
      </div>

      {active === 'Home' && <HomeView />}
      {active === 'Missions' && <MissionsView />}
      {active === 'Network Map' && <NetworkView />}
      {active === 'Terminal' && <TerminalView />}
      {active === 'Labs' && <LabsView />}

      <Footer onDisclaimer={() => setDisclaimerOpen(true)} />

      <Toasts />

      {disclaimerOpen && <Disclaimer onClose={() => setDisclaimerOpen(false)} />}
      {paletteOpen && (
        <CommandPalette
          onClose={() => setPaletteOpen(false)}
          onDisclaimer={() => setDisclaimerOpen(true)}
          onRequestReset={() => setConfirmResetOpen(true)}
        />
      )}
      {shortcutOpen && <ShortcutModal onClose={() => setShortcutOpen(false)} />}
      {confirmResetOpen && (
        <ConfirmResetDialog
          onClose={() => setConfirmResetOpen(false)}
          onConfirm={() => {
            sandbox.resetSandbox()
            setConfirmResetOpen(false)
          }}
        />
      )}
    </div>
  )
}
