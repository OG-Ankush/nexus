'use client'

import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Cpu,
  Crosshair,
  Gauge,
  Lock,
  LockOpen,
  Network,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  TriangleAlert,
  Zap,
} from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import { formatISTTime } from '@/lib/sandbox/format'
import {
  INCIDENT_DEFS,
  STATUS_LABEL,
  type IncidentType,
  type NodeStatus,
  type SandboxEdge,
  type SandboxNode,
} from '@/lib/sandbox/types'

type FilterId = 'all' | 'healthy' | 'degraded' | 'quarantined'

const FILTERS: { id: FilterId; label: string; matches: (status: NodeStatus) => boolean }[] = [
  { id: 'all', label: 'All', matches: () => true },
  { id: 'healthy', label: 'Healthy', matches: (status) => status === 'healthy' },
  { id: 'degraded', label: 'Warning', matches: (status) => status === 'degraded' },
  { id: 'quarantined', label: 'Quarantined', matches: (status) => status === 'quarantined' },
]

function eventTone(level: 'info' | 'warn' | 'crit') {
  return level === 'crit' ? 'crit' : level === 'warn' ? 'warn' : 'info'
}

export default function NetworkView() {
  const nodes = useSandbox((snapshot) => snapshot.nodes)
  const edges = useSandbox((snapshot) => snapshot.edges)
  const events = useSandbox((snapshot) => snapshot.events)
  const packetsPaused = useSandbox((snapshot) => snapshot.packetsPaused)

  const [filter, setFilter] = useState<FilterId>('all')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [incidentType, setIncidentType] = useState<IncidentType>('traffic-spike')
  const [healthResult, setHealthResult] = useState<{ nodeId: string; text: string } | null>(null)

  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes])
  const edgeMap = useMemo(() => new Map(edges.map((edge) => [edge.id, edge])), [edges])

  const activeFilter = FILTERS.find((item) => item.id === filter) ?? FILTERS[0]
  const visibleNodes = useMemo(
    () => nodes.filter((node) => activeFilter.matches(node.status)),
    [nodes, activeFilter],
  )
  const visibleIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes])
  const visibleEdges = useMemo(
    () => edges.filter((edge) => visibleIds.has(edge.from) && visibleIds.has(edge.to)),
    [edges, visibleIds],
  )

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null
  const selectedEdge = selectedEdgeId ? edgeMap.get(selectedEdgeId) ?? null : null
  const selectedIncident = INCIDENT_DEFS.find((item) => item.id === incidentType) ?? INCIDENT_DEFS[0]

  const counts = useMemo(() => {
    const map: Record<FilterId, number> = { all: nodes.length, healthy: 0, degraded: 0, quarantined: 0 }
    for (const node of nodes) {
      if (node.status === 'healthy') map.healthy += 1
      if (node.status === 'degraded') map.degraded += 1
      if (node.status === 'quarantined') map.quarantined += 1
    }
    return map
  }, [nodes])

  const selectNode = (node: SandboxNode) => {
    setSelectedNodeId(node.id)
    setSelectedEdgeId(null)
    setHealthResult(null)
    sandbox.markNodeInspected(node.id)
  }

  const selectEdge = (edge: SandboxEdge) => {
    setSelectedEdgeId(edge.id)
    setSelectedNodeId(null)
    setHealthResult(null)
  }

  const changeFilter = (next: FilterId) => {
    setFilter(next)
    const matcher = FILTERS.find((item) => item.id === next)?.matches ?? (() => true)
    if (selectedNodeId) {
      const node = nodeMap.get(selectedNodeId)
      if (node && !matcher(node.status)) setSelectedNodeId(null)
    }
    setSelectedEdgeId(null)
  }

  const clearFilters = () => {
    setFilter('all')
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
  }

  const nodeRecentEvents = useMemo(() => {
    if (!selectedNode) return []
    return events.filter((event) => event.nodeId === selectedNode.id).slice(0, 4)
  }, [events, selectedNode])

  const edgeEndpoints = useMemo(() => {
    if (!selectedEdge) return null
    return {
      from: nodeMap.get(selectedEdge.from),
      to: nodeMap.get(selectedEdge.to),
    }
  }, [selectedEdge, nodeMap])

  return (
    <main className="workspace-main nx-view nx-view-wide">
      <div className="workspace-breadcrumb">
        <button type="button" onClick={() => sandbox.setActiveView('Home')}>
          NEXUS / HOME
        </button>
        <span>/</span>
        NETWORK MAP
      </div>

      <section className="workspace-hero">
        <span className="eyebrow">
          <Network size={14} /> VIRTUAL TOPOLOGY <i /> SIMULATED
        </span>
        <h1>Map the simulated network.</h1>
        <p>
          Select a node or link to inspect its fictional telemetry. Isolate a degraded node to watch
          traffic reroute across the sandbox, or inject a practice incident to create one.
        </p>
      </section>

      <div className="nx-toolbar">
        <div className="nx-filter-group" role="group" aria-label="Filter topology by status">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nx-filter-chip nx-filter-${item.id}`}
              aria-pressed={filter === item.id}
              onClick={() => changeFilter(item.id)}
            >
              {item.label}
              <span className="nx-filter-count">{counts[item.id]}</span>
            </button>
          ))}
        </div>

        <div className="nx-simulate">
          <label className="nx-field-label" htmlFor="nx-incident-select">
            <Crosshair size={13} /> Simulate Event
          </label>
          <select
            id="nx-incident-select"
            className="nx-select"
            value={incidentType}
            onChange={(event) => setIncidentType(event.target.value as IncidentType)}
          >
            {INCIDENT_DEFS.map((incident) => (
              <option key={incident.id} value={incident.id}>
                {incident.label} · {incident.nodeId}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="nx-btn nx-btn-warn"
            onClick={() => sandbox.injectIncident(incidentType, 'map')}
          >
            <Zap size={14} /> Inject
          </button>
        </div>
      </div>
      <p className="nx-simulate-note">
        <Zap size={12} /> {selectedIncident.description}
      </p>

      <div className="nx-map-layout">
        <section className="nx-map-panel" aria-label="Fictional network topology">
          <div className="nx-map-canvas">
            <svg
              className="nx-map-edges"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {visibleEdges.map((edge) => {
                const from = nodeMap.get(edge.from)
                const to = nodeMap.get(edge.to)
                if (!from || !to) return null
                const blocked =
                  from.status === 'quarantined' ||
                  to.status === 'quarantined' ||
                  from.status === 'offline' ||
                  to.status === 'offline'
                const degraded = from.status === 'degraded' || to.status === 'degraded'
                const stateClass = blocked ? 'is-blocked' : degraded ? 'is-degraded' : 'is-active'
                const selected = selectedEdgeId === edge.id
                return (
                  <g key={edge.id} className="nx-edge-group">
                    <line
                      className="nx-edge-hit"
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      onClick={() => selectEdge(edge)}
                    />
                    <line
                      className={`nx-edge-base ${stateClass} ${selected ? 'is-selected' : ''}`}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                    />
                    {!blocked && (
                      <line
                        className={`nx-edge-flow ${stateClass} ${packetsPaused ? 'is-paused' : ''}`}
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                      />
                    )}
                  </g>
                )
              })}
            </svg>

            {visibleNodes.map((node) => (
              <button
                key={node.id}
                type="button"
                className={`nx-node nx-node-${node.status} ${selectedNodeId === node.id ? 'is-selected' : ''}`}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                onClick={() => selectNode(node)}
                aria-label={`${node.id}, ${node.role}, status ${STATUS_LABEL[node.status]}`}
                aria-pressed={selectedNodeId === node.id}
              >
                <span className="nx-node-ring" aria-hidden="true" />
                <span className="nx-node-dot" aria-hidden="true" />
                <span className="nx-node-label">{node.id}</span>
                <span className="nx-node-role">{node.role}</span>
              </button>
            ))}

            {visibleNodes.length === 0 && (
              <div className="nx-map-empty" role="status">
                <CircleAlert size={20} />
                <p>No fictional nodes match this filter.</p>
                <button type="button" className="nx-btn nx-btn-ghost" onClick={clearFilters}>
                  Clear filter
                </button>
              </div>
            )}

            <div className="nx-canvas-corner">VIRTUAL SEGMENT · 10.24.0.0/16 · SYNTHETIC ONLY</div>
          </div>

          <div className="nx-map-foot">
            <div className="nx-legend" aria-label="Node status legend">
              <span>
                <i className="nx-legend-dot healthy" /> Healthy
              </span>
              <span>
                <i className="nx-legend-dot degraded" /> Warning
              </span>
              <span>
                <i className="nx-legend-dot quarantined" /> Quarantined
              </span>
            </div>
            <span className="nx-map-hint">
              Click a node or link · animations {packetsPaused ? 'paused' : 'live'}
            </span>
          </div>
        </section>

        <aside className="nx-inspector" aria-label="Inspector panel">
          {selectedEdge ? (
            <div className="nx-inspector-card">
              <div className="nx-inspector-head">
                <span className="eyebrow">
                  <Activity size={13} /> LINK INSPECTOR
                </span>
                <span className="nx-inspector-id">
                  {selectedEdge.from} <ArrowRight size={12} /> {selectedEdge.to}
                </span>
              </div>
              <div className="nx-metric-grid">
                <div>
                  <span className="metric-label">SIMULATED LATENCY</span>
                  <b>{selectedEdge.latency} ms</b>
                </div>
                <div>
                  <span className="metric-label">BANDWIDTH</span>
                  <b>{selectedEdge.bandwidth}</b>
                </div>
                <div>
                  <span className="metric-label">ENCRYPTION</span>
                  <b className={selectedEdge.encrypted ? 'tone-ok' : 'tone-warn'}>
                    {selectedEdge.encrypted ? (
                      <>
                        <Lock size={13} /> Encrypted (sim)
                      </>
                    ) : (
                      <>
                        <LockOpen size={13} /> Unencrypted (sim)
                      </>
                    )}
                  </b>
                </div>
                <div>
                  <span className="metric-label">TRAFFIC STATE</span>
                  <b
                    className={
                      edgeEndpoints?.from?.status === 'quarantined' ||
                      edgeEndpoints?.to?.status === 'quarantined'
                        ? 'tone-crit'
                        : edgeEndpoints?.from?.status === 'degraded' ||
                            edgeEndpoints?.to?.status === 'degraded'
                          ? 'tone-warn'
                          : 'tone-ok'
                    }
                  >
                    {edgeEndpoints?.from?.status === 'quarantined' ||
                    edgeEndpoints?.to?.status === 'quarantined'
                      ? 'Blocked by quarantine'
                      : edgeEndpoints?.from?.status === 'degraded' ||
                          edgeEndpoints?.to?.status === 'degraded'
                        ? 'Degraded — flowing'
                        : 'Flowing'}
                  </b>
                </div>
              </div>

              <div className="nx-inspector-section">
                <span className="metric-label">PROTOCOL MIX</span>
                <div className="nx-chip-row">
                  {selectedEdge.mix.map((item) => (
                    <span className="nx-chip" key={item}>
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="nx-inspector-actions">
                {edgeEndpoints?.from && (
                  <button
                    type="button"
                    className="nx-btn nx-btn-ghost"
                    onClick={() => selectNode(edgeEndpoints.from!)}
                  >
                    Inspect {edgeEndpoints.from.id}
                  </button>
                )}
                {edgeEndpoints?.to && (
                  <button
                    type="button"
                    className="nx-btn nx-btn-ghost"
                    onClick={() => selectNode(edgeEndpoints.to!)}
                  >
                    Inspect {edgeEndpoints.to.id}
                  </button>
                )}
              </div>
            </div>
          ) : selectedNode ? (
            <div className="nx-inspector-card">
              <div className="nx-inspector-head">
                <span className="eyebrow">
                  <Network size={13} /> NODE INSPECTOR
                </span>
                <span className={`nx-status nx-status-${selectedNode.status}`}>
                  <i />
                  {STATUS_LABEL[selectedNode.status]}
                </span>
              </div>
              <div className="nx-inspector-title">
                <h2>{selectedNode.id}</h2>
                <span>
                  {selectedNode.role} · <code>{selectedNode.ip}</code>
                </span>
              </div>

              <div className="nx-metric-grid">
                <div>
                  <span className="metric-label">SIMULATED LATENCY</span>
                  <b>{selectedNode.status === 'quarantined' || selectedNode.status === 'offline' ? '—' : `${selectedNode.latency} ms`}</b>
                </div>
                <div>
                  <span className="metric-label">TRAFFIC RATE</span>
                  <b>
                    {selectedNode.status === 'quarantined' || selectedNode.status === 'offline'
                      ? 'Paused'
                      : `${selectedNode.trafficRate} pkt/min`}
                  </b>
                </div>
              </div>

              <div className="nx-bars">
                <div>
                  <span>
                    <Cpu size={12} /> CPU <b>{selectedNode.cpu}%</b>
                  </span>
                  <div className="nx-bar">
                    <i style={{ width: `${selectedNode.cpu}%` }} />
                  </div>
                </div>
                <div>
                  <span>
                    <Gauge size={12} /> MEMORY <b>{selectedNode.mem}%</b>
                  </span>
                  <div className="nx-bar">
                    <i style={{ width: `${selectedNode.mem}%` }} />
                  </div>
                </div>
              </div>

              <div className="nx-inspector-section">
                <span className="metric-label">MOCK SERVICES (FICTIONAL)</span>
                <ul className="nx-service-list">
                  {selectedNode.services.map((service) => (
                    <li key={`${service.port}-${service.name}`}>
                      <span className="nx-service-port">{service.port}</span>
                      <span className="nx-service-proto">{service.protocol}</span>
                      <span className="nx-service-name">{service.name}</span>
                      <small>{service.encryption}</small>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="nx-inspector-section">
                <span className="metric-label">RECENT SYNTHETIC ALERTS</span>
                {nodeRecentEvents.length === 0 ? (
                  <p className="nx-muted-line">No synthetic events recorded for this node yet.</p>
                ) : (
                  <ul className="nx-alert-list">
                    {nodeRecentEvents.map((event) => (
                      <li key={event.id} className={`nx-alert nx-alert-${eventTone(event.level)}`}>
                        <span className="nx-alert-meta">
                          {formatISTTime(event.ts)} · {event.id} · {event.tag}
                        </span>
                        <span>{event.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {healthResult && healthResult.nodeId === selectedNode.id && (
                <div className="nx-health-result" role="status">
                  <CheckCircle2 size={14} />
                  <span>{healthResult.text}</span>
                </div>
              )}

              <div className="nx-inspector-actions">
                <button
                  type="button"
                  className="nx-btn nx-btn-danger"
                  disabled={selectedNode.status === 'quarantined'}
                  onClick={() => sandbox.isolateNode(selectedNode.id, 'map')}
                >
                  <ShieldAlert size={14} /> Isolate
                </button>
                <button
                  type="button"
                  className="nx-btn nx-btn-ok"
                  disabled={selectedNode.status === 'healthy' && !selectedNode.incident}
                  onClick={() => sandbox.restoreNode(selectedNode.id, 'map')}
                >
                  <RefreshCw size={14} /> Restore
                </button>
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost"
                  onClick={() => {
                    const result = sandbox.runHealthCheck(selectedNode.id)
                    if (result) setHealthResult({ nodeId: selectedNode.id, text: result })
                  }}
                >
                  <Play size={13} /> Run Health Check
                </button>
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost"
                  onClick={() => sandbox.sendNodeToTerminal(selectedNode.id)}
                >
                  <Send size={13} /> Send to Terminal
                </button>
              </div>
            </div>
          ) : (
            <div className="nx-inspector-card nx-inspector-empty">
              <span className="eyebrow">
                <TriangleAlert size={13} /> INSPECTOR
              </span>
              <h2>Select a node or link.</h2>
              <p>
                Click any fictional node to inspect its mocked services, telemetry, recent alerts,
                and defensive actions. Click a connection line to review its simulated link health.
              </p>
              <div className="nx-quick-nodes">
                <span className="metric-label">QUICK SELECT</span>
                {nodes.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    className={`nx-quick-node nx-node-${node.status}`}
                    onClick={() => selectNode(node)}
                  >
                    <i />
                    {node.id}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
