'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bug,
  Check,
  Database,
  ExternalLink,
  Fingerprint,
  KeyRound,
  Layers3,
  LockKeyhole,
  Network,
  Radio,
  Router,
  ScrollText,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Waypoints,
  X,
  type LucideIcon,
} from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import { HOME_STATUS_LABEL, STATUS_COLOR } from '@/lib/sandbox/types'
import { formatISTTime, formatNumber } from '@/lib/sandbox/format'

const modules = [
  {
    title: 'Network topology',
    desc: 'Map fictional subnets, inspect nodes, and follow simulated paths between virtual systems.',
    icon: Network,
    tag: '6 NODES',
    open: () => sandbox.setActiveView('Network Map'),
  },
  {
    title: 'Log inspector',
    desc: 'Run a fictional shell, read synthetic events, and build a clear incident timeline.',
    icon: TerminalSquare,
    tag: 'LIVE TERMINAL',
    open: () => sandbox.setActiveView('Terminal'),
  },
  {
    title: 'Traffic analyzer',
    desc: 'Pause mock packet streams, filter anomalies, and understand how telemetry tells a story.',
    icon: Radio,
    tag: 'SYNTHETIC PCAPS',
    open: () => sandbox.openLab('packets'),
  },
  {
    title: 'Signal decoder',
    desc: 'Explore encodings, classical ciphers, hashing, and entropy with guided feedback.',
    icon: Fingerprint,
    tag: '4 LAB MODULES',
    open: () => sandbox.openLab('crypto'),
  },
]

const NODE_ICONS: Record<string, LucideIcon> = {
  'GATEWAY-01': Router,
  'FIREWALL-EDGE': ShieldCheck,
  'AUTH-CORE': KeyRound,
  'DATA-VAULT': Database,
  'HONEYPOT-02': Bug,
  'LOG-SINK': ScrollText,
}

const PREVIEW_NODE_LAYOUT: Record<string, { x: number; y: number }> = {
  'GATEWAY-01': { x: 14, y: 52 },
  'FIREWALL-EDGE': { x: 40, y: 52 },
  'AUTH-CORE': { x: 53, y: 20 },
  'HONEYPOT-02': { x: 80, y: 19 },
  'DATA-VAULT': { x: 53, y: 81 },
  'LOG-SINK': { x: 86, y: 53 },
}

function topologyCurve(
  from: { x: number; y: number },
  to: { x: number; y: number },
  bend: number,
) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy) || 1
  const controlX = (from.x + to.x) / 2 - (dy / distance) * bend
  const controlY = (from.y + to.y) / 2 + (dx / distance) * bend
  return `M${from.x} ${from.y} Q${controlX.toFixed(2)} ${controlY.toFixed(2)} ${to.x} ${to.y}`
}

