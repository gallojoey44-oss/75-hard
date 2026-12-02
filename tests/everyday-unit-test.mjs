import {
  computeTotalXP, computeTodayXP, computeDayXP, computeStreakEvents, computeBadges,
  computeLifetimeXP, getTaskXP, requiredTasksForDay, getRankInfo,
} from '../src/utils/gamification.js';
import {
  computeXPBreakdown, archiveContribution, archiveDeficit, previewReconciliation, carriedTotals,
  isXPNeutralCarried, GROSS_ACCOUNTING, appendCarried, makeLedger,
} from '../src/utils/xpLedger.js';
import { missedDayDetail, recentGap } from '../src/utils/missedDays.js';
import { stampAttempt, repriceTasks } from '../src/utils/xpAttempt.js';
import { dayRules, displayScaleFor, CURRENT_ECONOMY_VERSION, TEMPLATE_TIER_FALLBACK } from '../src/data/xpEconomy.js';
import {
  FORGE_DAILY_META, FORGE_DAILY_TASKS, EVERYDAY_META, EVERYDAY_TASKS, CHALLENGE_TEMPLATES,
} from '../src/data/challengeTemplates.js';
import {
  isBaselineMeta, isForgeDailyMeta, isEverydayMeta, isXPNeutral, isXPNeutralArchive,
  neutralizeArchive, neutralizeArchives, BASELINE_IDS,
} from '../src/utils/baseline.js';
import { finishedPrimaryArchive } from '../src/utils/supportPromotion.js';
import { makeTaskXP } from '../src/utils/xpDisplay.js';
import { reminderPayload } from '../src/data/reminderCopy.js';
import { CATEGORY } from '../src/data/reminderPlan.js';
import { resolveRankState } from '../src/utils/rank.js';

/**
 * Forge Everyday, Release 1: the zero-XP reader.
 *
 * Nothing in this build can start Everyday. What it does is read an Everyday
 * period, wherever one comes from (a backup, a later build), as worth nothing:
 * no XP earned, none lost, no streak bonus, no missed-day charge, no badge,
 * and an archive that counts 0 toward Lifetime XP whatever figures are stored
 * in it. Forge Daily and every challenge must be exactly as they were.
 *
 *   1. The two predicates: baseline (Forge Daily or Everyday) and XP-neutral.
 *   2. The zero rate card, and Forge Daily's card unchanged.
 *   3. 90 Everyday days of ticks, misses, full days and comebacks: 0 XP, no
 *      penalties, no streak events, under both economies, penalties on or off.
 *   4. Lifetime XP and rank are identical before and after an Everyday period.
 *   5. Everyday archives: 0 XP and no score, even with figures stored in them;
 *      untouched archives stay the same objects.
 *   6. The ledger: no deficit, no reconciliation, carried records count 0.
 *   7. Stamping keeps Everyday's habits at 0 XP; Forge Daily is stamped as before.
 *   8. Support promotion never treats an Everyday period as a finished primary.
 *   9. Habit rows and reminders quote no XP in Everyday.
 *  10. No existing template or descriptor is read as Everyday.
 */

const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const offset = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

// Deterministic pseudo-random, so a failure always reproduces.
let seed = 20261201;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const FD = stampAttempt({ meta: { ...FORGE_DAILY_META }, tasks: FORGE_DAILY_TASKS, template: null });
const ED = stampAttempt({ meta: { ...EVERYDAY_META }, tasks: EVERYDAY_TASKS, template: null });

function segment({ meta, tasks, daysAgo, days = {}, penalties = true, comebackHistory = [] }) {
  const start = offset(-daysAgo);
  const today = daysAgo + 1;
  const profile = { challengeStart: start, activeChallenge: meta, tasks, xpPenalties: penalties, xpStartDay: 1, xpOffset: 0, comebackHistory };
  const completion = (n) => {
    const d = days[n];
    if (!d) return 0;
    const ts = requiredTasksForDay(tasks, meta, start, n);
    return ts.length ? Math.round(ts.filter(t => d.tasks?.[t.id]).length / ts.length * 100) : 0;
  };
  const allDays = { p: days };
  const profiles = { p: profile };
  return {
    start, today, days, profile, meta, tasks, completion, allDays, profiles,
    seg: computeTotalXP(allDays, profiles, 'p', completion, today, today),
  };
}

