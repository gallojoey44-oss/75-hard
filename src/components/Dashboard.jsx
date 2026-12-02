import { useState, useEffect, useRef } from 'react';
import { useApp, DISCIPLINE_75_META, discipline75Tasks } from '../context/AppContext';
import BuildBanner from './BuildBanner';
import QuoteOfTheDay from './QuoteOfTheDay';
import HomeFutureSelfCard from './pastself/HomeFutureSelfCard';
import RankUpCeremony from './RankUpCeremony';
import ChallengePerformance from './ChallengePerformance';
import SupportProgress from './SupportProgress';
import MuscleBuildingPanel from './MuscleBuildingPanel';
import HormoneHealthPanel from './HormoneHealthPanel';
import EnergyResetPanel from './EnergyResetPanel';
import FatLossHardPanel from './FatLossHardPanel';
import TransformationPhotos from './TransformationPhotos';
import XPHistory from './XPHistory';
import WelcomeBack from './WelcomeBack';
import TrainingLengthChoice from './TrainingLengthChoice';
import RankCard from './home/RankCard';
import ConsistencyCard from './home/ConsistencyCard';
import AchievementsCard from './home/AchievementsCard';
import HomeChallengeCard from './home/HomeChallengeCard';
import RecentWins from './home/RecentWins';
import { buildSegments, recentConsistency, recentWins, nextMilestones } from '../utils/homeSummary';
import * as FLH from '../data/fatLossHardConfig';
import { completionMessage as energyCompletionMessage } from '../data/energyResetConfig';
import {
  computeTotalXP, computeTodayXP,
  computeBadges, detectSetback, BADGE_DEFS, RANKS,
  getRankReward, getUnlockedRewards, computeGrowthSummary, buildFutureSelfMessage,
  DEFAULT_PASSING_SCORE, DEFAULT_KEYSTONE_REQUIREMENT, computeChallengeChanges, computeWithinChallengeTrend,
} from '../utils/gamification';
import { displayXP, scaleOfMeta } from '../utils/xpDisplay';
import { displayScaleFor } from '../data/xpEconomy';
import { buildTimeline, entriesInLastNDays } from '../utils/archiveUtils';
import { computeAveragesFromEntries, getPriorityBottleneck } from '../utils/insightsUtils';
import {
  getTemplateById, getCompletionBonusForDuration,
} from '../data/challengeTemplates';
import { MENTAL_TRAINING_TEMPLATE, retryTrainingConfig, applyTrainingSetup } from '../data/mentalPractices';
import { WEEKLY_REQUIREMENT_DEFS } from '../utils/weeklyRequirements';
import { WEEKLY_REFLECTION_PROMPTS } from '../data/challengeContent';
import { formatDateShort, dayNumberForDate } from '../utils/dateUtils';
import ScheduledStartCard from './ScheduledStart';
import { HomePathCard } from './paths/PathEntry';
import { forgeDailyMissedDayXP } from '../utils/forgeDailyRate';
import BaselineSwitch from './BaselineSwitch';
import { BASELINE_COPY } from '../data/baselineCopy';

// ── Forge Daily: what missed days cost ─────────────────────────────────────

// What a missed Forge Daily day costs: utils/forgeDailyRate.js, shared with
// the Paths note so the two always quote the same figure.

/**
 * The line under "No Active Challenge". Forge Daily is not a challenge, and
 * the Home screen says so — but it is not penalty-free either, and saying
 * nothing let "no challenge" read as "no deductions".
 */
function ForgeDailyPenaltyNote({ penaltiesOn, missedDayXP, running }) {
  if (!penaltiesOn) {
    return (
      <p className="fd-penalty-note" data-testid="fd-penalty-note" data-penalties="off">
        XP Penalties are off, so missed days on Forge Daily cost no XP.
      </p>
    );
  }
  return (
    <p className="fd-penalty-note" data-testid="fd-penalty-note" data-penalties="on">
      {running ? 'Forge Daily' : 'Once started, Forge Daily'} counts missed days while XP Penalties
      are on: a fully missed day costs {missedDayXP.toLocaleString()} XP, and habits left
      unticked on a logged day cost a little too. You can turn penalties off in Settings.
    </p>
  );
}

// ── Challenge Complete screen ────────────────────────────────────────────────

function capMode(v) {
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : '';
}

