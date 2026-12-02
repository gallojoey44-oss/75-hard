import { computeTotalXP, computeTodayXP, computeDayXP, requiredTasksForDay, earnedCredits, getTaskXP } from '../src/utils/gamification.js';
import { stampAttempt } from '../src/utils/xpAttempt.js';
import { dayRules } from '../src/data/xpEconomy.js';
import { FORGE_DAILY_META, FORGE_DAILY_TASKS, EVERYDAY_META, EVERYDAY_TASKS, getTemplateById } from '../src/data/challengeTemplates.js';
import { buildAttemptPayload } from '../src/data/challengeAttempt.js';
import { todayForEveryday } from '../src/utils/baselineChoice.js';
import { dayNumberForDate, getDateForDayNumber } from '../src/utils/dateUtils.js';
import { AWARD, habitCredit, creditedOn, hasCredits } from '../src/utils/xpCredit.js';
import { reconciledSegmentBreakdown } from '../src/utils/xpBreakdown.js';
import {
  segmentOfArchive, segmentOfLive, paidByDate, restamp, freshStamp, rowsPaidStamp, mergeStamps,
} from '../src/utils/sameDayGuard.js';

/**
 * The same-day XP guard.
 *
 * Switching between Forge Daily, Everyday and challenges on one calendar day
 * used to let the same habit be ticked and paid in two periods. The rule now:
 * switching cannot generate XP without a newly eligible completed activity.
 *
 * Each scenario below runs the transition the way AppContext runs it — the
 * same guard functions, the same engine — over a small simulated profile
 * (periods archived with their XP, a live period), and checks Lifetime XP:
 *
 *   1. The engine: a credited habit or award pays nothing; penalties,
 *      completion and an unsplit day are exactly as before.
 *   2. Forge Daily → Everyday → Forge Daily on one day.
 *   3. Forge Daily → a challenge on one day: shared habits once, new ones paid.
 *   4. A challenge → Start New → Forge Daily → the same challenge again.
 *   5. Finishing a challenge on its final day, landing on Forge Daily.
 *   6. Restoring an archive over days other periods paid, then backfilling.
 *   7. Moving a running challenge's start onto earlier, already-paid days.
 *   8. A support challenge ended and added back.
 *   9. Both profiles, and every existing record's XP left as it was.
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
const MT_TPL = getTemplateById('mental_training_phase');
const mtPayload = buildAttemptPayload({ template: MT_TPL, variant: 'standard' });
const MT = stampAttempt({ meta: { ...mtPayload.challenge }, tasks: mtPayload.tasks, template: MT_TPL });
const MB_TPL = getTemplateById('muscle_building_phase');
const mbPayload = buildAttemptPayload({ template: MB_TPL, variant: 'standard' });
const MB = stampAttempt({ meta: { ...mbPayload.challenge }, tasks: mbPayload.tasks, template: MB_TPL });

// ── A small simulated profile: archives with frozen XP, one live period ─────

function profileOf(live) {
  return {
    challengeStart: live.start, activeChallenge: live.meta, tasks: live.tasks,
    xpPenalties: live.penalties ?? true, xpStartDay: live.xpStartDay ?? 1, xpOffset: 0,
    xpEarnedElsewhere: live.stamp,
  };
}
function dayNumOf(live) {
  const raw = live.start <= TODAY ? dayNumberForDate(live.start, TODAY) : 0;
  return live.meta.durationDays ? Math.min(raw, live.meta.durationDays) : raw;
}
function completionOf(live) {
  return (n) => {
    const d = live.days[n];
    if (!d) return 0;
    const ts = requiredTasksForDay(live.tasks, live.meta, live.start, n);
    return ts.length ? Math.round(ts.filter(t => d.tasks?.[t.id]).length / ts.length * 100) : 0;
  };
}
function liveXP(live) {
  const n = dayNumOf(live);
  if (!n) return { gained: 0, lost: 0, rawTotal: 0 };
  return computeTotalXP({ p: live.days }, { p: profileOf(live) }, 'p', completionOf(live), n, n);
}
function todayXP(live) {
  const n = dayNumOf(live);
  return computeTodayXP({ p: live.days }, { p: profileOf(live) }, 'p', completionOf(live), n);
}
let nextId = 1;
function close(world) {
  const l = world.live;
  const xp = liveXP(l);
  return {
    id: `arch_${nextId++}`, challengeStart: l.start, challenge: l.meta, tasks: l.tasks, days: l.days,
    xpStartDay: l.xpStartDay ?? 1, endDayNum: dayNumOf(l),
    ...(hasCredits(l.stamp) ? { xpEarnedElsewhere: l.stamp } : {}),
    gained: xp.gained, lost: xp.lost,
  };
}
function periods(world, exceptId = null) {
  const list = world.archives.filter(a => a.id !== exceptId).map(segmentOfArchive).filter(Boolean);
  const live = segmentOfLive(profileOf(world.live), world.live.days, TODAY);
  if (live) list.push(live);
  return list;
}
/** Lifetime XP, gross: everything archived plus the live period. */
function lifetime(world) {
  const a = world.archives.reduce((s, e) => ({ g: s.g + e.gained, l: s.l + e.lost }), { g: 0, l: 0 });
  const x = liveXP(world.live);
  return { gained: a.g + x.gained, lost: a.l + x.lost, net: a.g - a.l + x.rawTotal };
}
/** startChallenge / enterBaseline / completeChallenge (no support): a fresh period today. */
function switchTo(world, att, { carryTodayFrom = false } = {}) {
  const stamp = freshStamp(periods(world), TODAY);
  const carried = carryTodayFrom ? todayForEveryday(world.live.days, dayNumOf(world.live), TODAY) : null;
  world.archives.push(close(world));
  world.live = { start: TODAY, meta: att.meta, tasks: att.tasks, days: carried || {}, stamp };
}
/** restoreArchive. */
function restore(world, id) {
  const R = world.archives.find(a => a.id === id);
  const raw = dayNumberForDate(R.challengeStart, TODAY);
  const stamp = restamp({
    start: R.challengeStart, meta: R.challenge, tasks: R.tasks, days: R.days,
    firstDay: R.xpStartDay ?? 1,
    lastDay: R.challenge.durationDays ? Math.min(raw, R.challenge.durationDays) : raw,
    stamp: R.xpEarnedElsewhere, others: periods(world, id),
  });
  const closing = close(world);
  world.archives = [...world.archives.filter(a => a.id !== id), closing];
  world.live = { start: R.challengeStart, meta: R.challenge, tasks: R.tasks, days: R.days, xpStartDay: R.xpStartDay, stamp };
}
/** setChallengeStart. */
function moveStart(world, newStart) {
  const l = world.live;
  const raw = newStart <= TODAY ? dayNumberForDate(newStart, TODAY) : 0;
  l.stamp = restamp({
    start: newStart, prevStart: l.start, meta: l.meta, tasks: l.tasks, days: l.days,
    firstDay: l.xpStartDay ?? 1, lastDay: l.meta.durationDays ? Math.min(raw, l.meta.durationDays) : raw,
    stamp: l.stamp, others: world.archives.map(segmentOfArchive),
  });
  l.start = newStart;
}
function tick(world, ids, dayNum = dayNumOf(world.live), extra = {}) {
  const l = world.live;
  const d = l.days[dayNum] || { date: getDateForDayNumber(l.start, dayNum), dayNumber: dayNum, tasks: {} };
  l.days[dayNum] = { ...d, ...extra, tasks: { ...d.tasks, ...Object.fromEntries(ids.map(id => [id, true])) } };
}
const ids = (tasks) => tasks.map(t => t.id);
const xpOf = (att, idList) => att.tasks.filter(t => idList.includes(t.id)).reduce((s, t) => s + getTaskXP(t, dayRules(att.meta)), 0);
const keyIds = (att, keys) => att.tasks.filter(t => keys.includes(habitCredit(t))).map(t => t.id);
const newWorld = (att, start = TODAY, days = {}) => ({ archives: [], live: { start, meta: att.meta, tasks: att.tasks, days, stamp: undefined } });

