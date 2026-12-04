/**
 * Paths of Growth as skill trees, in a browser, on a fake clock.
 *
 * Run against a production build:  npx vite preview --port 4173
 * then:                            node tests/paths-e2e-test.mjs
 *
 * The headline assertions are the ones the design promises: the tree is the
 * whole Path, skills open only by the person recognizing real ability, every
 * skill can be read at any time, and every Path action leaves XP, rank,
 * habits, day records and archives exactly as they were. Nothing plays a
 * sound and nothing moves.
 *
 *   A. Home invites into a library of three, with nothing chosen.
 *   B. Opening a Path on Forge Daily: the note, once; the tree on day one.
 *   C. A skill: its four parts, "That's me now", what opens next.
 *   D. The whole tree can be read: locked skills, mastery, the guide.
 *   E. Growing a tree to mastery by recognition alone; undo at the top only.
 *   F. XP, rank, habits, day records and archives are byte-for-byte unchanged.
 *   G. Progress from 4.4.0: kept whole, nothing rewritten by looking.
 *   H. Notes from 4.4.0: read-only, deleted only after a confirmation.
 *   I. Wisdom's passages, one at a time; faith content only when faith is on.
 *   J. Today has no Paths row; Home follows the Path being grown.
 *   K. No audio, no animation; the keyboard works.
 *   L. Both profiles; backups; offline; Delete All Data; 320, 390 and 430px.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFile } from 'node:fs/promises';

const BASE = process.env.FORGE_BASE || 'http://localhost:4173';
const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

const START = new Date(); START.setHours(10, 0, 0, 0);
const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const at = (o) => { const x = new Date(START); x.setDate(x.getDate() + o); return x; };
const d = (o) => iso(at(o));
const TODAY = d(0);

const FD_TASKS = [
  { id: 'fd_sleep', name: 'Hit sleep goal', icon: '😴', xp: 14, keystone: 0, source: 'template', order: 0 },
  { id: 'fd_move', name: 'Move your body', icon: '🏃', xp: 14, keystone: 0, source: 'template', order: 1 },
  { id: 'fd_mind', name: 'Mental Training', icon: '🧘', xp: 20, keystone: 1, source: 'template', order: 2 },
  { id: 'fd_read', name: 'Read', icon: '📚', xp: 11, keystone: 0, source: 'template', order: 3 },
  { id: 'daily_log', name: 'Daily Log', icon: '📊', xp: 12, keystone: 0, source: 'template', order: 4 },
];
const FD_META = {
  templateId: 'forge_daily', name: 'Forge Daily', emoji: '🔥', variant: null, durationDays: null,
  isBaseline: true, effort_tier: 'easy', xpEconomyVersion: 2, effortTier: 'easy', dailyBudget: 120, completionBonusXP: 0,
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
// Count every attempt to make a sound, from the first script on.
await context.addInitScript(() => {
  window.__sound = 0;
  const count = (C) => (C ? new Proxy(C, { construct(t, a) { window.__sound++; return Reflect.construct(t, a); } }) : C);
  window.AudioContext = count(window.AudioContext);
  window.webkitAudioContext = count(window.webkitAudioContext);
  window.Audio = count(window.Audio);
  if (window.speechSynthesis) window.speechSynthesis.speak = () => { window.__sound++; };
});
const page = await context.newPage();
await page.clock.install({ time: START });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

const store = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
const paths = async (id = 'me') => (await store('profiles'))[id]?.paths;
const ps = async (pathId, id = 'me') => (await paths(id))?.[pathId];
const count = (sel) => page.locator(sel).count();
const text = async (sel) => ((await page.locator(sel).count()) ? ((await page.locator(sel).first().textContent()) || '') : '');
const tap = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(150); };
const statuses = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pth-node[data-status]')].map(n => [n.dataset.testid.replace('skill-', ''), n.dataset.status])));
const openSkill = async (id) => { await tap(`[data-testid="skill-${id}"]`); await page.waitForSelector('[data-testid="skill-sheet"]'); };
const closeSheet = async () => { if (await count('.pth-sheet')) await tap('.pth-x'); };

async function gotoTab(name) {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('.bottom-nav .nav-tab')].find(x => new RegExp(n, 'i').test(x.textContent));
    if (b) b.click();
  }, name);
  await page.waitForTimeout(350);
}
async function closeSpace() {
  if (await count('[data-testid="paths-space"]')) await page.locator('[aria-label="Close Paths"]').click();
  await page.waitForTimeout(200);
}
/** Open a Path's tree from Home, through the library. */
async function openPath(id) {
  await closeSpace();
  await gotoTab('Home');
  await tap('[data-testid="home-path-open"]');
  if (await count('[data-testid="paths-back"]')) await tap('[data-testid="paths-back"]');
  await tap(`[data-testid="library-${id}"]`);
  await page.waitForSelector('[data-testid="path-tree"] svg');
}
async function lifetime() {
  await gotoTab('Home');
  await page.waitForSelector('.f41-rank-xp-num', { timeout: 8000 });
  return Number(((await page.textContent('.f41-rank-xp-num')) || '').replace(/[^\d-]/g, ''));
}
async function snapshot() {
  await closeSpace();
  const s = await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('profiles'));
    for (const id of Object.keys(p)) delete p[id].paths;
    return { profiles: JSON.stringify(p), allDays: localStorage.getItem('allDays'), archives: localStorage.getItem('archives') };
  });
  return { ...s, lifetime: await lifetime(), challenge: (await text('.xp-split-row')).replace(/\s+/g, ' '), rank: await text('.f41-rank-badge') };
}
async function seed(extra = {}) {
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('activeProfile', JSON.stringify('me')); });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.evaluate(({ meta, tasks, start, days, extra }) => {
    const p = JSON.parse(localStorage.getItem('profiles'));
    Object.assign(p.me, { challengeStart: start, activeChallenge: meta, tasks, xpPenalties: true, xpStartDay: 1, xpOffset: 0 }, extra);
    localStorage.setItem('profiles', JSON.stringify(p));
    localStorage.setItem('allDays', JSON.stringify({ me: days, girlfriend: {} }));
  }, {
    meta: FD_META, tasks: FD_TASKS, start: d(-4), extra,
    days: {
      1: { date: d(-4), dayNumber: 1, tasks: { fd_sleep: true, fd_move: true, fd_mind: true, fd_read: true, daily_log: true } },
      2: { date: d(-3), dayNumber: 2, tasks: { fd_read: true } },
      4: { date: d(-1), dayNumber: 4, tasks: { fd_sleep: true, fd_mind: true } },
    },
  });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.waitForTimeout(400);
}

