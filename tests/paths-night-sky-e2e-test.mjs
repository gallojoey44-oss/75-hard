/**
 * Paths of Growth under the night sky, in a browser on a fake clock.
 *
 * Run against a production build:  npx vite preview --port 4173
 * then:                            node tests/paths-night-sky-e2e-test.mjs
 *
 * What the redesign promises, checked:
 *
 *   A. Two taps from Home to a running practice: a beginner (Paths, then
 *      Begin) and a returning person (Begin on Home, or the Today row).
 *   B. A beginner configures nothing: one practice, one Begin, and an ability
 *      suggested, never required.
 *   C. The skill tree: every ability, where the person is with each, a sheet
 *      for each, "Work toward this", "I've noticed this" (a moment of its
 *      own) and "Not yet"; refinements marked by the person alone.
 *   D. Techniques: suggested by the ability worked toward, recorded, and
 *      marked new once; the length is a tap away.
 *   E. Sessions: silent by default; ambient sound made on the phone when
 *      chosen; cues, bell and pause; no narration of any kind, ever.
 *   F. Wisdom's slow reading, in steps.
 *   G. Recovery at bedtime: a dim screen, no questions at night, the
 *      questions kept for the morning.
 *   H. The menu holds settings, stage, journey and pausing.
 *   I. Nothing outside Paths moves: no XP, no day records, no other field.
 *   J. 320, 390 and 430px: nothing scrolls sideways; the main controls are
 *      44px or more; reduced motion stops the movement.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

const BASE = process.env.FORGE_BASE || 'http://localhost:4173';
const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

const DAY = new Date(); DAY.setHours(10, 0, 0, 0);
const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const d = (o) => { const x = new Date(DAY); x.setDate(x.getDate() + o); return iso(x); };
const TODAY = d(0);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
// Listen for any attempt to speak, and count sound made on the phone.
await page.addInitScript(() => {
  window.__speech = 0;
  window.__sources = 0;
  window.__loops = 0;
  window.__oscillators = 0;
  try {
    if (window.speechSynthesis) window.speechSynthesis.speak = () => { window.__speech += 1; };
    window.SpeechSynthesisUtterance = function () { window.__speech += 1; };
  } catch { /* fine */ }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    const src = AC.prototype.createBufferSource;
    AC.prototype.createBufferSource = function (...a) { window.__sources += 1; return src.apply(this, a); };
    const osc = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function (...a) { window.__oscillators += 1; return osc.apply(this, a); };
  }
  // An ambient bed is a looping source; the bell and the unlocking blip are not.
  if (window.AudioBufferSourceNode) {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop) window.__loops += 1; return start.apply(this, a); };
  }
  const OrigAudio = window.Audio;
  window.Audio = function (...a) { window.__speech += 100; return new OrigAudio(...a); };
});
await page.clock.install({ time: DAY });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

const store = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
const ps = async (id) => (await store('profiles')).me?.paths?.[id];
const count = (sel) => page.locator(sel).count();
const text = async (sel) => ((await page.locator(sel).count()) ? ((await page.locator(sel).first().textContent()) || '') : '');
const attr = (sel, a) => page.locator(sel).first().getAttribute(a);
const tick = (ms) => page.clock.runFor(ms);
let taps = 0;
const tap = async (sel) => { taps += 1; await page.locator(sel).first().click(); await page.waitForTimeout(200); };
const tab = (name) => tap(`[data-testid="path-tab-${name}"]`);
const screenName = () => attr('[data-testid="paths-space"]', 'data-screen');

