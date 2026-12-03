/**
 * Paths of Growth in a browser, on a fake clock: one framework, three Paths.
 *
 * Run against a production build:  npx vite preview --port 4173
 * then:                            node tests/paths-e2e-test.mjs
 *
 * The headline assertions are the ones the design promises: there is no
 * default Path, every Path runs on the same screens, and every Path action
 * leaves XP, rank, habits, day records and archives exactly as they were.
 *
 *   A. Home invites into a library of three, with nothing chosen.
 *   B. Wisdom first: the Forge Daily note, a reading that begins as it opens
 *      (read, read again, keep a line, then questions), a note, "How was
 *      that?", Make it yours with a rhythm and a plan.
 *   C. XP, rank, habits, day records and archives are byte-for-byte unchanged.
 *   D. Home and Today follow the Path in focus, with no checkbox; a rhythm day.
 *   E. Recovery while Wisdom is the focus: asked, kept, a guided first session.
 *   F. Recovery's activities: a timed walk, and one done on your own.
 *   G. Calm Mind, made the focus: its first session follows its script.
 *   H. Focus, pause and stepping away lose nothing.
 *   I. Tools: an ability check, a moment, nothing tapped kept.
 *   J. Abilities move the stage; the journey keeps milestones and reflections.
 *   K. Understanding; "This isn't working"; welcome back after a gap.
 *   L. Faith; Keep it simple; the other profile untouched.
 *   M. Backups carry every Path; an old backup restores; offline works.
 *   N. Delete All Data names Paths.  O. 320, 390 and 430px.
 *
 * Inside a Path there are three tabs (Practice, Skill tree, Explore) and a
 * menu (⋯) for settings, the stage, the journey and pausing. Begin starts a
 * practice at once; the practice card already said what it is.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFile } from 'node:fs/promises';

const BASE = process.env.FORGE_BASE || 'http://localhost:4173';
const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

// A fixed 10:00 start, so fast-forwarding through sessions never crosses midnight.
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
const tick = (ms) => page.clock.runFor(ms);
const screenName = () => page.locator('[data-testid="paths-space"]').getAttribute('data-screen');
const tap = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(180); };
const tab = async (name) => tap(`[data-testid="path-tab-${name}"]`);
const menu = async (item) => { await tap('[data-testid="path-menu"]'); await tap(`[data-testid="${item}"]`); };
const pathKicker = () => text('[data-testid="path-home"] .mtx-kicker');

async function gotoTab(name) {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('.bottom-nav .nav-tab')].find(x => new RegExp(n, 'i').test(x.textContent));
    if (b) b.click();
  }, name);
  await page.waitForTimeout(350);
}
async function closeSpace() {
  if (await count('[data-testid="paths-space"]')) await page.locator('[aria-label="Close Paths"]').click();
  await page.waitForTimeout(250);
}
/** Open the library from Home, whatever is in focus. */
async function library() {
  await closeSpace();
  await gotoTab('Home');
  await tap('[data-testid="home-path-open"]');
  while ((await screenName()) !== 'library') await tap('.mtx-back');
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
async function seed() {
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('activeProfile', JSON.stringify('me')); });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.evaluate(({ meta, tasks, start, days }) => {
    const p = JSON.parse(localStorage.getItem('profiles'));
    Object.assign(p.me, { challengeStart: start, activeChallenge: meta, tasks, xpPenalties: true, xpStartDay: 1, xpOffset: 0 });
    localStorage.setItem('profiles', JSON.stringify(p));
    localStorage.setItem('allDays', JSON.stringify({ me: days, girlfriend: {} }));
  }, {
    meta: FD_META, tasks: FD_TASKS, start: d(-4),
    days: {
      1: { date: d(-4), dayNumber: 1, tasks: { fd_sleep: true, fd_move: true, fd_mind: true, fd_read: true, daily_log: true } },
      2: { date: d(-3), dayNumber: 2, tasks: { fd_read: true } },
      4: { date: d(-1), dayNumber: 4, tasks: { fd_sleep: true, fd_mind: true } },
    },
  });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.waitForTimeout(500);
}

await page.goto(BASE);
await page.evaluate(() => localStorage.setItem('activeProfile', JSON.stringify('me')));
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 15000 });
await seed();
const before = await snapshot();
check('setup: Forge Daily is running with real XP', before.lifetime > 0 && /Challenge:/.test(before.challenge), `${before.lifetime}`);

// ══ A. The invitation and the library ════════════════════════════════════════
console.log('\n── A. The invitation and the library');
await gotoTab('Home');
const invite = await text('[data-testid="home-path-card"]');
check('A: Home invites to Paths of Growth', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1 && /Paths of Growth/.test(invite) && /What would you like to grow\?/.test(invite));
check('A: …naming all three Paths equally, with no XP and nothing to lose', /The Art of Recovery/.test(invite) && /Cultivate a Calm Mind/.test(invite) && /The Pursuit of Wisdom/.test(invite) && /No XP · nothing to lose/.test(invite));
await gotoTab('Today');
check('A: Today has no Path row before a Path is chosen', (await count('[data-testid="today-path-row"]')) === 0);
await gotoTab('Home');
await tap('[data-testid="home-path-open"]');
check('A: the library opens, with nothing chosen', (await screenName()) === 'library' && (await count('.pth-lib-card[data-status="new"]')) === 3);
check('A: Paths are listed by area of life: Rest, Calm, Wisdom', (await page.locator('.pth-lib-card').evaluateAll(els => els.map(e => e.dataset.testid).join())) === 'library-recovery,library-calm_mind,library-wisdom');
await tap('[data-area="wisdom"]');
check('A: an area shows only its Paths', (await count('.pth-lib-card')) === 1 && (await count('[data-testid="library-wisdom"]')) === 1);
await tap('[data-area="all"]');
check('A: every library card has its own Begin, with its first practice named', (await count('[data-testid^="library-begin-"]')) === 3
  && /First Breath · 6 min/.test(await text('[data-testid="library-calm_mind"]')) && /First Reading · 10 min/.test(await text('[data-testid="library-wisdom"]')));
