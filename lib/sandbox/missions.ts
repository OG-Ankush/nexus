import type { LabTab, ProgressState, ScenarioState, Signals, View } from './types'

export const OBJECTIVE_XP = 40
export const MISSION_XP = 120
export const MAX_XP = 960

export const MISSION4_PHRASE = 'novus-beacon-verified'
export const MISSION4_DECODED = 'NEXUS INTERCEPT: novus-beacon-verified'
export const MISSION4_BASE64 = 'TkVYVVMgSU5URVJDRVBUOiBub3Z1cy1iZWFjb24tdmVyaWZpZWQ='
export const MISSION4_SHIFT = 7
export const MISSION4_CIPHER = 'uvcbz-ilhjvu-clypmplk'
export const MISSION4_SHA256 = '42fce7f924e61198c957d5541ad4a67e6b91930bd5357ff732e89964d3cf481c'

export type ObjectiveDef = {
  id: string
  label: string
  hint: string
  check: (signals: Signals) => boolean
}

export type MissionCue = {
  label: string
  view: View
  labTab?: LabTab
}

export type MissionDef = {
  id: string
  number: string
  codename: string
  title: string
  brief: string
  badge: string
  cues: MissionCue[]
  objectives: ObjectiveDef[]
}

export const MISSIONS: MissionDef[] = [
  {
    id: 'mission-01',
    number: '01',
    codename: 'FIRST CONTACT',
    title: 'First Contact',
    brief: 'Discover the fictional topology, inspect the perimeter gateway, and verify baseline health.',
    badge: 'FIRST CONTACT',
    cues: [
      { label: 'Network Map', view: 'Network Map' },
      { label: 'Terminal', view: 'Terminal' },
    ],
    objectives: [
      {
        id: 'm1-map',
        label: 'Open the Network Map',
        hint: 'Use the top navigation, the quick palette (Ctrl/Cmd+K), or press g then n.',
        check: (signals) => signals.views.includes('Network Map'),
      },
      {
        id: 'm1-inspect',
        label: 'Inspect GATEWAY-01',
        hint: 'Select GATEWAY-01 on the topology map to open its inspector panel.',
        check: (signals) => signals.inspectedNodes.includes('GATEWAY-01'),
      },
      {
        id: 'm1-status',
        label: 'Verify sandbox health in the Terminal',
        hint: 'Open the Terminal and run `status` (or `nodes`, or run a health check on GATEWAY-01).',
        check: (signals) =>
          signals.ranCommands.includes('status') ||
          signals.ranCommands.includes('nodes') ||
          signals.healthChecks.includes('GATEWAY-01'),
      },
    ],
  },
  {
    id: 'mission-02',
    number: '02',
    codename: 'ANOMALY TRIAGE',
    title: 'Anomaly Triage',
    brief: 'Create a synthetic incident, triage an alert packet, and correlate the event in the Terminal.',
    badge: 'TRIAGE ANALYST',
    cues: [
      { label: 'Network Map', view: 'Network Map' },
      { label: 'Packet Analyzer', view: 'Labs', labTab: 'packets' },
      { label: 'Terminal', view: 'Terminal' },
    ],
    objectives: [
      {
        id: 'm2-inject',
        label: 'Inject a mock incident',
        hint: 'In Network Map, pick an item under Simulate Event and press Inject.',
        check: (signals) => signals.incidents.length > 0,
      },
      {
        id: 'm2-investigate',
        label: 'Flag an alert packet as investigated',
        hint: 'Open Labs → Packet Analyzer, select a packet marked Alert, then choose Flag as Investigated.',
        check: (signals) => signals.investigatedAlert,
      },
      {
        id: 'm2-correlate',
        label: 'Correlate the alert in the Terminal',
        hint: 'Use Correlate in Terminal from the packet drawer, or run `analyze <event-id>` in the Terminal.',
        check: (signals) => signals.correlatedEvents.length > 0,
      },
    ],
  },
  {
    id: 'mission-03',
    number: '03',
    codename: 'CONTAINMENT DRILL',
    title: 'Containment Drill',
    brief: 'Isolate a degraded node in the Network Map, then confirm traffic rerouting with a route trace.',
    badge: 'CONTAINMENT LEAD',
    cues: [
      { label: 'Network Map', view: 'Network Map' },
      { label: 'Terminal', view: 'Terminal' },
    ],
    objectives: [
      {
        id: 'm3-degrade',
        label: 'Identify a degraded node',
        hint: 'Inject Traffic Spike, Mock Auth Retry Loop, or Stale Cert Warning to degrade a node.',
        check: (signals) =>
          signals.incidents.some(
            (id) => id === 'traffic-spike' || id === 'auth-loop' || id === 'stale-cert',
          ),
      },
      {
        id: 'm3-isolate',
        label: 'Isolate the degraded node',
        hint: 'Open the degraded node on the map and choose Isolate, or run `isolate <node-id>` in the Terminal.',
        check: (signals) => signals.isolatedDegraded,
      },
      {
        id: 'm3-verify',
        label: 'Confirm rerouting with a route trace',
        hint: 'Run `trace <node-id>` for the isolated node in the Terminal to see the quarantine boundary.',
        check: (signals) => signals.tracedNodes.some((id) => signals.isolatedNodes.includes(id)),
      },
    ],
  },
  {
    id: 'mission-04',
    number: '04',
    codename: 'SIGNAL VERIFICATION',
    title: 'Signal Verification',
    brief: 'Decode a fictional intercept, break a classical cipher, and verify its SHA-256 checksum.',
    badge: 'SIGNAL VERIFIER',
    cues: [{ label: 'Crypto Lab', view: 'Labs', labTab: 'crypto' }],
    objectives: [
      {
        id: 'm4-base64',
        label: 'Decode the Base64 intercept',
        hint: 'Open Labs → Crypto Lab → Encoders, load the Mission 04 intercept preset, and decode it.',
        check: (signals) => signals.decodedPayload,
      },
      {
        id: 'm4-caesar',
        label: 'Decrypt the Caesar cipher text',
        hint: 'In the Cipher workbench choose Caesar, load the Mission 04 cipher, and find the right shift.',
        check: (signals) => signals.decryptedCaesar,
      },
      {
        id: 'm4-hash',
        label: 'Verify the SHA-256 checksum',
        hint: 'In Hash & Integrity, compute SHA-256 for `novus-beacon-verified` and compare against the expected digest.',
        check: (signals) => signals.hashedTarget,
      },
    ],
  },
]