/** 90 days: full days, partial days, logged-but-empty days, missing days, bonus missions. */
function mixedDays(tasks, n = 90) {
  const days = {};
  for (let i = 1; i <= n; i++) {
    const r = rand();
    if (r < 0.2) continue;                                          // missed entirely
    const rec = { dayNumber: i, tasks: {} };
    if (r < 0.55) for (const t of tasks) rec.tasks[t.id] = true;    // full day
    else if (r < 0.85) for (const t of tasks) if (rand() < 0.5) rec.tasks[t.id] = true;  // partial
    if (rand() < 0.15) rec.bonusMissions = { b1: { completed: true, xp: 40 } };
    if (rand() < 0.1) rec.isMWD = true;
    days[i] = rec;
  }
  return days;
}

// ── 1. Predicates ───────────────────────────────────────────────────────────
console.log('\n── 1. Predicates');
check('Forge Daily is a baseline', isBaselineMeta(FD.meta) && isForgeDailyMeta(FD.meta) && !isEverydayMeta(FD.meta));
check('Everyday is a baseline', isBaselineMeta(ED.meta) && isEverydayMeta(ED.meta) && !isForgeDailyMeta(ED.meta));
check('the baseline ids are exactly Forge Daily and Everyday', BASELINE_IDS.length === 2
  && BASELINE_IDS.includes('forge_daily') && BASELINE_IDS.includes('forge_everyday'));
check('Forge Daily is NOT XP-neutral', !isXPNeutral(FD.meta));
check('Everyday is XP-neutral', isXPNeutral(ED.meta));
check('Everyday is XP-neutral even with its flag stored false',
  isXPNeutral({ templateId: 'forge_everyday', xpNeutral: false }));
check('Everyday is XP-neutral with no flag and no stamp', isXPNeutral({ templateId: 'forge_everyday' }));
check('a challenge is neither', !isBaselineMeta({ templateId: 'sleep_reset_challenge' })
  && !isXPNeutral({ templateId: 'sleep_reset_challenge' }));
check('no descriptor is neither', !isBaselineMeta(null) && !isXPNeutral(null) && !isXPNeutral(undefined));

// ── 2. Rate cards ───────────────────────────────────────────────────────────
console.log('\n── 2. Rate cards');
const edRules = dayRules(ED.meta);
const fdRules = dayRules(FD.meta);
const zeroFields = ['dailyBudget', 'perfectDay', 'allRatings', 'mentalSection', 'faith', 'recoveryDay',
  'missedDay', 'taskMissRate', 'taskMissFlatCap', 'dayLossCap', 'bonusPerDayCap', 'streakBreakPenalty', 'streakCap'];
check('Everyday rate card: every award and penalty is 0',
  zeroFields.every(k => edRules[k] === 0), zeroFields.filter(k => edRules[k] !== 0).join(','));
check('Everyday rate card: no streak ladder', Array.isArray(edRules.streakLadder) && edRules.streakLadder.length === 0);
check('Everyday rate card: no comeback XP', edRules.economy?.comeback?.start === 0 && edRules.economy?.comeback?.complete === 0);
check('Everyday rate card says so', edRules.xpNeutral === true);
for (const v of [undefined, 1, 2]) {
  const r = dayRules({ ...EVERYDAY_META, xpEconomyVersion: v });
  check(`a damaged Everyday descriptor (economy ${v ?? 'none'}) is still zero`,
    r.xpNeutral === true && r.missedDay === 0 && r.dailyBudget === 0 && r.streakLadder.length === 0);
}
check('Forge Daily rate card unchanged: 120 budget, −60 missed day',
  fdRules.dailyBudget === 120 && fdRules.missedDay === 60 && !fdRules.xpNeutral,
  `budget ${fdRules.dailyBudget}, missed ${fdRules.missedDay}`);
check('Forge Daily still has its streak ladder', fdRules.streakLadder.length > 0);
check('Everyday tier fallback is easy', TEMPLATE_TIER_FALLBACK.forge_everyday === 'easy');

