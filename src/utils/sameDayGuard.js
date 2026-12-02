/**
 * Same-day guard: the transitions' half of utils/xpCredit.js.
 *
 * A transition is the only moment a date can come to belong to two periods —
 * a period ends and another begins on the same day, an archive is restored
 * over days other periods covered, or a running period's start is moved onto
 * them. At that moment the transition works out what the OTHER periods
 * already paid on each shared date, and stamps it on the period that is live
 * from now on (`xpEarnedElsewhere`). The engine then pays nothing more for
 * those habits, awards and missions on those dates.
 *
 * Two rules keep this from touching anything already earned:
 *
 *   • a record the live period already holds keeps paying exactly what it
 *     paid before the transition — the stamp only ever stops a NEW payment;
 *   • nothing reads it but the engine's gains: penalties, completion, the
 *     Challenge Score, streaks and history are all exactly as before.
 *
 * Every function here is pure: the caller passes the periods in and writes
 * the result.
 */
import { earnedCredits, requiredTasksForDay, getTaskXP } from './gamification.js';
import { dayRules } from '../data/xpEconomy.js';
import { getDateForDayNumber, dayNumberForDate } from './dateUtils.js';
import { habitCredit, tidyStamp } from './xpCredit.js';
import { isScheduled } from './challengeSchedule.js';

/**
 * A period as the guard reads it: where its days sit on the calendar, which of
 * them it counted (firstDay..lastDay), what each was priced at, and what was
 * already paid elsewhere.
 */
export function segmentOfArchive(entry) {
  if (!entry?.challengeStart) return null;
  return {
    start: entry.challengeStart,
    meta: entry.challenge,
    tasks: entry.tasks || [],
    days: entry.days || {},
    firstDay: entry.xpStartDay ?? 1,
    lastDay: entry.endDayNum ?? 0,
    stamp: entry.xpEarnedElsewhere,
  };
}

/**
 * The live period, counted as buildArchiveEntry counts it when it closes:
 * every row on the list (a stacked support's rows included), up to today or
 * its final day. A scheduled period has counted nothing, but still carries
 * what it was stamped with.
 */
export function segmentOfLive(prof, days, today) {
  if (!prof?.challengeStart) return null;
  const scheduled = isScheduled(prof);
  const raw = scheduled ? 0 : (dayNumberForDate(prof.challengeStart, today) || 0);
  const duration = prof.activeChallenge?.durationDays;
  return {
    start: prof.challengeStart,
    meta: prof.activeChallenge,
    tasks: prof.tasks || [],
    days: days || {},
    firstDay: prof.xpStartDay ?? 1,
    lastDay: duration != null ? Math.min(raw, duration) : raw,
    stamp: prof.xpEarnedElsewhere,
  };
}

/**
 * Everything a set of periods paid, by date, for the dates in `dates` (a Set
 * of YYYY-MM-DD). A period's own stamp counts too: what it was told another
 * period paid is still paid.
 */
export function paidByDate(segments, dates) {
  const out = new Map();
  if (!dates || !dates.size) return out;
  const add = (date, list) => {
    if (!list || !list.length) return;
    let set = out.get(date);
    if (!set) out.set(date, (set = new Set()));
    for (const k of list) set.add(k);
  };
  const sorted = [...dates].sort();
  const lo = sorted[0];
  const hi = sorted[sorted.length - 1];
  for (const seg of segments || []) {
    if (!seg?.start) continue;
    for (const [date, list] of Object.entries(seg.stamp || {})) {
      if (dates.has(date)) add(date, list);
    }
    const rules = dayRules(seg.meta);
    if (rules?.xpNeutral) continue;          // Everyday paid nothing
    // One day of slack each side: the per-day date check below is exact.
    const from = Math.max(seg.firstDay || 1, (dayNumberForDate(seg.start, lo) || 1) - 1, 1);
    const to = Math.min(seg.lastDay || 0, (dayNumberForDate(seg.start, hi) || 0) + 1);
    for (let i = from; i <= to; i++) {
      const rec = seg.days?.[i];
      if (!rec) continue;
      const date = getDateForDayNumber(seg.start, i);
      if (!dates.has(date)) continue;
      add(date, earnedCredits(rec, requiredTasksForDay(seg.tasks, seg.meta, seg.start, i), rules));
    }
  }
  return out;
}

