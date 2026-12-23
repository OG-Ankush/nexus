'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check } from 'lucide-react'
import {
  BACKGROUND_THEME_EVENT,
  getBackgroundTheme,
  persistBackgroundTheme,
  type BackgroundThemeId,
} from '@/lib/background-themes'

import { BOOT_REPLAY_EVENT } from '@/lib/sandbox/boot-event'

export { BOOT_REPLAY_EVENT }

const BOOT_STORAGE_KEY = 'nexus-boot-seen-v1'
const BOOT_DURATION_MS = 6000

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
const LOCKED_TEXT = '#f4faf7'

const TIMELINE = (() => {
  const lineDuration = Math.round(BOOT_DURATION_MS * 0.11)
  const resolveAt = [0.2, 0.43, 0.65, 0.85].map((fraction) =>
    Math.round(BOOT_DURATION_MS * fraction),
  )
  const progressStart = Math.round(BOOT_DURATION_MS * 0.025)
  const grantedAt = Math.round(BOOT_DURATION_MS * 0.875)

  return {
    lineStarts: resolveAt.map((time) => Math.max(0, time - lineDuration)),
    lineDuration,
    scrambleTick: 70,
    progressStart,
    progressDuration: Math.max(1, grantedAt - progressStart),
    grantedAt,
    exitDuration: 320,
    progressFrame: 33,
  }
})()

type PaletteId = 'green' | 'cyan' | 'amber' | 'crimson'

type RainPalette = {
  id: PaletteId
  label: string
  appTheme: BackgroundThemeId
  accent: string
  accentRgb: string
  /** Bright glyph at the head of each falling stream */
  lead: string
  /** Hue the trail settles into as it fades */
  body: string
  /** Head colour when the pointer halo or a click pulse passes over */
  hot: string
  /** Rich dark void the rain falls through */
  void: string
  voidRgb: string
  panelRgb: string
}

const RAIN_PALETTES: readonly RainPalette[] = [
  {
    id: 'green',
    label: 'Green',
    appTheme: 'neon',
    accent: '#39ff88',
    accentRgb: '57, 255, 136',
    lead: '#d4ffe4',
    body: '#39ff88',
    hot: '#f4fff9',
    void: '#030806',
    voidRgb: '3, 8, 6',
    panelRgb: '6, 12, 10',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    appTheme: 'cyan',
    accent: '#06b6d4',
    accentRgb: '6, 182, 212',
    lead: '#cffafe',
    body: '#22d3ee',
    hot: '#f0fdff',
    void: '#03080f',
    voidRgb: '3, 8, 15',
    panelRgb: '6, 11, 19',
  },
  {
    id: 'amber',
    label: 'Amber',
    appTheme: 'amber',
    accent: '#f59e0b',
    accentRgb: '245, 158, 11',
    lead: '#fde68a',
    body: '#f59e0b',
    hot: '#fffbec',
    void: '#0c0804',
    voidRgb: '12, 8, 4',
    panelRgb: '16, 11, 6',
  },
  {
    id: 'crimson',
    label: 'Crimson',
    appTheme: 'crimson',
    accent: '#f43f5e',
    accentRgb: '244, 63, 94',
    lead: '#fecdd3',
    body: '#f43f5e',
    hot: '#fff1f3',
    void: '#0d0407',
    voidRgb: '13, 4, 7',
    panelRgb: '17, 7, 12',
  },
]

const DEFAULT_PALETTE = RAIN_PALETTES[0]!

function getPalette(id: PaletteId): RainPalette {
  return RAIN_PALETTES.find((palette) => palette.id === id) ?? DEFAULT_PALETTE
}

function randomGlyph(): string {
  return SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)] ?? '#'
}

function binaryDigit(): string {
  return Math.random() < 0.5 ? '0' : '1'
}

function scrambleColor(palette: RainPalette): string {
  return `rgba(${palette.accentRgb}, 0.6)`
}

function syncAppTheme(themeId: BackgroundThemeId) {
  persistBackgroundTheme(themeId)
  document.documentElement.dataset.theme = themeId

  const { themeColor } = getBackgroundTheme(themeId)
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', themeColor)
  })

  window.dispatchEvent(
    new CustomEvent<BackgroundThemeId>(BACKGROUND_THEME_EVENT, {
      detail: themeId,
    }),
  )
}