// ── 3. 90 Everyday days ─────────────────────────────────────────────────────
console.log('\n── 3. 90 Everyday days');
// Habits priced the normal way, as an older build or a hand-made backup could
// store them, and Everyday's own 0-XP habits. Both economies. Penalties both ways.
const pricedHabits = FD.tasks;
for (const economy of [1, 2]) {
  for (const [label, tasks] of [['priced habits', pricedHabits], ['0-XP habits', ED.tasks]]) {
    for (const penalties of [true, false]) {
      const meta = { ...ED.meta, xpEconomyVersion: economy };
      const days = mixedDays(tasks);
      const s = segment({ meta, tasks, daysAgo: 89, days, penalties,
        comebackHistory: [{ startDay: 10, completed: true }, { startDay: 40, completed: true }] });
      const tag = `economy ${economy}, ${label}, penalties ${penalties ? 'on' : 'off'}`;
      check(`total XP 0 (${tag})`, s.seg.total === 0 && s.seg.rawTotal === 0 && s.seg.gained === 0 && s.seg.lost === 0,
        JSON.stringify(s.seg));
      const todayXP = computeTodayXP(s.allDays, s.profiles, 'p', s.completion, s.today);
      check(`today 0 (${tag})`, todayXP.gained === 0 && todayXP.lost === 0 && todayXP.streakBonus === 0);
      let dayTotal = 0;
      for (let n = 1; n <= s.today; n++) {
        const d = computeDayXP(days[n] || {}, tasks, 'p', n, s.today, penalties, s.today, dayRules(meta));
        dayTotal += d.gained + d.lost;
      }
      check(`every day 0 (${tag})`, dayTotal === 0);
      const streak = computeStreakEvents(s.allDays, 'p', s.completion, s.today, penalties, s.today + 1, dayRules(meta));
      check(`no streak events (${tag})`, streak.gained === 0 && streak.lost === 0 && streak.events.length === 0);
      check(`no badges (${tag})`, computeBadges(s.allDays, s.profiles, 'p', s.completion, s.today).length === 0);
      const missed = missedDayDetail({ days, tasks, meta, challengeStart: s.start, rawDay: s.today,
        dayNum: s.today, penaltiesEnabled: penalties, xpStartDay: 1 });
      check(`no missed days charged (${tag})`, missed.missedDays === 0 && missed.totalPenalty === 0 && missed.missed.length === 0);
      const gap = recentGap({ days, tasks, meta, challengeStart: s.start, rawDay: s.today,
        dayNum: s.today, penaltiesEnabled: penalties, xpStartDay: 1 });
      check(`no missed-day notice (${tag})`, gap === null);
    }
  }
}
// The same 90 days on Forge Daily do earn and cost XP: the guard is Everyday's alone.
{
  seed = 7;
  const days = mixedDays(FD.tasks);
  const s = segment({ meta: FD.meta, tasks: FD.tasks, daysAgo: 89, days, penalties: true });
  check('the same 90 days on Forge Daily still earn and cost XP', s.seg.gained > 0 && s.seg.lost > 0,
    `gained ${s.seg.gained}, lost ${s.seg.lost}`);
  const missed = missedDayDetail({ days, tasks: FD.tasks, meta: FD.meta, challengeStart: s.start, rawDay: s.today,
    dayNum: s.today, penaltiesEnabled: true, xpStartDay: 1 });
  check('…and Forge Daily still charges −60 per missed day', missed.missedDays > 0
    && missed.totalPenalty === missed.missedDays * 60, `${missed.missedDays} days, ${missed.totalPenalty}`);
}
check('a priced habit is worth 0 under the Everyday card', getTaskXP({ xp: 25 }, edRules) === 0);
check('the same habit keeps its value under Forge Daily\'s card', getTaskXP({ xp: 25 }, fdRules) === 25);