/** The calendar dates of days firstDay..lastDay of a period starting `start`. */
function datesOf(start, firstDay, lastDay) {
  const dates = new Set();
  for (let i = Math.max(1, firstDay || 1); i <= lastDay; i++) dates.add(getDateForDayNumber(start, i));
  return dates;
}

/**
 * The stamp the live period should carry after a transition.
 *
 * For each counted day up to today: what `others` paid on its date, except
 * anything this period's own record on that day already earned — which keeps
 * paying exactly as it did. Anything that record earned while it was already
 * stamped stays stamped. Dates outside the range keep what they held.
 *
 *   start      the period's start from now on
 *   prevStart  the start its current stamp was read against (moves with it)
 *   lastDay    the last counted day on or before today
 *   others     the periods it shares dates with (not itself)
 */
export function restamp({ start, prevStart = start, meta, tasks, days, firstDay = 1, lastDay, stamp, others }) {
  if (!start || !(lastDay >= 1)) return tidyStamp(stamp);
  const dates = datesOf(start, firstDay, lastDay);
  const paid = paidByDate(others, dates);
  const rules = dayRules(meta);
  const out = { ...(stamp || {}) };
  for (let i = Math.max(1, firstDay); i <= lastDay; i++) {
    const date = getDateForDayNumber(start, i);
    const before = new Set(stamp?.[getDateForDayNumber(prevStart || start, i)] || []);
    const rec = days?.[i];
    const earned = rec ? earnedCredits(rec, requiredTasksForDay(tasks, meta, start, i), rules) : [];
    const mine = new Set(earned);
    const set = new Set();
    for (const k of earned) if (before.has(k)) set.add(k);               // paid nothing before: still doesn't
    for (const k of paid.get(date) || []) if (!mine.has(k)) set.add(k);
    for (const k of stamp?.[date] || []) if (!mine.has(k)) set.add(k);
    if (set.size) out[date] = [...set]; else delete out[date];
  }
  return tidyStamp(out);
}

/**
 * The stamp for a period that begins today with no records of its own: what
 * every other period already paid today.
 */
export function freshStamp(others, today) {
  const paid = paidByDate(others, new Set([today]));
  return tidyStamp({ [today]: [...(paid.get(today) || [])] });
}

/**
 * What rows that are leaving the live list (an ended support challenge's) had
 * already paid, by date. Their XP moves to the support's archive; stamping
 * them means adding the same habits back cannot pay those dates again.
 */
export function rowsPaidStamp({ start, meta, rows, days, firstDay = 1, lastDay }) {
  const rules = dayRules(meta);
  const out = {};
  if (!start || !rows?.length) return out;
  for (let i = Math.max(1, firstDay); i <= lastDay; i++) {
    const rec = days?.[i];
    if (!rec) continue;
    const list = [];
    for (const t of requiredTasksForDay(rows, meta, start, i)) {
      if (!rec.tasks?.[t.id] || !(getTaskXP(t, rules) > 0)) continue;
      const key = habitCredit(t);
      if (key) list.push(key);
    }
    if (list.length) out[getDateForDayNumber(start, i)] = list;
  }
  return out;
}

/** Two stamps as one: the union on every date. */
export function mergeStamps(a, b) {
  const out = { ...(a || {}) };
  for (const [date, list] of Object.entries(b || {})) {
    out[date] = [...new Set([...(out[date] || []), ...(list || [])])];
  }
  return tidyStamp(out);
}