for (const [id, promise] of [['recovery', /Practices for resting well/], ['calm_mind', /Practices for settling your body and mind/], ['wisdom', /Practices for thinking clearly/]]) {
  await tap(`[data-testid="library-${id}"]`);
  check(`A: ${id} opens on its Practice tab, its first practice ready to begin`, (await count('[data-testid="path-home"][data-new="yes"][data-tab="practice"]')) === 1
    && (await count('[data-testid="path-first"] .pth-begin')) === 1);
  const pg = await text('[data-testid="path-page"]');
  check(`A: ${id} page: its promise, no streaks, no XP, nothing to lose`, promise.test(pg) && /No streaks, no XP, nothing to lose\./.test(pg));
  await tap('[data-testid="for-you-toggle"]');
  check(`A: ${id} page: "Is this for you?" names 988`, /988/.test(await text('[data-testid="for-you"]')));
  await tab('tree');
  check(`A: ${id}: its skill tree can be seen before starting, nothing yet recognized`, (await count('[data-testid^="tree-node-"]')) === 10
    && (await count('[data-testid^="tree-node-"][data-status="recognized"]')) === 0 && (await count('[data-testid="path-menu"]')) === 0);
  await tap('.mtx-back');
}

// ══ B. Wisdom first ═════════════════════════════════════════════════════════
console.log('\n── B. Wisdom first');
await tap('[data-testid="library-wisdom"]');
check('B: Wisdom offers reading, writing, conversation and quiet, and the everyday tools',
  (await count('[data-testid="try-reading"]')) === 1 && (await count('[data-testid="try-writing"]')) === 1
  && (await count('[data-testid="try-conversation"]')) === 1 && (await count('[data-testid="try-quiet"]')) === 1 && (await count('[data-testid="try-everyday"]')) === 1);
