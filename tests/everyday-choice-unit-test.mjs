import { computeTotalXP, requiredTasksForDay } from '../src/utils/gamification.js';
import { missedDayDetail } from '../src/utils/missedDays.js';
import { stampAttempt } from '../src/utils/xpAttempt.js';
import { dayRules } from '../src/data/xpEconomy.js';
import { FORGE_DAILY_META, FORGE_DAILY_TASKS, EVERYDAY_META, EVERYDAY_TASKS } from '../src/data/challengeTemplates.js';
import { EVERYDAY_ID, FORGE_DAILY_ID } from '../src/utils/baseline.js';
import {
  preferredBaseline, everydayOpen, forgeDailyReturn, todayForEveryday, switchingFromForgeDaily,
  FORGE_DAILY_RETURN_DAYS,
} from '../src/utils/baselineChoice.js';
import { BASELINE_COPY } from '../src/data/baselineCopy.js';
import { forgeDailyDisclosure, EVERYDAY_OFFER } from '../src/data/paths/framework.js';

/**
 * Forge Everyday, Release 2: choosing a baseline.
 *
 * Release 1 already prices an Everyday period at zero; this release only adds
 * the choice. These are the rules the transitions follow, checked on their
 * own, and the XP facts the transitions rely on, checked with the engine:
 *
 *   1. What a profile runs between challenges: Forge Daily unless it chose
 *      Everyday (nothing changes for anyone who never chooses).
 *   2. When Everyday is open: not while a support challenge runs.
 *   3. Returning to Forge Daily: once every 7 days, never backdated.
 *   4. Today's record going into Everyday: copied whole, worth nothing there,
 *      while Forge Daily keeps what it earned. Nothing is ever copied into
 *      Forge Daily.
 *   5. Forge Daily and challenges are priced exactly as before.
 *   6. The words at every choice point say what changes, and promise nothing
 *      the engine doesn't do.
 */

const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const offset = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const TODAY = offset(0);

const FD = stampAttempt({ meta: { ...FORGE_DAILY_META }, tasks: FORGE_DAILY_TASKS, template: null });
const ED = stampAttempt({ meta: { ...EVERYDAY_META }, tasks: EVERYDAY_TASKS, template: null });

function segmentXP({ meta, tasks, start, days, penalties = true }) {
  const today = Math.round((Date.parse(`${TODAY}T12:00:00`) - Date.parse(`${start}T12:00:00`)) / 86400000) + 1;
  const profile = { challengeStart: start, activeChallenge: meta, tasks, xpPenalties: penalties, xpStartDay: 1, xpOffset: 0 };
  const completion = (n) => {
    const d = days[n];
    if (!d) return 0;
    const ts = requiredTasksForDay(tasks, meta, start, n);
    return ts.length ? Math.round(ts.filter(t => d.tasks?.[t.id]).length / ts.length * 100) : 0;
  };
  return computeTotalXP({ p: days }, { p: profile }, 'p', completion, today, today);
}

// ── 1. Between challenges ───────────────────────────────────────────────────
console.log('\n── 1. What a profile runs between challenges');
check('nobody who never chose lands anywhere new: unset means Forge Daily', preferredBaseline({}) === FORGE_DAILY_ID && preferredBaseline(null) === FORGE_DAILY_ID);
check('choosing Everyday makes it the landing', preferredBaseline({ betweenChallenges: EVERYDAY_ID }) === EVERYDAY_ID);
check('choosing Forge Daily, or anything unknown, lands on Forge Daily', preferredBaseline({ betweenChallenges: FORGE_DAILY_ID }) === FORGE_DAILY_ID && preferredBaseline({ betweenChallenges: 'gentle' }) === FORGE_DAILY_ID);

// ── 2. When Everyday is open ────────────────────────────────────────────────
console.log('\n── 2. When Everyday is open');
const onFD = { activeChallenge: FD.meta, challengeStart: offset(-5) };
check('from Forge Daily: open', everydayOpen(onFD).ok);
check('with no baseline at all (a new profile): open', everydayOpen({}).ok);
check('already in Everyday: nothing to switch to', !everydayOpen({ activeChallenge: ED.meta }).ok && everydayOpen({ activeChallenge: ED.meta }).reason === 'already');
check('while a support challenge runs: closed, and says why (its habits are priced with Forge Daily)',
  !everydayOpen({ ...onFD, supportChallenge: { name: 'Cold Showers' }, supportChallengeStart: offset(-3) }).ok
  && everydayOpen({ ...onFD, supportChallenge: { name: 'Cold Showers' }, supportChallengeStart: offset(-3) }).reason === 'support');