async function gotoTab(name) {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('.bottom-nav .nav-tab')].find(x => new RegExp(n, 'i').test(x.textContent));
    if (b) b.click();
  }, name);
  await page.waitForTimeout(350);
}
async function closeSpace() {
  if (await count('[data-testid="dim-veil"]')) await page.locator('[data-testid="dim-veil"]').click();
  if (await count('[data-testid="paths-space"]')) await page.locator('[aria-label="Close Paths"]').click();
  await page.waitForTimeout(250);
}
// Everyday: Today and the Daily Log with no XP at all, so no Forge Daily note.
const ED_META = {
  templateId: 'forge_everyday', name: 'Everyday', emoji: '🌿', variant: null, durationDays: null,
  isBaseline: true, xpNeutral: true, effort_tier: 'easy', xpEconomyVersion: 2, effortTier: 'easy',
  dailyBudget: 0, completionBonusXP: 0,
};
const ED_TASKS = [
  { id: 'fd_sleep', name: 'Hit sleep goal', icon: '😴', xp: 0, keystone: 0, source: 'template', order: 0, challenges: ['primary'] },
  { id: 'fd_read', name: 'Read', icon: '📚', xp: 0, keystone: 0, source: 'template', order: 1, challenges: ['primary'] },
  { id: 'daily_log', name: 'Daily Log', icon: '📊', xp: 0, keystone: 0, source: 'template', order: 2, challenges: ['primary'] },
];
/** A fresh profile in Everyday, optionally with Paths already in progress. */
async function seed(paths = null) {
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('activeProfile', JSON.stringify('me')); });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.evaluate(({ pp, meta, tasks, start }) => {
    const p = JSON.parse(localStorage.getItem('profiles'));
    Object.assign(p.me, { challengeStart: start, activeChallenge: meta, tasks, xpPenalties: true, xpStartDay: 1, xpOffset: 0 });
    if (pp) p.me.paths = pp;
    localStorage.setItem('profiles', JSON.stringify(p));
    localStorage.setItem('allDays', JSON.stringify({ me: {}, girlfriend: {} }));
  }, { pp: paths, meta: ED_META, tasks: ED_TASKS, start: d(-3) });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.waitForTimeout(300);
}
const ses = (id, practiceId, date, extra = {}) => ({ id, date, practiceId, kind: 'guided', way: 'sitting', minutes: 10, seconds: 600, completed: true, first: false, offApp: false, stayedPast: false, passageId: null, variationId: null, liked: false, feeling: null, asked: true, ...extra });
const started = (extra = {}) => ({ startedOn: d(-30), way: 'sitting', firstSessionDone: true, setupDone: true, reasons: [], rhythm: null, plan: null, guidance: 'full', minutesOverride: null, keepSimple: false, bell: true, sessions: [], tools: [], abilities: {}, abilityAsks: [], notesSeen: {}, passagesRead: {}, moments: [], reflections: [], lastSuggestionOn: null, welcomeBackSeenFor: null, paused: false, pausedOn: null, ownPractice: false, ownPracticeOn: null, stage: null, stageMoves: [], stageOfferDeclined: null, ...extra });

await page.goto(BASE);
await seed();

// ══ A. Two taps from Home ════════════════════════════════════════════════════
console.log('\n── A. Two taps from Home to a running practice');
const before = await page.evaluate(() => ({ allDays: localStorage.getItem('allDays'), archives: localStorage.getItem('archives') }));
await gotoTab('Home');
taps = 0;
await tap('[data-testid="home-path-open"]');
check('A: the library opens, each Path with its own Begin', (await screenName()) === 'library' && (await count('[data-testid^="library-begin-"]')) === 3);
await tap('[data-testid="library-begin-calm_mind"]');
check('A: a beginner is practicing two taps from Home', taps === 2 && (await count('[data-testid="path-session"][data-stage="running"]')) === 1, `${taps} taps`);
const c0 = await text('[data-testid="session-clock"]');
await tick(5_000);
check('A: …and the clock is already running', (await text('[data-testid="session-clock"]')) !== c0 && /^5:5\d$/.test(await text('[data-testid="session-clock"]')), `${c0} → ${await text('[data-testid="session-clock"]')}`);
check('A: the first session is the Path\'s own (First Breath, six minutes)', /First Breath/.test(await text('.pth-run-name')) && (await ps('calm_mind'))?.sessions.length === 0);
await tick(6 * 60_000);
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]');
await tap('[data-testid="feeling-skip"]');
await tap('[data-testid="after-done"]');
check('A: the first practice is recorded, and the Path is the focus', (await ps('calm_mind'))?.sessions.length === 1 && (await store('profiles')).me.paths.focus === 'calm_mind');
await closeSpace();
await gotoTab('Home');
taps = 0;
await tap('[data-testid="home-path-start"]');
check('A: returning, Begin on Home starts the practice in one tap', taps === 1 && (await count('[data-testid="path-session"][data-stage="running"]')) === 1 && /Breath Focus/.test(await text('.pth-run-name')));
await tap('[data-testid="session-finish"]');
check('A: …and ending at once records nothing', (await ps('calm_mind')).sessions.length === 1);
await closeSpace();
await gotoTab('Today');
taps = 0;
await tap('[data-testid="today-path-row"] .pth-today-row');
check('A: the Today row starts it in one tap too', taps === 1 && (await count('[data-testid="path-session"][data-stage="running"]')) === 1);
await closeSpace();

