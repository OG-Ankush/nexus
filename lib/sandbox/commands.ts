import type { EventLevel, SandboxNode, SandboxSnapshot, Signals } from './types'
import { SANDBOX_SUBNET, resolveNodeId } from './initial'
import { explainEvent, findRoute } from './generator'
import { formatISTDateTime, formatISTTime } from './format'

export type OutputTone = 'default' | 'ok' | 'warn' | 'crit' | 'dim' | 'accent'

export type OutputLine = {
  text: string
  tone?: OutputTone
}

export type OutputBlock = {
  prompt?: string
  lines: OutputLine[]
  animate?: boolean
  animateMs?: number
}

export type CommandResult = {
  blocks: OutputBlock[]
  clear?: boolean
}

export type CommandStore = {
  getSnapshot(): SandboxSnapshot
  isolateNode(id: string, source?: 'map' | 'terminal' | 'palette'): boolean
  restoreNode(id: string, source?: 'map' | 'terminal' | 'palette'): boolean
  resetSandbox(): void
  recordSignal(patch: Partial<Signals>): void
  noteCommand(name: string, raw: string): void
  markNodeInspected(id: string): void
}

const COMMANDS = [
  'help',
  'status',
  'nodes',
  'inspect',
  'trace',
  'logs',
  'isolate',
  'restore',
  'scan-sim',
  'analyze',
  'clear',
  'history',
  'whoami',
  'date',
  'reset',
] as const

const NODE_COMMANDS = new Set(['inspect', 'trace', 'isolate', 'restore'])

const HELP_ROWS: [string, string][] = [
  ['help', 'Show this command reference'],
  ['status | nodes', 'Tabular overview of fictional sandbox nodes'],
  ['inspect <node-id>', 'Services, recent alerts, config flags, hardening tips'],
  ['trace <node-id>', 'Animated synthetic route trace from GATEWAY-01'],
  ['logs [--level info|warn|crit] [--node <id>] [--tail <n>]', 'Filter the live synthetic event log'],
  ['isolate <node-id>', 'Quarantine a node across the whole sandbox'],
  ['restore <node-id>', 'Return a quarantined or degraded node to service'],
  ['scan-sim <subnet>', 'Safe simulated discovery (10.24.0.0/16 only)'],
  ['analyze <event-id>', 'Educational breakdown of a synthetic alert'],
  ['clear', 'Clear the terminal output buffer'],
  ['history', 'Show recently executed commands'],
  ['whoami | date', 'Operator profile and live IST clock'],
  ['reset --confirm', 'Restore the sandbox baseline'],
]

function pad(value: string | number, width: number): string {
  return String(value).padEnd(width, ' ')
}

function padStart(value: string | number, width: number): string {
  return String(value).padStart(width, ' ')
}

function table(rows: string[][], gap = '  '): string {
  if (rows.length === 0) return ''
  const widths: number[] = []
  for (const row of rows) {
    row.forEach((cell, index) => {
      widths[index] = Math.max(widths[index] ?? 0, cell.length)
    })
  }
  return rows
    .map((row) =>
      row
        .map((cell, index) => (index === row.length - 1 ? cell : pad(cell, widths[index])))
        .join(gap)
        .trimEnd(),
    )
    .join('\n')
}

function wrapText(text: string, width = 96): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    if (!current) {
      current = word
    } else if ((current + ' ' + word).length <= width) {
      current += ' ' + word
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

function editDistance(a: string, b: string): number {
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array.from({ length: b.length + 1 }, () => 0),
  )
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost)
    }
  }
  return matrix[a.length][b.length]
}

function closestMatch(input: string, candidates: readonly string[]): string | null {
  const needle = input.toLowerCase()
  let best: string | null = null
  let bestDistance = Infinity
  for (const candidate of candidates) {
    const distance = editDistance(needle, candidate.toLowerCase())
    if (distance < bestDistance) {
      best = candidate
      bestDistance = distance
    }
  }
  const limit = needle.length <= 4 ? 1 : needle.length <= 7 ? 2 : 3
  return bestDistance <= limit ? best : null
}

