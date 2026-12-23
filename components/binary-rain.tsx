'use client'

import { useEffect, useRef } from 'react'
import { BACKGROUND_THEME_EVENT } from '@/lib/background-themes'

const COLUMN_WIDTH = 20
const ROW_HEIGHT = 16
const FONT = '500 12px "Geist Mono", ui-monospace, monospace'
const FALLBACK_ACCENT = '6, 182, 212'

type Column = {
  headRow: number
  speed: number
  length: number
  digits: string[]
  previousRow: number
}

function createColumn(length: number, rows: number, seedOnScreen: boolean): Column {
  const headRow = seedOnScreen
    ? Math.random() * (rows + length + 6) - length - 3
    : -length - Math.random() * 14

  return {
    headRow,
    speed: 6 + Math.random() * 9,
    length,
    digits: Array.from({ length }, () => (Math.random() < 0.5 ? '0' : '1')),
    previousRow: Math.floor(headRow),
  }
}

function readAccentColor() {
  const accent = getComputedStyle(document.documentElement)
    .getPropertyValue('--accent-rgb')
    .trim()

  return accent || FALLBACK_ACCENT
}

export default function BinaryRain({ paused = false }: { paused?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return

    const context = canvas.getContext('2d', { alpha: true })
    if (!context) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let columns: Column[] = []
    let accent = readAccentColor()
    let frame = 0
    let lastTime = 0
    let disposed = false

    const buildColumns = () => {
      const rows = height / ROW_HEIGHT
      const count = Math.ceil(width / COLUMN_WIDTH)
      columns = Array.from({ length: count }, () =>
        createColumn(5 + Math.floor(Math.random() * 9), rows, true),
      )
    }

    const resize = () => {
      const bounds = host.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      width = Math.max(1, Math.round(bounds.width))
      height = Math.max(1, Math.round(bounds.height))
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      buildColumns()
    }

    const advance = (delta: number) => {
      for (const column of columns) {
        column.headRow += column.speed * delta
        const nextRow = Math.floor(column.headRow)
        let rowsAdded = nextRow - column.previousRow

        if (rowsAdded <= 0) continue

        // Keep long frames from dumping a whole stack of digits at once.
        if (rowsAdded > 3) {
          rowsAdded = 3
          column.previousRow = nextRow
        } else {
          column.previousRow = nextRow
        }

        for (let step = 0; step < rowsAdded; step += 1) {
          column.digits.unshift(Math.random() < 0.5 ? '0' : '1')
        }
        column.digits.length = column.length
      }
    }

    const draw = () => {
      context.clearRect(0, 0, width, height)
      context.font = FONT
      context.textAlign = 'center'
      context.textBaseline = 'middle'

      const rowsOnScreen = height / ROW_HEIGHT

      columns.forEach((column, index) => {
        if (column.headRow - column.length > rowsOnScreen) {
          column.headRow = -column.length - Math.random() * 14
          column.previousRow = Math.floor(column.headRow)
          column.speed = 6 + Math.random() * 9
          column.length = 5 + Math.floor(Math.random() * 9)
          column.digits = Array.from({ length: column.length }, () =>
            Math.random() < 0.5 ? '0' : '1',
          )
        }

        const x = Math.round(index * COLUMN_WIDTH + COLUMN_WIDTH / 2) + 0.5

        for (let offset = 0; offset < column.length; offset += 1) {
          const row = column.headRow - offset
          if (row < -1 || row > rowsOnScreen + 1) continue

          const digit = column.digits[offset]
          const y = Math.round(row * ROW_HEIGHT + ROW_HEIGHT / 2)
          const falloff = 1 - offset / Math.max(1, column.length - 1)
          const alpha = offset === 0 ? 0.92 : 0.05 + Math.pow(falloff, 1.65) * 0.56

          context.fillStyle = `rgba(${accent}, ${alpha.toFixed(3)})`
          context.fillText(digit, x, y)
        }
      })
    }

    const tick = (time: number) => {
      if (disposed) return

      frame = window.requestAnimationFrame(tick)

      if (document.hidden) {
        lastTime = 0
        return
      }

      if (lastTime === 0) {
        lastTime = time
        draw()
        return
      }

      const delta = Math.min((time - lastTime) / 1000, 0.05)
      lastTime = time

      advance(delta)
      draw()
    }

    const stopLoop = () => {
      window.cancelAnimationFrame(frame)
      frame = 0
      lastTime = 0
    }

    const syncTheme = () => {
      accent = readAccentColor()
      if (paused || reduceMotion.matches) draw()
    }

    const startLoop = () => {
      stopLoop()
      if (paused || reduceMotion.matches) {
        draw()
        return
      }
      draw()
      frame = window.requestAnimationFrame(tick)
    }

    resize()
    syncTheme()
    startLoop()

    let resizeFrame = 0
    const handleResize = () => {
      window.cancelAnimationFrame(resizeFrame)
      resizeFrame = window.requestAnimationFrame(() => {
        resize()
        startLoop()
      })
    }

    const handleVisibility = () => {
      lastTime = 0
    }

    const handleMotionPreference = () => {
      startLoop()
    }

    const handleThemeChange = () => {
      syncTheme()
    }

    const observer = new MutationObserver(() => {
      syncTheme()
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-nexus-theme', 'style'],
    })

    window.addEventListener('resize', handleResize)
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener(BACKGROUND_THEME_EVENT, handleThemeChange)
    reduceMotion.addEventListener('change', handleMotionPreference)

    document.fonts?.ready.then(() => {
      if (!disposed && (paused || reduceMotion.matches)) draw()
    })

    return () => {
      disposed = true
      stopLoop()
      window.cancelAnimationFrame(resizeFrame)
      observer.disconnect()
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener(BACKGROUND_THEME_EVENT, handleThemeChange)
      reduceMotion.removeEventListener('change', handleMotionPreference)
    }
  }, [paused])

  return <canvas ref={canvasRef} className="binary-rain" aria-hidden="true" />
}
