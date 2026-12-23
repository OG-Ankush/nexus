'use client'

import { useRef } from 'react'
import { Command, Keyboard, X } from 'lucide-react'
import { useOverlay } from './use-overlay'

const GROUPS: { title: string; shortcuts: { keys: string[]; label: string }[] }[] = [
  {
    title: 'Global',
    shortcuts: [
      { keys: ['Ctrl', 'K'], label: 'Open the command palette (Cmd+K on macOS)' },
      { keys: ['?'], label: 'Open this shortcut cheat sheet' },
      { keys: ['Esc'], label: 'Close palettes, drawers, and dialogs' },
    ],
  },
  {
    title: 'Go to',
    shortcuts: [
      { keys: ['g', 'h'], label: 'Home' },
      { keys: ['g', 'm'], label: 'Missions' },
      { keys: ['g', 'n'], label: 'Network Map' },
      { keys: ['g', 't'], label: 'Terminal' },
      { keys: ['g', 'l'], label: 'Labs' },
    ],
  },
  {
    title: 'Terminal',
    shortcuts: [
      { keys: ['Enter'], label: 'Run the typed fictional command' },
      { keys: ['Tab'], label: 'Autocomplete commands and node IDs' },
      { keys: ['↑', '↓'], label: 'Walk command history' },
    ],
  },
]

export default function ShortcutModal({ onClose }: { onClose: () => void }) {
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
        className="disclaimer-modal nx-shortcuts-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nx-shortcuts-title"
        ref={modalRef}
        tabIndex={-1}
      >
        <button
          type="button"
          className="icon-button modal-close"
          onClick={onClose}
          aria-label="Close shortcut cheat sheet"
        >
          <X size={18} />
        </button>
        <span className="eyebrow">
          <Keyboard size={14} /> KEYBOARD CHEAT SHEET
        </span>
        <h2 id="nx-shortcuts-title">Move at the speed of thought.</h2>
        <p className="nx-shortcuts-note">
          Shortcuts pause while you type in an input, textarea, select, or the terminal prompt.
        </p>

        <div className="nx-shortcut-groups">
          {GROUPS.map((group) => (
            <div className="nx-shortcut-group" key={group.title}>
              <span className="metric-label">{group.title}</span>
              <ul>
                {group.shortcuts.map((shortcut) => (
                  <li key={shortcut.label}>
                    <span className="nx-shortcut-keys">
                      {shortcut.keys.map((key, index) => (
                        <span key={`${key}-${index}`}>
                          {index > 0 && <i>+</i>}
                          <kbd>{key}</kbd>
                        </span>
                      ))}
                    </span>
                    <span>{shortcut.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <button type="button" className="primary-button" onClick={onClose}>
          <Command size={15} /> Back to the sandbox
        </button>
      </section>
    </div>
  )
}
