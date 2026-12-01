import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as C from '../src/data/paths/calmMind.js';
import { PATH_LIBRARY } from '../src/data/paths/index.js';
import {
  readPaths, pathState, beginPath, pausePath, resumePath, clearFocus, withPath, freshPathState,
  sessionRecord, addSession, updateSession, addToolUse, addMoment, removeMoment, setAbility,
  markAbilityAsked, markNoteSeen, recognizedAbilities, stageOf, lastActivity, practisedOn,
  welcomeBackDue, preferredPractice, preferredMinutes, settledPractice, shouldAskFeeling,
  abilityToAsk, maySuggest, markSuggested, daysBetween, firstSessionFor, planVerb,
} from '../src/utils/paths.js';
import { buildTimeline, cueAt, breathPhase } from '../src/utils/pathSession.js';

/**
 * Paths, Phase 1: Cultivate a Calm Mind.
 *
 *   1. The content is whole: every way, practice, tool, ability, note and
 *      first session is there and every reference between them resolves.
 *   2. The copy keeps the Path's promises: nothing promises a benefit, says
 *      "failed", "missed" or "streak broken", and XP is mentioned only to say
 *      there is none (and in the Forge Daily note).
 *   3. The state: profile-level, date-keyed, nothing lost on pause, focus or
 *      a Path started again.
 *   4. No count of sessions, minutes or weeks unlocks anything: stages come
 *      from abilities the person recognizes.
 *   5. When Forge asks: "How was that?" never twice in a row; an ability at
 *      most once a week and only with a reason; suggestions at most weekly and
 *      never with Keep it simple on.
 *   6. Sessions: Full, Light and Bells-only timelines, first-session scripts,
 *      the pacing orb.
 *   7. Paths cannot reach XP or habits: what the Path modules import, and
 *      which app actions its screens use.
 */

const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}
const T = '2026-12-01';
const day = (n) => { const d = new Date(Date.UTC(2026, 11, 1 + n)); return d.toISOString().slice(0, 10); };

// ── 1. Content ──────────────────────────────────────────────────────────────
console.log('\n── 1. Content');
check('five ways to practice', C.WAYS.length === 5 && ['sitting', 'moving', 'outside', 'everyday', 'prayer'].every(id => C.getWay(id)));
check('seven session practices', C.PRACTICES.length === 7);
check('six everyday tools', C.TOOLS.length === 6);
check('ten abilities: two Discover, three Establish, three Deepen, two Embrace',
  C.ABILITIES.length === 10 && ['discover', 'establish', 'deepen', 'embrace'].map(s => C.ABILITIES.filter(a => a.stage === s).length).join() === '2,3,3,2');
check('eleven Understanding notes', C.NOTES.length === 11);
check('four stages, in order', C.STAGES.map(s => s.id).join() === 'discover,establish,deepen,embrace');
check('every way with sessions has a first session that exists',
  C.WAYS.filter(w => w.first).every(w => C.getFirstSession(w.first)?.way === w.id));
check('every way lists only real practices', C.WAYS.every(w => w.practices.every(id => C.getPractice(id))));
check('every practice belongs to a way that lists it', C.PRACTICES.every(p => p.ways.every(w => C.getWay(w)?.practices.includes(p.id))));
check('every practice has steps, variations, a refinement, lengths and a default length among them',
  C.PRACTICES.every(p => p.steps.length >= 5 && p.variations.length >= 3 && p.deeper.length >= 1
    && p.minutes.length >= 2 && p.minutes.includes(p.defaultMinutes)));
check('every practice\'s return cue is one of its steps',
  C.PRACTICES.every(p => p.returnCue == null || (p.returnCue >= 0 && p.returnCue < p.steps.length)));
check('only Listening ends on its return rather than a closing step',
  C.PRACTICES.filter(p => p.returnCue === p.steps.length - 1).map(p => p.id).join() === 'listening');