await page.goto(BASE);
await page.evaluate(() => localStorage.setItem('activeProfile', JSON.stringify('me')));
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 15000 });
await seed();
const before = await snapshot();
const gfBefore = JSON.stringify((await store('profiles')).girlfriend);
check('setup: Forge Daily is running with real XP', before.lifetime > 0 && /Challenge:/.test(before.challenge), `${before.lifetime}`);

// ══ A. The invitation and the library ═══════════════════════════════════════
console.log('\n── A. The invitation and the library');
await gotoTab('Home');
const invite = await text('[data-testid="home-path-card"]');
check('A: Home invites to Paths of Growth, naming all three Paths equally', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1
  && /What would you like to grow\?/.test(invite) && /Recovery/.test(invite) && /Calm Mind/.test(invite) && /Wisdom/.test(invite) && /No XP · nothing to lose/.test(invite));
check('A: …with no Start button and nothing to tick', (await count('[data-testid="home-path-card"] input[type="checkbox"]')) === 0 && !/Start ·/.test(invite));
await tap('[data-testid="home-path-open"]');
check('A: the library opens with nothing chosen', (await page.getAttribute('[data-testid="paths-space"]', 'data-screen')) === 'library'
  && (await count('[data-testid^="library-"][data-status="new"]')) === 3);
const order = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="library-"]')].map(b => b.dataset.testid.replace('library-', '')).join());
check('A: three Paths, ordered by area of life', order === 'recovery,calm_mind,wisdom', order);
check('A: each shows its tree and "Begin at the root", and promises no XP', (await count('.pth-lib-card .pth-mini')) === 3
  && (await page.locator('.pth-lib-meta', { hasText: 'Begin at the root' }).count()) === 3 && /no XP, no streaks and nothing to lose/.test(await text('[data-testid="paths-library"]')));
check('A: opening the library wrote nothing', !(await paths()));

