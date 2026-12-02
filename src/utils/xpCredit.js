/**
 * Same-day credit: what a calendar date has already paid XP for.
 *
 * Forge runs one period at a time — a challenge, Forge Daily or Everyday —
 * and each period prices its own day records. When a person switches on a
 * day that an earlier period already counted, the date belongs to two
 * periods, and without this the same habit could be ticked and paid in both:
 * Forge Daily to Everyday and back, a challenge started and ended, a restore,
 * a backdated start.
 *
 * Each period may carry `xpEarnedElsewhere`, written only by a transition:
 *
 *   { 'YYYY-MM-DD': ['h:reading', 'h:daily_log', 'a:perfectDay', 'b:m1', …] }
 *
 * the habits, day awards and bonus missions another period already paid on
 * that date. The engine pays nothing for those on that date; everything else
 * — a habit the earlier period never paid, a new requirement — pays as
 * normal. Penalties are untouched: this only ever withholds a second payment.
 *
 * Identities:
 *   h:<habit>   a habit, by habitKeyOf (its shared habit key, else its id),
 *               the same rule a stacked challenge uses to merge two rows
 *   a:<award>   a day-level award (perfect day, faith reflection, …)
 *   b:<id>      a bonus mission
 *
 * Dependency-free, so the XP engine and the transitions can both use it.
 */
import { habitKeyOf } from '../data/habitKeys.js';
import { getDateForDayNumber } from './dateUtils.js';

export const AWARD = Object.freeze({
  perfectDay: 'a:perfectDay',
  mentalSection: 'a:mentalSection',
  allRatings: 'a:allRatings',
  faith: 'a:faith',
  recoveryDay: 'a:recoveryDay',
});

/** The identity a completed habit is paid under. */
export function habitCredit(task) {
  const key = habitKeyOf(task);
  return key ? `h:${key}` : null;
}

/** The identity a bonus mission is paid under. */
export function bonusCredit(missionId) {
  return `b:${missionId}`;
}

/** True when a period's stamp holds anything at all. */
export function hasCredits(stamp) {
  if (!stamp || typeof stamp !== 'object') return false;
  for (const k in stamp) if (Array.isArray(stamp[k]) && stamp[k].length) return true;
  return false;
}

/**
 * What was already paid elsewhere on the date of day `dayNum` of a period
 * starting `start`, as a Set — or null when nothing was, which is the common
 * case and costs nothing.
 */
export function creditedOn(stamp, start, dayNum) {
  if (!hasCredits(stamp) || !start || !(dayNum >= 1)) return null;
  const list = stamp[getDateForDayNumber(start, dayNum)];
  return Array.isArray(list) && list.length ? new Set(list) : null;
}

/** True when `key` still pays: nothing elsewhere paid it on this date. */
export function pays(credited, key) {
  return !credited || !key || !credited.has(key);
}

/** A stamp with every empty date removed, or undefined when nothing is left. */
export function tidyStamp(stamp) {
  const out = {};
  for (const [date, list] of Object.entries(stamp || {})) {
    if (Array.isArray(list) && list.length) out[date] = [...new Set(list)].sort();
  }
  return Object.keys(out).length ? out : undefined;
}