check('every "why it can help" points at a note', C.PRACTICES.every(p => p.notes.every(id => C.getNote(id))));
check('every tool note points at a note', C.TOOLS.filter(t => t.note).every(t => C.getNote(t.note)));
check('every tool builds real abilities', C.TOOLS.every(t => t.builds.every(id => C.getAbility(id))));
check('every field practice builds real abilities', C.FIELD_PRACTICES.every(f => f.builds.every(id => C.getAbility(id))));
check('every first session starts at 0 and stays within its length',
  C.FIRST_SESSIONS.every(s => s.phases[0].at === 0 && s.phases.every(p => p.at < s.minutes * 60)));
check('First Breath follows its script: settle at 0, slow down with the orb at 1 min, rest at 3 min',
  (() => { const s = C.getFirstSession('first_breath'); return s.minutes === 6 && s.phases.map(p => p.at).join() === '0,60,180' && s.phases[1].orb?.in === 4 && s.phases[1].orb?.out === 6; })());
check('First Walk is done with the phone away', C.getFirstSession('first_walk').deviceFree && C.getFirstSession('first_walk').minutes === 10);
check('every "How was that?" answer has a reply, and its offer exists',
  C.FEELINGS.length === 6 && C.FEELINGS.every(f => f.reply && (!f.offer || C.OFFERS[f.offer])));
check('"Uncomfortable" points to "When practice doesn\'t feel good"', C.getFeeling('uncomfortable').note === 'not_good' && C.getNote('not_good'));
check('"This isn\'t working" has five answers, and "Life is heavy" carries the crisis line',
  C.STUCK.answers.length === 5 && C.STUCK.answers.find(a => a.id === 'heavy').crisis === true);
check('the crisis line names 988', /988/.test(C.CRISIS_LINE) && /988/.test(C.CALM_MIND.forYou));
check('the library lists Calm Mind as the one Path you can start',
  PATH_LIBRARY.filter(p => p.available).map(p => p.id).join() === 'calm_mind' && PATH_LIBRARY.length === 3);

// Faith
check('faith off: no prayer way, practice or reason', !C.visibleWays(false).some(w => w.faithOnly)
  && !C.visiblePractices(false).some(p => p.faithOnly) && !C.visibleReasons(false).some(r => r.faithOnly));
check('faith on: prayerful stillness, its practice and the reason appear', C.visibleWays(true).some(w => w.id === 'prayer')
  && C.visiblePractices(true).some(p => p.id === 'prayerful_stillness') && C.visibleReasons(true).some(r => r.id === 'faith'));
check('Prayerful Stillness keeps its one example verse (Psalm 46:10, KJV)', C.getPractice('prayerful_stillness').steps.some(s => /Psalm 46:10, KJV/.test(s)));

// Plan sentence
check('plan sentence', C.planSentence({ anchor: 'morning coffee', place: 'the kitchen table', verb: 'sit', minutes: 5 })
  === "After my morning coffee, at the kitchen table, I'll sit for 5 minutes.");
check('plan sentence without a place', C.planSentence({ anchor: 'lunch', place: '', verb: 'walk', minutes: 10 }) === "After my lunch, I'll walk for 10 minutes.");
check('plan verb follows the way', planVerb('sitting') === 'sit' && planVerb('moving') === 'stretch' && planVerb('outside') === 'walk');
check('the Forge Daily note quotes the rate it is given', C.forgeDailyDisclosure(60) ===
  "Your Path never earns or costs XP. Forge Daily is separate: it's running, and with XP Penalties on, a missed day there costs 60 XP.");
console.log(`NOTE  research sources verified: ${C.SOURCES_VERIFIED ? 'yes' : 'NO — check each claim against its abstract before this Path ships'}`);

