'use client'

import { useRef } from 'react'
import { BookOpen, LockKeyhole, Radio } from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import CryptoView from './crypto-view'
import PacketsView from './packets-view'
import type { LabTab } from '@/lib/sandbox/types'

const TABS: { id: LabTab; label: string; hint: string; icon: typeof Radio }[] = [
  {
    id: 'packets',
    label: 'Packet Analyzer',
    hint: 'Inspect and triage the synthetic packet stream',
    icon: Radio,
  },
  {
    id: 'crypto',
    label: 'Crypto Lab',
    hint: 'Encodings, ciphers, hashing, and entropy',
    icon: LockKeyhole,
  },
]

export default function LabsView() {
  const labTab = useSandbox((snapshot) => snapshot.labTab)
  const tabListRef = useRef<HTMLDivElement>(null)

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const currentIndex = TABS.findIndex((item) => item.id === labTab)
    let nextIndex = currentIndex
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = TABS.length - 1
    const next = TABS[nextIndex]
    sandbox.setLabTab(next.id)
    window.requestAnimationFrame(() => {
      tabListRef.current
        ?.querySelector<HTMLButtonElement>(`[data-lab-tab="${next.id}"]`)
        ?.focus()
    })
  }

  return (
    <main className="workspace-main nx-view nx-view-wide">
      <div className="workspace-breadcrumb">
        <button type="button" onClick={() => sandbox.setActiveView('Home')}>
          NEXUS / HOME
        </button>
        <span>/</span>
        LABS
      </div>

      <section className="workspace-hero">
        <span className="eyebrow">
          <BookOpen size={14} /> LEARNING LABS <i /> SIMULATED
        </span>
        <h1>Experiments, safely contained.</h1>
        <p>
          Explore synthetic packet anatomy and guided cryptography exercises right in the browser.
          Pause the stream, filter anomalies, decode signals, and compare digests — everything stays
          local and fictional.
        </p>
      </section>

      <div
        className="nx-lab-tabs"
        role="tablist"
        aria-label="Learning labs"
        ref={tabListRef}
        onKeyDown={handleTabKeyDown}
      >
        {TABS.map(({ id, label, hint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            id={`nx-labtab-${id}`}
            data-lab-tab={id}
            role="tab"
            aria-selected={labTab === id}
            aria-controls={`nx-labpanel-${id}`}
            tabIndex={labTab === id ? 0 : -1}
            className={`nx-lab-tab ${labTab === id ? 'is-active' : ''}`}
            onClick={() => sandbox.setLabTab(id)}
          >
            <span className="nx-lab-tab-icon">
              <Icon size={17} />
            </span>
            <span className="nx-lab-tab-copy">
              <b>{label}</b>
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </div>

      <div
        id="nx-labpanel-packets"
        role="tabpanel"
        aria-labelledby="nx-labtab-packets"
        hidden={labTab !== 'packets'}
        className="nx-lab-panel"
      >
        <PacketsView />
      </div>
      <div
        id="nx-labpanel-crypto"
        role="tabpanel"
        aria-labelledby="nx-labtab-crypto"
        hidden={labTab !== 'crypto'}
        className="nx-lab-panel"
      >
        <CryptoView />
      </div>
    </main>
  )
}