function NetworkPreview() {
  const nodes = useSandbox((snapshot) => snapshot.nodes)
  const edges = useSandbox((snapshot) => snapshot.edges)
  const events = useSandbox((snapshot) => snapshot.events)
  const packetsPaused = useSandbox((snapshot) => snapshot.packetsPaused)
  const [selectedId, setSelectedId] = useState('GATEWAY-01')

  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes])
  const positions = useMemo(
    () =>
      new Map(
        nodes.map((item) => [
          item.id,
          PREVIEW_NODE_LAYOUT[item.id] ?? { x: item.x, y: item.y },
        ]),
      ),
    [nodes],
  )
  const node = nodeMap.get(selectedId) ?? nodes[0]
  if (!node) return null

  const SelectedIcon = NODE_ICONS[node.id] ?? Network

  const routePath = (...ids: string[]) => {
    const points = ids
      .map((id) => positions.get(id))
      .filter((point): point is { x: number; y: number } => Boolean(point))
    if (points.length < 2) return null
    return points
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
      .join(' ')
  }
  const pathOne = routePath('GATEWAY-01', 'FIREWALL-EDGE', 'AUTH-CORE')
  const pathTwo = routePath('HONEYPOT-02', 'LOG-SINK', 'DATA-VAULT')

  const recentEvents = events.slice(0, 2)

  return (
    <section className="preview-card">
      <div className="topology-head">
        <div className="topology-title">
          <span className="eyebrow">
            <span className="live-dot" /> LIVE SIMULATION
          </span>
          <h2>Sandbox topology</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Open network map"
          title="Open full network map"
          onClick={() => sandbox.setActiveView('Network Map')}
        >
          <ArrowUpRight size={17} />
        </button>
      </div>

      <div className="topology-meta">
        <span>
          <Waypoints size={12} aria-hidden="true" />
          VIRTUAL SEGMENT · 10.24.0.0/16
        </span>
        <span>
          {nodes.length} NODES · {edges.length} LINKS
        </span>
      </div>

      <div
        className="network-canvas preview-map"
        role="group"
        aria-label="Interactive fictional network topology diagram"
      >
        <svg
          className="network-lines"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {edges.map((edge, index) => {
            const from = positions.get(edge.from)
            const to = positions.get(edge.to)
            if (!from || !to) return null
            const blocked =
              nodeMap.get(edge.from)?.status === 'quarantined' ||
              nodeMap.get(edge.to)?.status === 'quarantined'
            const degraded =
              nodeMap.get(edge.from)?.status === 'degraded' ||
              nodeMap.get(edge.to)?.status === 'degraded'
            const active = edge.from === selectedId || edge.to === selectedId
            const bend = (index % 2 === 0 ? 1 : -1) * 2.2
            const d = topologyCurve(from, to, bend)

            return (
              <g
                key={edge.id}
                className={`topology-link${blocked ? ' is-blocked' : degraded ? ' is-degraded' : ''}${active ? ' is-active' : ''}`}
              >
                <path className="topology-edge" d={d} vectorEffect="non-scaling-stroke" />
                {!blocked && !packetsPaused && (
                  <path className="topology-flow" d={d} vectorEffect="non-scaling-stroke" />
                )}
              </g>
            )
          })}
          {!packetsPaused && pathOne && (
            <circle className="packet p1" r="0.95">
              <animateMotion dur="4.6s" repeatCount="indefinite" path={pathOne} />
            </circle>
          )}
          {!packetsPaused && pathTwo && (
            <circle className="packet p2" r="0.95">
              <animateMotion dur="5.8s" repeatCount="indefinite" path={pathTwo} />
            </circle>
          )}
        </svg>

        {nodes.map((item) => {
          const point = positions.get(item.id) ?? { x: item.x, y: item.y }
          const Icon = NODE_ICONS[item.id] ?? Network
          const selected = selectedId === item.id

          return (
            <button
              key={item.id}
              type="button"
              className={`topo-node status-${item.status}${selected ? ' node-selected' : ''}`}
              style={
                {
                  left: `${point.x}%`,
                  top: `${point.y}%`,
                  '--node-color': STATUS_COLOR[item.status],
                } as CSSProperties
              }
              onClick={() => setSelectedId(item.id)}
              aria-label={`Select ${item.id}, ${item.role}, status ${HOME_STATUS_LABEL[item.status].toLowerCase()}`}
              aria-pressed={selected}
            >
              <span className="node-icon" aria-hidden="true">
                <Icon size={14} strokeWidth={1.8} />
              </span>
              <span className="node-copy">
                <span className="node-label">{item.id}</span>
                <span className="node-role">{item.role}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="telemetry-row">
        <div className="selected-node">
          <span
            className="selected-node-icon"
            aria-hidden="true"
            style={{ '--node-color': STATUS_COLOR[node.status] } as CSSProperties}
          >
            <SelectedIcon size={15} strokeWidth={1.8} />
          </span>
          <div className="selected-node-copy">
            <span className="metric-label">SELECTED NODE</span>
            <div className="selected-node-title">
              <b>{node.id}</b>
              <span className="node-role">{node.role}</span>
            </div>
          </div>
        </div>
        <span
          className="status-chip"
          style={{ '--node-color': STATUS_COLOR[node.status] } as CSSProperties}
        >
          <i />
          {HOME_STATUS_LABEL[node.status]}
        </span>
      </div>

      <div className="node-metrics">
        <div>
          <span>LATENCY</span>
          <b>
            {node.status === 'quarantined' || node.status === 'offline'
              ? '—'
              : `${node.latency} ms`}
          </b>
        </div>
        <div>
          <span>EVENTS / HR</span>
          <b>{formatNumber(node.eventsPerHour + node.trafficRate * 12)}</b>
        </div>
        <div>
          <span>LOAD</span>
          <b>{node.cpu}%</b>
        </div>
        <div className="sparkline-wrap">
          <span>ACTIVITY</span>
          <svg viewBox="0 0 90 26" role="img" aria-label="Simulated activity sparkline">
            <polyline
              points={
                node.status === 'degraded' || node.status === 'quarantined'
                  ? '0,4 9,19 18,6 27,21 36,8 45,17 54,5 63,20 72,9 81,18 90,6'
                  : '0,19 9,12 18,15 27,7 36,12 45,5 54,9 63,3 72,10 81,5 90,7'
              }
            />
          </svg>
        </div>
      </div>

      <div className="event-feed">
        <span className="metric-label">SIMULATED EVENT FEED</span>
        {recentEvents.length === 0 ? (
          <div>
            <span className="event-marker green" />
            Sandbox baseline ready <small>SYSTEM</small>
          </div>
        ) : (
          recentEvents.map((event) => (
            <div key={event.id}>
              <time>{formatISTTime(event.ts)}</time>
              <span
                className={`event-marker ${
                  event.level === 'crit' ? 'red' : event.level === 'warn' ? 'amber' : 'green'
                }`}
              />
              {event.message.length > 48 ? `${event.message.slice(0, 45)}…` : event.message}
              <small>{event.nodeId ?? 'SYSTEM'}</small>
            </div>
          ))
        )}
      </div>
    </section>
  )
}

function Hero() {
  return (
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow hero-kicker">
          <span className="live-dot" /> EDUCATIONAL SIMULATION <i /> ZERO REAL TARGETS
        </span>
        <h1>
          Learn to see
          <br />
          the <span>whole network.</span>
        </h1>
        <p className="hero-description">
          A visual cyber range for curious minds. Explore fictional topologies, trace synthetic
          anomalies, and practice the analytical habits that make systems safer.
        </p>
        <div className="hero-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => sandbox.setActiveView('Missions')}
          >
            Enter simulation sandbox <ArrowRight size={16} />
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => document.getElementById('modules')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Explore core modules <ArrowDownRight size={15} />
          </button>
        </div>
        <div className="hero-credit">
          <span className="credit-avatar">AP</span>
          <span>
            Built with intent by <b>Ankush Pal</b>
          </span>
          <span className="credit-divider" />
          <span>Learning, by design.</span>
        </div>
      </div>
      <NetworkPreview />
    </section>
  )
}

function ModuleGrid() {
  return (
    <section id="modules" className="section-block">
      <div className="section-heading">
        <div>
          <span className="eyebrow">THE TOOLKIT</span>
          <h2>Explore the building blocks.</h2>
        </div>
        <span className="section-note">FOUR WAYS TO THINK LIKE A DEFENDER</span>
      </div>
      <div className="module-grid">
        {modules.map(({ title, desc, icon: Icon, tag, open }, index) => (
          <article className="module-card" key={title}>
            <div className="module-card-top">
              <span className="module-icon">
                <Icon size={18} />
              </span>
              <span className="module-number">0{index + 1}</span>
            </div>
            <h3>{title}</h3>
            <p>{desc}</p>
            <div className="module-card-bottom">
              <span className="module-tag">
                <span className="live-dot" />
                {tag}
              </span>
              <button
                type="button"
                onClick={open}
                aria-label={`Open ${title}`}
                className="module-link"
              >
                <ArrowUpRight size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function Workflow() {
  const steps = [
    {
      number: '01',
      title: 'Choose a scenario',
      text: 'Start with a guided fictional incident or take a closer look in free-explore mode.',
    },
    {
      number: '02',
      title: 'Inspect & trace',
      text: 'Follow virtual links, read sample logs, and find the signals hiding in the noise.',
    },
    {
      number: '03',
      title: 'Mitigate & review',
      text: 'Try a safe, simulated response and review what changed in the scenario.',
    },
  ]
  return (
    <section className="workflow">
      <div className="section-heading">
        <div>
          <span className="eyebrow">A SIMPLE LOOP</span>
          <h2>How the sandbox works.</h2>
        </div>
        <span className="section-note">YOUR PACE. YOUR PLAYGROUND.</span>
      </div>
      <div className="workflow-steps">
        {steps.map(({ number, title, text }, index) => (
          <div className="workflow-step" key={number}>
            <div className="step-track">
              <span>{number}</span>
              {index < 2 && <i />}
            </div>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Scope() {
  return (
    <section className="scope-section">
      <div className="scope-card">
        <div className="scope-intro">
          <span className="eyebrow">BUILT WITH BOUNDARIES</span>
          <h2>
            Practice the thinking.
            <br />
            <span>Not the targeting.</span>
          </h2>
          <p>NEXUS is a contained learning environment. Every detail is generated for safe exploration.</p>
        </div>
        <div className="scope-column">
          <div className="scope-title in-scope">
            <Check size={15} /> IN SCOPE
          </div>
          <ul>
            <li>Fictional topologies and synthetic telemetry</li>
            <li>Defensive analysis and incident workflows</li>
            <li>Educational puzzles in your browser</li>
            <li>UI and network concept exploration</li>
          </ul>
        </div>
        <div className="scope-column">
          <div className="scope-title out-scope">
            <X size={15} /> OUT OF SCOPE
          </div>
          <ul>
            <li>Real targets, scanning, or exploitation</li>
            <li>Credential collection or real accounts</li>
            <li>External network connections</li>
            <li>Unauthorized access of any kind</li>
          </ul>
        </div>
      </div>
    </section>
  )
}

export default function HomeView() {
  return (
    <main id="home" className="home-main">
      <Hero />

      <div className="capability-strip">
        <div>
          <span className="metric-label">SIMULATED NODES</span>
          <b className="metric-value">
            6 <small>VIRTUAL</small>
          </b>
        </div>
        <div>
          <span className="metric-label">SCENARIO MODE</span>
          <b className="metric-value">
            <span className="metric-dot" /> SANDBOXED
          </b>
        </div>
        <div>
          <span className="metric-label">TELEMETRY STREAM</span>
          <b className="metric-value">
            SYNTHETIC <small>LOCAL</small>
          </b>
        </div>
        <div>
          <span className="metric-label">EXTERNAL ACCESS</span>
          <b className="metric-value">
            <LockKeyhole size={14} /> DISABLED
          </b>
        </div>
      </div>

      <ModuleGrid />
      <Workflow />
      <Scope />

      <section className="spotlight">
        <div className="spotlight-mark">
          <Sparkles size={19} />
        </div>
        <div className="spotlight-copy">
          <span className="eyebrow">THE PEOPLE BEHIND THE PIXELS</span>
          <h2>
            Thoughtfully built by <span>Ankush Pal.</span>
          </h2>
          <p>Independent projects for a more considered digital world.</p>
        </div>
        <div className="spotlight-links">
          <a
            href="https://novus-verifi-ai.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>01 / TRUST &amp; VERIFICATION</span>
            <b>
              Verifi.AI <ExternalLink size={14} />
            </b>
            <small>Explore trust through intelligent verification.</small>
          </a>
          <a
            href="https://novus-astranova.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>02 / IDEAS &amp; POSSIBILITY</span>
            <b>
              AstraNOVA <ExternalLink size={14} />
            </b>
            <small>A companion space for ideas in orbit.</small>
          </a>
        </div>
      </section>
    </main>
  )
}