// ── 2. Copy rules ───────────────────────────────────────────────────────────
console.log('\n── 2. Copy rules');
function strings(x, out = []) {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach(v => strings(v, out));
  else if (x && typeof x === 'object') Object.values(x).forEach(v => strings(v, out));
  return out;
}
const { forgeDailyDisclosure, ...content } = C;
const all = strings(content).join('\n');
const banned = [
  /reduces? anxiety/i, /cures? stress/i, /you'll sleep better/i, /works in one minute/i,
  /clinically proven/i, /science says/i, /you failed/i, /you missed/i, /streak broken/i, /guaranteed/i,
];
const hits = banned.filter(r => r.test(all)).map(String);
check('nothing promises a benefit or blames anyone', hits.length === 0, hits.join(', '));
const xpLines = strings(content).filter(s => /\bXP\b/.test(s));
check('XP is mentioned only to say there is none', xpLines.length === 1 && /No streaks, no XP, nothing to lose/.test(xpLines[0]), xpLines.join(' | '));
const streakLines = strings(content).filter(s => /streak/i.test(s));
check('streaks are mentioned only to say there are none', streakLines.length === 1 && /No streaks/.test(streakLines[0]));
check('no line counts sessions toward anything', !/\b\d+ sessions? (to|until|unlock)/i.test(all) && !/unlock/i.test(all));

// ── 3. State ────────────────────────────────────────────────────────────────
console.log('\n── 3. State');
const empty = readPaths({});
check('a profile without Paths reads as none in focus', empty.focus === null && pathState(empty) === null);
check('reading never mutates', (() => { const prof = { paths: { focus: 'calm_mind', calm_mind: { way: 'sitting' } } }; const before = JSON.stringify(prof); pathState(readPaths(prof)); return JSON.stringify(prof) === before; })());
let p = beginPath(empty, C.CALM_MIND_ID, 'sitting', T);
let s = pathState(p);
check('beginning a Path puts it in focus with a fresh state', p.focus === 'calm_mind' && s.way === 'sitting' && s.startedOn === T && s.sessions.length === 0);
p = withPath(p, 'calm_mind', st => addSession(st, sessionRecord({ practiceId: 'breath_focus', way: 'sitting', minutes: 6, seconds: 360, completed: true, first: true, today: T })));
p = pausePath(p, 'calm_mind', day(1));
check('pausing keeps everything', pathState(p).paused && pathState(p).sessions.length === 1 && pathState(p).firstSessionDone);
p = resumePath(p, 'calm_mind');
check('resuming returns it exactly', !pathState(p).paused && pathState(p).sessions.length === 1 && p.focus === 'calm_mind');
p = clearFocus(p);
check('stepping away clears focus and keeps the history', p.focus === null && pathState(p).sessions.length === 1);
p = beginPath(p, 'calm_mind', 'moving', day(2));
check('beginning again keeps everything and takes the new way', p.focus === 'calm_mind' && pathState(p).sessions.length === 1 && pathState(p).way === 'moving' && pathState(p).startedOn === T);

s = freshPathState('sitting', T);
const rec = sessionRecord({ practiceId: 'body_scan', minutes: 10, seconds: 612.4, completed: true, today: T });
s = addSession(s, rec);
check('a session records its date, practice, length and the seconds actually run', s.sessions[0].date === T && s.sessions[0].seconds === 612 && s.sessions[0].minutes === 10);
s = updateSession(s, rec.id, { liked: true, feeling: 'calmer', xp: 500 });
check('feedback updates the session, and nothing else can be written through it', s.sessions[0].liked && s.sessions[0].feeling === 'calmer' && !('xp' in s.sessions[0]));
s = addToolUse(s, 'pause', day(3));
check('a tool use is recorded by date', s.tools.length === 1 && s.tools[0].toolId === 'pause' && lastActivity(s) === day(3) && practisedOn(s, day(3)));
s = addMoment(s, '   ', 'pause', T);
check('an empty moment saves nothing', s.moments.length === 0);
s = addMoment(s, 'x'.repeat(400), 'pause', T);
check('a moment is trimmed to 280 characters', s.moments.length === 1 && s.moments[0].text.length === 280);
s = removeMoment(s, s.moments[0].id);
check('a moment can be deleted', s.moments.length === 0);
s = setAbility(s, 'not_an_ability', 'yes', T);
check('only real abilities can be recognized', Object.keys(s.abilities).length === 0);
s = setAbility(s, 'settle', 'maybe', T);
check('only Yes or Not yet', Object.keys(s.abilities).length === 0);
s = markNoteSeen(s, 'wander', T);
s = markNoteSeen(s, 'wander', day(5));
check('a note keeps the date it was first read', s.notesSeen.wander === T);
check('day arithmetic across a month', daysBetween('2026-11-28', '2026-12-12') === 14 && daysBetween('2027-03-27', '2027-03-29') === 2);