// ── 4. Lifetime XP and rank ─────────────────────────────────────────────────
console.log('\n── 4. Lifetime XP and rank');
{
  seed = 99;
  // A profile with history: an archived Forge Daily period, then Everyday.
  const fdDays = mixedDays(FD.tasks, 40);
  const fdSeg = segment({ meta: FD.meta, tasks: FD.tasks, daysAgo: 39, days: fdDays, penalties: true });
  const fdArchive = {
    id: 'arch_fd', challenge: { ...FD.meta }, challengeStart: fdSeg.start, endDayNum: fdSeg.today,
    endDate: offset(0), tasks: FD.tasks, days: fdDays, xpEarned: Math.max(0, fdSeg.seg.rawTotal),
    xpGained: fdSeg.seg.gained, xpLost: fdSeg.seg.lost, xpAccounting: GROSS_ACCOUNTING, xpStartDay: 1, xpOffset: 0,
  };
  const ledger = appendCarried(makeLedger(), { id: 'carry_1', name: 'Forge Daily', templateId: 'forge_daily',
    gained: 300, lost: 840, missedDays: 14, missedPenalty: 840 });
  const before = computeXPBreakdown({ archives: [], currentSegment: fdSeg.seg, ledger, currentEra: 2 });
  const afterArchive = computeXPBreakdown({ archives: [fdArchive], currentSegment: null, ledger, currentEra: 2 });
  check('archiving Forge Daily moves no XP (control)', before.net === afterArchive.net, `${before.net} vs ${afterArchive.net}`);

  const edDays = mixedDays(ED.tasks, 60);
  const edSeg = segment({ meta: ED.meta, tasks: ED.tasks, daysAgo: 59, days: edDays, penalties: true });
  const during = computeXPBreakdown({ archives: [fdArchive], currentSegment: edSeg.seg, ledger, currentEra: 2 });
  check('60 Everyday days later, Lifetime XP is identical', during.net === before.net, `${during.net} vs ${before.net}`);
  check('…and so are its earned and penalty totals', during.earned === afterArchive.earned && during.penalties === afterArchive.penalties);

  // The Everyday period archived, as buildArchiveEntry writes it (through
  // setArchives, which neutralizes), plus one written by an older build with
  // figures in it.
  const edArchive = neutralizeArchive({
    id: 'arch_ed', challenge: { ...ED.meta }, challengeStart: edSeg.start, endDayNum: edSeg.today,
    endDate: offset(0), tasks: ED.tasks, days: edDays, xpEarned: 0, xpGained: 0, xpLost: 0,
    xpAccounting: GROSS_ACCOUNTING,
  });
  const oldBuildArchive = {
    id: 'arch_old', challenge: { ...ED.meta, xpEconomyVersion: 2 }, challengeStart: edSeg.start,
    endDayNum: 60, endDate: offset(0), tasks: FD.tasks, days: edDays,
    xpEarned: 4200, xpGained: 6000, xpLost: 1800, xpAccounting: GROSS_ACCOUNTING,
  };
  const after = computeXPBreakdown({ archives: [fdArchive, edArchive], currentSegment: null, ledger, currentEra: 2 });
  check('after the Everyday period is archived, Lifetime XP is identical', after.net === before.net);
  const afterOld = computeXPBreakdown({ archives: [fdArchive, edArchive, oldBuildArchive], currentSegment: null, ledger, currentEra: 2 });
  check('an Everyday archive an older build filled with XP still adds nothing', afterOld.net === before.net,
    `${afterOld.net} vs ${before.net}`);
  check('computeLifetimeXP (legacy path) ignores Everyday archives too',
    computeLifetimeXP([fdArchive, oldBuildArchive], 0) === computeLifetimeXP([fdArchive], 0));

  for (const highestRank of [null, 0, 3]) {
    const r1 = resolveRankState({ rawLifetimeXP: before.net, highestRank });
    const r2 = resolveRankState({ rawLifetimeXP: afterOld.net, highestRank });
    check(`rank unchanged across Everyday (highest rank ${highestRank})`,
      r1.current.rank === r2.current.rank && r1.xp === r2.xp);
  }
  check('rank info for the same XP is the same rank', getRankInfo(before.net).current?.name === getRankInfo(after.net).current?.name);
}