// ══ B. Opening a Path on Forge Daily ════════════════════════════════════════
console.log('\n── B. Opening a Path on Forge Daily');
await tap('[data-testid="library-calm_mind"]');
check('B: Forge Daily with XP Penalties: the note comes first, offering Everyday beside Keep Forge Daily', (await count('[data-testid="fd-disclosure"]')) === 1
  && /never earns or costs XP/.test(await text('[data-testid="fd-disclosure"]')) && (await count('[data-testid="fd-keep"]')) === 1 && (await count('[data-testid="fd-switch-everyday"]')) === 1);
check('B: Switch to Everyday stays the highlighted choice', /highlighted/.test(await page.getAttribute('[data-testid="switch-means"]', 'class')) && /primary/.test(await page.getAttribute('[data-testid="fd-switch-everyday"]', 'class')));
await tap('[data-testid="fd-keep"]');
check('B: Keep Forge Daily records the note as seen for this period, and nothing else', JSON.stringify(await paths()) === JSON.stringify({ version: 1, focus: null, disclosureSeenFor: d(-4) }));
let st = await statuses();
check('B: day one: only the root is open, marked "Start here"', Object.values(st).filter(v => v === 'open').length === 1 && st.find_practice === 'open' && /Start here/.test(await text('[data-testid="path-tree"]')));
check('B: …the three branches are named, and every skill is on the tree', (await count('.pth-node')) === 14 && /Settle/.test(await text('.pth-tree')) && /Notice/.test(await text('.pth-tree')) && /Focus/.test(await text('.pth-tree')));
check('B: …0 of 14, with one instruction: tap the glowing skill', /0 of 14 skills/.test(await text('[data-testid="path-count"]')) && /Tap the glowing skill to begin/.test(await text('[data-testid="path-foot-note"]')));
check('B: opening a Path wrote nothing about it', !(await ps('calm_mind')));
await page.locator('[aria-label="Close Paths"]').click(); await page.waitForTimeout(200);
await openPath('calm_mind');
check('B: the note is not repeated in the same Forge Daily period', (await count('[data-testid="fd-disclosure"]')) === 0);

// ══ C. A skill ══════════════════════════════════════════════════════════════
console.log('\n── C. A skill');
await openSkill('find_practice');
const sheetText = await text('[data-testid="skill-sheet"]');
check('C: a skill says what it means, how to develop it, how to enjoy it, and the signs of real progress',
  ['What it means', 'How to develop it', 'Make it enjoyable', 'Signs of real progress'].every(h => sheetText.includes(h))
  && sheetText.indexOf('What it means') < sheetText.indexOf('How to develop it') && sheetText.indexOf('Make it enjoyable') < sheetText.indexOf('Signs of real progress'));