type RainDrop = {
  x: number
  y: number
  speed: number
  lastRow: number
  lastChar: string
}

type RainPlane = {
  fontSize: number
  rowHeight: number
  alpha: number
  glow: number
  maxRow: number
  drops: RainDrop[]
}

type RainPulse = {
  x: number
  y: number
  start: number
}

function BinaryRain({ palette }: { palette: RainPalette }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const paletteRef = useRef(palette)
  const staticRedrawRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    paletteRef.current = palette
    staticRedrawRef.current?.()
  }, [palette])

  useEffect(() => {
    const canvasEl = canvasRef.current
    const context = canvasEl?.getContext('2d')
    if (!canvasEl || !context) return

    const canvas: HTMLCanvasElement = canvasEl
    const ctx: CanvasRenderingContext2D = context

    const HALO_RADIUS = 140
    const PULSE_MS = 720
    const PULSE_REACH = 320
    const PULSE_BAND = 42
    const FONT_STACK =
      '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let width = 0
    let height = 0
    let planes: RainPlane[] = []
    let rafId = 0
    let lastFrame = 0
    let resizeTimer: ReturnType<typeof setTimeout> | undefined

    const pointer = { x: 0, y: 0, active: false }
    const pulses: RainPulse[] = []

    const randomRange = (min: number, max: number) =>
      min + Math.random() * (max - min)

    function createPlane(
      fontSize: number,
      rowHeight: number,
      gap: number,
      alpha: number,
      glow: number,
      minSpeed: number,
      maxSpeed: number,
    ): RainPlane {
      const maxRow = Math.ceil(height / rowHeight) + 1
      const columns = Math.max(1, Math.ceil(width / gap))
      const drops: RainDrop[] = []

      for (let i = 0; i < columns; i++) {
        const y = randomRange(-maxRow, maxRow)
        drops.push({
          x: i * gap + gap / 2,
          y,
          speed: randomRange(minSpeed, maxSpeed),
          lastRow: Math.floor(y),
          lastChar: binaryDigit(),
        })
      }

      return { fontSize, rowHeight, alpha, glow, maxRow, drops }
    }

    function rebuild() {
      const activePalette = paletteRef.current
      width = window.innerWidth
      height = window.innerHeight

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
      ctx.fillStyle = activePalette.void
      ctx.fillRect(0, 0, width, height)

      planes = [
        createPlane(11, 14, 20, 0.22, 0, 4, 8.5),
        createPlane(15, 19, 28, 0.72, 8, 9, 17),
      ]
    }

    function pulseEnergy(x: number, y: number, now: number): number {
      let energy = 0

      for (const pulse of pulses) {
        const age = now - pulse.start
        if (age < 0 || age > PULSE_MS) continue

        const progress = age / PULSE_MS
        const radius = progress * PULSE_REACH
        const distance = Math.abs(
          Math.hypot(x - pulse.x, y - pulse.y) - radius,
        )

        if (distance < PULSE_BAND) {
          energy = Math.max(
            energy,
            (1 - progress) * (1 - distance / PULSE_BAND),
          )
        }
      }

      return energy
    }

    function drawStaticFrame() {
      const activePalette = paletteRef.current
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
      ctx.fillStyle = activePalette.void
      ctx.fillRect(0, 0, width, height)

      for (const plane of planes) {
        ctx.font = `500 ${plane.fontSize}px ${FONT_STACK}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        for (const drop of plane.drops) {
          const headRow = Math.floor(randomRange(2, plane.maxRow))
          const tail = Math.floor(randomRange(6, 15))

          for (let step = 0; step < tail; step++) {
            const row = headRow - step
            if (row < 0) break

            ctx.globalAlpha = plane.alpha * (1 - step / tail)
            ctx.fillStyle = step === 0 ? activePalette.lead : activePalette.body
            ctx.fillText(
              binaryDigit(),
              drop.x,
              row * plane.rowHeight + plane.rowHeight / 2,
            )
          }
        }
      }

      ctx.globalAlpha = 1
    }

    function drawFrame(now: number, dt: number) {
      const activePalette = paletteRef.current

      // Time-based trail fade keeps comet length identical on 60Hz and 120Hz.
      const fade = 1 - Math.pow(1 - 0.1, dt * 60)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
      ctx.fillStyle = `rgba(${activePalette.voidRgb}, ${fade.toFixed(3)})`
      ctx.fillRect(0, 0, width, height)

      if (pointer.active) {
        const halo = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          HALO_RADIUS,
        )
        halo.addColorStop(0, `rgba(${activePalette.accentRgb}, 0.035)`)
        halo.addColorStop(0.55, `rgba(${activePalette.accentRgb}, 0.014)`)
        halo.addColorStop(1, `rgba(${activePalette.accentRgb}, 0)`)
        ctx.fillStyle = halo
        ctx.fillRect(
          pointer.x - HALO_RADIUS,
          pointer.y - HALO_RADIUS,
          HALO_RADIUS * 2,
          HALO_RADIUS * 2,
        )
      }

      for (const plane of planes) {
        ctx.font = `500 ${plane.fontSize}px ${FONT_STACK}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        for (const drop of plane.drops) {
          const headY = drop.y * plane.rowHeight
          let heat = 0

          if (pointer.active) {
            const distance = Math.hypot(
              drop.x - pointer.x,
              headY - pointer.y,
            )
            heat = Math.max(0, 1 - distance / HALO_RADIUS)
          }

          drop.y += drop.speed * (1 + heat * 2.2) * dt
          const row = Math.floor(drop.y)
          if (row <= drop.lastRow) continue

          if (row > plane.maxRow) {
            const resetY = -randomRange(1, 6)
            drop.y = resetY
            drop.lastRow = Math.floor(resetY)
            continue
          }

          const y = row * plane.rowHeight + plane.rowHeight / 2
          const energy = Math.min(
            1,
            heat + pulseEnergy(drop.x, y, now),
          )
          const isHot = energy > 0.16

          // Repaint the previous head in the stream body hue so each trail
          // shifts from bright lead -> accent as it fades.
          if (drop.lastRow >= 0) {
            ctx.globalAlpha = plane.alpha * 0.8
            ctx.fillStyle = isHot ? activePalette.lead : activePalette.body
            ctx.shadowBlur = 0
            ctx.fillText(
              drop.lastChar,
              drop.x,
              drop.lastRow * plane.rowHeight + plane.rowHeight / 2,
            )
          }

          const nextChar = binaryDigit()
          ctx.globalAlpha = Math.min(
            1,
            plane.alpha * (1 + heat * 0.3 + energy * 0.55),
          )
          ctx.fillStyle = isHot ? activePalette.hot : activePalette.lead
          ctx.shadowBlur = plane.glow + energy * 12
          ctx.shadowColor = activePalette.accent
          ctx.fillText(nextChar, drop.x, y)
          ctx.shadowBlur = 0
          ctx.shadowColor = 'transparent'

          drop.lastChar = nextChar
          drop.lastRow = row
        }
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i]
        if (!pulse) continue

        const age = now - pulse.start
        if (age > PULSE_MS) {
          pulses.splice(i, 1)
          continue
        }

        const progress = Math.max(0, age / PULSE_MS)
        ctx.beginPath()
        ctx.arc(
          pulse.x,
          pulse.y,
          Math.max(1, progress * PULSE_REACH),
          0,
          Math.PI * 2,
        )
        ctx.lineWidth = 1.25 + (1 - progress) * 1.25
        ctx.strokeStyle = `rgba(${activePalette.accentRgb}, ${(
          (1 - progress) *
          0.3
        ).toFixed(3)})`
        ctx.stroke()
      }

      ctx.globalAlpha = 1
    }

    function frame(now: number) {
      if (document.hidden) {
        rafId = 0
        return
      }

      const delta = lastFrame
        ? Math.min(0.05, Math.max(0, (now - lastFrame) / 1000))
        : 1 / 60
      lastFrame = now

      drawFrame(now, delta)
      rafId = window.requestAnimationFrame(frame)
    }

    function startLoop() {
      if (rafId || prefersReduced) return
      lastFrame = 0
      rafId = window.requestAnimationFrame(frame)
    }

    function stopLoop() {
      if (!rafId) return
      cancelAnimationFrame(rafId)
      rafId = 0
    }

    function onPointerMove(event: PointerEvent) {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = true
    }

    function onPointerOut(event: PointerEvent) {
      if (!event.relatedTarget) pointer.active = false
    }

    function onPointerDown(event: PointerEvent) {
      if (event.pointerType === 'mouse' && event.button !== 0) return

      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('button, a, input, select, textarea, [role="button"]')) {
        return
      }

      pulses.push({
        x: event.clientX,
        y: event.clientY,
        start: performance.now(),
      })
      if (pulses.length > 4) pulses.shift()
    }

    function onVisibilityChange() {
      if (document.hidden) {
        stopLoop()
      } else {
        startLoop()
      }
    }

    function onResize() {
      if (resizeTimer) clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        rebuild()
        if (prefersReduced) drawStaticFrame()
      }, 150)
    }

    rebuild()

    if (prefersReduced) {
      staticRedrawRef.current = drawStaticFrame
      drawStaticFrame()
    } else {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('pointerdown', onPointerDown, { passive: true })
      window.addEventListener('pointerout', onPointerOut, { passive: true })
      startLoop()
    }

    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      stopLoop()
      if (resizeTimer) clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerout', onPointerOut)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      staticRedrawRef.current = null
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  )
}