function nodeRoster(nodes: SandboxNode[]): string {
  return nodes.map((node) => `${node.id} (${node.alias})`).join(' · ')
}

function statusTone(status: SandboxNode['status']): OutputTone {
  switch (status) {
    case 'healthy':
      return 'ok'
    case 'degraded':
      return 'warn'
    case 'quarantined':
      return 'crit'
    default:
      return 'dim'
  }
}

function levelTone(level: EventLevel): OutputTone {
  if (level === 'crit') return 'crit'
  if (level === 'warn') return 'warn'
  return 'default'
}

function usageBlock(command: string, message: string, example: string): OutputBlock {
  return {
    lines: [
      { text: message, tone: 'warn' },
      { text: `Usage: ${command}   e.g. ${example}`, tone: 'dim' },
    ],
  }
}

function missingNodeBlock(command: string, snapshot: SandboxSnapshot): OutputBlock {
  return usageBlock(
    `${command} <node-id>`,
    `Missing node reference for \`${command}\`.`,
    `${command} ${snapshot.nodes[0]?.id ?? 'GATEWAY-01'}`,
  )
}

function invalidNodeBlock(input: string, snapshot: SandboxSnapshot): OutputBlock {
  const suggestion = closestMatch(
    input,
    snapshot.nodes.flatMap((node) => [node.id, node.alias]),
  )
  const lines: OutputLine[] = [
    { text: `No fictional node matches "${input}".`, tone: 'crit' },
  ]
  if (suggestion) {
    lines.push({ text: `Did you mean ${suggestion}?`, tone: 'warn' })
  }
  lines.push({ text: `Available nodes: ${nodeRoster(snapshot.nodes)}`, tone: 'dim' })
  return { lines }
}

function helpBlock(): OutputBlock {
  const rows = HELP_ROWS.map(([usage, description]) => [usage, description])
  return {
    lines: [
      { text: 'NEXUS SANDBOX SHELL · fictional command set · no external requests', tone: 'accent' },
      { text: table(rows), tone: 'default' },
      {
        text: 'Tip: press Tab to complete commands and node IDs · Arrow Up/Down walks command history.',
        tone: 'dim',
      },
    ],
  }
}

function statusBlock(snapshot: SandboxSnapshot): OutputBlock {
  const counts = snapshot.nodes.reduce<Record<string, number>>((acc, node) => {
    acc[node.status] = (acc[node.status] ?? 0) + 1
    return acc
  }, {})
  const rows = [
    ['NODE', 'ROLE', 'STATUS', 'IP', 'LATENCY', 'LOAD', 'TRAFFIC'],
    ...snapshot.nodes.map((node) => [
      node.id,
      node.role,
      node.status,
      node.ip,
      node.status === 'healthy' || node.status === 'degraded' ? `${node.latency} ms` : '—',
      `${node.cpu}%`,
      node.status === 'quarantined' || node.status === 'offline' ? 'paused' : `${node.trafficRate} pkt/min`,
    ]),
  ]
  const formatted = table(rows).split('\n')

  return {
    lines: [
      {
        text: `SANDBOX STATUS · ${counts.healthy ?? 0} healthy · ${counts.degraded ?? 0} warning · ${counts.quarantined ?? 0} quarantined · ${counts.offline ?? 0} offline`,
        tone: 'accent',
      },
      { text: formatted[0], tone: 'dim' },
      ...snapshot.nodes.map((node, index) => ({
        text: formatted[index + 1],
        tone: statusTone(node.status),
      })),
      {
        text: `${snapshot.nodes.length} fictional nodes · subnet ${SANDBOX_SUBNET} · external access disabled`,
        tone: 'dim',
      },
    ],
  }
}

