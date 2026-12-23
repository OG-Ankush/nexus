import type {
  EventLevel,
  EventTag,
  PacketSeverity,
  Protocol,
  SandboxEdge,
  SandboxEvent,
  SandboxNode,
  SandboxPacket,
} from './types'
import { clamp } from './format'

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1))
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]

const SRC_PORTS = [48216, 51244, 52306, 52810, 53992, 54821, 56003, 57128, 58442, 60114, 61490, 62805]

const NORMAL_EXPLAINERS: Record<Protocol, string> = {
  TCP: 'A TCP segment between seeded services matches the expected port pairing and window size for this synthetic flow.',
  UDP: 'A short UDP datagram is typical for simulated telemetry and stays within the seeded size envelope.',
  TLS: 'The TLS record uses a simulated certificate chain and matches the expected encrypted session pattern.',
  DNS: 'A compact DNS lookup for a fictional hostname fits the predictable resolution cadence.',
  'HTTP-SIM': 'A simulated HTTP exchange to a documented fictional service matches the baseline request shape.',
}

const ANOMALY_LIBRARY = [
  {
    label: 'Retry burst above baseline',
    detail:
      'Several near-identical requests arrived inside a short simulated window. In a real network an analyst would look for a retry loop, a misbehaving client, or a configuration push.',
  },
  {
    label: 'Malformed header length (mock)',
    detail:
      'The synthetic header length field is larger than the payload. It is harmless here and exists so you can practice spotting malformed framing.',
  },
  {
    label: 'Unexpected port pairing',
    detail:
      'The destination port is open in the simulation, but this pairing rarely appears in the seeded baseline. An analyst would compare it with recent fictional change records.',
  },
  {
    label: 'Session renegotiation storm',
    detail:
      'The simulated TLS session renegotiated more often than usual. Defenders would inspect certificate validity and recent cryptography policy changes.',
  },
  {
    label: 'Payload size outlier',
    detail:
      'The synthetic packet is noticeably larger than the baseline for this protocol. An analyst would sample similar flows to rule out bulk transfer or misconfiguration.',
  },
]

const FLAGS_BY_PROTOCOL: Record<Protocol, string[]> = {
  TCP: ['SYN', 'ACK', 'PSH,ACK', 'FIN,ACK', 'SYN,ACK'],
  UDP: ['—'],
  TLS: ['PSH,ACK', 'ACK', 'Application Data'],
  DNS: ['—'],
  'HTTP-SIM': ['GET', 'POST', 'ACK', 'HEAD'],
}

export type GeneratedEventRequest = {
  level: EventLevel
  nodeId: string | null
  tag: EventTag
  message: string
  detail?: string
}

export type GeneratedPacketResult = {
  packet: SandboxPacket
  eventRequest?: GeneratedEventRequest
}

function packetSize(protocol: Protocol, unusual: boolean) {
  const huge = unusual && Math.random() < 0.25
  switch (protocol) {
    case 'UDP':
    case 'DNS':
      return huge ? randInt(520, 900) : randInt(64, 256)
    case 'HTTP-SIM':
      return huge ? randInt(1100, 1480) : randInt(160, 980)
    default:
      return huge ? randInt(1300, 1480) : randInt(256, 1280)
  }
}

function nodeById(nodes: SandboxNode[], id: string) {
  return nodes.find((node) => node.id === id)
}

export function jitterNode(node: SandboxNode): SandboxNode {
  switch (node.status) {
    case 'quarantined':
      return {
        ...node,
        latency: 0,
        cpu: randInt(6, 12),
        mem: randInt(14, 24),
        trafficRate: 0,
      }
    case 'offline':
      return { ...node, latency: 0, cpu: 0, mem: 0, trafficRate: 0 }
    case 'degraded':
      return {
        ...node,
        latency: Math.round(node.baseLatency * 2.2 * rand(0.85, 1.2)),
        cpu: clamp(Math.round(rand(78, 96)), 0, 100),
        mem: clamp(Math.round(node.baseMem + rand(14, 26)), 0, 100),
        trafficRate: Math.round(node.baseTraffic * 2.3 * rand(0.8, 1.3)),
      }
    default:
      return {
        ...node,
        latency: Math.max(1, Math.round(node.baseLatency * rand(0.82, 1.18))),
        cpu: clamp(Math.round(node.baseCpu + rand(-6, 6)), 0, 100),
        mem: clamp(Math.round(node.baseMem + rand(-4, 4)), 0, 100),
        trafficRate: Math.max(1, Math.round(node.baseTraffic * rand(0.76, 1.28))),
      }
  }
}