function ChallengeComplete({ summary, onStartNew, onViewArchive, onContinue, onRetry, landedOn = 'Forge Daily', baselineSwitch = null }) {
  // Energy Reset says something different for each of its four lengths — none of
  // which frames a shorter run as a lesser one.
  const energyCompletion = summary?.energySummary?.tracked
    ? energyCompletionMessage(summary.durationDays || summary.energySummary.durationDays)
    : null;
  // The attempt's XP figures are stored in the units IT ran under; the screen
  // quotes them on the lifetime ladder, which is the total they just added to.
  // A summary written before the era was recorded is left exactly as it reads
  // today rather than guessed at — an un-dismissed screen must not change
  // underneath someone on the strength of an assumption.
  const ccScale = summary.xpEconomyVersion == null ? 1 : displayScaleFor(summary.xpEconomyVersion);
  const xpd = (v) => displayXP(v || 0, ccScale).toLocaleString();
  const badgeDefs = (summary.badges || []).map(id => BADGE_DEFS.find(b => b.id === id)).filter(Boolean);
  if (summary.badgeId && !badgeDefs.find(b => b.id === summary.badgeId)) {
    const b = BADGE_DEFS.find(x => x.id === summary.badgeId);
    if (b) badgeDefs.push(b);
  }
  const reflectionWeeks = Object.keys(summary.reflections || {}).map(Number).sort((a, b) => a - b);
  const passed = summary.passed === true;
  const scored = summary.scoreAvailable;

  return (
    <div className="dashboard">
      <BuildBanner />
      <div className="challenge-complete-screen">
        <div className="cc-trophy">{passed ? '🏆' : '🎗️'}</div>
        <h2 className="cc-title">{scored ? (passed ? 'Challenge Passed' : 'Challenge Complete') : 'Challenge Complete'}</h2>
        <div className="cc-sub">
          {summary.emoji} {summary.name}{summary.variant ? ` · ${capMode(summary.variant)}` : ''} · {summary.durationDays} days
        </div>

        {/* Challenge Performance result */}
        {scored ? (
          <div className={`cc-perf ${passed ? 'pass' : 'fail'}`}>
            <div className="cc-perf-scorebig">{summary.finalScore}%</div>
            <div className="cc-perf-line"><span>Final Score</span><strong>{summary.finalScore}%</strong></div>
            <div className="cc-perf-line"><span>Passing Score</span><strong>{summary.passingScore}%</strong></div>
            {summary.keystoneAdherence != null && (
              <div className="cc-perf-line"><span>Keystone adherence</span><strong>{summary.keystoneAdherence}% <em>(need {summary.keystoneRequirement}%)</em></strong></div>
            )}
            <div className="cc-xpbreak">
              <div className="cc-xpline"><span>Task XP Earned</span><span>{xpd(summary.taskXP)} XP</span></div>
              <div className="cc-xpline"><span>Passing Bonus</span><span>{summary.bonusEarned ? `+${xpd(summary.completionBonus)} XP` : 'Not Earned'}</span></div>
              {summary.bonusXP > 0 && (
                <div className="cc-xpline"><span>Bonus Mission XP</span><span>+{xpd(summary.bonusXP)} XP</span></div>
              )}
              <div className="cc-xpline total"><span>Total Earned</span><span>{xpd(summary.xpEarned)} XP</span></div>
            </div>
            {!passed && (
              <p className="cc-fail-msg">
                You completed the challenge period, but did not meet the passing requirements.
                This result is information, not an identity.
              </p>
            )}
          </div>
        ) : (
          <div className="cc-perf-unavailable">Performance score unavailable for this past challenge.</div>
        )}

        {summary.weeklyRequirements?.tracked && (
          <div className="cc-section">
            <div className="cc-section-title">Weekly Requirements</div>
            <div className="cc-changes">
              {WEEKLY_REQUIREMENT_DEFS.map(def => {
                const a = summary.weeklyRequirements.adherence?.[def.id];
                if (!a || a.required === 0) return null;
                return (
                  <div key={def.id} className="cc-change flat">
                    <div className="cc-change-label">{def.icon} {def.label}</div>
                    <div className="cc-change-values">{a.done} / {a.required} required sessions</div>
                    <div className="cc-change-verdict">{a.pct}%</div>
                  </div>
                );
              })}
            </div>
            {summary.weeklyRequirements.missedUnits > 0 && (
              <div className="cc-changes-sub">{summary.weeklyRequirements.missedUnits} missed session{summary.weeklyRequirements.missedUnits === 1 ? '' : 's'} across finalized weeks.</div>
            )}
          </div>
        )}

        {/* 10-Day Energy Reset — the before/after energy result. Everything here
            comes from ratings the user actually logged; a dimension they rated at
            only one end is reported as uncomparable rather than shown as change.
            Associations are patterns in the log, never causal claims. */}
        {summary.energySummary?.tracked && (
          <div className="cc-section cc-energy">
            <div className="cc-section-title">
              ⚡ {energyCompletion ? energyCompletion.title : 'Energy Reset Complete'}
            </div>
            {energyCompletion && (
              <>
                <div className="cc-energy-message">{energyCompletion.body}</div>
                <div className="cc-energy-next">{energyCompletion.next}</div>
              </>
            )}
            {summary.energySummary.enoughData ? (
              <>
                <div className="cc-energy-headline">
                  <div className="cc-energy-col">
                    <span className="cc-energy-label">Before</span>
                    <span className="cc-energy-value">{summary.energySummary.average.before}/10</span>
                  </div>
                  <div className="cc-energy-arrow">→</div>
                  <div className="cc-energy-col">
                    <span className="cc-energy-label">After</span>
                    <span className="cc-energy-value">{summary.energySummary.average.after}/10</span>
                  </div>
                  {summary.energySummary.average.pct != null && (
                    <div className={`cc-energy-pct ${summary.energySummary.average.pct >= 0 ? 'up' : 'down'}`}>
                      {summary.energySummary.average.pct >= 0 ? '↑' : '↓'} {Math.abs(summary.energySummary.average.pct)}%
                    </div>
                  )}
                </div>
                <div className="cc-energy-dims">
                  {summary.energySummary.dimensions.map(d => (
                    <div key={d.key} className="cc-energy-dim">
                      <span className="cc-energy-dim-label">{d.icon} {d.label}</span>
                      {d.pct != null ? (
                        <>
                          <span className="cc-energy-dim-values">{d.before} → {d.after}</span>
                          <span className={`cc-energy-dim-pct ${d.pct >= 0 ? 'up' : 'down'}`}>
                            {d.pct >= 0 ? '+' : ''}{d.pct}%
                          </span>
                        </>
                      ) : (
                        <span className="cc-energy-dim-values muted">not rated at both ends</span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="cc-energy-source">
                  {summary.energySummary.source === 'baseline'
                    ? `Compared against the baseline you set before Day 1, using your last ${summary.energySummary.afterDays.length} rated ${summary.energySummary.afterDays.length === 1 ? 'day' : 'days'}.`
                    : `Compared your first ${summary.energySummary.beforeDays.length} rated ${summary.energySummary.beforeDays.length === 1 ? 'day' : 'days'} against your last ${summary.energySummary.afterDays.length}.`}
                </div>
                {summary.energySummary.trajectory?.length > 1 && (
                  <div className="cc-energy-traj">
                    <div className="cc-energy-patterns-title">Week by week</div>
                    {summary.energySummary.trajectory.map(w => (
                      <div key={w.week} className="cc-energy-traj-row">
                        <span className="cc-energy-traj-week">Week {w.week}</span>
                        <span className="cc-energy-traj-bar">
                          <span className="cc-energy-traj-fill" style={{ width: `${(w.average / 10) * 100}%` }} />
                        </span>
                        <span className="cc-energy-traj-val">{w.average}/10</span>
                      </div>
                    ))}
                  </div>
                )}
                {summary.energySummary.depthNote && (
                  <div className="cc-energy-depth">{summary.energySummary.depthNote}</div>
                )}
                {summary.energySummary.associations.length > 0 && (
                  <div className="cc-energy-patterns">
                    <div className="cc-energy-patterns-title">Patterns in what you logged</div>
                    {summary.energySummary.associations.map(a => (
                      <div key={a.taskId} className={`cc-energy-pattern${a.higher ? ' up' : ''}`}>{a.text}</div>
                    ))}
                    <div className="cc-energy-caveat">{summary.energySummary.caveat}</div>
                  </div>
                )}
              </>
            ) : (
              <div className="cc-energy-nodata">
                You rated {summary.energySummary.ratedDayCount} {summary.energySummary.ratedDayCount === 1 ? 'day' : 'days'},
                which is not enough for an honest before-and-after. Forge will not estimate a change it cannot see —
                the habits you built still count, and your XP and score are unaffected.
              </div>
            )}
          </div>
        )}

        {/* Women's Hormone Health — the cycle-by-cycle result. The headline is the
            Life Impact Score: how much the cycle interfered with life, compared
            across cycles rather than judged from any single period. */}
        {summary.cycleSummary?.tracked && (
          <div className="cc-section">
            <div className="cc-section-title">Across Your Cycles</div>
            {summary.cycleSummary.cycles.length > 0 && (
              <div className="cc-cycles">
                {summary.cycleSummary.cycles.map(c => (
                  <div key={c.index} className="cc-cycle">
                    <div className="cc-cycle-title">Cycle {c.index}{c.stage ? ` · ${c.stage}` : ''}</div>
                    <div className="cc-cycle-impact">
                      {c.lifeImpact != null ? `Life Impact ${c.lifeImpact}/10` : 'Not enough data'}
                    </div>
                    <div className="cc-cycle-sub">
                      {c.days} logged {c.days === 1 ? 'day' : 'days'}
                      {c.avgPain != null ? ` · avg pain ${c.avgPain}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {summary.cycleSummary.enoughData && summary.cycleSummary.changes.length > 0 ? (
              <div className="cc-changes">
                {summary.cycleSummary.changes.map(c => (
                  <div key={c.key} className={`cc-change ${c.changed ? (c.improved ? 'improved' : 'worsened') : 'flat'}`}>
                    <div className="cc-change-label">{c.label}</div>
                    <div className="cc-change-values">{c.from} → {c.to}{c.unit ? ` ${c.unit}` : ''}</div>
                    <div className="cc-change-verdict">
                      {c.changed ? (c.improved ? 'Improved' : 'Worse') : 'Unchanged'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="cc-changes-sub">
                Not enough logged cycles to compare. Nothing here is estimated — a comparison
                needs at least two cycles with check-ins.
              </div>
            )}
            {summary.cycleSummary.safetyFlags?.length > 0 && (
              <div className="cc-safety">
                <div className="cc-safety-title">⚕️ Worth getting checked</div>
                {summary.cycleSummary.safetyFlags.map(f => (
                  <div key={f.id} className="cc-safety-flag">{f.text}</div>
                ))}
              </div>
            )}
            {summary.cycleSummary.persistentSymptoms && (
              <div className="cc-safety">
                <div className="cc-safety-title">If symptoms are still severe</div>
                <p className="cc-safety-body">
                  Your symptoms stayed significant across this challenge. That is worth taking to a
                  healthcare professional — conditions like endometriosis, adenomyosis, fibroids or
                  anaemia can cause this and are not fixable by habits alone.
                </p>
                <p className="cc-safety-body strong">
                  This is not a discipline problem and it does not mean you did the challenge wrong.
                </p>
              </div>
            )}
          </div>
        )}

        {summary.templateId === 'mental_training_phase' && (
          <div className="cc-cold-line">🚿 Cold Exposure Upgrade: <strong>
            {summary.coldExposureEnabled
              ? `Enabled from Day ${dayNumberForDate(summary.challengeStart, summary.coldExposureStartDate || summary.challengeStart)}`
              : 'Not Enabled'}
          </strong></div>
        )}

        {badgeDefs.length > 0 && (
          <div className="cc-badges">
            {badgeDefs.map(b => (
              <span key={b.id} className="cc-badge" title={b.desc}>{b.emoji} {b.label}</span>
            ))}
          </div>
        )}

        <div className="cc-stats-grid">
          {summary.hasKeystones && (
            <div className="cc-stat">
              <div className="cc-stat-value">{summary.keystonePct}%</div>
              <div className="cc-stat-label">Keystone habits</div>
            </div>
          )}
          <div className="cc-stat">
            <div className="cc-stat-value">{summary.perfectDays}</div>
            <div className="cc-stat-label">Perfect days</div>
          </div>
          <div className="cc-stat">
            <div className="cc-stat-value">{summary.daysLogged}</div>
            <div className="cc-stat-label">Days logged</div>
          </div>
          <div className="cc-stat">
            <div className="cc-stat-value">{summary.avgCompletion}%</div>
            <div className="cc-stat-label">Avg completion</div>
          </div>
        </div>

        <div className="cc-section">
          <div className="cc-section-title">Changes During This Challenge</div>
          <div className="cc-changes-sub">Compared with your pre-challenge baseline.</div>
          {summary.changes?.length > 0 ? (
            <>
              <div className="cc-changes">
                {summary.changes.map(c => (
                  <div key={c.key} className={`cc-change ${c.changed ? (c.improved ? 'improved' : 'worsened') : 'flat'}`}>
                    <div className="cc-change-label">
                      {c.label}
                      {c.limitedBaseline && <span className="cc-change-limited">Limited baseline data</span>}
                    </div>
                    <div className="cc-change-values">{c.from.toFixed(1)} → {c.to.toFixed(1)}</div>
                    <div className="cc-change-verdict">
                      {c.changed ? `${c.improved ? 'Improved' : 'Worsened'} by ${c.delta.toFixed(1)}` : 'No change'}
                    </div>
                  </div>
                ))}
              </div>
              {summary.trend?.length > 0 && (
                <details className="cc-trend">
                  <summary className="cc-trend-summary">Within-Challenge Trend</summary>
                  <div className="cc-trend-note">First half vs second half of this challenge — momentum inside the challenge, not overall change.</div>
                  {summary.trend.map(t => (
                    <div key={t.key} className="cc-trend-row">
                      <span>{t.label}</span>
                      <span className="cc-trend-values">{t.first.toFixed(1)} → {t.second.toFixed(1)}</span>
                      <span className={`cc-trend-delta ${t.changed ? (t.improved ? 'up' : 'down') : ''}`}>
                        {t.changed ? `${t.second > t.first ? '+' : '−'}${t.delta.toFixed(1)}` : '0.0'}
                      </span>
                    </div>
                  ))}
                </details>
              )}
            </>
          ) : (
            <div className="cc-changes-empty">Not enough pre-challenge data</div>
          )}
        </div>

        {reflectionWeeks.length > 0 && (
          <div className="cc-section">
            <div className="cc-section-title">Your weekly reflections</div>
            {reflectionWeeks.map(w => {
              const r = summary.reflections[w];
              return (
                <div key={w} className="cc-reflection">
                  <div className="cc-reflection-week">Week {w}</div>
                  {WEEKLY_REFLECTION_PROMPTS.filter(p => (r[p.key] || '').trim()).map(p => (
                    <div key={p.key} className="cc-reflection-line"><em>{p.label}</em> {r[p.key]}</div>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {summary.completionDate && (
          <div className="cc-date">Completed {formatDateShort(summary.completionDate)}</div>
        )}

        <div className="cc-actions">
          {onRetry && (
            <button className="btn btn-primary btn-full" onClick={onRetry}>Retry This Challenge</button>
          )}
          <button className={`btn btn-full ${onRetry ? 'btn-ghost' : 'btn-primary'}`} onClick={onStartNew}>Start New Challenge</button>
          <button className="btn btn-ghost btn-full" onClick={onViewArchive}>Review Performance / Archive</button>
          <button className="btn btn-ghost btn-full" onClick={onContinue} data-testid="cc-continue">
            {landedOn === BASELINE_COPY.everyday ? 'Continue in Everyday' : 'Return to Forge Daily'}
          </button>
          {/* The profile has already landed on its baseline; the other is one tap away. */}
          <p className="cc-landed" data-testid="cc-landed">{BASELINE_COPY.landedOn(landedOn)}</p>
          {baselineSwitch}
        </div>
      </div>
    </div>
  );
}

function RankLadderCard({ rankInfo, rankHistory = [], highestRank = 0 }) {
  const legends = [...rankHistory].sort((a, b) => a.rank - b.rank);
  const rewards = getUnlockedRewards(highestRank);
  return (
    <div className="rank-ladder-card">
      <div className="rank-details-title">🪜 Rank Ladder</div>
      <div className="rank-ladder-summary">
        <div className="rank-ladder-summary-row">
          <span className="rank-ladder-summary-label">Current rank</span>
          <span className="rank-ladder-summary-value">{rankInfo.current.name}</span>
        </div>
        <div className="rank-ladder-summary-row">
          <span className="rank-ladder-summary-label">Current XP</span>
          <span className="rank-ladder-summary-value">{rankInfo.xp.toLocaleString()}</span>
        </div>
        {rankInfo.next ? (
          <>
            <div className="rank-ladder-summary-row">
              <span className="rank-ladder-summary-label">Next rank</span>
              <span className="rank-ladder-summary-value">{rankInfo.next.name}</span>
            </div>
            <div className="rank-ladder-summary-row">
              <span className="rank-ladder-summary-label">XP to next rank</span>
              <span className="rank-ladder-summary-value">{rankInfo.xpToNext.toLocaleString()}</span>
            </div>
          </>
        ) : (
          <div className="rank-ladder-summary-row">
            <span className="rank-ladder-summary-label">Next rank</span>
            <span className="rank-ladder-summary-value">Max rank reached</span>
          </div>
        )}
      </div>
      <div className="xp-bar-track" style={{ marginBottom: 12 }}>
        <div className="xp-bar-fill" style={{ width: `${rankInfo.progress}%` }} />
      </div>
      <div className="rank-ladder-list">
        {RANKS.map(r => {
          const status = r.rank < rankInfo.highestRank ? 'done'
            : r.rank === rankInfo.highestRank ? 'current' : 'locked';
          return (
            <div key={r.rank} className={`rank-ladder-row ${status}`}>
              <span className="rank-ladder-status">
                {status === 'done' ? '✓' : status === 'current' ? '▶' : '🔒'}
              </span>
              <div className="rank-ladder-info">
                <div className="rank-ladder-name">{r.name}</div>
                <div className="rank-ladder-phil">{r.philosophy}</div>
                <div className="rank-ladder-desc">{r.desc}</div>
              </div>
              <span className="rank-ladder-xp">{r.minXP.toLocaleString()} XP</span>
            </div>
          );
        })}
      </div>

      {/* 🏛 Hall of Legends — every rank ever earned, permanently recorded */}
      <div className="hall-of-legends">
        <div className="rank-details-title">🏛 Hall of Legends</div>
        {legends.length === 0 ? (
          <p className="hall-empty">Your earned ranks will be recorded here forever.</p>
        ) : (
          <div className="hall-list">
            {legends.map(h => (
              <div key={h.rank} className="hall-row">
                <span className="hall-rank">#{h.rank}</span>
                <div className="hall-info">
                  <div className="hall-name">{h.name}</div>
                  {h.philosophy && <div className="hall-phil">{h.philosophy}</div>}
                </div>
                <div className="hall-meta">
                  <div className="hall-date">{h.date ? formatDateShort(h.date) : 'Earned'}</div>
                  <div className="hall-xp">{(h.lifetimeXP || 0).toLocaleString()} XP</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 🎁 Rewards unlocked (permanent, derived from highest rank reached) */}
      {rewards.length > 0 && (
        <div className="rank-rewards">
          <div className="rank-details-title">🎁 Rewards Unlocked</div>
          <div className="rank-rewards-list">
            {rewards.map(rw => (
              <div key={rw.rank} className="rank-reward-row">
                <span className="rank-reward-icon">{rw.icon}</span>
                <div className="rank-reward-info">
                  <div className="rank-reward-label">{rw.label}</div>
                  <div className="rank-reward-desc">{rw.desc}</div>
                </div>
                <span className="rank-reward-rank">{rw.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function RankDetailsCard({ rankInfo, challengeXP, archivedChallenges, longest, totalDone, comebackCompletions, missed }) {
  return (
    <div className="rank-details-card">
      <div className="rank-details-title">Rank Details</div>
      <div className="rank-details-grid">
        <div className="rank-detail-row">
          <span className="rank-detail-label">Current Rank</span>
          <span className="rank-detail-value">{rankInfo.current.name}</span>
        </div>
        {rankInfo.next && (
          <div className="rank-detail-row">
            <span className="rank-detail-label">Next Rank</span>
            <span className="rank-detail-value">{rankInfo.next.name}</span>
          </div>
        )}
        {/* Current XP leads and is the prominent figure: it is the number
            that moves, that ranks are measured against, and the one people
            actually mean when they ask how much XP they have. */}
        <div className="rank-detail-row primary">
          <span className="rank-detail-label">Current XP</span>
          <span className="rank-detail-value big">{rankInfo.xp.toLocaleString()}</span>
        </div>
        <div className="rank-detail-row">
          <span className="rank-detail-label">Challenge XP</span>
          <span className="rank-detail-value">{challengeXP.toLocaleString()}</span>
        </div>
        {archivedChallenges > 0 && (
          <div className="rank-detail-row">
            <span className="rank-detail-label">Past Challenges</span>
            <span className="rank-detail-value">{archivedChallenges}</span>
          </div>
        )}
        {rankInfo.next && (
          <div className="rank-detail-row">
            <span className="rank-detail-label">XP Until Next Rank</span>
            <span className="rank-detail-value">{rankInfo.xpToNext.toLocaleString()}</span>
          </div>
        )}
        <div className="rank-detail-row">
          <span className="rank-detail-label">Best Streak</span>
          <span className="rank-detail-value">{longest}d</span>
        </div>
        <div className="rank-detail-row">
          <span className="rank-detail-label">Perfect Days</span>
          <span className="rank-detail-value">{totalDone}</span>
        </div>
        {comebackCompletions > 0 && (
          <div className="rank-detail-row">
            <span className="rank-detail-label">Comebacks</span>
            <span className="rank-detail-value">{comebackCompletions}</span>
          </div>
        )}
      </div>

      {/* The rank floor, explained in full. It sits here rather than on the
          card because it is a paragraph about a rule that matters on the day
          it bites, and the card is read every day. */}
      {rankInfo.floored && (
        <p className="rank-details-floor xp-floor-row">
          🔒 {rankInfo.current.name} is permanently unlocked — your XP cannot fall below{' '}
          {rankInfo.floorXP.toLocaleString()}.
        </p>
      )}

      {/* The CURRENT challenge's missed days, on request. Tied to the live
          challenge, so it disappears when that challenge is archived — the
          permanent record then lives in XP History below. */}
      {missed?.missedDays > 0 && (
        <CurrentMissedDays missed={missed} />
      )}

      <XPHistory />

      <p className="rank-details-note">
        Your rank and achievements are permanent. If your Current XP goes down, you keep
        everything you have already unlocked.
      </p>
    </div>
  );
}

/** Missed days in the challenge that is running now. Collapsed by default. */
function CurrentMissedDays({ missed }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="cmd">
      <button className="cmd-toggle" onClick={() => setOpen(v => !v)} aria-expanded={open}>
        <span className="cmd-label">This challenge: {missed.missedDays} missed{' '}
          {missed.missedDays === 1 ? 'day' : 'days'}</span>
        <span className="cmd-amount">−{missed.totalPenalty.toLocaleString()} XP</span>
        <span className="cmd-caret">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <div className="cmd-list">
          {missed.missed.map(m => (
            <div key={m.dayNum} className="cmd-row">
              <span>Day {m.dayNum}</span>
              <span className="cmd-date">{formatDateShort(m.date)}</span>
              <span className="cmd-row-amount">−{m.penalty.toLocaleString()} XP</span>
            </div>
          ))}
          <p className="cmd-note">
            Today isn&apos;t counted — the day isn&apos;t over yet.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Transformation report (Fat Loss Challenge completion reward) ────────────

function TransformationReport({
  days, duration, totalDone, challengeXP, getDayCompletion,
  meta = null, profileId = null, tasks = [], sessions = [],
}) {
  const nums = Object.keys(days).map(Number).sort((a, b) => a - b);
  const withWeight = nums.filter(n => (days[n]?.weight || 0) > 0);
  const withWaist  = nums.filter(n => (days[n]?.waist  || 0) > 0);
  const firstW = withWeight.length ? days[withWeight[0]].weight : null;
  const lastW  = withWeight.length > 1 ? days[withWeight[withWeight.length - 1]].weight : null;
  const firstWaist = withWaist.length ? days[withWaist[0]].waist : null;
  const lastWaist  = withWaist.length > 1 ? days[withWaist[withWaist.length - 1]].waist : null;
  const photoDays  = nums.filter(n => days[n]?.tasks?.fl_photo).length;
  const daysLogged = nums.length;
  const avgCompletion = duration
    ? Math.round(Array.from({ length: duration }, (_, i) => getDayCompletion(i + 1)).reduce((s, v) => s + v, 0) / duration)
    : 0;
  const weightDelta = firstW != null && lastW != null ? Math.round((lastW - firstW) * 10) / 10 : null;
  const waistDelta  = firstWaist != null && lastWaist != null ? Math.round((lastWaist - firstWaist) * 10) / 10 : null;
  const fmtDelta = (d, unit) => `${d > 0 ? '+' : ''}${d} ${unit}`;

  const hard = FLH.isFatLossHard(meta);
  // Per-habit adherence, counted from what was actually logged.
  const daysWith = (taskId) => nums.filter(n => days[n]?.tasks?.[taskId]).length;
  const sessionCount = (type) => (sessions || []).filter(x => x.type === type).length;
  const bonus = meta?.completionBonusXP ?? 500;
  const badgeLabel = 'Body Fat Slayer';

  return (
    <div className="transform-report">
      <div className="transform-report-title">
        🏆 {hard ? 'Hard Mode Complete' : 'Your Transformation Report'}
      </div>
      <p className="transform-report-sub">
        {duration} days done.{' '}
        {hard
          ? 'Here is what you actually did — and your own before and after.'
          : `Put your Day 1 and Day ${duration} photos side by side — that's your before and after.`}
      </p>

      {hard && profileId && <TransformationPhotos profileId={profileId} duration={duration} />}

      <div className="transform-grid">
        <div className="transform-cell">
          <div className="transform-cell-label">Weight change</div>
          <div className="transform-cell-value">{weightDelta != null ? fmtDelta(weightDelta, 'lb') : '—'}</div>
          {firstW != null && lastW != null && (
            <div className="transform-cell-detail">{firstW} → {lastW} lb</div>
          )}
        </div>
        <div className="transform-cell">
          <div className="transform-cell-label">Est. body fat change</div>
          <div className="transform-cell-value">{weightDelta != null ? `~${fmtDelta(weightDelta, 'lb')}` : '—'}</div>
          <div className="transform-cell-detail">
            {weightDelta != null
              ? 'rough estimate from scale weight — protein + lifting keep more of it fat'
              : 'no scale needed — your waist and photos are the measurement'}
          </div>
        </div>
        <div className="transform-cell">
          <div className="transform-cell-label">Waist change</div>
          <div className="transform-cell-value">{waistDelta != null ? fmtDelta(waistDelta, 'in') : '—'}</div>
          {firstWaist != null && lastWaist != null && (
            <div className="transform-cell-detail">{firstWaist}&quot; → {lastWaist}&quot;</div>
          )}
        </div>
        <div className="transform-cell">
          <div className="transform-cell-label">Progress photos</div>
          <div className="transform-cell-value">{photoDays}/{duration}</div>
        </div>
        {hard && (
          <>
            <div className="transform-cell">
              <div className="transform-cell-label">Protein target hit</div>
              <div className="transform-cell-value">{daysWith('fl_protein')}/{duration}</div>
              <div className="transform-cell-detail">days · the keystone habit</div>
            </div>
            <div className="transform-cell">
              <div className="transform-cell-label">10k steps hit</div>
              <div className="transform-cell-value">{daysWith('fl_steps')}/{duration}</div>
              <div className="transform-cell-detail">days at {FLH.STEP_TARGET.toLocaleString()}+</div>
            </div>
            <div className="transform-cell">
              <div className="transform-cell-label">90% fullness held</div>
              <div className="transform-cell-value">{daysWith('fl_fullness')}/{duration}</div>
              <div className="transform-cell-detail">days · no calories counted</div>
            </div>
            <div className="transform-cell">
              <div className="transform-cell-label">Sleep target hit</div>
              <div className="transform-cell-value">{daysWith('fl_sleep')}/{duration}</div>
              <div className="transform-cell-detail">days at {FLH.SLEEP_TARGET.min}–{FLH.SLEEP_TARGET.max}h</div>
            </div>
            <div className="transform-cell">
              <div className="transform-cell-label">Lifting sessions</div>
              <div className="transform-cell-value">{sessionCount('lifting')}</div>
              <div className="transform-cell-detail">target {3 * Math.ceil(duration / 7)}</div>
            </div>
            <div className="transform-cell">
              <div className="transform-cell-label">Cardio sessions</div>
              <div className="transform-cell-value">{sessionCount('zone2') + sessionCount('intervals')}</div>
              <div className="transform-cell-detail">
                {sessionCount('zone2')} Zone 2–3 · {sessionCount('intervals')} interval
              </div>
            </div>
          </>
        )}
        <div className="transform-cell">
          <div className="transform-cell-label">Days logged</div>
          <div className="transform-cell-value">{daysLogged}/{duration}</div>
          <div className="transform-cell-detail">{totalDone} perfect · {avgCompletion}% avg</div>
        </div>
        <div className="transform-cell">
          <div className="transform-cell-label">XP earned</div>
          <div className="transform-cell-value">{challengeXP.toLocaleString()}</div>
          <div className="transform-cell-detail">incl. +{bonus.toLocaleString()} completion reward</div>
        </div>
      </div>
      <div className="transform-badge-row">🗡️ Badge earned: <strong>{badgeLabel}</strong></div>
      {hard && (
        <div className="transform-notice">
          Forge has no validated body-composition measurement, so it will not tell you your body-fat
          percentage changed by a number. What is above is what you logged, plus your own photos and
          waist measurement — which is the honest version.
        </div>
      )}
      <p className="transform-report-note">
        {hard ? FLH.WHAT_YOU_MAY_NOTICE.disclaimer
          : 'Numbers are estimates from your logs. Results vary depending on starting body fat, adherence, calorie intake, and individual response.'}
      </p>
    </div>
  );
}

function ComebackCard({ dayNum, comebackMode, setback, onStart, onDismiss, onComplete }) {
  useEffect(() => {
    if (comebackMode?.active && comebackMode.dayStart != null && dayNum >= comebackMode.dayStart + 3) {
      onComplete(comebackMode.dayStart);
    }
  }, [dayNum, comebackMode, onComplete]);

  if (comebackMode?.active) {
    const elapsed = dayNum - (comebackMode.dayStart || dayNum);
    const phase = Math.min(elapsed, 2);
    const phases = [
      { label: 'Day 1', desc: 'Minimum Warrior Day — just show up', icon: '🚶' },
      { label: 'Day 2', desc: 'Normal tasks, lower intensity', icon: '💪' },
      { label: 'Day 3', desc: 'Full challenge — back in full', icon: '🔥' },
    ];
    return (
      <div className="comeback-card active">
        <div className="comeback-header">
          <span className="comeback-icon">↩️</span>
          <div>
            <div className="comeback-title">Comeback Mode — Day {Math.min(phase + 1, 3)} of 3</div>
            <div className="comeback-sub">Keep going. You&apos;re building something.</div>
          </div>
        </div>
        <div className="comeback-phases">
          {phases.map((p, i) => (
            <div
              key={i}
              className={`comeback-phase${i < phase ? ' done' : i === phase ? ' current' : ''}`}
            >
              <span>{p.icon}</span>
              <div>
                <div className="comeback-phase-label">{p.label}</div>
                <div className="comeback-phase-desc">{p.desc}</div>
              </div>
              {i < phase && <span className="comeback-check">✓</span>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!setback.hasSetback) return null;
  return (
    <div className="comeback-card">
      <div className="comeback-header">
        <span className="comeback-icon">↩️</span>
        <div>
          <div className="comeback-title">You&apos;re not starting over.</div>
          <div className="comeback-sub">You&apos;re returning.</div>
        </div>
      </div>
      <p className="comeback-body">
        {setback.incompleteDays} of your last 7 days were incomplete.
        A 3-day comeback plan gets you back to full pace — without resetting your challenge.
      </p>
      <div className="comeback-actions">
        <button className="btn btn-primary comeback-start-btn" onClick={onStart}>
          Start Comeback Mode
        </button>
        <button className="btn btn-ghost comeback-dismiss-btn" onClick={onDismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}

export default function Dashboard({ setView, onOpenFutureSelf = null, onReadPastSelf = null, onOpenPaths = null }) {
  const {
    activeProfile, profile, profiles, days, allDays, archives, todayStr,
    getChallengeMeta, getDayNumber, getRawDayNumber, getDayCompletion, getStreak, getLongestStreak, getWeeklyRequirements,
    startChallenge, isForgeDaily, isEveryday, completeChallenge, dismissCompletion, startForgeDaily, startEveryday,
    isChallengeScheduled,
    setActiveProfile,
    startComeback, dismissComeback, completeComeback,
    getLaneInfo, promoteSupportToPrimary, clearPrimaryChoice, LANE,
    getRankState, clearPendingRankUp, getCurrentMissedDays,
  } = useApp();

  const [showSwitch, setShowSwitch] = useState(false);
  const [showRankDetails, setShowRankDetails] = useState(false);
  const [showRankLadder, setShowRankLadder] = useState(false);
  const [xpAnim, setXpAnim] = useState(null);
  const [rankCeremony, setRankCeremony] = useState(null);
  const prevXpRef = useRef(null);
  const rankHandledRef = useRef({}); // { [profileId]: rank } — guards duplicate triggers this session

  const meta        = getChallengeMeta();
  // Everyday is the other baseline: no challenge, and no XP either way.
  const everyday    = isEveryday();
  const isBaseline  = isForgeDaily() || everyday;
  const duration    = meta.durationDays || 75;
  const dayNum    = getDayNumber();
  const streak    = getStreak();
  const longest   = getLongestStreak();
  const todayPct  = dayNum ? getDayCompletion(dayNum) : 0;
  const totalDone = dayNum
    ? Array.from({ length: dayNum }, (_, i) => i + 1).filter(n => getDayCompletion(n) === 100).length
    : 0;

  // Challenge Combination: the optional second lane. Null for the overwhelming
  // majority of profiles, which then render exactly as they always have.
  const supportInfo = getLaneInfo(LANE.SUPPORT);
  const primaryChoice = profile?.pendingPrimaryChoice || null;

  const otherProfile = activeProfile === 'me' ? 'girlfriend' : 'me';

  const profileArchives = archives[activeProfile] || [];
  // The live segment, converted to the ladder Lifetime XP is on. Era-1 attempts
  // store XP in units a tenth the size, and `computeXPBreakdown` scales exactly
  // this segment by exactly this factor on its way into Lifetime XP — so Challenge
  // XP and today's movement now quote the same currency as the balance they move.
  const xpScale    = scaleOfMeta(meta);
  const xpd        = (stored) => displayXP(stored, xpScale);
  const challengeXP = xpd(dayNum
    ? computeTotalXP(allDays, profiles, activeProfile, getDayCompletion, dayNum, dayNum).total
    : 0);
  // Rank and Lifetime XP come from the ONE normalized rank state (see
  // utils/rank.js): effective XP is the calculated total clamped up to the
  // permanent floor of the highest rank ever unlocked. Home never derives its
  // own figure, so it can never disagree with Settings, the Ladder or a
  // notification.
  const rankInfo   = getRankState();
  const lifetimeXP = rankInfo.xp;
  const rawTodayXP = dayNum ? computeTodayXP(allDays, profiles, activeProfile, getDayCompletion, dayNum) : { gained: 0, lost: 0, streakBonus: 0 };
  const todayXP  = {
    ...rawTodayXP,
    gained: xpd(rawTodayXP.gained), lost: xpd(rawTodayXP.lost),
    streakBonus: xpd(rawTodayXP.streakBonus),
  };

  // Badges are lifetime achievements: current challenge + everything archived
  const rawBadges = dayNum ? computeBadges(allDays, profiles, activeProfile, getDayCompletion, dayNum) : [];
  const badgeIds  = new Set(rawBadges.map(b => b.id));
  for (const arch of profileArchives) {
    for (const id of arch.badges || []) badgeIds.add(id);
    // Completion badge for archived challenges that reached their final day
    if (arch.challenge?.badgeId && arch.endDayNum >= (arch.challenge.durationDays || 75)) {
      badgeIds.add(arch.challenge.badgeId);
    }
  }
  // Rank-gated badge — resolved from the central ladder, never a hardcoded
  // threshold, and from the permanent rank so losing XP cannot revoke it.
  if (rankInfo.highestRank >= (RANKS.find(r => r.name === 'True Warrior')?.rank ?? Infinity)) {
    badgeIds.add('true_warrior_rank');
  }
  const challengeDone = !!(dayNum && !isBaseline && dayNum >= duration);
  if (challengeDone && meta.badgeId) badgeIds.add(meta.badgeId);
  const badges = BADGE_DEFS.filter(b => badgeIds.has(b.id));

  // Retry the just-completed challenge at the same difficulty.
  function handleRetry() {
    const s = profile?.lastCompletion;
    const tpl = s?.templateId ? getTemplateById(s.templateId) : null;
    if (tpl && tpl.start_flow === 'variant' && s.variant && tpl.variants?.[s.variant]?.start_tasks) {
      // A retried Mental Training Phase is a new attempt, so it trains with the
      // six practices. A length the finished attempt took as the recommendation
      // becomes today's recommendation; a length it chose (or never recorded)
      // is kept while the mode allows it.
      const training = tpl.id === MENTAL_TRAINING_TEMPLATE
        ? retryTrainingConfig(s.variant, s.mentalTrainingMinutes, s.mentalTrainingSource)
        : null;
      startChallenge(undefined, {
        challenge: {
          templateId: tpl.id, name: tpl.challenge_name, emoji: tpl.emoji, variant: s.variant,
          durationDays: s.durationDays, templateVersion: tpl.template_version || 1,
          // Retry keeps the same duration, so the bonus matches that duration.
          rewardXP: tpl.rewards?.xp || 0, completionBonusXP: getCompletionBonusForDuration(tpl, s.durationDays),
          passingScore: tpl.passing_score ?? DEFAULT_PASSING_SCORE, keystoneRequirement: tpl.keystone_requirement ?? DEFAULT_KEYSTONE_REQUIREMENT,
          badgeId: tpl.rewards?.badge_id || null,
          ...(training ? { mentalTraining: training } : {}),
        },
        tasks: applyTrainingSetup(tpl.variants[s.variant].start_tasks, training),
        bonusMissions: tpl.bonus_missions || [],
      });
    } else if (s?.templateId === DISCIPLINE_75_META.templateId) {
      startChallenge(undefined, {
        challenge: { ...DISCIPLINE_75_META },
        tasks: discipline75Tasks(activeProfile),
        bonusMissions: tpl?.bonus_missions || [],
      });
    } else {
      // Anything else (a configured challenge, an unknown template) cannot be
      // rebuilt from the summary alone, and Forge never substitutes a different
      // challenge for the one the user asked to retry. Send them to the library
      // to start it deliberately instead.
      setView('challenges');
      return;
    }
    setView('today');
  }

  // "Start New Challenge" navigates to the Challenge Library and nothing else.
  // Choosing a challenge, configuring it and confirming it are separate,
  // deliberate steps that happen there — no challenge is ever activated here.
  function goToLibrary() {
    if (profile?.lastCompletion) dismissCompletion();
    setView('challenges');
  }

  // Top insight preview — highest-priority bottleneck from the last 7 days
  // (merged across archived + active challenges, same data Insights uses)
  const timeline = buildTimeline(profile, days, profileArchives);
  const avg7Home = computeAveragesFromEntries(entriesInLastNDays(timeline, 7));
  const topInsight = getPriorityBottleneck(avg7Home, profile?.sleepTarget ?? 8);

  // Home's own derivations: consistency, dated wins and the milestones that are
  // closest. All of it reads stored records — see utils/homeSummary.js, which
  // leaves out anything Forge cannot actually measure rather than estimating it.
  const segments    = buildSegments(profile, days, profileArchives);
  const consistency = recentConsistency(segments, todayStr);
  const wins        = recentWins({
    segments,
    rankHistory: profile?.rankHistory || [],
    todayStr,
    limit: 5,
    penaltiesOn: profile?.xpPenalties !== false,
  });
  const milestones  = nextMilestones({ rankState: rankInfo, earnedBadgeIds: badgeIds, streak });

  // Today's habit count for the active lane, read from the same task list and
  // day record Today reads — one tap on a shared habit counts for both lanes.
  const habitCount = (() => {
    if (!dayNum) return null;
    const list = (profile?.tasks || []).filter(
      t => !Array.isArray(t.challenges) || t.challenges.includes('primary'));
    if (!list.length) return null;
    const rec = (allDays[activeProfile] || {})[dayNum] || null;
    return { total: list.length, done: list.filter(t => rec?.tasks?.[t.id]).length };
  })();

  const weeklyNow   = getWeeklyRequirements();
  // The raw day marks the boundary between finalised days and the one in
  // progress, exactly as the Challenge Score uses it.
  const setback     = dayNum
    ? detectSetback(allDays, activeProfile, getDayCompletion, dayNum, getRawDayNumber())
    : { hasSetback: false };
  const comebackMode = profile?.comebackMode || { active: false, dayStart: null, dismissedAt: null };
  const comebackCompletions = (profile?.comebackHistory || []).filter(cb => cb.completed).length;

  const showComebackCard = !!(comebackMode.active || (
    setback.hasSetback &&
    !comebackMode.active &&
    (comebackMode.dismissedAt == null || dayNum > comebackMode.dismissedAt + 3)
  ));

  // XP float animation on gain
  useEffect(() => {
    if (prevXpRef.current !== null && lifetimeXP > prevXpRef.current) {
      const diff = lifetimeXP - prevXpRef.current;
      setXpAnim({ key: Date.now(), text: `+${diff.toLocaleString()}` });
    }
    prevXpRef.current = lifetimeXP;
  }, [lifetimeXP]);

  // Lifetime Rank ceremony. The UNLOCK itself is persisted by the state layer
  // (AppContext), which is what makes it durable and idempotent — this only
  // presents the celebration for an unlock that already happened. A profile
  // baselined from pre-existing evidence sets no marker, so an already-earned
  // rank is never celebrated retroactively.
  useEffect(() => {
    if (!activeProfile) return;
    const pending = profile?.pendingRankUp;
    if (!pending || rankHandledRef.current[activeProfile] === pending.toRank) return;
    rankHandledRef.current[activeProfile] = pending.toRank;
    const growth = computeGrowthSummary(timeline, { streak });
    const letter = meta.futureSelfLetter
      || [...profileArchives].reverse().map(a => a.challenge?.futureSelfLetter).find(Boolean)
      || null;
    setRankCeremony({
      fromRank: pending.fromRank,
      toRank: pending.toRank,
      growth,
      futureSelf: buildFutureSelfMessage(letter),
      reward: getRankReward(pending.toRank),
    });
    clearPendingRankUp(activeProfile);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile, profile?.pendingRankUp?.toRank]);

  // Challenge Complete screen takes priority — shown once after a challenge ends.
  // "Changes During This Challenge" is always DERIVED from the archived day
  // records plus the surrounding history, never read from the stored snapshot:
  // older snapshots were built by superseded algorithms (single-day, then
  // first-half-vs-second-half), so recomputing keeps every completion — new or
  // old — on the current pre-challenge-baseline model. Purely derived: neither
  // the snapshot nor any raw log is modified.
  const completionSummary = (() => {
    const s = profile?.lastCompletion;
    if (!s) return s;
    const completedArchives = profileArchives.filter(a => a?.completed);
    const arch = [...completedArchives].reverse().find(a => !s.challengeStart || a.challengeStart === s.challengeStart)
      || completedArchives[completedArchives.length - 1];
    if (!arch) return s;
    const res = computeChallengeChanges(arch.days || {}, arch.endDayNum || 0, {
      challengeStart: arch.challengeStart,
      historyEntries: timeline,
    });
    return {
      ...s,
      changes: res.changes,
      changesHasBaseline: res.hasBaseline,
      changesLimited: res.limited,
      trend: computeWithinChallengeTrend(arch.days || {}, arch.endDayNum || 0),
    };
  })();

  if (completionSummary) {
    return (
      <>
        {/* The primary finished while a support challenge was still running.
            The three options are offered here, on the completion screen the user
            actually sees — Forge never promotes or ends anything on their behalf. */}
        {primaryChoice && supportInfo && (
          <div className="primary-choice-card">
            <div className="pc-title">🏁 {primaryChoice.finishedName} is complete</div>
            <p className="pc-body">
              {primaryChoice.supportEmoji} <strong>{primaryChoice.supportName}</strong> is still
              running and its progress is safe. What do you want as your primary goal now?
            </p>
            <button className="btn btn-primary btn-full" onClick={() => promoteSupportToPrimary()}>
              Promote {primaryChoice.supportName} to Primary
            </button>
            <button className="btn btn-secondary btn-full" onClick={() => { clearPrimaryChoice(); goToLibrary(); }}>
              Choose a new Primary Challenge
            </button>
            <button className="btn btn-ghost btn-full" onClick={() => clearPrimaryChoice()}>
              Continue with no Primary for now
            </button>
          </div>
        )}
        <ChallengeComplete
          summary={completionSummary}
          onStartNew={() => goToLibrary()}
          onViewArchive={() => setView('settings')}
          onContinue={() => dismissCompletion()}
          onRetry={profile.lastCompletion?.templateId ? handleRetry : null}
          landedOn={isEveryday() ? BASELINE_COPY.everyday : BASELINE_COPY.forgeDaily}
          baselineSwitch={<BaselineSwitch variant="button" />}
        />
      </>
    );
  }

  // SCHEDULED attempt: Day 1 has not arrived. Show the pre-start state only —
  // no day number, no tasks, no score, no XP. Nothing has begun yet.
  if (isChallengeScheduled()) {
    return (
      <div className="dashboard">
        <BuildBanner />
        <div className="dash-top">
          <div className="dash-profile-info">
            <span className="dash-emoji">{profile?.emoji}</span>
            <div>
              <h2>{profile?.name}</h2>
              <p className="text-muted dash-challenge-label">
                {meta.emoji} {meta.name} · Scheduled
              </p>
            </div>
          </div>
          <button className="dash-switch-btn" onClick={() => setActiveProfile(otherProfile)}>
            Switch
          </button>
        </div>
        <ScheduledStartCard onChangeChallenge={() => setView('challenges')} />
        <TrainingLengthChoice key={activeProfile} />
        {/* A Path does not wait for a challenge to start. */}
        {onOpenPaths && <HomePathCard onOpen={onOpenPaths} />}
        {/* The days before a challenge starts are when people most want to write. */}
        {onOpenFutureSelf && (
          <HomeFutureSelfCard onOpen={onOpenFutureSelf} onRead={onReadPastSelf} />
        )}
      </div>
    );
  }

  if (!profile?.challengeStart) {
    return (
      <div className="dashboard">
        <BuildBanner />
        <div className="dash-top">
          <div className="dash-profile-info">
            <span className="dash-emoji">{profile?.emoji}</span>
            <div>
              <h2>{profile?.name}</h2>
              <p className="text-muted">No Active Challenge</p>
            </div>
          </div>
          <button className="dash-switch-btn" onClick={() => setActiveProfile(otherProfile)}>
            Switch
          </button>
        </div>

        {/* Rank, achievements and past wins are LIFETIME things. They do not
            belong to the challenge that just ended, and blanking them between
            attempts told a True Warrior with 75,000 XP and a shelf of badges
            that they had nothing — at exactly the moment they are deciding
            whether to start again. What is genuinely absent is the challenge,
            so that is the only card replaced. */}
        <div style={{ position: 'relative' }}>
          <RankCard
            rankInfo={rankInfo}
            challengeXP={challengeXP}
            todayXP={todayXP}
            onToggleDetails={() => setShowRankDetails(v => !v)}
            showDetails={showRankDetails}
            onToggleLadder={() => setShowRankLadder(v => !v)}
            showLadder={showRankLadder}
          />
        </div>
        {showRankLadder && (
          <RankLadderCard
            rankInfo={rankInfo}
            rankHistory={profile?.rankHistory || []}
            highestRank={rankInfo.highestRank}
          />
        )}
        {showRankDetails && (
          <RankDetailsCard
            rankInfo={rankInfo}
            missed={getCurrentMissedDays()}
            challengeXP={challengeXP}
            archivedChallenges={profileArchives.length}
            longest={longest}
            totalDone={totalDone}
            comebackCompletions={comebackCompletions}
          />
        )}

        {/* First start (decision 3): the person chooses what to run between
            challenges, Everyday or Forge Daily, with what each means beside it.
            Neither is preselected; a challenge is a third, separate choice. */}
        <div className="start-challenge" data-testid="first-start">
          <div className="start-challenge-emoji">🔥</div>
          <h2>No Active Challenge</h2>
          <p>{BASELINE_COPY.firstStartLead}</p>
          <div className="baseline-option" data-testid="option-everyday">
            <div className="bo-name">🌿 {BASELINE_COPY.everyday}</div>
            <p className="bo-what">{BASELINE_COPY.everydayWhat}</p>
            <button className="btn btn-secondary btn-full" onClick={() => startEveryday()} data-testid="start-everyday">
              🌿 {BASELINE_COPY.startEveryday}
            </button>
          </div>
          <div className="baseline-option" data-testid="option-forge-daily">
            <div className="bo-name">🔥 {BASELINE_COPY.forgeDaily}</div>
            <p className="bo-what">{BASELINE_COPY.forgeDailyWhat}</p>
            <ForgeDailyPenaltyNote
              penaltiesOn={profile?.xpPenalties !== false}
              missedDayXP={forgeDailyMissedDayXP(null)}
              running={false}
            />
            <button className="btn btn-secondary btn-full" onClick={() => startForgeDaily()} data-testid="start-forge-daily">
              🔥 Start Forge Daily
            </button>
          </div>
          <button className="btn btn-primary btn-full" onClick={() => goToLibrary()}>
            Start New Challenge
          </button>
        </div>

        {/* A Path needs no challenge, and earns or costs no XP. */}
        {onOpenPaths && <HomePathCard onOpen={onOpenPaths} />}

        <ConsistencyCard
          consistency={consistency}
          streak={streak}
          longest={longest}
          onOpenCalendar={() => setView('insights')}
        />
        <AchievementsCard badges={badges} milestones={milestones} />
        <RecentWins wins={wins} />
        {/* Writing to yourself does not need a challenge to be running. */}
        {onOpenFutureSelf && (
          <HomeFutureSelfCard onOpen={onOpenFutureSelf} onRead={onReadPastSelf} />
        )}
      </div>
    );
  }

  const isDone = !isBaseline && dayNum >= duration;
  const isFinalDay = !isBaseline && dayNum === duration;
  const prevDay = dayNum ? dayNum - 1 : null;
  const prevPct = prevDay ? getDayCompletion(prevDay) : 100;
  const showWarning = prevDay && prevPct < 100 && prevDay > 0;

  return (
    <div className="dashboard">
      <BuildBanner />
      {rankCeremony && (
        <RankUpCeremony
          fromRank={rankCeremony.fromRank}
          toRank={rankCeremony.toRank}
          growth={rankCeremony.growth}
          futureSelf={rankCeremony.futureSelf}
          reward={rankCeremony.reward}
          onClose={() => setRankCeremony(null)}
        />
      )}
      <div className="dash-top">
        <div className="dash-profile-info">
          <span className="dash-emoji">{profile.emoji}</span>
          <div>
            <h2>{profile.name}</h2>
            <p className="text-muted dash-challenge-label">
              {isBaseline
                ? `${meta.emoji} ${everyday ? 'Everyday' : 'Forge Daily'}`
                : `${meta.emoji} Active Challenge: ${meta.name}${meta.variant ? ` · ${capMode(meta.variant)}` : ''}`}
            </p>
          </div>
        </div>
        <button className="dash-switch-btn" onClick={() => setActiveProfile(otherProfile)}>
          Switch
        </button>
      </div>

      {/* Everyday: no challenge, and nothing earned or lost. No penalty note,
          because there are no penalties to describe. */}
      {everyday && (
        <div className="no-challenge-banner" data-testid="everyday-banner">
          <div className="ncb-text">
            <strong>Everyday: no XP earned or lost.</strong> Your rank and Lifetime XP stay where they are.
            <BaselineSwitch />
          </div>
          <button className="btn btn-primary" onClick={() => goToLibrary()}>Start New Challenge</button>
        </div>
      )}

      {/* No Active Challenge banner (Forge Daily baseline) */}
      {isBaseline && !everyday && (
        <div className="no-challenge-banner">
          <div className="ncb-text">
            <strong>No Active Challenge.</strong> Continue building yourself with Forge Daily.
            <ForgeDailyPenaltyNote
              penaltiesOn={profile?.xpPenalties !== false}
              missedDayXP={forgeDailyMissedDayXP(meta)}
              running
            />
            {/* The non-punitive alternative, always one tap away (Everyday). */}
            <BaselineSwitch />
          </div>
          <button className="btn btn-primary" onClick={() => goToLibrary()}>Start New Challenge</button>
        </div>
      )}

      {/* Returning after a gap — temporary, once per gap. */}
      <WelcomeBack />

      {/* Standard Mental Training saved at 15 minutes — asked once, never assumed. */}
      <TrainingLengthChoice key={activeProfile} />

      {/* 1. Where you stand */}
      <div style={{ position: 'relative' }}>
        <RankCard
          rankInfo={rankInfo}
          challengeXP={challengeXP}
          todayXP={todayXP}
          onToggleDetails={() => setShowRankDetails(v => !v)}
          showDetails={showRankDetails}
          onToggleLadder={() => setShowRankLadder(v => !v)}
          showLadder={showRankLadder}
          xpNeutral={everyday}
        />
        {xpAnim && (
          <div key={xpAnim.key} className="xp-float">{xpAnim.text} XP</div>
        )}
      </div>

      {/* Rank ladder (expandable) */}
      {showRankLadder && (
        <RankLadderCard
          rankInfo={rankInfo}
          rankHistory={profile.rankHistory || []}
          highestRank={rankInfo.highestRank}
        />
      )}

      {/* Rank details (expandable) */}
      {showRankDetails && (
        <RankDetailsCard
          rankInfo={rankInfo}
          missed={getCurrentMissedDays()}
          challengeXP={challengeXP}
          archivedChallenges={profileArchives.length}
          longest={longest}
          totalDone={totalDone}
          comebackCompletions={comebackCompletions}
        />
      )}

      {/* 2. Showing up, over the last seven days */}
      <ConsistencyCard
        consistency={consistency}
        streak={streak}
        longest={longest}
        onOpenCalendar={() => setView('insights')}
      />

      {/* 3. What is running, and the way into it */}
      <HomeChallengeCard
        meta={meta}
        dayNum={dayNum}
        duration={duration}
        baseline={isBaseline}
        baselineName={everyday ? 'Everyday' : 'Forge Daily'}
        habitsDone={habitCount?.done ?? null}
        habitsTotal={habitCount?.total ?? null}
        todayPct={todayPct}
        supportInfo={supportInfo}
        onOpenChallenge={() => setView('challenges')}
        onGoToday={() => setView('today')}
      />

      {/* 3b. The Path in focus, beside whatever challenge is running. */}
      {onOpenPaths && <HomePathCard onOpen={onOpenPaths} />}

      {/* 4. Score, grading and projection — present in full, folded small */}
      <MuscleBuildingPanel />
      <HormoneHealthPanel />
      <EnergyResetPanel />
      <FatLossHardPanel />
      <ChallengePerformance setView={setView} compact />
      <SupportProgress />

      {/* 5. What you have earned, and what is close */}
      <AchievementsCard badges={badges} milestones={milestones} />

      {/* 6. What you have actually done lately */}
      <RecentWins wins={wins} />

      {/* Your own words — the way in to Letters to My Future Self */}
      {onOpenFutureSelf && (
        <HomeFutureSelfCard onOpen={onOpenFutureSelf} onRead={onReadPastSelf} />
      )}

      {/* Quote of the Day — identity and motivation live on Home */}
      <QuoteOfTheDay />

      {isDone && meta.templateId !== 'fat_loss_phase' && (
        <div className="challenge-complete">
          <h3>🏆 Challenge Complete!</h3>
          <p>You finished all {duration} days. Incredible!</p>
        </div>
      )}

      {/* Fat Loss Challenge completion reward: before/after transformation report */}
      {isDone && meta.templateId === 'fat_loss_phase' && (
        <TransformationReport
          days={days}
          duration={duration}
          totalDone={totalDone}
          challengeXP={challengeXP}
          getDayCompletion={getDayCompletion}
          meta={meta}
          profileId={activeProfile}
          tasks={profile?.tasks || []}
          sessions={profile?.weeklySessions || []}
        />
      )}

      {showWarning && !isDone && !everyday && (
        <div className="warn-banner">
          ⚠️ Day {prevDay} wasn&apos;t fully completed — you can still edit it with the Day Selector on the Today tab.
        </div>
      )}

      {/* Comeback card */}
      {!isDone && showComebackCard && !everyday && (
        <ComebackCard
          dayNum={dayNum}
          comebackMode={comebackMode}
          setback={setback}
          onStart={() => startComeback(dayNum)}
          onDismiss={() => dismissComeback(dayNum)}
          onComplete={(startDay) => completeComeback(startDay)}
        />
      )}

      {/* Final-day: let the user finish the challenge now */}
      {isFinalDay && (
        <button className="btn btn-primary btn-full" style={{ marginBottom: 14 }} onClick={() => completeChallenge()}>
          🏁 Finish Challenge
        </button>
      )}

      {/* The weekly-requirement line (Fat Loss only) stays on Home: it is the
          one challenge figure that is neither a score nor a day count. */}
      {!isBaseline && weeklyNow?.supported && weeklyNow.current && (
        <div className="section-card wr-home-wrap">
          <div className="wr-home">
            <span>This Week</span>
            {weeklyNow.current.requirements.map(r => (
              <span key={r.id}>{r.icon} <strong>{r.done} / {r.target}</strong> {r.id === 'lifting' ? 'lifts' : 'Zone 2'}</span>
            ))}
          </div>
        </div>
      )}

      {/* Top insight preview */}
      {topInsight?.bottleneck && (
        <button className="ins-preview-card" onClick={() => setView('insights')}>
          <span className="ins-preview-emoji">{topInsight.emoji}</span>
          <div className="ins-preview-body">
            <div className="ins-preview-title">Top Insight · {topInsight.label}</div>
            <div className="ins-preview-msg">{topInsight.coachMsg}</div>
          </div>
          <span className="ins-preview-arrow">→</span>
        </button>
      )}

    </div>
  );
}
