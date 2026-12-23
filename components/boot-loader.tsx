'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const BOOT_STORAGE_KEY = 'nexus-boot-seen-v1'

type DiagnosticLine = {
  id: string
  label: string
  value: string
}

const DIAGNOSTIC_LINES: DiagnosticLine[] = [
  { id: '01', label: 'NOVUS KERNEL', value: 'VERIFIED' },
  { id: '02', label: 'SANDBOX ISOLATION', value: 'ISOLATED' },
  { id: '03', label: 'TELEMETRY BUS', value: 'SYNTHETIC' },
  { id: '04', label: 'NEXUS UI ENGINE', value: 'ONLINE' },
]

const SCRAMBLE_GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@+=-'

const TIMELINE = {
  lineStarts: [120, 460, 800, 1140] as readonly number[],
  lineDuration: 320,
  scrambleTick: 80,
  progressStart: 100,
  progressDuration: 1520,
  grantedAt: 1620,
  autoExitAt: 1960,
  exitDuration: 280,
  progressFrame: 33,
} as const

// Theme-driven tokens so the overlay follows the active background theme.
const TEXT_LOCKED = 'var(--foreground, #f8fafc)'
const TEXT_MUTED = 'var(--text-muted, #7f93ab)'
const ACCENT = 'var(--cyan, #06b6d4)'
const ACCENT_SOFT = 'rgba(var(--accent-rgb, 6, 182, 212), 0.14)'
const ACCENT_LINE = 'rgba(var(--accent-rgb, 6, 182, 212), 0.16)'
const SURFACE = 'var(--card, #0f172a)'
const ELEVATED = 'var(--panel-elevated, #162033)'
const CANVAS = 'var(--background, #090d16)'
const GRID_LINE = 'rgba(var(--accent-rgb, 6, 182, 212), 0.06)'
const ACCENT_GLOW = '0 0 22px rgba(var(--accent-rgb, 6, 182, 212), 0.35)'

function randomGlyph(): string {
  return (
    SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)] ?? '#'
  )
}