const fdRules = dayRules(FD.meta);
const mtRules = dayRules(MT.meta);

// ── 1. The engine ───────────────────────────────────────────────────────────
console.log('\n── 1. The engine');
{
  const rec = { tasks: Object.fromEntries(ids(FD.tasks).map(id => [id, true])), faithReflection: { completed: true }, bonusDone: { m1: 20 } };
  const plain = computeDayXP(rec, FD.tasks, 'p', 1, 1, true, 1, fdRules);
  const nul = computeDayXP(rec, FD.tasks, 'p', 1, 1, true, 1, fdRules, null);
  check('no credit at all: the day is priced exactly as before', plain.gained === nul.gained && plain.lost === nul.lost);
  const read = new Set(['h:reading']);
  const r = computeDayXP(rec, FD.tasks, 'p', 1, 1, true, 1, fdRules, read);
  check('a credited habit pays nothing; everything else still pays',
    r.gained === plain.gained - getTaskXP(FD.tasks.find(t => t.id === 'fd_read'), fdRules), `${plain.gained} → ${r.gained}`);
  const all = new Set(earnedCredits(rec, FD.tasks, fdRules));
  check('everything credited (habits, perfect day, faith, the mission): the day pays nothing',
    computeDayXP(rec, FD.tasks, 'p', 1, 1, true, 1, fdRules, all).gained === 0);
  check('earnedCredits lists each paid habit, the perfect day and the mission',
    FD.tasks.every(t => all.has(habitCredit(t))) && all.has(AWARD.perfectDay) && all.has('b:m1'));
  const past = { tasks: { fd_read: true } };
  const pen = computeDayXP(past, FD.tasks, 'p', 1, 3, true, 3, fdRules);
  const penC = computeDayXP(past, FD.tasks, 'p', 1, 3, true, 3, fdRules, new Set(['h:reading', 'h:movement']));
  check('penalties are untouched: a credited day still costs exactly what it cost', pen.lost === penC.lost && pen.lost > 0);
  check('an Everyday record earns no credit', earnedCredits(rec, ED.tasks, dayRules(ED.meta)).length === 0);
  check('creditedOn: nothing stamped → null (the common path costs nothing)', creditedOn(undefined, TODAY, 1) === null && creditedOn({}, TODAY, 1) === null);
  check('creditedOn reads the date of the day, not its number',
    creditedOn({ [offset(-1)]: ['h:reading'] }, offset(-3), 3)?.has('h:reading') && creditedOn({ [offset(-1)]: ['h:reading'] }, offset(-3), 2) === null);
}

