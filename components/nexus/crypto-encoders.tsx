'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Binary, Copy, Sparkles } from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { copyToClipboard } from '@/lib/sandbox/format'
import {
  MISSION4_BASE64,
  MISSION4_PHRASE,
} from '@/lib/sandbox/missions'
import {
  base64ToUtf8,
  binaryToUtf8,
  hexToUtf8,
  utf8ToBase64,
  utf8ToBinary,
  utf8ToHex,
  type EncodeResult,
} from '@/lib/sandbox/crypto'

type Codec = 'base64' | 'hex' | 'binary'
type Direction = 'encode' | 'decode'

const CODECS: { id: Codec; label: string }[] = [
  { id: 'base64', label: 'Base64' },
  { id: 'hex', label: 'Hex' },
  { id: 'binary', label: 'Binary' },
]

const SAMPLE_TEXT = 'NEXUS signal: stay curious'

function byteLength(text: string) {
  try {
    return new TextEncoder().encode(text).length
  } catch {
    return text.length
  }
}

function transform(codec: Codec, direction: Direction, input: string): EncodeResult {
  if (!input) return { ok: true, value: '' }
  if (codec === 'base64') return direction === 'encode' ? utf8ToBase64(input) : base64ToUtf8(input)
  if (codec === 'hex') return direction === 'encode' ? utf8ToHex(input) : hexToUtf8(input)
  return direction === 'encode' ? utf8ToBinary(input) : binaryToUtf8(input)
}

export default function CryptoEncoders() {
  const [codec, setCodec] = useState<Codec>('base64')
  const [direction, setDirection] = useState<Direction>('encode')
  const [input, setInput] = useState(SAMPLE_TEXT)

  const result = useMemo(() => transform(codec, direction, input), [codec, direction, input])

  useEffect(() => {
    if (result.ok && codec === 'base64' && direction === 'decode' && result.value.includes(MISSION4_PHRASE)) {
      sandbox.recordSignal({ decodedPayload: true })
    }
  }, [codec, direction, result])

  const copyOutput = async () => {
    if (!result.ok || !result.value) return
    const ok = await copyToClipboard(result.value)
    sandbox.toast(ok ? 'Output copied' : 'Copy blocked by this browser', ok ? 'success' : 'warn')
  }

  const loadExample = () => {
    if (direction === 'encode') {
      setInput(SAMPLE_TEXT)
      return
    }
    const encoded = transform(codec, 'encode', SAMPLE_TEXT)
    setInput(encoded.ok ? encoded.value : SAMPLE_TEXT)
  }

  const loadMission = () => {
    setCodec('base64')
    setDirection('decode')
    setInput(MISSION4_BASE64)
    sandbox.toast('Mission 04 intercept loaded in Encoders', 'info')
  }

  const useOutputAsInput = () => {
    if (!result.ok || !result.value) return
    setInput(result.value)
    setDirection((current) => (current === 'encode' ? 'decode' : 'encode'))
  }

  return (
    <section className="nx-lab-card" aria-labelledby="nx-enc-title">
      <header className="nx-lab-head">
        <div>
          <span className="eyebrow">
            <Binary size={13} /> ENCODERS
          </span>
          <h3 id="nx-enc-title">Base64 / Hex / Binary converter</h3>
          <p>
            Instant bidirectional encoding as you type. Every byte is processed locally in this tab.
          </p>
        </div>
        <div className="nx-btn-row">
          <button type="button" className="nx-btn nx-btn-ghost" onClick={loadExample}>
            Load example
          </button>
          <button type="button" className="nx-btn nx-btn-ghost" onClick={loadMission}>
            <Sparkles size={13} /> Mission 04 intercept
          </button>
        </div>
      </header>

      <div className="nx-form-row">
        <div className="nx-segmented" role="group" aria-label="Encoding format">
          {CODECS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={codec === item.id}
              onClick={() => setCodec(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="nx-segmented" role="group" aria-label="Conversion direction">
          <button type="button" aria-pressed={direction === 'encode'} onClick={() => setDirection('encode')}>
            Encode
          </button>
          <button type="button" aria-pressed={direction === 'decode'} onClick={() => setDirection('decode')}>
            Decode
          </button>
        </div>
      </div>

      <div className="nx-two-col">
        <label className="nx-field">
          <span className="nx-field-label">
            Input · {codec.toUpperCase()} {direction === 'encode' ? 'source' : 'payload'}
          </span>
          <textarea
            className="nx-textarea"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={5}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
          />
          <span className="nx-readout">
            {input.length} chars · {byteLength(input)} bytes
          </span>
        </label>

        <div className="nx-field">
          <div className="nx-field-head">
            <span className="nx-field-label">Output</span>
            <div className="nx-btn-row">
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                onClick={copyOutput}
                disabled={!result.ok || !result.value}
              >
                <Copy size={13} /> Copy
              </button>
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                onClick={useOutputAsInput}
                disabled={!result.ok || !result.value}
              >
                <ArrowLeftRight size={13} /> Use as input
              </button>
            </div>
          </div>
          <pre
            className={`nx-output-box ${result.ok ? '' : 'is-error'}`}
            aria-live="polite"
            aria-label="Encoder output"
          >
            {result.ok ? result.value || 'Output appears as you type…' : result.error}
          </pre>
          <span className="nx-readout">
            {result.ok
              ? `${result.value.length} chars · ${byteLength(result.value)} bytes`
              : 'Unable to convert this input'}
          </span>
        </div>
      </div>
    </section>
  )
}