function BootOverlay({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const percentRef = useRef<HTMLSpanElement>(null)
  const badgeRef = useRef<HTMLSpanElement>(null)
  const srStatusRef = useRef<HTMLSpanElement>(null)
  const dismissRef = useRef<(() => void) | null>(null)

  const charRefs = useRef<(HTMLSpanElement | null)[][]>(
    DIAGNOSTIC_LINES.map((line) =>
      Array.from({ length: line.value.length }, () => null),
    ),
  )

  useEffect(() => {
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const root = rootRef.current
    const bar = barRef.current
    const percent = percentRef.current
    const badge = badgeRef.current
    const srStatus = srStatusRef.current
    const lines = DIAGNOSTIC_LINES

    if (srStatus) {
      srStatus.textContent = 'System handshake in progress.'
    }
    if (root) root.style.pointerEvents = 'auto'
    if (bar) bar.style.transform = 'scaleX(0)'
    if (percent) percent.textContent = '000%'
    if (badge) {
      badge.style.opacity = '0'
      badge.style.transform = 'translateY(6px)'
    }

    charRefs.current.forEach((spans) => {
      spans.forEach((span) => {
        if (!span) return
        span.textContent = '·'
        span.dataset.locked = '0'
        span.style.color = TEXT_MUTED
        span.style.opacity = '0.35'
      })
    })

    let rafId = 0
    let holdTimer: ReturnType<typeof setTimeout> | undefined
    let exitTimer: ReturnType<typeof setTimeout> | undefined
    let exiting = false
    let startedAt = 0
    let lastProgressFrame = -9999
    let lastScrambleTick = -9999

    const resolvedCounts = new Array<number>(lines.length).fill(0)

    // Fade the panel in on its own frame so the 280ms transition actually runs.
    const enterFrame = window.requestAnimationFrame(() => {
      if (!root) return
      root.style.opacity = '1'
      root.style.transform = 'scale(1)'
    })

    function setLocked(span: HTMLSpanElement, char: string) {
      span.textContent = char
      span.dataset.locked = '1'
      span.style.color = TEXT_LOCKED
      span.style.opacity = '1'
    }

    function setScrambled(span: HTMLSpanElement) {
      span.textContent = randomGlyph()
      span.dataset.locked = '0'
      span.style.color = TEXT_MUTED
      span.style.opacity = '0.45'
    }

    function finalizeAll() {
      if (bar) bar.style.transform = 'scaleX(1)'
      if (percent) percent.textContent = '100%'

      lines.forEach((line, li) => {
        const spans = charRefs.current[li]
        if (!spans) return
        spans.forEach((span, ci) => {
          if (span) setLocked(span, line.value[ci] ?? '')
        })
      })

      if (badge) {
        badge.style.opacity = '1'
        badge.style.transform = 'translateY(0)'
      }

      if (srStatus) {
        srStatus.textContent =
          'Access granted. Entering the NEXUS command center.'
      }
    }

    function startExit() {
      if (exiting) return
      exiting = true

      cancelAnimationFrame(rafId)
      if (holdTimer) clearTimeout(holdTimer)
      window.removeEventListener('keydown', onKeyDown)
      dismissRef.current = null

      // Persist immediately so reloads during the fade never replay the boot.
      try {
        window.sessionStorage.setItem(BOOT_STORAGE_KEY, '1')
      } catch {
        // Private browsing / storage restrictions: fail silently.
      }

      if (root) {
        root.style.opacity = '0'
        root.style.transform = 'scale(1.02)'
        root.style.pointerEvents = 'none'
      }

      const waitMs = prefersReduced ? 60 : TIMELINE.exitDuration
      exitTimer = setTimeout(() => {
        onDone()
      }, waitMs)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat) return
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault()
        startExit()
      }
    }

    dismissRef.current = startExit
    window.addEventListener('keydown', onKeyDown)

    if (prefersReduced) {
      finalizeAll()
      holdTimer = setTimeout(startExit, 650)
    } else {
      startedAt = performance.now()

      const loop = (timestamp: number) => {
        if (exiting) return
        const now = Math.max(0, timestamp - startedAt)

        // Progress + left-to-right character locking (~30fps DOM writes only).
        if (now - lastProgressFrame >= TIMELINE.progressFrame) {
          lastProgressFrame = now

          const ratio = Math.max(
            0,
            Math.min(
              1,
              (now - TIMELINE.progressStart) / TIMELINE.progressDuration,
            ),
          )

          if (bar) bar.style.transform = `scaleX(${ratio})`

          if (percent) {
            percent.textContent = `${String(Math.round(ratio * 100)).padStart(
              3,
              '0',
            )}%`
          }

          lines.forEach((line, li) => {
            const lineStart = TIMELINE.lineStarts[li] ?? 0
            const spans = charRefs.current[li]
            if (!spans) return

            if (now < lineStart) {
              resolvedCounts[li] = 0
              return
            }

            const lineElapsed = now - lineStart
            const resolved =
              lineElapsed >= TIMELINE.lineDuration
                ? line.value.length
                : Math.floor(
                    (lineElapsed / TIMELINE.lineDuration) * line.value.length,
                  )

            resolvedCounts[li] = resolved

            for (let ci = 0; ci < resolved; ci++) {
              const span = spans[ci]
              if (span && span.dataset.locked !== '1') {
                setLocked(span, line.value[ci] ?? '')
              }
            }
          })
        }

        // Calm scramble refresh (~80ms cadence) for unresolved characters.
        if (now - lastScrambleTick >= TIMELINE.scrambleTick) {
          lastScrambleTick = now

          lines.forEach((line, li) => {
            if (now < (TIMELINE.lineStarts[li] ?? 0)) return
            const spans = charRefs.current[li]
            if (!spans) return

            const resolved = resolvedCounts[li] ?? 0
            for (let ci = resolved; ci < line.value.length; ci++) {
              const span = spans[ci]
              if (span) setScrambled(span)
            }
          })
        }

        if (now >= TIMELINE.grantedAt) {
          finalizeAll()
          holdTimer = setTimeout(
            startExit,
            Math.max(0, TIMELINE.autoExitAt - TIMELINE.grantedAt),
          )
          return
        }

        rafId = window.requestAnimationFrame(loop)
      }

      rafId = window.requestAnimationFrame(loop)
    }

    return () => {
      cancelAnimationFrame(enterFrame)
      cancelAnimationFrame(rafId)
      if (holdTimer) clearTimeout(holdTimer)
      if (exitTimer) clearTimeout(exitTimer)
      window.removeEventListener('keydown', onKeyDown)
      dismissRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDone])

  return (
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      aria-label="Initializing NEXUS simulation sandbox"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4 py-20 transition-[opacity,transform] duration-[280ms] motion-reduce:transition-none sm:px-6"
      style={{
        backgroundColor: CANVAS,
        backgroundImage: [
          `linear-gradient(${GRID_LINE} 1px, transparent 1px)`,
          `linear-gradient(90deg, ${GRID_LINE} 1px, transparent 1px)`,
          `radial-gradient(ellipse 80% 55% at 50% 0%, ${ACCENT_SOFT} 0%, transparent 68%)`,
        ].join(', '),
        backgroundSize: '40px 40px, 40px 40px, auto',
        opacity: 0,
        transform: 'scale(1.02)',
        willChange: 'opacity, transform',
        transitionTimingFunction: 'var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1))',
      }}
    >
      <button
        type="button"
        onClick={() => dismissRef.current?.()}
        aria-label="Skip boot animation"
        className="absolute right-4 top-4 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border px-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition-opacity duration-150 hover:opacity-80 sm:right-6 sm:top-6"
        style={{
          borderColor: 'var(--border, rgba(148, 163, 184, 0.14))',
          backgroundColor: SURFACE,
          color: TEXT_LOCKED,
        }}
      >
        <span>Skip</span>
        <span
          aria-hidden="true"
          className="hidden text-[10px] opacity-60 sm:inline"
        >
          · ESC
        </span>
      </button>

      <div
        className="relative w-full max-w-[560px] overflow-hidden rounded-2xl border p-5 sm:p-8"
        style={{
          backgroundColor: SURFACE,
          borderColor: ACCENT_LINE,
          boxShadow: `0 24px 80px rgba(0, 0, 0, 0.5), 0 0 0 1px ${ACCENT_SOFT}`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background: `linear-gradient(90deg, transparent, ${ACCENT}, transparent)`,
            opacity: 0.6,
          }}
        />

        <div className="flex items-center justify-between gap-3">
          <span
            className="font-mono text-[10px] font-medium uppercase tracking-[0.22em]"
            style={{ color: ACCENT }}
          >
            Project NOVUS // NEXUS
          </span>

          <span
            className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em]"
            style={{ color: TEXT_MUTED }}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: ACCENT,
                boxShadow: ACCENT_GLOW,
              }}
            />
            Boot Sequence
          </span>
        </div>

        <h2
          className="mt-4 text-balance text-[21px] font-semibold leading-tight tracking-[-0.03em] sm:text-[25px]"
          style={{ color: TEXT_LOCKED }}
        >
          Initializing simulation sandbox
        </h2>

        <p
          className="mt-2 text-xs leading-relaxed sm:text-[13px]"
          style={{ color: TEXT_MUTED }}
        >
          {'Running fictional subsystem handshake.'}
        </p>

        <span ref={srStatusRef} className="sr-only" />

        <div
          aria-hidden="true"
          className="mt-5 overflow-hidden rounded-xl border sm:mt-6"
          style={{ borderColor: ACCENT_LINE }}
        >
          {DIAGNOSTIC_LINES.map((line, lineIndex) => (
            <div
              key={line.id}
              className="flex items-center justify-between gap-3 px-3.5 py-3 sm:px-4"
              style={
                lineIndex > 0
                  ? { borderTop: `1px solid ${ACCENT_LINE}` }
                  : undefined
              }
            >
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <span
                  className="font-mono text-[10px] tabular-nums sm:text-[11px]"
                  style={{ color: ACCENT, opacity: 0.85 }}
                >
                  {line.id}
                </span>

                <span
                  className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.14em] sm:text-[11px]"
                  style={{ color: TEXT_LOCKED }}
                >
                  {line.label}
                </span>
              </div>

              <span className="inline-flex shrink-0 justify-end font-mono text-[11px] font-semibold tracking-[0.12em] sm:text-xs">
                {Array.from({ length: line.value.length }).map((_, ci) => (
                  <span
                    key={ci}
                    ref={(el) => {
                      if (!charRefs.current[lineIndex]) {
                        charRefs.current[lineIndex] = []
                      }
                      charRefs.current[lineIndex][ci] = el
                    }}
                    className="inline-block w-[1ch] text-center tabular-nums"
                    style={{ color: TEXT_MUTED, opacity: 0.35 }}
                  >
                    ·
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>

        <div aria-hidden="true" className="mt-5 sm:mt-6">
          <div className="flex items-center justify-between gap-3">
            <span
              className="font-mono text-[10px] uppercase tracking-[0.16em]"
              style={{ color: TEXT_MUTED }}
            >
              Subsystem Handshake
            </span>

            <span
              ref={percentRef}
              className="font-mono text-[10px] tabular-nums sm:text-[11px]"
              style={{ color: ACCENT }}
            >
              000%
            </span>
          </div>

          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: ELEVATED }}
          >
            <div
              ref={barRef}
              className="h-full w-full origin-left rounded-full"
              style={{
                backgroundColor: ACCENT,
                boxShadow: ACCENT_GLOW,
                transform: 'scaleX(0)',
                willChange: 'transform',
              }}
            />
          </div>

          <div className="mt-5 flex justify-center sm:mt-6">
            <span
              ref={badgeRef}
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none"
              style={{
                borderColor: ACCENT_LINE,
                backgroundColor: SURFACE,
                color: ACCENT,
                opacity: 0,
                transform: 'translateY(6px)',
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3.25 8.4l2.9 2.9 6.6-6.7" />
              </svg>
              Access Granted
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function BootLoader() {
  const [active, setActive] = useState(false)

  useEffect(() => {
    let seen = false

    try {
      seen = window.sessionStorage.getItem(BOOT_STORAGE_KEY) === '1'
    } catch {
      seen = false
    }

    if (!seen) setActive(true)
  }, [])

  const handleDone = useCallback(() => {
    setActive(false)
  }, [])

  if (!active) return null

  return <BootOverlay onDone={handleDone} />
}