// ── 2. Forge Daily → Everyday → Forge Daily ─────────────────────────────────
console.log('\n── 2. Forge Daily → Everyday → Forge Daily, one day');
{
  const w = newWorld(FD, offset(-4));
  for (let d = 1; d <= 4; d++) tick(w, ids(FD.tasks), d);
  tick(w, ['fd_read', 'fd_move', 'daily_log', 'fd_grat'], 5);              // today: four habits
  const start = lifetime(w);
  switchTo(w, ED, { carryTodayFrom: true });
  check('switching to Everyday moves no XP', lifetime(w).net === start.net);
  check('Everyday carries the stamp of what Forge Daily paid today',
    ['h:reading', 'h:movement', 'h:daily_log', 'h:gratitude'].every(k => w.live.stamp?.[TODAY]?.includes(k)));
  switchTo(w, FD);                                                           // back the same day
  check('back to Forge Daily: it starts today, nothing copied in', w.live.start === TODAY && Object.keys(w.live.days).length === 0);
  tick(w, ['fd_read', 'fd_move', 'daily_log', 'fd_grat'], 1);
  check('re-ticking today\'s habits in the new Forge Daily earns nothing', lifetime(w).net === start.net && todayXP(w.live).gained === 0,
    `${start.net} → ${lifetime(w).net}`);
  tick(w, ids(FD.tasks), 1);                                                 // the other four: new today
  const newly = xpOf(FD, ['fd_sleep', 'fd_mind', 'fd_pray', 'fd_water']) + fdRules.perfectDay;
  check('the four habits not yet done today are newly eligible and pay, with the first perfect day',
    lifetime(w).net === start.net + newly, `+${lifetime(w).net - start.net}, expected +${newly}`);
  check('Today shows the same figure the balance moved by', todayXP(w.live).gained === newly);
  // A second round trip the same day cannot pay any of it again.
  const after = lifetime(w).net;
  switchTo(w, ED, { carryTodayFrom: true });
  switchTo(w, FD);
  tick(w, ids(FD.tasks), 1);
  check('a second round trip pays nothing: everything today is already paid', lifetime(w).net === after);
}