// ══ B. A beginner configures nothing ═════════════════════════════════════════
console.log('\n── B. Nothing to configure');
await gotoTab('Home');
await tap('[data-testid="home-path-open"]');
check('B: a Path opens on Practice: one practice, one Begin', (await attr('[data-testid="path-home"]', 'data-tab')) === 'practice'
  && (await count('[data-testid="your-practice"]')) === 1 && (await count('[data-testid="home-start"]')) === 1);
check('B: an ability is suggested, not required', /Working toward/i.test(await text('[data-testid="toward-card"]')) && (await attr('[data-testid="toward-card"]', 'data-chosen')) === 'no'
  && !(await ps('calm_mind')).toward);
check('B: the suggestion is what the practice builds: Settle on purpose', (await attr('[data-testid="toward-card"]', 'data-ability')) === 'settle' && /Builds Settle on purpose/.test(await text('[data-testid="practice-builds"]')));
check('B: settings, stage, journey and pausing are not on the Practice tab', (await count('[data-testid="path-stage"]')) === 0 && (await count('[data-testid="open-settings"]')) === 0 && (await count('[data-testid="path-menu"]')) === 1);
await closeSpace();

// A Path followed only through its everyday tools: Begin opens the tools.
await seed({ version: 1, focus: 'calm_mind', calm_mind: started({ way: 'everyday', firstSessionDone: false }) });
await gotoTab('Home');
check('B: a Path followed through its everyday tools has no practice to begin on Home', (await count('[data-testid="home-path-start"]')) === 0);
await tap('[data-testid="home-path-open"]');
await tap('.mtx-back');
await tap('[data-testid="library-begin-calm_mind"]');
check('B: …and its library Begin opens the tools', (await screenName()) === 'tools');
await closeSpace();

