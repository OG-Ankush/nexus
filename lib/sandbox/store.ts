import {
  MAX_EVENTS,
  MAX_PACKETS,
  PROGRESS_STORAGE_KEY,
  createBaselineEdges,
  createBaselineNodes,
  createEmptySignals,
  createInitialProgress,
  createSeedEvents,
  createSeedPackets,
} from './initial'
import { buildBlockedPacket, generateLivePacket, jitterNode } from './generator'
import { MISSION_XP, isProgressShape, mergePersistedProgress, syncProgress } from './missions'
import { runSandboxCommand, type CommandResult } from './commands'
import { INCIDENT_DEFS } from './types'
import type {
  EventLevel,
  IncidentType,
  LabTab,
  PacketSeverity,
  ProgressState,
  SandboxEdge,
  SandboxEvent,
  SandboxNode,
  SandboxPacket,
  SandboxSnapshot,
  Signals,
  Toast,
  ToastTone,
  View,
} from './types'

const SERVER_BASE_TIME = Date.UTC(2026, 0, 1, 9, 0, 0)
const TOAST_DURATION = 3500
const MAX_TOASTS = 3
const SIM_INTERVAL = 900

function addUnique<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list : [...list, value]
}

function addUniqueMany<T>(list: T[], values: T[]): T[] {
  let next = list
  for (const value of values) next = addUnique(next, value)
  return next
}

function createBaseline(baseTime: number, deterministic = false) {
  const nodes = createBaselineNodes().map((node) =>
    deterministic
      ? {
          ...node,
          latency: node.baseLatency,
          cpu: node.baseCpu,
          mem: node.baseMem,
          trafficRate: node.baseTraffic,
        }
      : node,
  )
  const edges = createBaselineEdges()
  const { events, nextSeq: eventSeq } = createSeedEvents(baseTime)
  const { packets, nextSeq: packetSeq } = createSeedPackets(baseTime)
  const snapshot: SandboxSnapshot = {
    nodes,
    edges,
    packets,
    events,
    packetsPaused: false,
    activeView: 'Home',
    labTab: 'packets',
    progress: createInitialProgress(),
    signals: createEmptySignals(),
    stats: {
      generated: packets.length,
      anomalies: packets.filter((packet) => packet.severity !== 'normal').length,
      alerts: packets.filter((packet) => packet.severity === 'alert').length,
      blocked: 0,
      investigated: 0,
    },
    toasts: [],
    queuedCommand: null,
  }
  return { snapshot, eventSeq, packetSeq }
}

export class SandboxStore {
  private snapshot: SandboxSnapshot
  private serverSnapshot: SandboxSnapshot
  private listeners = new Set<() => void>()
  private eventSeq = 1
  private packetSeq = 1
  private toastSeq = 1
  private commandNonce = 1
  private intervalId: number | null = null
  private tickCount = 0
  private hydrated = false
  private toastTimers = new Map<string, number>()