check('a support configured without a start is not running', everydayOpen({ ...onFD, supportChallenge: { name: 'x' } }).ok);
check('only a switch from Forge Daily copies today', switchingFromForgeDaily(onFD) && !switchingFromForgeDaily({ activeChallenge: ED.meta, challengeStart: TODAY }) && !switchingFromForgeDaily({}));

// ── 3. Returning to Forge Daily ─────────────────────────────────────────────
console.log('\n── 3. Returning to Forge Daily, once a week');
check('the limit is 7 days', FORGE_DAILY_RETURN_DAYS === 7);
check('never returned: open', forgeDailyReturn({}, TODAY).ok);
check('returned today: closed, and opens 7 days later', !forgeDailyReturn({ forgeDailyReturnedAt: TODAY }, TODAY).ok && forgeDailyReturn({ forgeDailyReturnedAt: TODAY }, TODAY).opensOn === offset(7));
check('six days later: still closed', !forgeDailyReturn({ forgeDailyReturnedAt: offset(-6) }, TODAY).ok && forgeDailyReturn({ forgeDailyReturnedAt: offset(-6) }, TODAY).opensOn === offset(1));
check('seven days later: open', forgeDailyReturn({ forgeDailyReturnedAt: offset(-7) }, TODAY).ok);
check('a return dated in the future (a clock moved back) does not lock anyone out', forgeDailyReturn({ forgeDailyReturnedAt: offset(3) }, TODAY).ok);
{
  // Why a week: restarting Forge Daily re-arms its streak ladder (3, 7, 14…).
  // At most one restart a week earns no more than staying put would.
  const ladder = dayRules(FD.meta).streakLadder;
  const firstWeek = ladder.filter(s => s.days <= 7).reduce((a, s) => a + s.xp, 0);
  const twoWeeksStaying = ladder.filter(s => s.days <= 14).reduce((a, s) => a + s.xp, 0);
  check('restarting once a week earns no more from the streak ladder than staying for two weeks',
    firstWeek * 2 <= twoWeeksStaying, `${firstWeek * 2} vs ${twoWeeksStaying}`);
}

// ── 4. Today's record going into Everyday ───────────────────────────────────
console.log('\n── 4. Today\'s record');
const ALL = Object.fromEntries(FD.tasks.map(t => [t.id, true]));
const fdStart = offset(-4);
const fdDays = {
  1: { date: offset(-4), dayNumber: 1, tasks: { ...ALL } },
  2: { date: offset(-3), dayNumber: 2, tasks: { ...ALL } },
  5: { date: TODAY, dayNumber: 5, tasks: { ...ALL }, mood: 4, energy: 3, stress: 2, notes: 'A good morning.' },
};
const carried = todayForEveryday(fdDays, 5, TODAY);
check('today\'s record becomes Everyday\'s Day 1, whole: habits and Daily Log', carried && Object.keys(carried).join() === '1'
  && carried[1].dayNumber === 1 && carried[1].date === TODAY && carried[1].mood === 4 && carried[1].notes === 'A good morning.' && carried[1].tasks.fd_read === true);
check('nothing to carry when today has no record', todayForEveryday({ 1: fdDays[1] }, 5, TODAY) === null && todayForEveryday(null, 5, TODAY) === null && todayForEveryday(fdDays, null, TODAY) === null);
check('the copy is a copy: the Forge Daily record it came from is untouched', fdDays[5].dayNumber === 5 && carried[1] !== fdDays[5]);
{
  const fd = segmentXP({ meta: FD.meta, tasks: FD.tasks, start: fdStart, days: fdDays });
  const ed = segmentXP({ meta: ED.meta, tasks: ED.tasks, start: TODAY, days: carried });
  check('Forge Daily keeps what today earned (its archive takes the whole period, today included)', fd.gained > 0);
  check('the same day in Everyday is worth nothing either way', ed.gained === 0 && ed.lost === 0 && ed.total === 0);
  const withoutToday = segmentXP({ meta: FD.meta, tasks: FD.tasks, start: fdStart, days: { 1: fdDays[1], 2: fdDays[2] } });
  check('so today is counted once, in Forge Daily, and never twice', fd.gained > withoutToday.gained && ed.gained === 0);
}
{
  // The other way, nothing is copied: a fresh Forge Daily starting today has
  // no day before today, so nothing is backdated.
  const back = missedDayDetail({ days: {}, tasks: FD.tasks, meta: FD.meta, challengeStart: TODAY, rawDay: 1, dayNum: 1, penaltiesEnabled: true, xpStartDay: 1 });
  check('a Forge Daily that starts today charges nothing for any day before it', back.missedDays === 0 && back.totalPenalty === 0);
}