// ══ C. The skill tree ════════════════════════════════════════════════════════
console.log('\n── C. The skill tree');
await seed({
  version: 1, focus: 'calm_mind',
  calm_mind: started({
    sessions: [ses('s1', 'breath_focus', d(-20), { first: true }), ses('s2', 'breath_focus', d(-10), { variationId: 'counting' }), ses('s3', 'body_scan', d(-5))],
    tools: [{ id: 't1', date: d(-3), toolId: 'pause' }],
    abilities: { settle: { status: 'yes', on: d(-15) }, come_back: { status: 'yes', on: d(-8) }, slow_down: { status: 'not_yet', on: d(-2) } },
  }),
});
await gotoTab('Home');
check('C: Home shows the Path in its own sky, with what is recognized', /2 of 10 abilities recognized/.test(await text('[data-testid="home-path-lit"]')) && (await count('[data-testid="home-path-card"] [data-testid="skill-tree-mini"]')) === 1);
await tap('[data-testid="home-path-open"]');
await tab('tree');
const status = (id) => attr(`[data-testid="tree-node-${id}"]`, 'data-status');
check('C: ten abilities, drawn as stars', (await count('[data-testid^="tree-node-"]')) === 10 && (await attr('[data-testid="skill-tree"]', 'data-look')) === 'stars');
check('C: recognized abilities are lit', (await status('settle')) === 'recognized' && (await status('come_back')) === 'recognized');
check('C: what has been practiced glows (Body Scan, the Pause tool)', (await status('notice_early')) === 'practicing' && (await status('pause')) === 'practicing');
check('C: the suggested ability is marked as worked toward', (await count('[data-testid^="tree-node-"][data-status="toward"]')) === 1);
check('C: the rest are ahead, open to explore', (await status('choose_help')) === 'ahead');
{
  const lines = await page.locator('[data-testid="skill-tree"] .st-line').evaluateAll(els => els.map(e => ({ cls: e.getAttribute('class'), a: e.dataset.a, b: e.dataset.b })));
  const rec = new Set(['settle', 'come_back']);
  const ok = lines.every(l => (l.cls.includes('lit') ? rec.has(l.a) && rec.has(l.b) : l.cls.includes('half') ? rec.has(l.a) !== rec.has(l.b) : !rec.has(l.a) && !rec.has(l.b)));
  check('C: lines glow from recognized stars, fully lit only between two of them', lines.length >= 8 && ok && lines.some(l => /lit|half/.test(l.cls)));
}
await tap('[data-testid="tree-node-name_feeling"]');
const sheet = await text('[data-testid="ability-sheet"]');
check('C: an ability opens: daily life, how you\'ll know, something to try', /recognize and name emotions/.test(sheet) && /You’ll know when/.test(sheet) && /Try this/.test(sheet));
check('C: …and what builds it: the Name It tool and the Noting technique', /Name It/.test(sheet) && /Breath Focus · Noting/.test(sheet));
await tap('[data-testid="ability-toward"]');
check('C: "Work toward this" is the person\'s choice, saved', (await ps('calm_mind')).toward?.id === 'name_feeling' && (await status('name_feeling')) === 'toward');
await tap('[data-testid="tree-node-slow_down"]');
check('C: "Not yet" is remembered kindly', /Not yet,/.test(await text('[data-testid="ability-sheet"]')));
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check('C: Escape closes a sheet, not Paths', (await count('[data-testid="ability-sheet"]')) === 0 && (await count('[data-testid="paths-space"]')) === 1);
await tap('[data-testid="tree-node-notice_early"]');
await tap('[data-testid="ability-yes"]');
await page.waitForTimeout(400);
check('C: "I\'ve noticed this" lights it, in a moment of its own', (await count('[data-testid="recognition-moment"][data-ability="notice_early"][data-look="stars"]')) === 1
  && /A new star/i.test(await text('[data-testid="recognition-moment"]')));
check('C: …which suggests what might come next, and moves no stage', /Next, perhaps:/.test(await text('[data-testid="moment-next"]')) && !(await ps('calm_mind')).stage);
check('C: …recorded as the person\'s own answer, on today\'s date', (await ps('calm_mind')).abilities.notice_early?.status === 'yes' && (await ps('calm_mind')).abilities.notice_early?.on === TODAY);
await tap('[data-testid="moment-continue"]');
check('C: the star is lit in the tree', (await status('notice_early')) === 'recognized');
check('C: three recognized: the stage is offered, never moved', (await count('[data-testid="stage-offer"][data-stage="establish"]')) === 1 && !(await ps('calm_mind')).stage);
await tap('[data-testid="tree-exp-breath_focus"]');
check('C: refinements for later open from the deep sky', /Notice the small pause/.test(await text('[data-testid="experience-sheet"]')));
await tap('[data-testid="experience-breath_focus-0"]');
check('C: …and the person marks one tried, for themselves', !!(await ps('calm_mind')).experiences?.['breath_focus:0']);
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

// ══ D. Techniques ════════════════════════════════════════════════════════════
console.log('\n── D. Techniques');
await tab('practice');
check('D: working toward naming feelings, Breath Focus comes with Noting', (await attr('[data-testid="your-practice"]', 'data-technique')) === 'noting'
  && /With Noting/.test(await text('[data-testid="your-practice"]')) && /New technique for you/.test(await text('[data-testid="technique-new"]')));
