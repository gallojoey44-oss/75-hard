import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getTodayStr } from '../utils/dateUtils';
import { HABIT_LIBRARY, getHabit } from '../data/habitLibrary';
import { computeAverages, computeAveragesFromEntries, generateSuggestions, assessExperiment, getCoachMessage, getPriorityBottleneck } from '../utils/insightsUtils';
import { buildTimeline, entriesInLastNDays, activeChallengeEntries } from '../utils/archiveUtils';
import { detectSetback, computeDayXP } from '../utils/gamification';
import { creditedOn } from '../utils/xpCredit';
import { dayRules } from '../data/xpEconomy';
import BuildBanner from './BuildBanner';
import { isXPNeutral } from '../utils/baseline.js';

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function CoachMessage({ msg }) {
  const style = {
    success: { bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)', icon: '✅', color: '#10B981' },
    warn:    { bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)', icon: '⚡', color: '#F59E0B' },
    info:    { bg: 'var(--card2)',          border: 'var(--border)',         icon: 'ℹ️', color: 'var(--text2)' },
  }[msg.type] || {};

  return (
    <div className="ins-coach-card" style={{ background: style.bg, border: `1px solid ${style.border}` }}>
      <span className="ins-coach-icon">{style.icon}</span>
      <span className="ins-coach-text" style={{ color: style.color }}>{msg.text}</span>
    </div>
  );
}

