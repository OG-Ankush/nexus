'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowRight,
  Check,
  Crosshair,
  Flag,
  Pause,
  Play,
  Search,
  SearchX,
  ShieldAlert,
  StepForward,
  TerminalSquare,
  X,
} from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import { formatISTTime } from '@/lib/sandbox/format'
import type { PacketSeverity, Protocol, SandboxPacket } from '@/lib/sandbox/types'
import { useOverlay } from './use-overlay'

const PROTOCOLS: (Protocol | 'all')[] = ['all', 'TCP', 'UDP', 'TLS', 'DNS', 'HTTP-SIM']
const SEVERITIES: (PacketSeverity | 'all')[] = ['all', 'normal', 'unusual', 'alert']

const PacketRow = memo(function PacketRow({
  packet,
  selected,
  onSelect,
}: {
  packet: SandboxPacket
  selected: boolean
  onSelect: (id: string) => void
}) {
  return (
    <li>
      <button
        type="button"
        className={`nx-pkt-row nx-pkt-${packet.severity} ${packet.blocked ? 'is-blocked' : ''} ${selected ? 'is-selected' : ''}`}
        onClick={() => onSelect(packet.id)}
        aria-pressed={selected}
        aria-label={`Packet ${packet.id}, ${packet.protocol}, ${packet.src} to ${packet.dst}, severity ${packet.severity}${packet.investigated ? ', investigated' : ''}`}
      >
        <span className="nx-pkt-time">{formatISTTime(packet.ts)}</span>
        <span className="nx-pkt-proto">{packet.protocol}</span>
        <span className="nx-pkt-path">
          <span>{packet.src}</span>
          <ArrowRight size={11} aria-hidden="true" />
          <span>{packet.dst}</span>
        </span>
        <span className="nx-pkt-size">{packet.size} B</span>
        <span className={`nx-sev nx-sev-${packet.severity}`}>{packet.severity}</span>
        <span className="nx-pkt-flag" aria-hidden={!packet.investigated}>
          {packet.investigated ? <Check size={13} /> : null}
        </span>
      </button>
    </li>
  )
})