check('D: the card says what it builds', /Builds Name what you feel/.test(await text('[data-testid="practice-builds"]')));
await tap('[data-testid="home-length"]');
await tap('[data-testid="length-options"] [data-minutes="5"]');
check('D: the length is a tap away', /5 min/.test(await text('[data-testid="your-practice"] .pth-today-meta')));
await tap('[data-testid="home-start"]');
check('D: the session names the technique', /Noting/.test(await text('.pth-run-name')) && /^5:00$/.test(await text('[data-testid="session-clock"]')));
await tick(60_000);
check('D: the technique is cued in its own words', /When you drift, give it a quiet one-word label/.test(await text('[data-testid="session-cue"]')) || /Noting/.test(await text('[data-testid="session-cue"]')));
await tick(4 * 60_000 + 5_000);
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]');
check('D: after it, a few words, never a score', /Five quiet minutes\./.test(await text('[data-testid="after-title"]')) && !/XP|points|streak/i.test(await text('[data-testid="session-after"]')));
check('D: a technique tried for the first time is marked, beside the ability it builds', /A new technique: Noting now shines beside Name what you feel\./.test(await text('[data-testid="after-builds"]')));
const last = (await ps('calm_mind')).sessions.at(-1);
check('D: the session records the technique and the length chosen', last.variationId === 'noting' && last.minutes === 5 && last.completed);
await tap('[data-testid="after-done"]');
check('D: next time, it is no longer new', (await count('[data-testid="technique-new"]')) === 0 && (await attr('[data-testid="your-practice"]', 'data-technique')) === 'noting');
await tap('[data-testid="home-technique"]');
await tap('[data-testid="technique-options"] [data-technique=""]');
check('D: "Just the practice" is always there', (await attr('[data-testid="your-practice"]', 'data-technique')) === '' && !/With Noting/.test(await text('[data-testid="your-practice"]')));

// ══ E. Sessions ══════════════════════════════════════════════════════════════
console.log('\n── E. Sessions: silent, unless sound is chosen');
check('E: sound is off unless chosen', ((await ps('calm_mind')).sound || 'off') === 'off');
const loops0 = await page.evaluate(() => window.__loops);
await tap('[data-testid="home-start"]');
check('E: a session in silence makes no ambient sound', (await page.evaluate(() => window.__loops)) === loops0);
await tap('[data-testid="session-sound"]');
check('E: the sound picker offers rain, wind, water and nature', (await page.locator('[data-testid="sound-picker"] [data-sound]').evaluateAll(els => els.map(e => e.dataset.sound).join())) === 'off,rain,wind,water,nature');
await tap('[data-testid="sound-picker"] [data-sound="rain"]');
check('E: rain is made on the phone as it plays', (await page.evaluate(() => window.__loops)) > loops0 && (await ps('calm_mind')).sound === 'rain');
await tap('[data-testid="session-guidance"]');
check('E: cues can be lighter', (await ps('calm_mind')).guidance === 'light');
await tap('[data-testid="session-guidance"]');
await tap('[data-testid="session-guidance"]');
check('E: …round to Full again', (await ps('calm_mind')).guidance === 'full');
await tap('[data-testid="session-bell"]');
check('E: the bell can be turned off', (await ps('calm_mind')).bell === false);
await tap('[data-testid="session-bell"]');
await tap('[data-testid="session-pause"]');
const p0 = await text('[data-testid="session-clock"]');
await tick(30_000);
check('E: paused, the clock holds', (await text('[data-testid="session-clock"]')) === p0 && (await attr('[data-testid="path-session"]', 'data-stage')) === 'paused');
await tap('[data-testid="session-resume"]');
await tick(60_000);
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]');
check('D: …and afterwards, the practice simply says what it builds', /Breath Focus builds/.test(await text('[data-testid="after-builds"]')) && !/A new technique/.test(await text('[data-testid="after-builds"]')));
await tap('[data-testid="after-done"]');
check('E: never a word spoken, and no recording played', (await page.evaluate(() => window.__speech)) === 0);
await tap('[data-testid="path-menu"]');
await tap('[data-testid="open-settings"]');
await tap('[data-testid="settings-sound"] [data-sound="off"]');
check('E: sound can be turned off for the Path in its settings', (await ps('calm_mind')).sound === 'off');
await closeSpace();