function PriorityBottleneckCard({ bottleneck }) {
  if (!bottleneck?.bottleneck) return null;
  const isSleep = bottleneck.bottleneck === 'sleep_duration' || bottleneck.bottleneck === 'sleep_quality';
  return (
    <div className={`bottleneck-card${isSleep ? ' sleep' : ''}`}>
      <div className="bottleneck-header">
        <span className="bottleneck-emoji">{bottleneck.emoji}</span>
        <div>
          <div className="bottleneck-title">Priority Bottleneck</div>
          <div className="bottleneck-label">{bottleneck.label}</div>
        </div>
      </div>
      <div className="bottleneck-msg">{bottleneck.coachMsg}</div>
      {bottleneck.primary.length > 0 && (
        <div>
          <div className="bottleneck-habits-label">Start with</div>
          <div className="bottleneck-chips">
            {bottleneck.primary.map(id => {
              const h = getHabit(id);
              return h ? <span key={id} className="bottleneck-chip">{h.emoji} {h.name}</span> : null;
            })}
          </div>
        </div>
      )}
      {bottleneck.secondary.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div className="bottleneck-habits-label">Also consider</div>
          <div className="bottleneck-chips">
            {bottleneck.secondary.map(id => {
              const h = getHabit(id);
              return h ? <span key={id} className="bottleneck-chip secondary">{h.emoji} {h.name}</span> : null;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCell({ label, value, hasData, warn }) {
  return (
    <div className="ins-metric-cell">
      <div className={`ins-metric-value${warn ? ' warn' : ''}`}>
        {hasData ? value : '—'}
      </div>
      <div className="ins-metric-label">{label}</div>
      {warn && hasData && <div className="ins-metric-warn-dot" />}
    </div>
  );
}

function RatingBar({ value, max = 10, invertWarn = false }) {
  if (!value) return null;
  const pct  = Math.round((value / max) * 100);
  const warn = invertWarn ? value >= 7 : value < 6;
  return (
    <div className="ins-bar-track">
      <div className={`ins-bar-fill${warn ? ' warn' : ''}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function MetricBarRow({ label, value, hasData, invertWarn = false }) {
  return (
    <div className="ins-bar-row">
      <span className="ins-bar-label">{label}</span>
      {hasData ? (
        <>
          <RatingBar value={value} invertWarn={invertWarn} />
          <span className="ins-bar-val">{value}</span>
        </>
      ) : (
        <span className="ins-no-data">No data yet</span>
      )}
    </div>
  );
}

function SummaryCard({ avg, label }) {
  if (avg.daysLogged === 0) return null;
  return (
    <div className="ins-summary-card">
      <div className="ins-summary-header">
        <span className="ins-summary-label">{label}</span>
        <span className="ins-summary-days">{avg.daysLogged} days logged</span>
      </div>

      <div className="ins-metric-grid">
        <MetricCell label="Completion"  value={`${avg.completion}%`}  hasData={avg.daysLogged > 0}   warn={avg.completion < 60} />
        <MetricCell label="Energy"      value={avg.energy}            hasData={avg.hasEnergyData}    warn={avg.hasEnergyData   && avg.energy     < 6} />
        <MetricCell label="Sleep"       value={avg.sleep}             hasData={avg.hasSleepData}     warn={avg.hasSleepData    && avg.sleep      < 6} />
        <MetricCell label="Mood"        value={avg.mood}              hasData={avg.hasMoodData}      warn={avg.hasMoodData     && avg.mood       < 6} />
        <MetricCell label="Confidence"  value={avg.confidence}        hasData={avg.hasConfData}      warn={avg.hasConfData     && avg.confidence < 6} />
        <MetricCell label="Recovery"    value={avg.recovery}          hasData={avg.hasRecoveryData}  warn={avg.hasRecoveryData && avg.recovery   < 6} />
        <MetricCell label="Wkt Effort"  value={avg.workoutEffort}     hasData={avg.hasEffortData}    warn={false} />
        <MetricCell label="Stress"      value={avg.stress}            hasData={avg.hasStressData}    warn={avg.hasStressData   && avg.stress    >= 7} />
      </div>

      <MetricBarRow label="Energy"      value={avg.energy}        hasData={avg.hasEnergyData} />
      <MetricBarRow label="Sleep"       value={avg.sleep}         hasData={avg.hasSleepData} />
      <MetricBarRow label="Mood"        value={avg.mood}          hasData={avg.hasMoodData} />
      <MetricBarRow label="Confidence"  value={avg.confidence}    hasData={avg.hasConfData} />
      <MetricBarRow label="Recovery"    value={avg.recovery}      hasData={avg.hasRecoveryData} />
      <MetricBarRow label="Wkt Effort"  value={avg.workoutEffort} hasData={avg.hasEffortData} />
      <MetricBarRow label="Stress"      value={avg.stress}        hasData={avg.hasStressData} invertWarn />
    </div>
  );
}

const EVIDENCE_COLOR = { strong: '#10B981', moderate: '#F59E0B', anecdotal: '#9090B8' };
const DIFF_COLOR     = { easy: '#10B981',   medium: '#F59E0B',   hard: '#EF4444' };

function SuggestionCard({ suggestion, onStart, onAddTask, onDismiss }) {
  const habit = getHabit(suggestion.habitId);
  const [showReason, setShowReason] = useState(false);
  if (!habit) return null;

  return (
    <div className="ins-suggest-card">
      {/* Metric noticed */}
      <div className="ins-suggest-pattern">
        <span className="ins-suggest-pattern-icon">📊</span>
        <div>
          <div className="ins-suggest-pattern-label">METRIC NOTICED</div>
          <div>{suggestion.pattern}</div>
        </div>
      </div>

      {/* Coach recommendation */}
      <div className="ins-suggest-message">{suggestion.message}</div>

      {/* Habit block */}
      <div className="ins-suggest-habit">
        <div className="ins-suggest-habit-header">
          <span className="ins-suggest-habit-emoji">{habit.emoji}</span>
          <div>
            <div className="ins-suggest-habit-name">Try: {habit.name}</div>
          </div>
        </div>

        <div className="ins-suggest-meta">
          <span className="ins-meta-chip" style={{ color: EVIDENCE_COLOR[habit.evidenceLevel] }}>
            📊 {habit.evidenceLevel}
          </span>
          <span className="ins-meta-chip">🛡 {habit.riskLevel} risk</span>
          <span className="ins-meta-chip" style={{ color: DIFF_COLOR[habit.difficulty] }}>
            ⚡ {habit.difficulty}
          </span>
          <span className="ins-meta-chip">📅 {habit.trialDays} days</span>
        </div>

        {/* Daily task + trial length */}
        <div className="ins-suggest-task">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span className="ins-suggest-task-label">DAILY TASK</span>
            <span className="ins-suggest-task-trial">📅 {habit.trialDays}-day trial</span>
          </div>
          <span>{habit.task}</span>
        </div>

        {/* Why this habit helps */}
        <div className="ins-suggest-why">
          <span className="ins-suggest-why-label">WHY IT MAY HELP</span>
          <span>{habit.why}</span>
        </div>

        {/* Why am I seeing this? (data-driven, collapsible) */}
        <button
          className="ins-reason-toggle"
          onClick={() => setShowReason(v => !v)}
          aria-expanded={showReason}
        >
          <span className="ins-reason-toggle-arrow">{showReason ? '▲' : '▼'}</span>
          Why am I seeing this?
        </button>
        {showReason && (
          <div className="ins-reason-body">{suggestion.reason}</div>
        )}

        {habit.safetyNote && (
          <div className="ins-safety-note">ℹ️ {habit.safetyNote}</div>
        )}
      </div>

      {/* Action buttons */}
      <div className="ins-suggest-actions">
        <button className="btn btn-primary ins-action-btn" onClick={onStart}>
          Start 7-Day Experiment
        </button>
        <div className="ins-suggest-actions-row2">
          <button className="btn btn-ghost ins-action-btn-sm" onClick={onAddTask}>
            + Add to Daily Tasks
          </button>
          <button className="btn btn-ghost ins-action-btn-sm" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

function ExperimentCard({ experiment, currentDayNum, onRemove }) {
  const habit = getHabit(experiment.habitId);
  if (!habit) return null;

  const { startDayNum, endDayNum, status, baseline, result } = experiment;

  if (status === 'active') {
    const elapsed = Math.min(Math.max(currentDayNum - startDayNum + 1, 0), 7);
    const pct     = Math.round((elapsed / 7) * 100);

    return (
      <div className="ins-exp-card">
        <div className="ins-exp-header">
          <span className="ins-exp-emoji">{habit.emoji}</span>
          <div className="ins-exp-info">
            <div className="ins-exp-name">{habit.name}</div>
            <div className="ins-exp-day">Day {Math.min(elapsed, 7)} of 7</div>
          </div>
          <button className="btn btn-ghost ins-exp-remove" onClick={onRemove} title="Remove experiment">✕</button>
        </div>
        <div className="ins-exp-bar-wrap">
          <div className="ins-exp-bar-track">
            <div className="ins-exp-bar-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="ins-exp-pct">{pct}%</span>
        </div>
      </div>
    );
  }

  if (status === 'completed' && result) {
    const assessment = assessExperiment(baseline, result);
    if (!assessment) return null;

    const verdictClass = {
      helped:    'helped',
      possibly:  'possible',
      no_effect: 'neutral',
      unclear:   'neutral',
    }[assessment.verdict] || 'neutral';

    return (
      <div className="ins-exp-card completed">
        <div className="ins-exp-header">
          <span className="ins-exp-emoji">{habit.emoji}</span>
          <div className="ins-exp-info">
            <div className="ins-exp-name">{habit.name}</div>
            <div className="ins-exp-day">Days {startDayNum}–{endDayNum} · Complete</div>
          </div>
        </div>
        <div className="ins-result-table">
          {assessment.deltas.map(d => {
            // For stress, lower is better — flip color coding
            const invert = d.key === 'stress';
            const deltaClass = d.delta > 0.3
              ? (invert ? 'down' : 'up')
              : d.delta < -0.3
                ? (invert ? 'up' : 'down')
                : 'flat';
            return (
              <div key={d.key} className="ins-result-row">
                <span className="ins-result-label">{d.label}</span>
                <span className="ins-result-before">{d.before}</span>
                <span className="ins-result-arrow">→</span>
                <span className="ins-result-after">{d.after}</span>
                <span className={`ins-result-delta ${deltaClass}`}>
                  {d.delta > 0 ? '+' : ''}{d.delta}
                </span>
              </div>
            );
          })}
        </div>
        <div className={`ins-verdict ${verdictClass}`}>{assessment.verdictText}</div>
      </div>
    );
  }

  return null;
}

function SetbackInsightCard({ setback, comebackMode, onStartComeback }) {
  if (!setback.hasSetback) return null;

  const isComeback = comebackMode?.active;

  const recs = [
    { icon: '🛡️', label: 'Minimum Warrior Day', desc: 'On overwhelming days, do just the 6 MWD tasks. Chain stays alive.' },
    { icon: '↩️', label: 'Comeback Mode', desc: 'A 3-day plan back to full pace. No reset, no shame.' },
    { icon: '💨', label: 'Physiological Sigh', desc: '30-second stress reset. Double inhale, long exhale. Works immediately.' },
    { icon: '🧘', label: 'NSDR / Recovery Rest', desc: '10–20 min rest in the afternoon. Nervous system recovery.' },
    { icon: '🎯', label: 'Micro-commitment', desc: 'One small daily promise, kept without exception. Identity rebuilds from here.' },
  ];

  return (
    <div className="setback-card">
      <div className="setback-header">
        <span className="setback-icon">📉</span>
        <div>
          <div className="setback-title">Pattern noticed</div>
          <div className="setback-sub">
            {setback.incompleteDays} of the last 7 days had low completion.
          </div>
        </div>
      </div>
      <p className="setback-body">
        You&apos;re not broken. You&apos;re collecting data. Difficult stretches are part of every long challenge — the question is what you do next.
      </p>
      <div className="setback-recs">
        {recs.map((r, i) => (
          <div key={i} className="setback-rec-row">
            <span className="setback-rec-icon">{r.icon}</span>
            <div>
              <div className="setback-rec-label">{r.label}</div>
              <div className="setback-rec-desc">{r.desc}</div>
            </div>
          </div>
        ))}
      </div>
      {!isComeback && (
        <button className="btn btn-primary setback-comeback-btn" onClick={onStartComeback}>
          ↩️ Start Comeback Mode
        </button>
      )}
      {isComeback && (
        <div className="setback-comeback-active">↩️ Comeback Mode is active — keep going.</div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Main view
// ────────────────────────────────────────────────────────────────────────────

function XPTrendCard({ xpTrend, avg7, comebackMode, onStartComeback }) {
  if (!xpTrend || xpTrend.length < 3) return null;

  const last3 = xpTrend.slice(0, 3);
  const allNegativeLast3 = last3.every(d => d.net < 0);
  const xpRising = xpTrend[0].net > 0 && xpTrend[1].net >= 0;
  const wellnessDipping = xpRising && avg7.daysLogged >= 3 && (
    (avg7.hasEnergyData && avg7.energy < 6) ||
    (avg7.hasSleepData && avg7.sleep < 6) ||
    (avg7.hasRecoveryData && avg7.recovery < 6)
  );

  if (!allNegativeLast3 && !wellnessDipping) return null;

  if (allNegativeLast3) {
    const isComeback = comebackMode?.active;
    return (
      <div className="xp-trend-card decline">
        <div className="xp-trend-header">
          <span className="xp-trend-icon">📉</span>
          <div>
            <div className="xp-trend-title">XP declining</div>
            <div className="xp-trend-sub">Last 3 days were net negative. You can turn this around.</div>
          </div>
        </div>
        <div className="xp-trend-recs">
          <div className="xp-trend-rec">
            <span>🛡️</span>
            <div><strong>Minimum Warrior Day</strong> — 6 tasks, chain stays alive, penalties cut 70%.</div>
          </div>
          <div className="xp-trend-rec">
            <span>🎯</span>
            <div><strong>Micro-commitment</strong> — Pick one task. Do it without exception.</div>
          </div>
        </div>
        {!isComeback && (
          <button className="btn btn-primary xp-trend-action" onClick={onStartComeback}>
            ↩️ Start Comeback Mode
          </button>
        )}
        {isComeback && (
          <div className="xp-trend-comeback-active">↩️ Comeback Mode is active — keep going.</div>
        )}
      </div>
    );
  }

  if (wellnessDipping) {
    const flags = [
      avg7.hasEnergyData && avg7.energy < 6 ? `energy (${avg7.energy}/10)` : null,
      avg7.hasSleepData && avg7.sleep < 6 ? `sleep (${avg7.sleep}/10)` : null,
      avg7.hasRecoveryData && avg7.recovery < 6 ? `recovery (${avg7.recovery}/10)` : null,
    ].filter(Boolean);
    return (
      <div className="xp-trend-card warn">
        <div className="xp-trend-header">
          <span className="xp-trend-icon">⚠️</span>
          <div>
            <div className="xp-trend-title">XP rising, wellness dropping</div>
            <div className="xp-trend-sub">Your output is up but {flags.join(', ')} is low.</div>
          </div>
        </div>
        <div className="xp-trend-recs">
          <div className="xp-trend-rec">
            <span>🔋</span>
            <div><strong>Prioritize recovery</strong> — Unsustainable output leads to burnout. Build in rest.</div>
          </div>
          <div className="xp-trend-rec">
            <span>😴</span>
            <div><strong>Sleep first</strong> — Quality sleep rebuilds everything else. Hit your sleep target tonight.</div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

const RANGE_FILTERS = [
  { id: 'current', label: 'Current Challenge' },
  { id: '7d',      label: 'Last 7 Days' },
  { id: '14d',     label: 'Last 14 Days' },
  { id: 'all',     label: 'All-Time' },
];

export default function InsightsView() {
  const {
    activeProfile, profile, profiles, allDays, archives,
    getDayNumber, getRawDayNumber, addTask, getDayCompletion,
    experiments, updateExperiment, startExperiment,
    dismissHint, dismissedHints,
    startComeback,
  } = useApp();

  const [recalcKey, setRecalcKey] = useState(0);
  const [recalcFlash, setRecalcFlash] = useState(false);
  const [rangeFilter, setRangeFilter] = useState('7d');

  const dayNum     = getDayNumber();
  const days       = allDays[activeProfile] || {};
  const tasks      = profile?.tasks || [];
  const isJoey     = activeProfile === 'me';
  const today      = getTodayStr();
  const sleepTarget = profile?.sleepTarget ?? 8;

  const last7 = dayNum ? Array.from({ length: 7 }, (_, i) => dayNum - i).filter(n => n >= 1) : [];

  // Unified timeline across archived challenges + the active challenge,
  // keyed by calendar date — so 7/14-day windows keep working even right
  // after starting a new challenge.
  const profileArchives = archives[activeProfile] || [];
  const timeline = buildTimeline(profile, days, profileArchives);

  // recalcKey forces recompute when the button is pressed
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const avg7  = computeAveragesFromEntries(entriesInLastNDays(timeline, 7, today));
  const avg14 = computeAveragesFromEntries(entriesInLastNDays(timeline, 14, today));
  const avgCurrent = computeAveragesFromEntries(activeChallengeEntries(timeline));
  const avgAll     = computeAveragesFromEntries(timeline);

  const rangeAvg = { current: avgCurrent, '7d': avg7, '14d': avg14, all: avgAll }[rangeFilter] || avg7;
  const rangeLabel = {
    current: '🔥 Current Challenge',
    '7d':    '📊 Last 7 Days',
    '14d':   '📊 Last 14 Days',
    all:     '🏛 All-Time Trends',
  }[rangeFilter];

  const profileExps = experiments[activeProfile] || [];
  const profileDism = dismissedHints[activeProfile] || {};

  const activeExps    = profileExps.filter(e => e.status === 'active');
  const completedExps = profileExps.filter(e => e.status === 'completed');
  const activeHabits  = activeExps.map(e => e.habitId);

  const dismissedIds = Object.entries(profileDism)
    .filter(([, expiry]) => expiry >= today)
    .map(([id]) => id);

  const suggestions  = generateSuggestions(avg7, activeHabits, dismissedIds, sleepTarget);
  const coachMsg     = getCoachMessage(avg7, sleepTarget);
  const bottleneck   = getPriorityBottleneck(avg7, sleepTarget);
  // Everyday's habits are optional and it has no XP, so neither the setback
  // prompt nor the XP trend applies to it. Its Daily Log still feeds every
  // other card here.
  const everyday     = isXPNeutral(profile?.activeChallenge);
  const setback      = dayNum && !everyday
    ? detectSetback(allDays, activeProfile, getDayCompletion, dayNum, getRawDayNumber())
    : { hasSetback: false };
  const comebackMode = profile?.comebackMode || {};

  // XP trend for last 5 days (most recent first). Only the SIGN of each day is
  // shown, so no conversion is needed — but the attempt's own rate card is,
  // because without it an era-2 day is scored against era-1 flat bonuses and
  // penalties and the trend can read the wrong way.
  const penaltiesOn = profiles[activeProfile]?.xpPenalties !== false;
  const trendRules = dayRules(profile?.activeChallenge);
  const xpTrend = dayNum && !everyday ? Array.from({ length: Math.min(5, dayNum) }, (_, i) => {
    const n = dayNum - i;
    const { gained, lost } = computeDayXP(days[n], tasks, activeProfile, n, dayNum, penaltiesOn, dayNum, trendRules,
      creditedOn(profile?.xpEarnedElsewhere, profile?.challengeStart, n));
    return { day: n, net: gained - lost };
  }) : [];

  // Auto-complete experiments that have passed their endDayNum
  useEffect(() => {
    if (!dayNum) return;
    for (const exp of activeExps) {
      if (dayNum > exp.endDayNum) {
        const resultNums = Array.from({ length: 7 }, (_, i) => exp.startDayNum + i);
        const result = computeAverages(resultNums, days, tasks);
        updateExperiment(exp.id, { status: 'completed', result });
      }
    }
  }, [dayNum]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleRecalc() {
    setRecalcKey(k => k + 1);
    setRecalcFlash(true);
    setTimeout(() => setRecalcFlash(false), 1000);
  }

  function handleStartExperiment(habitId) {
    if (!dayNum) return;
    startExperiment(habitId, getHabit(habitId)?.name || habitId, last7, dayNum);
  }

  function handleAddTask(habitId) {
    const habit = getHabit(habitId);
    if (!habit) return;
    const taskName = habit.name.length > 40 ? habit.name.slice(0, 40) : habit.name;
    addTask(isJoey
      ? { name: taskName, icon: habit.emoji }
      : { name: taskName, color: '#A78BFA' }
    );
  }

  // ── Empty states ──────────────────────────────────────────────────────────

  if (!profile?.challengeStart && timeline.length === 0) {
    return (
      <div className="insights-view">
        <BuildBanner />
        <div className="page-header"><h2>🔍 Insights</h2></div>
        <div className="ins-empty">
          <div className="ins-empty-icon">📊</div>
          <h3>Start your challenge first</h3>
          <p>Go to Home and start your 75-day challenge to begin tracking insights.</p>
        </div>
      </div>
    );
  }

  if (avgAll.daysLogged < 3) {
    return (
      <div className="insights-view">
        <BuildBanner />
        <div className="page-header"><h2>🔍 Insights</h2></div>
        <div className="ins-empty">
          <div className="ins-empty-icon">📈</div>
          <h3>Building your baseline</h3>
          <p>Keep logging your daily ratings for at least 3 days — insights will appear once there's enough data to spot patterns.</p>
          <div className="ins-progress-hint">{avgAll.daysLogged} / 3 days with data</div>
        </div>
      </div>
    );
  }

  // ── Main view ─────────────────────────────────────────────────────────────

  return (
    <div className="insights-view" key={recalcKey}>
      <BuildBanner />
      <div className="page-header">
        <h2>🔍 Insights</h2>
        <button
          className={`btn btn-ghost ins-recalc-btn${recalcFlash ? ' flash' : ''}`}
          onClick={handleRecalc}
        >
          {recalcFlash ? '✓ Updated' : '↻ Recalculate'}
        </button>
      </div>

      <div className="ins-content">

        {/* 1. Priority bottleneck */}
        <PriorityBottleneckCard bottleneck={bottleneck} />

        {/* Setback insight */}
        <SetbackInsightCard
          setback={setback}
          comebackMode={comebackMode}
          onStartComeback={() => dayNum && startComeback(dayNum)}
        />

        {/* XP trend */}
        <XPTrendCard
          xpTrend={xpTrend}
          avg7={avg7}
          comebackMode={comebackMode}
          onStartComeback={() => dayNum && startComeback(dayNum)}
        />

        {/* 2. Coach message */}
        <CoachMessage msg={coachMsg} />

        {/* 2. Summary with range filter (includes archived challenge data) */}
        <div className="ins-filter-row">
          {RANGE_FILTERS.map(f => (
            <button
              key={f.id}
              className={`ins-filter-chip${rangeFilter === f.id ? ' active' : ''}`}
              onClick={() => setRangeFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        {rangeAvg.daysLogged > 0 ? (
          <SummaryCard avg={rangeAvg} label={rangeLabel} />
        ) : (
          <div className="ins-all-good" style={{ marginBottom: 12 }}>
            <div className="ins-all-good-icon">📭</div>
            <p>No logged days in this range yet{rangeFilter === 'current' ? ' — your archived data still counts toward the other views' : ''}.</p>
          </div>
        )}

        {/* 3. Recommended Tasks */}
        {suggestions.length > 0 && (
          <div className="ins-section">
            <div className="ins-section-title">💡 Recommended Tasks</div>
            <p className="ins-section-sub">
              Based on your last 7 days — even across challenges. Add to your daily checklist or run a 7-day experiment, then come back to compare.
            </p>
            {suggestions.map(s => (
              <SuggestionCard
                key={s.habitId}
                suggestion={s}
                onStart={() => handleStartExperiment(s.habitId)}
                onAddTask={() => handleAddTask(s.habitId)}
                onDismiss={() => dismissHint(s.habitId)}
              />
            ))}
          </div>
        )}

        {suggestions.length === 0 && avg7.daysLogged >= 5 && (
          <div className="ins-all-good">
            <div className="ins-all-good-icon">✅</div>
            <p>No patterns to flag right now. Keep logging daily ratings for ongoing tracking.</p>
          </div>
        )}

        {/* 4. Currently Testing */}
        {activeExps.length > 0 && (
          <div className="ins-section">
            <div className="ins-section-title">🧪 Currently Testing</div>
            {activeExps.map(exp => (
              <ExperimentCard
                key={exp.id}
                experiment={exp}
                currentDayNum={dayNum}
                days={days}
                tasks={tasks}
                onRemove={() => updateExperiment(exp.id, { status: 'dismissed' })}
              />
            ))}
          </div>
        )}

        {/* Past experiments */}
        {completedExps.length > 0 && (
          <div className="ins-section">
            <div className="ins-section-title">📋 Past Experiments</div>
            {completedExps.map(exp => (
              <ExperimentCard
                key={exp.id}
                experiment={exp}
                currentDayNum={dayNum}
                days={days}
                tasks={tasks}
                onRemove={() => {}}
              />
            ))}
          </div>
        )}

        {/* 5. Full Habit Library */}
        <details className="ins-details">
          <summary className="ins-details-summary">📚 Full Habit Library ({HABIT_LIBRARY.length} habits)</summary>
          <div className="ins-library">
            {HABIT_LIBRARY.map(h => (
              <div key={h.id} className="ins-library-row">
                <span className="ins-library-emoji">{h.emoji}</span>
                <div className="ins-library-info">
                  <div className="ins-library-name">{h.name}</div>
                  <div className="ins-library-meta">
                    {h.evidenceLevel} evidence · {h.riskLevel} risk
                  </div>
                </div>
                <button
                  className="btn btn-ghost ins-library-add"
                  onClick={() => handleAddTask(h.id)}
                  title="Add to daily tasks"
                >
                  + Task
                </button>
              </div>
            ))}
          </div>
        </details>

        {/* Disclaimer */}
        <div className="ins-disclaimer">
          These are creator-informed experiments, not medical advice. Always consult a qualified health professional before making significant changes to your diet, exercise, or health routine.
        </div>
      </div>
    </div>
  );
}