export default function PacketsView() {
  const packets = useSandbox((snapshot) => snapshot.packets)
  const nodes = useSandbox((snapshot) => snapshot.nodes)
  const packetsPaused = useSandbox((snapshot) => snapshot.packetsPaused)
  const stats = useSandbox((snapshot) => snapshot.stats)

  const [protocol, setProtocol] = useState<Protocol | 'all'>('all')
  const [severity, setSeverity] = useState<PacketSeverity | 'all'>('all')
  const [nodeFilter, setNodeFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [selectedPacketId, setSelectedPacketId] = useState<string | null>(null)
  const drawerRef = useRef<HTMLElement>(null)

  const selectedPacket = useMemo(
    () => (selectedPacketId ? packets.find((packet) => packet.id === selectedPacketId) ?? null : null),
    [packets, selectedPacketId],
  )

  const closeDrawer = useCallback(() => setSelectedPacketId(null), [])
  useOverlay(drawerRef, !!selectedPacket, closeDrawer)

  useEffect(() => {
    if (selectedPacketId && !packets.some((packet) => packet.id === selectedPacketId)) {
      setSelectedPacketId(null)
    }
  }, [packets, selectedPacketId])

  const hasActiveFilters =
    protocol !== 'all' || severity !== 'all' || nodeFilter !== 'all' || query.trim() !== ''

  const clearFilters = () => {
    setProtocol('all')
    setSeverity('all')
    setNodeFilter('all')
    setQuery('')
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return packets.filter((packet) => {
      if (protocol !== 'all' && packet.protocol !== protocol) return false
      if (severity !== 'all' && packet.severity !== severity) return false
      if (nodeFilter !== 'all' && packet.src !== nodeFilter && packet.dst !== nodeFilter) return false
      if (needle) {
        const haystack = [
          packet.id,
          packet.src,
          packet.dst,
          packet.srcIp,
          packet.dstIp,
          packet.protocol,
          packet.flags,
          packet.anomaly ?? '',
          String(packet.srcPort),
          String(packet.dstPort),
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(needle)) return false
      }
      return true
    })
  }, [packets, protocol, severity, nodeFilter, query])

  const handleSelect = useCallback((id: string) => setSelectedPacketId(id), [])

  return (
    <div className="nx-lab-stack">
      <div className="nx-pkt-summary">
        <div className="nx-pkt-stats" aria-label="Packet capture summary">
          <div>
            <span className="metric-label">CAPTURED</span>
            <b>{stats.generated}</b>
          </div>
          <div>
            <span className="metric-label">ANOMALIES</span>
            <b className="tone-warn">{stats.anomalies}</b>
          </div>
          <div>
            <span className="metric-label">ALERTS</span>
            <b className="tone-crit">{stats.alerts}</b>
          </div>
          <div>
            <span className="metric-label">BLOCKED</span>
            <b className="tone-crit">{stats.blocked}</b>
          </div>
          <div>
            <span className="metric-label">INVESTIGATED</span>
            <b className="tone-ok">{stats.investigated}</b>
          </div>
        </div>
        <div className="nx-pkt-capture-controls">
          <button
            type="button"
            className={`nx-btn ${packetsPaused ? 'nx-btn-ok' : 'nx-btn-ghost'}`}
            aria-pressed={packetsPaused}
            onClick={() => sandbox.setPacketsPaused(!packetsPaused)}
          >
            {packetsPaused ? <Play size={14} /> : <Pause size={14} />}
            {packetsPaused ? 'Resume capture' : 'Pause capture'}
          </button>
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            disabled={!packetsPaused}
            onClick={() => sandbox.stepPacket()}
            title="Capture exactly one synthetic packet while the stream is paused"
          >
            <StepForward size={14} /> Step capture
          </button>
        </div>
      </div>

      <div className="nx-pkt-filters">
        <label className="nx-filter-field">
          <span className="nx-field-label">Protocol</span>
          <select
            className="nx-select"
            value={protocol}
            onChange={(event) => setProtocol(event.target.value as Protocol | 'all')}
          >
            {PROTOCOLS.map((item) => (
              <option key={item} value={item}>
                {item === 'all' ? 'All protocols' : item}
              </option>
            ))}
          </select>
        </label>
        <label className="nx-filter-field">
          <span className="nx-field-label">Severity</span>
          <select
            className="nx-select"
            value={severity}
            onChange={(event) => setSeverity(event.target.value as PacketSeverity | 'all')}
          >
            {SEVERITIES.map((item) => (
              <option key={item} value={item}>
                {item === 'all' ? 'All severities' : item}
              </option>
            ))}
          </select>
        </label>
        <label className="nx-filter-field">
          <span className="nx-field-label">Node</span>
          <select
            className="nx-select"
            value={nodeFilter}
            onChange={(event) => setNodeFilter(event.target.value)}
          >
            <option value="all">All nodes</option>
            {nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.id}
              </option>
            ))}
          </select>
        </label>
        <label className="nx-filter-field nx-filter-search">
          <span className="nx-field-label">Keyword</span>
          <span className="nx-search-wrap">
            <Search size={14} aria-hidden="true" />
            <input
              className="nx-input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ID, node, port, flag, anomaly…"
              aria-label="Search synthetic packets"
            />
          </span>
        </label>
        {hasActiveFilters && (
          <button type="button" className="nx-btn nx-btn-ghost nx-clear-filters" onClick={clearFilters}>
            <X size={13} /> Clear filters
          </button>
        )}
      </div>

      <div className="nx-pkt-status-line" role="status" aria-live="polite">
        <span>
          Showing <b>{filtered.length}</b> of <b>{packets.length}</b> synthetic packets
          {packetsPaused ? ' · capture paused' : ' · live stream'}
        </span>
        <span className="nx-pkt-status-note">100% fictional · generated in this browser</span>
      </div>

      <div className="nx-pkt-table">
        <div className="nx-pkt-head" aria-hidden="true">
          <span>Time</span>
          <span>Proto</span>
          <span>Path</span>
          <span>Size</span>
          <span>Severity</span>
          <span />
        </div>

        {filtered.length === 0 ? (
          <div className="nx-empty">
            <SearchX size={22} />
            <h3>No packets match these filters.</h3>
            <p>
              Try widening the severity, protocol, or node filter, or clear the keyword search.
            </p>
            <button type="button" className="nx-btn nx-btn-ghost" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        ) : (
          <ul className="nx-pkt-list" aria-label="Synthetic packet stream">
            {filtered.map((packet) => (
              <PacketRow
                key={packet.id}
                packet={packet}
                selected={selectedPacketId === packet.id}
                onSelect={handleSelect}
              />
            ))}
          </ul>
        )}
      </div>

      {selectedPacket &&
        typeof document !== 'undefined' &&
        createPortal(
        <div
          className="nx-drawer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDrawer()
          }}
        >
          <aside
            className="nx-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nx-pkt-drawer-title"
            ref={drawerRef}
            tabIndex={-1}
          >
            <header className="nx-drawer-head">
              <div>
                <span className="eyebrow">
                  <Crosshair size={13} /> PACKET INSPECTOR
                </span>
                <h2 id="nx-pkt-drawer-title">{selectedPacket.id}</h2>
              </div>
              <div className="nx-drawer-head-right">
                <span className={`nx-sev nx-sev-${selectedPacket.severity}`}>
                  {selectedPacket.severity}
                </span>
                <button
                  type="button"
                  className="nx-icon-btn"
                  onClick={closeDrawer}
                  aria-label="Close packet inspector"
                >
                  <X size={17} />
                </button>
              </div>
            </header>

            <div className="nx-drawer-body">
              <section className="nx-drawer-section" aria-label="Simulated header summary">
                <h3>Header summary (simulated)</h3>
                <dl className="nx-detail-grid">
                  <div>
                    <dt>Source</dt>
                    <dd>
                      {selectedPacket.src}
                      <small>
                        {selectedPacket.srcIp}:{selectedPacket.srcPort}
                      </small>
                    </dd>
                  </div>
                  <div>
                    <dt>Destination</dt>
                    <dd>
                      {selectedPacket.dst}
                      <small>
                        {selectedPacket.dstIp}:{selectedPacket.dstPort}
                      </small>
                    </dd>
                  </div>
                  <div>
                    <dt>Protocol</dt>
                    <dd>{selectedPacket.protocol}</dd>
                  </div>
                  <div>
                    <dt>Flags</dt>
                    <dd>{selectedPacket.flags}</dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>{selectedPacket.size} B (simulated)</dd>
                  </div>
                  <div>
                    <dt>Captured (IST)</dt>
                    <dd>{formatISTTime(selectedPacket.ts)}</dd>
                  </div>
                  <div>
                    <dt>Event link</dt>
                    <dd>{selectedPacket.eventId ?? 'None yet — correlate to create one'}</dd>
                  </div>
                  <div>
                    <dt>Containment</dt>
                    <dd className={selectedPacket.blocked ? 'tone-crit' : undefined}>
                      {selectedPacket.blocked ? 'Blocked at quarantine boundary' : 'Not blocked'}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="nx-drawer-section" aria-label="Educational explainer">
                <h3>Why this looks normal</h3>
                <p className="nx-drawer-text">{selectedPacket.explainer}</p>
              </section>

              <section className="nx-drawer-section" aria-label="Anomaly explanation">
                <h3>What anomaly flag triggered</h3>
                {selectedPacket.anomaly ? (
                  <>
                    <p className="nx-anomaly-title">
                      <ShieldAlert size={14} /> {selectedPacket.anomaly}
                    </p>
                    <p className="nx-drawer-text">
                      {selectedPacket.anomalyDetail ??
                        'This synthetic packet deviated from the seeded baseline.'}
                    </p>
                  </>
                ) : (
                  <p className="nx-drawer-text">
                    No anomaly flag triggered — this packet matches the seeded baseline for its
                    protocol and path.
                  </p>
                )}
                {selectedPacket.blocked && (
                  <p className="nx-drawer-note">
                    Containment note: a quarantined node paused this flow at the boundary. Blocked
                    packets stay in the capture so you can confirm isolation is working.
                  </p>
                )}
              </section>

              <section className="nx-drawer-section" aria-label="Web Crypto note">
                <p className="nx-drawer-disclaimer">
                  Fiction only: this header is synthesized locally. No real packets, addresses, or
                  hosts are involved.
                </p>
              </section>
            </div>

            <footer className="nx-drawer-foot">
              <button
                type="button"
                className="nx-btn nx-btn-ok"
                disabled={selectedPacket.investigated}
                onClick={() => sandbox.investigatePacket(selectedPacket.id)}
              >
                {selectedPacket.investigated ? <Check size={14} /> : <Flag size={14} />}
                {selectedPacket.investigated ? 'Investigated' : 'Flag as Investigated'}
              </button>
              <button
                type="button"
                className="nx-btn nx-btn-primary"
                onClick={() => sandbox.correlatePacket(selectedPacket.id)}
              >
                <TerminalSquare size={14} /> Correlate in Terminal
              </button>
            </footer>
          </aside>
        </div>,
        document.body,
      )}
    </div>
  )
}