export function buildBlockedPacket(
  nodes: SandboxNode[],
  edges: SandboxEdge[],
  seq: number,
  now: number,
  quarantined: SandboxNode,
): GeneratedPacketResult | null {
  const neighborEdge = edges.find(
    (edge) => edge.from === quarantined.id || edge.to === quarantined.id,
  )
  if (!neighborEdge) return null
  const neighborId = neighborEdge.from === quarantined.id ? neighborEdge.to : neighborEdge.from
  const neighbor = nodeById(nodes, neighborId)
  if (!neighbor) return null

  const service = quarantined.services[0]
  const protocol = neighborEdge.protocol

  return {
    packet: {
      id: `PKT-${String(seq).padStart(5, '0')}`,
      ts: now,
      src: neighbor.id,
      dst: quarantined.id,
      srcIp: neighbor.ip,
      dstIp: quarantined.ip,
      srcPort: pick(SRC_PORTS),
      dstPort: service?.port ?? 443,
      protocol,
      size: randInt(84, 620),
      flags: pick(FLAGS_BY_PROTOCOL[protocol]),
      severity: 'alert',
      anomaly: 'Blocked at quarantine boundary',
      anomalyDetail: `Traffic toward ${quarantined.id} was paused at the quarantine boundary. The packet stays in the synthetic capture so you can confirm containment is enforced.`,
      explainer: `Ordinarily a ${protocol} flow from ${neighbor.id} to ${quarantined.id} would be expected. It is blocked while the node is quarantined.`,
      blocked: true,
      investigated: false,
    },
  }
}

export function generateLivePacket(
  nodes: SandboxNode[],
  edges: SandboxEdge[],
  seq: number,
  now: number,
): GeneratedPacketResult | null {
  const quarantined = nodes.filter((node) => node.status === 'quarantined')
  if (quarantined.length > 0 && Math.random() < 0.22) {
    const blocked = buildBlockedPacket(nodes, edges, seq, now, pick(quarantined))
    if (blocked) return blocked
  }

  const usableNodeIds = new Set(
    nodes.filter((node) => node.status === 'healthy' || node.status === 'degraded').map((node) => node.id),
  )
  const activeEdges = edges.filter(
    (edge) => usableNodeIds.has(edge.from) && usableNodeIds.has(edge.to),
  )
  if (activeEdges.length === 0) return null

  const edge = pick(activeEdges)
  const reversed = Math.random() < 0.12
  const srcId = reversed ? edge.to : edge.from
  const dstId = reversed ? edge.from : edge.to
  const src = nodeById(nodes, srcId)
  const dst = nodeById(nodes, dstId)
  if (!src || !dst) return null

  const protocol = pick(edge.mix.length > 0 ? edge.mix : [edge.protocol]) as Protocol
  const endsDegraded = src.status === 'degraded' || dst.status === 'degraded'

  const roll = Math.random()
  let severity: PacketSeverity = 'normal'
  if (endsDegraded) {
    if (roll < 0.1) severity = 'alert'
    else if (roll < 0.36) severity = 'unusual'
  } else if (roll < 0.015) {
    severity = 'alert'
  } else if (roll < 0.095) {
    severity = 'unusual'
  }

  const anomaly = severity === 'normal' ? null : pick(ANOMALY_LIBRARY)
  const service = dst.services.length > 0 ? pick(dst.services) : null
  const packetId = `PKT-${String(seq).padStart(5, '0')}`
  const baseExplainer = NORMAL_EXPLAINERS[protocol]

  const packet: SandboxPacket = {
    id: packetId,
    ts: now,
    src: src.id,
    dst: dst.id,
    srcIp: src.ip,
    dstIp: dst.ip,
    srcPort: pick(SRC_PORTS),
    dstPort: service?.port ?? randInt(1024, 9999),
    protocol,
    size: packetSize(protocol, severity !== 'normal'),
    flags: pick(FLAGS_BY_PROTOCOL[protocol]),
    severity,
    anomaly: anomaly?.label ?? null,
    anomalyDetail: anomaly?.detail ?? null,
    explainer:
      severity === 'normal'
        ? baseExplainer
        : `The ${protocol} flow from ${src.id} to ${dst.id} on port ${service?.port ?? 'ephemeral'} is an expected path, which is why the anomaly is subtle.`,
    blocked: false,
    investigated: false,
  }

  if (severity === 'alert') {
    return {
      packet,
      eventRequest: {
        level: 'crit',
        nodeId: dst.id,
        tag: 'ALERT',
        message: `Anomaly flagged: ${anomaly?.label ?? 'Synthetic anomaly'} (${packetId})`,
        detail: anomaly?.detail,
      },
    }
  }

  return { packet }
}

