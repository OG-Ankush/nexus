'use client'

import { useMemo, useState } from 'react'
import { Check, Eye, EyeOff, LockKeyhole, TriangleAlert, X } from 'lucide-react'
import { analyzePassword } from '@/lib/sandbox/crypto'

const EXAMPLE_STRONG = 'N3xus!Beacon#2026'

function strengthSegments(entropy: number, hasInput: boolean) {
  if (!hasInput) return 0
  if (entropy >= 80) return 5
  if (entropy >= 60) return 4
  if (entropy >= 36) return 3
  if (entropy >= 28) return 2
  return 1
}

export default function CryptoPassword() {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const analysis = useMemo(() => analyzePassword(password), [password])
  const segments = strengthSegments(analysis.entropy, password.length > 0)

  return (
    <section className="nx-lab-card" aria-labelledby="nx-pw-title">
      <header className="nx-lab-head">
        <div>
          <span className="eyebrow">
            <LockKeyhole size={13} /> PASSWORD ESTIMATOR
          </span>
          <h3 id="nx-pw-title">Local-only strength estimator</h3>
          <p>
            An educational entropy estimate runs entirely in this tab. Nothing is saved, sent, or
            compared against any real service.
          </p>
        </div>
        <button
          type="button"
          className="nx-btn nx-btn-ghost"
          onClick={() => {
            setPassword(EXAMPLE_STRONG)
            setVisible(false)
          }}
        >
          Try example
        </button>
      </header>

      <div className="nx-pw-layout">
        <div className="nx-pw-input-col">
          <label className="nx-field">
            <span className="nx-field-label">Test phrase (never leaves this tab)</span>
            <span className="nx-password-wrap">
              <input
                className="nx-input nx-password-input"
                type={visible ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Type a fictional passphrase…"
                autoComplete="off"
                spellCheck={false}
                aria-describedby="nx-pw-note"
              />
              <button
                type="button"
                className="nx-icon-btn"
                onClick={() => setVisible((current) => !current)}
                aria-label={visible ? 'Hide test phrase' : 'Show test phrase'}
                aria-pressed={visible}
              >
                {visible ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          </label>

          <div
            className={`nx-pw-meter nx-pw-${analysis.tone}`}
            role="status"
            aria-live="polite"
            aria-label={`Estimated strength: ${password ? analysis.label : 'no input'}`}
          >
            <div className="nx-pw-bars" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((index) => (
                <i key={index} className={index < segments ? 'is-on' : ''} />
              ))}
            </div>
            <div className="nx-pw-summary">
              <b>{password ? analysis.label : 'Awaiting input'}</b>
              <span>
                {password ? `≈ ${analysis.entropy} bits of estimated entropy` : 'Type to estimate'}
              </span>
            </div>
          </div>

          <p id="nx-pw-note" className="nx-readout">
            Educational estimate only — real passwords should come from a password manager and be
            unique per account.
          </p>
        </div>

        <div className="nx-pw-facts">
          <div className="nx-pw-fact-grid">
            <div>
              <span className="metric-label">LENGTH</span>
              <b>{analysis.length}</b>
            </div>
            <div>
              <span className="metric-label">CHARACTER POOL</span>
              <b>{analysis.poolSize}</b>
            </div>
            <div>
              <span className="metric-label">RAW ENTROPY</span>
              <b>{analysis.rawEntropy} bits</b>
            </div>
            <div>
              <span className="metric-label">ADJUSTED</span>
              <b>{analysis.entropy} bits</b>
            </div>
          </div>
          <p className="nx-readout">
            Estimate ≈ length × log₂(character pool) minus penalties for common words, repeats, and
            sequences.
          </p>

          <ul className="nx-pw-checks" aria-label="Passphrase checks">
            {analysis.checks.map((check) => (
              <li key={check.label} className={check.pass ? 'is-pass' : ''}>
                {check.pass ? <Check size={14} /> : <X size={14} />}
                <span>{check.label}</span>
              </li>
            ))}
          </ul>

          {analysis.warnings.length > 0 && (
            <ul className="nx-pw-warnings" aria-label="Pattern warnings">
              {analysis.warnings.map((warning) => (
                <li key={warning}>
                  <TriangleAlert size={14} /> {warning}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