function inspectBlock(node: SandboxNode, snapshot: SandboxSnapshot): OutputBlock {
  const recent = snapshot.events.filter((event) => event.nodeId === node.id).slice(0, 3)
  const serviceRows = [
    ['PORT', 'PROTO', 'SERVICE', 'ENCRYPTION'],
    ...node.services.map((service) => [
      String(service.port),
      service.protocol,
      service.name,
      service.encryption,
    ]),
  ]
  const lines: OutputLine[] = [
    { text: `INSPECT ${node.id} · ${node.ip} · ${node.role}`, tone: 'accent' },
    {
      text: `Status: ${node.status}   Latency: ${node.status === 'quarantined' ? '—' : `${node.latency} ms`}   Load: ${node.cpu}% CPU / ${node.mem}% mem   Traffic: ${node.trafficRate} pkt/min`,
      tone: statusTone(node.status),
    },
    { text: '' },
    { text: 'Mock services (fictional):', tone: 'dim' },
    { text: table(serviceRows) },
    { text: '' },
    { text: 'Recent synthetic alerts:', tone: 'dim' },
    ...(recent.length === 0
      ? [{ text: '  no synthetic events recorded for this node yet', tone: 'dim' as OutputTone }]
      : recent.map((event) => ({
          text: `  ${event.id}  ${event.level.padEnd(4)}  ${event.tag.padEnd(11)}  ${event.message}`,
          tone: levelTone(event.level),
        }))),
    { text: '' },
    { text: 'Config flags (simulated):', tone: 'dim' },
    {
      text: `  remote-admin: ${node.id === 'HONEYPOT-02' ? 'enabled (decoy by design)' : 'disabled'} · telemetry: ${node.status === 'degraded' ? 'verbose (elevated)' : 'verbose'} · patch-ring: ${node.status === 'degraded' ? 'hold' : 'stable'} · external-egress: blocked`,
    },
    { text: '' },
    { text: 'Recommended defensive actions:', tone: 'dim' },
    ...node.hardening.map((tip) => ({ text: `  · ${tip}` })),
    {
      text: `  · Use \`isolate ${node.id}\` to pause this node if its status is warning or quarantined.`,
      tone: 'dim',
    },
  ]
  return { lines }
}

function traceBlock(target: SandboxNode, snapshot: SandboxSnapshot): OutputBlock | null {
  const route = findRoute(snapshot.nodes, snapshot.edges, 'GATEWAY-01', target.id)
  if (!route) return null

  const rows: string[][] = [
    ['HOP', 'NODE', 'IP', 'LINK', 'PROTOCOLS', 'RTT'],
    ...route.hops.map((hop, index) => [
      padStart(String(index + 1).padStart(2, '0'), 2),
      hop.nodeId,
      hop.ip,
      hop.link ?? 'ingress (source)',
      hop.link ? hop.protocols.join('/') : '—',
      hop.blocked ? 'BLOCKED' : hop.link ? `${hop.rtt} ms` : '—',
    ]),
  ]

  const formatted = table(rows).split('\n')
  const resultLine: OutputLine = route.reachable
    ? {
        text: `Result: reachable · ${route.hops.length - 1} hop${route.hops.length - 1 === 1 ? '' : 's'} · ${route.totalLatency} ms simulated RTT · synthetic route only`,
        tone: 'ok',
      }
    : route.blockedAt === target.id
      ? {
          text: `Result: blocked at quarantine boundary · ${target.id} is isolated · packets toward this node are paused. Traffic reroutes through the remaining healthy path.`,
          tone: 'crit',
        }
      : {
          text: `Result: blocked · source ${route.blockedAt ?? 'GATEWAY-01'} is quarantined · no synthetic traffic originates from an isolated node.`,
          tone: 'crit',
        }

  const lines: OutputLine[] = [
    {
      text: `TRACE ${'GATEWAY-01'} → ${target.id} · synthetic hops · fictional addressing`,
      tone: 'accent',
    },
    { text: formatted[0], tone: 'dim' },
    ...route.hops.map((hop, index) => ({
      text: formatted[index + 1],
      tone: hop.blocked ? ('crit' as OutputTone) : ('default' as OutputTone),
    })),
    resultLine,
  ]

  return { lines, animate: true, animateMs: 190 }
}