check('C: the enjoyment guidance is specific to the skill', /a spot you like, a time you're not rushed/.test(await text('[data-testid="skill-enjoy"]')));
check('C: "That\'s me now" asks for real life, not a number of sessions', (await count('[data-testid="skill-recognize"]')) === 1 && /not after a number of sessions/.test(sheetText));
check('C: it shows what it leads to', /Settling breath/.test(await text('[data-testid="skill-leads"]')) && /Check-in/.test(await text('[data-testid="skill-leads"]')) && /Breath focus/.test(await text('[data-testid="skill-leads"]')));
await tap('[data-testid="skill-recognize"]');
check('C: recognizing it says so, with the day, and names the three skills now open', /You recognized this today/.test(await text('[data-testid="skill-recognized"]'))
  && (await page.locator('[data-testid="skill-now-open"] .pth-chip').count()) === 3);
let cm = await ps('calm_mind');
check('C: stored: the recognition, the day the Path began, and the focus; nothing else', JSON.stringify(Object.keys(cm).sort()) === '["abilities","startedOn"]'
  && cm.abilities.find_practice?.status === 'yes' && cm.abilities.find_practice?.on === TODAY && cm.startedOn === TODAY && (await paths()).focus === 'calm_mind');
await tap('[data-testid="skill-now-open"] .pth-chip[data-skill="settling_breath"]');
check('C: a skill that just opened can be opened straight from there', /Settling breath/.test(await text('.pth-sk-name')) && (await count('[data-testid="skill-recognize"]')) === 1);
await closeSheet();
st = await statuses();
check('C: the tree shows the root recognized and three branches open', st.find_practice === 'done' && ['settling_breath', 'check_in', 'breath_focus'].every(k => st[k] === 'open')
  && /1 of 14 skills/.test(await text('[data-testid="path-count"]')) && /3 skills/.test(await text('[data-testid="path-foot-note"]')));

// ══ D. Everything can be read ═══════════════════════════════════════════════
console.log('\n── D. Everything can be read');
await openSkill('on_your_own');
const m = await text('[data-testid="skill-sheet"]');
check('D: mastery can be read from day one: what it means, how to develop and enjoy it', /Mastery/.test(m) && /Calm is part of how you live/.test(m) && /Make it enjoyable/.test(m));
check('D: …it says practicing never waits for it', /You can practice on your own from day one/.test(await text('[data-testid="mastery-note"]')));
check('D: …it opens when the top of every branch is yours, and cannot be marked before', (await page.locator('[data-testid="skill-opens-when"] .pth-req').count()) === 3
  && /Choose what helps/.test(await text('[data-testid="skill-opens-when"]')) && (await count('[data-testid="skill-recognize"]')) === 0);
await tap('[data-testid="skill-opens-when"] .pth-req');
check('D: a requirement opens that skill, to read', /Choose what helps/.test(await text('.pth-sk-name')) && (await count('[data-testid="skill-opens-when"]')) === 1);
await closeSheet();
await tap('[data-testid="guide-open"]');
const guide = await text('[data-testid="guide-sheet"]');
check('D: the guide is open on day one: five sections, safety and its sources', ['Getting started', 'Enjoying it', 'Getting better', 'Noticing progress', 'In everyday life', 'Safety', 'Where this comes from'].every(h => guide.includes(h))
  && (await count('[data-testid="guide-sheet"] .pth-sources li')) >= 10 && /988/.test(guide));
check('D: …Getting started is open, and a new Path has no notes section', (await page.locator('[data-testid="guide-sheet"] details[data-section="start"]').getAttribute('open')) !== null && (await count('[data-testid="notes-section"]')) === 0);
await closeSheet();

// ══ E. Growing a tree to mastery ════════════════════════════════════════════
console.log('\n── E. Growing a tree to mastery');
let reqSeen = false;
for (let i = 0; i < 20; i++) {
  const next = await page.locator('.pth-node[data-status="open"]').first().getAttribute('data-testid', { timeout: 1000 }).catch(() => null);
  if (!next) break;
  if (!reqSeen && ['skill-choose_help', 'skill-pause', 'skill-stay_with'].includes(next)) {
    reqSeen = true;
    await openSkill('on_your_own');
    const reqs = '[data-testid="skill-opens-when"] .pth-req';
    check('E: on the way, a skill mastery needs that is open now shows its own icon and "open now", never a lock',
      (await count(`${reqs}.open`)) >= 1 && (await count(`${reqs}.open svg[data-icon="lock"]`)) === 0
      && (await count(`${reqs}:not(.open):not(.ok) svg[data-icon="lock"]`)) >= 1
      && /open now/.test(await page.locator(`${reqs}.open`).first().innerText()));
    await closeSheet();
  }
  await tap(`[data-testid="${next}"]`);
  await tap('[data-testid="skill-recognize"]');
  await closeSheet();
}
st = await statuses();
check('E: every skill can be reached by recognizing what is open, ending at mastery', Object.values(st).every(v => v === 'done') && /14 of 14 skills/.test(await text('[data-testid="path-count"]')));
check('E: the tree says every skill is yours', /Every skill on this tree is yours/.test(await text('[data-testid="path-foot-note"]')));
cm = await ps('calm_mind');
check('E: fourteen recognitions stored, each on today, and nothing else', Object.keys(cm.abilities).length === 14 && Object.values(cm.abilities).every(a => a.status === 'yes' && a.on === TODAY)
  && JSON.stringify(Object.keys(cm).sort()) === '["abilities","startedOn"]');
await openSkill('on_your_own');
check('E: the top mark can be undone', (await count('[data-testid="skill-undo"]')) === 1);
await tap('[data-testid="skill-undo"]');
check('E: …undoing takes back only that mark', !(await ps('calm_mind')).abilities.on_your_own && Object.keys((await ps('calm_mind')).abilities).length === 13
  && (await count('[data-testid="skill-recognize"]')) === 1);
await tap('[data-testid="skill-recognize"]');
await closeSheet();
await openSkill('pause');
check('E: a mark that something recognized builds on stays, and says why', (await count('[data-testid="skill-undo"]')) === 0 && /stays yours/.test(await text('[data-testid="skill-stays"]')));
await closeSheet();

// ══ F. Nothing else moves ═══════════════════════════════════════════════════
console.log('\n── F. Nothing else moves');
const after = await snapshot();
check('F: profiles (without Paths), day records and archives are byte-for-byte unchanged', after.profiles === before.profiles && after.allDays === before.allDays && after.archives === before.archives);
check('F: Lifetime XP, the challenge line and the rank are unchanged', after.lifetime === before.lifetime && after.challenge === before.challenge && after.rank === before.rank, `${after.lifetime}`);
check('F: the other profile is untouched', JSON.stringify((await store('profiles')).girlfriend) === gfBefore);

// ══ G. Progress from 4.4.0 ══════════════════════════════════════════════════
console.log('\n── G. Progress from 4.4.0');
const yes = (on) => ({ status: 'yes', on });
const LEGACY = {
  version: 1, focus: 'calm_mind', disclosureSeenFor: d(-4),
  calm_mind: {
    startedOn: d(-70), way: 'sitting', firstSessionDone: true, setupDone: true, reasons: ['sleep'], rhythm: { days: [1, 3, 5] }, plan: null,
    guidance: 'light', minutesOverride: null, keepSimple: false, bell: true,
    sessions: [{ id: 's1', date: d(-69), practiceId: 'breath_focus', minutes: 5, completed: true }], tools: [{ id: 't1', date: d(-60), toolId: 'check_in' }],
    abilities: { find_practice: yes(d(-60)), settle: yes(d(-40)), notice_early: yes(d(-30)), come_back: yes(d(-25)), slow_down: { status: 'not_yet', on: d(-20) } },
    abilityAsks: [], notesSeen: {}, passagesRead: {},
    moments: [{ id: 'mom_1', date: d(-12), text: 'Caught my jaw clenching before the meeting and let it go.', source: 'tool:check_in' }],
    reflections: [{ id: 'ref_1', date: d(-5), key: 'lookback', prompt: 'What has changed since you began?', text: 'I come back to my breath without getting annoyed at myself.' }],
    lastSuggestionOn: null, welcomeBackSeenFor: null, paused: false, pausedOn: null, ownPractice: false, ownPracticeOn: null,
    stage: { id: 'establish', on: d(-30) }, stageMoves: [{ id: 'establish', on: d(-30) }], stageOfferDeclined: null,
  },
  wisdom: { startedOn: d(-20), abilities: { find_reflection: yes(d(-20)), read_slowly: yes(d(-10)) }, sessions: [], passagesRead: { epictetus_control: d(-10) } },
};
await seed({ paths: LEGACY });
await gotoTab('Home');
check('G: Home shows the Path in focus with its progress, carried over', (await count('[data-testid="home-path-card"][data-state="active"][data-path="calm_mind"]')) === 1
  && /7 of 14 skills, 3 open to you/.test(await text('[data-testid="home-path-progress"]')));
await tap('[data-testid="home-path-open"]');
await page.waitForSelector('[data-testid="path-tree"] svg');
st = await statuses();
check('G: abilities recognized in 4.4.0 are recognized on the tree', ['find_practice', 'settle', 'notice_early', 'come_back'].every(k => st[k] === 'done'));
check('G: …the techniques beneath them count too, so no branch has a gap', ['settling_breath', 'check_in', 'breath_focus'].every(k => st[k] === 'done'));
check('G: …and "Not yet" from 4.4.0 is simply open to mark', st.slow_down === 'open' && st.name_feeling === 'open' && st.one_thing === 'open');
await openSkill('settling_breath');
check('G: a technique that counts this way says why, with nothing to undo', /Counts as yours: you recognized Settle on purpose/.test(await text('[data-testid="skill-implied"]')) && (await count('[data-testid="skill-undo"]')) === 0);
await closeSheet();
check('G: looking changed nothing stored', JSON.stringify(await paths()) === JSON.stringify(LEGACY));
await openSkill('slow_down');
await tap('[data-testid="skill-recognize"]');
await closeSheet();
const cm2 = await ps('calm_mind');
check('G: marking a skill changes only that ability: sessions, stage, notes and every other field stay',
  JSON.stringify({ ...cm2, abilities: null }) === JSON.stringify({ ...LEGACY.calm_mind, abilities: null }) && cm2.abilities.slow_down.status === 'yes'
  && JSON.stringify({ ...cm2.abilities, slow_down: null }) === JSON.stringify({ ...LEGACY.calm_mind.abilities, slow_down: null }));
check('G: …and Wisdom, untouched', JSON.stringify(await ps('wisdom')) === JSON.stringify(LEGACY.wisdom));

// ══ H. Notes from 4.4.0 ═════════════════════════════════════════════════════
console.log('\n── H. Notes from 4.4.0');
check('H: the Guide button says notes are there', /Guide and notes/.test(await text('[data-testid="guide-open"]')));
await tap('[data-testid="guide-open"]');
await page.locator('[data-testid="notes-section"] summary').click(); await page.waitForTimeout(150);
check('H: both notes are shown, newest first, with the prompt', (await count('[data-testid="path-note"]')) === 2
  && (await page.locator('[data-testid="path-note"]').first().getAttribute('data-note')) === 'ref_1' && /What has changed since you began\?/.test(await text('[data-testid="notes-section"]')));
check('H: notes are read-only: nothing to type in', (await count('[data-testid="guide-sheet"] textarea, [data-testid="guide-sheet"] input')) === 0);
await tap('[data-testid="path-note"][data-note="mom_1"] [data-testid="note-delete"]');
check('H: Delete asks first, and says it is final', /can't be undone/.test(await text('.pth-note-confirm')) && (await count('[data-testid="note-delete-confirm"]')) === 1);
await tap('[data-testid="note-delete-cancel"]');
check('H: Keep it keeps it', (await count('[data-testid="path-note"]')) === 2 && (await ps('calm_mind')).moments.length === 1);
await tap('[data-testid="path-note"][data-note="mom_1"] [data-testid="note-delete"]');
await tap('[data-testid="note-delete-confirm"]');
const cm3 = await ps('calm_mind');
check('H: confirming deletes that note, and only that note', (await count('[data-testid="path-note"]')) === 1 && cm3.moments.length === 0 && cm3.reflections.length === 1
  && JSON.stringify({ ...cm3, moments: null }) === JSON.stringify({ ...cm2, moments: null }));
await closeSheet();

// ══ I. Passages and faith ═══════════════════════════════════════════════════
console.log('\n── I. Passages and faith');
await openPath('wisdom');
await openSkill('slow_reading');
const first = await page.locator('[data-testid="passage"]').getAttribute('data-passage');
check('I: Read it twice carries one passage, attributed, with a question to carry', (await count('[data-testid="passage"]')) === 1 && /A question to carry/.test(await text('[data-testid="passage"]'))
  && (await text('.pth-passage-source')).length > 5);
const seen = new Set([first]);
for (let i = 0; i < 20; i++) { await tap('[data-testid="passage-next"]'); seen.add(await page.locator('[data-testid="passage"]').getAttribute('data-passage')); }
check('I: "Another passage" goes through all 17 that need no faith setting, and no faith passage appears', seen.size === 17 && ![...seen].some(id => /proverbs|james|ecclesiastes|psalm/.test(id)));
check('I: reading a passage records nothing', JSON.stringify((await ps('wisdom')).passagesRead) === JSON.stringify(LEGACY.wisdom.passagesRead));
await closeSheet();
await closeSpace();
await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('profiles')); p.me.faithEnabled = true; localStorage.setItem('profiles', JSON.stringify(p)); });
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 });
await openPath('wisdom');
await openSkill('slow_reading');
const all = new Set([await page.locator('[data-testid="passage"]').getAttribute('data-passage')]);
for (let i = 0; i < 24; i++) { await tap('[data-testid="passage-next"]'); all.add(await page.locator('[data-testid="passage"]').getAttribute('data-passage')); }
check('I: with faith on, all 21 passages, the 4 from Scripture among them', all.size === 21 && [...all].filter(id => /proverbs|james|ecclesiastes|psalm/.test(id)).length === 4);
await closeSheet();
await openSkill('find_reflection');
check('I: with faith on, the root offers reading Scripture slowly', /Scripture slowly/.test(await text('[data-testid="faith-develop"]')));
await closeSheet();
await openPath('calm_mind');
await openSkill('find_practice');
check('I: …and Calm Mind offers prayerful stillness, Psalm 46:10 (ASV)', /Psalm 46:10, ASV/.test(await text('[data-testid="faith-develop"]')));
await closeSheet();
await closeSpace();
await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('profiles')); p.me.faithEnabled = false; localStorage.setItem('profiles', JSON.stringify(p)); });
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 });
await openPath('calm_mind');
await openSkill('find_practice');
check('I: with faith off, no faith guidance at all', (await count('[data-testid="faith-develop"]')) === 0 && !/Psalm/.test(await text('[data-testid="skill-sheet"]')));
await closeSheet();

