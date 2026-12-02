import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as F from '../src/data/paths/framework.js';
import { PATHS, AVAILABLE_PATHS, LIBRARY_AREAS, getPathSpec } from '../src/data/paths/index.js';
import calmMind from '../src/data/paths/calmMind.js';
import recovery from '../src/data/paths/recovery.js';
import wisdom from '../src/data/paths/wisdom.js';
import strongBody from './fixtures/paths/strongBody.js';
import attention from './fixtures/paths/attention.js';
import character from './fixtures/paths/character.js';
import { validatePathSpec, stringsOf } from '../src/utils/pathSpec.js';
import { pathThemeStyle } from '../src/utils/pathTheme.js';
import {
  readPaths, pathState, beginPath, setFocus, pausePath, resumePath, clearFocus, withPath, freshPathState,
  startedPathIds, sessionRecord, addSession, updateSession, addToolUse, addMoment, removeMoment, addReflection,
  removeReflection, setAbility, markAbilityAsked, stageThresholds, stageOf, stageHistory,
  suggestedStage, stageOffer, moveStage, declineStageOffer,
  lastActivity, practisedOn, welcomeBackDue, preferredPractice, preferredMinutes, nextPassage,
  visiblePassages, visibleWays, visiblePractices, visibleReasons, shouldAskFeeling, abilityToAsk, maySuggest,
  markSuggested, milestones, isRhythmDay, weekdayOf, daysBetween, firstSessionFor, planVerb,
} from '../src/utils/paths.js';
import { buildTimeline, cueAt, endLine } from '../src/utils/pathSession.js';

/**
 * Paths of Growth: one framework, three Paths.
 *
 *   1. The framework: four stages, the areas of life, practice and tool
 *      kinds, the plan sentence, the shared copy. It names no Path.
 *   2. The library: three Paths, none default, featured or preselected,
 *      ordered by area of life.
 *   3. Every Path passes the format check, with its content whole and its
 *      status honest (draft content, sources and passages unverified).
 *   4. The format check catches broken Paths, and the copy rules.
 *   5. Future Paths fit: outlines of Strong Body (workouts), Focus and
 *      Character pass the same check; only workouts wait for a runner.
 *   6. One engine for every Path: state, focus, pausing, stepping away.
 *   7. No count unlocks anything: stages follow recognized abilities only.
 *   8. When Forge asks, with each Path's own reasons; suggestions weekly.
 *   9. Rhythm, passages, reflections and milestones.
 *  10. Guided timelines for every guided practice in every Path.
 *  11. Paths cannot reach XP, ranks, habits or app state.
 */

const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}
const T = '2026-12-01';
const day = (n) => new Date(Date.UTC(2026, 11, 1 + n)).toISOString().slice(0, 10);
const THREE = [calmMind, recovery, wisdom];