function logsBlock(args: string[], snapshot: SandboxSnapshot): OutputBlock {
  let level: EventLevel | null = null
  let nodeFilter: string | null = null
  let tail = 20

  for (let i = 0; i < args.length; i++) {
    const token = args[i]
    const lower = token.toLowerCase()
    if (lower === '--level') {
      const value = (args[++i] ?? '').toLowerCase()
      if (!['info', 'warn', 'crit'].includes(value)) {
        return {
          lines: [
            { text: `Invalid --level value "${value || ''}". Use info, warn, or crit.`, tone: 'crit' },
            { text: 'Usage: logs [--level info|warn|crit] [--node <id>] [--tail <n>]', tone: 'dim' },
          ],
        }
      }
      level = value as EventLevel
    } else if (lower === '--node') {
      const value = args[++i] ?? ''
      const resolved = resolveNodeId(snapshot.nodes, value)
      if (!resolved) return invalidNodeBlock(value || '(missing)', snapshot)
      nodeFilter = resolved
    } else if (lower === '--tail') {
      const value = Number(args[++i])
      if (!Number.isInteger(value) || value < 1 || value > 200) {
        return {
          lines: [
            { text: '--tail expects a whole number between 1 and 200.', tone: 'crit' },
            { text: 'Usage: logs [--level info|warn|crit] [--node <id>] [--tail <n>]', tone: 'dim' },
          ],
        }
      }
      tail = value
    } else {
      return {
        lines: [
          { text: `Unexpected logs argument "${token}".`, tone: 'crit' },
          { text: 'Usage: logs [--level info|warn|crit] [--node <id>] [--tail <n>]', tone: 'dim' },
        ],
      }
    }
  }

  const filtered = snapshot.events
    .filter((event) => (level ? event.level === level : true))
    .filter((event) => (nodeFilter ? event.nodeId === nodeFilter : true))
    .slice(0, tail)

  if (filtered.length === 0) {
    return {
      lines: [
        { text: 'No synthetic events match this filter.', tone: 'warn' },
        { text: 'Try `logs --tail 10` or clear the filters.', tone: 'dim' },
      ],
    }
  }

  const rows = [
    ['EVENT', 'TIME', 'LEVEL', 'NODE', 'TAG', 'MESSAGE'],
    ...filtered.map((event) => [
      event.id,
      formatISTTime(event.ts),
      event.level,
      event.nodeId ?? 'SYSTEM',
      event.tag,
      event.message.length > 82 ? `${event.message.slice(0, 79)}…` : event.message,
    ]),
  ]

  const filterBits = [
    level ? `level=${level}` : null,
    nodeFilter ? `node=${nodeFilter}` : null,
    `tail=${tail}`,
  ].filter(Boolean)

  const formatted = table(rows).split('\n')

  return {
    lines: [
      { text: `SYNTHETIC EVENT LOG · ${filtered.length} of ${snapshot.events.length} shown · ${filterBits.join(' · ')}`, tone: 'accent' },
      { text: formatted[0], tone: 'dim' },
      ...filtered.map((event, index) => ({
        text: formatted[index + 1],
        tone: levelTone(event.level),
      })),
      { text: 'Use `analyze <event-id>` for an educational breakdown of any event.', tone: 'dim' },
    ],
  }
}