// ── 3. Forge Daily → a challenge on one day ─────────────────────────────────
console.log('\n── 3. Forge Daily → a challenge, one day');
{
  const w = newWorld(FD, offset(-2));
  tick(w, ids(FD.tasks), 1); tick(w, ids(FD.tasks), 2);
  tick(w, ['fd_read', 'daily_log'], 3);                                      // today: reading and the log
  const start = lifetime(w).net;
  switchTo(w, MT);
  const shared = keyIds(MT, ['h:reading', 'h:daily_log']);
  tick(w, shared, 1);
  check('the challenge\'s reading and Daily Log, already paid in Forge Daily today, pay nothing', lifetime(w).net === start);
  const others = ids(MT.tasks).filter(id => !shared.includes(id));
  tick(w, others, 1);
  const expected = xpOf(MT, others) + mtRules.perfectDay;
  check('every other requirement of the challenge is new today and pays in full, with its perfect day',
    lifetime(w).net === start + expected, `+${lifetime(w).net - start}, expected +${expected}`);
  check('the challenge\'s Day 1 still counts every habit as done (completion and score untouched)',
    completionOf(w.live)(1) === 100);
  // Tomorrow is the challenge's alone: nothing is stamped past today.
  check('only today is stamped', Object.keys(w.live.stamp || {}).every(d => d === TODAY));
}

// ── 4. Challenge → Start New → Forge Daily → the same challenge again ───────
console.log('\n── 4. A challenge restarted the same day');
{
  const w = newWorld(MT, offset(-1));
  tick(w, ids(MT.tasks), 1);
  tick(w, ids(MT.tasks), 2, { bonusDone: { focus_bonus: 15 } });
  const start = lifetime(w).net;
  switchTo(w, FD);                                                           // Start New Challenge
  tick(w, ids(FD.tasks), 1);
  const fdNew = xpOf(FD, FD.tasks.filter(t => !MT.tasks.some(m => habitCredit(m) === habitCredit(t))).map(t => t.id));
  check('Forge Daily pays only the habits the challenge did not have (its perfect day was already paid today)',
    lifetime(w).net === start + fdNew, `+${lifetime(w).net - start}, expected +${fdNew}`);
  const mid = lifetime(w).net;
  switchTo(w, MT);                                                           // the same challenge again
  tick(w, ids(MT.tasks), 1, { bonusDone: { focus_bonus: 15 } });
  check('restarting the same challenge and re-ticking everything earns nothing — habits, perfect day, mission',
    lifetime(w).net === mid, `${mid} → ${lifetime(w).net}`);
}

// ── 5. Finishing on the final day ───────────────────────────────────────────
console.log('\n── 5. Finishing a challenge on its final day');
{
  const short = { meta: { ...MB.meta, durationDays: 3 }, tasks: MB.tasks };
  const w = newWorld(short, offset(-2));
  for (let d = 1; d <= 3; d++) tick(w, ids(MB.tasks), d);
  const start = lifetime(w).net;
  switchTo(w, FD);                                                           // Finish Challenge → Forge Daily
  const sharedFD = keyIds(FD, MB.tasks.map(habitCredit));
  tick(w, sharedFD, 1);
  check('the final day\'s sleep and Daily Log are not paid again in Forge Daily', lifetime(w).net === start);
  tick(w, ['fd_read'], 1);
  check('reading, new today, pays', lifetime(w).net === start + xpOf(FD, ['fd_read']));
}