export type RouteHop = {
  nodeId: string
  ip: string
  link: string | null
  protocols: string[]
  encrypted: boolean
  rtt: number
  blocked?: boolean
}

export type RouteResult = {
  hops: RouteHop[]
  reachable: boolean
  blockedAt: string | null
  totalLatency: number
}

type Adjacent = { edge: SandboxEdge; next: string }

export function findRoute(
  nodes: SandboxNode[],
  edges: SandboxEdge[],
  fromId: string,
  toId: string,
): RouteResult | null {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]))
  if (!nodeMap.has(fromId) || !nodeMap.has(toId)) return null

  const usable = (id: string) => {
    const node = nodeMap.get(id)
    return !!node && node.status !== 'quarantined' && node.status !== 'offline'
  }

  if (fromId === toId) {
    const node = nodeMap.get(fromId)!
    const blocked = !usable(fromId)
    return {
      hops: [
        {
          nodeId: node.id,
          ip: node.ip,
          link: null,
          protocols: [],
          encrypted: false,
          rtt: 0,
          blocked,
        },
      ],
      reachable: !blocked,
      blockedAt: blocked ? fromId : null,
      totalLatency: 0,
    }
  }

  if (!usable(fromId)) {
    const node = nodeMap.get(fromId)!
    return {
      hops: [
        {
          nodeId: node.id,
          ip: node.ip,
          link: null,
          protocols: [],
          encrypted: false,
          rtt: 0,
          blocked: true,
        },
      ],
      reachable: false,
      blockedAt: fromId,
      totalLatency: 0,
    }
  }

  const adjacency = new Map<string, Adjacent[]>()
  for (const edge of edges) {
    if (!adjacency.has(edge.from)) adjacency.set(edge.from, [])
    if (!adjacency.has(edge.to)) adjacency.set(edge.to, [])
    adjacency.get(edge.from)!.push({ edge, next: edge.to })
    adjacency.get(edge.to)!.push({ edge, next: edge.from })
  }

  const parents = new Map<string, { prev: string; edge: SandboxEdge }>()
  const queue: string[] = [fromId]
  const visited = new Set<string>([fromId])
  while (queue.length > 0) {
    const current = queue.shift()!
    if (current === toId && usable(toId)) break
    for (const link of adjacency.get(current) ?? []) {
      if (visited.has(link.next) || !usable(link.next)) continue
      visited.add(link.next)
      parents.set(link.next, { prev: current, edge: link.edge })
      queue.push(link.next)
    }
  }

  const reconstruct = (endId: string): { nodeId: string; edge: SandboxEdge | null }[] => {
    const chain: { nodeId: string; edge: SandboxEdge | null }[] = []
    let cursor: string | undefined = endId
    while (cursor) {
      const parent = parents.get(cursor)
      if (!parent) {
        chain.push({ nodeId: cursor, edge: null })
        break
      }
      chain.push({ nodeId: cursor, edge: parent.edge })
      cursor = parent.prev
    }
    return chain.reverse()
  }

  const buildResult = (
    chain: { nodeId: string; edge: SandboxEdge | null }[],
    blockedAt: string | null,
  ): RouteResult => {
    let totalLatency = 0
    const hops: RouteHop[] = chain.map((step, index) => {
      const node = nodeMap.get(step.nodeId)!
      if (index === 0 || !step.edge) {
        return {
          nodeId: node.id,
          ip: node.ip,
          link: null,
          protocols: [],
          encrypted: false,
          rtt: 0,
        }
      }
      const rtt = step.nodeId === blockedAt ? 0 : step.edge.latency + Math.round(node.latency / 4)
      totalLatency += rtt
      return {
        nodeId: node.id,
        ip: node.ip,
        link: `${step.edge.from}→${step.edge.to}`,
        protocols: step.edge.mix,
        encrypted: step.edge.encrypted,
        rtt,
        blocked: step.nodeId === blockedAt,
      }
    })
    return { hops, reachable: blockedAt === null, blockedAt, totalLatency }
  }

  if (usable(toId)) {
    if (toId === fromId) {
      return buildResult([{ nodeId: fromId, edge: null }], null)
    }
    if (parents.has(toId)) return buildResult(reconstruct(toId), null)
  }

  // Destination is quarantined or unreachable: route to the nearest accessible neighbour.
  if (!usable(toId)) {
    const neighbours = (adjacency.get(toId) ?? [])
      .map((link) => link.next)
      .filter((id) => usable(id) && (id === fromId || parents.has(id)))
    if (neighbours.length > 0) {
      let best = neighbours[0]
      let bestDepth = pathDepth(best, parents)
      for (const candidate of neighbours.slice(1)) {
        const depth = pathDepth(candidate, parents)
        if (depth < bestDepth) {
          best = candidate
          bestDepth = depth
        }
      }
      const chain = reconstruct(best)
      const edgeBetween = (adjacency.get(best) ?? []).find((link) => link.next === toId)?.edge
      if (edgeBetween) {
        chain.push({ nodeId: toId, edge: edgeBetween })
      } else {
        chain.push({ nodeId: toId, edge: null })
      }
      return buildResult(chain, toId)
    }
  }

  return null
}

