import type {
  EventLevel,
  EventTag,
  ProgressState,
  SandboxEdge,
  SandboxEvent,
  SandboxNode,
  SandboxPacket,
  Signals,
} from './types'

export const SANDBOX_SUBNET = '10.24.0.0/16'
export const PROGRESS_STORAGE_KEY = 'nexus-progress-v1'
export const MAX_EVENTS = 200
export const MAX_PACKETS = 120

type NodeSeed = Omit<
  SandboxNode,
  'status' | 'latency' | 'cpu' | 'mem' | 'trafficRate' | 'incident'
>

const NODE_SEEDS: NodeSeed[] = [
  {
    id: 'GATEWAY-01',
    alias: 'node-01',
    role: 'Perimeter gateway',
    ip: '10.24.0.1',
    baseLatency: 12,
    baseCpu: 24,
    baseMem: 38,
    baseTraffic: 46,
    eventsPerHour: 1204,
    x: 8,
    y: 50,
    services: [
      { port: 443, protocol: 'TCP', name: 'https-ingress', encryption: 'TLS 1.3 (sim)' },
      { port: 22, protocol: 'TCP', name: 'ssh-mgmt-mock', encryption: 'key exchange (sim)' },
      { port: 53, protocol: 'UDP', name: 'resolver-relay', encryption: 'DNS over HTTPS (sim)' },
    ],
    hardening: [
      'Rate-limit ingress bursts at the edge policy layer',
      'Keep management access bound to the fictional control VLAN',
    ],
  },
  {
    id: 'FIREWALL-EDGE',
    alias: 'node-02',
    role: 'Policy enforcement',
    ip: '10.24.0.2',
    baseLatency: 6,
    baseCpu: 32,
    baseMem: 44,
    baseTraffic: 38,
    eventsPerHour: 860,
    x: 32,
    y: 50,
    services: [
      { port: 8443, protocol: 'TCP', name: 'policy-api', encryption: 'TLS 1.3 (sim)' },
      { port: 6514, protocol: 'UDP', name: 'flow-export', encryption: 'IPsec (sim)' },
    ],
    hardening: [
      'Review fictional ruleset diffs weekly',
      'Default-deny on unknown simulated flows',
    ],
  },
  {
    id: 'AUTH-CORE',
    alias: 'node-03',
    role: 'Identity & access',
    ip: '10.24.0.10',
    baseLatency: 28,
    baseCpu: 58,
    baseMem: 62,
    baseTraffic: 27,
    eventsPerHour: 892,
    x: 47,
    y: 20,
    services: [
      { port: 443, protocol: 'TCP', name: 'token-issuer', encryption: 'TLS 1.3 (sim)' },
      { port: 636, protocol: 'TCP', name: 'directory-tls-sim', encryption: 'TLS 1.2 (sim)' },
      { port: 1812, protocol: 'UDP', name: 'aaa-sim', encryption: 'shared secret (sim)' },
    ],
    hardening: [
      'Throttle simulated credential refresh retries',
      'Alert on fictional token issuance spikes',
    ],
  },
  {
    id: 'DATA-VAULT',
    alias: 'node-04',
    role: 'Encrypted storage',
    ip: '10.24.0.20',
    baseLatency: 8,
    baseCpu: 36,
    baseMem: 71,
    baseTraffic: 32,
    eventsPerHour: 2441,
    x: 47,
    y: 80,
    services: [
      { port: 443, protocol: 'TCP', name: 'vault-api', encryption: 'TLS 1.3 + mTLS (sim)' },
      { port: 9000, protocol: 'TCP', name: 'object-store-mock', encryption: 'envelope encryption (sim)' },
      { port: 5432, protocol: 'TCP', name: 'ledger-db-sim', encryption: 'TLS required (sim)' },
    ],
    hardening: [
      'Rotate fictional envelope keys on schedule',
      'Verify backup integrity digests after every change',
    ],
  },
  {
    id: 'HONEYPOT-02',
    alias: 'node-05',
    role: 'Decoy environment',
    ip: '10.24.0.40',
    baseLatency: 19,
    baseCpu: 14,
    baseMem: 26,
    baseTraffic: 9,
    eventsPerHour: 13,
    x: 68,
    y: 22,
    services: [
      { port: 22, protocol: 'TCP', name: 'ssh-decoy', encryption: 'legacy (sim)' },
      { port: 80, protocol: 'TCP', name: 'http-decoy', encryption: 'none (decoy by design)' },
      { port: 445, protocol: 'TCP', name: 'file-share-decoy', encryption: 'none (decoy by design)' },
    ],
    hardening: [
      'Collect decoy interaction telemetry without exposing real services',
      'Quarantine the decoy if probes accelerate',
    ],
  },
  {
    id: 'LOG-SINK',
    alias: 'node-06',
    role: 'Telemetry collector',
    ip: '10.24.0.30',
    baseLatency: 7,
    baseCpu: 41,
    baseMem: 55,
    baseTraffic: 35,
    eventsPerHour: 1830,
    x: 83,
    y: 52,
    services: [
      { port: 514, protocol: 'UDP', name: 'syslog-sim', encryption: 'relay-only (sim)' },
      { port: 6514, protocol: 'TLS', name: 'log-ingest', encryption: 'TLS 1.3 (sim)' },
      { port: 9200, protocol: 'TCP', name: 'index-search-mock', encryption: 'TLS (sim)' },
    ],
    hardening: [
      'Forward synthetic audit events off-host for resilience',
      'Cap log ingestion bursts to protect retention',
    ],
  },
]