// ══ J. Today and Home ═══════════════════════════════════════════════════════
console.log('\n── J. Today and Home');
await closeSpace();
await gotoTab('Today');
check('J: Today has no Paths row', (await count('[data-testid="today-path-row"]')) === 0 && (await count('.pth-today')) === 0 && !/Paths of Growth/.test(await text('.main-content')));
await openPath('recovery');
await openSkill('find_rest');
await tap('[data-testid="skill-recognize"]');
await closeSheet();
await closeSpace();
await gotoTab('Home');
check('J: Home follows the Path being grown', (await count('[data-testid="home-path-card"][data-path="recovery"]')) === 1 && /1 of 14 skills, 3 open to you/.test(await text('[data-testid="home-path-progress"]')));
await tap('[data-testid="home-path-open"]');
check('J: …and opens straight onto its tree', (await page.getAttribute('[data-testid="paths-space"]', 'data-path')) === 'recovery' && (await count('[data-testid="path-tree"]')) === 1);
check('J: the other Paths keep everything', JSON.stringify((await ps('calm_mind')).sessions) === JSON.stringify(LEGACY.calm_mind.sessions) && (await ps('wisdom')).abilities.read_slowly?.status === 'yes');

// ══ K. No audio, no animation; the keyboard ═════════════════════════════════
console.log('\n── K. No audio, no animation; the keyboard');
await page.waitForSelector('[data-testid="path-tree"] svg');
await openSkill('wind_down_routine');
const motion = await page.evaluate(() => ({
  space: getComputedStyle(document.querySelector('[data-testid="paths-space"]')).animationName,
  sheet: getComputedStyle(document.querySelector('.pth-sheet')).animationName,
  running: document.getAnimations().length,
}));
check('K: nothing in Paths animates: the space, the sheet, and no running animations at all', motion.space === 'none' && motion.sheet === 'none' && motion.running === 0, JSON.stringify(motion));
await closeSheet();
check('K: nothing ever tried to make a sound', (await page.evaluate(() => window.__sound)) === 0);
const labelled = await page.evaluate(() => [...document.querySelectorAll('.pth-node')].every(n => n.getAttribute('role') === 'button' && n.getAttribute('tabindex') === '0'
  && /, (recognized|open to you|opens next|opens later)$/.test(n.getAttribute('aria-label'))));