// ── 6. Restoring an archive over days other periods paid ────────────────────
console.log('\n── 6. Restore');
{
  // A Mental Training attempt ran 3 days and was archived; Forge Daily ran
  // the 3 days since, today included. Then the attempt is restored.
  const w = newWorld(MT, offset(-5));
  for (let d = 1; d <= 3; d++) tick(w, ids(MT.tasks), d);
  const restoredId = `arch_${nextId}`;
  // Close the attempt on day 3 as AppContext did then: XP counted through day 3.
  const entry = {
    id: restoredId, challengeStart: w.live.start, challenge: MT.meta, tasks: MT.tasks, days: w.live.days,
    xpStartDay: 1, endDayNum: 3,
  };
  const archived = computeTotalXP({ p: entry.days }, { p: { challengeStart: entry.challengeStart, activeChallenge: MT.meta, tasks: MT.tasks, xpPenalties: true, xpStartDay: 1, xpOffset: 0 } },
    'p', completionOf(w.live), 3, 3);
  nextId++;
  w.archives.push({ ...entry, gained: archived.gained, lost: archived.lost });
  w.live = { start: offset(-2), meta: FD.meta, tasks: FD.tasks, days: {}, stamp: undefined };
  for (let d = 1; d <= 3; d++) tick(w, ['fd_read', 'fd_mind', 'daily_log'], d);
  const before = lifetime(w);
  restore(w, restoredId);
  const after = lifetime(w);
  check('restoring moves none of the XP its own records earned', after.gained === before.gained, `${before.gained} → ${after.gained}`);
  check('the restored attempt\'s gap days are stamped with what Forge Daily paid on them',
    [offset(-2), offset(-1), TODAY].every(d => ['h:reading', 'h:meditation', 'h:daily_log'].every(k => w.live.stamp?.[d]?.includes(k))));
  const g0 = lifetime(w).gained;
  tick(w, keyIds(MT, ['h:reading', 'h:meditation', 'h:daily_log']), 6);     // today, in the restored attempt
  tick(w, keyIds(MT, ['h:reading', 'h:meditation', 'h:daily_log']), 4);     // backfilling a gap day
  check('ticking today\'s reading, meditation and log again, or backfilling them on a gap day, earns nothing',
    lifetime(w).gained === g0, `${g0} → ${lifetime(w).gained}`);
  const gratitude = keyIds(MT, ['h:gratitude']);
  tick(w, gratitude, 4);
  check('a habit Forge Daily never paid on that day is newly eligible and pays when backfilled',
    lifetime(w).gained === g0 + xpOf(MT, gratitude));
  // The restored attempt's own day 1-3 records still pay exactly what they paid.
  const own = computeTotalXP({ p: w.live.days }, { p: profileOf(w.live) }, 'p', completionOf(w.live), 3, 3);
  check('its own days 1–3 pay exactly what its archive banked', own.gained === archived.gained, `${archived.gained} vs ${own.gained}`);
}

// ── 7. Moving a running challenge's start onto earlier days ─────────────────
console.log('\n── 7. A backdated start');
{
  // Forge Daily ran 5 days (reading and the log every day) and closed today
  // into Muscle Building; the person then says they really started 3 days ago.
  const w = newWorld(FD, offset(-4));
  for (let d = 1; d <= 5; d++) tick(w, ['fd_read', 'daily_log', 'fd_sleep'], d);
  switchTo(w, MB);
  tick(w, ids(MB.tasks), 1);
  const before = lifetime(w);
  moveStart(w, offset(-3));
  const at = lifetime(w);
  check('moving the start changes no gain on any existing record', at.gained === before.gained, `${before.gained} → ${at.gained}`);
  check('the newly covered days are stamped with what Forge Daily paid on them',
    [offset(-3), offset(-2), offset(-1)].every(d => ['h:sleep_target', 'h:daily_log'].every(k => w.live.stamp?.[d]?.includes(k))));
  const g0 = lifetime(w).gained;
  for (let d = 2; d <= 3; d++) tick(w, keyIds(MB, ['h:sleep_target', 'h:daily_log']), d);
  check('backfilling sleep and the log on days Forge Daily already paid them earns nothing', lifetime(w).gained === g0);
  const fresh = ids(MB.tasks).filter(id => !keyIds(MB, ['h:sleep_target', 'h:daily_log']).includes(id));
  tick(w, fresh, 2);
  check('backfilling the challenge\'s own new requirements pays', lifetime(w).gained > g0);
  // Moving it again, or back, never changes what any record earns.
  const g1 = lifetime(w).gained;
  moveStart(w, offset(-2));
  check('a second move: no gain changes', lifetime(w).gained === g1, `${g1} → ${lifetime(w).gained}`);
  moveStart(w, offset(-3));
  check('and moving it back: still none', lifetime(w).gained === g1);
}

