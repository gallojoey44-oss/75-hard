import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as F from '../src/data/paths/framework.js';
import { PATHS, AVAILABLE_PATHS, LIBRARY_AREAS, getPathSpec } from '../src/data/paths/index.js';
import calmMind from '../src/data/paths/calmMind.js';
import recovery from '../src/data/paths/recovery.js';
import wisdom from '../src/data/paths/wisdom.js';
import { validatePathSpec, stringsOf, LIMITS } from '../src/utils/pathSpec.js';
import { pathThemeStyle } from '../src/utils/pathTheme.js';
import { SKILL_ICONS } from '../src/components/paths/skillIcons.js';
import {
  readPaths, pathState, startedPathIds, isRecognized, getSkill, recognitions, skillStatuses, recognizedAbove, canUndo,
  treeProgress, leadsTo, recognizeSkill, unrecognizeSkill, newlyOpen, pathNotes, deleteNote,
  visiblePassages, passageFor, passageSource,
} from '../src/utils/paths.js';

/**
 * Paths of Growth as skill trees, without a browser.
 *
 *   1. The framework: the tree's shape, the guide's sections, the shared copy.
 *   2. The library: three Paths, ordered by area, none preferred.
 *   3. Each Path: the format check, the shape, every 4.4.0 ability kept,
 *      four concise parts per skill, specific enjoyment guidance, mastery
 *      that never gates practice, verified sources and passages.
 *   4. The format check catches trees that aren't trees, and broken promises.
 *   5. A new Path needs content only.
 *   6. Progress: opening by recognition alone, focus, nothing else written.
 *   7. Progress from 4.4.0: kept, techniques under it counted, gaps never made.
 *   8. Notes from earlier versions: read-only, deleted one at a time.
 *   9. Passages: one at a time, faith only when on, nothing recorded.
 *  10. No reach into XP, habits or app state; no audio, no motion.
 */

const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}
const T = '2026-12-04';
const THREE = [calmMind, recovery, wisdom];
const clone = (x) => JSON.parse(JSON.stringify(x));

// ── 1. The framework ────────────────────────────────────────────────────────
console.log('\n── 1. The framework');
check('every tree has six tiers and three branches', F.TIERS === 6 && F.BRANCHES === 3);
check('skills are a root, techniques, abilities and mastery', Object.keys(F.SKILL_KINDS).join() === 'root,technique,ability,mastery');
check('the guide has five sections, in order', F.GUIDE_SECTIONS.map(s => s.id).join() === 'start,enjoy,better,progress,everyday');
check('every skill says what it means, how to develop it, how to enjoy it, and the signs of real progress',
  [F.SKILL_COPY.meaning, F.SKILL_COPY.develop, F.SKILL_COPY.enjoy, F.SKILL_COPY.progress].join(' | ') === 'What it means | How to develop it | Make it enjoyable | Signs of real progress');