// ── 5. Archives ─────────────────────────────────────────────────────────────
console.log('\n── 5. Archives');
{
  const stuffed = {
    id: 'arch_x', challenge: { ...ED.meta }, challengeStart: offset(-30), endDayNum: 30, endDate: offset(-1),
    days: { 1: { tasks: { fd_read: true } } }, notes: 'kept', quoteData: { a: 1 },
    xpEarned: 5000, xpGained: 6000, xpLost: 1000, xpAccounting: 1, taskXP: 4000, bonusXP: 200,
    completionBonus: 300, bonusEarned: true, finalScore: 88, scoreAvailable: true, passed: true,
    completed: true, badges: ['streak_7'],
  };
  const clean = neutralizeArchive(stuffed);
  check('Everyday archive: every XP figure 0', clean.xpEarned === 0 && clean.xpGained === 0 && clean.xpLost === 0
    && clean.taskXP === 0 && clean.bonusXP === 0 && clean.completionBonus === 0 && clean.bonusEarned === false);
  check('Everyday archive: no score, no pass or fail, not "completed"', clean.finalScore === null
    && clean.scoreAvailable === false && clean.passed === null && clean.completed === false);
  check('Everyday archive: no badges', Array.isArray(clean.badges) && clean.badges.length === 0);
  check('Everyday archive: gross accounting, so the reconciliation has nothing to recover', clean.xpAccounting === GROSS_ACCOUNTING);
  check('Everyday archive keeps its days, notes and quotes', clean.days === stuffed.days && clean.notes === 'kept' && clean.quoteData === stuffed.quoteData);
  check('neutralizing never mutates the stored entry', stuffed.xpEarned === 5000 && stuffed.finalScore === 88);
  check('an already-clean Everyday archive is returned as the same object', neutralizeArchive(clean) === clean);
  check('archiveContribution of a stuffed Everyday archive is 0',
    archiveContribution(stuffed).gained === 0 && archiveContribution(stuffed).lost === 0);
  check('isXPNeutralArchive recognises it', isXPNeutralArchive(stuffed) && !isXPNeutralArchive({ challenge: FD.meta }));

  const fdArch = { id: 'a1', challenge: { ...FD.meta }, xpEarned: 900, xpGained: 1000, xpLost: 100, xpAccounting: 2 };
  const chArch = { id: 'a2', challenge: { templateId: 'sleep_reset_challenge', name: 'Sleep' }, xpEarned: 2000 };
  const untouched = { me: [fdArch, chArch], girlfriend: [] };
  check('archives with no Everyday entry come back as the same object', neutralizeArchives(untouched) === untouched);
  const mixed = { me: [fdArch, stuffed, chArch], girlfriend: [stuffed] };
  const out = neutralizeArchives(mixed);
  check('a list with an Everyday entry is cleaned on both profiles',
    out !== mixed && out.me[1].xpEarned === 0 && out.girlfriend[0].xpEarned === 0);
  check('…and every other entry is the same object, untouched', out.me[0] === fdArch && out.me[2] === chArch);
  check('…and the input is not mutated', mixed.me[1].xpEarned === 5000);
  check('odd shapes pass through', neutralizeArchives(null) === null && neutralizeArchives({ me: null }).me === null);
}

// ── 6. Ledger ───────────────────────────────────────────────────────────────
console.log('\n── 6. Ledger');
{
  seed = 3;
  const days = mixedDays(FD.tasks, 30);
  const stuffed = {
    id: 'arch_e', challenge: { ...ED.meta }, challengeStart: offset(-29), endDayNum: 30, endDate: offset(0),
    tasks: FD.tasks, days, xpEarned: 3000, xpStartDay: 1, xpOffset: 0,
  };
  const d = archiveDeficit(stuffed);
  check('an Everyday archive has no deficit, even an old-style one with figures', d.discarded === 0 && d.gained === 0 && d.lost === 0);
  check('…and it is reported as verified, not as a mismatch', d.verified === true && d.stored === 0);
  check('the reconciliation charges nothing for it', previewReconciliation([stuffed]).amount === 0);
  const ledger = {
    carried: [
      { id: 'c1', templateId: 'forge_everyday', gained: 500, lost: 900 },
      { id: 'c2', templateId: 'forge_daily', gained: 100, lost: 60 },
      { id: 'c3', templateId: null, xpNeutral: true, gained: 70, lost: 0 },
    ],
  };
  check('carried Everyday records count 0; Forge Daily\'s still count',
    carriedTotals(ledger).gained === 100 && carriedTotals(ledger).lost === 60, JSON.stringify(carriedTotals(ledger)));
  check('isXPNeutralCarried', isXPNeutralCarried(ledger.carried[0]) && !isXPNeutralCarried(ledger.carried[1]) && isXPNeutralCarried(ledger.carried[2]));
}

// ── 7. Stamping ─────────────────────────────────────────────────────────────
console.log('\n── 7. Stamping');
check('Everyday is stamped with the current economy', ED.meta.xpEconomyVersion === CURRENT_ECONOMY_VERSION);
check('…with no budget and no completion bonus', ED.meta.dailyBudget === 0 && ED.meta.completionBonusXP === 0);
check('…and every habit at 0 XP, keystone 0', ED.tasks.length === FORGE_DAILY_TASKS.length
  && ED.tasks.every(t => t.xp === 0 && t.keystone === 0));
check('Everyday habits use Forge Daily\'s ids, so per-habit history carries across',
  ED.tasks.every((t, i) => t.id === FORGE_DAILY_TASKS[i].id));
const repriced = repriceTasks(ED.meta, [...ED.tasks, { id: 'custom_1', name: 'Walk', xp: 30, keystone: 2 }]);
check('adding a habit in Everyday keeps it at 0 XP', repriced.every(t => t.xp === 0 && t.keystone === 0));
check('Forge Daily is stamped as before: easy tier, 120 budget, no bonus',
  FD.meta.effortTier === 'easy' && FD.meta.dailyBudget === 120 && FD.meta.completionBonusXP === 0);