// ── 8. A support challenge ended and added back ─────────────────────────────
console.log('\n── 8. A support challenge');
{
  const SUP = { id: 'sup_cold', name: 'Cold shower', xp: 30, habitKey: 'cold_exposure', challenges: ['support'], source: 'template' };
  const w = newWorld({ meta: MT.meta, tasks: [...MT.tasks, SUP] }, offset(-2));
  for (let d = 1; d <= 3; d++) tick(w, [...ids(MT.tasks), 'sup_cold'], d);
  const start = lifetime(w);
  // endSupportChallenge: its rows' XP moves to the support archive; the rows are stamped.
  const l = w.live;
  const beforeXP = liveXP(l);
  const nextTasks = MT.tasks;
  const afterXP = liveXP({ ...l, tasks: nextTasks });
  w.archives.push({ id: 'arch_sup', challengeStart: l.start, challenge: { name: 'Cold' }, tasks: [SUP], days: {}, endDayNum: 0,
    gained: beforeXP.gained - afterXP.gained, lost: beforeXP.lost - afterXP.lost });
  l.stamp = mergeStamps(l.stamp, rowsPaidStamp({ start: l.start, meta: l.meta, rows: [SUP], days: l.days, firstDay: 1, lastDay: 3 }));
  l.tasks = nextTasks;
  check('ending the support moves no XP', lifetime(w).gained === start.gained && lifetime(w).net === start.net);
  // Added back the same day: its old ticks are still in the day records.
  l.tasks = [...MT.tasks, SUP];
  check('adding the same support back cannot pay its already-banked days again', lifetime(w).gained === start.gained,
    `${start.gained} → ${lifetime(w).gained}`);
  check('its rows are stamped on every day they paid', [offset(-2), offset(-1), TODAY].every(d => l.stamp?.[d]?.includes('h:cold_exposure')));
  check('the primary\'s own habits are not stamped by the support ending',
    !Object.values(l.stamp || {}).some(list => list.some(k => MT.tasks.some(t => habitCredit(t) === k))));
}