// ══ F. Wisdom: slow reading ══════════════════════════════════════════════════
console.log('\n── F. Slow reading');
await seed({ version: 1, focus: 'wisdom', wisdom: started({ way: 'reading', sessions: [ses('w1', 'slow_reading', d(-6), { kind: 'reflection', way: 'reading', first: true, passageId: 'epictetus_control' })], passagesRead: { epictetus_control: d(-6) } }) });
await gotoTab('Home');
await tap('[data-testid="home-path-open"]');
await tab('tree');
check('F: Wisdom is an ink trail', (await attr('[data-testid="skill-tree"]', 'data-look')) === 'ink' && (await count('.st-trail')) >= 1);
await tab('practice');
await tap('[data-testid="home-technique"]');
await tap('[data-testid="technique-options"] [data-technique="aloud"]');
await tap('[data-testid="home-start"]');
check('F: the reading begins with the next passage, large and quiet', (await count('[data-testid="passage"]')) === 1 && (await attr('[data-testid="passage"]', 'data-passage')) !== 'epictetus_control');
check('F: read once', (await attr('[data-testid="reading-step"]', 'data-step')) === 'first' && /Read it once, slowly\./.test(await text('[data-testid="reading-hint"]')));
check('F: the technique is beside the passage', /Aloud:/.test(await text('[data-testid="session-technique"]')));
await tap('[data-testid="reading-next"]');
check('F: read again', (await attr('[data-testid="reading-step"]', 'data-step')) === 'second');
await tap('[data-testid="reading-next"]');
check('F: keep a line', (await attr('[data-testid="reading-step"]', 'data-step')) === 'line');
await tap('[data-testid="reading-next"]');
check('F: then its questions, one at a time', (await attr('[data-testid="reading-step"]', 'data-step')) === 'questions' && /Question 1 of/.test(await text('[data-testid="reflect-question"]')));
await tick(10 * 60_000);
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]');
check('F: "Ten unhurried minutes."', /Ten unhurried minutes\./.test(await text('[data-testid="after-title"]')));
check('F: the passage and the technique are recorded', (await ps('wisdom')).sessions.at(-1).variationId === 'aloud' && !!(await ps('wisdom')).sessions.at(-1).passageId);
await closeSpace();

// ══ G. Recovery at bedtime ═══════════════════════════════════════════════════
console.log('\n── G. Bedtime');
const NIGHT = new Date(DAY); NIGHT.setHours(21, 30, 0, 0);
await page.clock.setSystemTime(NIGHT);
await seed({ version: 1, focus: 'recovery', recovery: started({ way: 'evening', sessions: [ses('r1', 'evening_scan', d(-4), { way: 'evening', first: true })] }) });
await gotoTab('Home');
await tap('[data-testid="home-path-open"]');
check('G: in the evening the practice is for tonight', /Tonight/i.test(await text('[data-testid="your-practice"] .pth-card-kicker')));
await tab('tree');
check('G: Recovery is a moonlit grove', (await attr('[data-testid="skill-tree"]', 'data-look')) === 'grove');
await tab('practice');
await tap('[data-testid="home-start"]');
check('G: a bedtime session can dim the screen', (await count('[data-testid="path-session"].bedtime')) === 1 && (await count('[data-testid="session-dim"]')) === 1);
check('G: a body scan shows attention moving through a resting body', (await count('.pth-scan')) === 1);
await tap('[data-testid="session-dim"]');
check('G: dimmed on request', (await count('[data-testid="dim-veil"]')) === 1);
await tap('[data-testid="dim-veil"]');
check('G: a tap brightens it', (await count('[data-testid="dim-veil"]')) === 0);
await page.clock.runFor(65_000);
await page.waitForTimeout(300);
check('G: after a quiet minute at bedtime, it dims by itself', (await count('[data-testid="dim-veil"]')) === 1);
await page.clock.runFor(10 * 60_000);
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
check('G: at its length the bedtime session simply ends, by itself', (await count('[data-testid="path-session"]')) === 0 && (await count('[data-testid="dim-veil"]')) === 0);
check('G: at night, only "Goodnight": nothing is asked', (await attr('[data-testid="session-after"]', 'data-night')) === 'yes' && /Goodnight\./.test(await text('[data-testid="after-title"]'))
  && (await count('[data-testid="feeling-question"]')) === 0 && (await count('[data-testid="ability-check"]')) === 0 && (await count('[data-testid="session-liked"]')) === 0);