check('marking is about real life, not a number of sessions', F.SKILL_COPY.mark === "That's me now" && /not after a number of sessions/.test(F.SKILL_COPY.markNote));
check('a skill not yet open can still be read and tried', /read and try it any time/.test(F.SKILL_COPY.opensNote));
check('the areas cover body, rest, calm, focus, wisdom and character', F.AREAS.map(a => a.id).join() === 'body,rest,mind,attention,wisdom,character');
check('the library promises no XP, no streaks and nothing to lose', /no XP, no streaks and nothing to lose/.test(F.LIBRARY.lead));
check('the Forge Daily note keeps its approved sentence, with the real rate', /never earns or costs XP/.test(F.forgeDailyDisclosure(1200)) && /1,200 XP/.test(F.forgeDailyDisclosure(1200))
  && /Practicing a Path doesn't log a day or tick a habit there\./.test(F.forgeDailyDisclosure(60)));
check('…and the Everyday offer beside it is unchanged', F.EVERYDAY_OFFER.keep === 'Keep Forge Daily' && F.EVERYDAY_OFFER.switch === 'Switch to Everyday'
  && F.EVERYDAY_OFFER.switchPoints.length === 3 && /once a week/.test(F.EVERYDAY_OFFER.switchPoints[2]));
check('the crisis line names 988', /988/.test(F.CRISIS_LINE));
check('deleting a note asks first, and says it is final', /can't be undone/.test(F.NOTES_COPY.confirm) && F.NOTES_COPY.keep === 'Keep it');
const fwCode = readFileSync(join(process.cwd(), 'src/data/paths/framework.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
check('the framework names no Path', !/calm_mind|calmMind|Calm Mind|The Art of Recovery|Pursuit of Wisdom/.test(fwCode));

// ── 2. The library ──────────────────────────────────────────────────────────
console.log('\n── 2. The library');
check('three Paths, all available', PATHS.length === 3 && AVAILABLE_PATHS.length === 3);
check('ordered by area of life, not preference: Rest, Calm, Wisdom', PATHS.map(p => p.id).join() === 'recovery,calm_mind,wisdom');
check('the library shows only areas that have a Path', LIBRARY_AREAS.map(a => a.id).join() === 'rest,mind,wisdom');
check('no Path is marked default, featured, recommended or a priority', PATHS.every(p => !['default', 'featured', 'recommended', 'priority'].some(k => k in p)));
check('getPathSpec finds each Path, and nothing else', getPathSpec('wisdom') === wisdom && getPathSpec('nope') === null);
check('every Path has its own colour', new Set(PATHS.map(p => p.accent)).size === 3 && PATHS.every(p => pathThemeStyle(p)['--pth-accent'] === p.accent));
check('outside a Path there is no Path colour', pathThemeStyle(null) === undefined);
check('a new profile has no Path in focus', readPaths({}).focus === null && readPaths({ paths: null }).focus === null);

// ── 3. Each Path ────────────────────────────────────────────────────────────
console.log('\n── 3. Each Path');
// The ten abilities each Path had in 4.4.0: kept by id, so recognitions carry over.
const LEGACY = {
  calm_mind: ['find_practice', 'settle', 'come_back', 'notice_early', 'slow_down', 'pause', 'name_feeling', 'stay_with', 'choose_help', 'on_your_own'],
  recovery: ['find_rest', 'wind_down', 'notice_fatigue', 'rest_without_guilt', 'sleep_window', 'after_effort', 'body_clock', 'rest_short', 'choose_recovery', 'recover_own'],
  wisdom: ['find_reflection', 'read_slowly', 'learn_from_days', 'hold_question', 'notice_assumptions', 'other_side', 'perspective', 'act_on_values', 'choose_inputs', 'wisdom_own'],
};
// Advice that could sit under any skill: "Make it enjoyable" never says this.
const GENERIC = /\b(you('ve)? got this|you can do it|believe in yourself|stay motivated|keep going|have fun|enjoy the (process|journey)|stay positive|just do it|be consistent)\b/i;
for (const s of THREE) {
  const problems = validatePathSpec(s);
  check(`${s.shortName}: passes the format check`, problems.length === 0, problems.slice(0, 3).join(' | '));
  check(`${s.shortName}: 14 skills, a root, three branches of four, and mastery`,
    s.skills.length === 14 && s.skills.filter(k => k.kind === 'root').length === 1 && s.skills.filter(k => k.kind === 'mastery').length === 1
    && [0, 1, 2].every(b => s.skills.filter(k => k.branch === b).length === 4));
  check(`${s.shortName}: every 4.4.0 ability keeps its id`, LEGACY[s.id].every(id => s.skills.some(k => k.id === id)), LEGACY[s.id].filter(id => !s.skills.some(k => k.id === id)).join(','));
  check(`${s.shortName}: four techniques, each something to do, one starting every branch`,
    s.skills.filter(k => k.kind === 'technique').length === 4 && [0, 1, 2].every(b => s.skills.find(k => k.branch === b && k.tier === 1)?.kind === 'technique'));
  check(`${s.shortName}: branches lean on each other, crossing at least twice`,
    s.skills.filter(k => k.kind !== 'mastery' && k.requires.some(r => getSkill(s, r)?.branch !== null && getSkill(s, r)?.branch !== k.branch)).length >= 2);
  check(`${s.shortName}: mastery needs the top of all three branches`,
    [0, 1, 2].every(b => s.skills.find(k => k.kind === 'mastery').requires.includes(s.skills.find(k => k.branch === b && k.tier === 4).id)));
  check(`${s.shortName}: mastery says practice never waits for it`, /from day one/.test(s.skills.find(k => k.kind === 'mastery').note));
  check(`${s.shortName}: every skill has all four parts, within the limits`, s.skills.every(k => ['meaning', 'develop', 'enjoy', 'progress'].every(f => k[f] && k[f].length <= LIMITS[f])));
  check(`${s.shortName}: "Make it enjoyable" is specific to each skill, never a slogan`,
    new Set(s.skills.map(k => k.enjoy)).size === 14 && s.skills.every(k => !GENERIC.test(k.enjoy) && k.enjoy.split(' ').length >= 10));
  check(`${s.shortName}: the signs of progress end at when it's yours`, s.skills.every(k => /It's yours when/.test(k.progress)));
  check(`${s.shortName}: every skill's icon is drawn`, s.skills.every(k => Array.isArray(SKILL_ICONS[k.icon]) && SKILL_ICONS[k.icon].length > 0));
  check(`${s.shortName}: a guide of five sections, two to four points each`, s.guide.length === 5 && s.guide.every(g => g.points.length >= 2 && g.points.length <= 4));
  check(`${s.shortName}: sources verified, and listed`, s.sourcesVerified === true && s.sources.length >= 10);
  check(`${s.shortName}: safety says what to do when to stop`, !!(s.safety.practice && s.safety.support && s.safety.stop));
  check(`${s.shortName}: an honest line about what it can and can't do`, typeof s.honest === 'string' && s.honest.length > 40);
  check(`${s.shortName}: approved content`, s.contentStatus === 'approved');
  const mastery = s.skills.find(k => k.kind === 'mastery');
  check(`${s.shortName}: mastery is recognized by competence, enjoyment and independence; its suggestion stays optional`,
    /without opening the app/.test(mastery.progress) && /enjoy|pleasure/.test(mastery.progress) && !/share|reread|refresh/i.test(mastery.progress) && /^If /.test(mastery.enjoy));
}
check('Wisdom: the 21 checked passages, 4 for faith, 3 retold, on Read it twice',
  wisdom.passages.length === 21 && wisdom.passages.filter(p => p.faith).length === 4 && wisdom.passages.filter(p => p.retold).length === 3
  && wisdom.skills.filter(k => k.passages).map(k => k.id).join() === 'slow_reading');
check('Wisdom: every quotation names what its wording was checked against', wisdom.passages.filter(p => !p.retold).every(p => p.checked && p.publicDomain));
check('faith guidance appears only on the roots of Calm Mind and Wisdom',
  THREE.flatMap(s => s.skills.filter(k => k.faithDevelop).map(k => k.id)).join() === 'find_practice,find_reflection');
check('Calm Mind keeps Psalm 46:10 in the ASV, for faith only', /Psalm 46:10, ASV/.test(getSkill(calmMind, 'find_practice').faithDevelop)
  && !stringsOf(calmMind.skills.map(k => ({ ...k, faithDevelop: '' }))).some(t => /Psalm/.test(t)));
check('no Path text promises a result, scores, or blames', THREE.every(s => validatePathSpec(s).length === 0));

// ── 4. The format check ─────────────────────────────────────────────────────
console.log('\n── 4. The format check');
const broken = (fn) => { const s = clone(calmMind); fn(s); return validatePathSpec(s); };
check('a second root is refused', broken(s => { s.skills[1].kind = 'root'; }).some(p => /exactly one root/.test(p)));
check('mastery missing a branch top is refused', broken(s => { s.skills.find(k => k.kind === 'mastery').requires.pop(); }).some(p => /top skill of every branch/.test(p)));
check('mastery without its note is refused', broken(s => { delete s.skills.find(k => k.kind === 'mastery').note; }).some(p => /never waits/.test(p)));
check('a skill reaching across two branches is refused', broken(s => { getSkill(s, 'choose_help').requires = ['slow_down', 'one_thing']; }).some(p => /neighbouring/.test(p)));
check('a skill reaching two tiers down is refused', broken(s => { getSkill(s, 'pause').requires = ['name_feeling', 'check_in']; }).some(p => /one tier down/.test(p)));
check('a branch that starts with an ability is refused', broken(s => { getSkill(s, 'check_in').kind = 'ability'; }).some(p => /starts with a technique/.test(p)));
check('a skill skipping the one below it is refused', broken(s => { getSkill(s, 'pause').requires = ['notice_early']; }).some(p => /below it in its branch|one tier down/.test(p)));
check('an unknown requirement is refused', broken(s => { getSkill(s, 'pause').requires = ['nope']; }).some(p => /unknown skill/.test(p)));
check('a skill without "Make it enjoyable" is refused', broken(s => { getSkill(s, 'settle').enjoy = ''; }).some(p => /needs enjoy/.test(p)));
check('guidance that runs long is refused', broken(s => { getSkill(s, 'settle').develop = 'x'.repeat(LIMITS.develop + 1); }).some(p => /longer than/.test(p)));
check('a promised result is refused', broken(s => { getSkill(s, 'settle').meaning = 'This reduces anxiety.'; }).some(p => /promises/.test(p)));
check('"unlock" language is refused', broken(s => { getSkill(s, 'settle').progress = 'Keep going to unlock the next one.'; }).some(p => /promises/.test(p)));
check('XP is refused unless it says there is none', broken(s => { getSkill(s, 'settle').enjoy = 'Earn 50 XP for each breath you take today.'; }).some(p => /XP is mentioned/.test(p)));
check('streaks are refused unless they say there are none', broken(s => { getSkill(s, 'settle').enjoy = 'Keep your streak alive by breathing every single day.'; }).some(p => /streaks are mentioned/.test(p)));
check('a guide out of order is refused', broken(s => { s.guide.reverse(); }).some(p => /five sections/.test(p)));
check('a quotation that is neither public domain nor retold is refused', (() => { const s = clone(wisdom); delete s.passages[0].publicDomain; return validatePathSpec(s).some(p => /public domain/.test(p)); })());
check('a Path may not be featured', broken(s => { s.featured = true; }).some(p => /featured/.test(p)));

// ── 5. A new Path needs content only ────────────────────────────────────────
console.log('\n── 5. A new Path needs content only');
const words = (n) => `Try one specific, concrete thing for this skill, number ${n}, somewhere you like with someone you like.`;
const skill = (id, kind, branch, tier, requires) => ({
  id, name: `Skill ${id}`, kind, branch, tier, requires, icon: 'target',
  meaning: `What ${id} means, in a sentence.`, develop: words(id), enjoy: words(id), progress: `Signs of ${id}. It's yours when you notice it.`,
});
const outline = {
  id: 'strong_body', name: 'Build a Strong Body', shortName: 'Strength', emoji: '💪', area: 'body', accent: '#F59E8B', accentStrong: '#E0705A',
  promise: 'Get stronger in ways you enjoy.', honest: 'Strength comes slowly and differently for everyone, and that is fine to learn.',
  contentStatus: 'outline', sourcesVerified: false, branches: ['Lift', 'Move', 'Recover'],
  skills: [
    skill('r', 'root', null, 0, []),
    ...[0, 1, 2].flatMap(b => [1, 2, 3, 4].map(t => skill(`b${b}t${t}`, t === 1 ? 'technique' : 'ability', b, t, t === 1 ? ['r'] : [`b${b}t${t - 1}`]))),
    { ...skill('m', 'mastery', null, 5, ['b0t4', 'b1t4', 'b2t4']), note: 'You can train your own way from day one.' },
  ],
  guide: F.GUIDE_SECTIONS.map(g => ({ id: g.id, points: ['One short point.', 'Another short point.'] })),
  safety: { practice: 'A practice, not treatment.', support: 'See a doctor first if unsure.', stop: 'Stop if anything hurts sharply.' },
  sources: [],
};
check('a fourth Path, written as content in the same shape, passes the format check', validatePathSpec(outline).length === 0, validatePathSpec(outline).join(' | '));
check('…and its whole tree can be grown by recognition alone', (() => {
  let p = readPaths({});
  for (let i = 0; i < 20; i++) {
    const st = skillStatuses(outline, pathState(p, outline.id));
    const open = Object.keys(st).find(k => st[k] === 'open');
    if (!open) break;
    p = recognizeSkill(p, outline, open, T);
  }
  return treeProgress(outline, pathState(p, outline.id)).done === 14;
})());

// ── 6. Progress ─────────────────────────────────────────────────────────────
console.log('\n── 6. Progress');
const empty = readPaths({});
const st0 = skillStatuses(calmMind, null);
check('a new tree: only the root is open', Object.entries(st0).filter(([, v]) => v === 'open').map(([k]) => k).join() === 'find_practice');
check('…the three techniques it leads to are next, everything else later',
  ['settling_breath', 'check_in', 'breath_focus'].every(id => st0[id] === 'near') && Object.values(st0).filter(v => v === 'far').length === 10);
check('a skill that is not open cannot be marked', recognizeSkill(empty, calmMind, 'settle', T) === empty);
const p1 = recognizeSkill(empty, calmMind, 'find_practice', T);
check('marking the root begins the Path, records the day, and makes it the focus',
  p1.focus === 'calm_mind' && p1.calm_mind.startedOn === T && p1.calm_mind.abilities.find_practice?.status === 'yes' && p1.calm_mind.abilities.find_practice?.on === T);
check('…and writes nothing else', JSON.stringify(Object.keys(p1.calm_mind).sort()) === '["abilities","startedOn"]' && Object.keys(p1).sort().join() === 'calm_mind,focus,version');
const st1 = skillStatuses(calmMind, pathState(p1, 'calm_mind'));
check('…which opens all three branches', newlyOpen(calmMind, st0, st1).sort().join() === 'breath_focus,check_in,settling_breath');
check('only recognitions open skills: a cross-link waits for both sides', (() => {
  let p = p1;
  for (const id of ['settling_breath', 'settle']) p = recognizeSkill(p, calmMind, id, T);
  const st = skillStatuses(calmMind, pathState(p, 'calm_mind'));
  // Settle is done, but Notice early (the other side) is still a step away, so Slow down is later, not next.
  return st.notice_early === 'near' && st.slow_down === 'far' && recognizeSkill(p, calmMind, 'slow_down', T) === p;
})());
check('treeProgress counts recognized, open and all', JSON.stringify(treeProgress(calmMind, pathState(p1, 'calm_mind'))) === '{"done":1,"open":3,"total":14}');
check('leadsTo names the skills built on one', leadsTo(calmMind, 'name_feeling').map(k => k.id).sort().join() === 'choose_help,pause,stay_with');
let full = p1;
for (let i = 0; i < 20; i++) {
  const st = skillStatuses(calmMind, pathState(full, 'calm_mind'));
  const open = Object.keys(st).find(k => st[k] === 'open');
  if (!open) break;
  full = recognizeSkill(full, calmMind, open, T);
}
check('every skill can be reached by recognition alone, ending at mastery', treeProgress(calmMind, pathState(full, 'calm_mind')).done === 14 && isRecognized(pathState(full, 'calm_mind'), 'on_your_own'));
check('a mark can be undone while nothing recognized builds on it', canUndo(calmMind, pathState(full, 'calm_mind'), 'on_your_own') && !canUndo(calmMind, pathState(full, 'calm_mind'), 'pause'));
const undone = unrecognizeSkill(full, calmMind, 'on_your_own');
check('…undoing removes only that mark', !isRecognized(pathState(undone, 'calm_mind'), 'on_your_own') && treeProgress(calmMind, pathState(undone, 'calm_mind')).done === 13
  && JSON.stringify({ ...undone.calm_mind.abilities, on_your_own: full.calm_mind.abilities.on_your_own }) === JSON.stringify(full.calm_mind.abilities));
check('…and a mark that something recognized builds on stays', unrecognizeSkill(full, calmMind, 'pause') === full);
check('beginning a second Path moves the focus to it, keeping the first exactly', (() => {
  const p = recognizeSkill(full, wisdom, 'find_reflection', T);
  return p.focus === 'wisdom' && JSON.stringify(p.calm_mind) === JSON.stringify(full.calm_mind) && startedPathIds(p).join() === 'calm_mind,wisdom';
})());

// ── 7. Progress from 4.4.0 ──────────────────────────────────────────────────
console.log('\n── 7. Progress from 4.4.0');
const legacy = {
  version: 1, focus: 'calm_mind', disclosureSeenFor: '2026-11-30',
  calm_mind: {
    startedOn: '2026-10-01', way: 'sitting', firstSessionDone: true, setupDone: true, reasons: ['sleep'], rhythm: { days: [1, 3, 5] }, plan: null,
    guidance: 'light', minutesOverride: { breath_focus: 10 }, keepSimple: false, bell: true,
    sessions: [{ id: 's1', date: '2026-10-01', practiceId: 'breath_focus', minutes: 5, completed: true }], tools: [{ id: 't1', date: '2026-10-03', toolId: 'check_in' }],
    abilities: { find_practice: { status: 'yes', on: '2026-10-05' }, settle: { status: 'yes', on: '2026-10-20' }, notice_early: { status: 'yes', on: '2026-11-01' }, slow_down: { status: 'not_yet', on: '2026-11-02' } },
    abilityAsks: [{ id: 'settle', on: '2026-10-20' }], notesSeen: { wander: '2026-10-02' }, passagesRead: {},
    moments: [{ id: 'mom_a', date: '2026-11-10', text: 'Caught the jaw clench early.', source: null }, { id: 'mom_b', date: '2026-11-12', text: '   ', source: null }],
    reflections: [{ id: 'ref_a', date: '2026-11-20', key: 'lookback', prompt: 'What has changed?', text: 'I come back without scolding myself.' }],
    lastSuggestionOn: null, welcomeBackSeenFor: null, paused: false, pausedOn: null, ownPractice: false, ownPracticeOn: null,
    stage: { id: 'establish', on: '2026-11-01' }, stageMoves: [{ id: 'establish', on: '2026-11-01' }], stageOfferDeclined: null,
  },
};
const lp = readPaths({ paths: legacy });
const ls = pathState(lp, 'calm_mind');
const lst = skillStatuses(calmMind, ls);
check('abilities recognized in 4.4.0 stay recognized', ['find_practice', 'settle', 'notice_early'].every(id => lst[id] === 'done'));
check('"Not yet" from 4.4.0 reads as not recognized, and may be marked', lst.slow_down === 'open');
check('techniques beneath a recognized skill count as recognized, with nothing stored',
  recognitions(calmMind, ls).implied.has('settling_breath') && recognitions(calmMind, ls).implied.has('check_in') && lst.settling_breath === 'done' && !('settling_breath' in ls.abilities));
check('…while a technique with nothing recognized above it is simply open', lst.breath_focus === 'open');
check('…so the tree has no gaps: every recognized skill stands on recognized skills',
  calmMind.skills.filter(k => lst[k.id] === 'done').every(k => k.requires.every(r => lst[r] === 'done')));
check('recognizedAbove names what a counted technique stands under', recognizedAbove(calmMind, ls, 'settling_breath').join() === 'settle');
check('a counted technique cannot be undone; there is nothing stored to undo', !canUndo(calmMind, ls, 'settling_breath'));
const lp2 = recognizeSkill(lp, calmMind, 'slow_down', T);
check('marking a skill keeps every other 4.4.0 field exactly', (() => {
  const a = clone(lp.calm_mind); const b = clone(lp2.calm_mind);
  delete a.abilities; delete b.abilities;
  return JSON.stringify(a) === JSON.stringify(b) && lp2.disclosureSeenFor === legacy.disclosureSeenFor;
})());
check('…and only that ability changes in the map', (() => {
  const a = { ...lp2.calm_mind.abilities }; delete a.slow_down;
  const b = { ...lp.calm_mind.abilities }; delete b.slow_down;
  return JSON.stringify(a) === JSON.stringify(b) && lp2.calm_mind.abilities.slow_down.status === 'yes';
})());
check('the stored abilities stay readable by 4.4.0: its ids unchanged, techniques only as extra keys',
  Object.entries(recognizeSkill(lp2, calmMind, 'breath_focus', T).calm_mind.abilities).every(([id, v]) => (LEGACY.calm_mind.includes(id) || calmMind.skills.find(k => k.id === id)?.kind === 'technique') && ['yes', 'not_yet'].includes(v.status)));
check('readPaths never mutates the profile', (() => { const prof = { paths: clone(legacy) }; const before = JSON.stringify(prof); readPaths(prof); pathState(readPaths(prof), 'calm_mind'); return JSON.stringify(prof) === before; })());

// ── 8. Notes from earlier versions ──────────────────────────────────────────
console.log('\n── 8. Notes from earlier versions');
const notes = pathNotes(ls);
check('notes are read from moments and reflections, newest first, blanks left out', notes.map(n => n.id).join() === 'ref_a,mom_a');
check('a reflection keeps its prompt', notes[0].prompt === 'What has changed?' && notes[1].prompt === null);
const afterDelete = deleteNote(lp, 'calm_mind', notes[1]);
check('deleting a note removes that one note and nothing else', afterDelete.calm_mind.moments.map(m => m.id).join() === 'mom_b'
  && JSON.stringify({ ...afterDelete.calm_mind, moments: legacy.calm_mind.moments }) === JSON.stringify(legacy.calm_mind));
check('a note without an id is never deleted', deleteNote(lp, 'calm_mind', { kind: 'moment' }) === lp);
check('a Path with no notes shows none', pathNotes(pathState(p1, 'calm_mind')).length === 0);

// ── 9. Passages ─────────────────────────────────────────────────────────────
console.log('\n── 9. Passages');
check('faith passages appear only when faith is on', visiblePassages(wisdom, false).length === 17 && visiblePassages(wisdom, true).length === 21);
check('the passage is the same all day', passageFor(wisdom, false, T)?.id === passageFor(wisdom, false, T)?.id);
check('the next day brings the next passage', passageFor(wisdom, false, '2026-12-05')?.id === passageFor(wisdom, false, T, 1)?.id);
check('"Another passage" steps through all of them and comes round again',
  new Set(Array.from({ length: 17 }, (_, i) => passageFor(wisdom, false, T, i).id)).size === 17 && passageFor(wisdom, false, T, 17).id === passageFor(wisdom, false, T).id);
check('a Path without passages has none to show', passageFor(calmMind, true, T) === null);
const quoted = wisdom.passages.find(p => p.id === 'epictetus_notions');
const retold = wisdom.passages.find(p => p.retold);
check('a quotation names its author, work, translator and year', passageSource(quoted) === 'Epictetus, Enchiridion, 5, tr. Elizabeth Carter (1758)');
check('a retold passage says so, and names no translator', passageSource(retold).endsWith('· retold in our words') && !/tr\./.test(passageSource(retold)));

// ── 10. No reach into XP or habits; no audio, no motion ─────────────────────
console.log('\n── 10. No reach into XP or habits; no audio, no motion');
const root = process.cwd();
const read = (f) => readFileSync(join(root, f), 'utf8');
const importsOf = (src) => [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1]);
const XP_MODULES = /gamification|xpEconomy|xpLedger|xpAttempt|xpDisplay|xpBreakdown|rank|missedDays/;
for (const f of ['src/utils/paths.js', 'src/utils/pathSpec.js', 'src/utils/pathTheme.js', 'src/data/paths/index.js']) {
  const bad = importsOf(read(f)).filter(m => XP_MODULES.test(m) || /AppContext/.test(m));
  check(`${f} imports nothing from XP, ranks or app state`, bad.length === 0, bad.join(','));
}
check('the paths engine imports nothing at all', importsOf(read('src/utils/paths.js')).length === 0);
check('the framework and the checked material import nothing', importsOf(read('src/data/paths/framework.js')).length === 0 && importsOf(read('src/data/paths/verified.js')).length === 0);
for (const f of ['calmMind', 'recovery', 'wisdom']) {
  check(`the ${f} module imports only the checked material`, importsOf(read(`src/data/paths/${f}.js`)).join() === './verified.js');
}
check('the library imports only its own Path modules', importsOf(read('src/data/paths/index.js')).every(m => m.startsWith('./')));
const compDir = 'src/components/paths';
const comps = readdirSync(join(root, compDir)).filter(f => f.endsWith('.jsx'));
check('the Paths screens are three files', comps.sort().join() === 'PathEntry.jsx,PathsSpace.jsx,SkillTree.jsx', comps.join(','));
const ALLOWED_CONTEXT = new Set(['profile', 'updatePaths', 'getChallengeMeta', 'isForgeDaily']);
for (const f of comps) {
  const src = read(`${compDir}/${f}`);
  const used = [...src.matchAll(/const\s*\{([^}]*)\}\s*=\s*useApp\(\)/g)].flatMap(m => m[1].split(',').map(x => x.trim()).filter(Boolean));
  const extra = used.filter(u => !ALLOWED_CONTEXT.has(u));
  check(`${f} uses only the Paths writer from app state`, extra.length === 0, extra.join(','));
  check(`${f} imports no XP module`, importsOf(src).filter(m => XP_MODULES.test(m)).length === 0);
  check(`${f} names no Path`, !/calm_mind|calmMind|CALM_MIND|'recovery'|'wisdom'/.test(src));
  check(`${f} injects no markup`, !/dangerouslySetInnerHTML/.test(src));
}
const allSrc = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? allSrc(join(dir, e.name)) : /\.(jsx?|mjs)$/.test(e.name) ? [read(join(dir, e.name))] : []));
check('no audio anywhere in Forge: no AudioContext, Audio element or speech', !allSrc('src').some(s => /AudioContext|new Audio\b|speechSynthesis|<audio/.test(s)));
check('no session runners, timelines or bells remain in Paths',
  !allSrc('src').some(s => /PathSession|ReflectionSession|ActivitySession|PathTool|pathSession|ringBell|TodayPathRow/.test(s)));
const css = read('src/index.css');
const pathsCss = css.slice(css.indexOf('Paths of Growth — skill trees'));
check('the Paths stylesheet has no animation or transition, and turns off the space fade',
  /\.mtx\.pth \{ animation: none; \}/.test(pathsCss) && !/(?:^|[;{\s])(?:animation|transition)\s*:(?!\s*none)/m.test(pathsCss.replace(/\.mtx\.pth \{ animation: none; \}/, '')));
const rate = read('src/utils/forgeDailyRate.js');
check('the Forge Daily rate helper only reads', !/set[A-Z]\w*\(|saveLS|localStorage/.test(rate));

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log('Failed:\n' + failed.map(f => '  - ' + f.name).join('\n'));
  process.exit(1);
}