function pathDepth(start: string, parents: Map<string, { prev: string; edge: SandboxEdge }>): number {
  let depth = 0
  let cursor: string | undefined = start
  while (cursor && parents.has(cursor)) {
    depth += 1
    cursor = parents.get(cursor)!.prev
  }
  return depth
}

export type EventExplanation = {
  summary: string
  why: string
  steps: string[]
  actions: string[]
}

export function explainEvent(event: SandboxEvent): EventExplanation {
  switch (event.tag) {
    case 'ALERT':
      return {
        summary: 'A synthetic packet pattern matched a seeded anomaly signature.',
        why: event.detail || 'The synthetic telemetry deviated from the seeded baseline for this node.',
        steps: [
          'Open Labs → Packet Analyzer and locate the packet named in this event.',
          'Read the educational explainer to separate expected paths from the anomaly flag.',
          'Check the node inspector for recent telemetry drift and injected incidents.',
          'Flag the packet as investigated, then record your reasoning.',
        ],
        actions: [
          'Raise visibility on the affected node and confirm whether the incident is still active.',
          'If a node is degraded, isolate it at the quarantine boundary to stop synthetic traffic.',
          'Compare the anomaly with the fictional change windows before restoring service.',
        ],
      }
    case 'INCIDENT':
      return {
        summary: 'A practice incident was injected into the sandbox on purpose.',
        why: event.detail || 'The simulation degraded a node so you can practise a defensive response.',
        steps: [
          'Open the Network Map and inspect the degraded node mentioned above.',
          'Review its recent alerts and the simulated traffic rate.',
          'Decide whether to isolate the node or run a health check first.',
        ],
        actions: [
          'Isolate the degraded node at the quarantine boundary.',
          'Confirm rerouting with `trace <node-id>` in the Terminal.',
          'Restore the node only after verifying the incident is resolved.',
        ],
      }
    case 'QUARANTINE':
      return {
        summary: 'The node was isolated at a synthetic quarantine boundary.',
        why: event.detail || 'Quarantine pauses that node’s simulated traffic while keeping it inspectable.',
        steps: [
          'Confirm the node badge reads Quarantined in the Network Map.',
          'Open Labs → Packet Analyzer to see blocked packets attempting to reach it.',
          'Run `trace <node-id>` in the Terminal to confirm the blocked boundary.',
        ],
        actions: [
          'Keep the node isolated until the triggering incident is understood.',
          'Review the node for mock services that do not belong in the baseline.',
          'Use Restore when you are ready to return it to simulated service.',
        ],
      }
    case 'RESTORE':
      return {
        summary: 'The node was returned to simulated service with baseline telemetry.',
        why: event.detail || 'Restore clears the synthetic incident and resumes normal telemetry.',
        steps: [
          'Verify the node status is Healthy again in the Network Map.',
          'Compare its latency, CPU, and memory with the seeded baseline.',
          'Watch the Packet Analyzer for any recurring anomaly.',
        ],
        actions: [
          'Re-run `status` in the Terminal to confirm a clean topology.',
          'Document what containment step resolved the incident.',
        ],
      }
    case 'HEALTHCHECK':
      return {
        summary: 'A simulated health check evaluated the node’s fictional services.',
        why: event.detail || 'Health checks aggregate synthetic service liveness and latency signals.',
        steps: [
          'Compare the health result with the node’s status badge.',
          'If degraded, inspect the most recent alerts on that node.',
          'If quarantined, expect containment to pause traffic by design.',
        ],
        actions: [
          'Use health checks before and after containment to verify recovery.',
          'Investigate any service that reports degraded twice in a row.',
        ],
      }
    case 'TRIAGE':
      return {
        summary: 'A synthetic packet was flagged as investigated by the operator.',
        why: event.detail || 'Flagging packets builds a clear investigation trail for the mission.',
        steps: [
          'Re-open the packet in the analyzer to review its header summary.',
          'Confirm whether the anomaly was expected for the current incident.',
        ],
        actions: ['If the anomaly links to a node, decide whether containment is warranted.'],
      }
    case 'COMMAND':
      return {
        summary: 'A fictional sandbox command was executed in the terminal.',
        why: event.detail || 'The shell records commands to build a synthetic audit trail.',
        steps: [
          'Use `history` in the Terminal to review recent commands.',
          'Compare the command with the resulting node state in the Network Map.',
        ],
        actions: ['Prefer read-only inspection commands before isolating a node.'],
      }
    case 'POLICY':
      return {
        summary: 'The fictional edge policy set was loaded or updated.',
        why: event.detail || 'Policy events describe the simulated firewall ruleset state.',
        steps: ['Open the FIREWALL-EDGE inspector to review its simulated services.'],
        actions: ['Review ruleset diffs before making containment decisions.'],
      }
    case 'BACKUP':
      return {
        summary: 'A synthetic encrypted backup verified successfully.',
        why: event.detail || 'Backup events confirm the seeded integrity manifest still matches.',
        steps: ['Open the DATA-VAULT inspector to confirm its telemetry is healthy.'],
        actions: ['Re-verify digests after any simulated incident touching the vault.'],
      }
    case 'TELEMETRY':
      return {
        summary: 'Synthetic telemetry moved outside the seeded baseline window.',
        why: event.detail || 'Telemetry events highlight drift in fictional latency, load, or traffic rate.',
        steps: [
          'Compare the node’s current latency and CPU with its baseline.',
          'Check whether the value settles on its own or continues to climb.',
        ],
        actions: ['If the node is degraded, inspect recent alerts before isolating it.'],
      }
    default:
      return {
        summary: 'A baseline system event was recorded in the fictional sandbox.',
        why: event.detail || 'System events describe normal sandbox operation.',
        steps: ['Skim recent events with `logs --tail 10` in the Terminal.'],
        actions: ['No action needed unless the event level is warn or crit.'],
      }
  }
}