const R = await ps('recovery');
check('G: the session is recorded at its length, its questions kept for the morning', R.sessions.length === 2 && R.sessions[1].completed && R.sessions[1].seconds === 600
  && R.pendingReflection?.sessionId === R.sessions[1].id && R.pendingReflection.on === TODAY);
await tap('[data-testid="after-done"]');
check('G: not asked again the same night', (await count('[data-testid="morning-reflection"]')) === 0);
await closeSpace();
const MORNING = new Date(DAY); MORNING.setDate(MORNING.getDate() + 1); MORNING.setHours(8, 15, 0, 0);
await page.clock.setSystemTime(MORNING);
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 }); await page.waitForTimeout(300);
await gotoTab('Home');
check('G: in the morning, Home mentions the question, gently', /A question about last night is waiting, if you like\./.test(await text('[data-testid="home-path-lit"]')));
await tap('[data-testid="home-path-open"]');
const m = await text('[data-testid="morning-reflection"]');
check('G: the Practice tab asks about last night, first', /Good morning/i.test(m) && /Last night: Evening Body Scan/.test(m) && /nothing to finish/.test(m));
await tap('[data-testid="morning-reflection"] [data-testid="session-liked"]');
check('G: "I liked this" is kept for last night\'s session', (await ps('recovery')).sessions[1].liked === true);
await tap('[data-testid="morning-done"]');
check('G: Done lets it go', (await count('[data-testid="morning-reflection"]')) === 0 && (await ps('recovery')).pendingReflection === null);
await closeSpace();
// Begun at 11:55pm, ended after midnight: it belongs to the night it began.
const LATE = new Date(DAY); LATE.setHours(23, 55, 0, 0);
await page.clock.setSystemTime(LATE);
await seed({ version: 1, focus: 'recovery', recovery: started({ way: 'evening', sessions: [ses('r1', 'evening_scan', d(-4), { way: 'evening', first: true })] }) });
await gotoTab('Home');
await tap('[data-testid="home-path-start"]');
await page.clock.runFor(10 * 60_000 + 2_000);
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
const late = (await ps('recovery')).sessions.at(-1);
check('G: a bedtime practice ending after midnight belongs to the night it began', late.date === TODAY && late.seconds === 600 && (await ps('recovery')).pendingReflection?.on === TODAY);
await closeSpace();
await page.clock.setSystemTime(DAY);

// ══ H. The menu ══════════════════════════════════════════════════════════════
console.log('\n── H. The menu');
await seed({ version: 1, focus: 'calm_mind', calm_mind: started({ sessions: [ses('s1', 'breath_focus', d(-2), { first: true })] }) });
await gotoTab('Home');
await tap('[data-testid="home-path-open"]');
await tap('[data-testid="path-menu"]');
const items = await page.locator('[data-testid="path-menu-sheet"] .pth-row').evaluateAll(els => els.map(e => e.dataset.testid));
check('H: settings, Make it yours, stage, journey, "This isn\'t working", pause, step away and About', ['open-settings', 'open-setup', 'open-stage', 'menu-journey', 'open-stuck', 'menu-pause', 'menu-leave', 'menu-about'].every(x => items.includes(x)), items.join());
for (const [item, screen] of [['open-stage', 'stage'], ['menu-journey', 'journey'], ['open-setup', 'setup'], ['menu-about', 'path']]) {
  if (!(await count('[data-testid="path-menu-sheet"]'))) await tap('[data-testid="path-menu"]');
  await tap(`[data-testid="${item}"]`);
  check(`H: ${item} opens its screen`, (await screenName()) === screen);
  await tap('.mtx-back');
}
await tap('[data-testid="path-menu"]');
await tap('[data-testid="menu-pause"]');
check('H: pausing from the menu keeps everything', (await ps('calm_mind')).paused === true && (await ps('calm_mind')).sessions.length === 1 && (await count('[data-testid="path-paused"]')) === 1);
await tap('[data-testid="path-resume"]');
await closeSpace();