// ── 9. Both profiles; nothing existing changes ──────────────────────────────
console.log('\n── 9. Both profiles, and what already exists');
{
  const days = {};
  for (let d = 1; d <= 6; d++) days[d] = { tasks: Object.fromEntries(ids(FD.tasks).slice(0, d).map(id => [id, true])) };
  const p = { challengeStart: offset(-5), activeChallenge: FD.meta, tasks: FD.tasks, xpPenalties: true, xpStartDay: 1, xpOffset: 0 };
  const stamped = { ...p, xpEarnedElsewhere: { [TODAY]: ['h:reading'] } };
  const both = { me: stamped, girlfriend: p };
  const comp = () => 0;
  const a = computeTotalXP({ girlfriend: days }, both, 'girlfriend', comp, 6, 6);
  const b = computeTotalXP({ girlfriend: days }, { girlfriend: p }, 'girlfriend', comp, 6, 6);
  check('a stamp on one profile never touches the other', a.gained === b.gained && a.lost === b.lost);
  check('a profile no switch ever split carries no stamp, and is priced exactly as before',
    computeTotalXP({ me: days }, { me: p }, 'me', comp, 6, 6).rawTotal === computeTotalXP({ me: days }, { me: { ...p, xpEarnedElsewhere: undefined } }, 'me', comp, 6, 6).rawTotal);

  // Property: restamp never changes what an existing record pays, for any
  // records, any prior stamp and any other periods' payments.
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let ok = true, worst = '';
  for (let trial = 0; trial < 300; trial++) {
    const start = offset(-Math.floor(rnd() * 8) - 1);
    const n = dayNumberForDate(start, TODAY);
    const att = rnd() < 0.5 ? FD : MT;
    const recs = {};
    for (let d = 1; d <= n; d++) if (rnd() < 0.8) recs[d] = { tasks: Object.fromEntries(ids(att.tasks).filter(() => rnd() < 0.6).map(id => [id, true])), ...(rnd() < 0.2 ? { faithReflection: { completed: true } } : {}) };
    const allKeys = [...FD.tasks, ...MT.tasks].map(habitCredit).concat([AWARD.perfectDay, AWARD.faith]);
    const pick = () => allKeys.filter(() => rnd() < 0.3);
    const prior = {};
    for (let d = 1; d <= n; d++) if (rnd() < 0.3) prior[getDateForDayNumber(start, d)] = pick();
    const otherDays = {};
    for (let d = 1; d <= n; d++) if (rnd() < 0.6) otherDays[d] = { tasks: Object.fromEntries(ids(FD.tasks).filter(() => rnd() < 0.5).map(id => [id, true])) };
    const others = [{ start, meta: FD.meta, tasks: FD.tasks, days: otherDays, firstDay: 1, lastDay: n, stamp: undefined }];
    const live = { start, meta: att.meta, tasks: att.tasks, days: recs, stamp: tidy(prior) };
    const shift = Math.floor(rnd() * 3);
    const newStart = getDateForDayNumber(start, 1 - shift);
    const moved = restamp({ start: newStart, prevStart: start, meta: att.meta, tasks: att.tasks, days: recs,
      firstDay: 1, lastDay: dayNumberForDate(newStart, TODAY), stamp: live.stamp, others });
    // Per record: what it paid at its old date equals what it pays at its new one.
    for (let d = 1; d <= n; d++) {
      if (!recs[d]) continue;
      const ts = requiredTasksForDay(att.tasks, att.meta, start, d);
      const r = dayRules(att.meta);
      const old = computeDayXP(recs[d], ts, 'p', d, d, false, d, r, creditedOn(live.stamp, start, d)).gained;
      const now = computeDayXP(recs[d], ts, 'p', d, d, false, d, r, creditedOn(moved, newStart, d)).gained;
      if (old !== now) { ok = false; worst = `trial ${trial} day ${d}: ${old} → ${now}`; }
    }
    if (!ok) break;
  }
  check('property: over 300 random histories, a restamp (with or without a moved start) never changes what any existing record pays', ok, worst);

  // Idempotent: stamping again changes nothing.
  const days2 = { 1: { tasks: { fd_read: true } } };
  const others = [{ start: TODAY, meta: MT.meta, tasks: MT.tasks, days: { 1: { tasks: Object.fromEntries(ids(MT.tasks).map(id => [id, true])) } }, firstDay: 1, lastDay: 1 }];
  const s1 = restamp({ start: TODAY, meta: FD.meta, tasks: FD.tasks, days: days2, firstDay: 1, lastDay: 1, stamp: undefined, others });
  const s2 = restamp({ start: TODAY, meta: FD.meta, tasks: FD.tasks, days: days2, firstDay: 1, lastDay: 1, stamp: s1, others });
  check('a stamp worked out twice is the same stamp', JSON.stringify(s1) === JSON.stringify(s2));
  check('paidByDate reads only the dates asked for', paidByDate(others, new Set([offset(-1)])).size === 0 && paidByDate(others, new Set([TODAY])).get(TODAY).has('h:reading'));
  check('freshStamp with nothing paid today is empty (no field written)', freshStamp([], TODAY) === undefined);
}

// ── 10. The XP breakdown agrees with the balance on a split day ─────────────
console.log('\n── 10. The breakdown');
{
  const w = newWorld(FD, offset(-2));
  tick(w, ids(FD.tasks), 1); tick(w, ids(FD.tasks), 2); tick(w, ['fd_read', 'daily_log'], 3);
  switchTo(w, MT);
  tick(w, ids(MT.tasks), 1);
  const l = w.live;
  const parts = reconciledSegmentBreakdown({
    days: l.days, tasks: l.tasks, meta: l.meta, challengeStart: l.start, dayNum: 1, rawDay: 1,
    penaltiesEnabled: true, xpStartDay: 1, weeklySessions: [], comebackHistory: [],
    getDayCompletion: completionOf(l), earnedElsewhere: l.stamp,
  });
  const engine = liveXP(l);
  check('the breakdown of a challenge started after Forge Daily the same day reconciles with the balance',
    parts.reconciles === true && parts.earned === engine.gained, `${parts.earned} vs ${engine.gained}`);
  check('…and its task XP leaves out the habits Forge Daily already paid today',
    parts.taskXP === xpOf(MT, ids(MT.tasks).filter(id => !keyIds(MT, ['h:reading', 'h:daily_log']).includes(id))));
}

function tidy(stamp) {
  const out = {};
  for (const [k, v] of Object.entries(stamp)) if (v.length) out[k] = [...new Set(v)].sort();
  return Object.keys(out).length ? out : undefined;
}

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exit(1);