function analyzeBlock(eventIdInput: string, snapshot: SandboxSnapshot, api: CommandStore): OutputBlock {
  const id = eventIdInput.toUpperCase()
  const event = snapshot.events.find((item) => item.id.toUpperCase() === id)
  if (!event) {
    return {
      lines: [
        { text: `Event ${eventIdInput} was not found in the synthetic ring buffer.`, tone: 'crit' },
        { text: 'Run `logs --tail 10` to list recent event IDs.', tone: 'dim' },
      ],
    }
  }

  api.recordSignal({ correlatedEvents: [event.id] })
  const explanation = explainEvent(event)
  const lines: OutputLine[] = [
    {
      text: `EVENT ${event.id} · ${event.level.toUpperCase()} · ${event.nodeId ?? 'SYSTEM'} · ${formatISTTime(event.ts)} IST · ${event.tag}`,
      tone: levelTone(event.level),
    },
    { text: `Message: ${event.message}` },
    { text: `What this means: ${explanation.summary}`, tone: 'dim' },
    { text: '' },
    { text: 'Why it fired:', tone: 'accent' },
    ...wrapText(explanation.why).map((line) => ({ text: `  ${line}` })),
    { text: '' },
    { text: 'How defenders investigate:', tone: 'accent' },
    ...explanation.steps.map((step, index) => ({ text: `  ${index + 1}. ${step}` })),
    { text: '' },
    { text: 'Recommended defensive actions:', tone: 'accent' },
    ...explanation.actions.map((action) => ({ text: `  · ${action}` })),
    { text: '' },
    { text: 'Educational simulation only · no real hosts, packets, or alerts were involved.', tone: 'dim' },
  ]
  return { lines }
}

function scanSimBlock(subnet: string, snapshot: SandboxSnapshot): OutputBlock {
  const normalized = subnet.trim().toLowerCase()
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(normalized)
  if (!match) {
    return usageBlock(
      'scan-sim <subnet>',
      `"${subnet}" is not a valid subnet. This is a fictional discovery exercise only.`,
      `scan-sim ${SANDBOX_SUBNET.replace('/16', '.0/16')}`,
    )
  }
  const octets = match.slice(1, 5).map(Number)
  const prefix = Number(match[5])
  if (octets.some((octet) => octet > 255) || prefix < 8 || prefix > 32) {
    return usageBlock('scan-sim <subnet>', 'Subnet values are out of range.', `scan-sim ${SANDBOX_SUBNET}`)
  }

  const inSandbox = octets[0] === 10 && octets[1] === 24
  if (!inSandbox) {
    return {
      lines: [
        { text: `scan-sim only discovers the fictional ${SANDBOX_SUBNET} segment.`, tone: 'warn' },
        { text: 'Nothing outside the seeded sandbox is ever contacted. Try `scan-sim 10.24.0.0/16`.', tone: 'dim' },
      ],
    }
  }

  const lines: OutputLine[] = [
    { text: `SIMULATED DISCOVERY · ${normalized} · seeded fictional hosts only`, tone: 'accent' },
    ...snapshot.nodes.map((node) => ({
      text: `[FOUND] ${pad(node.id, 12)} ${pad(node.ip, 12)} ${node.role}`,
      tone: 'ok' as OutputTone,
    })),
    {
      text: `Discovery complete · ${snapshot.nodes.length} fictional nodes · 0 real hosts contacted · no packets left the browser`,
      tone: 'dim',
    },
  ]
  return { lines, animate: true, animateMs: 170 }
}

function usageFor(command: string) {
  return HELP_ROWS.find(([usage]) => usage.split(' ')[0] === command)?.[0] ?? `${command}`
}

