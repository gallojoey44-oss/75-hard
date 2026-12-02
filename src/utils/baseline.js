/**
 * The baselines: what a profile runs between challenges.
 *
 * Forge Daily (`forge_daily`) is the original baseline. Its eight habits earn
 * XP, and with XP Penalties on, missed days and unticked habits cost XP.
 *
 * Everyday (`forge_everyday`) is the same open-ended container with no XP at
 * all. Nothing is earned and nothing is lost: Lifetime XP and rank simply wait
 * until a challenge or Forge Daily starts again. Today, the Daily Log and Paths
 * work exactly as they do anywhere else.
 *
 * This build only READS Everyday. Nothing in it can start an Everyday period;
 * a later release adds that choice. Reading it first means that by the time
 * anyone can choose Everyday, every copy of the app already knows it is worth
 * nothing. Without that, an older build would price an Everyday period like an
 * ordinary open-ended attempt and charge it for missed days.
 *
 * Deliberately free of imports: the XP engine reads these checks, so this file
 * must never pull the engine back in.
 */

export const FORGE_DAILY_ID = 'forge_daily';
export const EVERYDAY_ID = 'forge_everyday';
export const BASELINE_IDS = Object.freeze([FORGE_DAILY_ID, EVERYDAY_ID]);

/** Either baseline: the state of having no challenge running. */
export function isBaselineMeta(meta) {
  return !!meta && BASELINE_IDS.includes(meta.templateId);
}

/** Forge Daily specifically, the baseline with XP and penalties. */
export function isForgeDailyMeta(meta) {
  return meta?.templateId === FORGE_DAILY_ID;
}

/** Everyday specifically. */
export function isEverydayMeta(meta) {
  return meta?.templateId === EVERYDAY_ID;
}

/**
 * True for a segment that earns and costs nothing.
 *
 * Everyday always is, whatever its stored flags say, so a damaged or hand-made
 * descriptor can never start earning. The flag lets a descriptor say so too.
 */
export function isXPNeutral(meta) {
  return isEverydayMeta(meta) || meta?.xpNeutral === true;
}

/** An archive entry recording an XP-neutral period. */
export function isXPNeutralArchive(entry) {
  return isXPNeutral(entry?.challenge);
}

/**
 * An XP-neutral archive with every XP and score figure at zero or empty.
 *
 * Everyday periods are archived like Forge Daily periods, so their days keep
 * feeding Insights, but they never count toward Lifetime XP. An older build
 * that did not know Everyday could have archived one with figures in it; read
 * through here, those figures are worth nothing. Any other entry is returned
 * unchanged, as the same object.
 */
export function neutralizeArchive(entry) {
  if (!isXPNeutralArchive(entry)) return entry;
  const clean = {
    xpEarned: 0, xpGained: 0, xpLost: 0, xpAccounting: 2,
    taskXP: 0, bonusXP: 0, completionBonus: 0, bonusEarned: false,
    finalScore: null, scoreAvailable: false, passed: null, completed: false,
    badges: [],
  };
  const same = Object.keys(clean).every(k => JSON.stringify(entry[k]) === JSON.stringify(clean[k]));
  return same ? entry : { ...entry, ...clean };
}

/** Every profile's archive list, with XP-neutral entries neutralized. */
export function neutralizeArchives(all) {
  if (!all || typeof all !== 'object') return all;
  let changed = false;
  const out = {};
  for (const [profId, list] of Object.entries(all)) {
    if (!Array.isArray(list)) { out[profId] = list; continue; }
    const next = list.map(neutralizeArchive);
    if (next.some((e, i) => e !== list[i])) changed = true;
    out[profId] = next;
  }
  return changed ? out : all;
}