export const SANDBOX_EDGES: SandboxEdge[] = [
  {
    id: 'link-gw-fw',
    from: 'GATEWAY-01',
    to: 'FIREWALL-EDGE',
    protocol: 'TLS',
    mix: ['TLS', 'HTTP-SIM', 'TCP'],
    latency: 3,
    encrypted: true,
    bandwidth: '1.2 Gbps (sim)',
  },
  {
    id: 'link-fw-auth',
    from: 'FIREWALL-EDGE',
    to: 'AUTH-CORE',
    protocol: 'TLS',
    mix: ['TLS', 'TCP', 'HTTP-SIM'],
    latency: 6,
    encrypted: true,
    bandwidth: '800 Mbps (sim)',
  },
  {
    id: 'link-fw-vault',
    from: 'FIREWALL-EDGE',
    to: 'DATA-VAULT',
    protocol: 'TLS',
    mix: ['TLS', 'TCP'],
    latency: 7,
    encrypted: true,
    bandwidth: '640 Mbps (sim)',
  },
  {
    id: 'link-fw-honeypot',
    from: 'FIREWALL-EDGE',
    to: 'HONEYPOT-02',
    protocol: 'HTTP-SIM',
    mix: ['HTTP-SIM', 'TCP', 'UDP'],
    latency: 11,
    encrypted: false,
    bandwidth: '120 Mbps (sim)',
  },
  {
    id: 'link-auth-vault',
    from: 'AUTH-CORE',
    to: 'DATA-VAULT',
    protocol: 'TCP',
    mix: ['TCP', 'TLS'],
    latency: 5,
    encrypted: true,
    bandwidth: '400 Mbps (sim)',
  },
  {
    id: 'link-auth-log',
    from: 'AUTH-CORE',
    to: 'LOG-SINK',
    protocol: 'TLS',
    mix: ['TLS', 'TCP', 'DNS'],
    latency: 5,
    encrypted: true,
    bandwidth: '320 Mbps (sim)',
  },
  {
    id: 'link-vault-log',
    from: 'DATA-VAULT',
    to: 'LOG-SINK',
    protocol: 'UDP',
    mix: ['UDP', 'TLS', 'DNS'],
    latency: 6,
    encrypted: true,
    bandwidth: '280 Mbps (sim)',
  },
  {
    id: 'link-honeypot-log',
    from: 'HONEYPOT-02',
    to: 'LOG-SINK',
    protocol: 'UDP',
    mix: ['UDP', 'DNS', 'TCP'],
    latency: 9,
    encrypted: false,
    bandwidth: '80 Mbps (sim)',
  },
]

function jitter(base: number, spread: number) {
  return Math.max(0, Math.round(base * (1 + (Math.random() * 2 - 1) * spread)))
}

export function createBaselineNodes(): SandboxNode[] {
  return NODE_SEEDS.map((seed) => ({
    ...seed,
    services: seed.services.map((service) => ({ ...service })),
    hardening: [...seed.hardening],
    status: 'healthy',
    latency: jitter(seed.baseLatency, 0.18),
    cpu: jitter(seed.baseCpu, 0.12),
    mem: jitter(seed.baseMem, 0.08),
    trafficRate: jitter(seed.baseTraffic, 0.2),
    incident: null,
  }))
}

