'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, TerminalSquare, Trash2 } from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import { getCompletions, type OutputBlock, type OutputLine } from '@/lib/sandbox/commands'
import { copyToClipboard } from '@/lib/sandbox/format'

const MAX_LINES = 300
const PROMPT = 'analyst@nexus-sandbox:~$'

const WELCOME_LINES: OutputLine[] = [
  { text: 'NEXUS SANDBOX SHELL v1.0 · fictional environment · no external requests', tone: 'accent' },
  { text: 'Operator: analyst@nexus-sandbox · session is browser-local and simulated' },
  { text: 'Type `help` for the command reference. Tab autocompletes · ↑ ↓ walks history.', tone: 'dim' },
]

type RenderedBlock = {
  id: string
  prompt?: string
  lines: OutputLine[]
  visible: number
  animated?: boolean
  ms?: number
}

// Module-level session keeps terminal scrollback + history across view switches.
let sessionBlocks: RenderedBlock[] | null = null
let sessionHistory: string[] = []
let blockSeq = 0

export default function TerminalView() {
  const queuedCommand = useSandbox((snapshot) => snapshot.queuedCommand)
  const [blocks, setBlocks] = useState<RenderedBlock[]>(() => {
    if (sessionBlocks) return sessionBlocks
    return [{ id: 'welcome', lines: WELCOME_LINES, visible: WELCOME_LINES.length }]
  })
  const [history, setHistory] = useState<string[]>(() => [...sessionHistory])
  const [historyIndex, setHistoryIndex] = useState<number | null>(null)
  const [input, setInput] = useState('')
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [copiedBlockId, setCopiedBlockId] = useState<string | null>(null)

  const outputRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const timersRef = useRef<number[]>([])

  useEffect(() => {
    sessionBlocks = blocks
  }, [blocks])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers) window.clearInterval(timer)
    }
  }, [])

  const clearTimers = useCallback(() => {
    for (const timer of timersRef.current) window.clearInterval(timer)
    timersRef.current = []
  }, [])

  const appendBlocks = useCallback((prompt: string | undefined, incoming: OutputBlock[]) => {
    const created: RenderedBlock[] = incoming.map((block, index) => {
      const animated = !!block.animate && block.lines.length > 1
      return {
        id: `blk-${++blockSeq}`,
        prompt: index === 0 ? prompt : undefined,
        lines: block.lines,
        visible: animated ? 1 : block.lines.length,
        animated,
        ms: block.animateMs ?? 160,
      }
    })

    setBlocks((previous) => {
      const next = [...previous, ...created]
      let total = next.reduce((sum, block) => sum + Math.max(1, block.lines.length), 0)
      while (total > MAX_LINES && next.length > 1) {
        const removed = next.shift()
        if (!removed) break
        total -= Math.max(1, removed.lines.length)
      }
      return next
    })

    for (const entry of created) {
      if (!entry.animated || !entry.ms) continue
      const total = entry.lines.length
      let revealed = 1
      const timer = window.setInterval(() => {
        revealed += 1
        setBlocks((previous) =>
          previous.map((block) =>
            block.id === entry.id
              ? { ...block, visible: Math.min(revealed, block.lines.length) }
              : block,
          ),
        )
        if (revealed >= total) window.clearInterval(timer)
      }, entry.ms)
      timersRef.current.push(timer)
    }
  }, [])

  const execute = useCallback(
    (raw: string) => {
      const trimmed = raw.trim()
      if (!trimmed) return
      const previousHistory = sessionHistory
      const nextHistory = [...previousHistory, trimmed]
      sessionHistory = nextHistory
      setHistory(nextHistory)
      setHistoryIndex(null)
      setSuggestion(null)

      const result = sandbox.runTerminalCommand(trimmed, previousHistory)
      setInput('')

      if (result.clear) {
        clearTimers()
        setBlocks([])
        sessionBlocks = []
        return
      }

      appendBlocks(trimmed, result.blocks)
    },
    [appendBlocks, clearTimers],
  )

  useEffect(() => {
    if (!queuedCommand) return
    if (!sandbox.consumeQueuedCommand(queuedCommand.nonce)) return
    execute(queuedCommand.command)
  }, [queuedCommand, execute])

  const scrollSignal = useMemo(
    () => blocks.reduce((sum, block) => sum + block.visible, 0),
    [blocks],
  )

  useEffect(() => {
    const element = outputRef.current
    if (!element) return
    element.scrollTop = element.scrollHeight
  }, [scrollSignal])

  const navigateHistory = (direction: number) => {
    if (history.length === 0) return
    let nextIndex: number | null
    if (direction < 0) {
      nextIndex = historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1)
    } else if (historyIndex === null) {
      nextIndex = null
    } else {
      nextIndex = historyIndex + 1 >= history.length ? null : historyIndex + 1
    }
    setHistoryIndex(nextIndex)
    setInput(nextIndex === null ? '' : history[nextIndex])
  }

  const autocomplete = () => {
    const snapshot = sandbox.getSnapshot()
    const matches = getCompletions(snapshot, input)
    if (matches.length === 0) {
      setSuggestion(null)
      return
    }
    if (matches.length === 1) {
      setInput(matches[0])
      setSuggestion(null)
      return
    }
    let prefix = matches[0]
    for (const match of matches.slice(1)) {
      let index = 0
      while (
        index < prefix.length &&
        index < match.length &&
        prefix[index].toLowerCase() === match[index].toLowerCase()
      ) {
        index += 1
      }
      prefix = prefix.slice(0, index)
    }
    if (prefix.length > input.length) setInput(prefix)
    const tokens = matches.map((match) => match.split(' ').slice(-1)[0])
    setSuggestion(
      tokens.slice(0, 8).join(' · ') + (tokens.length > 8 ? ` · +${tokens.length - 8}` : ''),
    )
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Respect CJK IME composition; Safari desktop can report keyCode 229 on the final event.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Enter') {
      event.preventDefault()
      execute(input)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      navigateHistory(-1)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      navigateHistory(1)
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      autocomplete()
      return
    }
  }

  const copyWithToast = async (text: string) => {
    const ok = await copyToClipboard(text)
    sandbox.toast(ok ? 'Output copied' : 'Copy blocked by this browser', ok ? 'success' : 'warn')
  }

  const copyBlock = async (block: RenderedBlock) => {
    await copyWithToast(block.lines.map((line) => line.text).join('\n'))
    setCopiedBlockId(block.id)
    window.setTimeout(() => setCopiedBlockId((current) => (current === block.id ? null : current)), 1600)
  }

  const copyBuffer = async () => {
    const text = blocks
      .map((block) =>
        [
          block.prompt ? `${PROMPT} ${block.prompt}` : null,
          ...block.lines.map((line) => line.text),
        ]
          .filter((line): line is string => line !== null)
          .join('\n'),
      )
      .join('\n')
    await copyWithToast(text || 'No terminal output yet.')
  }

  const clearBuffer = () => {
    clearTimers()
    setBlocks([])
    sessionBlocks = []
    setSuggestion(null)
    inputRef.current?.focus()
  }

  const focusInputFromShell = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('button, a, input, pre')) return
    if (window.getSelection()?.toString()) return
    inputRef.current?.focus()
  }

  return (
    <main className="workspace-main nx-view nx-terminal-view">
      <div className="workspace-breadcrumb">
        <button type="button" onClick={() => sandbox.setActiveView('Home')}>
          NEXUS / HOME
        </button>
        <span>/</span>
        TERMINAL
      </div>

      <section className="workspace-hero">
        <span className="eyebrow">
          <TerminalSquare size={14} /> SAMPLE ENVIRONMENT <i /> SIMULATED
        </span>
        <h1>Inspect the sample logs.</h1>
        <p>
          A fictional shell connected to the live sandbox state. Every command, node, and event is
          generated locally in your browser — nothing here touches a real network.
        </p>
      </section>

      <section className="nx-term-shell" aria-label="Simulated NEXUS terminal">
        <header className="nx-term-head">
          <div className="nx-term-title">
            <span className="nx-term-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="nx-term-title-text">{PROMPT}</span>
            <small>FICTIONAL SHELL · LOCAL ONLY</small>
          </div>
          <div className="nx-term-tools">
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={copyBuffer}
              aria-label="Copy terminal output buffer"
            >
              <Copy size={13} /> Copy buffer
            </button>
            <button type="button" className="nx-btn nx-btn-ghost" onClick={clearBuffer}>
              <Trash2 size={13} /> Clear
            </button>
          </div>
        </header>

        <div
          className="nx-term-body"
          ref={outputRef}
          role="log"
          aria-label="Terminal output"
          onClick={focusInputFromShell}
        >
          {blocks.length === 0 && (
            <p className="nx-term-empty">
              Output cleared. Type <code>help</code> to bring the command reference back.
            </p>
          )}

          {blocks.map((block) => {
            const visibleLines = block.lines.slice(0, block.visible)
            const isRevealing = block.visible < block.lines.length
            return (
              <div className="nx-term-block" key={block.id}>
                {block.prompt && (
                  <div className="nx-term-cmd">
                    <span className="nx-term-prompt">{PROMPT}</span>
                    <span className="nx-term-cmd-text">{block.prompt}</span>
                  </div>
                )}
                {visibleLines.length > 0 && (
                  <div className="nx-term-out-wrap">
                    <pre className="nx-term-out" aria-busy={isRevealing || undefined}>
                      {visibleLines.map((line, index) => (
                        <span
                          key={`${block.id}-${index}`}
                          className={`nx-out-line nx-out-${line.tone ?? 'default'}`}
                        >
                          {line.text}
                          {'\n'}
                        </span>
                      ))}
                    </pre>
                    {!block.prompt && (
                      <button
                        type="button"
                        className="nx-copy-btn"
                        onClick={() => copyBlock(block)}
                        aria-label="Copy this output block"
                      >
                        {copiedBlockId === block.id ? <Check size={12} /> : <Copy size={12} />}
                      </button>
                    )}
                  </div>
                )}
                {block.prompt && visibleLines.length > 0 && !isRevealing && (
                  <button
                    type="button"
                    className="nx-copy-btn nx-copy-btn-inline"
                    onClick={() => copyBlock(block)}
                    aria-label={`Copy output for ${block.prompt}`}
                  >
                    {copiedBlockId === block.id ? <Check size={11} /> : <Copy size={11} />}
                  </button>
                )}
              </div>
            )
          })}

          <div className="nx-term-input-row">
            <label className="nx-term-prompt" htmlFor="nx-term-input">
              {PROMPT}
            </label>
            <input
              id="nx-term-input"
              ref={inputRef}
              className="nx-term-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a command… (help)"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-describedby="nx-term-hint"
            />
          </div>
          <p id="nx-term-hint" className="nx-term-hint" role="status" aria-live="polite">
            {suggestion
              ? `Tab suggestions: ${suggestion}`
              : 'Tab autocompletes · ↑ ↓ history · Enter runs · fictional commands only'}
          </p>
        </div>
      </section>
    </main>
  )
}