export function runSandboxCommand(
  api: CommandStore,
  rawInput: string,
  history: string[],
): CommandResult {
  const raw = rawInput.trim()
  if (!raw) return { blocks: [] }
  const tokens = raw.split(/\s+/)
  const name = tokens[0].toLowerCase()
  const args = tokens.slice(1)
  const snapshot = api.getSnapshot()

  const finish = (result: CommandResult, logName: string | null = name): CommandResult => {
    if (logName) api.noteCommand(logName, raw)
    return result
  }

  switch (name) {
    case 'help':
    case '?':
      return finish({ blocks: [helpBlock()] }, 'help')

    case 'clear':
      return { blocks: [], clear: true }

    case 'status':
    case 'nodes':
      return finish({ blocks: [statusBlock(snapshot)] }, 'status')

    case 'whoami':
      return finish({
        blocks: [
          {
            lines: [
              { text: 'analyst@nexus-sandbox', tone: 'accent' },
              { text: 'role        SOC analyst (training profile)' },
              { text: 'clearance   SANDBOX-ONLY · external access disabled' },
              { text: 'session     browser-local fiction · nothing leaves this tab', tone: 'dim' },
            ],
          },
        ],
      })

    case 'date':
      return finish({
        blocks: [
          {
            lines: [
              { text: formatISTDateTime(Date.now()), tone: 'accent' },
              { text: 'Asia/Kolkata · IST (UTC+5:30) · live local clock' },
            ],
          },
        ],
      })

    case 'history': {
      if (history.length === 0) {
        return finish({
          blocks: [{ lines: [{ text: 'No commands recorded yet. Try `help`.', tone: 'dim' }] }],
        })
      }
      const recent = history.slice(-15)
      return finish({
        blocks: [
          {
            lines: [
              { text: 'RECENT COMMANDS · ' + recent.length + ' shown', tone: 'accent' },
              ...recent.map((entry, index) => ({
                text: `  ${padStart(String(history.length - recent.length + index + 1), 3)}  ${entry}`,
              })),
            ],
          },
        ],
      })
    }

    case 'logs':
      return finish({ blocks: [logsBlock(args, snapshot)] })

    case 'scan-sim': {
      const subnet = args[0]
      if (!subnet) {
        return finish({
          blocks: [
            usageBlock('scan-sim <subnet>', 'Missing subnet for simulated discovery.', 'scan-sim 10.24.0.0/16'),
          ],
        })
      }
      return finish({ blocks: [scanSimBlock(subnet, snapshot)] })
    }

    case 'analyze': {
      const eventId = args[0]
      if (!eventId) {
        return finish({
          blocks: [
            usageBlock('analyze <event-id>', 'Missing event ID for analysis.', 'analyze EVT-0001'),
          ],
        })
      }
      return finish({ blocks: [analyzeBlock(eventId, snapshot, api)] })
    }

    case 'reset': {
      if (args[0] === '--confirm') {
        api.resetSandbox()
        return {
          blocks: [
            {
              lines: [
                { text: 'Sandbox restored to baseline.', tone: 'ok' },
                { text: 'Nodes, packets, logs, and mission progress were reset. Theme and boot preference were preserved.', tone: 'dim' },
              ],
            },
          ],
        }
      }
      return finish({
        blocks: [
          {
            lines: [
              { text: 'reset restores every fictional node, log, packet, and mission objective.', tone: 'warn' },
              { text: 'Run `reset --confirm` to proceed. Your theme and boot preference are kept.', tone: 'dim' },
            ],
          },
        ],
      })
    }

    case 'inspect':
    case 'trace':
    case 'isolate':
    case 'restore': {
      const arg = args[0]
      if (!arg) return finish({ blocks: [missingNodeBlock(name, snapshot)] })
      const resolved = resolveNodeId(snapshot.nodes, arg)
      if (!resolved) return finish({ blocks: [invalidNodeBlock(arg, snapshot)] })
      const node = snapshot.nodes.find((item) => item.id === resolved)!

      if (name === 'inspect') {
        api.markNodeInspected(node.id)
        return finish({ blocks: [inspectBlock(node, snapshot)] })
      }

      if (name === 'trace') {
        const block = traceBlock(node, snapshot)
        if (!block) {
          return finish({
            blocks: [
              {
                lines: [
                  { text: `No simulated route from GATEWAY-01 to ${node.id}.`, tone: 'crit' },
                  { text: 'The path may cross an offline or quarantined segment.', tone: 'dim' },
                ],
              },
            ],
          })
        }
        api.recordSignal({ tracedNodes: [node.id] })
        return finish({ blocks: [block] })
      }

      if (name === 'isolate') {
        if (node.status === 'quarantined') {
          return finish({
            blocks: [
              {
                lines: [
                  { text: `${node.id} is already quarantined.`, tone: 'warn' },
                  { text: `Traffic toward ${node.id} is paused. Run \`restore ${node.id}\` to return it to service.`, tone: 'dim' },
                ],
              },
            ],
          })
        }
        api.isolateNode(node.id, 'terminal')
        return finish({
          blocks: [
            {
              lines: [
                { text: `Quarantine applied to ${node.id}.`, tone: 'ok' },
                { text: `Synthetic traffic toward ${node.id} is paused at the quarantine boundary.`, tone: 'dim' },
                { text: `Next: run \`trace ${node.id}\` to confirm blocked routing, or inspect blocked packets in the Packet Analyzer.`, tone: 'dim' },
              ],
            },
          ],
        })
      }

      if (node.status === 'healthy' && !node.incident) {
        return finish({
          blocks: [
            {
              lines: [
                { text: `${node.id} is already healthy.`, tone: 'dim' },
                { text: 'No restore needed.', tone: 'dim' },
              ],
            },
          ],
        })
      }
      api.restoreNode(node.id, 'terminal')
      return finish({
        blocks: [
          {
            lines: [
              { text: `${node.id} restored to simulated service.`, tone: 'ok' },
              { text: 'Telemetry returns to the seeded baseline. Watch the Packet Analyzer for recurring anomalies.', tone: 'dim' },
            ],
          },
        ],
      })
    }

    default: {
      const suggestion = closestMatch(name, COMMANDS)
      if (suggestion) {
        return {
          blocks: [
            {
              lines: [
                { text: `Unknown command \`${name}\`. Did you mean \`${suggestion}\`?`, tone: 'crit' },
                { text: `Usage: ${usageFor(suggestion)}`, tone: 'dim' },
              ],
            },
          ],
        }
      }
      // A bare node id is a common slip; offer the inspect command directly.
      const bareNode = resolveNodeId(snapshot.nodes, name)
      if (bareNode) {
        return {
          blocks: [
            {
              lines: [
                { text: `\`${raw}\` looks like a node ID, not a command.`, tone: 'warn' },
                { text: `Did you mean \`inspect ${bareNode}\`?`, tone: 'dim' },
              ],
            },
          ],
        }
      }
      return {
        blocks: [
          {
            lines: [
              { text: `Unknown command \`${name}\`.`, tone: 'crit' },
              { text: 'Type `help` to list available commands.', tone: 'dim' },
            ],
          },
        ],
      }
    }
  }
}

