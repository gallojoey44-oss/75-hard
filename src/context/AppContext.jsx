import { createContext, useContext, useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { getTodayStr, getDayNumberFromStart, getDateForDayNumber, dayNumberForDate } from '../utils/dateUtils';
import { challengeDayNumber, getChallengeState, isScheduled, isChallengeActive, CHALLENGE_STATE, daysUntilStart, dateOffsetFromToday } from '../utils/challengeSchedule';
import {
  LANE, challengeOf, startOf, hasSupportChallenge, laneDayNumber, laneIsComplete,
  tasksForLane, mergeSupportTasks, stripSupportTasks, previewMerge, lanesOfTask,
  recordKeyForLaneDay,
} from '../utils/challengeStack';
import { canStack, getCompatibility } from '../data/challengeCompatibility';
import { SOURCES } from '../data/defaultQuotes';
import { computeAverages } from '../utils/insightsUtils';
import { computeTotalXP, computeBadges, computeChallengeScore, isChallengePassed, getPassingConfig, getBonusXP, requiredTasksForDay, computeChallengeChanges, computeWithinChallengeTrend, DEFAULT_PASSING_SCORE, DEFAULT_KEYSTONE_REQUIREMENT, LEGACY_PASSING_SCORE } from '../utils/gamification';
import { buildTimeline } from '../utils/archiveUtils';
// One definition of a new attempt's defaults, shared with the library preview:
// two copies is how the library came to advertise XP the attempt did not honour.
import { NEW_ATTEMPT_DEFAULTS } from '../data/challengeAttempt';
import { computeWeeklyRequirements, hasWeeklyRequirements, makeSession, weeklyAdherence, WEEKLY_REQUIREMENT_TEMPLATE_IDS as WEEKLY_REQ_TEMPLATES } from '../utils/weeklyRequirements';
import { makeVolumeEntry, weeklyVolume, tracksVolume } from '../utils/muscleVolume';
import { makeExerciseEntry } from '../utils/exerciseLog';
import {
  makeCycleLog, logForDate, tracksCycles, groupCycles, logsInChallenge,
  compareCycles, safetyFlags, persistentSymptomsAtCompletion,
} from '../utils/cycleTracking';
import { HORMONE_HEALTH_TEMPLATE_ID } from '../data/hormoneHealthConfig';
import { ENERGY_RESET_TEMPLATE_ID, LAGGED_HABIT_KEYS, windowForDuration, insightDepth } from '../data/energyResetConfig';
import { buildEnergySummary } from '../utils/energyTracking';
import { clearProfilePhotos } from '../utils/photoStore';
import { getTemplateById, FORGE_DAILY_META, FORGE_DAILY_TASKS, EVERYDAY_META, EVERYDAY_TASKS, DAILY_LOG_TASK, consolidateDailyLogTasks, applyColdExposureUpgrade, isColdExposureEnabled, MENTAL_TRAINING_TEMPLATE_ID, COLD_SHOWER_BONUS_ID } from '../data/challengeTemplates';
import { applyTrainingSetup, trainingConfigOf, lengthChoiceLane, profileWithLengthChoice } from '../data/mentalPractices';
import { makeDefaultNotifPrefs, migrateAllNotifPrefs } from '../utils/notificationUtils';
import { keystoneHabitsOf, RANKS } from '../utils/gamification';
import { computeXPBreakdown, previewReconciliation, buildReconciliation, makeLedger, isReconciled, capToFloor, archiveDeficit, GROSS_ACCOUNTING, forgivenessUpdate, forgivenessRatchet, forgivenessBasisStamp, carriedSegments, hasGrossAccounting, appendCarried, isXPNeutralCarried } from '../utils/xpLedger';
import { stampAttempt, repriceTasks, archiveEraOf, ledgerDisplayAmount, forgivenDisplayAmount, toDisplayXP } from '../utils/xpAttempt';
import { reconciledSegmentBreakdown, toDisplay } from '../utils/xpBreakdown';
import { CURRENT_ECONOMY_VERSION, economyVersionOf, displayScaleFor } from '../data/xpEconomy';
import { isBaselineMeta, isEverydayMeta, isForgeDailyMeta, isXPNeutral, neutralizeArchives, EVERYDAY_ID, FORGE_DAILY_ID } from '../utils/baseline.js';
import { preferredBaseline, everydayOpen, forgeDailyReturn, todayForEveryday, switchingFromForgeDaily } from '../utils/baselineChoice.js';
import { segmentOfArchive, segmentOfLive, restamp, freshStamp, rowsPaidStamp, mergeStamps } from '../utils/sameDayGuard.js';
import { hasCredits } from '../utils/xpCredit.js';
import { displayXP, scaleOfMeta, scaleOfArchive } from '../utils/xpDisplay';
import { checkStackEras } from '../utils/eraSafety';
import { promotionBasis, promotedDescriptor } from '../utils/supportPromotion';
import { recentGap, shouldShowComeback, missedDayDetail, buildXPHistory, unacknowledgedPart, acknowledgementKey } from '../utils/missedDays';
import { resolveRankState, resolveHighestRank, rankFloorXP } from '../utils/rank';
import { readPastSelf } from '../utils/pastSelf';
import { readPaths } from '../utils/paths';

export const MENTAL_OPTIONS = [
  { id: 'breathwork',    label: '5 min breathwork',             icon: '🫁' },
  { id: 'meditation',    label: '5 min meditation',             icon: '🧘' },
  { id: 'journaling',    label: '5 min journaling',             icon: '📝' },
  { id: 'visualization', label: 'Visualization',                icon: '🎯' },
  { id: 'reframe',       label: 'Reframe one negative thought', icon: '💭' },
  { id: 'do_avoided',    label: 'Do one thing I was avoiding',  icon: '⚡' },
  { id: 'no_phone',      label: '30 min no phone before bed',   icon: '📵' },
];

const DEFAULT_TASKS_ME = [
  { id: 'workout',   name: '45-minute workout complete', icon: '🏋️', order: 0 },
  { id: 'diet',      name: 'Diet followed',              icon: '🥗',  order: 1 },
  { id: 'water',     name: 'Water goal hit',             icon: '💧',  order: 2 },
  { id: 'reading',   name: '10 pages read',              icon: '📚',  order: 3 },
  { id: 'photo',     name: 'Progress photo taken',       icon: '📸',  order: 4 },
  { id: 'mental',    name: 'Mental training complete',   icon: '🧠',  order: 5 },
  { ...DAILY_LOG_TASK, order: 6 },
];

const DEFAULT_TASKS_GF = [
  { id: 'gf_workout', name: '45-minute workout complete',            color: '#FF6B6B', order: 0  },
  { id: 'gf_diet',    name: 'Eat clean / diet followed',             color: '#6BCB77', order: 1  },
  { id: 'gf_photo',   name: 'Progress photo taken',                  color: '#74B9FF', order: 2  },
  { id: 'gf_mental',  name: 'Mental training complete',              color: '#A78BFA', order: 3  },
  { id: 'gf_bed',     name: 'Make my bed',                           color: '#FF8FAB', order: 4  },
  { id: 'gf_room',    name: 'Tidy up my room',                       color: '#4ECDC4', order: 5  },
  { id: 'gf_skin',    name: 'Take care of my skin',                  color: '#45B7D1', order: 6  },
  { id: 'gf_walk',    name: 'Walk 10,000 steps',                     color: '#FFB347', order: 7  },
  { id: 'gf_water',   name: 'Drink water',                           color: '#74B9FF', order: 8  },
  { id: 'gf_read',    name: 'Read a few pages or listen to a podcast', color: '#DDA0DD', order: 9 },
  { id: 'gf_meals',   name: 'Prep meals for tomorrow',               color: '#F9E04B', order: 10 },
  { id: 'gf_screen',  name: 'Limit screen time 30 min before bed',   color: '#A8E6CF', order: 11 },
  { ...DAILY_LOG_TASK, order: 12 },
];

/**
 * The Forge Daily baseline, stamped with the current XP economy and its tasks
 * priced to the easy-tier budget.
 *
 * Every path that returns to the baseline uses this. Creating an UNSTAMPED
 * baseline would leave it era-1, and the economy migration would then fire on
 * it a moment later — archiving and clearing day records mid-flow, which is
 * how promoting a support challenge lost the records it needed to re-key.
 */
function stampedBaseline(extraTaskFields = {}) {
  const st = stampAttempt({
    meta: { ...FORGE_DAILY_META },
    tasks: FORGE_DAILY_TASKS,
    template: null,
  });
  return {
    meta: st.meta,
    tasks: st.tasks.map((t, i) => ({ ...t, source: 'template', order: i, ...extraTaskFields })),
  };
}

/**
 * Everyday, stamped the same way: the current economy, no budget, and Forge
 * Daily's habits at 0 XP (stampAttempt keeps an XP-neutral attempt at zero).
 */
function stampedEveryday(extraTaskFields = {}) {
  const st = stampAttempt({ meta: { ...EVERYDAY_META }, tasks: EVERYDAY_TASKS, template: null });
  return {
    meta: st.meta,
    tasks: st.tasks.map((t, i) => ({ ...t, source: 'template', order: i, ...extraTaskFields })),
  };
}

/** The stamped baseline for `which`: Everyday, or Forge Daily for anything else. */
function stampedLanding(which, extraTaskFields = {}) {
  return which === EVERYDAY_ID ? stampedEveryday(extraTaskFields) : stampedBaseline(extraTaskFields);
}

export const DISCIPLINE_75_ID = '75_day_discipline_challenge';

/**
 * The 75-Day Discipline Challenge descriptor.
 *
 * This is ONE challenge in the library, not a default. It is used in exactly two
 * places: when the user explicitly starts 75-Day, and to describe a legacy
 * profile (pre-v3.4.0) that has a running challengeStart but no descriptor —
 * those genuinely were the original 75-day challenge.
 *
 * It must NEVER be used as a fallback for "no active challenge". Forge began
 * as a 75 Hard app, and that legacy assumption is what silently manufactured a
 * phantom 75-Day attempt whenever a challenge ended.
 */
export const DISCIPLINE_75_META = {
  templateId: DISCIPLINE_75_ID,
  name: '75-Day Discipline Challenge',
  emoji: '🔥',
  variant: null,
  durationDays: 75,
  passingScore: 80,
  keystoneRequirement: 70,
  completionBonusXP: 2500,
};


/**
 * The 75-Day Discipline Challenge's own daily task set.
 *
 * The 75-day template describes its variants in prose rather than as start_tasks,
 * so its task list is these per-profile defaults. Naming them explicitly is what
 * lets a 75-Day start install ITS OWN tasks instead of inheriting whatever the
 * previous challenge left in the profile.
 */
export function discipline75Tasks(profId) {
  const base = profId === 'girlfriend' ? DEFAULT_TASKS_GF : DEFAULT_TASKS_ME;
  return base.map(t => ({ ...t }));
}

/** Task ids that legitimately belong to a 75-Day attempt (either profile). */
const DISCIPLINE_75_TASK_IDS = new Set(
  [...DEFAULT_TASKS_ME, ...DEFAULT_TASKS_GF].map(t => t.id),
);

const DEFAULT_QUOTE_SETTINGS = {
  enabledSources: [...SOURCES],
  favorites: [],
  showReflectionTask: false,
};

function makeDefaultProfiles() {
  return {
    me: {
      id: 'me',
      name: 'Male',
      emoji: '💪',
      challengeStart: null,
      tasks: DEFAULT_TASKS_ME,
      bonusMissions: [],
      rankHistory: [],
      quoteSettings: { ...DEFAULT_QUOTE_SETTINGS },
      customQuotes: [],
    },
    girlfriend: {
      id: 'girlfriend',
      name: 'Female',
      emoji: '🌸',
      challengeStart: null,
      tasks: DEFAULT_TASKS_GF,
      bonusMissions: [],
      rankHistory: [],
      quoteSettings: { ...DEFAULT_QUOTE_SETTINGS },
      customQuotes: [],
    },
  };
}

function emptyDay(date, dayNumber) {
  return {
    date,
    dayNumber,
    tasks: {},
    mentalTraining: { selected: null, completed: false, notes: '' },
    mood: 0,
    confidence: 0,
    sleep: 0,
    energy: 0,
    recovery: 0,
    workoutEffort: 0,
    stress: 0,
    notes: '',
    glucoseNotes: '',
    hoursSlept: 0,
    weight: 0,
    waist: 0,
    // Optional physique measurements (Muscle Building). Additive: a record
    // written before these existed simply has no value, which reads as 0.
    chest: 0,
    arms: 0,
    thighs: 0,
    // Optional energy ratings 1-10 (10-Day Energy Reset). Additive in the same
    // way: 0 means "not rated", never "rated zero", so a day the user skipped is
    // excluded from the comparison rather than dragging it down.
    morningEnergy: 0,
    afternoonEnergy: 0,
    overallEnergy: 0,
    validated: false,
    isMWD: false,
    mwdTasks: {},
    // Bonus Missions (optional): bonusDone maps missionId → XP awarded that day;
    // bonusOneTime holds missions added just for this date.
    bonusDone: {},
    bonusOneTime: [],
  };
}

/**
 * Re-key a profile's day records from one challenge start date to another.
 *
 * Day records are keyed by the primary challenge's day number, so moving the
 * primary anchor (promoting a support challenge, or dropping to Forge Daily
 * beside a running support) would otherwise strand every record. Each record's
 * real calendar date is authoritative here — stored on the record, or recovered
 * from the old start — so the move is lossless. Records dated before the new
 * Day 1 have no day number in the new numbering and are dropped.
 */
function rekeyDays(days, oldStart, newStart) {
  if (!oldStart || !newStart || oldStart === newStart) return days || {};
  const out = {};
  for (const [key, rec] of Object.entries(days || {})) {
    const date = rec?.date || getDateForDayNumber(oldStart, Number(key));
    if (!date || date < newStart) continue;
    const n = dayNumberForDate(newStart, date);
    if (!n) continue;
    out[n] = { ...rec, date, dayNumber: n };
  }
  return out;
}

function loadLS(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function saveLS(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

/**
 * Safe migration — never removes or overwrites user data.
 * Runs once at startup.
 */
export function migrateProfiles(stored, days = {}) {
  const profiles = { ...stored };
  let changed = false;

  // Task-list migrations only apply to the original 75-day challenge —
  // profiles running a template challenge (e.g. Mental Training Phase) manage
  // their task list through the template, not these defaults. A profile with no
  // challenge at all is NOT the 75-day challenge, so it is excluded: that
  // "absent means 75-day" reading only holds for a legacy attempt, which by
  // definition has a running start date.
  const onDefaultChallenge = (profId) => {
    const prof = profiles[profId];
    const meta = prof?.activeChallenge;
    if (meta) return meta.templateId === DISCIPLINE_75_ID;
    return !!prof?.challengeStart;
  };

  // Ensure both profile slots always exist
  if (!profiles.me) { profiles.me = makeDefaultProfiles().me; changed = true; }
  if (!profiles.girlfriend) { profiles.girlfriend = makeDefaultProfiles().girlfriend; changed = true; }

  // Generic profile labels — rename only the old default names; names the
  // user set themselves are left alone. Profile ids and data are unchanged.
  if (profiles.me.name === 'Joey') {
    profiles.me = { ...profiles.me, name: 'Male' };
    changed = true;
  }
  if (profiles.girlfriend.name === 'Girlfriend') {
    profiles.girlfriend = { ...profiles.girlfriend, name: 'Female' };
    changed = true;
  }

  // Joey — rename old 'workout' task name (preserves ID so history is intact)
  {
    const tasks = profiles.me.tasks || [];
    const w = tasks.find(t => t.id === 'workout');
    if (w && w.name === 'Workout complete') {
      profiles.me = {
        ...profiles.me,
        tasks: tasks.map(t =>
          t.id === 'workout' ? { ...t, name: '45-minute workout complete' } : t
        ),
      };
      changed = true;
    }
  }

  // Girlfriend — add any missing required tasks (appended at end, stable IDs)
  if (onDefaultChallenge('girlfriend')) {
    const tasks = profiles.girlfriend.tasks || [];
    const required = [
      { id: 'gf_workout', name: '45-minute workout complete', color: '#FF6B6B' },
      { id: 'gf_diet',    name: 'Eat clean / diet followed',  color: '#6BCB77' },
      { id: 'gf_photo',   name: 'Progress photo taken',       color: '#74B9FF' },
      { id: 'gf_mental',  name: 'Mental training complete',   color: '#A78BFA' },
    ];
    let newTasks = [...tasks];
    let maxOrder = tasks.length > 0 ? Math.max(...tasks.map(t => t.order ?? 0)) : -1;
    let addedAny = false;
    for (const req of required) {
      if (!tasks.find(t => t.id === req.id)) {
        maxOrder++;
        newTasks.push({ ...req, order: maxOrder });
        addedAny = true;
      }
    }
    if (addedAny) {
      profiles.girlfriend = { ...profiles.girlfriend, tasks: newTasks };
      changed = true;
    }
  }

  // Both profiles — add quoteSettings, customQuotes, and faith flags if missing
  for (const profId of ['me', 'girlfriend']) {
    if (!profiles[profId].quoteSettings) {
      profiles[profId] = {
        ...profiles[profId],
        quoteSettings: { ...DEFAULT_QUOTE_SETTINGS },
      };
      changed = true;
    } else if (!profiles[profId].quoteSettings.enabledSources) {
      profiles[profId] = {
        ...profiles[profId],
        quoteSettings: { ...DEFAULT_QUOTE_SETTINGS, ...profiles[profId].quoteSettings },
      };
      changed = true;
    }
    if (!profiles[profId].customQuotes) {
      profiles[profId] = { ...profiles[profId], customQuotes: [] };
      changed = true;
    }
    if (profiles[profId].faithEnabled === undefined) {
      profiles[profId] = { ...profiles[profId], faithEnabled: false };
      changed = true;
    }
    if (profiles[profId].faithCountsToward === undefined) {
      profiles[profId] = { ...profiles[profId], faithCountsToward: false };
      changed = true;
    }
    if (profiles[profId].sleepTarget === undefined) {
      profiles[profId] = { ...profiles[profId], sleepTarget: 8 };
      changed = true;
    }
    if (profiles[profId].sleepAutoComplete === undefined) {
      profiles[profId] = { ...profiles[profId], sleepAutoComplete: true };
      changed = true;
    }
  }

  // Joey — add sleep_target task if missing
  if (onDefaultChallenge('me')) {
    const tasks = profiles.me.tasks || [];
    if (!tasks.find(t => t.id === 'sleep_target')) {
      const maxOrder = tasks.length > 0 ? Math.max(...tasks.map(t => t.order ?? 0)) : -1;
      profiles.me = {
        ...profiles.me,
        tasks: [...tasks, { id: 'sleep_target', name: 'Sleep target met', icon: '😴', order: maxOrder + 1 }],
      };
      changed = true;
    }
  }

  // Girlfriend — add gf_sleep_target task if missing
  if (onDefaultChallenge('girlfriend')) {
    const tasks = profiles.girlfriend.tasks || [];
    if (!tasks.find(t => t.id === 'gf_sleep_target')) {
      const maxOrder = tasks.length > 0 ? Math.max(...tasks.map(t => t.order ?? 0)) : -1;
      profiles.girlfriend = {
        ...profiles.girlfriend,
        tasks: [...tasks, { id: 'gf_sleep_target', name: 'Sleep target met', color: '#DDA0DD', order: maxOrder + 1 }],
      };
      changed = true;
    }
  }

  // Both profiles — add comebackMode and comebackHistory if missing
  for (const profId of ['me', 'girlfriend']) {
    if (!profiles[profId].comebackMode) {
      profiles[profId] = {
        ...profiles[profId],
        comebackMode: { active: false, dayStart: null, dismissedAt: null },
      };
      changed = true;
    }
    if (!profiles[profId].comebackHistory) {
      profiles[profId] = { ...profiles[profId], comebackHistory: [] };
      changed = true;
    }
    if (profiles[profId].xpPenalties === undefined) {
      profiles[profId] = { ...profiles[profId], xpPenalties: true };
      changed = true;
    }
    if (profiles[profId].xpOffset === undefined) {
      profiles[profId] = { ...profiles[profId], xpOffset: 0 };
      changed = true;
    }
  }

  // Unified Daily Log — replace built-in metric-logging tasks (Log mood/stress/
  // energy, Sleep/energy logged) with a single Daily Log task. Only Forge-owned
  // metric ids are touched; custom tasks are always preserved. Idempotent.
  // templateVersion is intentionally left as-is: an active challenge started
  // from an older template still needs its normal sync to pick up the rest of
  // that version's tasks, so we must not falsely mark it up to date here.
  for (const profId of ['me', 'girlfriend']) {
    const { tasks: consolidated, changed: taskChanged } = consolidateDailyLogTasks(profiles[profId].tasks || []);
    if (taskChanged) {
      profiles[profId] = { ...profiles[profId], tasks: consolidated };
      changed = true;
    }
  }

  // Bonus Missions + Short Physical Reset (Mental Training v6).
  for (const profId of ['me', 'girlfriend']) {
    // Every profile carries a bonusMissions list (defs for recurring missions).
    if (!Array.isArray(profiles[profId].bonusMissions)) {
      profiles[profId] = { ...profiles[profId], bonusMissions: [] };
      changed = true;
    }
    // Rank history (Hall of Legends). highestRank is intentionally NOT written
    // here: the rank state layer (syncRankUnlock) seeds it on first load from
    // the strongest stored evidence — the persisted rank, this history, and the
    // rank the current Lifetime XP proves — so a profile is never demoted and
    // never gets a retroactive ceremony. It is the permanent XP floor.
    if (!Array.isArray(profiles[profId].rankHistory)) {
      profiles[profId] = { ...profiles[profId], rankHistory: [] };
      changed = true;
    }

    // Challenge Combination — the support lane. Existing users migrate naturally:
    // their one running challenge IS the primary (it already lives in
    // activeChallenge / challengeStart / tasks, which this never touches), and
    // they simply have no support challenge. Only the two absent fields are
    // written, so the migration is additive, idempotent, and impossible to
    // misread — nothing is re-derived, re-keyed or reset.
    if (profiles[profId].supportChallenge === undefined) {
      profiles[profId] = { ...profiles[profId], supportChallenge: null, supportChallengeStart: null };
      changed = true;
    }
    let meta = profiles[profId].activeChallenge;

    // Weekly Requirements (Fat Loss) — every profile carries a session list.
    if (!Array.isArray(profiles[profId].weeklySessions)) {
      profiles[profId] = { ...profiles[profId], weeklySessions: [] };
      changed = true;
    }
    // Muscle Building — hard-set volume entries and the exercise log. Additive
    // and idempotent: an existing profile simply gains two empty lists, and no
    // other challenge reads them, so nothing about an existing attempt changes.
    if (!Array.isArray(profiles[profId].volumeSets)) {
      profiles[profId] = { ...profiles[profId], volumeSets: [] };
      changed = true;
    }
    if (!Array.isArray(profiles[profId].exerciseLog)) {
      profiles[profId] = { ...profiles[profId], exerciseLog: [] };
      changed = true;
    }
    // Women's Hormone Health — menstrual symptom check-ins. Additive and
    // idempotent: a profile simply gains an empty list, and no other challenge
    // reads it, so nothing about an existing attempt changes. There is
    // deliberately NO global cycle tracking — only this challenge writes here.
    if (!Array.isArray(profiles[profId].cycleLogs)) {
      profiles[profId] = { ...profiles[profId], cycleLogs: [] };
      changed = true;
    }
    // An attempt that began before weekly tracking existed has no session
    // history for its earlier weeks, so enforcement starts from the day the
    // feature is first seen: weeks before that are never evaluated or
    // penalised, and nothing is fabricated. New attempts stamp this at start,
    // so they are tracked from week 1. Idempotent — written once.
    if (meta && WEEKLY_REQ_TEMPLATES.has(meta.templateId) && !meta.weeklyRequirementsStartDate && profiles[profId].challengeStart) {
      // Never earlier than Day 1: a scheduled attempt tracks weeks from its
      // future start, not from the day the app happened to migrate it.
      const cs = profiles[profId].challengeStart;
      profiles[profId] = {
        ...profiles[profId],
        activeChallenge: { ...meta, weeklyRequirementsStartDate: cs > getTodayStr() ? cs : getTodayStr() },
      };
      meta = profiles[profId].activeChallenge;
      changed = true;
    }

    // Passing-score default lowered 75 → 70 (standard Forge). Migrate an active
    // attempt that still stores the OLD 75 default down to 70 — but ONLY when its
    // template does not define an explicit passing_score. A stricter/intentional
    // rule (e.g. 75-Day Discipline stores 80, or a template that explicitly sets
    // its own threshold) is preserved untouched. Idempotent: once it reads 70 (or
    // a template override), nothing changes. Archived results are never touched.
    if (meta && meta.passingScore === LEGACY_PASSING_SCORE) {
      const t = getTemplateById(meta.templateId);
      if (t?.passing_score == null) {
        profiles[profId] = { ...profiles[profId], activeChallenge: { ...meta, passingScore: DEFAULT_PASSING_SCORE } };
        meta = profiles[profId].activeChallenge;
        changed = true;
      }
    }

    if (meta?.templateId !== 'mental_training_phase') continue;
    const tpl = getTemplateById('mental_training_phase');

    // Cold Exposure Upgrade normalization (idempotent, never touches day
    // records / scores / XP):
    //   • absent flag → default false (pre-feature attempts stay disabled and
    //     show the new "Add to Current Challenge" control).
    //   • enabled at setup but missing a start date → backfill to the challenge
    //     start, which reflects the old setup-only behavior (required from day
    //     one). We never guess a mid-challenge date.
    if (meta.coldExposureUpgradeEnabled === undefined) {
      profiles[profId] = { ...profiles[profId], activeChallenge: { ...meta, coldExposureUpgradeEnabled: false } };
      meta = profiles[profId].activeChallenge;
      changed = true;
    } else if (meta.coldExposureUpgradeEnabled === true && !meta.coldExposureUpgradeStartDate && profiles[profId].challengeStart) {
      profiles[profId] = { ...profiles[profId], activeChallenge: { ...meta, coldExposureUpgradeStartDate: profiles[profId].challengeStart } };
      meta = profiles[profId].activeChallenge;
      changed = true;
    }

    // Add the required Short Physical Reset task to active MT challenges without
    // it — inserted just before the Daily Log, preserving custom tasks. The
    // task's XP/duration match the challenge's variant. templateVersion is left
    // as-is so the normal sync can still align anything else.
    const tasks = profiles[profId].tasks || [];
    if (!tasks.some(t => t.id === 'mt_physical')) {
      const variantDef = tpl?.variants?.[meta.variant] || tpl?.variants?.standard;
      const physical = (variantDef?.start_tasks || []).find(t => t.id === 'mt_physical');
      if (physical) {
        const dailyIdx = tasks.findIndex(t => t.id === 'daily_log');
        const next = [...tasks];
        const insertAt = dailyIdx >= 0 ? dailyIdx : next.length;
        next.splice(insertAt, 0, { ...physical, source: 'template' });
        profiles[profId] = { ...profiles[profId], tasks: next.map((t, i) => ({ ...t, order: i })) };
        changed = true;
      }
    }

    // Seed the challenge's default Bonus Missions if none are present yet
    // (converts the old built-in optional cold-shower / phone-before-bed items
    // into real Bonus Missions). Never touches user-created custom tasks.
    if ((profiles[profId].bonusMissions || []).length === 0 && tpl?.bonus_missions?.length) {
      profiles[profId] = {
        ...profiles[profId],
        bonusMissions: tpl.bonus_missions.map((m, i) => ({ ...m, source: 'template', recurring: true, order: i })),
      };
      changed = true;
    }
  }

  // ── Repair: a 75-Day attempt that was auto-created by the old Start New
  // Challenge flow ────────────────────────────────────────────────────────────
  // The old startChallenge() treated a missing descriptor as "the default
  // challenge" (75-Day) and a missing task list as "keep what's already there",
  // so archiving a challenge and starting a new one manufactured a 75-Day
  // attempt sitting on the PREVIOUS challenge's tasks.
  //
  // This repairs only attempts that provably came from that bug, using three
  // independent signals that a genuine start cannot produce together:
  //
  //   1. no Future Self Letter — every challenge started from the library goes
  //      through the letter step, so its absence means no one chose this;
  //   2. zero logged days — nothing has ever been recorded under it, so there is
  //      no history, XP or score to lose (and nothing to archive: it is dropped,
  //      never written into the archives as a completed attempt);
  //   3. the task list holds template tasks belonging to a DIFFERENT challenge —
  //      the hybrid state itself.
  //
  // Custom (user-added) tasks are ignored by signal 3, so a user who customized
  // their 75-Day list is never caught by it. Archives, lifetime XP and rank are
  // not touched: the profile simply returns to no-active-challenge and the user
  // picks what they actually want.
  for (const profId of ['me', 'girlfriend']) {
    const prof = profiles[profId];
    const meta = prof?.activeChallenge;
    if (!prof || meta?.templateId !== DISCIPLINE_75_ID) continue;
    if (meta.futureSelfLetter) continue;                       // intentionally started
    if (Object.keys(days?.[profId] || {}).length > 0) continue; // has real history
    const leaked = (prof.tasks || []).some(
      t => t?.source === 'template' && !DISCIPLINE_75_TASK_IDS.has(t.id),
    );
    if (!leaked) continue;                                      // consistent attempt

    profiles[profId] = {
      ...prof,
      challengeStart: null,
      activeChallenge: null,
      supportChallenge: null,
      supportChallengeStart: null,
      tasks: FORGE_DAILY_TASKS.map((t, i) => ({ ...t, source: 'template', order: i, challenges: [LANE.PRIMARY] })),
      bonusMissions: [],
      xpOffset: 0,
      xpStartDay: 1,
    };
    changed = true;
  }

  // Task provenance defaults to the primary lane. A task written before the
  // Challenge Combination feature — template or user-added — belongs to the one
  // challenge that was running, so tagging it primary is exactly what it already
  // meant. This runs LAST, after every other migration has finished editing task
  // lists, so a task inserted by an earlier step is tagged in the same pass and
  // the whole migration settles in one load (re-running then changes nothing).
  for (const profId of ['me', 'girlfriend']) {
    const ts = profiles[profId]?.tasks;
    if (Array.isArray(ts) && ts.some(t => t && !Array.isArray(t.challenges))) {
      profiles[profId] = {
        ...profiles[profId],
        tasks: ts.map(t => (t && Array.isArray(t.challenges) ? t : { ...t, challenges: [LANE.PRIMARY] })),
      };
      changed = true;
    }
  }

  // ── XP economy v2 ────────────────────────────────────────────────────────
  //
  // Attempts are stamped with the economy they run under. Two cases:
  //
  //   A FINITE attempt in progress keeps era 1 to its end. Changing its rates
  //   mid-attempt would revalue work already done, so it is left alone and
  //   stamped explicitly as era 1 — "unstamped" never has to mean "unknown".
  //
  //   The OPEN-ENDED baseline (Forge Daily) never completes, so left alone it
  //   would stay on era-1 rates forever — at ten times the era-2 rate once
  //   converted, which would undo the whole rebalance. It is migrated by the
  //   `migrateBaselineEconomy` effect below, which archives its era-1 segment
  //   first so the XP already earned is banked as a real archive row rather
  //   than silently repriced.
  for (const profId of ['me', 'girlfriend']) {
    const prof = profiles[profId];
    const meta = prof?.activeChallenge;
    if (!meta) continue;
    if (isXPNeutral(meta)) continue;   // Everyday has no rates to migrate
    if (Number(meta.xpEconomyVersion) >= CURRENT_ECONOMY_VERSION) continue;

    if (meta.durationDays != null) {
      // Finite and already running: pin it to era 1.
      if (meta.xpEconomyVersion == null) {
        profiles[profId] = { ...prof, activeChallenge: { ...meta, xpEconomyVersion: 1 } };
        changed = true;
      }
      continue;
    }

    // The open-ended baseline is handled by a dedicated effect below, which
    // can archive its era-1 segment properly. Stamping it here would change
    // its rates before that XP had been banked anywhere.
  }

  if (changed) saveLS('profiles', profiles);
  return profiles;
}

/**
 * Re-price an attempt's TEMPLATE tasks onto its daily budget, leaving custom
 * tasks alone. A user who added their own habit decided what it is worth; the
 * budget guarantee applies to the challenge Forge defined.
 */
function repriceStampedTasks(tasks, meta) {
  const templateTasks = (tasks || []).filter(t => t?.source !== 'custom');
  const custom = (tasks || []).filter(t => t?.source === 'custom');
  const priced = repriceTasks(meta, templateTasks);
  const byId = new Map(priced.map(t => [t.id, t]));
  return (tasks || []).map(t => byId.get(t.id) || t);
}

const DAILY_LOG_METRIC_FIELDS = ['mood', 'confidence', 'sleep', 'energy', 'recovery', 'workoutEffort', 'stress', 'hoursSlept'];

/**
 * True when a day record has at least one logged metric (a rating > 0 or hours
 * slept > 0). Used to decide whether the unified Daily Log counts as complete.
 */
export function dayHasLoggedMetric(dayData) {
  return DAILY_LOG_METRIC_FIELDS.some(f => (dayData?.[f] || 0) > 0);
}

/**
 * Backfill the unified Daily Log completion onto historical days. A day is
 * marked daily_log = true when it already had metric logging — either one of
 * the old separate metric-log tasks was completed, or any numeric metric was
 * recorded. Existing metric data is never removed; XP is never duplicated
 * (the old per-metric task flags simply stop counting once their task
 * definitions are gone, and daily_log awards its 20 XP once). Idempotent.
 */
function migrateAllDays(stored) {
  const all = { ...stored };
  let changed = false;

  // Daily-task completion is stored strictly per (day record, task id) and must
  // never be inferred from another date or from the ABSENCE of a record.
  //
  // An earlier build "grandfathered" Short Physical Reset onto every prior
  // Mental Training day that lacked an explicit record — fabricating completions
  // the user never made. Because that ran on every load, any day the user
  // legitimately left undone was silently re-checked the moment it rolled into
  // the past ("carrying over from the previous day"). That grandfathering — and
  // the one-time repair that existed only to undo its damage — are removed: a
  // task with no stored record for a date now simply reads as unchecked.

  for (const profId of Object.keys(all)) {
    const profDays = all[profId] || {};
    let profChanged = false;
    const nextDays = {};
    for (const [k, d] of Object.entries(profDays)) {
      if (!d) { nextDays[k] = d; continue; }
      let day = d;

      // Daily Log backfill: a day already carrying logged metric data counts its
      // unified Daily Log as done. Derived only from THAT day's own recorded
      // metrics (never another date), and idempotent.
      if (!day.tasks?.daily_log) {
        const hadMetricTask = !!(day.tasks && (day.tasks.mt_mood || day.tasks.mt_stress || day.tasks.mt_energy || day.tasks.sleep_log));
        if (hadMetricTask || dayHasLoggedMetric(day)) {
          day = { ...day, tasks: { ...day.tasks, daily_log: true } };
          profChanged = true;
        }
      }

      nextDays[k] = day;
    }
    if (profChanged) { all[profId] = nextDays; changed = true; }
  }

  if (changed) saveLS('allDays', all);
  return all;
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [activeProfile, setActiveProfileState] = useState(() => loadLS('activeProfile', null));
  const [profiles, setProfilesState] = useState(() =>
    migrateProfiles(loadLS('profiles', makeDefaultProfiles()), loadLS('allDays', { me: {}, girlfriend: {} }))
  );
  const [allDays, setAllDaysState] = useState(() => migrateAllDays(loadLS('allDays', { me: {}, girlfriend: {} })));
  // Per-date quote data: { me: { '2024-01-15': { cycleOffset, reflectionNotes, reflectionComplete } }, girlfriend: {} }
  const [quoteData, setQuoteDataState] = useState(() => loadLS('quoteData', { me: {}, girlfriend: {} }));
  // Experiments: { me: [...], girlfriend: [...] }
  const [experiments, setExperimentsState] = useState(() => loadLS('experiments', { me: [], girlfriend: [] }));
  // Dismissed hints: { me: { habitId: expiryDateStr }, girlfriend: {} }
  const [dismissedHints, setDismissedHintsState] = useState(() => loadLS('dismissedHints', { me: {}, girlfriend: {} }));
  // Challenge archives: { me: [archiveEntry], girlfriend: [] } — never wiped by
  // starting a new challenge; feeds lifetime XP and long-term Insights trends.
  // Everyday archives are read at zero XP, whatever figures were stored in
  // them (see utils/baseline.js).
  const [archives, setArchivesState] = useState(() => neutralizeArchives(loadLS('archives', { me: [], girlfriend: [] })));
  // Notification preferences, per profile — all reminders default OFF
  // Migrated on load: v1 stored twelve fixed reminder ids, v2 stores decisions
  // against the derived plan. The migration never turns anything ON that the
  // user had not already enabled, so an upgrade cannot start sending
  // notifications nobody asked for.
  const [notifPrefs, setNotifPrefsState] = useState(() =>
    migrateAllNotifPrefs(loadLS('notifPrefs', { me: makeDefaultNotifPrefs(), girlfriend: makeDefaultNotifPrefs() }))
  );
  // Weekly reflections, per profile: { me: { [weekNumber]: {helped, avoided, tooHard, date} } }
  const [weeklyReflections, setWeeklyReflectionsState] = useState(() =>
    loadLS('weeklyReflections', { me: {}, girlfriend: {} })
  );

  // Current local calendar date (YYYY-MM-DD). Kept in state so that when the app
  // stays open across midnight the whole tree re-renders: getDayNumber() then
  // recomputes to the new day and the Today view loads a fresh unchecked set for
  // the new date — no reload or reinstall required. A poll (every local day
  // boundary is at most 60s away) plus a foreground check covers both the
  // app-left-open and app-resumed cases.
  const [todayStr, setTodayStr] = useState(() => getTodayStr());
  useEffect(() => {
    const tick = () => setTodayStr(prev => {
      const now = getTodayStr();
      return now !== prev ? now : prev;
    });
    const id = setInterval(tick, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', tick);
    };
  }, []);

  const setActiveProfile = useCallback((id) => {
    setActiveProfileState(id);
    saveLS('activeProfile', id);
  }, []);

  const setProfiles = useCallback((updater) => {
    setProfilesState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLS('profiles', next);
      return next;
    });
  }, []);

  // ── One transition at a time ─────────────────────────────────────────────
  //
  // A transition reads the profile as it stood at the last render. Called a
  // second time before React has applied the first call — a button fired twice
  // inside one task — it sees the same live challenge and closes it again: the
  // challenge archived twice, or its missed days carried twice, which creates
  // or erases XP. So while a transition's state is waiting to be committed, any
  // further transition for that profile is refused. The lock is released the
  // moment the commit lands (below), so everything after it reads the new state
  // and behaves exactly as before — a real double tap, two quick taps or Enter
  // pressed twice are separate input events, with a commit between them.
  //
  // Only a call that is about to change state takes the lock, and every
  // transition changes `profiles`, so a commit always follows. The timer is a
  // safety net that can only ever release a lock, never hold one.
  const transitionLocks = useRef(new Map());
  const transitionSeq = useRef(0);
  const beginTransition = useCallback((profId) => {
    if (transitionLocks.current.has(profId)) return false;
    const token = ++transitionSeq.current;
    transitionLocks.current.set(profId, token);
    setTimeout(() => {
      if (transitionLocks.current.get(profId) === token) transitionLocks.current.delete(profId);
    }, 2000);
    return true;
  }, []);
  useLayoutEffect(() => { transitionLocks.current.clear(); }, [profiles]);

  const setAllDays = useCallback((updater) => {
    setAllDaysState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLS('allDays', next);
      return next;
    });
  }, []);

  const setQuoteData = useCallback((updater) => {
    setQuoteDataState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLS('quoteData', next);
      return next;
    });
  }, []);

  const setExperiments = useCallback((updater) => {
    setExperimentsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLS('experiments', next);
      return next;
    });
  }, []);

  const setDismissedHints = useCallback((updater) => {
    setDismissedHintsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLS('dismissedHints', next);
      return next;
    });
  }, []);

  const setArchives = useCallback((updater) => {
    setArchivesState(prev => {
      const next = neutralizeArchives(typeof updater === 'function' ? updater(prev) : updater);
      saveLS('archives', next);
      return next;
    });
  }, []);

  const saveWeeklyReflection = useCallback((weekNumber, answers, profId = activeProfile) => {
    if (!profId) return;
    setWeeklyReflectionsState(prev => {
      const cur = prev[profId] || {};
      const next = {
        ...prev,
        [profId]: { ...cur, [weekNumber]: { ...answers, date: getTodayStr() } },
      };
      saveLS('weeklyReflections', next);
      return next;
    });
  }, [activeProfile]);

  // Merge updates into the active profile's notification preferences
  const updateNotifPrefs = useCallback((updates, profId = activeProfile) => {
    if (!profId) return;
    setNotifPrefsState(prev => {
      const cur = prev[profId] || makeDefaultNotifPrefs();
      const next = {
        ...prev,
        [profId]: {
          ...cur,
          ...updates,
          quietHours: updates.quietHours ? { ...cur.quietHours, ...updates.quietHours } : cur.quietHours,
          reminders: updates.reminders
            ? Object.fromEntries(Object.entries({ ...cur.reminders, ...updates.reminders }).map(([k, v]) => [
                k, { ...cur.reminders?.[k], ...v },
              ]))
            : cur.reminders,
        },
      };
      saveLS('notifPrefs', next);
      return next;
    });
  }, [activeProfile]);

  const profile = profiles[activeProfile] || null;
  const days = (activeProfile && allDays[activeProfile]) || {};

  /**
   * The active challenge descriptor.
   *
   * "No active challenge" is a first-class state and resolves to the Forge Daily
   * baseline — never to 75-Day. The only case that still resolves to 75-Day is a
   * legacy profile (pre-v3.4.0) with a real running start date but no stored
   * descriptor, which genuinely was the original 75-day challenge.
   */
  const getChallengeMeta = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    if (prof?.activeChallenge) return prof.activeChallenge;
    if (prof?.challengeStart) return DISCIPLINE_75_META;   // legacy attempt
    return FORGE_DAILY_META;                               // no active challenge
  }, [activeProfile, profiles]);

  /**
   * True only when a REAL challenge is set up (running or scheduled). The Forge
   * Daily baseline is not a challenge, so this is false there — it is the single
   * predicate the UI uses to decide between "you have a challenge" and "choose
   * one from the library".
   */
  const hasActiveChallenge = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    if (!prof?.challengeStart) return false;
    return !isBaselineMeta(prof.activeChallenge);
  }, [activeProfile, profiles]);

  // Raw days since the challenge/baseline began — uncapped. Used to detect
  // when a fixed-duration challenge has run past its final day.
  const getRawDayNumber = useCallback((profId = activeProfile) => {
    // NULL while the attempt is scheduled — the clock has not started, so no
    // downstream system (scoring, XP, streaks, weekly requirements, day
    // generation, notifications) sees a challenge day.
    return challengeDayNumber(profiles[profId]?.challengeStart);
  }, [activeProfile, profiles]);

  /** Authoritative attempt state: 'none' | 'scheduled' | 'active'. */
  const getChallengeStatus = useCallback((profId = activeProfile) => {
    return getChallengeState(profiles[profId]);
  }, [activeProfile, profiles]);

  const isChallengeScheduled = useCallback((profId = activeProfile) => isScheduled(profiles[profId]), [activeProfile, profiles]);
  const getDaysUntilStart = useCallback((profId = activeProfile) => daysUntilStart(profiles[profId]?.challengeStart), [activeProfile, profiles]);

  const isForgeDaily = useCallback((profId = activeProfile) => {
    return isForgeDailyMeta(profiles[profId]?.activeChallenge);
  }, [activeProfile, profiles]);

  /** Either baseline (Forge Daily or Everyday): no challenge is running. */
  const isBaseline = useCallback((profId = activeProfile) => {
    return isBaselineMeta(profiles[profId]?.activeChallenge);
  }, [activeProfile, profiles]);

  /** Everyday: the baseline that earns and costs nothing. */
  const isEveryday = useCallback((profId = activeProfile) => {
    return isEverydayMeta(profiles[profId]?.activeChallenge);
  }, [activeProfile, profiles]);

  // ── Challenge Combination: the optional SUPPORT lane ──────────────────────
  // The primary lane is untouched — activeChallenge / challengeStart / tasks are
  // exactly what they have always been. Everything below is additive, and every
  // accessor returns the "no support challenge" answer for a profile that has
  // none, so single-challenge behaviour is unchanged.

  /** The support challenge descriptor, or null. */
  const getSupportMeta = useCallback((profId = activeProfile) => {
    return challengeOf(profiles[profId], LANE.SUPPORT);
  }, [activeProfile, profiles]);

  /** True when a second challenge is stacked on the primary. */
  const hasSupport = useCallback((profId = activeProfile) => {
    return hasSupportChallenge(profiles[profId]);
  }, [activeProfile, profiles]);

  /** The support challenge's own day number (null when absent or not yet begun). */
  const getSupportDayNumber = useCallback((profId = activeProfile) => {
    return laneDayNumber(profiles[profId], LANE.SUPPORT);
  }, [activeProfile, profiles]);

  const getSupportStart = useCallback((profId = activeProfile) => {
    return startOf(profiles[profId], LANE.SUPPORT);
  }, [activeProfile, profiles]);

  /** Descriptor + start + day number for a lane, in one call. */
  const getLaneInfo = useCallback((lane, profId = activeProfile) => {
    const prof = profiles[profId];
    const meta = challengeOf(prof, lane);
    if (!meta) return null;
    return {
      lane,
      meta,
      name: meta.name,
      emoji: meta.emoji,
      start: startOf(prof, lane),
      dayNumber: laneDayNumber(prof, lane),
      duration: meta.durationDays || null,
      complete: laneIsComplete(prof, lane),
    };
  }, [activeProfile, profiles]);

  const getDayNumber = useCallback((profId = activeProfile) => {
    const start = profiles[profId]?.challengeStart;
    if (!start) return null;
    const n = challengeDayNumber(start);
    if (n == null) return null;                 // scheduled — no day yet
    // Forge Daily (durationDays null) is open-ended — the day number tracks
    // the real calendar date and is never capped, so Today never freezes.
    const duration = profiles[profId]?.activeChallenge?.durationDays;
    if (duration == null && profiles[profId]?.activeChallenge) return Math.max(1, n);
    return Math.min(n, duration || 75);
  }, [activeProfile, profiles]);

  const getDayData = useCallback((dayNumber) => {
    return days[dayNumber] || null;
  }, [days]);

  const getTodayData = useCallback(() => {
    const n = getDayNumber();
    if (!n) return null;
    const start = profile?.challengeStart;
    const date = getDateForDayNumber(start, n);
    return days[n] || emptyDay(date, n);
  }, [getDayNumber, days, profile]);

  const updateDay = useCallback((dayNumber, updates) => {
    if (!activeProfile) return;
    setAllDays(prev => {
      const profDays = prev[activeProfile] || {};
      const existing = profDays[dayNumber] || emptyDay(null, dayNumber);
      return {
        ...prev,
        [activeProfile]: {
          ...profDays,
          [dayNumber]: { ...existing, ...updates },
        },
      };
    });
  }, [activeProfile, setAllDays]);

  const toggleTask = useCallback((dayNumber, taskId) => {
    if (!activeProfile) return;
    setAllDays(prev => {
      const profDays = prev[activeProfile] || {};
      const existing = profDays[dayNumber] || emptyDay(null, dayNumber);
      return {
        ...prev,
        [activeProfile]: {
          ...profDays,
          [dayNumber]: {
            ...existing,
            tasks: { ...existing.tasks, [taskId]: !existing.tasks[taskId] },
          },
        },
      };
    });
  }, [activeProfile, setAllDays]);

  const getDayCompletion = useCallback((dayNumber, profId = activeProfile) => {
    // Date-aware task set: the Cold Exposure Upgrade's Cold Shower is only part
    // of a day's required tasks on and after its activation date, so completion
    // for earlier days is judged against the correct (smaller) set.
    const tasks = requiredTasksForDay(profiles[profId]?.tasks || [], profiles[profId]?.activeChallenge, profiles[profId]?.challengeStart, dayNumber);
    if (!tasks.length) return 0;
    const dayData = (allDays[profId] || {})[dayNumber];
    if (!dayData) return 0;
    // The daily percentage is computed ONLY from the challenge attempt's required
    // tasks (the same set the visible "x/y tasks" count uses), so it always
    // agrees with the count and reads 100% when every required task is done. The
    // optional Faith / Reflection section is a personal add-on, not a challenge
    // task — it never enters this denominator (it still awards its own XP).
    const done = tasks.filter(t => dayData.tasks[t.id]).length;
    return Math.round((done / tasks.length) * 100);
  }, [activeProfile, profiles, allDays]);

  const getStreak = useCallback((profId = activeProfile) => {
    const dayNum = getDayNumber(profId);
    if (!dayNum) return 0;
    const profDays = allDays[profId] || {};
    const tasks = profiles[profId]?.tasks || [];
    if (!tasks.length) return 0;
    const meta = profiles[profId]?.activeChallenge;
    const cs = profiles[profId]?.challengeStart;
    const complete = (i) => {
      const d = profDays[i];
      if (!d) return false;
      const dayTasks = requiredTasksForDay(tasks, meta, cs, i);
      return dayTasks.length > 0 && dayTasks.every(t => d.tasks?.[t.id]);
    };
    // The day in progress is NEUTRAL, exactly as it is for missed-day penalties
    // and day XP: it has not been failed, it simply is not finished. Counting
    // from it made the streak read 0 every morning until the last box was
    // ticked, which is the opposite of what a streak is for.
    let start = dayNum;
    if (!complete(dayNum)) start = dayNum - 1;
    let streak = 0;
    for (let i = start; i >= 1; i--) {
      if (!complete(i)) break;
      streak++;
    }
    return streak;
  }, [activeProfile, allDays, profiles, getDayNumber]);

  const getLongestStreak = useCallback((profId = activeProfile) => {
    const dayNum = getDayNumber(profId);
    if (!dayNum) return 0;
    const profDays = allDays[profId] || {};
    const tasks = profiles[profId]?.tasks || [];
    if (!tasks.length) return 0;
    const meta = profiles[profId]?.activeChallenge;
    const cs = profiles[profId]?.challengeStart;
    let max = 0, cur = 0;
    for (let i = 1; i <= dayNum; i++) {
      const d = profDays[i];
      const dayTasks = requiredTasksForDay(tasks, meta, cs, i);
      const done = d ? dayTasks.filter(t => d.tasks[t.id]).length : 0;
      if (dayTasks.length && done === dayTasks.length) { cur++; max = Math.max(max, cur); }
      else cur = 0;
    }
    return max;
  }, [activeProfile, allDays, profiles, getDayNumber]);

  /**
   * Snapshot everything about the current challenge into an archive entry:
   * tasks, full day history (completions, ratings, notes, sleep, recovery,
   * workout effort, stress, mental training, faith reflection), quote
   * reflections, XP earned, badges earned, and comeback history.
   * Returns null when there is nothing worth archiving.
   */
  const buildArchiveEntry = useCallback((profId, opts = {}) => {
    const prof = profiles[profId];
    // `throughDay` banks only the days up to and including that day number and
    // leaves anything later on the live slate. The economy migration uses it to
    // archive the era-1 segment WITHOUT swallowing the day in progress.
    const through = opts.throughDay ?? null;
    const liveDays = allDays[profId] || {};
    const profDays = through == null ? liveDays : Object.fromEntries(
      Object.entries(liveDays).filter(([n]) => Number(n) <= through));
    if (!prof?.challengeStart || Object.keys(profDays).length === 0) return null;
    // A scheduled attempt never reached Day 1, so there is nothing to archive —
    // cancelling or rescheduling it must not create a phantom completed/failed
    // challenge in the user's history.
    if (isScheduled(prof)) return null;

    const meta = prof.activeChallenge || DISCIPLINE_75_META;   // legacy attempt (has a start date, no descriptor)
    // An open-ended run (Forge Daily, durationDays null) has no duration to cap
    // against. The old `meta.durationDays || 75` fell back to 75, so a Forge
    // Daily period longer than 75 days banked only its first 75 days and the
    // rest of its earned XP was silently dropped.
    const elapsedDays = through == null
      ? (getDayNumberFromStart(prof.challengeStart) || 1)
      : Math.min(getDayNumberFromStart(prof.challengeStart) || 1, through);
    const dayNum = meta.durationDays != null
      ? Math.min(elapsedDays, meta.durationDays)
      : elapsedDays;
    const xpData = computeTotalXP(allDays, profiles, profId, getDayCompletion, dayNum, dayNum);
    const badges = computeBadges(allDays, profiles, profId, getDayCompletion, dayNum).map(b => b.id);

    // Quote reflections logged during this challenge's date range
    const endDate = getDateForDayNumber(prof.challengeStart, dayNum);
    const profQuotes = quoteData[profId] || {};
    const challengeQuotes = {};
    for (const [date, q] of Object.entries(profQuotes)) {
      if (date >= prof.challengeStart && date <= endDate) challengeQuotes[date] = q;
    }

    const completed = meta.durationDays != null && dayNum >= meta.durationDays;

    // Challenge Performance snapshot (percentage score, pass/fail, bonus).
    // Use the RAW (uncapped) local day so a finished challenge finalises every
    // day (no in-progress day left neutral); a mid-challenge archive still gets
    // the fair current-day-neutral score. With `throughDay` the boundary sits
    // one day past the banked segment, so every day IN it is finalised and no
    // day outside it is scored.
    const rawDay = through == null
      ? (getDayNumberFromStart(prof.challengeStart) || 1)
      : Math.min(getDayNumberFromStart(prof.challengeStart) || 1, through + 1);
    const cfg = getPassingConfig(meta);
    const scoreObj = computeChallengeScore(allDays, profiles, profId, rawDay);
    const passed = scoreObj ? isChallengePassed(scoreObj, meta) : null;
    const bonusEarned = !!(passed && cfg.completionBonus > 0);
    const totalXP = Math.max(0, xpData.rawTotal);
    const bonusXP = Object.values(profDays).reduce((s, d) => s + getBonusXP(d), 0);
    const completionBonusAwarded = bonusEarned ? cfg.completionBonus : 0;
    const taskXP = Math.max(0, totalXP - completionBonusAwarded - bonusXP);

    return {
      id: `arch_${Date.now()}`,
      archivedAt: getTodayStr(),
      challenge: { ...meta },
      challengeStart: prof.challengeStart,
      endDayNum: dayNum,
      endDate,
      completed,
      completionDate: completed ? getTodayStr() : null,
      // Only the PRIMARY lane's rows belong to this challenge's record. A
      // support challenge's tasks archive with the support challenge, so a
      // stacked attempt is never graded against requirements it did not own.
      tasks: tasksForLane(prof.tasks, LANE.PRIMARY),
      lane: LANE.PRIMARY,
      days: profDays,
      quoteData: challengeQuotes,
      weeklyReflections: { ...(weeklyReflections[profId] || {}) },
      // Weekly Requirements snapshot: the raw sessions plus the resolved
      // per-week targets/results, so an archive can be read back without
      // recomputing against a template that may later change.
      weeklySessions: [...(prof.weeklySessions || [])],
      // Muscle Building per-attempt history, snapshotted so an archived
      // challenge can be read back in full.
      volumeSets: [...(prof.volumeSets || [])],
      exerciseLog: [...(prof.exerciseLog || [])],
      cycleLogs: [...(prof.cycleLogs || [])],
      weeklyRequirements: hasWeeklyRequirements(meta) ? (() => {
        const wr = computeWeeklyRequirements({
          sessions: prof.weeklySessions, meta, challengeStart: prof.challengeStart,
          currentRawDay: elapsedDays + 1, // finalise every elapsed (banked) week
          penaltiesEnabled: prof.xpPenalties !== false,
        });
        return {
          tracked: true,
          startDate: meta.weeklyRequirementsStartDate || prof.challengeStart,
          weeks: wr.weeks.map(w => ({
            week: w.week, startDay: w.startDay, endDay: w.endDay, days: w.days, partial: w.partial,
            tracked: w.tracked, finalized: w.finalized,
            requirements: w.requirements.map(r => ({ id: r.id, target: r.target, done: r.done, credited: r.credited, met: r.met })),
          })),
          adherence: weeklyAdherence(wr),
          earnedXP: wr.earnedXP, availableXP: wr.availableXP,
          sessionXP: wr.sessionXP, missedUnits: wr.missedUnits, missedPenalty: wr.missedPenalty,
        };
      })() : { tracked: false },
      xpEarned: totalXP,
      // Gross accounting: what this segment earned and what it lost, kept
      // apart, so Lifetime XP counts the archive exactly as it counted the live
      // segment a moment ago — a deficit included. `xpEarned` keeps its old
      // meaning (banked, never below zero) for every screen that shows it.
      xpGained: xpData.gained,
      xpLost: xpData.lost,
      xpAccounting: GROSS_ACCOUNTING,
      badges,
      comebackHistory: prof.comebackHistory || [],
      xpOffset: prof.xpOffset ?? 0,
      xpStartDay: prof.xpStartDay ?? 1,
      // What other periods had already paid on dates this one shared with
      // them (utils/sameDayGuard.js), kept so a recomputation or a restore
      // prices the archive exactly as it was priced live.
      ...(hasCredits(prof.xpEarnedElsewhere) ? { xpEarnedElsewhere: prof.xpEarnedElsewhere } : {}),
      // Performance / scoring record (permanent)
      finalScore: scoreObj ? scoreObj.score : null,
      scoreAvailable: !!(scoreObj && scoreObj.hasData),
      passingScore: cfg.passingScore,
      keystoneRequirement: cfg.keystoneRequirement,
      keystoneAdherence: scoreObj ? scoreObj.keystoneAdherence : null,
      passed,
      completionBonus: cfg.completionBonus,
      bonusEarned,
      taskXP,
      bonusXP,
      resultDate: completed ? getTodayStr() : null,
    };
  }, [profiles, allDays, quoteData, weeklyReflections, getDayCompletion]);

  /**
   * Archive entry for the SUPPORT challenge.
   *
   * Structurally identical to a primary archive so every existing archive
   * reader, insight and result screen works on it unchanged. Two differences:
   * `lane: 'support'` records which slot it ran in, and its `days` map is
   * re-keyed to the SUPPORT challenge's own day numbers — so the archive reads
   * as a self-contained challenge with its own Day 1, independent of whatever
   * primary it happened to run beside.
   */
  /**
   * Archive entry for the SUPPORT lane.
   *
   * `reason` says how the attempt ended and is recorded honestly:
   *   'completed'   — it ran past its final day (completeSupportChallenge)
   *   'ended_early' — the user stopped it (endSupportChallenge)
   *
   * An early end is never dressed up as completed, passed or failed: a run the
   * user chose to stop has no meaningful pass/fail result, so those fields are
   * null rather than a verdict the data does not support.
   *
   * Returns null for an attempt that never reached Day 1 — cancelling a
   * scheduled support challenge must not fabricate a history entry for days that
   * never happened.
   */
  const buildSupportArchiveEntry = useCallback((profId, reason = 'completed') => {
    const prof = profiles[profId];
    const meta = challengeOf(prof, LANE.SUPPORT);
    const start = startOf(prof, LANE.SUPPORT);
    if (!meta || !start) return null;
    if (isScheduled({ challengeStart: start })) return null;   // never began
    const rawDay = challengeDayNumber(start);
    if (!rawDay) return null;

    const tasks = tasksForLane(prof.tasks, LANE.SUPPORT);
    if (!tasks.length) return null;
    const dayNum = Math.min(rawDay, meta.durationDays || rawDay);
    const profDays = allDays[profId] || {};

    // Re-key the shared day records onto this challenge's own day numbering.
    const days = {};
    for (let i = 1; i <= dayNum; i++) {
      const key = recordKeyForLaneDay(prof, LANE.SUPPORT, i);
      const d = key == null ? null : profDays[key];
      if (d) days[i] = { ...d, dayNumber: i };
    }
    if (Object.keys(days).length === 0) return null;

    const scoreObj = computeChallengeScore(allDays, profiles, profId, rawDay, LANE.SUPPORT);
    const cfg = getPassingConfig(meta);
    const endedEarly = reason === 'ended_early';
    // An attempt the user stopped is not completed, and has no pass/fail verdict.
    const completed = !endedEarly && meta.durationDays != null && rawDay >= meta.durationDays;
    const passed = endedEarly ? null : (scoreObj ? isChallengePassed(scoreObj, meta) : null);

    return {
      id: `arch_sup_${Date.now()}`,
      lane: LANE.SUPPORT,
      archivedAt: getTodayStr(),
      challenge: { ...meta },
      challengeStart: start,
      endDayNum: dayNum,
      endDate: getDateForDayNumber(start, dayNum),
      // How it ended, and the honest length. `daysActive` is what actually
      // happened — never the planned duration.
      endReason: reason,
      endedEarly,
      endedOn: getTodayStr(),
      daysActive: dayNum,
      plannedDurationDays: meta.durationDays ?? null,
      completed,
      completionDate: completed ? getTodayStr() : null,
      tasks,
      days,
      quoteData: {},
      weeklyReflections: {},
      // The weekly-requirement engine evaluates the PRIMARY lane only, so a
      // support challenge never had its own sessions to preserve — and
      // profile.weeklySessions belongs to the primary attempt and is deliberately
      // left untouched when a support challenge ends.
      weeklySessions: [],
      weeklyRequirements: { tracked: false, reason: 'weekly requirements are tracked for the primary challenge only' },
      // Default 0. endSupportChallenge overwrites this with the XP that actually
      // LEAVES the current challenge when the support rows are removed — a
      // transfer, never a gain. Shared habits stay in the list, so their XP never
      // moves and can never be counted twice; only support-only rows carry over.
      xpEarned: 0,
      // The era its figures are in: the PRIMARY's, whose rate card priced
      // every row. The support descriptor carries no stamp of its own.
      xpEconomyVersion: economyVersionOf(prof.activeChallenge),
      badges: [],
      comebackHistory: [],
      xpOffset: 0,
      xpStartDay: 1,
      finalScore: scoreObj ? scoreObj.score : null,
      scoreAvailable: !!(scoreObj && scoreObj.hasData),
      passingScore: cfg.passingScore,
      keystoneRequirement: cfg.keystoneRequirement,
      keystoneAdherence: scoreObj ? scoreObj.keystoneAdherence : null,
      passed,
      completionBonus: 0,
      bonusEarned: false,
      taskXP: 0,
      bonusXP: 0,
      resultDate: completed ? getTodayStr() : null,
    };
  }, [profiles, allDays]);

  /**
   * The XP record of a segment that is ending with nothing to archive.
   *
   * buildArchiveEntry only archives a segment that holds day records, so a
   * period with none — typically a Forge Daily stretch spent entirely away —
   * used to vanish at the next transition and take its missed-day penalties
   * with it. Its figures are kept instead, as a ledger entry in DISPLAY units,
   * so the transition moves no XP. Null when the segment moved no XP at all.
   *
   * `throughDay` ends the segment early, exactly as buildArchiveEntry's does.
   */
  const carriedSegmentFor = useCallback((profId, opts = {}) => {
    const prof = profiles[profId];
    if (!prof?.challengeStart || isScheduled(prof)) return null;
    const live = getDayNumber(profId);
    if (!live) return null;
    const dayNum = opts.throughDay == null ? live : Math.min(live, opts.throughDay);
    if (!(dayNum >= 1)) return null;
    const seg = computeTotalXP(allDays, profiles, profId, getDayCompletion, dayNum, dayNum);
    if (!(seg.gained > 0) && !(seg.lost > 0)) return null;
    const scale = displayScaleFor(economyVersionOf(prof.activeChallenge));
    const missed = missedDayDetail({
      days: allDays[profId] || {},
      tasks: prof.tasks || [],
      meta: prof.activeChallenge,
      challengeStart: prof.challengeStart,
      rawDay: getRawDayNumber(profId),
      dayNum,
      penaltiesEnabled: prof.xpPenalties !== false,
      xpStartDay: prof.xpStartDay ?? 1,
    });
    return {
      id: `carry_${Date.now()}`,
      at: getTodayStr(),
      name: prof.activeChallenge?.name || 'Challenge',
      templateId: prof.activeChallenge?.templateId || null,
      challengeStart: prof.challengeStart,
      endDayNum: dayNum,
      endDate: getDateForDayNumber(prof.challengeStart, dayNum),
      gained: Math.round(seg.gained * scale),
      lost: Math.round(seg.lost * scale),
      missedDays: missed.missedDays,
      missedPenalty: Math.round(missed.totalPenalty * scale),
    };
  }, [profiles, allDays, getDayCompletion, getDayNumber, getRawDayNumber]);

  /**
   * Everything that ends the live primary segment goes through this: the
   * archive entry when there is one, otherwise the ledger record that keeps
   * its XP. Exactly one of the two is returned (or neither, for a segment that
   * moved no XP), so a transition can never both archive and carry.
   */
  const closeLiveSegment = useCallback((profId, opts = {}) => {
    const entry = buildArchiveEntry(profId, opts);
    return { entry, carried: entry ? null : carriedSegmentFor(profId, opts) };
  }, [buildArchiveEntry, carriedSegmentFor]);

  /**
   * Every period of a profile as the same-day guard reads them
   * (utils/sameDayGuard.js): its archives, less `exceptArchiveId`, and — the
   * one about to close — the live period with all its rows. Read before the
   * transition writes anything, so the live period is still live here.
   */
  const periodsOf = useCallback((profId, { exceptArchiveId = null, withLive = true } = {}) => {
    const list = (archives[profId] || [])
      .filter(a => a && a.id !== exceptArchiveId)
      .map(segmentOfArchive)
      .filter(Boolean);
    if (withLive) {
      const live = segmentOfLive(profiles[profId], allDays[profId], getTodayStr());
      if (live) list.push(live);
    }
    return list;
  }, [archives, profiles, allDays]);

  /**
   * Start a new challenge. The current challenge (if any) is archived first —
   * nothing is deleted. Only active-challenge progress resets: day data,
   * challenge XP, and comeback state. Lifetime data (archives, quote
   * reflections, experiments, profile settings) is preserved.
   *
   * options (all optional):
   *   challenge — { templateId, name, emoji, variant, durationDays } descriptor
   *   tasks     — task list for the new challenge; replaces the profile's daily
   *               tasks (the outgoing list is preserved in the archive entry)
   */
  const startChallenge = useCallback((profId = activeProfile, options = null) => {
    // ── Activation is ALWAYS explicit ──────────────────────────────────────
    // Selecting a challenge and activating one are separate actions. Without a
    // chosen descriptor AND its own task set there is nothing to start, so this
    // refuses rather than inventing an attempt. This is the structural reason a
    // hybrid state (one challenge's metadata beside another's tasks) can no
    // longer exist: both halves arrive together or neither is written.
    if (!options?.challenge?.templateId) return false;
    if (!options?.tasks?.length) return false;
    if (!beginTransition(profId)) return false;

    // What today has already paid, read before anything closes: the new
    // attempt pays only for what is new today (utils/sameDayGuard.js).
    const earnedElsewhere = freshStamp(periodsOf(profId), getTodayStr());

    // Archive BOTH lanes before anything is replaced, so a stacked pair leaves
    // two independent records rather than losing the support challenge. A
    // segment with nothing to archive keeps its XP in the ledger instead, so
    // starting the new challenge cannot hand back what the old one cost.
    const { entry, carried } = closeLiveSegment(profId);
    const supportEntry = buildSupportArchiveEntry(profId, 'ended_early');
    const newEntries = [entry, supportEntry].filter(Boolean);
    if (newEntries.length) {
      setArchives(prev => ({ ...prev, [profId]: [...(prev[profId] || []), ...newEntries] }));
    }
    // Stamp the attempt with the current XP economy and price its tasks from
    // the resulting daily budget. Doing this at START is what keeps an attempt
    // on its own rates for life: the engine reads the stamp, never global
    // config, so a later rebalance cannot change a running challenge.
    const stamp = stampAttempt({
      meta: { ...NEW_ATTEMPT_DEFAULTS, ...options.challenge },
      tasks: options.tasks,
      template: getTemplateById(options.challenge.templateId),
    });
    const meta = stamp.meta;
    const stampedTasks = stamp.tasks;
    // A setup-time Cold Exposure Upgrade is required from day one — pin its
    // activation to the challenge start (today) so date-aware grading matches.

    // Day 1 may be today or a future local date (a scheduled start). Everything
    // else — weekly requirements, cold exposure, scoring — anchors to it.
    const startDate = options?.startDate || getTodayStr();
    // A brand-new attempt tracks weekly requirements from DAY 1, not from the
    // day it was set up, so a scheduled challenge's week 1 begins on Day 1.
    if (hasWeeklyRequirements(meta) && !meta.weeklyRequirementsStartDate) {
      meta.weeklyRequirementsStartDate = startDate;
    }
    if (isColdExposureEnabled(meta)) meta.coldExposureUpgradeStartDate = startDate;
    // Future Self Letter is stored on the challenge descriptor, so it archives
    // with the challenge (buildArchiveEntry snapshots the descriptor) and is
    // never overwritten by a later challenge.
    if (options?.futureSelfLetter) {
      meta.futureSelfLetter = { ...options.futureSelfLetter, writtenAt: getTodayStr() };
    }
    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        challengeStart: startDate,
        activeChallenge: meta,
        // Starting a NEW primary clears the support lane: a support challenge is
        // chosen to complement one specific primary, so it never silently
        // carries over onto a different one. (Its progress was archived above,
        // through buildArchiveEntry, before anything was replaced.)
        supportChallenge: null,
        supportChallengeStart: null,
        pendingPrimaryChoice: null,
        // The new attempt's task list is generated from ITS OWN template/mode/
        // duration/upgrades and REPLACES whatever was there. It is never merged
        // with, or defaulted to, the outgoing challenge's list — that list has
        // already been snapshotted into the archive entry above.
        tasks: stampedTasks.map((t, i) => ({ ...t, source: 'template', order: i, challenges: [LANE.PRIMARY] })),
        // Bonus Missions are per-challenge: seed from the new challenge (or clear).
        bonusMissions: (options?.bonusMissions || []).map((m, i) => ({ ...m, source: 'template', recurring: true, order: i })),
        xpOffset: 0,
        xpStartDay: 1,
        comebackMode: { active: false, dayStart: null, dismissedAt: null },
        comebackHistory: [],
        weeklySessions: [],
        // Volume and exercise history belong to the attempt (they are archived
        // with it just above), so a new attempt starts from a clean slate.
        volumeSets: [],
        exerciseLog: [],
        cycleLogs: [],
        lastCompletion: null,
        xpEarnedElsewhere: earnedElsewhere,
        ...(carried ? { xpLedger: appendCarried(prev[profId]?.xpLedger, carried) } : {}),
      },
    }));
    setAllDays(prev => ({ ...prev, [profId]: {} }));
    setWeeklyReflectionsState(prev => {
      const next = { ...prev, [profId]: {} };
      saveLS('weeklyReflections', next);
      return next;
    });
    return true;
  }, [activeProfile, beginTransition, periodsOf, closeLiveSegment, buildSupportArchiveEntry, setArchives, setProfiles, setAllDays]);

  // ── Support challenge lifecycle ───────────────────────────────────────────


  /**
   * Stack a SUPPORT challenge alongside the running primary.
   *
   * The primary is not touched in any way: its descriptor, start date, day
   * records, XP, weekly sessions and archives all stay exactly as they are. Only
   * the shared daily task list grows — and only by the support challenge's
   * NON-duplicate requirements, because mergeSupportTasks folds any habit both
   * challenges require into the single row that already exists.
   *
   * Returns false when it cannot stack (no primary, one already stacked, or a
   * conflicting pairing); the caller surfaces the reason.
   */
  const addSupportChallenge = useCallback((options, profId = activeProfile) => {
    const prof = profiles[profId];
    if (!prof?.challengeStart || !options?.challenge) return false;
    if (hasSupportChallenge(prof)) return false;                 // never more than two
    if (isBaselineMeta(prof.activeChallenge)) return false;     // a support needs a real primary
    const primaryId = prof.activeChallenge?.templateId;
    if (primaryId && primaryId === options.challenge.templateId) return false;
    if (!canStack(primaryId, options.challenge.templateId)) return false;
    // Never stack across an economy boundary. The engine applies one rate card
    // and one display scale per day, both the primary's, so an era-2 support
    // habit inside an era-1 segment would be worth ten times its own value.
    // Refused rather than repriced — see utils/eraSafety.js.
    //
    // Compared against the era a new attempt is priced under, NOT against the
    // incoming descriptor: a support descriptor carries no economy stamp (this
    // function has never written one), so reading its version would say "era 1"
    // for every pairing and refuse them all.
    if (!checkStackEras(prof.activeChallenge, CURRENT_ECONOMY_VERSION).ok) return false;

    const startDate = options.startDate || getTodayStr();
    const meta = { ...NEW_ATTEMPT_DEFAULTS, ...options.challenge };
    if (hasWeeklyRequirements(meta) && !meta.weeklyRequirementsStartDate) {
      meta.weeklyRequirementsStartDate = startDate;
    }
    if (isColdExposureEnabled(meta)) meta.coldExposureUpgradeStartDate = startDate;
    if (options.futureSelfLetter) {
      meta.futureSelfLetter = { ...options.futureSelfLetter, writtenAt: getTodayStr() };
    }
    const supportTasks = (options.tasks || []).map(t => ({ ...t, source: 'template' }));
    const { tasks } = mergeSupportTasks(prof.tasks || [], supportTasks);

    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        supportChallenge: meta,
        supportChallengeStart: startDate,
        tasks,
      },
    }));
    return true;
  }, [activeProfile, profiles, setProfiles]);

  /**
   * Whether this profile's primary can take a Support Challenge at all, and why
   * not when it cannot. Read-only — the picker asks before it offers anything,
   * so a refusal is explained up front instead of at the last tap.
   */
  const supportEraCheck = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    return checkStackEras(prof?.activeChallenge, CURRENT_ECONOMY_VERSION);
  }, [activeProfile, profiles]);

  /**
   * What adding a support challenge would do to the daily list — the shared
   * habits it would merge and how many rows it would actually add. Pure preview,
   * changes nothing.
   */
  const previewSupportChallenge = useCallback((supportTasks, profId = activeProfile) => {
    return previewMerge(profiles[profId]?.tasks || [], supportTasks || []);
  }, [activeProfile, profiles]);

  /**
   * End the support challenge. Archives it first when it produced any real
   * progress, then removes its rows from the daily list. The PRIMARY challenge
   * is completely unaffected — same descriptor, same start date, same day
   * records, same XP, same score.
   */
  const endSupportChallenge = useCallback((profId = activeProfile, reason = 'ended_early') => {
    const prof = profiles[profId];
    if (!hasSupportChallenge(prof)) return false;
    if (!beginTransition(profId)) return false;
    const nextTasks = stripSupportTasks(prof.tasks || []);

    // XP in Forge is DERIVED: the current task list is re-applied to every logged
    // day. Dropping the support challenge's rows would therefore silently erase
    // XP the user genuinely earned on days they genuinely completed. Measure that
    // difference once, here, and bank it in BOTH places so nothing moves and
    // nothing duplicates:
    //
    //   • the support ARCHIVE takes it as xpEarned  → Lifetime XP is unchanged
    //     (computeLifetimeXP sums archives + the current challenge's raw total,
    //     which is about to drop by exactly this amount — a transfer, not a gain);
    //   • xpOffset takes it too → the visible Challenge XP total is unchanged,
    //     so ending a support challenge never looks like a punishment.
    //
    // Only support-ONLY rows contribute: a shared habit stays in the list, so its
    // XP never moves and can never be counted a second time.
    //
    // The transfer is SIGNED and kept gross. Rows the user left unticked cost
    // penalties too, so removing them can raise the total rather than lower
    // it; clipping that at zero handed those penalties back. Moving the
    // earned and lost XP across separately keeps Lifetime XP exactly where it
    // was, a net loss included.
    const dayNum = getDayNumber(profId);
    const transfer = { gained: 0, lost: 0, net: 0 };
    if (dayNum) {
      const before = computeTotalXP(allDays, profiles, profId, getDayCompletion, dayNum, dayNum);
      const after = computeTotalXP(
        allDays,
        { ...profiles, [profId]: { ...prof, tasks: nextTasks, supportChallenge: null, supportChallengeStart: null } },
        profId, getDayCompletion, dayNum, dayNum,
      );
      transfer.gained = before.gained - after.gained;
      transfer.lost = before.lost - after.lost;
      transfer.net = before.rawTotal - after.rawTotal;
    }
    const banked = Math.max(0, transfer.net);
    const moved = transfer.gained !== 0 || transfer.lost !== 0;
    // The leaving rows' XP is banked just below. Stamp what they paid, date by
    // date, so adding the same habits back later cannot pay those dates again
    // (utils/sameDayGuard.js). The rows that stay are different habits by
    // construction — a shared habit is one row and stays — so nothing they
    // earn is affected.
    const keptIds = new Set(nextTasks.map(t => t.id));
    const earnedElsewhere = dayNum ? mergeStamps(prof.xpEarnedElsewhere, rowsPaidStamp({
      start: prof.challengeStart,
      meta: prof.activeChallenge,
      rows: (prof.tasks || []).filter(t => !keptIds.has(t.id)),
      days: allDays[profId] || {},
      firstDay: prof.xpStartDay ?? 1,
      lastDay: dayNum,
    })) : prof.xpEarnedElsewhere;
    // The XP was computed under the PRIMARY's rate card, so that is the era
    // the archive's figures are in. The support descriptor carries no stamp of
    // its own, and without this the archive was read as era 1 — ten times its
    // real value.
    const era = economyVersionOf(prof.activeChallenge);

    // Null for a scheduled attempt that never reached Day 1 — cancelling one
    // must not write a misleading "ended early" record for days that never
    // happened. The slot is still cleared below.
    const entry = buildSupportArchiveEntry(profId, reason);
    if (entry) {
      setArchives(prev => ({ ...prev, [profId]: [...(prev[profId] || []), {
        ...entry,
        xpEarned: banked,
        taskXP: banked,
        xpGained: transfer.gained,
        xpLost: transfer.lost,
        xpAccounting: GROSS_ACCOUNTING,
        xpEconomyVersion: era,
      }] }));
    }
    // Rows that moved XP but left nothing to archive still take it with them.
    const scale = displayScaleFor(era);
    const carried = !entry && moved ? {
      id: `carry_sup_${Date.now()}`,
      at: getTodayStr(),
      name: prof.supportChallenge?.name || 'Support Challenge',
      templateId: prof.supportChallenge?.templateId || null,
      challengeStart: prof.supportChallengeStart || null,
      endDate: getTodayStr(),
      gained: Math.round(transfer.gained * scale),
      lost: Math.round(transfer.lost * scale),
      missedDays: 0,
      missedPenalty: 0,
      lane: LANE.SUPPORT,
    } : null;

    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        // ONLY these fields change. The primary's descriptor, start date,
        // day records, XP, streak, weeklySessions, Future Self letter, upgrades
        // and reflections are all deliberately absent from this update, so the
        // primary attempt cannot be restarted, re-anchored or re-graded here.
        supportChallenge: null,
        supportChallengeStart: null,
        tasks: nextTasks,
        xpEarnedElsewhere: earnedElsewhere,
        xpOffset: (prev[profId].xpOffset ?? 0) + transfer.net,
        ...(carried ? { xpLedger: appendCarried(prev[profId]?.xpLedger, carried) } : {}),
      },
    }));
    return true;
  }, [activeProfile, profiles, allDays, getDayCompletion, getDayNumber, setProfiles, setArchives, buildSupportArchiveEntry, beginTransition]);

  /**
   * True when the support challenge is prepared but has not reached Day 1.
   *
   * The UI says "Cancel Support Challenge" for one of these rather than "End",
   * because nothing has happened yet to end — and no archive entry is written.
   */
  const isSupportScheduled = useCallback((profId = activeProfile) => {
    const start = profiles[profId]?.supportChallengeStart;
    return !!profiles[profId]?.supportChallenge && !!start && isScheduled({ challengeStart: start });
  }, [activeProfile, profiles]);

  /**
   * Promote the running SUPPORT challenge into the PRIMARY slot.
   *
   * Offered (never forced) when the primary finishes. Day records are re-keyed
   * from the old primary's numbering onto the support challenge's own Day 1, so
   * every completion already logged against it survives the move and its
   * progress continues from where it actually is — not from day 1.
   */
  const promoteSupportToPrimary = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    if (!hasSupportChallenge(prof)) return false;
    if (!beginTransition(profId)) return false;
    const oldStart = prof.challengeStart;
    const newStart = prof.supportChallengeStart;
    // The economy the support ran under, and the days its finished primary
    // already banked (utils/supportPromotion.js). Without the stamp the
    // promoted attempt was read as the pre-October economy, ten times over;
    // without the start day it counted the shared days a second time.
    const basis = promotionBasis(prof, archives[profId] || []);
    const meta = promotedDescriptor(prof.supportChallenge, basis.era);
    // Support rows become the new primary's rows; primary-only rows retire with
    // the challenge that owned them (exactly as any challenge switch works).
    // Their XP values are kept as they are: nothing is repriced.
    const tasks = tasksForLane(prof.tasks, LANE.SUPPORT)
      .map((t, i) => { const { mergedFrom, targetConflict, ...rest } = t; return { ...rest, challenges: [LANE.PRIMARY], order: i }; });

    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        challengeStart: newStart,
        activeChallenge: meta,
        tasks,
        supportChallenge: null,
        supportChallengeStart: null,
        pendingPrimaryChoice: null,
        lastCompletion: null,
        // Counted from the first day the finished primary did not bank. The
        // slate after a completion is already on the support's numbering, so a
        // later start it was given is kept.
        xpStartDay: Math.max(
          basis.firstUnbanked,
          prev[profId]?.challengeStart === newStart ? (prev[profId]?.xpStartDay ?? 1) : 1,
        ),
        weeklySessions: hasWeeklyRequirements(meta) ? (prev[profId].weeklySessions || []) : [],
      },
    }));
    setAllDays(prev => ({ ...prev, [profId]: rekeyDays(prev[profId] || {}, oldStart, newStart) }));
    return true;
  }, [activeProfile, profiles, archives, beginTransition, setProfiles, setAllDays]);

  /** Dismiss the "what next?" prompt shown when a primary finishes beside a support. */
  const clearPrimaryChoice = useCallback((profId = activeProfile) => {
    setProfiles(prev => ({ ...prev, [profId]: { ...prev[profId], pendingPrimaryChoice: null } }));
  }, [activeProfile, setProfiles]);

  // Build the Challenge Complete summary shown after a challenge finishes.
  function buildCompletionSummary(entry, profId = activeProfile) {
    const days = entry.days || {};
    const tasks = entry.tasks || [];
    const keystoneTasks = keystoneHabitsOf(tasks);
    let perfectDays = 0, compSum = 0, compCount = 0, ksTotal = 0, ksDone = 0, daysLogged = 0;
    const logged = [];
    for (let i = 1; i <= entry.endDayNum; i++) {
      const d = days[i];
      const hasActivity = d && (Object.values(d.tasks || {}).some(Boolean) || (d.notes || '').trim());
      if (hasActivity) { daysLogged++; logged.push(d); }
      // Date-aware: Cold Shower only counts from its activation date onward.
      const dayTasks = requiredTasksForDay(tasks, entry.challenge, entry.challengeStart, i);
      const done = d ? dayTasks.filter(t => d.tasks?.[t.id]).length : 0;
      const pct = dayTasks.length ? Math.round((done / dayTasks.length) * 100) : 0;
      compSum += pct; compCount++;
      if (dayTasks.length && done === dayTasks.length) perfectDays++;
      if (d) for (const kt of keystoneTasks) { ksTotal++; if (d.tasks?.[kt.id]) ksDone++; }
    }
    // "Changes During This Challenge": averaged first-half vs second-half of the
    // logged challenge days for every tracked metric (no single-day baseline).
    // Primary: the user's pre-challenge baseline vs this challenge's average.
    // The baseline is drawn from ALL prior history (older archived challenges and
    // Forge Daily / non-challenge days), strictly before this challenge started —
    // buildTimeline unifies both sources by date, and computeChallengeChanges
    // enforces date < challengeStart so the challenge can never seed its own
    // baseline. Secondary: the within-challenge (first vs second half) trend.
    const historyEntries = buildTimeline(
      { challengeStart: entry.challengeStart, tasks: entry.tasks },
      allDays[profId] || {},
      archives[profId] || [],
    );
    const changesResult = computeChallengeChanges(days, entry.endDayNum, {
      challengeStart: entry.challengeStart,
      historyEntries,
    });
    const trend = computeWithinChallengeTrend(days, entry.endDayNum);

    // Energy Reset: the early-days vs final-days energy result. Built only from
    // the ratings the user actually logged — a day they skipped is absent, not
    // zero, and when there is not enough data the screen says so rather than
    // inventing a change. Associations are observational and worded as such.
    //
    // The comparison window and how many patterns are surfaced both scale with
    // the length the user chose: a 30-day run compares a week against a week and
    // can show a trajectory, while a 7-day run compares three days against
    // three. The evidence bar for a pattern is the same at every length.
    const energySummary = (() => {
      if (entry.challenge?.templateId !== ENERGY_RESET_TEMPLATE_ID) return null;
      const durationDays = entry.challenge?.durationDays || entry.endDayNum;
      const depth = insightDepth(durationDays);
      return buildEnergySummary({
        days,
        endDayNum: entry.endDayNum,
        tasks: entry.tasks || [],
        baseline: entry.challenge?.energyReset?.baseline || null,
        lagKeys: LAGGED_HABIT_KEYS,
        windowSize: windowForDuration(durationDays),
        maxAssociations: depth.maxAssociations,
        trajectory: depth.trajectory,
        depthNote: depth.note,
      });
    })();

    // Women's Hormone Health: the cycle-to-cycle comparison. Built from the
    // archived check-ins only — nothing is estimated, and a metric without real
    // values at both ends simply does not appear.
    const cycleSummary = (() => {
      if (entry.challenge?.templateId !== HORMONE_HEALTH_TEMPLATE_ID) return null;
      const cycles = groupCycles(entry.cycleLogs || []);
      return {
        tracked: true,
        cycles: cycles.map(c => ({
          index: c.index, stage: c.stage?.label || null, start: c.start, end: c.end, days: c.days,
          avgPain: c.avgPain, worstPain: c.worstPain, avgEnergy: c.avgEnergy, avgMood: c.avgMood,
          avgBloating: c.avgBloating, avgSleepQuality: c.avgSleepQuality,
          lifeImpact: c.lifeImpact, exerciseDisruptedDays: c.exerciseDisruptedDays,
          workDisruptedDays: c.workDisruptedDays, heavyFlowDays: c.heavyFlowDays,
        })),
        changes: compareCycles(cycles),
        safetyFlags: safetyFlags(cycles, entry.cycleLogs || []),
        // Severe symptoms that persisted despite completing the challenge. The
        // completion screen uses this to say plainly that this is not a
        // discipline failure and is worth medical attention.
        persistentSymptoms: persistentSymptomsAtCompletion(cycles),
        enoughData: cycles.length >= 2,
      };
    })();

    return {
      cycleSummary,
      energySummary,
      name: entry.challenge?.name,
      emoji: entry.challenge?.emoji,
      variant: entry.challenge?.variant,
      templateId: entry.challenge?.templateId,
      // The era this attempt ran under, so the result screen can quote its XP
      // on the lifetime ladder rather than in the attempt's own stored units.
      xpEconomyVersion: archiveEraOf(entry),
      coldExposureEnabled: !!entry.challenge?.coldExposureUpgradeEnabled,
      // So "Retry" can start the next attempt at the right daily length: the
      // current recommendation when this one took the recommendation, the same
      // length when it was chosen (or when nobody recorded which).
      mentalTrainingMinutes: entry.challenge?.mentalTraining?.minutes ?? null,
      mentalTrainingSource: entry.challenge?.mentalTraining?.minutesSource ?? null,
      weeklyRequirements: entry.weeklyRequirements || { tracked: false },
      coldExposureStartDate: entry.challenge?.coldExposureUpgradeStartDate || null,
      challengeStart: entry.challengeStart || null,
      durationDays: entry.challenge?.durationDays,
      completionDate: entry.completionDate || getTodayStr(),
      xpEarned: entry.xpEarned,
      badges: entry.badges || [],
      badgeId: entry.challenge?.badgeId || null,
      daysLogged,
      perfectDays,
      avgCompletion: compCount ? Math.round(compSum / compCount) : 0,
      keystonePct: ksTotal ? Math.round((ksDone / ksTotal) * 100) : 0,
      hasKeystones: keystoneTasks.length > 0,
      reflections: entry.weeklyReflections || {},
      letter: entry.challenge?.futureSelfLetter || null,
      changes: changesResult.changes,
      changesHasBaseline: changesResult.hasBaseline,
      changesLimited: changesResult.limited,
      trend,
      // Challenge Performance result (percentage score system)
      finalScore: entry.finalScore ?? null,
      scoreAvailable: entry.scoreAvailable !== false && entry.finalScore != null,
      // Old archives completed before a threshold was stored keep the historical
      // 75% context (their pass/fail was decided under the old default).
      passingScore: entry.passingScore ?? LEGACY_PASSING_SCORE,
      keystoneRequirement: entry.keystoneRequirement ?? DEFAULT_KEYSTONE_REQUIREMENT,
      keystoneAdherence: entry.keystoneAdherence ?? null,
      passed: entry.passed ?? null,
      completionBonus: entry.completionBonus ?? 0,
      bonusEarned: !!entry.bonusEarned,
      taskXP: entry.taskXP ?? entry.xpEarned ?? 0,
      bonusXP: entry.bonusXP ?? 0,
    };
  }

  /**
   * Complete the active challenge: archive it (with completion metadata), store
   * a Challenge Complete summary, and land on the profile's baseline (Forge
   * Daily, or Everyday if chosen) so the app never stays frozen on the final
   * day. Lifetime data is preserved.
   */
  const completeChallenge = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    if (!prof?.challengeStart) return;
    if (isBaselineMeta(prof.activeChallenge)) return; // a baseline never "completes"
    if (isScheduled(prof)) return; // never begun — cannot complete
    if (!beginTransition(profId)) return;

    // Read before anything closes: every period this profile has, the finishing
    // one included, for the new period's same-day stamp (utils/sameDayGuard.js).
    const periods = periodsOf(profId);
    const { entry, carried } = closeLiveSegment(profId);
    const summary = entry ? buildCompletionSummary(entry, profId) : null;
    if (entry) {
      setArchives(prev => ({ ...prev, [profId]: [...(prev[profId] || []), entry] }));
    }
    const carriedLedger = (prev) => (carried ? { xpLedger: appendCarried(prev[profId]?.xpLedger, carried) } : {});

    // ── A support challenge is still running ────────────────────────────────
    // Finishing the primary must not quietly end it. The primary slot drops to
    // the Forge Daily baseline (the app's "no active primary" state) anchored to
    // the SUPPORT's Day 1, and the day records are re-keyed to that anchor so
    // the support challenge's own progress is fully preserved. The user is then
    // prompted to promote it, choose a new primary, or stay as they are —
    // pendingPrimaryChoice records that the decision is theirs to make.
    if (hasSupportChallenge(prof)) {
      const supportStart = prof.supportChallengeStart;
      // The finished primary's archive (or its carried record) has banked
      // every day up to its final day — including the days the support ran
      // beside it, whose rows were part of the same daily list. The re-keyed
      // records below keep those days for the support's own progress, but
      // their XP is already counted, so the new segment's XP starts on the
      // first day that is not. Without this, those days paid twice, and the
      // baseline's habits were charged for days before the baseline existed.
      const bankedThrough = entry?.endDate || carried?.endDate || null;
      const firstUnbanked = bankedThrough && supportStart && bankedThrough >= supportStart
        ? (dayNumberForDate(supportStart, bankedThrough) || 0) + 1
        : 1;
      const supportTasks = tasksForLane(prof.tasks, LANE.SUPPORT)
        .map(t => { const { mergedFrom, targetConflict, ...rest } = t; return rest; });
      const { tasks } = mergeSupportTasks(
        FORGE_DAILY_TASKS.map(t => ({ ...t, source: 'template', challenges: [LANE.PRIMARY] })),
        supportTasks,
      );
      // The same records carry on under the support's numbering, so the stamp
      // is worked out over them: what other periods paid on the dates the new
      // period counts, never what these records already earned.
      const baselineMeta = stampedBaseline().meta;
      const earnedElsewhere = restamp({
        start: supportStart,
        meta: baselineMeta,
        tasks,
        days: rekeyDays(allDays[profId] || {}, prof.challengeStart, supportStart),
        firstDay: Math.max(1, firstUnbanked),
        lastDay: dayNumberForDate(supportStart, getTodayStr()) || 0,
        stamp: prof.xpEarnedElsewhere,
        others: periods,
      });
      setProfiles(prev => ({
        ...prev,
        [profId]: {
          ...prev[profId],
          challengeStart: supportStart,
          activeChallenge: baselineMeta,
          tasks,
          xpEarnedElsewhere: earnedElsewhere,
          bonusMissions: [],
          lastCompletion: summary,
          pendingPrimaryChoice: {
            finishedName: prof.activeChallenge?.name || null,
            supportName: prof.supportChallenge?.name || null,
            supportEmoji: prof.supportChallenge?.emoji || null,
            // What a promotion needs (utils/supportPromotion.js): the economy
            // the support ran under — the finished primary's — and the last
            // day that primary's record banked.
            supportEconomyVersion: economyVersionOf(prof.activeChallenge),
            bankedThrough,
          },
          xpOffset: 0,
          xpStartDay: Math.max(1, firstUnbanked),
          comebackMode: { active: false, dayStart: null, dismissedAt: null },
          comebackHistory: [],
          weeklySessions: hasWeeklyRequirements(prof.supportChallenge) ? (prev[profId].weeklySessions || []) : [],
          ...carriedLedger(prev),
        },
      }));
      setAllDays(prev => ({ ...prev, [profId]: rekeyDays(prev[profId] || {}, prof.challengeStart, supportStart) }));
      return;
    }

    // With no support challenge running, the profile lands on the baseline it
    // chose to run between challenges: Forge Daily unless it chose Everyday
    // (utils/baselineChoice.js). The completion screen offers the other.
    const landing = stampedLanding(preferredBaseline(prof));
    // Finishing on the final day itself: that day is already paid in the
    // archive, so the baseline that starts today pays only what is new.
    const earnedElsewhere = freshStamp(periods, getTodayStr());
    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        challengeStart: getTodayStr(),
        activeChallenge: landing.meta,
        tasks: landing.tasks,
        bonusMissions: [],
        lastCompletion: summary,
        xpOffset: 0,
        xpStartDay: 1,
        xpEarnedElsewhere: earnedElsewhere,
        comebackMode: { active: false, dayStart: null, dismissedAt: null },
        comebackHistory: [],
        weeklySessions: [],
        ...carriedLedger(prev),
      },
    }));
    setAllDays(prev => ({ ...prev, [profId]: {} }));
    setWeeklyReflectionsState(prev => {
      const next = { ...prev, [profId]: {} };
      saveLS('weeklyReflections', next);
      return next;
    });
  }, [activeProfile, profiles, allDays, beginTransition, periodsOf, closeLiveSegment, buildSupportArchiveEntry, setArchives, setProfiles, setAllDays]);

  /**
   * The SUPPORT challenge has run past its final day: archive it and clear the
   * support slot. The primary challenge continues completely untouched — this
   * never resets, re-anchors or re-scores it.
   */
  const completeSupportChallenge = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    if (!hasSupportChallenge(prof)) return false;
    if (!laneIsComplete(prof, LANE.SUPPORT)) return false;
    return endSupportChallenge(profId, 'completed');
  }, [activeProfile, profiles, endSupportChallenge]);

  /** Dismiss the Challenge Complete screen (stay on Forge Daily). */
  const dismissCompletion = useCallback((profId = activeProfile) => {
    setProfiles(prev => ({ ...prev, [profId]: { ...prev[profId], lastCompletion: null } }));
  }, [activeProfile, setProfiles]);

  /**
   * Enter a baseline — Forge Daily or Everyday — the app's NO ACTIVE CHALLENGE
   * state. Every baseline transition comes through here.
   *
   * It archives the running attempt(s) exactly once, through the same guard
   * and closing step every transition uses, and starts the baseline today. It
   * deliberately does NOT instantiate a challenge: the person picks one from
   * the library, and only that confirmation creates the next attempt.
   *
   * A baseline is open-ended (durationDays null), so this period is never
   * counted as "Day 1 of" any challenge, and the person can keep logging while
   * they decide. Archives, Lifetime XP, rank and every previous attempt are
   * untouched; only the live attempt's own slate is cleared. Nothing here
   * prices anything: Forge Daily's rules and Everyday's zero both come from
   * the stamped descriptor, as before.
   *
   * opts.carryToday  going from Forge Daily into Everyday, copy today's record
   *                  into Everyday's Day 1 (utils/baselineChoice.js). Forge
   *                  Daily's archive keeps today's XP. Never into Forge Daily.
   * opts.choose      record `which` as what the profile runs between challenges.
   * opts.returning   a return from Everyday to Forge Daily: dated, for the
   *                  once-every-7-days limit.
   */
  const enterBaseline = useCallback((profId, which, opts = {}) => {
    if (!beginTransition(profId)) return false;
    const prof = profiles[profId];
    const today = getTodayStr();
    const carriedDays = which === EVERYDAY_ID && opts.carryToday && switchingFromForgeDaily(prof)
      ? todayForEveryday(allDays[profId], getDayNumber(profId), today)
      : null;
    // What today has already paid, read before anything closes. The baseline
    // that starts today pays only for what is new today — so leaving Forge
    // Daily and coming back, or ending a challenge, cannot pay a habit twice.
    // Everyday pays nothing, but carries the stamp to whatever comes next.
    const earnedElsewhere = freshStamp(periodsOf(profId), today);
    // Both lanes are archived, so ending everything while a support challenge
    // is stacked leaves two records rather than silently dropping the support.
    const { entry, carried } = closeLiveSegment(profId);
    const entries = [entry, buildSupportArchiveEntry(profId, 'ended_early')].filter(Boolean);
    if (entries.length) setArchives(prev => ({ ...prev, [profId]: [...(prev[profId] || []), ...entries] }));
    const landing = stampedLanding(which, { challenges: [LANE.PRIMARY] });
    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        ...(carried ? { xpLedger: appendCarried(prev[profId]?.xpLedger, carried) } : {}),
        challengeStart: today,
        activeChallenge: landing.meta,
        tasks: landing.tasks,
        bonusMissions: [],
        // The support lane is chosen to complement one specific primary, so it
        // never survives that primary ending. (Archived just above.)
        supportChallenge: null,
        supportChallengeStart: null,
        pendingPrimaryChoice: null,
        xpOffset: 0,
        xpStartDay: 1,
        xpEarnedElsewhere: earnedElsewhere,
        comebackMode: { active: false, dayStart: null, dismissedAt: null },
        comebackHistory: [],
        weeklySessions: [],
        // Attempt-scoped logs. Archived with the attempt above, so a new slate
        // here cannot leak one challenge's data into the next.
        volumeSets: [],
        exerciseLog: [],
        cycleLogs: [],
        ...(opts.choose ? { betweenChallenges: which } : {}),
        ...(opts.returning ? { forgeDailyReturnedAt: today } : {}),
      },
    }));
    setAllDays(prev => ({ ...prev, [profId]: carriedDays || {} }));
    setWeeklyReflectionsState(prev => {
      const next = { ...prev, [profId]: {} };
      saveLS('weeklyReflections', next);
      return next;
    });
    return true;
  }, [beginTransition, profiles, allDays, getDayNumber, periodsOf, closeLiveSegment, buildSupportArchiveEntry, setArchives, setProfiles, setAllDays]);

  /**
   * Start Forge Daily because the person chose it (a new profile's first
   * start). It becomes what they run between challenges.
   */
  const startForgeDaily = useCallback((profId = activeProfile) => (
    enterBaseline(profId, FORGE_DAILY_ID, { choose: true })
  ), [activeProfile, enterBaseline]);

  /**
   * Start Everyday because the person chose it: at first start, from Forge
   * Daily (Home, Settings, the completion screen, a Path's note), never while
   * a support challenge runs. Coming from Forge Daily, today's record comes
   * along and Forge Daily keeps today's XP. It becomes what they run between
   * challenges. Nothing is earned or lost in it; rank and Lifetime XP wait.
   */
  const startEveryday = useCallback((profId = activeProfile) => {
    if (!everydayOpen(profiles[profId]).ok) return false;
    return enterBaseline(profId, EVERYDAY_ID, { choose: true, carryToday: true });
  }, [activeProfile, profiles, enterBaseline]);

  /**
   * From Everyday back to Forge Daily: a fresh Forge Daily starting today, so
   * no penalty is backdated. Open at most once every 7 days, so switching back
   * and forth cannot restart Forge Daily's streak bonuses (decision 4).
   */
  const returnToForgeDaily = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    if (!isEverydayMeta(prof?.activeChallenge)) return false;
    if (!forgeDailyReturn(prof, getTodayStr()).ok) return false;
    return enterBaseline(profId, FORGE_DAILY_ID, { choose: true, returning: true });
  }, [activeProfile, profiles, enterBaseline]);

  /**
   * "Start New Challenge": archive the running attempt(s) and land on the
   * profile's own baseline while the person chooses the next challenge.
   */
  const endToBaseline = useCallback((profId = activeProfile) => (
    enterBaseline(profId, preferredBaseline(profiles[profId]))
  ), [activeProfile, profiles, enterBaseline]);

  /** What the profile runs between challenges, chosen without switching now (e.g. during a challenge). */
  const setBetweenChallenges = useCallback((which, profId = activeProfile) => {
    if (which !== EVERYDAY_ID && which !== FORGE_DAILY_ID) return;
    setProfiles(prev => ({ ...prev, [profId]: { ...prev[profId], betweenChallenges: which } }));
  }, [activeProfile, setProfiles]);

  /**
   * What restoring an archive would bring back as missed days. A restored
   * attempt keeps its original start date, so the days since it ended count
   * as missed for it, whatever the person was doing meanwhile — Forge Daily,
   * Everyday or another challenge. Only those days: a day it missed while it
   * ran was already counted then. Read with the same engine the restored
   * attempt will use, so the figure is the one it will show. Null when there
   * is nothing to say.
   */
  const restoreMissedPreview = useCallback((archiveId, profId = activeProfile) => {
    const entry = (archives[profId] || []).find(a => a.id === archiveId);
    const prof = profiles[profId];
    if (!entry?.challengeStart) return null;
    const rawDay = dayNumberForDate(entry.challengeStart, getTodayStr());
    if (!(rawDay >= 1)) return null;
    const duration = Number(entry.challenge?.durationDays) || 0;
    const dayNum = duration > 0 ? Math.min(rawDay, duration) : rawDay;
    const penaltiesOn = prof?.xpPenalties !== false;
    const d = missedDayDetail({
      days: entry.days || {},
      tasks: entry.tasks || [],
      meta: entry.challenge,
      challengeStart: entry.challengeStart,
      rawDay,
      dayNum,
      penaltiesEnabled: penaltiesOn,
      // Days since it ended only.
      xpStartDay: Math.max(entry.xpStartDay ?? 1, (Number(entry.endDayNum) || 0) + 1),
    });
    const scale = displayScaleFor(economyVersionOf(entry.challenge));
    return { missedDays: d.missedDays, penalty: Math.round(d.totalPenalty * scale), penaltiesOn };
  }, [activeProfile, archives, profiles]);

  /**
   * Restore an archived challenge as the active one. If a challenge is
   * currently running with logged data, it is archived first — no data loss.
   */
  const restoreArchive = useCallback((archiveId, profId = activeProfile) => {
    const list = archives[profId] || [];
    const entry = list.find(a => a.id === archiveId);
    if (!entry) return;
    if (!beginTransition(profId)) return;

    // The restored attempt comes back over every day since it began, and other
    // periods may have paid some of those dates — today's included. Its own
    // records pay exactly what they paid in the archive; anything other periods
    // already paid on a date cannot be paid there again, even if the person
    // fills in a missed day later (utils/sameDayGuard.js).
    const restoredMeta = entry.challenge ? { ...entry.challenge } : { ...DISCIPLINE_75_META };
    const restoredTasks = entry.tasks?.length ? entry.tasks : (profiles[profId]?.tasks || []);
    const today = getTodayStr();
    const rawRestored = entry.challengeStart && entry.challengeStart <= today
      ? (dayNumberForDate(entry.challengeStart, today) || 0) : 0;
    const restoredDuration = Number(restoredMeta.durationDays) || 0;
    const earnedElsewhere = restamp({
      start: entry.challengeStart,
      meta: restoredMeta,
      tasks: restoredTasks,
      days: entry.days || {},
      firstDay: entry.xpStartDay ?? 1,
      lastDay: restoredDuration > 0 ? Math.min(rawRestored, restoredDuration) : rawRestored,
      stamp: entry.xpEarnedElsewhere,
      others: periodsOf(profId, { exceptArchiveId: archiveId }),
    });

    let newList = list.filter(a => a.id !== archiveId);
    const { entry: activeEntry, carried } = closeLiveSegment(profId);
    if (activeEntry) newList = [...newList, activeEntry];

    setArchives(prev => ({ ...prev, [profId]: newList }));
    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        ...(carried ? { xpLedger: appendCarried(prev[profId]?.xpLedger, carried) } : {}),
        challengeStart: entry.challengeStart,
        activeChallenge: restoredMeta,
        tasks: entry.tasks?.length ? entry.tasks : prev[profId].tasks,
        comebackMode: { active: false, dayStart: null, dismissedAt: null },
        comebackHistory: entry.comebackHistory || [],
        xpOffset: entry.xpOffset ?? 0,
        xpStartDay: entry.xpStartDay ?? 1,
        xpEarnedElsewhere: earnedElsewhere,
      },
    }));
    setAllDays(prev => ({ ...prev, [profId]: entry.days || {} }));
  }, [activeProfile, archives, profiles, beginTransition, periodsOf, closeLiveSegment, setArchives, setProfiles, setAllDays]);

  /**
   * True when the active challenge was started from an older version of its
   * template (only variant-based templates carry a version).
   */
  const isChallengeTemplateOutdated = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    const meta = prof?.activeChallenge;
    if (!prof?.challengeStart || !meta) return false;
    const tpl = getTemplateById(meta.templateId);
    if (!tpl || tpl.start_flow !== 'variant' || !meta.variant) return false;
    if (!tpl.variants?.[meta.variant]?.start_tasks) return false;
    return (meta.templateVersion || 1) < (tpl.template_version || 1);
  }, [activeProfile, profiles]);

  /**
   * Resolve whether a task is template-owned or user-added. Tasks saved
   * before the source field existed are inferred safely: an id that belongs
   * to the active template (any variant, or its id prefix) is template-owned;
   * anything else — including tasks added via Manage Tasks — is custom.
   */
  const getTaskSource = useCallback((task, profId = activeProfile) => {
    if (task?.source === 'template' || task?.source === 'custom') return task.source;
    const meta = profiles[profId]?.activeChallenge;
    const tpl = meta ? getTemplateById(meta.templateId) : null;
    if (!tpl || tpl.start_flow !== 'variant') return 'custom';
    for (const v of Object.values(tpl.variants || {})) {
      if ((v.start_tasks || []).some(t => t.id === task.id)) return 'template';
    }
    if (tpl.task_id_prefix && task.id?.startsWith(tpl.task_id_prefix)) return 'template';
    return 'custom';
  }, [activeProfile, profiles]);

  /**
   * Sync the active challenge's task list with the latest version of its
   * template (same variant). Only template-owned tasks are refreshed:
   * new template tasks are added, outdated template tasks are removed, and
   * user-added custom tasks are always preserved (appended after the
   * template tasks, keeping their relative order).
   *
   * Nothing resets: challenge start date, day data, XP history, and archives
   * are untouched. Task IDs are stable across template versions, so saved
   * completion for matching tasks (template and custom) is preserved; flags
   * for removed tasks stay in the day records (ignored, never deleted) and
   * new tasks simply start unchecked going forward.
   */
  const syncActiveChallengeWithTemplate = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    const meta = prof?.activeChallenge;
    if (!prof?.challengeStart || !meta) return;
    const tpl = getTemplateById(meta.templateId);
    const variantDef = tpl?.variants?.[meta.variant];
    if (!variantDef?.start_tasks) return;

    // Preserve the locked Cold Exposure Upgrade for this attempt: when enabled,
    // the required Cold Shower task is re-generated into the refreshed template
    // task list (it is not part of the static template start_tasks). A sync
    // never silently removes it or alters the attempt's rule.
    // Mental Training's daily length is a rule of the attempt as well, so the
    // refreshed habit keeps the minutes this attempt was started with. An
    // attempt without a training stamp gets the template's list unchanged,
    // exactly as before.
    const baseTemplateTasks = applyTrainingSetup(
      applyColdExposureUpgrade(variantDef.start_tasks, isColdExposureEnabled(meta)),
      trainingConfigOf(meta),
    );
    const templateTasks = baseTemplateTasks.map(t => ({ ...t, source: 'template' }));
    const customTasks = [...(prof.tasks || [])]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .filter(t => getTaskSource(t, profId) === 'custom')
      .map(t => ({ ...t, source: 'custom' }));

    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        tasks: [...templateTasks, ...customTasks].map((t, i) => ({ ...t, order: i })),
        activeChallenge: { ...prev[profId].activeChallenge, templateVersion: tpl.template_version || 1 },
      },
    }));
  }, [activeProfile, profiles, getTaskSource, setProfiles]);

  /**
   * The lane whose Mental Training attempt is waiting for the one-time Standard
   * length choice (data/mentalPractices.js), or null. Read-only.
   */
  const trainingLengthChoiceLane = useCallback((profId = activeProfile) => (
    lengthChoiceLane(profiles[profId])
  ), [activeProfile, profiles]);

  /**
   * Answer the Standard length choice for one lane: 'switch' to ten minutes
   * from today, or 'keep' fifteen as a deliberate choice. The answer is stored
   * on the attempt, so it is asked once. Writes the attempt's stamp and, on a
   * switch, its one training row — never a day record, so completed days, XP,
   * streaks and history read exactly as before. Worked out again inside the
   * update, so a second tap or a stale screen does nothing.
   */
  const answerTrainingLengthChoice = useCallback((lane, decision, profId = activeProfile) => {
    const today = getTodayStr();
    if (!profileWithLengthChoice(profiles[profId], lane, decision, today)) return false;
    setProfiles(prev => {
      const next = profileWithLengthChoice(prev[profId], lane, decision, today);
      return next ? { ...prev, [profId]: next } : prev;
    });
    return true;
  }, [activeProfile, profiles, setProfiles]);

  const deleteArchive = useCallback((archiveId, profId = activeProfile) => {
    setArchives(prev => ({
      ...prev,
      [profId]: (prev[profId] || []).filter(a => a.id !== archiveId),
    }));
  }, [activeProfile, setArchives]);

  /**
   * Advanced danger-zone option: permanently delete ALL data for one profile —
   * active challenge, archives, lifetime XP, quotes, experiments. The other
   * profile's data is untouched.
   */
  const deleteAllProfileData = useCallback((profId = activeProfile) => {
    const defaults = makeDefaultProfiles()[profId];
    setProfiles(prev => ({ ...prev, [profId]: defaults }));
    setAllDays(prev => ({ ...prev, [profId]: {} }));
    setArchives(prev => ({ ...prev, [profId]: [] }));
    setQuoteData(prev => ({ ...prev, [profId]: {} }));
    setExperiments(prev => ({ ...prev, [profId]: [] }));
    setDismissedHints(prev => ({ ...prev, [profId]: {} }));
    // Progress photos live in IndexedDB rather than localStorage, so deleting a
    // profile's data has to clear them explicitly or the images would outlive
    // everything else the user asked to erase.
    clearProfilePhotos(profId);
  }, [activeProfile, setProfiles, setAllDays, setArchives, setQuoteData, setExperiments, setDismissedHints]);

  /**
   * The live period's same-day stamp once its Day 1 moves to `dateStr`
   * (utils/sameDayGuard.js). Moving the start onto earlier dates brings in
   * days other periods may already have paid, and backfilling them must not
   * pay those habits again. The records it already holds keep paying exactly
   * what they paid.
   */
  const stampForStart = useCallback((profId, dateStr, meta) => {
    const prof = profiles[profId];
    const today = getTodayStr();
    const raw = dateStr <= today ? (dayNumberForDate(dateStr, today) || 0) : 0;
    const duration = Number(meta?.durationDays) || 0;
    return restamp({
      start: dateStr,
      prevStart: prof?.challengeStart || dateStr,
      meta,
      tasks: prof?.tasks || [],
      days: allDays[profId] || {},
      firstDay: prof?.xpStartDay ?? 1,
      lastDay: duration > 0 ? Math.min(raw, duration) : raw,
      stamp: prof?.xpEarnedElsewhere,
      others: periodsOf(profId, { withLive: false }),
    });
  }, [profiles, allDays, periodsOf]);

  // Update start date without wiping saved day data — used for backfilling
  /**
   * Move a SCHEDULED attempt's Day 1 to another date (past-safe: refuses once the
   * challenge has begun, where setChallengeStart's backfill correction applies
   * instead). No days have occurred yet, so nothing else is touched.
   */
  const rescheduleChallenge = useCallback((dateStr, profId = activeProfile) => {
    if (!dateStr) return false;
    const prof = profiles[profId];
    if (!isScheduled(prof)) return false;
    const meta = { ...prof.activeChallenge };
    // Re-anchor the date-based challenge rules to the new Day 1.
    if (meta.weeklyRequirementsStartDate) meta.weeklyRequirementsStartDate = dateStr;
    if (meta.coldExposureUpgradeStartDate) meta.coldExposureUpgradeStartDate = dateStr;
    const earnedElsewhere = stampForStart(profId, dateStr, meta);
    setProfiles(prev => {
      const p = prev[profId];
      return { ...prev, [profId]: { ...p, challengeStart: dateStr, activeChallenge: meta, xpEarnedElsewhere: earnedElsewhere } };
    });
    return true;
  }, [activeProfile, profiles, stampForStart, setProfiles]);

  /** Begin a scheduled attempt immediately: today's local date becomes Day 1. */
  const startChallengeNow = useCallback((profId = activeProfile) => {
    return rescheduleChallenge(getTodayStr(), profId);
  }, [activeProfile, rescheduleChallenge]);

  const setChallengeStart = useCallback((dateStr, profId = activeProfile) => {
    if (!dateStr) return;
    const prof = profiles[profId];
    const earnedElsewhere = prof?.challengeStart
      ? stampForStart(profId, dateStr, prof.activeChallenge)
      : prof?.xpEarnedElsewhere;
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], challengeStart: dateStr, xpEarnedElsewhere: earnedElsewhere },
    }));
  }, [activeProfile, profiles, stampForStart, setProfiles]);

  const updateProfile = useCallback((updates) => {
    if (!activeProfile) return;
    setProfiles(prev => ({
      ...prev,
      [activeProfile]: { ...prev[activeProfile], ...updates },
    }));
  }, [activeProfile, setProfiles]);

  /**
   * Letters to my future self and the short messages sent back — one field on
   * the profile, `pastSelf`, changed only through this.
   *
   * It takes a function of the CURRENT stored value rather than a new value, so
   * two edits made in quick succession cannot overwrite each other. Nothing but
   * `pastSelf` is written: no task, day record, XP figure or archive is ever
   * touched from here, which is the structural reason reading or receiving a
   * message can never complete a habit or award anything.
   */
  const updatePastSelf = useCallback((fn, profId = activeProfile) => {
    if (!profId || typeof fn !== 'function') return;
    setProfiles(prev => {
      if (!prev[profId]) return prev;
      const next = fn(readPastSelf(prev[profId]));
      return { ...prev, [profId]: { ...prev[profId], pastSelf: next } };
    });
  }, [activeProfile, setProfiles]);

  /**
   * Paths (see utils/paths.js) live on the profile, keyed by calendar date, so
   * challenge transitions never archive or clear them and backups carry them.
   * This writes `profile.paths` and nothing else: no habit, day record, XP
   * figure or rank is touched by any Path action.
   */
  const updatePaths = useCallback((fn, profId = activeProfile) => {
    if (!profId || typeof fn !== 'function') return;
    setProfiles(prev => {
      if (!prev[profId]) return prev;
      const next = fn(readPaths(prev[profId]));
      if (!next || next === prev[profId].paths) return prev;
      return { ...prev, [profId]: { ...prev[profId], paths: next } };
    });
  }, [activeProfile, setProfiles]);

  const addTask = useCallback((taskData) => {
    if (!activeProfile) return;
    const tasks = profile?.tasks || [];
    // Tasks added through Manage Tasks (or Insights) are user-owned:
    // template syncs must never remove them.
    const newTask = { id: `task_${Date.now()}`, order: tasks.length, source: 'custom', ...taskData };
    updateProfile({ tasks: [...tasks, newTask] });
  }, [activeProfile, profile, updateProfile]);

  const updateTask = useCallback((taskId, updates) => {
    if (!activeProfile) return;
    const tasks = profile?.tasks || [];
    updateProfile({ tasks: tasks.map(t => t.id === taskId ? { ...t, ...updates } : t) });
  }, [activeProfile, profile, updateProfile]);

  const deleteTask = useCallback((taskId) => {
    if (!activeProfile) return;
    // The Cold Exposure Upgrade is a locked rule of the active Mental Training
    // attempt: its required Cold Shower task cannot be casually removed through
    // ordinary task management (to change it, start a new challenge attempt).
    if (taskId === 'mt_cold_shower' && isColdExposureEnabled(profile?.activeChallenge)) return;
    const tasks = profile?.tasks || [];
    updateProfile({ tasks: tasks.filter(t => t.id !== taskId).map((t, i) => ({ ...t, order: i })) });
  }, [activeProfile, profile, updateProfile]);

  const reorderTasks = useCallback((newTasks) => {
    updateProfile({ tasks: newTasks.map((t, i) => ({ ...t, order: i })) });
  }, [updateProfile]);

  /**
   * Add the Cold Exposure Upgrade to the ACTIVE Mental Training challenge, mid-
   * attempt. One-directional (disabled → enabled) and idempotent: it never runs
   * for a non-MT challenge or an already-enabled attempt. It sets the locked
   * rule + activation date (today, local) and generates today's required Cold
   * Shower task. Past days are untouched — date-aware grading excludes the task
   * from every date before the activation date, so no prior grade, XP, count, or
   * penalty changes.
   */
  const addColdExposureUpgrade = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    const meta = prof?.activeChallenge;
    if (!prof?.challengeStart) return;
    if (meta?.templateId !== MENTAL_TRAINING_TEMPLATE_ID) return;
    if (meta?.coldExposureUpgradeEnabled === true) return;
    // Effective from today for a running challenge; from Day 1 for one that is
    // still scheduled — the upgrade can never activate before the challenge does.
    const startDate = isScheduled(prof) ? prof.challengeStart : getTodayStr();
    const todayNum = getDayNumber(profId);
    setProfiles(prev => {
      const p = prev[profId];
      return {
        ...prev,
        [profId]: {
          ...p,
          activeChallenge: { ...p.activeChallenge, coldExposureUpgradeEnabled: true, coldExposureUpgradeStartDate: startDate },
          tasks: applyColdExposureUpgrade(p.tasks || [], true).map((t, i) => ({ ...t, order: i })),
        },
      };
    });
    // Prevent double cold-exposure credit on the activation date: drop any
    // optional bm_cold bonus already completed earlier today (its XP is
    // superseded by the now-required Cold Shower, which starts unchecked).
    // Past dates are never touched.
    if (todayNum) {
      setAllDays(prev => {
        const profDays = prev[profId] || {};
        const d = profDays[todayNum];
        if (!d || d.bonusDone?.[COLD_SHOWER_BONUS_ID] == null) return prev;
        const bonusDone = { ...d.bonusDone };
        delete bonusDone[COLD_SHOWER_BONUS_ID];
        return { ...prev, [profId]: { ...profDays, [todayNum]: { ...d, bonusDone } } };
      });
    }
  }, [activeProfile, profiles, setProfiles, setAllDays, getDayNumber]);

  // ── Bonus Mission actions ───────────────────────────────────────────────
  // Bonus Missions are optional. They award bonus XP but are never required,
  // never counted in required progress, and never affect challenge/streak/MWD
  // completion. Completion + the XP awarded are stored per profile and date in
  // dayData.bonusDone (missionId → XP), so XP is awarded once, removed on
  // uncheck, and never double-counted after reopening.

  // ── Weekly Requirements (Fat Loss) ──────────────────────────────────────
  // Sessions are stored individually on the active attempt so they can be
  // listed, attributed to a date and removed one at a time. Nothing is ever
  // inferred — a session exists only because the user logged it.

  const logWeeklySession = useCallback((type, dateStr, profId = activeProfile) => {
    if (!profId || !type) return null;
    const meta = profiles[profId]?.activeChallenge;
    if (!hasWeeklyRequirements(meta)) return null;
    const date = dateStr || getTodayStr();
    const session = makeSession(type, date);
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], weeklySessions: [...(prev[profId]?.weeklySessions || []), session] },
    }));
    return session;
  }, [activeProfile, profiles, setProfiles]);

  /** Remove one session by id (undo / fix a mistaken log). */
  const removeWeeklySession = useCallback((sessionId, profId = activeProfile) => {
    if (!profId || !sessionId) return;
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], weeklySessions: (prev[profId]?.weeklySessions || []).filter(s => s.id !== sessionId) },
    }));
  }, [activeProfile, setProfiles]);

  // ── Muscle Building: weekly hard-set volume ───────────────────────────────
  // Sets are stored individually, like weekly sessions, so they can be listed,
  // dated and undone one at a time. Logging a set awards NO XP and never enters
  // the challenge score — volume is a progress metric, not a currency.

  const logVolumeSets = useCallback((muscle, sets = 1, dateStr, profId = activeProfile) => {
    if (!profId || !muscle) return null;
    if (!tracksVolume(profiles[profId]?.activeChallenge)) return null;
    const entry = makeVolumeEntry(muscle, sets, dateStr || getTodayStr());
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], volumeSets: [...(prev[profId]?.volumeSets || []), entry] },
    }));
    return entry;
  }, [activeProfile, profiles, setProfiles]);

  const removeVolumeEntry = useCallback((entryId, profId = activeProfile) => {
    if (!profId || !entryId) return;
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], volumeSets: (prev[profId]?.volumeSets || []).filter(v => v.id !== entryId) },
    }));
  }, [activeProfile, setProfiles]);

  /** Weekly volume state for the active attempt's current challenge week. */
  const getWeeklyVolume = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    return weeklyVolume({
      entries: prof?.volumeSets,
      meta: prof?.activeChallenge,
      challengeStart: prof?.challengeStart,
      rawDay: getRawDayNumber(profId),
    });
  }, [activeProfile, profiles, getRawDayNumber]);

  // ── Muscle Building: exercise log (progressive overload) ──────────────────

  const logExercise = useCallback((entryData, profId = activeProfile) => {
    if (!profId) return null;
    const entry = makeExerciseEntry({ ...entryData, date: entryData?.date || getTodayStr() });
    if (!entry) return null;
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], exerciseLog: [...(prev[profId]?.exerciseLog || []), entry] },
    }));
    return entry;
  }, [activeProfile, setProfiles]);

  const removeExerciseEntry = useCallback((entryId, profId = activeProfile) => {
    if (!profId || !entryId) return;
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], exerciseLog: (prev[profId]?.exerciseLog || []).filter(e => e.id !== entryId) },
    }));
  }, [activeProfile, setProfiles]);

  // ── Women's Hormone Health: menstrual symptom check-ins ───────────────────
  // Written ONLY by this challenge, and only for days the user chose to mark as
  // menstrual days. Forge never infers a cycle phase and no other challenge
  // reads these. Check-ins are outcome MEASUREMENTS — they award no XP and
  // never enter the challenge score.

  /** Create or update the check-in for a date. Idempotent per date. */
  const saveCycleLog = useCallback((dateStr, values, profId = activeProfile) => {
    if (!profId || !dateStr) return null;
    if (!tracksCycles(profiles[profId]?.activeChallenge)) return null;
    let saved = null;
    setProfiles(prev => {
      const p = prev[profId];
      const list = p?.cycleLogs || [];
      const existing = list.find(l => l.date === dateStr);
      saved = existing
        ? { ...existing, ...values, interference: { ...existing.interference, ...(values?.interference || {}) },
            concerns: { ...existing.concerns, ...(values?.concerns || {}) } }
        : makeCycleLog(dateStr, values);
      return {
        ...prev,
        [profId]: {
          ...p,
          cycleLogs: existing ? list.map(l => (l.date === dateStr ? saved : l)) : [...list, saved],
        },
      };
    });
    return saved;
  }, [activeProfile, profiles, setProfiles]);

  /** Remove a check-in entirely (the user un-marks a menstrual day). */
  const removeCycleLog = useCallback((dateStr, profId = activeProfile) => {
    if (!profId || !dateStr) return;
    setProfiles(prev => ({
      ...prev,
      [profId]: { ...prev[profId], cycleLogs: (prev[profId]?.cycleLogs || []).filter(l => l.date !== dateStr) },
    }));
  }, [activeProfile, setProfiles]);

  /** The check-in for a date, or null. */
  const getCycleLog = useCallback((dateStr, profId = activeProfile) => {
    return logForDate(profiles[profId]?.cycleLogs, dateStr);
  }, [activeProfile, profiles]);

  /** The attempt's check-ins grouped into cycles, with each cycle summarised. */
  const getCycles = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    if (!tracksCycles(prof?.activeChallenge)) return [];
    return groupCycles(logsInChallenge(prof?.cycleLogs, prof?.challengeStart, getRawDayNumber(profId)));
  }, [activeProfile, profiles, getRawDayNumber]);

  /** Resolved weekly-requirement state for the active attempt. */
  const getWeeklyRequirements = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    return computeWeeklyRequirements({
      sessions: prof?.weeklySessions,
      meta: prof?.activeChallenge,
      challengeStart: prof?.challengeStart,
      currentRawDay: getRawDayNumber(profId),
      penaltiesEnabled: prof?.xpPenalties !== false,
    });
  }, [activeProfile, profiles, getRawDayNumber]);

  const toggleBonusMission = useCallback((dayNumber, mission) => {
    if (!activeProfile || !mission?.id || !dayNumber) return;
    setAllDays(prev => {
      const profDays = prev[activeProfile] || {};
      const existing = profDays[dayNumber] || emptyDay(null, dayNumber);
      const bonusDone = { ...(existing.bonusDone || {}) };
      if (bonusDone[mission.id] != null) delete bonusDone[mission.id];
      else bonusDone[mission.id] = Number(mission.xp) || 0;
      return { ...prev, [activeProfile]: { ...profDays, [dayNumber]: { ...existing, bonusDone } } };
    });
  }, [activeProfile, setAllDays]);

  // Add a Bonus Mission. Recurring missions live on the profile (appear every
  // day); one-time missions live on a single day's record.
  const addBonusMission = useCallback((def, opts = {}) => {
    if (!activeProfile || !def?.name) return;
    const mission = {
      id: def.id || `bm_custom_${Date.now()}`,
      icon: def.icon || '🎯',
      name: def.name,
      xp: Number(def.xp) || 0,
      desc: def.desc || '',
      source: def.source || 'custom',
    };
    if (opts.recurring) {
      setProfiles(prev => {
        const cur = prev[activeProfile]?.bonusMissions || [];
        if (cur.some(m => m.id === mission.id)) return prev; // no duplicates
        return {
          ...prev,
          [activeProfile]: {
            ...prev[activeProfile],
            bonusMissions: [...cur, { ...mission, recurring: true, order: cur.length }],
          },
        };
      });
    } else {
      const dayNumber = opts.dayNumber;
      if (!dayNumber) return;
      setAllDays(prev => {
        const profDays = prev[activeProfile] || {};
        const existing = profDays[dayNumber] || emptyDay(null, dayNumber);
        const oneTime = existing.bonusOneTime || [];
        if (oneTime.some(m => m.id === mission.id)) return prev;
        return {
          ...prev,
          [activeProfile]: { ...profDays, [dayNumber]: { ...existing, bonusOneTime: [...oneTime, { ...mission, recurring: false }] } },
        };
      });
    }
  }, [activeProfile, setProfiles, setAllDays]);

  // Remove a Bonus Mission. Recurring defs are removed from the profile;
  // one-time missions from the day. The given day's completion for that mission
  // is cleared so today's count/XP update; earned XP on PAST days is preserved.
  const removeBonusMission = useCallback((missionId, opts = {}) => {
    if (!activeProfile || !missionId) return;
    if (opts.recurring) {
      setProfiles(prev => {
        const cur = prev[activeProfile]?.bonusMissions || [];
        return {
          ...prev,
          [activeProfile]: {
            ...prev[activeProfile],
            bonusMissions: cur.filter(m => m.id !== missionId).map((m, i) => ({ ...m, order: i })),
          },
        };
      });
    }
    const dayNumber = opts.dayNumber;
    if (dayNumber) {
      setAllDays(prev => {
        const profDays = prev[activeProfile] || {};
        const existing = profDays[dayNumber];
        if (!existing) return prev;
        const bonusDone = { ...(existing.bonusDone || {}) };
        delete bonusDone[missionId];
        const bonusOneTime = (existing.bonusOneTime || []).filter(m => m.id !== missionId);
        return { ...prev, [activeProfile]: { ...profDays, [dayNumber]: { ...existing, bonusDone, bonusOneTime } } };
      });
    }
  }, [activeProfile, setProfiles, setAllDays]);

  const reorderBonusMissions = useCallback((newList) => {
    if (!activeProfile) return;
    setProfiles(prev => ({
      ...prev,
      [activeProfile]: { ...prev[activeProfile], bonusMissions: (newList || []).map((m, i) => ({ ...m, order: i })) },
    }));
  }, [activeProfile, setProfiles]);

  // ── Rank actions (Lifetime Rank ceremony + Hall of Legends) ──────────────
  // rankHistory records every rank ever reached: { rank, name, philosophy,
  // date, lifetimeXP }. highestRank is the max rank number reached and gates
  // the once-per-rank ceremony (it never replays a previously earned rank).

  // NOTE: the former initRankBaseline / recordRankUp pair has been retired.
  // Both wrote highestRank from the Home screen, which meant the permanent rank
  // was only persisted when Home happened to be open — and neither ever fed the
  // XP floor. syncRankUnlock (above) is now the single writer.

  // ── Quote actions ──────────────────────────────────────────────────────

  const updateQuoteSettings = useCallback((updates) => {
    if (!activeProfile) return;
    setProfiles(prev => ({
      ...prev,
      [activeProfile]: {
        ...prev[activeProfile],
        quoteSettings: { ...prev[activeProfile].quoteSettings, ...updates },
      },
    }));
  }, [activeProfile, setProfiles]);

  const addCustomQuote = useCallback((quoteData) => {
    if (!activeProfile) return;
    const quotes = profile?.customQuotes || [];
    const newQ = { id: `q_custom_${Date.now()}`, isInspired: true, ...quoteData };
    updateProfile({ customQuotes: [...quotes, newQ] });
  }, [activeProfile, profile, updateProfile]);

  const updateCustomQuote = useCallback((id, updates) => {
    if (!activeProfile) return;
    const quotes = profile?.customQuotes || [];
    updateProfile({ customQuotes: quotes.map(q => q.id === id ? { ...q, ...updates } : q) });
  }, [activeProfile, profile, updateProfile]);

  const deleteCustomQuote = useCallback((id) => {
    if (!activeProfile) return;
    const quotes = profile?.customQuotes || [];
    const qs = profile?.quoteSettings || {};
    updateProfile({
      customQuotes: quotes.filter(q => q.id !== id),
      quoteSettings: { ...qs, favorites: (qs.favorites || []).filter(fid => fid !== id) },
    });
  }, [activeProfile, profile, updateProfile]);

  const toggleFavoriteQuote = useCallback((quoteId) => {
    if (!activeProfile) return;
    const favs = profile?.quoteSettings?.favorites || [];
    const next = favs.includes(quoteId)
      ? favs.filter(id => id !== quoteId)
      : [...favs, quoteId];
    updateQuoteSettings({ favorites: next });
  }, [activeProfile, profile, updateQuoteSettings]);

  const getQuoteDataForDate = useCallback((dateStr) => {
    if (!activeProfile) return null;
    return (quoteData[activeProfile] || {})[dateStr] || null;
  }, [activeProfile, quoteData]);

  const updateQuoteDataForDate = useCallback((dateStr, updates) => {
    if (!activeProfile) return;
    setQuoteData(prev => {
      const profData = prev[activeProfile] || {};
      const existing = profData[dateStr] || { cycleOffset: 0, reflectionNotes: '', reflectionComplete: false };
      return {
        ...prev,
        [activeProfile]: {
          ...profData,
          [dateStr]: { ...existing, ...updates },
        },
      };
    });
  }, [activeProfile, setQuoteData]);

  // ── Insights / Experiment actions ──────────────────────────────────────

  const startExperiment = useCallback((habitId, habitName, baselineDayNums, startDayNum) => {
    if (!activeProfile) return;
    const tasks = profiles[activeProfile]?.tasks || [];
    const profDays = allDays[activeProfile] || {};
    const baseline = computeAverages(baselineDayNums, profDays, tasks);
    const exp = {
      id: `exp_${Date.now()}`,
      habitId,
      habitName,
      startDayNum,
      endDayNum: startDayNum + 6,
      status: 'active',
      baseline,
      result: null,
      startedAt: getTodayStr(),
    };
    setExperiments(prev => ({
      ...prev,
      [activeProfile]: [...(prev[activeProfile] || []), exp],
    }));
  }, [activeProfile, profiles, allDays, setExperiments]);

  const updateExperiment = useCallback((expId, updates) => {
    if (!activeProfile) return;
    setExperiments(prev => ({
      ...prev,
      [activeProfile]: (prev[activeProfile] || []).map(e =>
        e.id === expId ? { ...e, ...updates } : e
      ),
    }));
  }, [activeProfile, setExperiments]);

  const dismissHint = useCallback((habitId) => {
    if (!activeProfile) return;
    // Expires 7 days from today
    const today = getTodayStr();
    const expiry = new Date(today);
    expiry.setDate(expiry.getDate() + 7);
    const expiryStr = expiry.toISOString().slice(0, 10);
    setDismissedHints(prev => ({
      ...prev,
      [activeProfile]: {
        ...(prev[activeProfile] || {}),
        [habitId]: expiryStr,
      },
    }));
  }, [activeProfile, setDismissedHints]);

  // ── Lifetime rank + permanent rank floor ─────────────────────────────────
  //
  // ONE source of truth. Every screen that shows a rank, Lifetime XP, tier
  // progress or "XP to next rank" reads getRankState() — so it is structurally
  // impossible for one screen to show a rank while another shows XP below that
  // rank's threshold.
  //
  // The floor is enforced HERE, in the state layer, not in any component: raw
  // Lifetime XP is recomputed from archives plus the current challenge (and so
  // falls whenever a task is unchecked, a challenge is recalculated or history
  // is edited), and the effective figure is that raw total clamped up to the
  // threshold of the highest rank ever unlocked.

  /** The calculated (unfloored) Lifetime XP for a profile. */
  const getXPBreakdown = useCallback((profId = activeProfile) => {
    const dayNum = getDayNumber(profId);
    const currentSegment = dayNum
      ? computeTotalXP(allDays, profiles, profId, getDayCompletion, dayNum, dayNum)
      : { gained: 0, lost: 0, rawTotal: 0 };
    return computeXPBreakdown({
      archives: archives[profId] || [],
      currentSegment,
      ledger: profiles[profId]?.xpLedger,
      currentEra: economyVersionOf(profiles[profId]?.activeChallenge),
    });
  }, [activeProfile, allDays, profiles, archives, getDayCompletion, getDayNumber]);

  /**
   * The calculated (unfloored) Lifetime XP for a profile.
   *
   * Earned XP minus applicable penalties. The current segment counts RAW, so a
   * stretch of inactivity reduces this directly; the one-time historical
   * figure, once the user has approved it, comes from the profile's ledger.
   * Archived records are read, never rewritten.
   */
  const getRawLifetimeXP = useCallback((profId = activeProfile) => {
    return getXPBreakdown(profId).net;
  }, [activeProfile, getXPBreakdown]);

  /**
   * The normalized rank state: effective XP (never below the permanent floor),
   * current and next rank, tier progress and XP to the next tier.
   */
  const getRankState = useCallback((profId = activeProfile) => {
    return resolveRankState({
      rawLifetimeXP: getRawLifetimeXP(profId),
      highestRank: profiles[profId]?.highestRank ?? null,
    });
  }, [activeProfile, profiles, getRawLifetimeXP]);

  // ── The floor is a real balance, not a mask ──────────────────────────────
  //
  // A live deficit (weeks away while Forge Daily was running) can push the
  // calculated total below a protected rank floor. Left alone the balance
  // would read as the floor while the gap quietly ate the next XP earned.
  // Instead the shortfall is written off and PERSISTED, so earning 20 XP after
  // the floor is reached raises the balance to floor + 20 immediately.
  //
  // Self-limiting: once the net sits at or above the floor this computes
  // nothing and stops writing.
  //
  // The credit is stamped with the penalty total it was written against
  // (`forgivenBasis`). Penalties that later disappear — a missed day logged
  // after the fact, penalties switched off, a record deleted — cancel the
  // credit before they can raise the balance, so the floor can protect XP but
  // never manufacture it. Penalties gone for good write the credit down for
  // good, so it cannot refill and swallow later missed days. A credit written
  // before the stamp existed is given one at its current value, which leaves
  // the balance exactly where it is.
  useEffect(() => {
    for (const profId of Object.keys(profiles || {})) {
      const prof = profiles[profId];
      if (!prof) continue;
      // 0 counts as a floor: XP is never shown below zero either, so an
      // uncredited deficit there is the same invisible debt.
      const floor = Math.max(0, rankFloorXP(prof.highestRank ?? 0));
      const dayNum = getDayNumber(profId);
      const currentSegment = dayNum
        ? computeTotalXP(allDays, profiles, profId, getDayCompletion, dayNum, dayNum)
        : { gained: 0, lost: 0 };
      const inputs = {
        archives: archives[profId] || [], currentSegment, ledger: prof.xpLedger,
        currentEra: economyVersionOf(prof.activeChallenge),
      };
      // Penalties that have gone for good are measured as they would stand
      // with XP Penalties on, so switching them off is never mistaken for
      // penalties gone for good (that round trip must change nothing).
      const potentialSegment = prof.xpPenalties === false && dayNum
        ? computeTotalXP(allDays, { ...profiles, [profId]: { ...prof, xpPenalties: true } },
          profId, getDayCompletion, dayNum, dayNum)
        : currentSegment;
      // Every figure here is in display units, and the update says so.
      const update = forgivenessUpdate(inputs, floor)
        || forgivenessRatchet({ ...inputs, currentSegment: potentialSegment })
        || forgivenessBasisStamp(inputs);
      if (update) {
        setProfiles(prev => ({
          ...prev,
          [profId]: {
            ...prev[profId],
            xpLedger: { ...(prev[profId]?.xpLedger || makeLedger()), ...update },
          },
        }));
        return;   // one profile per pass; the next render settles the other
      }
    }
  }, [profiles, archives, allDays, getDayNumber, getDayCompletion, setProfiles]);

  // ── XP economy v2: migrating the open-ended baseline ─────────────────────
  //
  // Forge Daily never completes, so it has no natural moment to change rates
  // at. Left on era 1 it would keep earning ten times the era-2 rate once
  // converted, which would defeat the rebalance; repriced in place it would
  // revalue days already logged.
  //
  // So its era-1 segment is ARCHIVED — the same thing starting a new challenge
  // does — and a fresh era-2 segment begins today. The XP already earned
  // becomes a normal archive row, scaled on read like every other era-1
  // record, and nothing is recomputed under rates it did not run under.
  //
  // Runs once per profile. A profile whose baseline is already era 2, or which
  // has no day records to archive, is skipped, so the effect settles.
  useEffect(() => {
    for (const profId of ['me', 'girlfriend']) {
      const prof = profiles[profId];
      const meta = prof?.activeChallenge;
      if (!meta || !prof?.challengeStart) continue;
      if (meta.durationDays != null) continue;                  // finite: left alone
      if (isXPNeutral(meta)) continue;                          // Everyday: nothing to reprice
      if (economyVersionOf(meta) >= CURRENT_ECONOMY_VERSION) continue;
      if (isScheduled(prof)) continue;

      // The new era-2 segment starts TODAY, so today is its Day 1 — and the
      // day in progress belongs to it, not to the segment being banked. Days
      // strictly before today are archived; today's record (if the user has
      // already filled some of it in) is carried over, re-keyed to Day 1.
      //
      // Both halves of that matter. Archiving today as well would pay for it
      // twice — once at era-1 rates in the archive, once at era-2 rates when
      // the new segment re-read it — and would blank out a day the user had
      // already completed. Leaving the earlier days on the live slate would
      // double-pay those instead.
      const profDays = allDays[profId] || {};
      const todayNum = getDayNumberFromStart(prof.challengeStart) || 1;
      const carried = {};
      for (const [n, rec] of Object.entries(profDays)) {
        if (!rec || Number(n) < todayNum) continue;
        const k = Number(n) - todayNum + 1;
        carried[k] = { ...rec, dayNumber: k };
      }

      if (!beginTransition(profId)) return;   // another transition is landing; the next pass migrates
      const { entry, carried: carriedSegment } = closeLiveSegment(profId, { throughDay: todayNum - 1 });
      const stamped = stampAttempt({
        meta: { ...meta },
        tasks: prof.tasks || [],
        template: getTemplateById(meta.templateId),
      });
      if (entry) setArchives(prev => ({ ...prev, [profId]: [...(prev[profId] || []), entry] }));
      // The banked days are SNAPSHOTTED inside the archive entry (`days:
      // profDays`), so nothing is lost by taking them off the live slate.
      if (Object.keys(profDays).length) {
        setAllDays(prev => ({ ...prev, [profId]: carried }));
      }
      setProfiles(prev => ({
        ...prev,
        [profId]: {
          ...prev[profId],
          activeChallenge: stamped.meta,
          // Only template tasks are repriced: a habit the user added is worth
          // what they said it was worth.
          tasks: repriceStampedTasks(prev[profId]?.tasks || [], stamped.meta),
          challengeStart: getTodayStr(),
          xpStartDay: 1,
          xpOffset: 0,
          xpEconomyMigratedAt: getTodayStr(),
          ...(carriedSegment ? { xpLedger: appendCarried(prev[profId]?.xpLedger, carriedSegment) } : {}),
        },
      }));
      return;   // one profile per pass; the next render settles the other
    }
  }, [profiles, allDays, beginTransition, closeLiveSegment, setArchives, setProfiles, setAllDays]);

  // ── Missed days: recent notice vs permanent record ───────────────────────

  /** Inputs the missed-day helpers need for a profile's CURRENT segment. */
  const missedDayInputs = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    return {
      days: allDays[profId] || {},
      tasks: prof?.tasks || [],
      meta: prof?.activeChallenge,
      challengeStart: prof?.challengeStart,
      rawDay: getRawDayNumber(profId),
      // The capped day, so a challenge that has run past its duration does not
      // report missed days beyond its final day — those were never charged.
      dayNum: getDayNumber(profId),
      penaltiesEnabled: prof?.xpPenalties !== false,
      xpStartDay: prof?.xpStartDay ?? 1,
    };
  }, [activeProfile, profiles, allDays, getRawDayNumber, getDayNumber]);

  /**
   * The stretch of inactivity this profile has just come back from, or null.
   *
   * Carries its own stable key, so the same gap is never announced twice, and
   * `show` already accounts for dismissal and for the notice ageing out.
   *
   * `penalty` crosses into DISPLAY units here, because this is read by a card
   * and nothing else: a legacy attempt's 50 XP gap cost the balance 500, and the
   * notice has to say 500.
   */
  const getComeback = useCallback((profId = activeProfile) => {
    const inputs = missedDayInputs(profId);
    if (!inputs.rawDay) return null;                 // scheduled or no challenge
    const gap = recentGap(inputs);
    if (!gap) return null;
    const scale = scaleOfMeta(inputs.meta);
    const seen = profiles[profId]?.xpLedger?.seenComeback;
    // Only the days not yet shown. A gap that has grown since it was last
    // dismissed is announced for its new days alone — the earlier ones were
    // already shown, and they are not new penalties.
    const part = unacknowledgedPart(gap, seen);
    return {
      ...gap,
      penalty: displayXP(gap.penalty, scale),
      newMissedDays: part?.missedDays ?? 0,
      newPenalty: displayXP(part?.penalty ?? 0, scale),
      newFromDate: part?.fromDate ?? null,
      newToDate: part?.toDate ?? null,
      isUpdate: !!part?.isUpdate,
      show: shouldShowComeback(gap, seen),
    };
  }, [activeProfile, profiles, missedDayInputs]);

  /**
   * Record that this gap has been seen, through its last day, so none of
   * those days is announced again. Display state only: nothing here can move
   * XP, and nothing that computes XP reads it.
   */
  const dismissComebackNotice = useCallback((profId = activeProfile) => {
    const gap = getComeback(profId);
    if (!gap) return false;
    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        xpLedger: {
          ...(prev[profId]?.xpLedger || makeLedger()),
          seenComeback: acknowledgementKey(gap, prev[profId]?.xpLedger?.seenComeback),
        },
      },
    }));
    return true;
  }, [activeProfile, getComeback, setProfiles]);

  /**
   * Every missed day in the CURRENT challenge, for its optional breakdown.
   *
   * Display units, like getComeback: this feeds a card that sits beside Lifetime
   * XP, so the two have to be the same currency.
   */
  const getCurrentMissedDays = useCallback((profId = activeProfile) => {
    const inputs = missedDayInputs(profId);
    if (!inputs.rawDay) return { missed: [], missedDays: 0, totalPenalty: 0 };
    const detail = missedDayDetail(inputs);
    const scale = scaleOfMeta(inputs.meta);
    return {
      ...detail,
      totalPenalty: displayXP(detail.totalPenalty, scale),
      missed: detail.missed.map(m => ({ ...m, penalty: displayXP(m.penalty, scale) })),
    };
  }, [activeProfile, missedDayInputs]);

  /**
   * The permanent XP History: every archived challenge plus the live one.
   *
   * Archived rows keep their own figures forever; the live row moves with the
   * current challenge and leaves the main card entirely once it is archived.
   *
   * Every row is converted to DISPLAY units by the era that produced it — each
   * archive by its own stamp, the live row by the active attempt's — because the
   * reconciliation printed underneath them is the lifetime balance. Rows in
   * stored units under a total in display units is the one thing a history
   * section must not do: it would read as a tenfold accounting error.
   */
  const getXPHistory = useCallback((profId = activeProfile) => {
    const prof = profiles[profId];
    const dayNum = getDayNumber(profId);
    const seg = dayNum
      ? computeTotalXP(allDays, profiles, profId, getDayCompletion, dayNum, dayNum)
      : { gained: 0, lost: 0 };
    // The RAW per-day detail, because the whole live row is scaled once below.
    // getCurrentMissedDays returns display units and would be scaled twice.
    const inputs = missedDayInputs(profId);
    const missed = inputs.rawDay
      ? missedDayDetail(inputs)
      : { missed: [], missedDays: 0, totalPenalty: 0 };
    const live = prof?.activeChallenge && prof?.challengeStart && dayNum ? {
      id: 'current',
      name: prof.activeChallenge.name || 'Current challenge',
      startDate: prof.challengeStart,
      endDate: null,
      // Signed: the live segment counts raw in Lifetime XP, deficit included,
      // so the row says what it is actually contributing.
      banked: seg.gained - seg.lost,
      earned: seg.gained,
      penalties: missed.totalPenalty,
      partialPenalties: Math.max(0, seg.lost - missed.totalPenalty),
      missedDays: missed.missedDays,
      detailAvailable: true,
    } : null;
    // Each row's own scale, by id. An archive carries the era it ran under; the
    // live row takes the active attempt's, which is the era computeXPBreakdown
    // converts the live segment with.
    const archiveScale = new Map((archives[profId] || []).map(a => [a.id, scaleOfArchive(a)]));
    const liveScale = scaleOfMeta(prof?.activeChallenge);
    const archiveNet = (a) => (hasGrossAccounting(a)
      ? (Number(a.xpGained) || 0) - (Number(a.xpLost) || 0)
      : Math.max(0, Number(a.xpEarned) || 0));
    const built = buildXPHistory({ archives: archives[profId] || [], archiveDetail: archiveDeficit, current: live, archiveNet })
      .map(r => {
        const scale = r.archived ? (archiveScale.get(r.id) ?? 1) : liveScale;
        return {
          ...r,
          scale,
          banked: displayXP(r.banked, scale),
          earned: displayXP(r.earned, scale),
          penalties: displayXP(r.penalties, scale),
          partialPenalties: displayXP(r.partialPenalties, scale),
        };
      });
    // Periods that ended with nothing to archive are part of the record too —
    // a Forge Daily stretch spent entirely away is exactly what the balance
    // has to be able to explain. Already in display units.
    // An Everyday record is listed at zero, as carriedTotals counts it.
    const carriedRows = carriedSegments(prof?.xpLedger).map(c => isXPNeutralCarried(c) ? ({
      ...c, gained: 0, lost: 0, missedPenalty: 0, missedDays: 0,
    }) : c).map(c => ({
      id: c.id,
      name: c.name || 'Forge Daily',
      startDate: c.challengeStart || null,
      endDate: c.endDate || c.at || null,
      banked: (Number(c.gained) || 0) - (Number(c.lost) || 0),
      earned: Number(c.gained) || 0,
      penalties: Number(c.missedPenalty) || 0,
      partialPenalties: Math.max(0, (Number(c.lost) || 0) - (Number(c.missedPenalty) || 0)),
      missedDays: Number(c.missedDays) || 0,
      detailAvailable: true,
      archived: true,
      carried: true,
      scale: 1,
    }));
    // Each carried period is slotted in by date; the archives keep the order
    // they have always been listed in.
    const archivedRows = built.filter(r => r.archived);
    for (const c of carriedRows) {
      const idx = archivedRows.findIndex(r => !r.carried && (r.endDate || '') > (c.endDate || ''));
      if (idx === -1) archivedRows.push(c); else archivedRows.splice(idx, 0, c);
    }
    const rows = [...archivedRows, ...built.filter(r => !r.archived)];
    return {
      rows,
      breakdown: getXPBreakdown(profId),
      floor: rankFloorXP(prof?.highestRank ?? 0),
    };
  }, [activeProfile, profiles, archives, allDays, getDayNumber, getDayCompletion, missedDayInputs, getXPBreakdown]);

  /**
   * Where one challenge's XP came from — daily tasks, perfect days, streaks,
   * weekly sessions, optional missions and each deduction.
   *
   * `which` is an archive id, or 'current' for the live attempt. Figures come
   * back in DISPLAY units, computed under the segment's OWN era, so an era-1
   * period is explained by era-1 rules and then converted.
   */
  const getChallengeXPBreakdown = useCallback((which = 'current', profId = activeProfile) => {
    const prof = profiles[profId];
    if (which === 'current') {
      const dayNum = getDayNumber(profId);
      if (!prof?.activeChallenge || !prof?.challengeStart || !dayNum) return null;
      const parts = reconciledSegmentBreakdown({
        days: allDays[profId] || {},
        tasks: prof.tasks || [],
        meta: prof.activeChallenge,
        challengeStart: prof.challengeStart,
        dayNum,
        rawDay: getRawDayNumber(profId),
        penaltiesEnabled: prof.xpPenalties !== false,
        xpStartDay: prof.xpStartDay ?? 1,
        weeklySessions: prof.weeklySessions || [],
        comebackHistory: prof.comebackHistory || [],
        getDayCompletion: (n) => getDayCompletion(n, profId),
        earnedElsewhere: prof.xpEarnedElsewhere,
      });
      return { ...toDisplay(parts), name: prof.activeChallenge.name || 'Current challenge',
        startDate: prof.challengeStart, endDate: null, archived: false };
    }
    const entry = (archives[profId] || []).find(a => a.id === which);
    if (!entry || !entry.days || !entry.endDayNum) return null;
    const tasks = entry.tasks || [];
    const completion = (n) => {
      const d = (entry.days || {})[n];
      if (!d || !tasks.length) return 0;
      return Math.round((tasks.filter(t => d.tasks?.[t.id]).length / tasks.length) * 100);
    };
    const parts = reconciledSegmentBreakdown({
      days: entry.days,
      tasks,
      meta: entry.challenge,
      challengeStart: entry.challengeStart,
      dayNum: entry.endDayNum,
      rawDay: entry.endDayNum,
      penaltiesEnabled: true,
      xpStartDay: entry.xpStartDay ?? 1,
      weeklySessions: entry.weeklySessions || [],
      comebackHistory: entry.comebackHistory || [],
      getDayCompletion: completion,
      earnedElsewhere: entry.xpEarnedElsewhere,
    });
    return { ...toDisplay(parts), name: entry.challenge?.name || 'Challenge',
      startDate: entry.challengeStart, endDate: entry.endDate || entry.archivedAt,
      archived: true, banked: toDisplayXP(entry.xpEarned, archiveEraOf(entry)) };
  }, [activeProfile, profiles, archives, allDays, getDayNumber, getRawDayNumber, getDayCompletion]);

  // ── One-time historical reconciliation ────────────────────────────────────
  //
  // Forge calculated inactivity penalties for archived challenges and then
  // discarded them, because an archive stores max(0, gained - lost). This
  // recovers the discarded amount by re-running the same rules over the day
  // records each archive already holds, and records it in a separate ledger.
  //
  // It is NEVER automatic. Nothing is charged until the user approves it on
  // their own profile, having seen the exact figure, and it can be undone.

  /** What the reconciliation WOULD charge. Pure — changes nothing. */
  const previewXPReconciliation = useCallback((profId = activeProfile) => {
    const preview = previewReconciliation(archives[profId] || []);
    const before = getRawLifetimeXP(profId);
    const floor = rankFloorXP(profiles[profId]?.highestRank ?? 0);
    // The charge can never exceed the XP held above the protected floor. The
    // rest is written off, not deferred — so the figure shown as "what you
    // actually lose" is the figure that actually happens.
    const cap = capToFloor(preview.amount, before, floor);
    return {
      ...preview,
      alreadyApplied: isReconciled(profiles[profId]?.xpLedger),
      // The full amount that was found but never counted.
      uncounted: cap.total,
      // What will really be deducted, and what is being written off.
      actualLoss: cap.applied,
      forgiven: cap.forgiven,
      floor,
      currentXP: Math.max(before, floor),
      xpAfter: Math.max(before - cap.applied, floor),
      rankName: resolveRankState({ rawLifetimeXP: before, highestRank: profiles[profId]?.highestRank ?? null }).current.name,
    };
  }, [activeProfile, archives, profiles, getRawLifetimeXP]);

  /**
   * Apply the reconciliation. Idempotent: a profile that already has one keeps
   * it, so a reload, a repeat visit or a second tap can never charge twice.
   */
  const applyXPReconciliation = useCallback((profId = activeProfile) => {
    if (isReconciled(profiles[profId]?.xpLedger)) return false;
    const preview = previewReconciliation(archives[profId] || []);
    if (preview.amount <= 0) return false;
    const before = getRawLifetimeXP(profId);
    const floor = rankFloorXP(profiles[profId]?.highestRank ?? 0);
    const entry = buildReconciliation(
      preview, before, floor,
      profiles[profId]?.xpLedger?.forgiven ?? 0,
      profiles[profId]?.xpLedger?.forgivenBasis ?? null,
    );
    if (entry.amount <= 0 && entry.forgiven <= 0) return false;
    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        xpLedger: { ...(prev[profId]?.xpLedger || makeLedger()), reconciled: entry },
      },
    }));
    return true;
  }, [activeProfile, archives, profiles, getRawLifetimeXP]);

  /** Undo the reconciliation, restoring the previous balance exactly. */
  const undoXPReconciliation = useCallback((profId = activeProfile) => {
    const applied = profiles[profId]?.xpLedger?.reconciled;
    if (!applied) return false;
    setProfiles(prev => ({
      ...prev,
      [profId]: {
        ...prev[profId],
        // Restore the forgiveness credit exactly as it was, so undoing returns
        // the balance to its previous figure rather than an approximation.
        // Everything else the ledger holds is left alone — undoing a charge
        // should not, for instance, revive a comeback notice already dismissed.
        xpLedger: {
          ...(prev[profId]?.xpLedger || makeLedger()),
          ...makeLedger(),                 // resets the reconciliation only
          forgiven: applied.forgivenBefore ?? 0,
          // And what that credit was measured against, so it cancels exactly
          // as it would have if the reconciliation had never happened.
          forgivenBasis: applied.forgivenBasisBefore ?? null,
        },
      },
    }));
    return true;
  }, [activeProfile, profiles]);

  /** The permanent XP floor for a profile. */
  const getRankFloorXP = useCallback((profId = activeProfile) => {
    return rankFloorXP(profiles[profId]?.highestRank ?? 0);
  }, [activeProfile, profiles]);

  /**
   * Persist a rank unlock. Monotonic and idempotent: highestRank only ever
   * rises, ranks already in history are never duplicated, and re-running with
   * the same state is a no-op (so a reload can never lose or replay an unlock).
   *
   * `silent` marks the one-time baseline for a profile that predates this
   * field — the rank is recorded without a ceremony, because it was earned
   * before Forge started tracking the moment.
   */
  const syncRankUnlock = useCallback((profId, unlockedRank, { silent = false, atXP = 0 } = {}) => {
    if (!profId || !unlockedRank) return;
    setProfiles(prev => {
      const p = prev[profId];
      if (!p) return prev;
      const stored = Number.isFinite(p.highestRank) ? p.highestRank : null;
      if (stored != null && unlockedRank <= stored) return prev;   // never decrement, never replay
      const have = new Set((p.rankHistory || []).map(h => h.rank));
      const additions = [];
      for (let r = 1; r <= unlockedRank; r++) {
        if (have.has(r)) continue;
        const meta = RANKS[r - 1] || {};
        additions.push({
          rank: r,
          name: meta.name,
          philosophy: meta.philosophy,
          // A backfilled rank has no known date; a genuine unlock does.
          date: silent ? null : getTodayStr(),
          lifetimeXP: silent ? (meta.minXP ?? 0) : atXP,
        });
      }
      return {
        ...prev,
        [profId]: {
          ...p,
          highestRank: unlockedRank,
          rankHistory: [...(p.rankHistory || []), ...additions],
          // Consumed by the rank-up ceremony. Only a genuine unlock sets it, so
          // the silent baseline never triggers a retroactive celebration.
          ...(silent ? {} : { pendingRankUp: { fromRank: stored ?? unlockedRank, toRank: unlockedRank, atXP } }),
        },
      };
    });
  }, [setProfiles]);

  /** Clear the ceremony marker once it has been shown. */
  const clearPendingRankUp = useCallback((profId = activeProfile) => {
    setProfiles(prev => (prev[profId]?.pendingRankUp
      ? { ...prev, [profId]: { ...prev[profId], pendingRankUp: null } }
      : prev));
  }, [activeProfile, setProfiles]);

  /**
   * Keep the persisted permanent rank in step with reality, for BOTH profiles
   * independently — a profile's rank history can never be influenced by the
   * other one.
   *
   * Running in the state layer (rather than on the Home screen) is what makes
   * the unlock durable: ranking up while logging tasks on Today, then reloading,
   * still keeps the rank and its floor.
   */
  useEffect(() => {
    for (const profId of Object.keys(profiles)) {
      const prof = profiles[profId];
      if (!prof) continue;
      const raw = getRawLifetimeXP(profId);
      const stored = Number.isFinite(prof.highestRank) ? prof.highestRank : null;

      // Two kinds of evidence, deliberately distinguished:
      //
      //   EVIDENCE  — a tier the user has ALREADY earned, proven by the stored
      //               permanent rank or by the Hall of Legends history. Always
      //               honoured (so a profile whose XP dipped below the tier it
      //               demonstrably reached is normalized UP, never demoted), and
      //               never celebrated, because it is not new.
      //   XP        — the tier the current calculated total reaches. Passing a
      //               tier this way is a genuine unlock and does get a ceremony.
      //
      // Taking the max of all sources is what makes highestRank monotonic: no
      // path here can ever lower it.
      const historic = (prof.rankHistory || []).reduce((m, h) => Math.max(m, h?.rank || 0), 0);
      const evidence = Math.max(stored ?? 0, historic);
      const byXP = resolveRankState({ rawLifetimeXP: raw, highestRank: evidence }).highestRank;
      const target = Math.max(evidence, byXP);
      if (target <= (stored ?? 0) && stored != null) continue;   // nothing to do

      // Silent when the rank was already earned (a first-load baseline, or a
      // tier recovered from history) — a ceremony only ever marks a tier the
      // user has just crossed for the first time.
      const silent = stored == null || target <= evidence;
      syncRankUnlock(profId, target, { silent, atXP: Math.max(raw, rankFloorXP(target)) });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles, allDays, archives]);

  // ── XP actions ────────────────────────────────────────────────────────────

  const resetXP = useCallback(() => {
    if (!activeProfile) return;
    const dayNum = getDayNumber();
    if (!dayNum) return;
    const { total } = computeTotalXP(allDays, profiles, activeProfile, getDayCompletion, dayNum, dayNum);
    setProfiles(prev => ({
      ...prev,
      [activeProfile]: {
        ...prev[activeProfile],
        xpOffset: (prev[activeProfile].xpOffset || 0) - total,
      },
    }));
  }, [activeProfile, allDays, profiles, getDayCompletion, getDayNumber, setProfiles]);

  // ── Comeback Mode actions ──────────────────────────────────────────────────

  const startComeback = useCallback((dayNumber) => {
    if (!activeProfile) return;
    setProfiles(prev => ({
      ...prev,
      [activeProfile]: {
        ...prev[activeProfile],
        comebackMode: { active: true, dayStart: dayNumber, dismissedAt: null },
      },
    }));
  }, [activeProfile, setProfiles]);

  const dismissComeback = useCallback((dayNumber) => {
    if (!activeProfile) return;
    setProfiles(prev => ({
      ...prev,
      [activeProfile]: {
        ...prev[activeProfile],
        comebackMode: { active: false, dayStart: null, dismissedAt: dayNumber },
      },
    }));
  }, [activeProfile, setProfiles]);

  const completeComeback = useCallback((startDay) => {
    if (!activeProfile) return;
    setProfiles(prev => {
      const p = prev[activeProfile];
      return {
        ...prev,
        [activeProfile]: {
          ...p,
          comebackMode: { active: false, dayStart: null, dismissedAt: null },
          comebackHistory: [...(p.comebackHistory || []), { startDay, completed: true }],
        },
      };
    });
  }, [activeProfile, setProfiles]);

  return (
    <AppContext.Provider value={{
      activeProfile, profile, profiles, days, allDays, todayStr,
      setActiveProfile,
      getChallengeMeta, hasActiveChallenge, getDayNumber, getRawDayNumber, isForgeDaily, isBaseline, isEveryday, isSupportScheduled, getDayData, getTodayData,
      completeChallenge, dismissCompletion, startForgeDaily,
      // Everyday Release 2: choosing a baseline (utils/baselineChoice.js)
      startEveryday, returnToForgeDaily, endToBaseline, setBetweenChallenges, restoreMissedPreview,
      getDayCompletion, getStreak, getLongestStreak,
      updateDay, toggleTask,
      startChallenge, setChallengeStart, updateProfile, updatePastSelf, updatePaths,
      // Archives
      archives, restoreArchive, deleteArchive, deleteAllProfileData,
      // Template sync
      isChallengeTemplateOutdated, syncActiveChallengeWithTemplate, getTaskSource,
      // Notifications
      notifPrefs, updateNotifPrefs,
      // Weekly reflection
      weeklyReflections, saveWeeklyReflection,
      addTask, updateTask, deleteTask, reorderTasks, addColdExposureUpgrade,
      // Weekly Requirements
      logWeeklySession, removeWeeklySession, getWeeklyRequirements,
      // Muscle Building — volume, exercise log
      logVolumeSets, removeVolumeEntry, getWeeklyVolume,
      logExercise, removeExerciseEntry,
      // Women's Hormone Health — symptom check-ins
      saveCycleLog, removeCycleLog, getCycleLog, getCycles,
      // Scheduled / future challenge starts
      getChallengeStatus, isChallengeScheduled, getDaysUntilStart,
      rescheduleChallenge, startChallengeNow, CHALLENGE_STATE,
      // Challenge Combination (primary + optional support)
      getSupportMeta, hasSupport, getSupportDayNumber, getSupportStart, getLaneInfo,
      addSupportChallenge, previewSupportChallenge, endSupportChallenge,
      completeSupportChallenge, promoteSupportToPrimary, clearPrimaryChoice, LANE,
      trainingLengthChoiceLane, answerTrainingLengthChoice,
      // Bonus Missions
      toggleBonusMission, addBonusMission, removeBonusMission, reorderBonusMissions,
      // Rank ceremony / Hall of Legends
      // Lifetime rank + permanent floor (single source of truth)
      getRankState, getRawLifetimeXP, getRankFloorXP, clearPendingRankUp,
      getXPBreakdown, previewXPReconciliation, applyXPReconciliation, undoXPReconciliation,
      getComeback, dismissComebackNotice, getCurrentMissedDays, getXPHistory,
      supportEraCheck,
      getChallengeXPBreakdown,
      MENTAL_OPTIONS,
      // Quote
      quoteData,
      updateQuoteSettings,
      addCustomQuote, updateCustomQuote, deleteCustomQuote,
      toggleFavoriteQuote,
      getQuoteDataForDate, updateQuoteDataForDate,
      // Insights
      experiments, dismissedHints,
      startExperiment, updateExperiment, dismissHint,
      // XP
      resetXP,
      // Comeback
      startComeback, dismissComeback, completeComeback,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be inside AppProvider');
  return ctx;
}