export function missionById(id: string): MissionDef | undefined {
  return MISSIONS.find((mission) => mission.id === id)
}

export function currentObjectiveIndex(mission: MissionDef, scenario: ScenarioState): number {
  return Math.min(scenario.completedObjectives.length, mission.objectives.length)
}

export type ProgressSyncResult = {
  progress: ProgressState
  completedMissions: MissionDef[]
  completedObjectives: { mission: MissionDef; objective: ObjectiveDef }[]
}

/**
 * Reconciles persisted mission progress with live sandbox signals.
 * Progressive missions unlock strictly in order, and rewards are awarded once.
 */
export function syncProgress(prev: ProgressState, signals: Signals): ProgressSyncResult {
  const completedMissions: MissionDef[] = []
  const completedObjectives: { mission: MissionDef; objective: ObjectiveDef }[] = []
  let xp = prev.xp
  let badges = [...prev.badges]
  let previousStatus: ScenarioState['status'] = 'complete'

  const scenarios: ScenarioState[] = MISSIONS.map((mission, index) => {
    const existing = prev.scenarios.find((scenario) => scenario.id === mission.id) ?? {
      id: mission.id,
      status: 'locked' as const,
      completedObjectives: [],
      hintsUnlocked: [],
      score: 0,
    }

    const unlocked = index === 0 || previousStatus === 'complete'

    if (!unlocked) {
      previousStatus = 'locked'
      return {
        id: mission.id,
        status: 'locked',
        completedObjectives: [],
        hintsUnlocked: existing.hintsUnlocked,
        score: 0,
      }
    }

    const wasComplete = existing.status === 'complete'
    const existingSet = new Set(existing.completedObjectives)
    const passing = wasComplete
      ? mission.objectives.map((objective) => objective.id)
      : mission.objectives
          .filter((objective) => objective.check(signals))
          .map((objective) => objective.id)
    const merged = mission.objectives
      .map((objective) => objective.id)
      .filter((id) => existingSet.has(id) || passing.includes(id))

    mission.objectives.forEach((objective) => {
      if (merged.includes(objective.id) && !existingSet.has(objective.id)) {
        xp += OBJECTIVE_XP
        completedObjectives.push({ mission, objective })
      }
    })

    const isComplete = merged.length === mission.objectives.length
    const score = merged.length * OBJECTIVE_XP + (isComplete ? MISSION_XP : 0)

    if (isComplete && !wasComplete) {
      completedMissions.push(mission)
      xp += MISSION_XP
      if (!badges.includes(mission.badge)) {
        badges = [...badges, mission.badge]
      }
    }

    const status: ScenarioState['status'] = isComplete ? 'complete' : 'active'
    previousStatus = status

    return {
      id: mission.id,
      status,
      completedObjectives: merged,
      hintsUnlocked: existing.hintsUnlocked,
      score,
    }
  })

  return {
    progress: { scenarios, xp, badges },
    completedMissions,
    completedObjectives,
  }
}

export function isProgressShape(value: unknown): value is ProgressState {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<ProgressState>
  if (typeof candidate.xp !== 'number' || !Number.isFinite(candidate.xp)) return false
  if (!Array.isArray(candidate.badges) || !candidate.badges.every((badge) => typeof badge === 'string')) {
    return false
  }
  if (!Array.isArray(candidate.scenarios)) return false

  return candidate.scenarios.every((scenario) => {
    if (!scenario || typeof scenario !== 'object') return false
    const entry = scenario as Partial<ScenarioState>
    return (
      typeof entry.id === 'string' &&
      typeof entry.status === 'string' &&
      Array.isArray(entry.completedObjectives) &&
      Array.isArray(entry.hintsUnlocked) &&
      typeof entry.score === 'number'
    )
  })
}

export function mergePersistedProgress(stored: ProgressState): ProgressState {
  return {
    xp: Math.max(0, Math.min(MAX_XP, Math.round(stored.xp))),
    badges: stored.badges.filter((badge) => typeof badge === 'string'),
    scenarios: MISSIONS.map((mission) => {
      const match = stored.scenarios.find((scenario) => scenario.id === mission.id)
      if (!match) {
        return {
          id: mission.id,
          status: 'locked',
          completedObjectives: [],
          hintsUnlocked: [],
          score: 0,
        }
      }

      const validObjectives = mission.objectives
        .map((objective) => objective.id)
        .filter((id) => match.completedObjectives.includes(id))
      const validHints = match.hintsUnlocked.filter((hint) =>
        mission.objectives.some((objective) => objective.id === hint),
      )

      return {
        id: mission.id,
        status: match.status === 'complete' || match.status === 'active' ? match.status : 'locked',
        completedObjectives: validObjectives,
        hintsUnlocked: Array.from(new Set(validHints)),
        score: typeof match.score === 'number' ? match.score : 0,
      }
    }),
  }
}