// ── 4. Stages ───────────────────────────────────────────────────────────────
console.log('\n── 4. Stages');
let st = freshPathState('sitting', T);
for (let i = 0; i < 200; i++) st = addSession(st, sessionRecord({ practiceId: 'breath_focus', minutes: 20, seconds: 1200, completed: true, today: day(i) }));
check('200 sessions and 4,000 minutes alone change nothing: still Discover', stageOf(st).id === 'discover');
const ids = C.ABILITIES.map(a => a.id);
const withN = (n) => ids.slice(0, n).reduce((acc, id) => setAbility(acc, id, 'yes', T), freshPathState('sitting', T));
check('stages follow recognized abilities: 0–1 Discover, 2 Establish, 5 Deepen, 8 Embrace',
  [0, 1, 2, 4, 5, 7, 8, 10].map(n => stageOf(withN(n)).id).join() === 'discover,discover,establish,establish,deepen,deepen,embrace,embrace');
check('the order is loose: the two Embrace abilities alone make Establish', stageOf(setAbility(setAbility(freshPathState(null, T), 'choose_help', 'yes', T), 'on_your_own', 'yes', T)).id === 'establish');
check('"Not yet" counts for nothing and costs nothing', stageOf(ids.reduce((acc, id) => setAbility(acc, id, 'not_yet', T), withN(2))).id === 'discover'
  && recognizedAbilities(ids.reduce((acc, id) => setAbility(acc, id, 'not_yet', T), withN(2))).length === 0);
check('choosing your own practice is Embrace', stageOf({ ...freshPathState(null, T), ownPractice: true }).id === 'embrace');

// ── 5. When Forge asks ──────────────────────────────────────────────────────
console.log('\n── 5. When Forge asks');
let q = freshPathState('sitting', T);
const plan = [];
for (let i = 0; i < 12; i++) {
  q = addSession(q, sessionRecord({ practiceId: 'breath_focus', minutes: 5, seconds: 300, completed: true, first: i === 0, today: day(i) }));
  const ask = shouldAskFeeling(q);
  plan.push(ask ? 1 : 0);
  if (ask) q = updateSession(q, q.sessions.at(-1).id, { asked: true });
}
check('"How was that?" after the first session, then every few, never twice in a row', plan[0] === 1 && !plan.some((v, i) => v && plan[i - 1]) && plan.reduce((a, b) => a + b, 0) <= 5 && plan.reduce((a, b) => a + b, 0) >= 3, plan.join(''));

let a = freshPathState('sitting', T);
check('a tool with a reason prompts its ability', abilityToAsk(a, 'tool:pause', T) === 'pause' && abilityToAsk(a, 'tool:name_it', T) === 'name_feeling');
check('no reason, no question', abilityToAsk(a, 'session:nothing', T) === null);
a = markAbilityAsked(a, 'pause', T);
check('at most one ability question a week', abilityToAsk(a, 'tool:check_in', day(6)) === null && abilityToAsk(a, 'tool:check_in', day(7)) === 'notice_early');
check('an ability answered "Not yet" can come up again after a fortnight, not before', abilityToAsk(a, 'tool:pause', day(10)) === null && abilityToAsk(a, 'tool:pause', day(14)) === 'pause');
a = setAbility(a, 'settle', 'yes', T);
check('a recognized ability is never asked again', abilityToAsk(a, 'tool:settling_breath', day(60)) === null);
let c = freshPathState('sitting', T);
c = addSession(c, { ...sessionRecord({ practiceId: 'breath_focus', minutes: 5, today: T }), feeling: 'calmer' });
check('"often calmer" needs more than one session', abilityToAsk(c, 'session:calmer', T) === null);
c = addSession(c, { ...sessionRecord({ practiceId: 'breath_focus', minutes: 5, today: T }), feeling: 'calmer' });
check('…two calmer sessions out of the last five is a reason', abilityToAsk(c, 'session:calmer', T) === 'settle');

