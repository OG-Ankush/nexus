'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Fingerprint, RefreshCw, ShieldCheck } from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { copyToClipboard } from '@/lib/sandbox/format'
import { MISSION4_PHRASE, MISSION4_SHA256 } from '@/lib/sandbox/missions'
import { diffHashes, hashText } from '@/lib/sandbox/crypto'

type Algorithm = 'SHA-256' | 'SHA-512'

type HashState = {
  a: string
  b: string
  loading: boolean
  error: string | null
}

export default function CryptoHash() {
  const [algorithm, setAlgorithm] = useState<Algorithm>('SHA-256')
  const [inputA, setInputA] = useState('nexus-beacon')
  const [inputB, setInputB] = useState('nexus-beacom')
  const [hashes, setHashes] = useState<HashState>({ a: '', b: '', loading: true, error: null })

  useEffect(() => {
    let cancelled = false
    setHashes((current) => ({ ...current, loading: true, error: null }))
    const timer = window.setTimeout(async () => {
      try {
        const [a, b] = await Promise.all([
          hashText(algorithm, inputA),
          hashText(algorithm, inputB),
        ])
        if (cancelled) return
        setHashes({ a, b, loading: false, error: null })
      } catch (error) {
        if (cancelled) return
        setHashes({
          a: '',
          b: '',
          loading: false,
          error: error instanceof Error ? error.message : 'Web Crypto is unavailable here.',
        })
      }
    }, 160)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [algorithm, inputA, inputB])

  const verifiedTarget = useMemo(() => {
    if (algorithm !== 'SHA-256' || hashes.loading || hashes.error) return false
    const phraseA = inputA.trim().toLowerCase() === MISSION4_PHRASE && hashes.a === MISSION4_SHA256
    const phraseB = inputB.trim().toLowerCase() === MISSION4_PHRASE && hashes.b === MISSION4_SHA256
    return phraseA || phraseB
  }, [algorithm, hashes, inputA, inputB])

  useEffect(() => {
    if (verifiedTarget) sandbox.recordSignal({ hashedTarget: true })
  }, [verifiedTarget])

  const diff = useMemo(() => {
    if (!hashes.a || !hashes.b || hashes.error) return null
    return diffHashes(hashes.a, hashes.b)
  }, [hashes])

  const copy = async (text: string, message: string) => {
    const ok = await copyToClipboard(text)
    sandbox.toast(ok ? message : 'Copy blocked by this browser', ok ? 'success' : 'warn')
  }

  const loadExample = () => {
    setAlgorithm('SHA-256')
    setInputA('nexus-beacon')
    setInputB('nexus-beacom')
  }

  const renderDigest = (value: string, other: string) => {
    if (!value) return <span className="nx-digest-placeholder">Computing digest…</span>
    const hasDiff = !!other && other !== value
    return value.split('').map((char, index) => (
      <span
        key={`${index}-${char}`}
        className={hasDiff && char !== other[index] ? 'nx-digest-char is-diff' : 'nx-digest-char'}
      >
        {char}
      </span>
    ))
  }

  return (
    <div className="nx-lab-stack">
      <section className="nx-lab-card" aria-labelledby="nx-hash-title">
        <header className="nx-lab-head">
          <div>
            <span className="eyebrow">
              <Fingerprint size={13} /> HASH &amp; INTEGRITY
            </span>
            <h3 id="nx-hash-title">SHA-256 / SHA-512 comparator</h3>
            <p>
              Real browser-native digests via the Web Crypto API. Compare two inputs side-by-side to
              watch the avalanche effect change the entire digest.
            </p>
          </div>
          <div className="nx-btn-row">
            <button type="button" className="nx-btn nx-btn-ghost" onClick={loadExample}>
              <RefreshCw size={13} /> Load example
            </button>
            <label className="nx-filter-field nx-inline-field">
              <span className="nx-field-label">Algorithm</span>
              <select
                className="nx-select"
                value={algorithm}
                onChange={(event) => setAlgorithm(event.target.value as Algorithm)}
              >
                <option value="SHA-256">SHA-256</option>
                <option value="SHA-512">SHA-512</option>
              </select>
            </label>
          </div>
        </header>

        {hashes.error && (
          <p className="nx-inline-error" role="alert">
            {hashes.error}
          </p>
        )}

        <div className="nx-two-col">
          <div className="nx-field">
            <div className="nx-field-head">
              <label className="nx-field-label" htmlFor="nx-hash-a">
                Input A
              </label>
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                onClick={() => copy(hashes.a, 'Digest A copied')}
                disabled={!hashes.a}
              >
                <Copy size={13} /> Copy digest
              </button>
            </div>
            <textarea
              id="nx-hash-a"
              className="nx-textarea nx-textarea-sm"
              value={inputA}
              onChange={(event) => setInputA(event.target.value)}
              rows={3}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
            />
            <output className="nx-digest" aria-label={`${algorithm} digest for input A`}>
              {renderDigest(hashes.a, hashes.b)}
            </output>
          </div>

          <div className="nx-field">
            <div className="nx-field-head">
              <label className="nx-field-label" htmlFor="nx-hash-b">
                Input B
              </label>
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                onClick={() => copy(hashes.b, 'Digest B copied')}
                disabled={!hashes.b}
              >
                <Copy size={13} /> Copy digest
              </button>
            </div>
            <textarea
              id="nx-hash-b"
              className="nx-textarea nx-textarea-sm"
              value={inputB}
              onChange={(event) => setInputB(event.target.value)}
              rows={3}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
            />
            <output className="nx-digest" aria-label={`${algorithm} digest for input B`}>
              {renderDigest(hashes.b, hashes.a)}
            </output>
          </div>
        </div>

        <div className={`nx-avalanche ${diff?.same ? 'is-same' : ''}`} role="status" aria-live="polite">
          <span className="metric-label">AVALANCHE VISUALIZER</span>
          {hashes.loading ? (
            <p>Computing {algorithm} digests…</p>
          ) : diff ? (
            diff.same ? (
              <p>
                <Check size={14} /> Both digests are identical — changing nothing produces the same{' '}
                {algorithm} fingerprint.
              </p>
            ) : (
              <p>
                <b>{diff.differingChars}</b> of {diff.totalChars} hex characters differ · roughly{' '}
                <b>{diff.bitPercent}%</b> of digest bits changed from a tiny input edit. Highlighted
                characters show the avalanche effect.
              </p>
            )
          ) : (
            <p>Digests appear once both inputs are hashed.</p>
          )}
        </div>
      </section>

      <section className="nx-lab-card nx-mission-hash" aria-labelledby="nx-hash-mission-title">
        <header className="nx-lab-head">
          <div>
            <span className="eyebrow">
              <ShieldCheck size={13} /> MISSION 04 CHECKSUM
            </span>
            <h3 id="nx-hash-mission-title">Verify the intercepted signal</h3>
            <p>
              Decode the Mission 04 intercept in Encoders or Cipher workbench to reveal its phrase,
              then hash it here with SHA-256. A matching digest confirms integrity.
            </p>
          </div>
          {verifiedTarget && (
            <span className="nx-verified-badge">
              <Check size={14} /> Checksum verified
            </span>
          )}
        </header>
        <div className="nx-expected-hash">
          <span className="nx-field-label">Expected SHA-256 digest</span>
          <code>{MISSION4_SHA256}</code>
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            onClick={() => copy(MISSION4_SHA256, 'Expected checksum copied')}
          >
            <Copy size={13} /> Copy expected
          </button>
        </div>
      </section>
    </div>
  )
}
