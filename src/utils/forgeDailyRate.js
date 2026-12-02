import { dayRules } from '../data/xpEconomy';
import { displayXP } from './xpDisplay';
import { stampAttempt } from './xpAttempt';
import { FORGE_DAILY_META, FORGE_DAILY_TASKS } from '../data/challengeTemplates';

/**
 * What a fully missed Forge Daily day costs, in the XP the balance moves by —
 * read from the baseline's own rate card, never written into the copy. The
 * running baseline's stamp is used when there is one; otherwise a freshly
 * stamped baseline, which is what starting Forge Daily would run.
 *
 * Shared by Home's penalty note and the Paths note, so the two can never quote
 * different figures. It only reads.
 */
export function forgeDailyMissedDayXP(meta) {
  const baseline = meta?.templateId === 'forge_daily' && meta.xpEconomyVersion
    ? meta
    : stampAttempt({ meta: { ...FORGE_DAILY_META }, tasks: FORGE_DAILY_TASKS, template: null }).meta;
  const rules = dayRules(baseline);
  return displayXP(rules.missedDay, rules.displayScale);
}

/**
 * The most one unticked Forge Daily habit costs once its day is over, with XP
 * Penalties on, in display units — from the same rate card, so the note never
 * quotes a figure the engine doesn't charge.
 */
export function forgeDailyHabitMissXP(meta) {
  const baseline = meta?.templateId === 'forge_daily' && meta.xpEconomyVersion
    ? { meta, tasks: null }
    : stampAttempt({ meta: { ...FORGE_DAILY_META }, tasks: FORGE_DAILY_TASKS, template: null });
  const rules = dayRules(baseline.meta);
  const tasks = baseline.tasks || stampAttempt({ meta: { ...FORGE_DAILY_META }, tasks: FORGE_DAILY_TASKS, template: null }).tasks;
  const rate = rules.taskMissRate ?? 0.25;
  const cap = rules.taskMissFlatCap ?? Infinity;
  const worst = Math.max(0, ...tasks.map(t => Math.round(Math.min((Number(t.xp) || 0) * rate, cap))));
  return displayXP(worst, rules.displayScale);
}
