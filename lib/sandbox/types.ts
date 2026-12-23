export type View = 'Home' | 'Missions' | 'Network Map' | 'Terminal' | 'Labs'

export type LabTab = 'packets' | 'crypto'

export type NodeStatus = 'healthy' | 'degraded' | 'quarantined' | 'offline'

export type EventLevel = 'info' | 'warn' | 'crit'

export type EventTag =
  | 'SYSTEM'
  | 'POLICY'
  | 'BACKUP'
  | 'TELEMETRY'
  | 'INCIDENT'
  | 'ALERT'
  | 'QUARANTINE'
  | 'RESTORE'
  | 'HEALTHCHECK'
  | 'COMMAND'
  | 'TRIAGE'

export type PacketSeverity = 'normal' | 'unusual' | 'alert'

export type Protocol = 'TCP' | 'UDP' | 'TLS' | 'DNS' | 'HTTP-SIM'

export type IncidentType = 'traffic-spike' | 'auth-loop' | 'stale-cert' | 'honeypot-ping'

export type ToastTone = 'info' | 'success' | 'warn' | 'danger'

export type ThemeId = 'cyan' | 'amber' | 'crimson' | 'neon'

export type SandboxService = {
  port: number
  protocol: string
  name: string
  encryption: string
}

export type SandboxNode = {
  id: string
  /** Friendly CLI alias, e.g. node-01 */
  alias: string
  role: string
  ip: string
  status: NodeStatus
  baseLatency: number
  latency: number
  baseCpu: number
  baseMem: number
  cpu: number
  mem: number
  baseTraffic: number
  trafficRate: number
  eventsPerHour: number
  services: SandboxService[]
  x: number
  y: number
  incident: IncidentType | null
  hardening: string[]
}

export type SandboxEdgeProtocol = Protocol

export type SandboxEdge = {
  id: string
  from: string
  to: string
  protocol: SandboxEdgeProtocol
  mix: string[]
  latency: number
  encrypted: boolean
  bandwidth: string
}

export type SandboxEvent = {
  id: string
  ts: number
  level: EventLevel
  nodeId: string | null
  tag: EventTag
  message: string
  detail?: string
}

export type SandboxPacket = {
  id: string
  ts: number
  src: string
  dst: string
  srcIp: string
  dstIp: string
  srcPort: number
  dstPort: number
  protocol: Protocol
  size: number
  flags: string
  severity: PacketSeverity
  anomaly: string | null
  anomalyDetail: string | null
  explainer: string
  blocked: boolean
  investigated: boolean
  eventId?: string
}

export type Toast = {
  id: string
  message: string
  tone: ToastTone
}

export type QueuedCommand = {
  command: string
  nonce: number
}

export type ScenarioState = {
  id: string
  status: 'locked' | 'active' | 'complete'
  completedObjectives: string[]
  hintsUnlocked: string[]
  score: number
}

export type ProgressState = {
  scenarios: ScenarioState[]
  xp: number
  badges: string[]
}

export type Signals = {
  views: View[]
  inspectedNodes: string[]
  ranCommands: string[]
  incidents: IncidentType[]
  investigatedPackets: number
  investigatedAlert: boolean
  correlatedEvents: string[]
  isolatedNodes: string[]
  isolatedDegraded: boolean
  tracedNodes: string[]
  healthChecks: string[]
  decodedPayload: boolean
  decryptedCaesar: boolean
  hashedTarget: boolean
}

export type SandboxStats = {
  generated: number
  anomalies: number
  alerts: number
  blocked: number
  investigated: number
}

export type SandboxSnapshot = {
  nodes: SandboxNode[]
  edges: SandboxEdge[]
  packets: SandboxPacket[]
  events: SandboxEvent[]
  packetsPaused: boolean
  activeView: View
  labTab: LabTab
  progress: ProgressState
  signals: Signals
  stats: SandboxStats
  toasts: Toast[]
  queuedCommand: QueuedCommand | null
}

export const INCIDENT_DEFS: {
  id: IncidentType
  label: string
  nodeId: string
  level: EventLevel
  description: string
  anomaly: string
}[] = [
  {
    id: 'traffic-spike',
    label: 'Traffic Spike',
    nodeId: 'GATEWAY-01',
    level: 'crit',
    description: 'A synthetic burst saturates the perimeter gateway ingress queue.',
    anomaly: 'Retry burst above baseline',
  },
  {
    id: 'auth-loop',
    label: 'Mock Auth Retry Loop',
    nodeId: 'AUTH-CORE',
    level: 'crit',
    description: 'A fictional identity client loops token refreshes against AUTH-CORE.',
    anomaly: 'Auth retry loop detected',
  },
  {
    id: 'stale-cert',
    label: 'Stale Cert Warning',
    nodeId: 'DATA-VAULT',
    level: 'warn',
    description: 'A simulated vault certificate is approaching its fictional expiry window.',
    anomaly: 'Stale certificate chain',
  },
  {
    id: 'honeypot-ping',
    label: 'Honeypot Ping',
    nodeId: 'HONEYPOT-02',
    level: 'warn',
    description: 'The decoy environment absorbs a harmless synthetic probe burst.',
    anomaly: 'Decoy handshake probe',
  },
]

export const STATUS_ORDER: NodeStatus[] = ['healthy', 'degraded', 'quarantined', 'offline']

export const STATUS_LABEL: Record<NodeStatus, string> = {
  healthy: 'Healthy',
  degraded: 'Warning',
  quarantined: 'Quarantined',
  offline: 'Offline',
}

export const HOME_STATUS_LABEL: Record<NodeStatus, string> = {
  healthy: 'NOMINAL',
  degraded: 'MONITORING',
  quarantined: 'ISOLATED',
  offline: 'OFFLINE',
}

export const STATUS_COLOR: Record<NodeStatus, string> = {
  healthy: 'var(--emerald)',
  degraded: 'var(--amber)',
  quarantined: 'var(--red)',
  offline: 'var(--text-muted)',
}