check('K: every skill is a labelled button, reachable by keyboard', labelled);
await page.locator('[data-testid="skill-energy_check"]').focus();
await page.keyboard.press('Enter'); await page.waitForTimeout(150);
check('K: a skill opens from the keyboard', /Energy check/.test(await text('.pth-sk-name')));
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
check('K: Escape closes the sheet first…', (await count('.pth-sheet')) === 0 && (await count('[data-testid="paths-space"]')) === 1);
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
check('K: …then the space', (await count('[data-testid="paths-space"]')) === 0);

// ══ L. Profiles, backups, offline, widths ═══════════════════════════════════
console.log('\n── L. Profiles, backups, offline, widths');
check('L: the other profile is still untouched', JSON.stringify((await store('profiles')).girlfriend) === gfBefore);
await gotoTab('Settings');
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.locator('button', { hasText: 'Export / Backup Data' }).click(),
]);
const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
const xp = exported.profiles?.me?.paths || {};
check('L: a backup carries every Path, its notes and its old fields', xp.focus === 'recovery' && xp.calm_mind?.reflections?.length === 1 && xp.calm_mind?.stage?.id === 'establish'
  && xp.wisdom?.abilities?.read_slowly?.status === 'yes' && xp.recovery?.abilities?.find_rest?.status === 'yes');