// ── 1. The framework ────────────────────────────────────────────────────────
console.log('\n── 1. The framework');
check('four stages, in order', F.STAGE_IDS.join() === 'discover,establish,deepen,embrace');
check('the areas cover body, rest, calm, focus, wisdom and character', F.AREAS.map(a => a.id).join() === 'body,rest,mind,attention,wisdom,character');
check('every runnable kind is a known kind', F.RUNNABLE_KINDS.every(k => F.PRACTICE_KINDS.includes(k)));
check('workouts are a known kind that waits for a runner', F.PRACTICE_KINDS.includes('workout') && !F.RUNNABLE_KINDS.includes('workout'));
check('plan sentence: timed', F.planSentence({ anchor: 'morning coffee', place: 'at the kitchen table', verb: 'sit', minutes: 5 }) === "After morning coffee, at the kitchen table, I'll sit for 5 minutes.");
check('plan sentence: a place typed without a preposition reads "at"', F.planSentence({ anchor: 'lunch', place: 'my desk', verb: 'read', minutes: 10 }) === "After lunch, at my desk, I'll read for 10 minutes.");
check('plan sentence: a place with its own preposition keeps it', F.planSentence({ anchor: 'dinner', place: 'in the bedroom', verb: 'wind down', minutes: 15 }) === "After dinner, in the bedroom, I'll wind down for 15 minutes.");
check('plan sentence: an untimed way has no minutes', F.planSentence({ anchor: 'dinner', place: 'at the kitchen table', verb: 'ask one good question', untimed: true }) === "After dinner, at the kitchen table, I'll ask one good question.");
check('plan sentence: one minute is singular', /1 minute\.$/.test(F.planSentence({ verb: 'pause', minutes: 1 })));
const sw = F.focusSwitchCopy(recovery, wisdom);
check('focus switch: the other Path keeps everything', /Wisdom keeps everything/.test(sw.body) && sw.confirm === 'Focus on Recovery' && sw.keep === 'Keep Wisdom as my focus');
check('the Forge Daily note says Paths never earn or cost XP, with the real rate', /never earns or costs XP/.test(F.forgeDailyDisclosure(1200)) && /1,200 XP/.test(F.forgeDailyDisclosure(1200)));
check("…and says plainly that practicing a Path doesn't log a Forge Daily day or tick a habit", /Practicing a Path doesn't log a day or tick a habit there\./.test(F.forgeDailyDisclosure(60)));
check('"This isn\'t working" offers another Path, keeping this one', F.STUCK.answers.find(a => a.id === 'else').reply(wisdom) === 'Explore another Path. Wisdom will be here, exactly as you left it.');
check('the crisis line names 988', /988/.test(F.CRISIS_LINE));
check('milestone words come from the Path', F.milestoneLabel({ kind: 'started' }, { spec: recovery }) === 'Started Recovery'
  && F.milestoneLabel({ kind: 'ability' }, { spec: wisdom, refName: 'Read slowly' }) === 'Read slowly');
check('no milestone is earned by repeating a practice: the framework has no "settled" milestone', !('settled' in F.MILESTONE_PROMPTS)
  && F.milestoneLabel({ kind: 'settled' }, { spec: wisdom, refName: 'Evening Review' }) === '' && !('ownPracticeLine' in F));
const fwCode = readFileSync(join(process.cwd(), 'src/data/paths/framework.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
check('the framework names no Path', !/calm_mind|calmMind|Calm Mind|The Art of Recovery|Pursuit of Wisdom/.test(fwCode));

// ── 2. The library ──────────────────────────────────────────────────────────
console.log('\n── 2. The library');
check('three Paths, all available', PATHS.length === 3 && AVAILABLE_PATHS.length === 3);
check('ordered by area of life, not preference: Rest, Calm, Wisdom', PATHS.map(p => p.id).join() === 'recovery,calm_mind,wisdom');
check('the library shows only areas that have a Path', LIBRARY_AREAS.map(a => a.id).join() === 'rest,mind,wisdom');
check('no Path is marked default, featured, recommended or a priority',
  PATHS.every(p => !['default', 'featured', 'recommended', 'priority'].some(k => k in p)));
check('getPathSpec finds each Path, and nothing else', getPathSpec('wisdom') === wisdom && getPathSpec('nope') === null);
check('every Path has its own colour', new Set(PATHS.map(p => p.accent)).size === 3 && PATHS.every(p => pathThemeStyle(p)['--pth-accent'] === p.accent));
check('outside a Path there is no Path colour', pathThemeStyle(null) === undefined);
check('a new profile has no Path in focus', readPaths({}).focus === null && readPaths({ paths: null }).focus === null);

// ── 3. Every Path fits the format ───────────────────────────────────────────
console.log('\n── 3. Every Path fits the format');
for (const s of THREE) {
  const problems = validatePathSpec(s);
  check(`${s.shortName}: passes the format check`, problems.length === 0, problems.slice(0, 3).join(' | '));
  check(`${s.shortName}: every practice can run in this build`, s.practices.every(p => F.RUNNABLE_KINDS.includes(p.kind)));
  check(`${s.shortName}: research sources are marked verified`, s.sourcesVerified === true);
  check(`${s.shortName}: every note that makes a research claim cites full references`,
    s.notes.filter(n => n.research !== false).every(n => n.sources.length >= 1 && n.sources.every(src => src.length >= 40)));
  check(`${s.shortName}: every note says how strong its evidence is`, s.notes.every(n => typeof n.evidence === 'string' && n.evidence.length > 5));
  check(`${s.shortName}: "Is this for you?" names a crisis line`, /988/.test(s.forYou));
  check(`${s.shortName}: abilities in all four stages, 2-3-3-2`, F.STAGE_IDS.map(st => s.abilities.filter(a => a.stage === st).length).join() === '2,3,3,2');
  check(`${s.shortName}: stages move at 2, 5 and 8 recognized`, stageThresholds(s).join() === '0,2,5,8');
}
const counts = (s) => [s.ways.length, s.practices.length, s.tools.length, s.abilities.length, s.notes.length, s.firstSessions.length].join('/');
check('Calm Mind: 5 ways, 7 practices, 6 tools, 10 abilities, 11 notes, 4 first sessions', counts(calmMind) === '5/7/6/10/11/4', counts(calmMind));
check('Recovery: 4 ways, 8 practices, 6 tools, 10 abilities, 11 notes, 3 first sessions', counts(recovery) === '4/8/6/10/11/3', counts(recovery));
check('Wisdom: 6 ways, 9 practices, 6 tools, 10 abilities, 9 notes, 5 first sessions', counts(wisdom) === '6/9/6/10/9/5', counts(wisdom));
{
  const night = recovery.tools.find(t => t.id === 'awake_at_night');
  check('Recovery: Awake at Night is learned by day, so the phone stays away at night',
    /^Best learned by day, so the phone can stay out of reach at night\./.test(night.how) && /^Leave the clock and the phone alone/.test(night.steps[0]));
}
check('content status: all three Paths approved (Recovery and Wisdom for the initial beta)',
  calmMind.contentStatus === 'approved' && recovery.contentStatus === 'approved' && wisdom.contentStatus === 'approved');
check('Recovery uses guided practices and activities', [...new Set(recovery.practices.map(p => p.kind))].sort().join() === 'activity,guided');
check('Wisdom uses reflections and activities', [...new Set(wisdom.practices.map(p => p.kind))].sort().join() === 'activity,reflection');
check('Wisdom: 21 passages, 4 of them faith passages', wisdom.passages.length === 21 && wisdom.passages.filter(p => p.faith).length === 4);
check('Wisdom: every passage is attributed, and either quoted from the public domain or retold in our words',
  wisdom.passages.every(p => p.author && p.work && (p.retold ? !p.translator && !p.publicDomain : p.publicDomain === true && p.year)));
check('Wisdom: passages are verified word for word, each quotation naming what it was checked against',
  wisdom.passagesVerified === true && wisdom.passages.filter(p => !p.retold).every(p => typeof p.checked === 'string' && p.checked.length > 10));
// Translators whose work is public domain in the US and wherever protection
// lasts 70 years after death: each died before 1956.
const PD_TRANSLATORS = { 'Elizabeth Carter': 1806, 'George Long': 1879, 'Benjamin Jowett': 1893, 'James Legge': 1897, 'Thomas Wentworth Higginson': 1911, 'W. F. Trotter': 1945 };
check('Wisdom: every quotation\'s translator died before 1956', wisdom.passages.filter(p => !p.retold && p.translator).every(p => PD_TRANSLATORS[p.translator] < 1956),
  wisdom.passages.filter(p => !p.retold && p.translator && !(PD_TRANSLATORS[p.translator] < 1956)).map(p => p.translator).join());
check('Wisdom: no Ross, Gummere or King James text; scripture is the American Standard Version',
  !wisdom.passages.some(p => /Ross|Gummere/.test(p.translator || '') || /King James/.test(p.work))
  && wisdom.passages.filter(p => p.faith).every(p => p.work === 'American Standard Version' && p.year === 1901));
{
  // Calm Mind's one verse: the words quoted are the ASV's, and every Path names
  // the ASV, never the King James Version, wherever Scripture appears.
  const prayer = calmMind.practices.find(p => p.id === 'prayerful_stillness');
  const stillness = calmMind.firstSessions.find(f => f.id === 'first_stillness');
  const verse = '"Be still, and know that I am God" (Psalm 46:10, ASV)';
  check('Calm Mind: Psalm 46:10 is cited from the ASV, in the practice and its first session',
    prayer.steps.some(s => s.includes(verse)) && stillness.phases.some(ph => ph.text.includes(verse)));
  check('no Path cites the King James Version anywhere', ![calmMind, recovery, wisdom].some(s => /\bKJV\b|King James/.test(JSON.stringify(s))));
}
check('Wisdom: three passages are retold in our words (Seneca and Aristotle), 18 are quotations',
  wisdom.passages.filter(p => p.retold).map(p => p.id).join() === 'seneca_time,aristotle_habit,aristotle_swallow');
check('Wisdom: the conversation way has no set length, and its plan says so',
  wisdom.ways.find(w => w.id === 'conversation').untimed === true
  && F.planSentence({ anchor: 'dinner', verb: planVerb(wisdom, 'conversation'), untimed: true }) === "After dinner, I'll ask one good question.");
check('faith content is hidden with faith off, in every Path that has it',
  !visibleWays(calmMind, false).some(w => w.faithOnly) && !visiblePractices(wisdom, false).some(p => p.faithOnly)
  && !visibleReasons(wisdom, false).some(r => r.faithOnly) && visibleWays(wisdom, true).some(w => w.id === 'faith'));
check('every plan place reads well after "After …,"', THREE.every(s => s.plan.places.every(p => F.PLACE_PREPOSITION.test(p))));

// ── 4. The format check catches problems ────────────────────────────────────
console.log('\n── 4. The format check catches problems');
const broken = (patch) => validatePathSpec({ ...wisdom, ...patch });
check('a missing promise is caught', broken({ promise: '' }).some(p => /missing promise/.test(p)));
check('an unknown area is caught', broken({ area: 'luck' }).some(p => /unknown area/.test(p)));
check('a way listing an unknown practice is caught', broken({ ways: [...wisdom.ways, { id: 'x', name: 'X', suits: 'x', tryLabel: 'x', verb: 'x', practices: ['ghost'], first: null }] }).some(p => /unknown practice "ghost"/.test(p)));
check('a workout in an available Path is caught', broken({ practices: wisdom.practices.map((p, i) => (i === 0 ? { ...p, kind: 'workout', blocks: [{ name: 'Squat', sets: 3, reps: 10 }] } : p)) }).some(p => /cannot run/.test(p)));
check('a promised benefit is caught', broken({ honest: "You'll sleep better within a week." }).some(p => /promises/.test(p)));
check('"makes you wiser" is caught', broken({ honest: 'Reading makes you wiser.' }).some(p => /promises/.test(p)));
check('XP mentioned other than "no XP" is caught', broken({ honest: 'Earn 50 XP a day.' }).some(p => /XP is mentioned/.test(p)));
check('streaks mentioned other than "no streaks" are caught', broken({ honest: 'Keep your streak alive.' }).some(p => /streaks are mentioned/.test(p)));
check('a Path marked default is caught', broken({ default: true }).some(p => /may not be marked "default"/.test(p)));
check('a passage not in the public domain is caught', broken({ passages: [{ ...wisdom.passages[0], id: 'new', publicDomain: false }] }).some(p => /public domain/.test(p)));
check('a retold passage that names a translator is caught', broken({ passages: [{ ...wisdom.passages.find(p => p.retold), id: 'new', translator: 'R. M. Gummere' }] }).some(p => /is retold, so it names no translator/.test(p)));
check('once passages are verified, a quotation must say what it was checked against', broken({ passages: [{ ...wisdom.passages[0], id: 'new', checked: undefined }] }).some(p => /checked against/.test(p)));
check('once sources are verified, a research note without a source is caught', broken({ notes: [...wisdom.notes, { id: 'x', title: 'X', body: 'Studies show it works.', evidence: 'strong.', sources: [] }] }).some(p => /cites no source/.test(p)));
check('…but a note marked as no research claim needs none', broken({ notes: [...wisdom.notes, { id: 'x', title: 'X', body: 'A tradition.', evidence: 'none.', sources: [], research: false }] }).length === 0);
check('a trigger to an unknown ability is caught', broken({ triggers: { ...wisdom.triggers, 'tool:zoom_out': 'ghost' } }).some(p => /unknown ability "ghost"/.test(p)));
check('an after-practice offer to an unknown practice is caught', broken({ feelings: [...wisdom.feelings, { id: 'odd', label: 'Odd', reply: 'Hm.', actions: [{ label: 'X', to: 'practice:ghost' }] }] }).some(p => /unknown practice "ghost"/.test(p)));
check('too few abilities is caught', broken({ abilities: wisdom.abilities.slice(0, 4) }).some(p => /at least six abilities/.test(p)));
check('a welcome back pointing nowhere is caught', broken({ welcomeBack: { main: 'Go', mainTo: 'tool:ghost' } }).some(p => /unknown tool "ghost"/.test(p)));
check('stringsOf finds nested copy', stringsOf({ a: ['x', { b: 'y' }] }).join() === 'x,y');

// ── 5. Future Paths fit the same format ─────────────────────────────────────
console.log('\n── 5. Future Paths fit');
const sbOutline = validatePathSpec(strongBody, { runnable: false });
check('Strong Body (workouts) passes as an outline', sbOutline.length === 0, sbOutline.slice(0, 3).join(' | '));
const sbRun = validatePathSpec(strongBody, { runnable: true });
check('…and the only thing keeping it unavailable is a workout runner', sbRun.length === 2 && sbRun.every(p => /"workout" practice, which this build cannot run/.test(p)), sbRun.join(' | '));
check('Focus passes, runnable today', validatePathSpec(attention).length === 0, validatePathSpec(attention).join(' | '));
check('Character passes, runnable today', validatePathSpec(character).length === 0, validatePathSpec(character).join(' | '));
for (const s of [strongBody, attention, character]) {
  let st = pathState(beginPath(readPaths({}), s.id, s.ways[0].id, T), s.id);
  st = addSession(st, sessionRecord({ practiceId: s.practices[0].id, kind: s.practices[0].kind, today: T, first: true }));
  // These outlines hold 2, 2, 1 and 1 abilities per stage, so Deepen begins at 4.
  for (const a of s.abilities.slice(0, 4)) st = setAbility(s, st, a.id, 'yes', T);
  const moved = moveStage(s, st, stageOffer(s, st)?.id, T);
  check(`the engine runs ${s.shortName} with no new code`, stageThresholds(s).join() === '0,2,4,5' && stageOffer(s, st)?.id === 'deepen' && stageOf(s, moved).id === 'deepen' && preferredPractice(s, st).id === s.practices[0].id && milestones(s, moved).some(m => m.kind === 'stage'));
}

// ── 6. One engine for every Path: state and focus ───────────────────────────
console.log('\n── 6. State and focus');
let P = readPaths({});
P = beginPath(P, 'wisdom', 'reading', T);
check('starting a Path puts it in focus', P.focus === 'wisdom' && pathState(P, 'wisdom').way === 'reading');
P = beginPath(P, 'recovery', 'evening', day(1), { focus: false });
check('starting a second Path can leave the focus where it was', P.focus === 'wisdom' && pathState(P, 'recovery').startedOn === day(1));
P = withPath(P, 'wisdom', s => addSession(s, sessionRecord({ practiceId: 'slow_reading', kind: 'reflection', minutes: 10, seconds: 600, completed: true, passageId: 'epictetus_control', today: T })));
P = setFocus(P, 'recovery');
check('switching focus keeps the other Path exactly as it was', P.focus === 'recovery' && pathState(P, 'wisdom').sessions.length === 1 && pathState(P, 'wisdom').passagesRead.epictetus_control === T);
check('a Path not started cannot be the focus', setFocus(P, 'calm_mind') === P);
P = pausePath(P, 'wisdom', day(2));
check('pausing keeps everything', pathState(P, 'wisdom').paused && pathState(P, 'wisdom').sessions.length === 1);
P = resumePath(P, 'wisdom');
check('resuming picks up where it was, and focuses it', !pathState(P, 'wisdom').paused && P.focus === 'wisdom');
P = clearFocus(P);
check('stepping away clears the focus and keeps every Path', P.focus === null && startedPathIds(P).join() === 'wisdom,recovery');
P = beginPath(P, 'wisdom', 'writing', day(5));
check('starting a Path again keeps its history', pathState(P, 'wisdom').sessions.length === 1 && pathState(P, 'wisdom').startedOn === T && pathState(P, 'wisdom').way === 'writing');
check('meta keys are never read as a Path', pathState(P, 'focus') === null && pathState(P, 'version') === null);
check('a damaged Path state reads safely', pathState({ wisdom: { sessions: 'x', abilities: [] } }, 'wisdom').sessions.length === 0);
const big = Array.from({ length: 700 }, (_, i) => sessionRecord({ practiceId: 'slow_reading', today: T, id: `s${i}` }));
check('sessions are capped, oldest dropped', big.reduce((s, r) => addSession(s, r), freshPathState('reading', T)).sessions.length === 500);
check('a session records what happened, kind included', (() => { const r = sessionRecord({ practiceId: 'question_walk', kind: 'activity', minutes: 15, seconds: 912.4, completed: true, offApp: false, today: T }); return r.kind === 'activity' && r.seconds === 912 && r.completed && !r.liked && r.feeling === null; })());

// ── 7. No count unlocks anything, and only the person moves a stage ─────────
console.log('\n── 7. Stages are the person\'s choice, never counts');
for (const s of THREE) {
  let st = freshPathState(s.ways[0].id, T);
  for (let i = 0; i < 200; i++) st = addSession(st, sessionRecord({ practiceId: s.practices[0].id, minutes: 20, seconds: 1200, completed: true, today: day(i % 60) }));
  check(`${s.shortName}: 200 sessions leave you in Discover, with nothing offered`, stageOf(s, st).id === 'discover' && stageOffer(s, st) === null);
  const ids = s.abilities.map(a => a.id);
  const rec = (n) => ids.slice(0, n).reduce((x, id) => setAbility(s, x, id, 'yes', T), freshPathState(null, T));
  check(`${s.shortName}: recognizing abilities never moves the stage by itself`, [1, 2, 5, 8, ids.length].every(n => stageOf(s, rec(n)).id === 'discover'));
  check(`${s.shortName}: 2, 5 and 8 abilities suggest Establish, Deepen and Embrace`, [1, 2, 5, 8].map(n => suggestedStage(s, rec(n)).id).join() === 'discover,establish,deepen,embrace');
  check(`${s.shortName}: …and Forge offers the move, only from there`, stageOffer(s, rec(1)) === null && stageOffer(s, rec(2))?.id === 'establish' && stageOffer(s, rec(5))?.id === 'deepen');
  check(`${s.shortName}: any abilities count, in any order`, suggestedStage(s, ids.slice(-2).reduce((x, id) => setAbility(s, x, id, 'yes', T), freshPathState(null, T))).id === 'establish');
  check(`${s.shortName}: choosing your own practice offers Embrace, and moves nothing`, stageOf(s, { ...freshPathState(null, T), ownPractice: true }).id === 'discover' && stageOffer(s, { ...freshPathState(null, T), ownPractice: true })?.id === 'embrace');
  check(`${s.shortName}: "Not yet" never suggests a stage`, suggestedStage(s, ids.reduce((x, id) => setAbility(s, x, id, 'not_yet', T), freshPathState(null, T))).id === 'discover');
}
{
  const two = ['find_reflection', 'read_slowly'].reduce((x, id) => setAbility(wisdom, x, id, 'yes', T), freshPathState(null, T));
  const moved = moveStage(wisdom, two, 'establish', day(3));
  check('moving is the person\'s act: the stage changes only through moveStage', stageOf(wisdom, two).id === 'discover' && stageOf(wisdom, moved).id === 'establish' && moved.stage.on === day(3));
  check('…and once moved, the offer is gone', stageOffer(wisdom, moved) === null);
  const declined = declineStageOffer(two, 'establish', day(3));
  check('"Not now" keeps the stage and holds the offer back', stageOf(wisdom, declined).id === 'discover' && stageOffer(wisdom, declined) === null);
  check('…even after another ability that points nowhere further', stageOffer(wisdom, setAbility(wisdom, declined, 'learn_from_days', 'yes', day(4))) === null);
  const five = ['learn_from_days', 'other_side', 'perspective'].reduce((x, id) => setAbility(wisdom, x, id, 'yes', day(5)), declined);
  check('…until the person\'s answers point further, when the further stage is offered', stageOffer(wisdom, five)?.id === 'deepen');
  check('a person may choose any stage, forward or back, without abilities', stageOf(wisdom, moveStage(wisdom, freshPathState(null, T), 'deepen', T)).id === 'deepen'
    && stageOf(wisdom, moveStage(wisdom, moved, 'discover', day(4))).id === 'discover');
  check('an unknown stage is refused', moveStage(wisdom, two, 'mastery', T) === two);
  const back = moveStage(wisdom, moved, 'discover', day(6));
  const hist = stageHistory(wisdom, back);
  check('the journey keeps each stage moved into, dated by the move, even after moving back', hist.length === 1 && hist[0].stageId === 'establish' && hist[0].on === day(3)
    && milestones(wisdom, back).some(m => m.key === 'stage:establish'));
  check('recognized abilities alone add no stage to the journey', stageHistory(wisdom, five).length === 0 && !milestones(wisdom, five).some(m => m.kind === 'stage'));
}
check('an ability from another Path is ignored', setAbility(wisdom, freshPathState(null, T), 'settle', 'yes', T).abilities.settle === undefined);

// ── 8. When Forge asks ──────────────────────────────────────────────────────
console.log('\n── 8. When Forge asks');
const withSessions = (n) => Array.from({ length: n }, (_, i) => sessionRecord({ practiceId: 'evening_review', today: day(i), id: `x${i}` })).reduce((s, r) => addSession(s, r), freshPathState('writing', T));
check('"How was that?" after the first practice', shouldAskFeeling(withSessions(1)));
let asked = updateSession(withSessions(2), 'x0', { asked: true });
check('…never twice in a row', !shouldAskFeeling(asked));
asked = addSession(addSession(asked, sessionRecord({ practiceId: 'evening_review', today: day(3) })), sessionRecord({ practiceId: 'evening_review', today: day(4) }));
check('…then every few practices', shouldAskFeeling(asked));
const base = freshPathState('reading', T);
check('Wisdom: Zoom Out asks about stepping back', abilityToAsk(wisdom, base, 'tool:zoom_out', T) === 'perspective');
check('Recovery: the Energy Check asks about noticing fatigue', abilityToAsk(recovery, base, 'tool:energy_check', T) === recovery.triggers['tool:energy_check'] && !!recovery.triggers['tool:energy_check']);
check('Calm Mind: Pause asks about pausing', abilityToAsk(calmMind, base, 'tool:pause', T) === 'pause');
check('a reason another Path declares means nothing here', abilityToAsk(wisdom, base, 'tool:pause', T) === null);
const askedOnce = markAbilityAsked(base, 'perspective', T);
check('at most one ability question a week', abilityToAsk(wisdom, askedOnce, 'tool:say_it_back', day(3)) === null && abilityToAsk(wisdom, askedOnce, 'tool:say_it_back', day(7)) === 'other_side');
check('"Not yet" can come up again after a fortnight', abilityToAsk(wisdom, askedOnce, 'tool:zoom_out', day(10)) === null && abilityToAsk(wisdom, askedOnce, 'tool:zoom_out', day(14)) === 'perspective');
check('a recognized ability is never asked again', abilityToAsk(wisdom, setAbility(wisdom, base, 'perspective', 'yes', T), 'tool:zoom_out', day(30)) === null);
const once = addSession(base, { ...sessionRecord({ practiceId: 'slow_reading', today: T }), feeling: 'clearer' });
const twice = addSession(once, { ...sessionRecord({ practiceId: 'slow_reading', today: T }), feeling: 'clearer' });
check('a feeling asks only after it comes up twice in five', abilityToAsk(wisdom, once, 'feeling:clearer', T) === null && abilityToAsk(wisdom, twice, 'feeling:clearer', T) === 'learn_from_days');
check('practicing on your own asks about independence, in every Path', abilityToAsk(wisdom, base, 'session:offApp', T) === 'wisdom_own' && abilityToAsk(calmMind, base, 'session:offApp', T) === 'on_your_own' && !!abilityToAsk(recovery, base, 'session:offApp', T));
check('suggestions at most weekly', maySuggest(base, T) && !maySuggest(markSuggested(base, T), day(6)) && maySuggest(markSuggested(base, T), day(7)));
check('…and never with Keep it simple or your own practice', !maySuggest({ ...base, keepSimple: true }, T) && !maySuggest({ ...base, ownPractice: true }, T));

// ── 9. Rhythm, passages, reflections, milestones ───────────────────────────
console.log('\n── 9. Rhythm, passages, reflections, milestones');
check('weekdays from dates', weekdayOf('2026-12-01') === 2 && weekdayOf('2026-12-06') === 0);
check('a rhythm day is one the person chose', isRhythmDay({ freq: 'few', days: [2, 4] }, '2026-12-01') && !isRhythmDay({ freq: 'few', days: [2, 4] }, '2026-12-02'));
check('no days chosen means no day is special', !isRhythmDay({ freq: 'most', days: [] }, T) && !isRhythmDay(null, T));
const read1 = addSession(freshPathState('reading', T), sessionRecord({ practiceId: 'slow_reading', kind: 'reflection', passageId: 'epictetus_control', today: T }));
check('the next passage skips ones already read', nextPassage(wisdom, read1, false).id === 'epictetus_notions');
const allRead = { ...read1, passagesRead: Object.fromEntries(visiblePassages(wisdom, false).map(p => [p.id, T])) };
check('…and starts again from the top when all are read', nextPassage(wisdom, allRead, false).id === 'epictetus_control');
check('faith passages appear only for faith reading, with faith on', visiblePassages(wisdom, false, true).length === 0 && visiblePassages(wisdom, true, true).every(p => p.faith) && !visiblePassages(wisdom, true).some(p => p.faith));
check('reading with faith starts with Proverbs', nextPassage(wisdom, freshPathState('faith', T), true, true).id === 'proverbs_4_7');
const R = addReflection(freshPathState(null, T), { key: 'session:s1', prompt: 'What line stayed with you, and why?', text: '  The first line.  ', today: T });
check('a reflection is kept in the person\'s words, trimmed', R.reflections[0].text === 'The first line.' && R.reflections[0].key === 'session:s1');
check('an empty reflection saves nothing', addReflection(R, { key: 'lookback', text: '   ', today: T }) === R);
check('a long reflection is capped at 1,200 characters', addReflection(R, { key: 'lookback', text: 'x'.repeat(2000), today: T }).reflections[1].text.length === 1200);
check('reflections can be deleted', removeReflection(R, R.reflections[0].id).reflections.length === 0);
check('moments are kept and deleted the same way', (() => { const m = addMoment(freshPathState(null, T), 'Paused before replying.', 'zoom_out', T); return m.moments.length === 1 && removeMoment(m, m.moments[0].id).moments.length === 0; })());
let J = beginPath(readPaths({}), 'wisdom', 'writing', day(0));
J = withPath(J, 'wisdom', s => addSession(s, sessionRecord({ practiceId: 'evening_review', today: day(0), first: true })));
J = withPath(J, 'wisdom', s => addToolUse(s, 'zoom_out', day(1)));
for (let i = 0; i < 6; i++) J = withPath(J, 'wisdom', s => addSession(s, sessionRecord({ practiceId: 'evening_review', today: day(2 + i) })));
J = withPath(J, 'wisdom', s => ['find_reflection', 'learn_from_days'].reduce((x, id) => setAbility(wisdom, x, id, 'yes', day(8)), s));
// The person takes the offered move to Establish the next day.
J = withPath(J, 'wisdom', s => moveStage(wisdom, s, 'establish', day(9)));
J = withPath(J, 'wisdom', s => addSession(s, sessionRecord({ practiceId: 'slow_reading', today: day(30) })));
const JW = pathState(J, 'wisdom');
const ms = milestones(wisdom, JW);
const kinds = ms.map(m => m.kind);
check('milestones: started, first, abilities, a stage, a return', ['started', 'first', 'ability', 'stage', 'returned'].every(k => kinds.includes(k)), kinds.join());
check('milestones are newest first, each with a stable key', ms[0].kind === 'returned' && ms.every(m => m.key) && new Set(ms.map(m => m.key)).size === ms.length);
check('seven sessions of the same practice earn no milestone of their own', !kinds.includes('settled') && kinds.filter(k => k === 'first').length === 1);
// Competence, enjoyment and independence, not repetition: forty days of the
// same practice, every day, add nothing to the journey beyond starting.
let REP = freshPathState('writing', day(0));
for (let i = 0; i < 40; i++) REP = addSession(REP, sessionRecord({ practiceId: 'evening_review', kind: 'reflection', minutes: 10, seconds: 600, completed: true, first: i === 0, today: day(i) }));
check('forty days of the same practice: still only "started" and "first", and Discover', milestones(wisdom, REP).map(m => m.kind).sort().join() === 'first,started' && stageOf(wisdom, REP).id === 'discover');
const ONE = setAbility(wisdom, freshPathState('writing', day(0)), 'learn_from_days', 'yes', day(0));
check('one ability recognized, with no practice at all, is on the journey', milestones(wisdom, ONE).some(m => m.kind === 'ability' && m.ref === 'learn_from_days'));
const OWN = { ...freshPathState('writing', day(0)), ownPractice: true, ownPracticeOn: day(1) };
check('choosing your own practice is a milestone with no sessions needed, and offers Embrace without moving there', stageOf(wisdom, OWN).id === 'discover' && stageOffer(wisdom, OWN)?.id === 'embrace' && milestones(wisdom, OWN).some(m => m.kind === 'own'));
check('welcome back after two weeks away, once', welcomeBackDue(JW, day(44)) && !welcomeBackDue({ ...JW, welcomeBackSeenFor: lastActivity(JW) }, day(44)) && !welcomeBackDue(JW, day(40)));
check('practised on a date: a session or a tool', practisedOn(JW, day(1)) && !practisedOn(JW, day(20)));
check('lighter for a while wins until another length is chosen', preferredMinutes(wisdom, { ...freshPathState(null, T), minutesOverride: 2 }, 'slow_reading') === 2);
check('the length offered is the one chosen most', preferredMinutes(wisdom, ['a', 'b', 'c'].reduce((s, id, i) => addSession(s, sessionRecord({ practiceId: 'slow_reading', minutes: i ? 15 : 5, today: T, id })), freshPathState(null, T)), 'slow_reading') === 15);
check('first experiences follow the way', firstSessionFor(wisdom, 'conversation').practiceId === 'good_question' && firstSessionFor(recovery, 'everyday') === null);
check('days between dates', daysBetween('2026-12-01', '2026-12-15') === 14);

// ── 10. Guided timelines, every Path ────────────────────────────────────────
console.log('\n── 10. Guided timelines');
for (const s of THREE) {
  for (const p of s.practices.filter(x => x.kind === 'guided')) {
    const ok = p.minutes.every(m => ['full', 'light', 'bells'].every(g => {
      const tl = buildTimeline({ practice: p, minutes: m, guidance: g });
      const sorted = tl.every((c, i) => i === 0 || c.at >= tl[i - 1].at);
      const inside = tl.every(c => c.at >= 0 && c.at < m * 60);
      return sorted && inside && (g === 'bells' ? tl.length === 0 : tl[0]?.at === 0);
    }));
    check(`${s.shortName} · ${p.name}: cues fit every length and guidance level`, ok);
  }
  for (const f of s.firstSessions) {
    const p = s.practices.find(x => x.id === f.practiceId);
    if (p.kind !== 'guided') continue;
    const tl = buildTimeline({ firstSession: f, practice: p, minutes: f.minutes });
    check(`${s.shortName} · ${f.name}: follows its own script`, tl.length === f.phases.length && cueAt(tl, 0).text === f.phases[0].text);
  }
}
check('a practice can close with its own line', endLine(recovery.practices.find(p => p.id === 'evening_scan')) === "Let sleep come when it's ready." && endLine(calmMind.practices[0]) === F.SESSION_END);

// ── 11. No reach into XP or habits ──────────────────────────────────────────
console.log('\n── 11. No reach into XP or habits');
const root = process.cwd();
const read = (f) => readFileSync(join(root, f), 'utf8');
const importsOf = (src) => [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1]);
const XP_MODULES = /gamification|xpEconomy|xpLedger|xpAttempt|xpDisplay|xpBreakdown|rank|missedDays/;
for (const f of ['src/utils/paths.js', 'src/utils/pathSession.js', 'src/utils/pathSpec.js', 'src/utils/pathTheme.js', 'src/data/paths/index.js']) {
  const bad = importsOf(read(f)).filter(m => XP_MODULES.test(m) || /AppContext/.test(m));
  check(`${f} imports nothing from XP, ranks or app state`, bad.length === 0, bad.join(','));
}
for (const f of ['framework', 'calmMind', 'recovery', 'wisdom']) {
  check(`the ${f} module imports nothing at all`, importsOf(read(`src/data/paths/${f}.js`)).length === 0);
}
check('the library imports only its own Path modules', importsOf(read('src/data/paths/index.js')).every(m => m.startsWith('./')));
const compDir = 'src/components/paths';
const comps = readdirSync(join(root, compDir)).filter(f => f.endsWith('.jsx'));
const ALLOWED_CONTEXT = new Set(['profile', 'updatePaths', 'getChallengeMeta', 'isForgeDaily']);
for (const f of comps) {
  const src = read(`${compDir}/${f}`);
  const used = [...src.matchAll(/const\s*\{([^}]*)\}\s*=\s*useApp\(\)/g)].flatMap(m => m[1].split(',').map(x => x.trim()).filter(Boolean));
  const extra = used.filter(u => !ALLOWED_CONTEXT.has(u));
  check(`${f} uses only the Paths writer from app state`, extra.length === 0, extra.join(','));
  const xpImports = importsOf(src).filter(m => XP_MODULES.test(m));
  check(`${f} imports no XP module`, xpImports.length === 0, xpImports.join(','));
  check(`${f} names no Path`, !/calm_mind|calmMind|CALM_MIND|'recovery'|'wisdom'/.test(src));
}
const rate = read('src/utils/forgeDailyRate.js');
check('the Forge Daily rate helper only reads', !/set[A-Z]\w*\(|saveLS|localStorage/.test(rate));

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log('Failed:\n' + failed.map(f => '  - ' + f.name).join('\n'));
  process.exit(1);
}