/** Completion candidates for Tab autocomplete, mapped to the active command context. */
export function getCompletions(snapshot: SandboxSnapshot, input: string): string[] {
  const trimmed = input.replace(/^\s+/, '')
  if (!trimmed) return [...COMMANDS]
  const parts = trimmed.split(/\s+/)
  const command = parts[0].toLowerCase()

  if (parts.length === 1 || (parts.length === 2 && !trimmed.endsWith(' '))) {
    const needle = parts[0].toLowerCase()
    if (NODE_COMMANDS.has(needle)) {
      const fragment = parts[1]?.toUpperCase() ?? ''
      const matches = snapshot.nodes
        .flatMap((node) => [node.id, node.alias])
        .filter((candidate) => candidate.toUpperCase().startsWith(fragment))
      return matches.map((node) => `${needle} ${node}`)
    }
    const commandMatches = COMMANDS.filter((candidate) => candidate.startsWith(needle))
    if (commandMatches.length === 0 && COMMANDS.includes(needle as (typeof COMMANDS)[number])) {
      return [...COMMANDS]
    }
    return commandMatches
  }

  if (NODE_COMMANDS.has(command)) {
    const fragment = parts[1]?.toUpperCase() ?? ''
    return snapshot.nodes
      .flatMap((node) => [node.id, node.alias])
      .filter((candidate) => candidate.toUpperCase().startsWith(fragment))
      .map((candidate) => `${command} ${candidate}`)
  }

  if (command === 'logs') {
    const fragment = (parts[parts.length - 1] ?? '').toLowerCase()
    const flags = ['--level', '--node', '--tail']
    const nodeCandidates =
      parts[parts.length - 2]?.toLowerCase() === '--node'
        ? snapshot.nodes.map((node) => node.id)
        : []
    return [...flags, ...nodeCandidates].filter((candidate) =>
      candidate.toLowerCase().startsWith(fragment),
    ).map((candidate) => `${parts.slice(0, -1).join(' ')} ${candidate}`)
  }

  return []
}