check('B: with faith off, no reading with faith', (await count('[data-testid="try-faith"]')) === 0);
await tap('[data-testid="try-reading"]');
await page.waitForSelector('[data-testid="fd-disclosure"]', { timeout: 5000 });
const disc = await text('[data-testid="fd-disclosure"]');
check('B: the Forge Daily note comes first, with the real rate', /Your Path never earns or costs XP/.test(disc) && /missed day there costs 60 XP/.test(disc), disc.replace(/\s+/g, ' ').slice(0, 160));
check("B: …and says practicing a Path doesn't log a Forge Daily day or tick a habit", /Practicing a Path doesn't log a day or tick a habit there\./.test(disc));
check('B: …and offers Everyday, with nothing gained or lost, beside Keep Forge Daily', /Everyday keeps Today, the Daily Log and your Paths, with nothing gained or lost/.test(disc)
  && /Keep Forge Daily/.test(await text('[data-testid="fd-keep"]')) && /Switch to Everyday/.test(await text('[data-testid="fd-switch-everyday"]')));
await tap('[data-testid="fd-keep"]');
check('B: First Reading begins at once, in its own words', (await count('[data-testid="path-session"][data-stage="running"]')) === 1
  && /Read slowly; there's nothing to get right\./.test(await text('[data-testid="session-intro"]')));
check('B: …with today\'s passage', /What is up to you/.test(await text('[data-testid="passage"]')));
const passage = await text('[data-testid="passage"]');
check('B: the passage is shown with its source, as verified', /There are things which are within our power, and there are things which are beyond our power\./.test(passage)
  && /Epictetus, Enchiridion, 1, tr\. Thomas Wentworth Higginson \(1865\)/.test(passage) && (await page.locator('[data-testid="passage"]').getAttribute('data-retold')) === 'no');
check('B: the reading is in steps: read once, then again, then a line to keep', (await page.locator('[data-testid="reading-step"]').getAttribute('data-step')) === 'first');
await tap('[data-testid="reading-next"]');
check('B: …the second reading', (await page.locator('[data-testid="reading-step"]').getAttribute('data-step')) === 'second');
await tap('[data-testid="reading-next"]');
await tap('[data-testid="reading-next"]');
check('B: the questions come one at a time', /Question 1 of 3/.test(await text('[data-testid="reflect-question"]')));
await tap('[data-testid="question-next"]');
await tap('[data-testid="question-next"]');
check('B: …to the last', /Question 3 of 3/.test(await text('[data-testid="reflect-question"]')) && (await count('[data-testid="question-next"]')) === 0);
await tick(10 * 60_000 + 5_000);
await page.waitForTimeout(250);
check('B: at ten minutes it says so, and does not close itself', (await count('[data-testid="path-session"][data-stage="finished"]')) === 1 && /^\+0:0/.test(await text('[data-testid="session-clock"]')));
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
check('B: after the reading, an optional note with the practice\'s own question', /What line stayed with you, and why\?/.test(await text('[data-testid="after-note"]')));
await page.locator('[data-testid="after-note-text"]').fill('What is up to me, and what is not.');
await tap('[data-testid="after-note-save"]');
check('B: …saved on this phone, in the journey', /Saved, on this phone only/.test(await text('[data-testid="after-note-saved"]')));
check('B: "How was that?" after the first practice', (await count('[data-testid="feeling-question"]')) === 1);
await tap('[data-testid="feeling-question"] [data-feeling="restless"]');
const reply = await text('[data-testid="feeling-reply"]');
check('B: "Restless" is answered kindly and offers a Question Walk', /Sitting with words isn't for every day\./.test(reply) && /Question Walk/.test(reply));
check('B: a two-minute read is offered', /Why read slowly/.test(await text('[data-testid="first-note"]')));
await tap('[data-testid="after-setup"]');
const setupTxt = await text('[data-testid="make-it-yours"]');
check('B: Make it yours asks why, how often, and a plan', /What would you like more wisdom for\?/.test(setupTxt) && /How often feels sustainable\?/.test(setupTxt) && /A few unhurried minutes is plenty\./.test(setupTxt));
check('B: …the reminder is off, and faith is not a reason with faith off', /Reminder: Off\./.test(setupTxt) && (await count('[data-reason="faith"]')) === 0);
await tap('[data-reason="decisions"]');
await tap('[data-rhythm="few"]');
const TOMORROW_WD = at(1).getDay();
await tap(`[data-day="${TOMORROW_WD}"]`);
await tap('[data-time="morning"]');
check('B: the plan reads as a sentence', (await text('[data-testid="plan-sentence"]')) === "After morning coffee, at the kitchen table, I'll read for 10 minutes.", await text('[data-testid="plan-sentence"]'));
await tap('[data-testid="setup-save"]');
await page.waitForSelector('[data-testid="path-home"]', { timeout: 5000 });
const w1 = await ps('wisdom');
const firstRead = w1.sessions[0];
check('B: the reading is recorded by date, as it happened',
  w1.sessions.length === 1 && firstRead.date === TODAY && firstRead.practiceId === 'slow_reading' && firstRead.kind === 'reflection'
  && firstRead.first && firstRead.completed && firstRead.passageId === 'epictetus_control' && firstRead.feeling === 'restless' && firstRead.seconds >= 600);
check('B: the passage is remembered as read, so the next one is new', w1.passagesRead.epictetus_control === TODAY);
check('B: the note is kept in the person\'s words', w1.reflections.length === 1 && w1.reflections[0].text === 'What is up to me, and what is not.' && w1.reflections[0].key === `session:${firstRead.id}`);
check('B: reasons, rhythm and plan are saved', w1.reasons.join() === 'decisions' && w1.rhythm.freq === 'few' && w1.rhythm.days.join() === String(TOMORROW_WD) && w1.rhythm.time === 'morning' && w1.plan.minutes === 10 && w1.setupDone);
check('B: the Forge Daily note is remembered for this Forge Daily period, for every Path', (await paths()).disclosureSeenFor === d(-4) && (await paths()).focus === 'wisdom');
check('B: the stage is Discover', /Wisdom · Discover/.test(await pathKicker()) && !(await ps('wisdom')).stage);
check('B: the Path home leads with the practice and the plan', /Slow Reading/.test(await text('[data-testid="your-practice"]')) && /I'll read for 10 minutes\./.test(await text('[data-testid="home-plan"]')));

// ══ C. Nothing else moved ════════════════════════════════════════════════════
console.log('\n── C. XP and records');
let after = await snapshot();
check('C: Lifetime XP unchanged', after.lifetime === before.lifetime, `${after.lifetime} vs ${before.lifetime}`);
check('C: Challenge XP unchanged', after.challenge === before.challenge, `${after.challenge} vs ${before.challenge}`);
check('C: rank unchanged', after.rank === before.rank);
check('C: day records untouched — no habit ticked', after.allDays === before.allDays);
check("C: Forge Daily: today has no record from Path practice, so it still counts as a day to log", !JSON.parse(after.allDays).me[5]);
check('C: archives untouched', after.archives === before.archives);
check('C: every profile field but paths is untouched', after.profiles === before.profiles);

// ══ D. Home and Today ════════════════════════════════════════════════════════
console.log('\n── D. Home and Today');
await gotoTab('Home');
const card = await text('[data-testid="home-path-card"]');
check('D: Home shows the Path in focus, whichever it is', (await count('[data-testid="home-path-card"][data-path="wisdom"][data-state="active"]')) === 1 && /The Pursuit of Wisdom/.test(card) && /Discover/.test(card));
check('D: …its practice and length, practiced today', /Slow Reading · 10 min/.test(card) && /practiced today/.test(card), card.replace(/\s+/g, ' '));
await gotoTab('Today');
const row = page.locator('[data-testid="today-path-row"]');
check('D: Today has one quiet Path row, with no checkbox', (await row.count()) === 1 && /Practiced today\. Again whenever you like\./.test(await row.textContent())
  && (await row.locator('[role="checkbox"], input[type="checkbox"]').count()) === 0);
// A day without practice, on a day they chose, then on one they didn't. (The
// dates are set in storage rather than by moving the clock, so Forge Daily
// never sees a missed day.)
const setRhythm = (days, sessionDate) => page.evaluate(({ days, sessionDate }) => {
  const p = JSON.parse(localStorage.getItem('profiles'));
  const s = p.me.paths.wisdom;
  s.sessions = s.sessions.map(x => ({ ...x, date: sessionDate }));
  s.rhythm = { ...s.rhythm, days };
  localStorage.setItem('profiles', JSON.stringify(p));
}, { days, sessionDate });
await setRhythm([START.getDay()], d(-1));
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
await gotoTab('Today');
check('D: on a day they chose: "Part of your rhythm today"', /Part of your rhythm today\./.test(await text('[data-testid="today-path-line"]')), await text('[data-testid="today-path-line"]'));
await setRhythm([(START.getDay() + 1) % 7], d(-1));
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
await gotoTab('Today');
check('D: on any other day: "Whenever suits you today", nothing missed', /Whenever suits you today\./.test(await text('[data-testid="today-path-line"]')));
await setRhythm([TOMORROW_WD], TODAY);
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });

// ══ E. Recovery while Wisdom is the focus ═══════════════════════════════════
console.log('\n── E. Recovery, while Wisdom is the focus');
await library();
check('E: the library marks Wisdom as the focus', (await page.locator('[data-testid="library-wisdom"]').getAttribute('data-status')) === 'focus' && /Your focus/.test(await text('[data-testid="library-wisdom"]')));
await tap('[data-testid="library-recovery"]');
await tap('[data-testid="try-after_effort"]');
const sw = await text('[data-testid="focus-switch"]');
check('E: starting a second Path asks about the focus, and keeps the first', /Make Recovery your focus\?/.test(sw) && /Wisdom keeps everything, exactly as it is/.test(sw));
await tap('[data-testid="switch-keep"]');
check('E: no second Forge Daily note; the first session simply begins', (await count('[data-testid="fd-disclosure"]')) === 0 && (await count('[data-testid="path-session"][data-stage="running"]')) === 1);
check('E: a guided first session runs in Recovery\'s own words', (await text('[data-testid="session-cue"]')).length > 10);
await tick(8 * 60_000 + 2_000);
await page.waitForTimeout(250);
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
await tap('[data-testid="feeling-question"] [data-feeling="wired"]');
check('E: "Couldn\'t switch off" offers the Tomorrow List or slow breathing in bed', /Tomorrow List/.test(await text('[data-testid="feeling-reply"]')) && /Slow Breathing in Bed/.test(await text('[data-testid="feeling-reply"]')));
await tap('[data-testid="after-done"]');
check('E: keeping the focus kept it', (await paths()).focus === 'wisdom' && (await ps('recovery')).sessions.length === 1 && (await ps('wisdom')).sessions.length === 1);
check('E: Recovery\'s home says it isn\'t the focus, and everything still works', /Recovery isn't your focus right now/.test(await text('[data-testid="not-focus"]')) && (await count('[data-testid="home-start"]')) === 1);

// ══ F. Recovery's activities ════════════════════════════════════════════════
console.log('\n── F. Activities');
await tap('[data-testid="home-other"]');
check('F: "Something else" opens Explore, with every practice', (await page.locator('[data-testid="path-home"]').getAttribute('data-tab')) === 'explore' && (await count('[data-testid^="practice-"]')) >= 6);
await tap('[data-testid="practice-easy_walk"]');
check('F: a practice\'s page offers Begin with its length', /Begin · 15 min/.test(await text('[data-testid="practice-start"]')));
await tap('[data-testid="practice-start"]');
check('F: an activity shows its steps as it begins, to read before you go', (await count('[data-testid="activity-steps"] li')) >= 3);
check('F: while you walk, the clock keeps time and the phone can lock', /lock your phone/.test(await text('.pth-clock-note')));
await tick(16 * 60_000);
await page.waitForTimeout(250);
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
const walk = (await ps('recovery')).sessions[1];
check('F: "I\'m back" records the walk as it happened', walk.practiceId === 'easy_walk' && walk.kind === 'activity' && walk.completed && walk.seconds >= 900 && !walk.offApp);
check('F: "How was that?" is not asked twice in a row', (await count('[data-testid="feeling-question"]')) === 0);
await tap('[data-testid="after-done"]');
await tap('[data-testid="home-other"]');
await tap('[data-testid="practice-short_nap"]');
await tap('[data-testid="activity-already"]');
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
check('F: a nap taken without the app is noted, and that is the whole idea', /Practicing on your own is the whole idea\./.test(await text('[data-testid="session-after"]')));
check('F: …and Forge asks whether practicing on your own has become yours', (await count('[data-testid="ability-check"]')) === 1);
const askedAbout = await page.locator('[data-testid="ability-check"]').getAttribute('data-ability');
const nap = (await ps('recovery')).sessions[2];
check('F: it is recorded as done on your own', nap.practiceId === 'short_nap' && nap.offApp && nap.seconds === 0);
// Leaving without answering is fine: no answer is recorded, and the question
// counts as asked, so it waits its week instead of coming back next time.
await tap('[data-testid="after-done"]');
{
  const R = await ps('recovery');
  check('F: Done without answering records no answer, and counts as asked', !R.abilities[askedAbout] && R.abilityAsks.length === 1 && R.abilityAsks[0].id === askedAbout && R.abilityAsks[0].on === TODAY);
}

// ══ G. Calm Mind, made the focus ════════════════════════════════════════════
console.log('\n── G. Calm Mind');
await tap('.mtx-back');
await tap('[data-testid="library-calm_mind"]');
check('G: First Breath is offered in its own words before Begin', /There's nothing to get right\./.test(await text('[data-testid="first-intro"]')));
await tap('[data-testid="try-sitting"]');
await tap('[data-testid="switch-confirm"]');
check('G: it starts with the settling breath', /long, slow breath out/.test(await text('[data-testid="session-cue"]')));
await tick(61_000);
await page.waitForTimeout(250);
check('G: at one minute, slow down, with the pacing orb', /In for four\. Out for six\./.test(await text('[data-testid="session-cue"]')) && (await count('.pth-orb')) === 1);
await tick(120_000);
await page.waitForTimeout(250);
check('G: at three minutes, rest, and the orb is gone', /Your mind will wander\. When you notice, come back\./.test(await text('[data-testid="session-cue"]')) && (await count('.pth-orb')) === 0);
await tick(180_000);
await page.waitForTimeout(250);
check('G: at six minutes, the closing line', (await count('[data-testid="path-session"][data-stage="finished"]')) === 1 && /Whatever it is, that's fine\./.test(await text('[data-testid="session-cue"]')));
await tap('[data-testid="session-finish"]');
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
await tap('[data-testid="feeling-skip"]');
await tap('[data-testid="after-done"]');
check('G: Calm Mind is now the focus; Wisdom and Recovery keep everything', (await paths()).focus === 'calm_mind' && (await ps('wisdom')).sessions.length === 1 && (await ps('recovery')).sessions.length === 3);
await closeSpace();
await gotoTab('Home');
check('G: Home follows the new focus', (await count('[data-testid="home-path-card"][data-path="calm_mind"]')) === 1 && /Cultivate a Calm Mind/.test(await text('[data-testid="home-path-card"]')));

// ══ H. Focus, pause, stepping away ══════════════════════════════════════════
console.log('\n── H. Focus, pause, stepping away');
await library();
const statuses = await page.locator('.pth-lib-card').evaluateAll(els => els.map(e => `${e.dataset.testid}:${e.dataset.status}`).join());
check('H: the library shows each Path as it is', statuses === 'library-recovery:kept,library-calm_mind:focus,library-wisdom:kept', statuses);
await tap('[data-testid="library-wisdom"]');
await tap('[data-testid="make-focus"]');
check('H: making Wisdom the focus again asks first', /Make Wisdom your focus\?/.test(await text('[data-testid="focus-switch"]')) && /Calm Mind keeps everything/.test(await text('[data-testid="focus-switch"]')));
await tap('[data-testid="switch-confirm"]');
check('H: …and back to Wisdom, with nothing lost anywhere', (await paths()).focus === 'wisdom' && (await ps('calm_mind')).sessions.length === 1 && (await count('[data-testid="not-focus"]')) === 0);
await menu('open-settings');
await tap('[data-testid="settings-pause"]');
check('H: pausing keeps everything', (await ps('wisdom')).paused === true && (await ps('wisdom')).sessions.length === 1 && (await count('[data-testid="path-paused"]')) === 1);
await closeSpace();
await gotoTab('Home');
check('H: Home says it is paused', (await count('[data-testid="home-path-card"][data-state="paused"]')) === 1);
await gotoTab('Today');
check('H: Today has no row while paused', (await count('[data-testid="today-path-row"]')) === 0);
await gotoTab('Home');
await tap('[data-testid="home-path-open"]');
await tap('[data-testid="path-resume"]');
check('H: resuming brings it back exactly', (await ps('wisdom')).paused === false && (await count('[data-testid="your-practice"]')) === 1);
await menu('open-settings');
await tap('[data-testid="settings-leave"]');
check('H: stepping away clears the focus and lands in the library', (await paths()).focus === null && (await screenName()) === 'library');
await closeSpace();
await gotoTab('Home');
check('H: Home invites again, and says every Path is kept', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1 && /Your Paths are kept exactly as you left them\./.test(await text('[data-testid="home-path-card"]')));
await library();
await tap('[data-testid="library-wisdom"]');
await tap('[data-testid="make-focus"]');
check('H: with no focus, choosing one needs no question', (await paths()).focus === 'wisdom' && (await count('[data-testid="focus-switch"]')) === 0);

// ══ I. Tools ════════════════════════════════════════════════════════════════
console.log('\n── I. Tools');
await tap('[data-testid="home-tool-zoom_out"]');
for (let i = 0; i < 4; i++) await tap('[data-testid="tool-next"]');
await tap('[data-testid="tool-done"]');
check('I: Zoom Out asks about stepping back when it matters', (await count('[data-testid="ability-check"][data-ability="perspective"]')) === 1 && /Not yet is a fine answer\. Nothing resets\./.test(await text('[data-testid="ability-check"]')));
await tap('[data-testid="ability-yes"]');
check('I: "Yes" is marked with a moment of its own: the ability, sealed on the trail', (await count('[data-testid="recognition-moment"][data-ability="perspective"][data-look="ink"]')) === 1
  && /Step back when it matters/.test(await text('[data-testid="recognition-moment"]')));
await tap('[data-testid="moment-continue"]');
await page.locator('[data-testid="moment-text"]').fill('Zoomed out before replying to a tense email.');
await tap('[data-testid="moment-save"]');
let W = await ps('wisdom');
check('I: the tool use is recorded by date', W.tools.length === 1 && W.tools[0].toolId === 'zoom_out' && W.tools[0].date === TODAY);
check('I: "Yes" is recorded, and asked about at most once a week', W.abilities.perspective?.status === 'yes' && W.abilityAsks.length === 1);
check('I: the moment is saved, in their words', W.moments.length === 1 && W.moments[0].text === 'Zoomed out before replying to a tense email.');
await tap('[data-testid="tool-finished"]');
await tap('[data-testid="home-tool-name_the_value"]');
await tap('.pth-chip:has-text("courage")');
check('I: a value tapped is reflected back for the moment', /Let courage guide your next step\./.test(await text('[data-testid="tool-picked"]')));
await tap('[data-testid="tool-done"]');
check('I: a second tool the same week asks nothing', (await count('[data-testid="ability-check"]')) === 0);
check('I: the word tapped is not saved anywhere', !JSON.stringify(await paths()).includes('courage'));
await tap('[data-testid="tool-finished"]');

// ══ J. Abilities and the journey ════════════════════════════════════════════
console.log('\n── J. Abilities and the journey');
await tab('tree');
check('J: the skill tree shows one recognized ability, and the stage is still Discover', (await count('[data-testid="tree-node-perspective"][data-status="recognized"]')) === 1
  && /1 of 10 abilities recognized/.test(await text('[data-testid="tree-count"]')) && (await page.locator('[data-testid="path-stage"]').getAttribute('data-stage')) === 'discover');
await tap('[data-testid="open-abilities"]');
check('J: all ten abilities are listed by stage', (await count('[data-testid^="ability-"]')) === 10);
await tap('[data-testid="ability-read_slowly"]');
await tap('[data-testid="ability-not-yet"]');
check('J: "Not yet" is a fine answer, recorded as such', (await ps('wisdom')).abilities.read_slowly?.status === 'not_yet');
await tap('.mtx-back');
await tap('[data-testid="ability-find_reflection"]');
await tap('[data-testid="ability-yes"]');
check('J: the moment says where the answers point, without moving anything', /Your answers point toward Establish/.test(await text('[data-testid="moment-stage"]')));
await tap('[data-testid="moment-continue"]');
await tap('.mtx-back');
await tap('.mtx-back');
check('J: two recognized abilities move nothing by themselves: still Discover', (await page.locator('[data-testid="path-stage"]').getAttribute('data-stage')) === 'discover');
check('J: …Forge offers Establish, as a choice', (await page.locator('[data-testid="stage-offer"]').getAttribute('data-stage')) === 'establish'
  && /Ready for Establish\?/.test(await text('[data-testid="stage-offer"]')) && (await count('[data-testid="stage-not-now"]')) === 1);
await tap('[data-testid="stage-not-now"]');
check('J: "Not now" keeps Discover and puts the offer away', (await page.locator('[data-testid="path-stage"]').getAttribute('data-stage')) === 'discover'
  && (await count('[data-testid="stage-offer"]')) === 0 && (await ps('wisdom')).stageOfferDeclined?.stageId === 'establish');
await page.reload(); await page.waitForTimeout(600);
await tap('[data-testid="home-path-open"]');
await tab('tree');
check('J: …and it stays away after a reload', (await count('[data-testid="stage-offer"]')) === 0 && (await count('[data-testid="skill-tree"]')) === 1);
await tap('[data-testid="path-stage"]');
check('J: the stage screen shows all four stages, Discover marked as where you are', (await count('[data-testid="paths-stage-choice"] [data-testid^="stage-"][data-here]')) === 4
  && (await page.locator('[data-testid="stage-discover"]').getAttribute('data-here')) === 'yes');
await tap('[data-testid="stage-move-establish"]');
check('J: moving is the person\'s own tap: Establish', (await page.locator('[data-testid="path-stage"]').getAttribute('data-stage')) === 'establish'
  && (await ps('wisdom')).stage?.id === 'establish' && (await ps('wisdom')).stage?.on === TODAY);
await tap('[data-testid="open-journey"]');
const kinds = await page.locator('.pth-ms').evaluateAll(els => els.map(e => e.dataset.milestone));
check('J: the journey has started, a first practice, two abilities and a stage', ['started', 'first', 'ability', 'stage'].every(k => kinds.includes(k)) && kinds.filter(k => k === 'ability').length === 2, kinds.join());
check('J: …and the note written after the first reading', /What is up to me, and what is not\./.test(await text('[data-testid="journey-note"]')));
await tap('[data-testid="reflect-started"]');
check('J: a milestone can carry a reflection, with its own question', /What drew you to this Path\?/.test(await text('[data-testid="paths-reflect"]')));
await page.locator('[data-testid="reflect-text"]').fill('I wanted to make better decisions at work.');
await tap('[data-testid="reflect-save"]');
check('J: the reflection appears under its milestone', /I wanted to make better decisions at work\./.test(await text('.pth-ms[data-milestone="started"]')));
await tap('[data-testid="look-back-write"]');
await page.locator('[data-testid="reflect-text"]').fill('It shows up most in meetings.');
await tap('[data-testid="reflect-save"]');
W = await ps('wisdom');
check('J: reflections are kept by what they belong to', W.reflections.some(r => r.key === 'milestone:started') && W.reflections.some(r => r.key === 'lookback'));
check('J: moments are in the journey too', /Zoomed out before replying/.test(await text('[data-testid="journey-moment"]')));
await page.locator('[data-testid="journey-moment"] .pth-link').click();
await page.waitForTimeout(200);
check('J: …and can be deleted', (await ps('wisdom')).moments.length === 0);
await tap('.mtx-back');

// ══ K. Understanding, "This isn't working", welcome back ════════════════════
console.log('\n── K. Understanding, when it isn\'t working, welcome back');
await tab('explore');
await tap('[data-testid="open-notes"]');
check('K: nine Understanding notes', (await count('[data-testid^="note-"]')) === 9);
await tap('[data-testid="note-distance"]');
check('K: a note says how strong the evidence is', /How strong is the evidence\?/.test(await text('[data-testid="note-evidence"]')) && /Moderate, from three experiments/.test(await text('[data-testid="note-evidence"]')));
check('K: …and lists its full sources, folded away', /Sources \(2\)/.test(await text('[data-testid="note-sources"] summary'))
  && (await page.locator('[data-testid="note-sources"]').getAttribute('open')) === null);
const sourcesChevron = () => page.locator('[data-testid="note-sources"] summary').evaluate(s => ({
  marker: getComputedStyle(s).listStyleType, content: getComputedStyle(s, '::after').content, turn: getComputedStyle(s, '::after').transform,
}));
const closedRow = await sourcesChevron();
check('K: …on a row with the Paths chevron, not a missing browser marker', closedRow.marker === 'none' && closedRow.content.includes('›') && closedRow.turn === 'none', JSON.stringify(closedRow));
await tap('[data-testid="note-sources"] summary');
check('K: …which turns down when the sources are open', (await sourcesChevron()).turn !== 'none');
check("K: …which open to the full references", /Exploring Solomon's paradox/.test(await text('[data-testid="note-sources"] ol')) && /Psychological Science, 25\(8\), 1571–1580/.test(await text('[data-testid="note-sources"] ol')));
check('K: …and is marked read', !!(await ps('wisdom')).notesSeen.distance);
await tap('.mtx-back');
await tap('.mtx-back');
await menu('open-stuck');
await tap('[data-answer="nothing"]');
check('K: Wisdom answers "I\'m not feeling anything" in its own words', /Wisdom tends to show up later, in a decision or a conversation\./.test(await text('[data-testid="stuck-reply"]')));
await tap('[data-answer="heavy"]');
check('K: "Life is heavy" is met gently, with the crisis line', /Gentle practice or a pause are both fine\./.test(await text('[data-testid="stuck-reply"]')) && /call or text 988/.test(await text('[data-testid="stuck-reply"]')));
await tap('[data-answer="else"]');
check('K: "I\'d rather do something else" points to the library, keeping this Path', /Wisdom will be here, exactly as you left it\./.test(await text('[data-testid="stuck-reply"]')));
await tap('[data-testid="stuck-library"]');
check('K: …and opens it', (await screenName()) === 'library');
await closeSpace();
await page.evaluate((old) => {
  const p = JSON.parse(localStorage.getItem('profiles'));
  const s = p.me.paths.recovery;
  s.sessions = s.sessions.map(x => ({ ...x, date: old }));
  s.tools = s.tools.map(x => ({ ...x, date: old }));
  localStorage.setItem('profiles', JSON.stringify(p));
}, d(-20));
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
await library();
await tap('[data-testid="library-recovery"]');
const wb = await text('[data-testid="welcome-back"]');
check('K: after a long gap, welcome back — nothing to catch up on', /Your practice is right where you left it\. There's nothing to catch up on\./.test(wb) && !/missed|streak|lost/i.test(wb));
check('K: Recovery welcomes you back with its own gentlest step', /Start with a Two-Minute Reset/.test(wb));
await tap('[data-testid="welcome-main"]');
check('K: …which opens the Two-Minute Reset', (await count('[data-testid="path-tool"][data-tool="two_minute_reset"]')) === 1);
await tap('.mtx-back');
check('K: welcome back is shown once per gap', (await count('[data-testid="welcome-back"]')) === 0);

// ══ L. Faith, Keep it simple, the other profile ════════════════════════════
console.log('\n── L. Faith, Keep it simple, both profiles');
await closeSpace();
await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('profiles')); p.me.faithEnabled = true; localStorage.setItem('profiles', JSON.stringify(p)); });
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
await tap('[data-testid="home-path-open"]');
await tab('explore');
await tap('[data-testid="open-ways"]');
check('L: with faith on, reading with faith is a way to practice', (await count('[data-testid="way-faith"]')) === 1);
await tap('[data-testid="way-faith"]');
await tap('[data-testid="practice-faith_reading"]');
await tap('[data-testid="practice-start"]');
check('L: reading with faith uses Scripture passages', /Get understanding/.test(await text('[data-testid="passage"]')));
check('L: …Proverbs, from the American Standard Version', /Wisdom is the principal thing; therefore get wisdom; Yea, with all thy getting get understanding\./.test(await text('[data-testid="passage"]')) && /Proverbs 4:7, American Standard Version \(1901\)/.test(await text('[data-testid="passage"]')));
await tick(90_000);
await tap('[data-testid="session-finish"]');
await tap('[data-testid="after-done"]');
check('L: …and is recorded like any other practice', (await ps('wisdom')).sessions.at(-1).passageId === 'proverbs_4_7');
await menu('open-settings');
await page.locator('[data-testid="keep-simple"]').check();
await page.waitForTimeout(150);
check('L: Keep it simple is saved', (await ps('wisdom')).keepSimple === true);
await tap('.mtx-back');
await tap('[data-testid="home-other"]');
await tap('[data-testid="practice-evening_review"]');
check('L: with Keep it simple, refinements wait until asked for', (await page.locator('.mtx-sec-h', { hasText: 'Variations' }).count()) === 0 && (await page.locator('.pth-link', { hasText: 'Variations and refinements' }).count()) === 1);
// A passage retold in our own words says so everywhere it appears.
await tap('.mtx-back');
await tap('[data-testid="practice-slow_reading"]');
await tap('[data-testid="practice-passages"]');
check('L: the passage list marks a retold passage', /Seneca · retold in our words/.test(await text('[data-testid="passage-seneca_time"]'))
  && !/retold/.test(await text('[data-testid="passage-marcus_morning"]')));
await tap('[data-testid="passage-seneca_time"]');
const retold = await text('[data-testid="passage"]');
check('L: …and so does the reading', /retold in our words/.test(retold));
check('L: …shown as our words, not a quotation, with its source', (await page.locator('[data-testid="passage"]').getAttribute('data-retold')) === 'yes'
  && (await count('[data-testid="passage"] blockquote')) === 0 && /In his first letter to his friend Lucilius/.test(retold) && /Seneca, Letters to Lucilius, 1 · retold in our words/.test(retold));
const sessionsBefore = (await ps('wisdom')).sessions.length;
await tap('[data-testid="session-finish"]');
check('L: …and leaving at once records nothing', (await ps('wisdom')).sessions.length === sessionsBefore);
await closeSpace();
const meBefore = JSON.stringify((await store('profiles')).me.paths);
await gotoTab('Home');
await page.locator('.dash-switch-btn').click();
await page.waitForTimeout(500);
check('L: the other profile is only invited, with nothing chosen', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1 && !(await paths('girlfriend')));
await page.locator('.dash-switch-btn').click();
await page.waitForTimeout(400);
check('L: switching back leaves every Path as it was', JSON.stringify((await store('profiles')).me.paths) === meBefore);

// ══ M. Backups and offline ══════════════════════════════════════════════════
console.log('\n── M. Backups and offline');
await gotoTab('Settings');
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.locator('button', { hasText: 'Export / Backup Data' }).click(),
]);
const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
const xp = exported.profiles?.me?.paths || {};
check('M: a backup carries every Path and the focus', xp.focus === 'wisdom' && xp.wisdom?.sessions?.length === 2 && xp.recovery?.sessions?.length === 3 && xp.calm_mind?.sessions?.length === 1);
const old = { ...exported, profiles: { ...exported.profiles, me: { ...exported.profiles.me } } };
delete old.profiles.me.paths;
await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
await page.waitForTimeout(2600);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('M: an older backup restores with no Path and no error', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1 && !(await paths()));
await gotoTab('Settings');
await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'new.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
await page.waitForTimeout(2600);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('M: restoring the new backup brings every Path back exactly', JSON.stringify(await paths()) === JSON.stringify(exported.profiles.me.paths));
check('M: …and XP is where it always was', (await lifetime()) === before.lifetime);
await context.setOffline(true);
await tap('[data-testid="home-path-open"]');
await tap('[data-testid="home-tool-might_be_wrong"]');
await tap('[data-testid="tool-next"]');
await tap('[data-testid="tool-done"]');
check('M: offline, a tool works and is recorded (the content ships with the app)', (await ps('wisdom')).tools.some(t => t.toolId === 'might_be_wrong'));
await context.setOffline(false);
await tap('[data-testid="tool-finished"]');

// ══ N. Delete All Data ══════════════════════════════════════════════════════
console.log('\n── N. Delete All Data');
await closeSpace();
await gotoTab('Settings');
// The danger zone is a collapsed <details>, so read its text rather than what is rendered.
const dz = await page.evaluate(() => document.querySelector('#root').textContent);
check('N: Delete All Data says it removes Paths', /experiments and Paths for this profile/.test(dz));

// ══ O. Widths ═══════════════════════════════════════════════════════════════
console.log('\n── O. Widths');
await gotoTab('Home');
const overflow = () => page.evaluate(() => { const el = document.querySelector('[data-testid="paths-space"]'); return el ? el.scrollWidth - el.clientWidth : 0; });
for (const w of [320, 390, 430]) {
  await page.setViewportSize({ width: w, height: 844 });
  await tap('[data-testid="home-path-open"]');
  const homeW = await overflow();
  await tap('.mtx-back');
  const libW = await overflow();
  await tap('[data-testid="library-wisdom"]');
  await tab('tree');
  const treeW = await overflow();
  await tab('explore');
  const exploreW = await overflow();
  await tab('practice');
  await tap('[data-testid="home-start"]');
  const runW = await overflow();
  await tap('[data-testid="session-finish"]');
  await closeSpace();
  const pageW = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`O: ${w}px — library, Path tabs, a reading and Home fit`, homeW <= 1 && libW <= 1 && treeW <= 1 && exploreW <= 1 && runW <= 1 && pageW <= 1, `${libW}/${homeW}/${treeW}/${exploreW}/${runW}/${pageW}`);
}
await page.setViewportSize({ width: 390, height: 844 });

check('C (final): after everything, Lifetime XP is unchanged', (await lifetime()) === before.lifetime);
check('no page errors throughout',
  errors.filter(e => !/favicon|manifest|service worker|404|Failed to fetch|ERR_INTERNET_DISCONNECTED/i.test(e)).length === 0,
  errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter(x => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
