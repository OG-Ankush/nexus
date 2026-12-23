'use client'

import { useEffect, useMemo, useState } from 'react'
import { Copy, KeyRound, Sparkles } from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { copyToClipboard } from '@/lib/sandbox/format'
import { MISSION4_CIPHER, MISSION4_PHRASE } from '@/lib/sandbox/missions'
import {
  caesarTransform,
  letterFrequency,
  vigenereTransform,
  type EncodeResult,
} from '@/lib/sandbox/crypto'

type CipherKind = 'caesar' | 'vigenere'
type Direction = 'encrypt' | 'decrypt'

const SAMPLE_PLAIN = 'the quiet beacon waits beyond the firewall'

export default function CryptoCiphers() {
  const [cipher, setCipher] = useState<CipherKind>('caesar')
  const [direction, setDirection] = useState<Direction>('encrypt')
  const [shift, setShift] = useState(3)
  const [keyword, setKeyword] = useState('nexus')
  const [input, setInput] = useState(SAMPLE_PLAIN)

  const result: EncodeResult = useMemo(() => {
    if (!input) return { ok: true, value: '' }
    if (cipher === 'caesar') {
      return { ok: true, value: caesarTransform(input, shift, direction) }
    }
    return vigenereTransform(input, keyword, direction)
  }, [cipher, direction, shift, keyword, input])

  const frequency = useMemo(() => letterFrequency(input), [input])
  const maxCount = useMemo(
    () => Math.max(1, ...frequency.map((item) => item.count)),
    [frequency],
  )
  const topLetter = useMemo(() => {
    const sorted = [...frequency].sort((a, b) => b.count - a.count)
    return sorted[0]?.count ? sorted[0] : null
  }, [frequency])

  useEffect(() => {
    if (
      cipher === 'caesar' &&
      direction === 'decrypt' &&
      result.ok &&
      result.value.toLowerCase().includes(MISSION4_PHRASE)
    ) {
      sandbox.recordSignal({ decryptedCaesar: true })
    }
  }, [cipher, direction, result])

  const copyOutput = async () => {
    if (!result.ok || !result.value) return
    const ok = await copyToClipboard(result.value)
    sandbox.toast(ok ? 'Output copied' : 'Copy blocked by this browser', ok ? 'success' : 'warn')
  }

  const loadExample = () => {
    if (cipher === 'caesar') {
      if (direction === 'encrypt') {
        setInput(SAMPLE_PLAIN)
      } else {
        setInput(caesarTransform(SAMPLE_PLAIN, shift, 'encrypt'))
      }
    } else {
      if (direction === 'encrypt') {
        setInput(SAMPLE_PLAIN)
      } else {
        const encrypted = vigenereTransform(SAMPLE_PLAIN, keyword, 'encrypt')
        setInput(encrypted.ok ? encrypted.value : SAMPLE_PLAIN)
      }
    }
  }

  const loadMission = () => {
    setCipher('caesar')
    setDirection('decrypt')
    setInput(MISSION4_CIPHER)
    setShift(3)
    sandbox.toast('Mission 04 cipher loaded · find the right shift', 'info')
  }

  const describeFrequency = useMemo(() => {
    if (!topLetter) return 'Type text to see its letter frequency profile.'
    return `Most frequent letter: ${topLetter.letter} (${topLetter.count}). Classical ciphers preserve frequency patterns, which makes them easy to analyse.`
  }, [topLetter])

  return (
    <section className="nx-lab-card" aria-labelledby="nx-cipher-title">
      <header className="nx-lab-head">
        <div>
          <span className="eyebrow">
            <KeyRound size={13} /> CIPHER WORKBENCH
          </span>
          <h3 id="nx-cipher-title">Caesar &amp; Vigenère ciphers</h3>
          <p>
            Shift or keyword-transform text live, then compare the letter-frequency chart to see why
            classical ciphers leak structure.
          </p>
        </div>
        <div className="nx-btn-row">
          <button type="button" className="nx-btn nx-btn-ghost" onClick={loadExample}>
            Load example
          </button>
          <button type="button" className="nx-btn nx-btn-ghost" onClick={loadMission}>
            <Sparkles size={13} /> Mission 04 cipher
          </button>
        </div>
      </header>

      <div className="nx-form-row">
        <label className="nx-filter-field">
          <span className="nx-field-label">Cipher</span>
          <select
            className="nx-select"
            value={cipher}
            onChange={(event) => setCipher(event.target.value as CipherKind)}
          >
            <option value="caesar">Caesar shift</option>
            <option value="vigenere">Vigenère keyword</option>
          </select>
        </label>
        <div className="nx-segmented" role="group" aria-label="Cipher direction">
          <button
            type="button"
            aria-pressed={direction === 'encrypt'}
            onClick={() => setDirection('encrypt')}
          >
            Encrypt
          </button>
          <button
            type="button"
            aria-pressed={direction === 'decrypt'}
            onClick={() => setDirection('decrypt')}
          >
            Decrypt
          </button>
        </div>

        {cipher === 'caesar' ? (
          <label className="nx-slider-field">
            <span className="nx-field-label">
              Shift <b>{shift}</b>
            </span>
            <input
              type="range"
              min={1}
              max={25}
              step={1}
              value={shift}
              onChange={(event) => setShift(Number(event.target.value))}
              aria-label={`Caesar shift amount, currently ${shift}`}
            />
          </label>
        ) : (
          <label className="nx-filter-field">
            <span className="nx-field-label">Keyword</span>
            <input
              className="nx-input"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="A–Z keyword"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
        )}
      </div>

      <div className="nx-two-col">
        <label className="nx-field">
          <span className="nx-field-label">Input text</span>
          <textarea
            className="nx-textarea"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={4}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
          />
        </label>
        <div className="nx-field">
          <div className="nx-field-head">
            <span className="nx-field-label">
              Output · {direction === 'encrypt' ? 'cipher text' : 'plain text'}
            </span>
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={copyOutput}
              disabled={!result.ok || !result.value}
            >
              <Copy size={13} /> Copy
            </button>
          </div>
          <pre
            className={`nx-output-box ${result.ok ? '' : 'is-error'}`}
            aria-live="polite"
            aria-label="Cipher output"
          >
            {result.ok ? result.value || 'Output appears as you type…' : result.error}
          </pre>
        </div>
      </div>

      <div className="nx-freq-block">
        <div className="nx-freq-head">
          <span className="nx-field-label">Letter frequency · A–Z</span>
          <span className="nx-readout">{describeFrequency}</span>
        </div>
        <div className="nx-freq" role="img" aria-label={describeFrequency}>
          {frequency.map((item) => (
            <span key={item.letter} className="nx-freq-col" title={`${item.letter}: ${item.count}`}>
              <span className="nx-freq-track">
                <i style={{ height: `${(item.count / maxCount) * 100}%` }} />
              </span>
              <small>{item.letter}</small>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