function CornerBrackets({ rgb }: { rgb: string }) {
  const color = `rgba(${rgb}, 0.75)`
  const base = 'pointer-events-none absolute h-3.5 w-3.5'

  return (
    <>
      <span
        aria-hidden="true"
        className={`${base} left-2.5 top-2.5 border-l-[1.5px] border-t-[1.5px]`}
        style={{ borderColor: color }}
      />
      <span
        aria-hidden="true"
        className={`${base} right-2.5 top-2.5 border-r-[1.5px] border-t-[1.5px]`}
        style={{ borderColor: color }}
      />
      <span
        aria-hidden="true"
        className={`${base} bottom-2.5 left-2.5 border-b-[1.5px] border-l-[1.5px]`}
        style={{ borderColor: color }}
      />
      <span
        aria-hidden="true"
        className={`${base} bottom-2.5 right-2.5 border-b-[1.5px] border-r-[1.5px]`}
        style={{ borderColor: color }}
      />
    </>
  )
}

function BootOverlay({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const percentRef = useRef<HTMLSpanElement>(null)
  const badgeRef = useRef<HTMLSpanElement>(null)
  const srStatusRef = useRef<HTMLSpanElement>(null)
  const dismissRef = useRef<(() => void) | null>(null)

  const [paletteId, setPaletteId] = useState<PaletteId>('green')
  const palette = getPalette(paletteId)
  const paletteRef = useRef<RainPalette>(palette)

  const charRefs = useRef<(HTMLSpanElement | null)[][]>(
    DIAGNOSTIC_LINES.map((line) =>
      Array.from({ length: line.value.length }, () => null),
    ),
  )

  useEffect(() => {
    paletteRef.current = palette

    // Keep glyphs already on screen in step with the live accent colour.
    charRefs.current.forEach((spans) => {
      spans.forEach((span) => {
        if (!span) return
        if (span.dataset.locked === '1') {
          span.style.color = LOCKED_TEXT
        } else {
          span.style.color = scrambleColor(palette)
          span.style.opacity = span.textContent === '·' ? '0.35' : '0.55'
        }
      })
    })
  }, [palette])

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
        span.style.color = scrambleColor(paletteRef.current)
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

    // Fade the overlay in on its own frame so the 320ms transition runs.
    const enterFrame = window.requestAnimationFrame(() => {
      if (!root || exiting) return
      root.style.opacity = '1'
      root.style.transform = 'scale(1)'
    })

    function setLocked(span: HTMLSpanElement, char: string) {
      span.textContent = char
      span.dataset.locked = '1'
      span.style.color = LOCKED_TEXT
      span.style.opacity = '1'
    }

    function setScrambled(span: HTMLSpanElement) {
      span.textContent = randomGlyph()
      span.dataset.locked = '0'
      span.style.color = scrambleColor(paletteRef.current)
      span.style.opacity = '0.55'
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

      cancelAnimationFrame(enterFrame)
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
        root.style.transform = 'scale(1.03)'
        root.style.pointerEvents = 'none'
      }

      const waitMs = prefersReduced ? 60 : TIMELINE.exitDuration
      exitTimer = setTimeout(() => {
        onDone()
      }, waitMs)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat) return
      if (event.key !== 'Escape' && event.key !== 'Enter') return

      // Enter on a focused control (skip / colour pill) belongs to that control.
      const target = event.target instanceof Element ? event.target : null
      if (
        event.key === 'Enter' &&
        target?.closest('button, a, input, select, textarea, [role="button"]')
      ) {
        return
      }

      event.preventDefault()
      startExit()
    }

    dismissRef.current = startExit
    window.addEventListener('keydown', onKeyDown)

    if (prefersReduced) {
      finalizeAll()
      holdTimer = setTimeout(startExit, 900)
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

        // Calm scramble refresh (~70ms cadence) for unresolved characters.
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
            Math.max(0, BOOT_DURATION_MS - TIMELINE.grantedAt),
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

  const choosePalette = (next: RainPalette) => {
    setPaletteId(next.id)
    syncAppTheme(next.appTheme)
  }

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden px-4 py-20 transition-[opacity,transform] duration-[320ms] motion-reduce:transition-none sm:px-6"
      style={{
        backgroundColor: palette.void,
        opacity: 0,
        transform: 'scale(1.02)',
        willChange: 'opacity, transform',
        transitionTimingFunction:
          'var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1))',
      }}
    >
      <BinaryRain palette={palette} />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background: `radial-gradient(ellipse 75% 65% at 50% 50%, transparent 38%, rgba(${palette.voidRgb}, 0.6) 100%)`,
        }}
      />

      <span
        ref={srStatusRef}
        role="status"
        aria-live="polite"
        className="sr-only"
      />

      <button
        type="button"
        onClick={() => dismissRef.current?.()}
        aria-label="Skip boot animation"
        className="boot-skip absolute right-4 top-4 z-20 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border px-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] transition-[filter,transform] duration-150 active:translate-y-px sm:right-6 sm:top-6"
        style={
          {
            '--pill-rgb': palette.accentRgb,
            borderColor: `rgba(${palette.accentRgb}, 0.32)`,
            backgroundColor: `rgba(${palette.panelRgb}, 0.72)`,
            color: '#eaf3ee',
          } as CSSProperties
        }
      >
        {'[ SKIP · ESC ]'}
      </button>

      <section
        aria-labelledby="boot-wordmark"
        className="relative z-10 w-full max-w-[560px] rounded-2xl border p-5 sm:p-8"
        style={{
          backgroundColor: `rgba(${palette.panelRgb}, 0.78)`,
          borderColor: `rgba(${palette.accentRgb}, 0.32)`,
          boxShadow: `0 24px 80px rgba(0, 0, 0, 0.55), 0 0 64px rgba(${palette.accentRgb}, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.06)`,
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          transition:
            'background-color 320ms var(--ease-out, ease-out), border-color 320ms var(--ease-out, ease-out), box-shadow 320ms var(--ease-out, ease-out)',
        }}
      >
        <CornerBrackets rgb={palette.accentRgb} />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px"
          style={{
            background: `linear-gradient(90deg, transparent, rgba(${palette.accentRgb}, 0.9), transparent)`,
          }}
        />

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <span
              className="block font-mono text-[10px] font-medium uppercase tracking-[0.26em]"
              style={{
                color: `rgba(${palette.accentRgb}, 0.9)`,
                transition: 'color 320ms var(--ease-out, ease-out)',
              }}
            >
              Project NOVUS
            </span>
            <h2
              id="boot-wordmark"
              className="mt-2 font-sans text-[24px] font-bold leading-none tracking-[0.18em] sm:text-[28px]"
              style={{ color: LOCKED_TEXT }}
            >
              NEXUS
            </h2>
          </div>

          <span
            className="inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.16em]"
            style={{
              borderColor: `rgba(${palette.accentRgb}, 0.3)`,
              backgroundColor: `rgba(${palette.accentRgb}, 0.08)`,
              color: '#dcebe3',
              transition:
                'border-color 320ms var(--ease-out, ease-out), background-color 320ms var(--ease-out, ease-out)',
            }}
          >
            <span
              aria-hidden="true"
              className="live-dot"
              style={{
                width: 5,
                height: 5,
                backgroundColor: palette.accent,
                boxShadow: `0 0 10px rgba(${palette.accentRgb}, 0.9)`,
              }}
            />
            {'SANDBOX · FICTIONAL'}
          </span>
        </div>

        <div
          aria-hidden="true"
          className="mt-6 overflow-hidden rounded-xl border sm:mt-7"
          style={{
            borderColor: `rgba(${palette.accentRgb}, 0.16)`,
            backgroundColor: `rgba(${palette.voidRgb}, 0.42)`,
            transition:
              'border-color 320ms var(--ease-out, ease-out), background-color 320ms var(--ease-out, ease-out)',
          }}
        >
          {DIAGNOSTIC_LINES.map((line, lineIndex) => (
            <div
              key={line.id}
              className="flex items-center justify-between gap-3 px-3.5 py-[11px] sm:px-4 sm:py-3"
              style={
                lineIndex > 0
                  ? { borderTop: `1px solid rgba(${palette.accentRgb}, 0.12)` }
                  : undefined
              }
            >
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <span
                  className="font-mono text-[10px] tabular-nums sm:text-[11px]"
                  style={{ color: palette.accent, opacity: 0.9 }}
                >
                  {line.id}
                </span>

                <span
                  className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.14em] sm:text-[11px]"
                  style={{ color: '#eef6f1' }}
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
                    style={{ color: scrambleColor(palette), opacity: 0.35 }}
                  >
                    ·
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5 sm:mt-6">
          <div className="flex items-center justify-between gap-3">
            <span
              className="font-mono text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'rgba(233, 244, 238, 0.55)' }}
            >
              Subsystem Handshake
            </span>

            <span
              ref={percentRef}
              className="font-mono text-[10px] tabular-nums tracking-[0.08em] sm:text-[11px]"
              style={{ color: palette.accent }}
            >
              000%
            </span>
          </div>

          <div
            aria-hidden="true"
            className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full"
            style={{ backgroundColor: `rgba(${palette.accentRgb}, 0.14)` }}
          >
            <div
              ref={barRef}
              className="h-full w-full origin-left rounded-full"
              style={{
                background: `linear-gradient(90deg, rgba(${palette.accentRgb}, 0.55), ${palette.accent})`,
                boxShadow: `0 0 14px rgba(${palette.accentRgb}, 0.65)`,
                transform: 'scaleX(0)',
                willChange: 'transform',
              }}
            />
          </div>

          <div className="mt-5 flex justify-center sm:mt-6">
            <span
              ref={badgeRef}
              aria-hidden="true"
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none"
              style={{
                borderColor: `rgba(${palette.accentRgb}, 0.45)`,
                backgroundColor: `rgba(${palette.accentRgb}, 0.12)`,
                color: palette.lead,
                boxShadow: `0 0 24px rgba(${palette.accentRgb}, 0.28)`,
                opacity: 0,
                transform: 'translateY(6px)',
              }}
            >
              <Check size={14} strokeWidth={2.4} />
              Access Granted
            </span>
          </div>
        </div>

        <div
          className="mt-6 flex flex-wrap items-center gap-2 border-t pt-4 sm:mt-7 sm:pt-5"
          style={{
            borderColor: `rgba(${palette.accentRgb}, 0.14)`,
            transition: 'border-color 320ms var(--ease-out, ease-out)',
          }}
        >
          <span
            className="mr-auto font-mono text-[9px] uppercase tracking-[0.2em]"
            style={{ color: 'rgba(233, 244, 238, 0.5)' }}
          >
            Rain Color
          </span>

          <div role="group" aria-label="Binary rain color" className="flex flex-wrap items-center gap-1.5">
            {RAIN_PALETTES.map((option) => {
              const selected = option.id === palette.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => choosePalette(option)}
                  aria-pressed={selected}
                  aria-label={`${option.label} rain color and app theme`}
                  title={`${option.label} — rain color and app theme`}
                  className="boot-pill inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em]"
                  style={{ '--pill-rgb': option.accentRgb } as CSSProperties}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: option.accent,
                      boxShadow: selected
                        ? `0 0 10px ${option.accent}`
                        : 'none',
                    }}
                  />
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>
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

    const handleReplay = () => setActive(true)
    window.addEventListener(BOOT_REPLAY_EVENT, handleReplay)
    return () => window.removeEventListener(BOOT_REPLAY_EVENT, handleReplay)
  }, [])

  const handleDone = useCallback(() => {
    setActive(false)
  }, [])

  if (!active) return null

  return <BootOverlay onDone={handleDone} />
}