  constructor() {
    const baseline = createBaseline(Date.now())
    this.snapshot = baseline.snapshot
    this.eventSeq = baseline.eventSeq
    this.packetSeq = baseline.packetSeq
    this.serverSnapshot = createBaseline(SERVER_BASE_TIME, true).snapshot
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.snapshot

  getServerSnapshot = () => this.serverSnapshot

  private emit() {
    for (const listener of this.listeners) listener()
  }

  private createToast(message: string, tone: ToastTone = 'info'): Toast {
    return { id: `toast-${this.toastSeq++}`, message, tone }
  }

  private withToasts(state: SandboxSnapshot, incoming: Toast[]): SandboxSnapshot {
    if (incoming.length === 0) return state
    return { ...state, toasts: [...state.toasts, ...incoming].slice(-MAX_TOASTS) }
  }

  private syncToastTimers() {
    const live = new Set(this.snapshot.toasts.map((toast) => toast.id))
    for (const [id, timer] of this.toastTimers) {
      if (!live.has(id)) {
        clearTimeout(timer)
        this.toastTimers.delete(id)
      }
    }
    for (const toast of this.snapshot.toasts) {
      if (this.toastTimers.has(toast.id)) continue
      const timer = setTimeout(() => {
        this.toastTimers.delete(toast.id)
        this.dismissToast(toast.id)
      }, TOAST_DURATION) as unknown as number
      this.toastTimers.set(toast.id, timer)
    }
  }

  private persistProgress(progress: ProgressState) {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress))
    } catch {
      // Storage may be unavailable (private mode, quota); the sandbox still works in memory.
    }
  }

  private commit(
    next: SandboxSnapshot,
    options: {
      evaluate?: boolean
      persist?: boolean
      toasts?: Toast[]
    } = {},
  ) {
    let state = next
    if (options.toasts && options.toasts.length > 0) {
      state = this.withToasts(state, options.toasts)
    }

    if (options.evaluate) {
      const { progress, completedMissions } = syncProgress(state.progress, state.signals)
      state = { ...state, progress }
      if (completedMissions.length > 0) {
        state = this.withToasts(
          state,
          completedMissions.map((mission) =>
            this.createToast(
              `Mission ${mission.number} complete · ${mission.title} (+${MISSION_XP} XP)`,
              'success',
            ),
          ),
        )
      }
    }

    this.snapshot = state

    if (options.persist ?? options.evaluate) {
      this.persistProgress(state.progress)
    }

    this.emit()
    this.syncToastTimers()
  }

  private makeEvent(
    partial: {
      level: EventLevel
      nodeId: string | null
      tag: SandboxEvent['tag']
      message: string
      detail?: string
    },
    ts: number = Date.now(),
  ): SandboxEvent {
    return {
      id: `EVT-${String(this.eventSeq++).padStart(4, '0')}`,
      ts,
      level: partial.level,
      nodeId: partial.nodeId,
      tag: partial.tag,
      message: partial.message,
      detail: partial.detail,
    }
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  hydrate = () => {
    if (this.hydrated || typeof window === 'undefined') return
    this.hydrated = true

    let saved: ProgressState | null = null
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (isProgressShape(parsed)) saved = mergePersistedProgress(parsed)
      }
    } catch {
      saved = null
    }

    if (saved) {
      this.commit({ ...this.snapshot, progress: saved }, { evaluate: false, persist: false })
    }
  }

  start = () => {
    if (typeof window === 'undefined' || this.intervalId) return () => {}
    this.intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      try {
        this.tickSimulation()
      } catch (error) {
        console.warn('[nexus] simulation tick skipped', error)
      }
    }, SIM_INTERVAL)
    return () => {
      if (this.intervalId) {
        window.clearInterval(this.intervalId)
        this.intervalId = null
      }
    }
  }

  private tickSimulation() {
    this.tickCount += 1
    const prev = this.snapshot
    const now = Date.now()

    let packets = prev.packets
    let events = prev.events
    let stats = prev.stats
    let changed = false

    if (!prev.packetsPaused && Math.random() < 0.9) {
      const result = generateLivePacket(prev.nodes, prev.edges, this.packetSeq, now)
      if (result) {
        this.packetSeq += 1
        let packet: SandboxPacket = { ...result.packet, investigated: false }
        let newEvent: SandboxEvent | null = null
        if (result.eventRequest) {
          newEvent = this.makeEvent(
            {
              level: result.eventRequest.level,
              nodeId: result.eventRequest.nodeId,
              tag: result.eventRequest.tag,
              message: result.eventRequest.message,
              detail: result.eventRequest.detail,
            },
            now,
          )
          packet = { ...packet, eventId: newEvent.id }
        }
        packets = [packet, ...prev.packets].slice(0, MAX_PACKETS)
        if (newEvent) events = [newEvent, ...events].slice(0, MAX_EVENTS)
        stats = {
          ...stats,
          generated: stats.generated + 1,
          anomalies: stats.anomalies + (packet.severity !== 'normal' ? 1 : 0),
          alerts: stats.alerts + (packet.severity === 'alert' ? 1 : 0),
          blocked: stats.blocked + (packet.blocked ? 1 : 0),
        }
        changed = true
      }
    }

    let nodes = prev.nodes
    if (this.tickCount % 2 === 0) {
      nodes = prev.nodes.map(jitterNode)
      changed = true
    }

    if (!changed) return
    this.commit({ ...prev, nodes, packets, events, stats }, { evaluate: false })
  }

  // ---------------------------------------------------------------------------
  // Navigation & UI state
  // ---------------------------------------------------------------------------

  setActiveView = (view: View) => {
    const prev = this.snapshot
    const views = addUnique(prev.signals.views, view)
    if (prev.activeView === view && views === prev.signals.views) return
    this.commit(
      {
        ...prev,
        activeView: view,
        signals: views === prev.signals.views ? prev.signals : { ...prev.signals, views },
      },
      { evaluate: true },
    )
  }

  setLabTab = (tab: LabTab) => {
    const prev = this.snapshot
    if (prev.labTab === tab) return
    this.commit({ ...prev, labTab: tab }, { evaluate: false })
  }

  openLab = (tab: LabTab) => {
    const prev = this.snapshot
    const views = addUnique(prev.signals.views, 'Labs')
    this.commit(
      {
        ...prev,
        activeView: 'Labs',
        labTab: tab,
        signals: views === prev.signals.views ? prev.signals : { ...prev.signals, views },
      },
      { evaluate: true },
    )
  }

  setPacketsPaused = (paused: boolean) => {
    const prev = this.snapshot
    if (prev.packetsPaused === paused) return
    this.commit(
      { ...prev, packetsPaused: paused },
      {
        evaluate: false,
        toasts: [this.createToast(paused ? 'Packet capture paused' : 'Packet capture resumed', 'info')],
      },
    )
  }

  togglePacketsPaused = () => {
    this.setPacketsPaused(!this.snapshot.packetsPaused)
  }

  queueCommand = (command: string) => {
    this.commit(
      { ...this.snapshot, queuedCommand: { command, nonce: ++this.commandNonce } },
      { evaluate: false },
    )
  }

  consumeQueuedCommand = (nonce: number) => {
    const prev = this.snapshot
    if (prev.queuedCommand?.nonce !== nonce) return false
    this.commit({ ...prev, queuedCommand: null }, { evaluate: false })
    return true
  }

  // ---------------------------------------------------------------------------
  // Toasts
  // ---------------------------------------------------------------------------

  toast = (message: string, tone: ToastTone = 'info') => {
    const prev = this.snapshot
    const next = this.withToasts(prev, [this.createToast(message, tone)])
    this.commit(next, { evaluate: false })
  }

  dismissToast = (id: string) => {
    const prev = this.snapshot
    if (!prev.toasts.some((toast) => toast.id === id)) return
    this.commit(
      { ...prev, toasts: prev.toasts.filter((toast) => toast.id !== id) },
      { evaluate: false },
    )
  }

  // ---------------------------------------------------------------------------
  // Signals & progress
  // ---------------------------------------------------------------------------

  recordSignal = (patch: Partial<Signals>) => {
    const prev = this.snapshot
    const signals: Signals = { ...prev.signals }
    const writable = signals as Record<string, unknown>
    const incoming = patch as Record<string, unknown>
    let changed = false

    for (const key of Object.keys(incoming)) {
      const value = incoming[key]
      const current = (prev.signals as Record<string, unknown>)[key]
      if (Array.isArray(current) && Array.isArray(value)) {
        const merged = addUniqueMany(current as unknown[], value as unknown[])
        if (merged !== current) {
          writable[key] = merged
          changed = true
        }
      } else if (typeof current === 'boolean' && typeof value === 'boolean') {
        if (value && !current) {
          writable[key] = true
          changed = true
        }
      } else if (typeof current === 'number' && typeof value === 'number') {
        if (value > current) {
          writable[key] = value
          changed = true
        }
      }
    }

    if (!changed) return
    this.commit({ ...prev, signals }, { evaluate: true })
  }

  markNodeInspected = (id: string) => {
    this.recordSignal({ inspectedNodes: [id] })
  }

  toggleHint = (missionId: string, objectiveId: string) => {
    const prev = this.snapshot
    const scenarios = prev.progress.scenarios.map((scenario) => {
      if (scenario.id !== missionId || scenario.status === 'locked') return scenario
      const has = scenario.hintsUnlocked.includes(objectiveId)
      return {
        ...scenario,
        hintsUnlocked: has
          ? scenario.hintsUnlocked.filter((hint) => hint !== objectiveId)
          : [...scenario.hintsUnlocked, objectiveId],
      }
    })
    this.commit(
      { ...prev, progress: { ...prev.progress, scenarios } },
      { evaluate: false, persist: true },
    )
  }

  // ---------------------------------------------------------------------------
  // Node actions
  // ---------------------------------------------------------------------------

  injectIncident = (type: IncidentType, _source: 'map' | 'palette' = 'map') => {
    const def = INCIDENT_DEFS.find((item) => item.id === type)
    if (!def) return
    const prev = this.snapshot
    const target = prev.nodes.find((node) => node.id === def.nodeId)
    if (!target) return

    if (target.status === 'quarantined') {
      this.commit(
        this.withToasts(prev, [
          this.createToast(`Restore ${target.id} before injecting ${def.label}`, 'warn'),
        ]),
        { evaluate: false },
      )
      return
    }

    const now = Date.now()
    const event = this.makeEvent(
      {
        level: def.level,
        nodeId: target.id,
        tag: 'INCIDENT',
        message: `Synthetic incident injected: ${def.label}`,
        detail: `${def.description} Practice only — every packet stays inside this browser.`,
      },
      now,
    )

    const nodes = prev.nodes.map((node) =>
      node.id === target.id
        ? jitterNode({ ...node, status: 'degraded', incident: def.id })
        : node,
    )
    const degradedTarget = nodes.find((node) => node.id === target.id)!

    const incidentPackets = this.makeIncidentPackets(
      degradedTarget,
      nodes,
      prev.edges,
      event.id,
      def.anomaly,
      `${def.description} Compare this with the seeded baseline and decide whether to isolate ${target.id}.`,
      def.level,
      now,
    )
    const packets = [...incidentPackets, ...prev.packets].slice(0, MAX_PACKETS)
    const events = [event, ...prev.events].slice(0, MAX_EVENTS)
    const signals: Signals = {
      ...prev.signals,
      incidents: addUnique(prev.signals.incidents, type),
    }
    const stats = {
      ...prev.stats,
      generated: prev.stats.generated + incidentPackets.length,
      anomalies: prev.stats.anomalies + incidentPackets.length,
      alerts:
        prev.stats.alerts +
        incidentPackets.filter((packet) => packet.severity === 'alert').length,
    }

    this.commit(
      { ...prev, nodes, packets, events, signals, stats },
      {
        evaluate: true,
        toasts: [
          this.createToast(
            `${def.label} injected · ${target.id} degraded`,
            def.level === 'crit' ? 'danger' : 'warn',
          ),
        ],
      },
    )
  }

  private makeIncidentPackets(
    target: SandboxNode,
    nodes: SandboxNode[],
    edges: SandboxEdge[],
    eventId: string,
    anomaly: string,
    anomalyDetail: string,
    level: EventLevel,
    now: number,
  ): SandboxPacket[] {
    const connected = edges.filter((edge) => edge.from === target.id || edge.to === target.id)
    if (connected.length === 0) return []
    const count = level === 'crit' ? 3 : 2
    const result: SandboxPacket[] = []

    for (let index = 0; index < count; index++) {
      const edge = connected[index % connected.length]
      const neighborId = edge.from === target.id ? edge.to : edge.from
      const neighbor = nodes.find((node) => node.id === neighborId) ?? target
      const seq = this.packetSeq++
      const severity: PacketSeverity =
        index === 0 ? 'alert' : index === 1 && level === 'crit' ? 'alert' : 'unusual'
      const protocol = (edge.mix[index % edge.mix.length] ?? edge.protocol) as SandboxPacket['protocol']
      const service = target.services[index % Math.max(1, target.services.length)]

      result.push({
        id: `PKT-${String(seq).padStart(5, '0')}`,
        ts: now - index * 120,
        src: neighbor.id,
        dst: target.id,
        srcIp: neighbor.ip,
        dstIp: target.ip,
        srcPort: 51000 + index * 137,
        dstPort: service?.port ?? 443,
        protocol,
        size: 180 + index * 421,
        flags: protocol === 'UDP' || protocol === 'DNS' ? '—' : 'PSH,ACK',
        severity,
        anomaly,
        anomalyDetail,
        explainer: `A ${protocol} flow toward ${target.id} normally follows the seeded baseline. The injected incident ${level === 'crit' ? 'significantly' : 'slightly'} raised the anomaly score, which is why the packet is flagged.`,
        blocked: false,
        investigated: false,
        eventId,
      })
    }

    return result
  }

  isolateNode = (id: string, _source: 'map' | 'terminal' | 'palette' = 'map') => {
    const prev = this.snapshot
    const node = prev.nodes.find((item) => item.id === id)
    if (!node || node.status === 'quarantined') return false

    const now = Date.now()
    const wasDegraded = node.status === 'degraded'
    const event = this.makeEvent(
      {
        level: 'crit',
        nodeId: id,
        tag: 'QUARANTINE',
        message: `[QUARANTINE] ${id} isolated — synthetic traffic paused at quarantine boundary`,
        detail: wasDegraded
          ? `${id} was degraded when isolated. Confirm rerouting with \`trace ${id}\` in the Terminal.`
          : `${id} was manually quarantined during exploration.`,
      },
      now,
    )

    const nodes = prev.nodes.map((item) =>
      item.id === id
        ? { ...item, status: 'quarantined' as const, incident: null, latency: 0, cpu: 8, mem: 18, trafficRate: 0 }
        : item,
    )
    const quarantinedNode = nodes.find((item) => item.id === id)!

    let packets = prev.packets
    let stats = prev.stats
    const blockedResult = buildBlockedPacket(nodes, prev.edges, this.packetSeq, now, quarantinedNode)
    if (blockedResult) {
      this.packetSeq += 1
      const blockedPacket: SandboxPacket = {
        ...blockedResult.packet,
        investigated: false,
        eventId: event.id,
      }
      packets = [blockedPacket, ...prev.packets].slice(0, MAX_PACKETS)
      stats = {
        ...prev.stats,
        generated: prev.stats.generated + 1,
        anomalies: prev.stats.anomalies + 1,
        alerts: prev.stats.alerts + 1,
        blocked: prev.stats.blocked + 1,
      }
    }

    const signals: Signals = {
      ...prev.signals,
      isolatedNodes: addUnique(prev.signals.isolatedNodes, id),
      isolatedDegraded: prev.signals.isolatedDegraded || wasDegraded,
    }

    this.commit(
      {
        ...prev,
        nodes,
        packets,
        stats,
        events: [event, ...prev.events].slice(0, MAX_EVENTS),
        signals,
      },
      { evaluate: true, toasts: [this.createToast(`Node ${id} isolated`, 'success')] },
    )
    return true
  }

  restoreNode = (id: string, _source: 'map' | 'terminal' | 'palette' = 'map') => {
    const prev = this.snapshot
    const node = prev.nodes.find((item) => item.id === id)
    if (!node) return false
    if (node.status === 'healthy' && !node.incident) return false

    const now = Date.now()
    const event = this.makeEvent(
      {
        level: 'info',
        nodeId: id,
        tag: 'RESTORE',
        message: `[RESTORE] ${id} returned to service — telemetry normalized`,
        detail: 'Synthetic telemetry resumes from the seeded baseline.',
      },
      now,
    )
    const nodes = prev.nodes.map((item) =>
      item.id === id ? jitterNode({ ...item, status: 'healthy', incident: null }) : item,
    )

    this.commit(
      { ...prev, nodes, events: [event, ...prev.events].slice(0, MAX_EVENTS) },
      { evaluate: true, toasts: [this.createToast(`Node ${id} restored`, 'info')] },
    )
    return true
  }

  runHealthCheck = (id: string) => {
    const prev = this.snapshot
    const node = prev.nodes.find((item) => item.id === id)
    if (!node) return null

    const now = Date.now()
    let result: string
    let level: EventLevel = 'info'
    let ok = false

    switch (node.status) {
      case 'healthy':
        result = `all ${node.services.length} fictional services responding · ${node.latency} ms simulated latency · no drift`
        ok = true
        break
      case 'degraded':
        result = `${Math.max(1, node.services.length - 1)} of ${node.services.length} fictional services degraded · ${node.latency} ms latency · elevated load (${node.cpu}%)`
        level = 'warn'
        break
      case 'quarantined':
        result = 'containment active · traffic paused at quarantine boundary · services frozen by design'
        level = 'warn'
        break
      default:
        result = 'node unreachable in simulation (offline)'
        level = 'crit'
        break
    }

    const event = this.makeEvent(
      {
        level,
        nodeId: id,
        tag: 'HEALTHCHECK',
        message: `[HEALTHCHECK] ${id}: ${result}`,
        detail: ok
          ? 'Synthetic health checks passed.'
          : 'Review the node inspector and recent alerts before deciding on containment.',
      },
      now,
    )
    const signals: Signals = {
      ...prev.signals,
      healthChecks: addUnique(prev.signals.healthChecks, id),
    }

    this.commit(
      { ...prev, signals, events: [event, ...prev.events].slice(0, MAX_EVENTS) },
      {
        evaluate: true,
        toasts: [this.createToast(`Health check complete · ${id}`, ok ? 'success' : 'info')],
      },
    )
    return result
  }

  // ---------------------------------------------------------------------------
  // Packet actions
  // ---------------------------------------------------------------------------

  investigatePacket = (id: string) => {
    const prev = this.snapshot
    const packet = prev.packets.find((item) => item.id === id)
    if (!packet) return
    if (packet.investigated) {
      this.toast(`Packet ${id} is already flagged`, 'info')
      return
    }

    const now = Date.now()
    const packets = prev.packets.map((item) =>
      item.id === id ? { ...item, investigated: true } : item,
    )
    const event = this.makeEvent(
      {
        level: packet.severity === 'alert' ? 'warn' : 'info',
        nodeId: packet.dst,
        tag: 'TRIAGE',
        message: `[TRIAGE] Packet ${id} flagged as investigated (${packet.severity})`,
        detail: packet.anomalyDetail ?? packet.explainer,
      },
      now,
    )
    const signals: Signals = {
      ...prev.signals,
      investigatedPackets: prev.signals.investigatedPackets + 1,
      investigatedAlert: prev.signals.investigatedAlert || packet.severity === 'alert',
    }
    const stats = { ...prev.stats, investigated: prev.stats.investigated + 1 }

    this.commit(
      {
        ...prev,
        packets,
        stats,
        signals,
        events: [event, ...prev.events].slice(0, MAX_EVENTS),
      },
      {
        evaluate: true,
        toasts: [this.createToast(`Packet ${id} flagged as investigated`, 'success')],
      },
    )
  }

  correlatePacket = (id: string) => {
    const prev = this.snapshot
    const packet = prev.packets.find((item) => item.id === id)
    if (!packet) return

    const now = Date.now()
    let packets = prev.packets
    let events = prev.events
    let eventId = packet.eventId
    const existing = eventId ? events.find((item) => item.id === eventId) : undefined

    if (!eventId || !existing) {
      const event = this.makeEvent(
        {
          level: packet.severity === 'alert' ? 'crit' : 'warn',
          nodeId: packet.dst,
          tag: 'ALERT',
          message: `Correlated packet ${packet.id}: ${packet.anomaly ?? 'synthetic anomaly observed'}`,
          detail: packet.anomalyDetail ?? packet.explainer,
        },
        now,
      )
      eventId = event.id
      events = [event, ...prev.events].slice(0, MAX_EVENTS)
      packets = prev.packets.map((item) => (item.id === id ? { ...item, eventId } : item))
    }

    const views = addUnique(prev.signals.views, 'Terminal')
    const signals: Signals = {
      ...prev.signals,
      views,
      correlatedEvents: addUnique(prev.signals.correlatedEvents, eventId),
    }

    this.commit(
      {
        ...prev,
        packets,
        events,
        signals,
        activeView: 'Terminal',
        queuedCommand: { command: `analyze ${eventId}`, nonce: ++this.commandNonce },
      },
      { evaluate: true, toasts: [this.createToast(`Correlated ${eventId} → Terminal`, 'info')] },
    )
  }

  stepPacket = () => {
    const prev = this.snapshot
    const now = Date.now()
    const result = generateLivePacket(prev.nodes, prev.edges, this.packetSeq, now)
    if (!result) return
    this.packetSeq += 1
    let packet: SandboxPacket = { ...result.packet, investigated: false }
    let newEvent: SandboxEvent | null = null
    if (result.eventRequest) {
      newEvent = this.makeEvent(
        {
          level: result.eventRequest.level,
          nodeId: result.eventRequest.nodeId,
          tag: result.eventRequest.tag,
          message: result.eventRequest.message,
          detail: result.eventRequest.detail,
        },
        now,
      )
      packet = { ...packet, eventId: newEvent.id }
    }
    const packets = [packet, ...prev.packets].slice(0, MAX_PACKETS)
    const events = newEvent ? [newEvent, ...prev.events].slice(0, MAX_EVENTS) : prev.events
    const stats = {
      ...prev.stats,
      generated: prev.stats.generated + 1,
      anomalies: prev.stats.anomalies + (packet.severity !== 'normal' ? 1 : 0),
      alerts: prev.stats.alerts + (packet.severity === 'alert' ? 1 : 0),
      blocked: prev.stats.blocked + (packet.blocked ? 1 : 0),
    }
    this.commit({ ...prev, packets, events, stats }, { evaluate: false })
  }

  sendNodeToTerminal = (id: string) => {
    const prev = this.snapshot
    const views = addUnique(prev.signals.views, 'Terminal')
    this.commit(
      {
        ...prev,
        activeView: 'Terminal',
        queuedCommand: { command: `inspect ${id}`, nonce: ++this.commandNonce },
        signals: { ...prev.signals, views },
      },
      { evaluate: true, toasts: [this.createToast(`Queued inspect ${id} in Terminal`, 'info')] },
    )
  }

  // ---------------------------------------------------------------------------
  // Terminal
  // ---------------------------------------------------------------------------

  runTerminalCommand = (raw: string, history: string[] = []): CommandResult => {
    const trimmed = raw.trim()
    if (!trimmed) return { blocks: [] }
    return runSandboxCommand(this, trimmed, history)
  }

  noteCommand = (name: string, raw: string) => {
    const prev = this.snapshot
    const ranCommands = addUnique(prev.signals.ranCommands, name)
    const event = this.makeEvent({
      level: 'info',
      nodeId: null,
      tag: 'COMMAND',
      message: `Command executed: ${raw}`,
      detail: 'Recorded in the synthetic terminal audit trail.',
    })
    this.commit(
      {
        ...prev,
        signals: { ...prev.signals, ranCommands },
        events: [event, ...prev.events].slice(0, MAX_EVENTS),
      },
      { evaluate: true },
    )
  }

  // ---------------------------------------------------------------------------
  // Reset
  // ---------------------------------------------------------------------------

  resetSandbox = () => {
    const now = Date.now()
    const baseline = createBaseline(now)
    this.eventSeq = baseline.eventSeq
    this.packetSeq = baseline.packetSeq

    const resetEvent = this.makeEvent(
      {
        level: 'info',
        nodeId: null,
        tag: 'SYSTEM',
        message: 'Sandbox baseline restored',
        detail: 'All fictional nodes, logs, packets, and mission progress were reset.',
      },
      now,
    )

    const prev = this.snapshot
    const snapshot: SandboxSnapshot = {
      ...baseline.snapshot,
      activeView: prev.activeView,
      labTab: prev.labTab,
      events: [resetEvent, ...baseline.snapshot.events].slice(0, MAX_EVENTS),
    }

    this.commit(snapshot, {
      evaluate: false,
      persist: true,
      toasts: [this.createToast('Sandbox reset to baseline', 'success')],
    })
  }

  resetProgress = () => {
    const prev = this.snapshot
    this.commit(
      { ...prev, progress: createInitialProgress(), signals: createEmptySignals() },
      {
        evaluate: false,
        persist: true,
        toasts: [this.createToast('Mission progress reset', 'info')],
      },
    )
  }
}

export const sandbox = new SandboxStore()
