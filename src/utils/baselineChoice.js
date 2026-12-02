/**
 * Everyday Release 2: choosing between the two baselines.
 *
 * Release 1 (utils/baseline.js) taught the app to read an Everyday period as
 * worth nothing. This file holds the rules for CHOOSING one, as plain
 * functions the transitions in AppContext call. None of them touches XP: what
 * a period earns is decided by the engine from the period's own descriptor,
 * exactly as before.
 *
 *   profile.betweenChallenges   'forge_daily' | 'forge_everyday' | undefined
 *       What the person runs when no challenge is: where a completed
 *       challenge, and Start New Challenge, land. Unset means Forge Daily,
 *       so nothing changes for anyone who never chooses (decision 2).
 *   profile.forgeDailyReturnedAt  'YYYY-MM-DD' | undefined
 *       The last day the person came back from Everyday to Forge Daily. A
 *       return is open at most once every 7 days (decision 4), so switching
 *       back and forth cannot restart Forge Daily's streak bonuses.
 *
 * Imports only the dependency-free predicates and date arithmetic.
 */
import { EVERYDAY_ID, FORGE_DAILY_ID, isEverydayMeta, isForgeDailyMeta } from './baseline.js';
import { getDateForDayNumber } from './dateUtils.js';

export const FORGE_DAILY_RETURN_DAYS = 7;

const hasSupport = (prof) => !!(prof?.supportChallenge && prof?.supportChallengeStart);

/** The baseline a profile runs between challenges: Forge Daily unless it chose Everyday. */
export function preferredBaseline(prof) {
  return prof?.betweenChallenges === EVERYDAY_ID ? EVERYDAY_ID : FORGE_DAILY_ID;
}

/**
 * Whether the profile can move into Everyday now. Not while a support
 * challenge runs: its habits are priced with the baseline's rate card, so the
 * baseline under it must stay Forge Daily (constraint 1).
 */
export function everydayOpen(prof) {
  if (isEverydayMeta(prof?.activeChallenge)) return { ok: false, reason: 'already' };
  if (hasSupport(prof)) return { ok: false, reason: 'support' };
  return { ok: true, reason: null };
}

/**
 * Whether a return from Everyday to Forge Daily is open on `today`, and if
 * not, the first day it opens again.
 */
export function forgeDailyReturn(prof, today) {
  const last = prof?.forgeDailyReturnedAt;
  if (!last) return { ok: true, opensOn: null };
  const since = daysFrom(last, today);   // whole days since the last return
  // Open after a week, and open if the stored date is unreadable or later
  // than today (a clock moved back): the limit never locks anyone out.
  if (!Number.isFinite(since) || since >= FORGE_DAILY_RETURN_DAYS || since < 0) return { ok: true, opensOn: null };
  return { ok: false, opensOn: getDateForDayNumber(last, FORGE_DAILY_RETURN_DAYS + 1) };
}

/** Whole calendar days from `a` to `b` (both YYYY-MM-DD); NaN if either is unreadable. */
function daysFrom(a, b) {
  const t = (s) => { const [y, m, d] = String(s || '').split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 86400000);
}

/**
 * Today's record from the Forge Daily period that is closing, as Everyday's
 * Day 1: the habits ticked and the Daily Log, so nothing logged today drops
 * out of view. Forge Daily keeps today's XP in its archive; Everyday prices
 * the copy at zero, and Insights reads one entry per date (the live one), so
 * nothing counts twice. Null when there is nothing to carry.
 *
 * Only ever used going INTO Everyday. Nothing is carried into Forge Daily, so
 * a day's habits can never earn twice.
 */
export function todayForEveryday(days, todayNum, today) {
  const rec = todayNum ? days?.[todayNum] : null;
  if (!rec || typeof rec !== 'object') return null;
  return { 1: { ...rec, dayNumber: 1, date: today } };
}

/** True when the live period is Forge Daily, the only one a switch to Everyday copies today from. */
export function switchingFromForgeDaily(prof) {
  return isForgeDailyMeta(prof?.activeChallenge) && !!prof?.challengeStart;
}