let sg = freshPathState('sitting', T);
check('a suggestion is allowed with a reason', maySuggest(sg, T));
sg = markSuggested(sg, T);
check('at most one suggestion a week', !maySuggest(sg, day(6)) && maySuggest(sg, day(7)));
check('Keep it simple stops every suggestion', !maySuggest({ ...freshPathState('sitting', T), keepSimple: true }, day(30)));

// Preference
let pr = freshPathState('moving', T);
check('with no sessions, the way\'s first practice leads', preferredPractice(pr).id === 'moving_stillness');
pr = addSession(pr, sessionRecord({ practiceId: 'walking', minutes: 10, today: T }));
pr = addSession(pr, sessionRecord({ practiceId: 'body_scan', minutes: 15, today: day(1) }));
pr = addSession(pr, sessionRecord({ practiceId: 'walking', minutes: 10, today: day(2) }));
check('the practice chosen most leads', preferredPractice(pr).id === 'walking');
pr = updateSession(pr, pr.sessions[1].id, { liked: true });
check('"I liked this" counts double, and ties go to the most recent', preferredPractice(pr).id === 'walking');
check('the length chosen most for that practice', preferredMinutes(pr, 'walking') === 10 && preferredMinutes(pr, 'listening') === 5);
check('"Make it lighter" wins until a different length is chosen', preferredMinutes({ ...pr, minutesOverride: 2 }, 'walking') === 2);
check('a plan\'s length when there are no picks', preferredMinutes({ ...freshPathState('sitting', T), plan: { minutes: 15 } }, 'breath_focus') === 15);
check('faith off never leads with Prayerful Stillness', preferredPractice(addSession(freshPathState('prayer', T), sessionRecord({ practiceId: 'prayerful_stillness', minutes: 5, today: T })), false).id !== 'prayerful_stillness');
let settled = freshPathState('sitting', T);
for (let i = 0; i < 4; i++) settled = addSession(settled, sessionRecord({ practiceId: 'breath_focus', minutes: 5, today: day(i) }));
check('four sessions is not yet "your practice"', settledPractice(settled) === null);
settled = addSession(settled, sessionRecord({ practiceId: 'listening', minutes: 5, today: day(5) }));
check('…four of the last five is', settledPractice(settled)?.id === 'breath_focus');
check('the line says so plainly', C.ownPracticeLine('Breath Focus') === 'Breath Focus has become your practice.');

// Welcome back
let wb = addToolUse(freshPathState('sitting', T), 'pause', T);
check('no welcome back after 13 days', !welcomeBackDue(wb, day(13)));
check('welcome back after 14', welcomeBackDue(wb, day(14)));
wb = { ...wb, welcomeBackSeenFor: lastActivity(wb) };
check('once per gap', !welcomeBackDue(wb, day(40)));
check('never while paused, never before any practice', !welcomeBackDue({ ...addToolUse(freshPathState('sitting', T), 'pause', T), paused: true }, day(40)) && !welcomeBackDue(freshPathState('sitting', T), day(40)));
check('first session by way', firstSessionFor('sitting').id === 'first_breath' && firstSessionFor('everyday') === null);