// ── 5. Forge Daily and challenges, exactly as before ────────────────────────
console.log('\n── 5. Forge Daily unchanged');
{
  const fd = dayRules(FD.meta);
  check('Forge Daily still charges a fully missed day (60 XP on the current card)', fd.missedDay * fd.displayScale === 60 || fd.missedDay === 60, String(fd.missedDay));
  const missed = segmentXP({ meta: FD.meta, tasks: FD.tasks, start: offset(-3), days: {} });
  check('…and a Forge Daily stretch with nothing logged still costs XP with penalties on', missed.lost > 0);
  const off = segmentXP({ meta: FD.meta, tasks: FD.tasks, start: offset(-3), days: {}, penalties: false });
  check('…and nothing with penalties off, exactly as before', off.lost === 0);
  const ed = segmentXP({ meta: ED.meta, tasks: ED.tasks, start: offset(-3), days: {} });
  check('the same stretch in Everyday costs nothing, penalties on', ed.lost === 0 && ed.total === 0);
}

// ── 6. The words ────────────────────────────────────────────────────────────
console.log('\n── 6. What Forge says');
check('Everyday is described as no XP gained or lost, with rank and Lifetime XP staying put',
  /no XP gained or lost/.test(BASELINE_COPY.everydayWhat) && /rank and Lifetime XP stay where they are/.test(BASELINE_COPY.everydayWhat));
check('switching to Everyday says the XP earned in Forge Daily is kept, and today\'s log comes along',
  /XP you earned in Forge Daily is kept/.test(BASELINE_COPY.toEverydayBody) && /logged today comes with you/.test(BASELINE_COPY.toEverydayBody));
check('switching back says Forge Daily starts fresh and nothing before today is charged',
  /starts fresh today/.test(BASELINE_COPY.toForgeDailyBody(60)) && /Nothing before today is charged/.test(BASELINE_COPY.toForgeDailyBody(60)) && /60 XP/.test(BASELINE_COPY.toForgeDailyBody(60)));
check('the once-a-week rule is explained, with its reason', /once a week/.test(BASELINE_COPY.onceAWeek) && /streak bonuses/.test(BASELINE_COPY.onceAWeek));
check('a running support challenge is the stated reason Everyday waits', /Everyday opens once Cold Showers ends/.test(BASELINE_COPY.supportFirst('Cold Showers')));
check('the restore warning counts the days, and names Everyday', /3 days since it ended will count as missed/.test(BASELINE_COPY.restoreMissed(3, 180, true))
  && /180 XP/.test(BASELINE_COPY.restoreMissed(3, 180, true)) && /Everyday/.test(BASELINE_COPY.restoreMissed(3, 180, true))
  && !/XP/.test(BASELINE_COPY.restoreMissed(3, 180, false)) && /No days/.test(BASELINE_COPY.restoreMissed(0, 0, true)));
check('the Paths note keeps its approved sentence and adds the Everyday choice beside it',
  /Your Path never earns or costs XP\. Forge Daily is separate/.test(forgeDailyDisclosure(60)) && /Everyday keeps Today, the Daily Log and your Paths/.test(EVERYDAY_OFFER.body)
  && EVERYDAY_OFFER.keep === 'Keep Forge Daily' && EVERYDAY_OFFER.switch === 'Switch to Everyday');
check('Everyday\'s habits say nothing about XP: the Daily Log line drops "awards XP once"',
  EVERYDAY_TASKS.every(t => !/XP/.test(t.desc || '')) && /awards XP once/.test(FORGE_DAILY_TASKS.find(t => t.id === 'daily_log').desc));
check('nothing promises more than the engine does: no "earn" or "bonus" in what Everyday offers',
  ![BASELINE_COPY.everydayWhat, BASELINE_COPY.toEverydayBody, EVERYDAY_OFFER.body].some(s => /\bearn(s|ed)? (XP|more)|bonus/i.test(s.replace('XP you earned in Forge Daily', ''))));

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exit(1);