check('Forge Daily habits are still priced', FD.tasks.every(t => t.xp > 0));
check('Forge Daily repricing is unchanged: the same list prices the same way',
  JSON.stringify(repriceTasks(FD.meta, FORGE_DAILY_TASKS)) === JSON.stringify(FD.tasks));

// ── 8. Support promotion ────────────────────────────────────────────────────
console.log('\n── 8. Support promotion');
{
  const supportStart = offset(-10);
  const ch = { id: 'ch', lane: 'primary', challenge: { templateId: 'sleep_reset_challenge' }, challengeStart: offset(-20), endDate: offset(-2) };
  const fd = { id: 'fd', lane: 'primary', challenge: { ...FD.meta }, challengeStart: offset(-15), endDate: offset(-1) };
  const ed = { id: 'ed', lane: 'primary', challenge: { ...ED.meta }, challengeStart: offset(-15), endDate: offset(0) };
  check('a finished challenge is the primary a support ran beside', finishedPrimaryArchive([ch, fd, ed], supportStart)?.id === 'ch');
  check('neither baseline ever is', finishedPrimaryArchive([fd, ed], supportStart) === null);
}

// ── 9. Habit rows and reminders ─────────────────────────────────────────────
console.log('\n── 9. Habit rows and reminders');
{
  const edRead = makeTaskXP(ED.meta);
  const fdRead = makeTaskXP(FD.meta);
  check('a habit row shows no XP label in Everyday (null, not 0)', edRead(FD.tasks[0]) === null);
  check('a habit row on Forge Daily still shows its XP', typeof fdRead(FD.tasks[0]) === 'number' && fdRead(FD.tasks[0]) > 0);

  const logTask = FD.tasks.find(t => t.id === 'daily_log');
  const ctxBase = { profileId: 'me', tasks: FD.tasks, dayData: { tasks: {} }, dayNumber: 3, challengeActive: false, xpScale: 1 };
  const logReminder = { id: 'u_dailylog', category: CATEGORY.UNIVERSAL };
  const fdBody = reminderPayload(logReminder, { ...ctxBase })?.body || '';
  const edBody = reminderPayload(logReminder, { ...ctxBase, tasks: ED.tasks, xpNeutral: true })?.body || '';
  check('Daily Log reminder on Forge Daily quotes its XP', /\+\d[\d,]* XP\./.test(fdBody), fdBody);
  check('Daily Log reminder in Everyday quotes no XP', edBody.length > 0 && !/XP/.test(edBody), edBody);
  const habitReminder = { id: 'c_fd_read', category: CATEGORY.CHALLENGE, task: FD.tasks.find(t => t.id === 'fd_read') };
  const chBody = reminderPayload(habitReminder, { ...ctxBase, challengeActive: true })?.body || '';
  const chNeutral = reminderPayload(habitReminder, { ...ctxBase, challengeActive: true, xpNeutral: true })?.body || '';
  check('a habit reminder quotes XP normally', /XP/.test(chBody), chBody);
  check('…and none when the period is XP-neutral', chNeutral.length > 0 && !/XP/.test(chNeutral), chNeutral);
  check('the Daily Log task exists in both lists', !!logTask && ED.tasks.some(t => t.id === 'daily_log'));
}

// ── 10. Nothing else is Everyday ────────────────────────────────────────────
console.log('\n── 10. Nothing else is read as Everyday');
{
  const leaks = [];
  for (const tpl of CHALLENGE_TEMPLATES) {
    const meta = { templateId: tpl.id, name: tpl.challenge_name, durationDays: tpl.duration_days ?? 30 };
    const stamped = stampAttempt({ meta, tasks: [{ id: 't1', name: 'x', xp: 10 }], template: tpl }).meta;
    if (isXPNeutral(stamped) || isBaselineMeta(stamped) || dayRules(stamped).xpNeutral) leaks.push(tpl.id);
  }
  check(`none of the ${CHALLENGE_TEMPLATES.length} challenge templates is XP-neutral or a baseline`, leaks.length === 0, leaks.join(','));
  check('an unstamped legacy descriptor is not XP-neutral', !dayRules({ templateId: 'discipline_75' }).xpNeutral);
  check('display scale for Everyday is the current era\'s', dayRules(ED.meta).displayScale === displayScaleFor(CURRENT_ECONOMY_VERSION));
}

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log('Failed:\n' + failed.map(f => '  - ' + f.name).join('\n'));
  process.exit(1);
}
