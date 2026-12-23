'use client'

import { useRef, useState } from 'react'
import { Binary, Fingerprint, KeyRound, LockKeyhole } from 'lucide-react'
import CryptoEncoders from './crypto-encoders'
import CryptoCiphers from './crypto-ciphers'
import CryptoHash from './crypto-hash'
import CryptoPassword from './crypto-password'

type CryptoTab = 'encoders' | 'ciphers' | 'hash' | 'password'

const TABS: {
  id: CryptoTab
  label: string
  hint: string
  icon: typeof Binary
}[] = [
  { id: 'encoders', label: 'Encoders', hint: 'Base64 · Hex · Binary', icon: Binary },
  { id: 'ciphers', label: 'Cipher workbench', hint: 'Caesar · Vigenère', icon: KeyRound },
  { id: 'hash', label: 'Hash & Integrity', hint: 'SHA-256 · SHA-512', icon: Fingerprint },
  { id: 'password', label: 'Password strength', hint: 'Local entropy estimate', icon: LockKeyhole },
]

export default function CryptoView() {
  const [tab, setTab] = useState<CryptoTab>('encoders')
  const tabListRef = useRef<HTMLDivElement>(null)

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const currentIndex = TABS.findIndex((item) => item.id === tab)
    let nextIndex = currentIndex
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = TABS.length - 1
    const next = TABS[nextIndex]
    setTab(next.id)
    window.requestAnimationFrame(() => {
      tabListRef.current
        ?.querySelector<HTMLButtonElement>(`[data-crypto-tab="${next.id}"]`)
        ?.focus()
    })
  }

  return (
    <div className="nx-crypto">
      <div
        className="nx-subtabs"
        role="tablist"
        aria-label="Crypto lab modules"
        ref={tabListRef}
        onKeyDown={handleTabKeyDown}
      >
        {TABS.map(({ id, label, hint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            id={`nx-ctab-${id}`}
            data-crypto-tab={id}
            role="tab"
            aria-selected={tab === id}
            aria-controls={`nx-cpanel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            className={`nx-subtab ${tab === id ? 'is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            <span className="nx-subtab-icon">
              <Icon size={15} />
            </span>
            <span className="nx-subtab-copy">
              <b>{label}</b>
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </div>

      <div
        id="nx-cpanel-encoders"
        role="tabpanel"
        aria-labelledby="nx-ctab-encoders"
        hidden={tab !== 'encoders'}
        className="nx-tab-panel"
      >
        <CryptoEncoders />
      </div>
      <div
        id="nx-cpanel-ciphers"
        role="tabpanel"
        aria-labelledby="nx-ctab-ciphers"
        hidden={tab !== 'ciphers'}
        className="nx-tab-panel"
      >
        <CryptoCiphers />
      </div>
      <div
        id="nx-cpanel-hash"
        role="tabpanel"
        aria-labelledby="nx-ctab-hash"
        hidden={tab !== 'hash'}
        className="nx-tab-panel"
      >
        <CryptoHash />
      </div>
      <div
        id="nx-cpanel-password"
        role="tabpanel"
        aria-labelledby="nx-ctab-password"
        hidden={tab !== 'password'}
        className="nx-tab-panel"
      >
        <CryptoPassword />
      </div>
    </div>
  )
}