export function createBaselineEdges(): SandboxEdge[] {
  return SANDBOX_EDGES.map((edge) => ({ ...edge, mix: [...edge.mix] }))
}

type SeedEventInput = {
  level: EventLevel
  nodeId: string | null
  tag: EventTag
  message: string
  detail?: string
  secondsAgo: number
}

export function createSeedEvents(baseTime: number): {
  events: SandboxEvent[]
  nextSeq: number
} {
  const seedInputs: SeedEventInput[] = [
    {
      level: 'warn',
      nodeId: 'AUTH-CORE',
      tag: 'TELEMETRY',
      message: 'Token refresh latency above baseline',
      detail: 'Synthetic identity telemetry drifted 18% above the seeded baseline window.',
      secondsAgo: 42,
    },
    {
      level: 'info',
      nodeId: 'DATA-VAULT',
      tag: 'BACKUP',
      message: 'Encrypted backup snapshot verified',
      detail: 'A fictional backup digest matched the seeded manifest.',
      secondsAgo: 96,
    },
    {
      level: 'info',
      nodeId: 'FIREWALL-EDGE',
      tag: 'POLICY',
      message: 'Edge policy set loaded (fictional ruleset v4.2)',
      detail: 'The simulated firewall applied a baseline ruleset profile.',
      secondsAgo: 164,
    },
    {
      level: 'info',
      nodeId: 'LOG-SINK',
      tag: 'SYSTEM',
      message: 'Telemetry pipeline heartbeat verified',
      detail: 'Synthetic log collection is reachable from all fictional nodes.',
      secondsAgo: 236,
    },
  ]

  // Newest first in the ring buffer.
  const events: SandboxEvent[] = seedInputs.map((input, index) => ({
    id: `EVT-${String(index + 1).padStart(4, '0')}`,
    ts: baseTime - input.secondsAgo * 1000,
    level: input.level,
    nodeId: input.nodeId,
    tag: input.tag,
    message: input.message,
    detail: input.detail,
  }))

  return { events, nextSeq: events.length + 1 }
}

type SeedPacketInput = {
  src: string
  dst: string
  protocol: SandboxPacket['protocol']
  severity: SandboxPacket['severity']
  anomaly?: string | null
  anomalyDetail?: string | null
  explainer: string
  dstPort: number
  secondsAgo: number
  flags: string
  size: number
}

const SEED_PACKETS: SeedPacketInput[] = [
  {
    src: 'GATEWAY-01',
    dst: 'FIREWALL-EDGE',
    protocol: 'TLS',
    severity: 'normal',
    explainer:
      'A TLS session renegotiation between the edge gateway and the policy layer matches the seeded traffic profile.',
    dstPort: 8443,
    secondsAgo: 2,
    flags: 'PSH,ACK',
    size: 512,
  },
  {
    src: 'FIREWALL-EDGE',
    dst: 'DATA-VAULT',
    protocol: 'TLS',
    severity: 'normal',
    explainer:
      'Encrypted vault API traffic on port 443 is expected from the policy layer and matches the seed baseline.',
    dstPort: 443,
    secondsAgo: 5,
    flags: 'PSH,ACK',
    size: 1024,
  },
  {
    src: 'AUTH-CORE',
    dst: 'LOG-SINK',
    protocol: 'TLS',
    severity: 'normal',
    explainer:
      'Audit events are shipped from the identity service to the telemetry collector over an encrypted log-ingest session.',
    dstPort: 6514,
    secondsAgo: 7,
    flags: 'ACK',
    size: 384,
  },
  {
    src: 'DATA-VAULT',
    dst: 'LOG-SINK',
    protocol: 'UDP',
    severity: 'normal',
    explainer:
      'A UDP telemetry datagram to the collector is routine for the vault service and matches expected sizing.',
    dstPort: 514,
    secondsAgo: 9,
    flags: '—',
    size: 256,
  },
  {
    src: 'FIREWALL-EDGE',
    dst: 'AUTH-CORE',
    protocol: 'HTTP-SIM',
    severity: 'unusual',
    anomaly: 'Retry burst above baseline',
    anomalyDetail:
      'Three identical policy checks arrived within a 400 ms window. In a real network this could be a retry loop or misconfigured client; here it is a seeded anomaly for practice.',
    explainer:
      'The destination and port are expected, but the request cadence is higher than the seeded baseline.',
    dstPort: 443,
    secondsAgo: 12,
    flags: 'SYN,ACK',
    size: 148,
  },
  {
    src: 'GATEWAY-01',
    dst: 'AUTH-CORE',
    protocol: 'DNS',
    severity: 'normal',
    explainer:
      'A short DNS query for the fictional identity service hostname fits the predictable resolution pattern.',
    dstPort: 636,
    secondsAgo: 15,
    flags: '—',
    size: 92,
  },
  {
    src: 'HONEYPOT-02',
    dst: 'LOG-SINK',
    protocol: 'UDP',
    severity: 'normal',
    explainer:
      'The decoy environment reports a small synthetic telemetry beacon to the collector.',
    dstPort: 514,
    secondsAgo: 18,
    flags: '—',
    size: 128,
  },
  {
    src: 'FIREWALL-EDGE',
    dst: 'HONEYPOT-02',
    protocol: 'HTTP-SIM',
    severity: 'unusual',
    anomaly: 'Decoy handshake probe',
    anomalyDetail:
      'The decoy received an unencrypted handshake that does not match normal seeded behaviour. It is expected to attract probes, so this is informational unless it accelerates.',
    explainer:
      'Traffic toward the decoy environment is expected by design; only the handshake shape is unusual.',
    dstPort: 80,
    secondsAgo: 21,
    flags: 'SYN',
    size: 74,
  },
]