const old = { ...exported, profiles: { ...exported.profiles, me: { ...exported.profiles.me } } };
delete old.profiles.me.paths;
await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
await page.waitForTimeout(2600);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('L: an older backup without Paths restores with no error, inviting again', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1 && !(await paths()));
await gotoTab('Settings');
await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'new.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
await page.waitForTimeout(2600);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('L: restoring the backup brings every Path back exactly', JSON.stringify(await paths()) === JSON.stringify(exported.profiles.me.paths));
await context.setOffline(true);
await openPath('wisdom');
await openSkill('evening_review');
check('L: offline, the trees and their guidance are all there (they ship with the app)', /Evening review/.test(await text('.pth-sk-name')) && /Make it enjoyable/.test(await text('[data-testid="skill-sheet"]')));
await closeSheet();
await context.setOffline(false);
await closeSpace();
await gotoTab('Settings');
const dz = await page.evaluate(() => document.querySelector('#root').textContent);
check('L: Delete All Data says it removes Paths', /experiments and Paths for this profile/.test(dz));

const overflow = () => page.evaluate(() => { const el = document.querySelector('[data-testid="paths-space"]'); return el ? el.scrollWidth - el.clientWidth : 0; });
// Every name on the open tree: at most the two lines a tier has room for, and
// clear of every skill, branch and other name.
const treeClashes = () => page.evaluate(() => {
  const box = (el) => el.getBoundingClientRect();
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const labels = [...document.querySelectorAll('.pth-label')].map(g => ({ text: [...g.querySelectorAll('text')].map(t => t.textContent).join(' '), lines: g.querySelectorAll('text').length, b: box(g.querySelector('.pth-plate')) }));
  const shapes = [...document.querySelectorAll('.pth-node')].map(g => box(g.querySelector(g.dataset.status === 'open' ? '.pth-ring' : '.pth-body')));
  const pills = [...document.querySelectorAll('.pth-pill rect')].map(box);
  const out = [];
  labels.forEach((l, i) => {
    if (l.lines > 2) out.push(`"${l.text}" takes ${l.lines} lines`);
    if (shapes.some(s => hit(l.b, s))) out.push(`"${l.text}" touches a skill`);
    if (pills.some(p => hit(l.b, p))) out.push(`"${l.text}" touches a branch`);
    labels.slice(i + 1).forEach(m => { if (hit(l.b, m.b)) out.push(`"${l.text}" touches "${m.text}"`); });
  });
  return out;
});
for (const w of [320, 390, 430]) {
  await page.setViewportSize({ width: w, height: 844 });
  const clashes = [];
  for (const id of ['calm_mind', 'recovery', 'wisdom']) {
    await openPath(id);
    clashes.push(...(await treeClashes()).map(c => `${id}: ${c}`));
  }
  check(`L: ${w}px — on all three trees every name takes at most two lines and touches no skill, branch or other name`, clashes.length === 0, clashes.join('; '));
  if (w === 320) {
    check('L: …a long name the tree shortens keeps its full name for screen readers and on its sheet', /Step back when it matters/.test(await page.locator('[data-testid="skill-perspective"]').getAttribute('aria-label'))
      && /Step back/.test(await page.evaluate(() => [...document.querySelectorAll('.pth-label')].map(g => g.textContent).join('|')))
      && await (async () => { await openSkill('perspective'); const n = await text('.pth-sk-name'); await closeSheet(); return /Step back when it matters/.test(n); })());
  }
  await closeSpace();
}
for (const w of [320, 390, 430]) {
  await page.setViewportSize({ width: w, height: 844 });
  await openPath('calm_mind');
  const treeW = await overflow();
  const fits = await page.evaluate(() => {
    const svg = document.querySelector('.pth-tree');
    const box = svg.getBoundingClientRect();
    return box.width <= window.innerWidth + 0.5 && [...svg.querySelectorAll('.pth-label rect')].every(r => { const b = r.getBoundingClientRect(); return b.left >= -0.5 && b.right <= window.innerWidth + 0.5; });
  });
  await openSkill('stay_with');
  const sheetW = await page.evaluate(() => { const s = document.querySelector('.pth-sheet'); return s.scrollWidth - s.clientWidth; });
  await closeSheet();
  await tap('[data-testid="paths-back"]');
  const libW = await overflow();
  await closeSpace();
  const pageW = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`L: ${w}px — the library, the tree, every name on it, a skill sheet and Home fit`, treeW <= 1 && fits && sheetW <= 1 && libW <= 1 && pageW <= 1, `${treeW}/${fits}/${sheetW}/${libW}/${pageW}`);
}
await page.setViewportSize({ width: 390, height: 844 });

check('F (final): after everything, Lifetime XP is unchanged', (await lifetime()) === before.lifetime);
check('no page errors throughout',
  errors.filter(e => !/favicon|manifest|service worker|404|Failed to fetch|ERR_INTERNET_DISCONNECTED/i.test(e)).length === 0,
  errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter(x => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
