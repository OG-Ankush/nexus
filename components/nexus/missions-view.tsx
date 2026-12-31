'use client'

import CertificateModal from '@/components/CertificateModal';
import { useState } from 'react'
import {
  Award,
  Check,
  Copy,
  Crosshair,
  Lock,
  LockKeyhole,
  Network,
  Radio,
  RotateCcw,
  TerminalSquare,
} from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import { copyToClipboard } from '@/lib/sandbox/format'
import {
  MAX_XP,
  MISSION4_BASE64,
  MISSION4_CIPHER,
  MISSION4_SHA256,
  MISSIONS,
  MISSION_XP,
  OBJECTIVE_XP,
  type MissionCue,
} from '@/lib/sandbox/missions'
import type { ScenarioState } from '@/lib/sandbox/types'

const FALLBACK_SCENARIO: Omit<ScenarioState, 'id'> = {
  status: 'locked',
  completedObjectives: [],
  hintsUnlocked: [],
  score: 0,
}

function cueIcon(cue: MissionCue) {
  if (cue.view === 'Network Map') return Network
  if (cue.view === 'Terminal') return TerminalSquare
  if (cue.labTab === 'crypto') return LockKeyhole
  if (cue.labTab === 'packets') return Radio
  return Crosshair
}

export default function MissionsView() {
  const progress = useSandbox((snapshot) => snapshot.progress)
  const [confirmingReset, setConfirmingReset] = useState(false)

  const totalObjectives = MISSIONS.reduce((sum, mission) => sum + mission.objectives.length, 0)
  const completedObjectives = progress.scenarios.reduce(
    (sum, scenario) => sum + scenario.completedObjectives.length,
    0,
  )
  const completedMissions = progress.scenarios.filter(
    (scenario) => scenario.status === 'complete',
  ).length
  const percent = Math.round((completedObjectives / totalObjectives) * 100)

  const copy = async (text: string, message: string) => {
    const ok = await copyToClipboard(text)
    sandbox.toast(ok ? message : 'Copy blocked by this browser', ok ? 'success' : 'warn')
  }

  const allObjectivesComplete = totalObjectives > 0 && completedObjectives >= totalObjectives
  const totalXP = progress.xp

  return (
    <main className="workspace-main nx-view">
      <div className="workspace-breadcrumb">
        <button type="button" onClick={() => sandbox.setActiveView('Home')}>
          NEXUS / HOME
        </button>
        <span>/</span>
        MISSIONS
      </div>

      <section className="workspace-hero">
        <span className="eyebrow">
          <Crosshair size={14} /> GUIDED SCENARIOS <i /> SIMULATED
        </span>
        <h1>Choose your next exercise.</h1>
        <p>
          Four progressive fictional missions connect the Network Map, Terminal, Packet Analyzer,
          and Crypto Lab. Complete objectives in order, unlock hints when you need them, and collect
          every badge — all in your browser.
        </p>
      </section>

      <section className="nx-progress-card" aria-label="Mission progress">
        <div className="nx-progress-top">
          <div>
            <span className="eyebrow">
              <Award size={14} /> SANDBOX PROGRESS
            </span>
            <h2>
              {completedMissions} of {MISSIONS.length} missions complete
            </h2>
            <p className="nx-progress-sub">
              {completedObjectives} of {totalObjectives} objectives · {progress.xp} / {MAX_XP} XP
            </p>
          </div>
          <div className="nx-progress-xp" aria-live="polite">
            <b>{progress.xp}</b>
            <span>XP EARNED</span>
          </div>
        </div>

        <div
          className="nx-progress-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={`Mission completion ${percent}%`}
        >
          <i style={{ width: `${percent}%` }} />
        </div>

        <div className="nx-badges" aria-label="Mission badges">
          {MISSIONS.map((mission) => {
            const earned = progress.badges.includes(mission.badge)
            return (
              <span key={mission.badge} className={`nx-badge ${earned ? 'is-earned' : ''}`}>
                {earned ? <Check size={12} /> : <Lock size={11} />}
                {mission.badge}
              </span>
            )
          })}
        </div>

        <div className="nx-progress-actions">
          <CertificateModal
            allObjectivesComplete={allObjectivesComplete}
            totalXP={totalXP}
          />

          {confirmingReset ? (
            <div className="nx-reset-confirm" role="group" aria-label="Confirm progress reset">
              <span>Reset all mission progress and badges?</span>
              <button
                type="button"
                className="nx-btn nx-btn-danger"
                onClick={() => {
                  sandbox.resetProgress()
                  setConfirmingReset(false)
                }}
              >
                Reset progress
              </button>
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                onClick={() => setConfirmingReset(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={() => setConfirmingReset(true)}
            >
              <RotateCcw size={13} /> Reset Progress
            </button>
          )}
        </div>
      </section>

      <div className="nx-mission-list">
        {MISSIONS.map((mission, missionIndex) => {
          const scenario =
            progress.scenarios.find((item) => item.id === mission.id) ?? {
              id: mission.id,
              ...FALLBACK_SCENARIO,
            }
          const locked = scenario.status === 'locked'
          const complete = scenario.status === 'complete'
          const currentObjectiveIndex = mission.objectives.findIndex(
            (objective) => !scenario.completedObjectives.includes(objective.id),
          )
          const maxScore = mission.objectives.length * OBJECTIVE_XP + MISSION_XP
          const previous = missionIndex > 0 ? MISSIONS[missionIndex - 1] : null

          return (
            <article
              key={mission.id}
              className={`nx-mission-card ${complete ? 'is-complete' : ''} ${!complete && !locked ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
              aria-labelledby={`${mission.id}-title`}
            >
              <header className="nx-mission-head">
                <div className="nx-mission-number" aria-hidden="true">
                  {mission.number}
                </div>
                <div className="nx-mission-titles">
                  <span className="eyebrow">{mission.codename}</span>
                  <h2 id={`${mission.id}-title`}>{mission.title}</h2>
                  <p>{mission.brief}</p>
                </div>
                <div className="nx-mission-state">
                  {complete ? (
                    <span className="nx-status nx-status-complete">
                      <Check size={13} /> Complete
                    </span>
                  ) : locked ? (
                    <span className="nx-status nx-status-locked">
                      <Lock size={12} /> Locked
                    </span>
                  ) : (
                    <span className="nx-status nx-status-active">
                      <Crosshair size={13} /> Active
                    </span>
                  )}
                </div>
              </header>

              {locked ? (
                <div className="nx-mission-locked">
                  <Lock size={16} />
                  <p>
                    Complete <b>Mission {previous?.number ?? '01'}</b>
                    {previous ? ` · ${previous.title}` : ''} to unlock this exercise.
                  </p>
                </div>
              ) : (
                <>
                  <ol className="nx-objective-list">
                    {mission.objectives.map((objective, objectiveIndex) => {
                      const done = scenario.completedObjectives.includes(objective.id)
                      const hintOpen = scenario.hintsUnlocked.includes(objective.id)
                      const isCurrent = !done && objectiveIndex === currentObjectiveIndex
                      return (
                        <li
                          key={objective.id}
                          className={`nx-objective ${done ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
                        >
                          <span className="nx-objective-check" aria-hidden="true">
                            {done ? <Check size={13} /> : objectiveIndex + 1}
                          </span>
                          <div className="nx-objective-body">
                            <div className="nx-objective-top">
                              <span className="nx-objective-label">
                                <span className="sr-only">{done ? 'Completed: ' : 'Pending: '}</span>
                                {objective.label}
                              </span>
                              {done ? (
                                <span className="nx-objective-state is-done">Complete</span>
                              ) : isCurrent ? (
                                <span className="nx-objective-state">Up next</span>
                              ) : null}
                              {!done && (
                                <button
                                  type="button"
                                  className="nx-hint-toggle"
                                  aria-expanded={hintOpen}
                                  aria-controls={`${objective.id}-hint`}
                                  onClick={() => sandbox.toggleHint(mission.id, objective.id)}
                                >
                                  {hintOpen ? 'Hide hint' : 'Hint'}
                                </button>
                              )}
                            </div>
                            {hintOpen && !done && (
                              <p className="nx-hint" id={`${objective.id}-hint`}>
                                {objective.hint}
                              </p>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ol>

                  {mission.id === 'mission-04' && (
                    <div className="nx-intercept" aria-label="Mission 04 fictional intercept">
                      <div className="nx-intercept-head">
                        <span className="metric-label">INTERCEPTED SIGNAL · FICTIONAL</span>
                        <span className="nx-intercept-note">
                          Decode, decrypt, then hash the phrase to verify integrity
                        </span>
                      </div>
                      <div className="nx-intercept-row">
                        <span>Base64</span>
                        <code>{MISSION4_BASE64}</code>
                        <button
                          type="button"
                          className="nx-icon-btn"
                          aria-label="Copy Base64 intercept"
                          onClick={() => copy(MISSION4_BASE64, 'Base64 intercept copied')}
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                      <div className="nx-intercept-row">
                        <span>Caesar</span>
                        <code>{MISSION4_CIPHER}</code>
                        <button
                          type="button"
                          className="nx-icon-btn"
                          aria-label="Copy Caesar cipher text"
                          onClick={() => copy(MISSION4_CIPHER, 'Caesar cipher copied')}
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                      <div className="nx-intercept-row">
                        <span>SHA-256</span>
                        <code>{MISSION4_SHA256}</code>
                        <button
                          type="button"
                          className="nx-icon-btn"
                          aria-label="Copy expected SHA-256 checksum"
                          onClick={() => copy(MISSION4_SHA256, 'Expected checksum copied')}
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="nx-mission-actions">
                    <div className="nx-mission-cues">
                      {mission.cues.map((cue) => {
                        const Icon = cueIcon(cue)
                        return (
                          <button
                            key={cue.label}
                            type="button"
                            className="nx-btn nx-btn-ghost"
                            onClick={() =>
                              cue.labTab
                                ? sandbox.openLab(cue.labTab)
                                : sandbox.setActiveView(cue.view)
                            }
                          >
                            <Icon size={13} /> Open {cue.label}
                          </button>
                        )
                      })}
                    </div>
                    <span className="nx-mission-score">
                      {scenario.score} / {maxScore} XP
                    </span>
                  </div>
                </>
              )}
            </article>
          )
        })}
      </div>
    </main>
  )
}