function ipFor(nodeId: string) {
  return NODE_SEEDS.find((seed) => seed.id === nodeId)?.ip ?? '10.24.0.99'
}

const SRC_PORTS = [51244, 52810, 53992, 54821, 56003, 57128, 48216, 60114]

export function createSeedPackets(baseTime: number): {
  packets: SandboxPacket[]
  nextSeq: number
} {
  const packets: SandboxPacket[] = SEED_PACKETS.map((input, index) => ({
    id: `PKT-${String(SEED_PACKETS.length - index).padStart(5, '0')}`,
    ts: baseTime - input.secondsAgo * 1000,
    src: input.src,
    dst: input.dst,
    srcIp: ipFor(input.src),
    dstIp: ipFor(input.dst),
    srcPort: SRC_PORTS[index % SRC_PORTS.length],
    dstPort: input.dstPort,
    protocol: input.protocol,
    size: input.size,
    flags: input.flags,
    severity: input.severity,
    anomaly: input.anomaly ?? null,
    anomalyDetail: input.anomalyDetail ?? null,
    explainer: input.explainer,
    blocked: false,
    investigated: false,
  }))

  return { packets, nextSeq: packets.length + 1 }
}

export function createEmptySignals(): Signals {
  return {
    views: [],
    inspectedNodes: [],
    ranCommands: [],
    incidents: [],
    investigatedPackets: 0,
    investigatedAlert: false,
    correlatedEvents: [],
    isolatedNodes: [],
    isolatedDegraded: false,
    tracedNodes: [],
    healthChecks: [],
    decodedPayload: false,
    decryptedCaesar: false,
    hashedTarget: false,
  }
}

export function createInitialProgress(): ProgressState {
  return {
    scenarios: [
      {
        id: 'mission-01',
        status: 'active',
        completedObjectives: [],
        hintsUnlocked: [],
        score: 0,
      },
      {
        id: 'mission-02',
        status: 'locked',
        completedObjectives: [],
        hintsUnlocked: [],
        score: 0,
      },
      {
        id: 'mission-03',
        status: 'locked',
        completedObjectives: [],
        hintsUnlocked: [],
        score: 0,
      },
      {
        id: 'mission-04',
        status: 'locked',
        completedObjectives: [],
        hintsUnlocked: [],
        score: 0,
      },
    ],
    xp: 0,
    badges: [],
  }
}

/** Resolve a user-typed node reference (id, alias, or index) to a canonical node id. */
export function resolveNodeId(
  nodes: Pick<SandboxNode, 'id' | 'alias'>[],
  input: string | undefined | null,
): string | null {
  if (!input) return null
  const needle = input.trim().toUpperCase()
  if (!needle) return null

  const direct = nodes.find((node) => node.id === needle || node.alias.toUpperCase() === needle)
  if (direct) return direct.id

  const indexMatch = /^(?:NODE-?)?0?([1-9])$/.exec(needle)
  if (indexMatch) {
    const index = Number(indexMatch[1]) - 1
    if (nodes[index]) return nodes[index].id
  }

  return null
}