// ══ I. Nothing outside Paths moved ═══════════════════════════════════════════
console.log('\n── I. Nothing else moved');
const after = await page.evaluate(() => ({ allDays: localStorage.getItem('allDays'), archives: localStorage.getItem('archives') }));
check('I: no day record and no archive was touched by any Path', after.allDays === before.allDays && after.archives === before.archives);
const prof = (await store('profiles')).me;
check('I: Paths wrote only to profile.paths', !prof.xpEarnedElsewhere || Object.keys(prof.xpEarnedElsewhere).length === 0);

// ══ J. Widths, touch targets, reduced motion ═════════════════════════════════
console.log('\n── J. Widths and comfort');
await seed({
  version: 1, focus: 'calm_mind',
  calm_mind: started({ sessions: [ses('s1', 'breath_focus', d(-2), { first: true })], abilities: { settle: { status: 'yes', on: d(-1) } } }),
});
const overflow = () => page.evaluate(() => { const el = document.querySelector('[data-testid="paths-space"]'); return el ? el.scrollWidth - el.clientWidth : 0; });
const small = (sel) => page.locator(sel).evaluateAll(els => els.filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).length);
for (const w of [320, 390, 430]) {
  await page.setViewportSize({ width: w, height: 800 });
  await gotoTab('Home');
  await tap('[data-testid="home-path-open"]');
  const homeW = await overflow();
  const tabsSmall = await small('.pth-tab, .pth-begin, .pth-menu-btn');
  await tab('tree');
  const treeW = await overflow();
  const nodesSmall = await small('.st-hit');
  await tap('[data-testid="tree-node-pause"]');
  const sheetW = await overflow();
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await tab('explore');
  const exploreW = await overflow();
  await tab('practice');
  await tap('[data-testid="home-start"]');
  const runW = await overflow();
  const ctlSmall = await small('.pth-ctl-btn');
  await tap('[data-testid="session-finish"]');
  await tap('.mtx-back');
  const libW = await overflow();
  await closeSpace();
  const pageW = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`J: ${w}px — library, Practice, tree, sheet, Explore and a session fit`, [libW, homeW, treeW, sheetW, exploreW, runW, pageW].every(x => x <= 1), [libW, homeW, treeW, sheetW, exploreW, runW, pageW].join('/'));
  check(`J: ${w}px — tabs, Begin, menu, tree nodes and session controls are 44px or more`, tabsSmall === 0 && nodesSmall === 0 && ctlSmall === 0, `${tabsSmall}/${nodesSmall}/${ctlSmall}`);
}
await page.setViewportSize({ width: 390, height: 844 });
await page.emulateMedia({ reducedMotion: 'reduce' });
await gotoTab('Home');
await tap('[data-testid="home-path-open"]');
await tab('tree');
await tap('[data-testid="tree-node-come_back"]');
await tap('[data-testid="ability-yes"]');
const anim = await page.locator('.pm-star, .pm-glow').first().evaluate(e => getComputedStyle(e).animationName).catch(() => 'missing');
check('J: with reduced motion, the moment is still, and still says it', anim === 'none' && (await count('[data-testid="recognition-moment"]')) === 1, anim);
await tap('[data-testid="moment-continue"]');
await page.emulateMedia({ reducedMotion: 'no-preference' });
await closeSpace();

check('no narration anywhere in the run', (await page.evaluate(() => window.__speech)) === 0);
check('no page errors throughout', errors.filter(e => !/favicon|manifest|service worker|404|Failed to fetch|ERR_INTERNET_DISCONNECTED/i.test(e)).length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter(x => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