// ── 6. Sessions ─────────────────────────────────────────────────────────────
console.log('\n── 6. Sessions');
let tlOk = true; const tlBad = [];
for (const prac of C.PRACTICES) {
  for (const m of prac.minutes) {
    for (const g of ['full', 'light', 'bells']) {
      const tl = buildTimeline({ practiceId: prac.id, minutes: m, guidance: g });
      const total = m * 60;
      const sorted = tl.every((c, i) => i === 0 || c.at >= tl[i - 1].at);
      if (g === 'bells') { if (tl.length) { tlOk = false; tlBad.push(`${prac.id}/${m}/bells`); } continue; }
      const hasClose = prac.returnCue == null || prac.returnCue < prac.steps.length - 1;
      const startsAt0 = tl[0]?.at === 0 && tl[0].text === prac.steps[0];
      const ends = !hasClose || (tl.at(-1).text === prac.steps.at(-1) && tl.at(-1).at >= total * 0.75 - 1 && tl.at(-1).at < total);
      const within = tl.every(c => c.at < total);
      const noFlash = tl.every((c, i) => i === 0 || c.at - tl[i - 1].at >= 15 || c.text === tl[i - 1].text);
      const light = g !== 'light' || tl.length === (hasClose ? 3 : 2);
      let gapOk = true;
      if (g === 'full' && prac.returnCue != null && total >= 600) {
        for (let i = 1; i < tl.length; i++) if (tl[i].at - tl[i - 1].at > 140) gapOk = false;
      }
      if (!(sorted && startsAt0 && ends && within && noFlash && light && gapOk)) { tlOk = false; tlBad.push(`${prac.id}/${m}/${g}`); }
    }
  }
}
check('every practice, length and level: in order, opening at 0, closing in the last quarter, no cue shown for only a moment; Light is three cues (two without a close); Bells has none', tlOk, tlBad.slice(0, 4).join(','));
check('Full guidance on a long session cues every minute or so', (() => {
  const tl = buildTimeline({ practiceId: 'breath_focus', minutes: 20, guidance: 'full' });
  return tl.length >= 12;
})());
const fb = buildTimeline({ firstSession: C.getFirstSession('first_breath'), minutes: 6 });
check('a first session follows its script', fb.map(c => c.at).join() === '0,60,180' && fb[1].orb && cueAt(fb, 59).label === 'Settle' && cueAt(fb, 60).label === 'Slow down' && cueAt(fb, 300).label === 'Rest');
check('the orb breathes in for four and out for six', breathPhase(0).phase === 'in' && breathPhase(2).phase === 'in' && breathPhase(4.5).phase === 'out' && breathPhase(9.9).phase === 'out' && breathPhase(10).phase === 'in');
check('…and the box pattern holds', breathPhase(5, { in: 4, holdIn: 4, out: 4, holdOut: 4 }).phase === 'hold' && breathPhase(9, { in: 4, holdIn: 4, out: 4, holdOut: 4 }).phase === 'out');

// ── 7. No reach into XP or habits ───────────────────────────────────────────
console.log('\n── 7. No reach into XP or habits');
const root = process.cwd();
const read = (f) => readFileSync(join(root, f), 'utf8');
const importsOf = (src) => [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1]);
const XP_MODULES = /gamification|xpEconomy|xpLedger|xpAttempt|xpDisplay|xpBreakdown|rank|missedDays/;
for (const f of ['src/utils/paths.js', 'src/utils/pathSession.js', 'src/data/paths/calmMind.js', 'src/data/paths/index.js']) {
  const bad = importsOf(read(f)).filter(m => XP_MODULES.test(m) || /AppContext/.test(m));
  check(`${f} imports nothing from XP, ranks or app state`, bad.length === 0, bad.join(','));
}
check('the content module imports nothing at all', importsOf(read('src/data/paths/calmMind.js')).length === 0);
const compDir = 'src/components/paths';
const comps = readdirSync(join(root, compDir)).filter(f => f.endsWith('.jsx'));
const ALLOWED_CONTEXT = new Set(['profile', 'updatePaths', 'getChallengeMeta', 'isForgeDaily']);
for (const f of comps) {
  const src = read(`${compDir}/${f}`);
  const used = [...src.matchAll(/const\s*\{([^}]*)\}\s*=\s*useApp\(\)/g)].flatMap(m => m[1].split(',').map(x => x.trim()).filter(Boolean));
  const extra = used.filter(u => !ALLOWED_CONTEXT.has(u));
  check(`${f} uses only the Path's own writer from app state`, extra.length === 0, extra.join(','));
  const xpImports = importsOf(src).filter(m => XP_MODULES.test(m));
  check(`${f} imports no XP module`, xpImports.length === 0, xpImports.join(','));
}
const rate = read('src/utils/forgeDailyRate.js');
check('the Forge Daily rate helper only reads', !/set[A-Z]\w*\(|saveLS|localStorage/.test(rate));

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log('Failed:\n' + failed.map(f => '  - ' + f.name).join('\n'));
  process.exit(1);
}
