/**
 * Paths, Phase 1 — Cultivate a Calm Mind, in a browser, on a fake clock.
 *
 * Run against a production build:  npx vite preview --port 4173
 * then:                            node tests/paths-e2e-test.mjs
 *
 * The headline assertion is the one the Path design promises: every Path
 * action leaves XP, rank, habits, day records and archives exactly as they
 * were. Around it, the whole first journey and what comes after:
 *
 *   A. Home invites; the Path page says what it is, honestly.
 *   B. The Forge Daily note, then a first session that follows its script,
 *      "How was that?", and Make it yours.
 *   C. XP, rank, habits, day records and archives are byte-for-byte unchanged.
 *   D. Home and Today: the way back in, with no checkbox anywhere.
 *   E. A second session: no question twice in a row; "I liked this".
 *   F. A tool, an ability check, a moment saved on the phone and deleted.
 *   G. Abilities move the stage; nothing else does.
 *   H. Understanding; "This isn't working" with the crisis line; pause and resume.
 *   I. Welcome back after a gap: two minutes, and shown once.
 *   J. Keep it simple; faith on; the other profile untouched.
 *   K. Backups carry Paths; an old backup restores; offline works.
 *   L. Delete All Data removes Paths, as it says.
 *   M. 320, 390 and 430px.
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
const d = (o) => { const x = new Date(START); x.setDate(x.getDate() + o); return iso(x); };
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
const cm = async (id = 'me') => (await paths(id))?.calm_mind;
const count = (sel) => page.locator(sel).count();
const text = async (sel) => ((await page.locator(sel).count()) ? ((await page.locator(sel).first().textContent()) || '') : '');
const tick = (ms) => page.clock.runFor(ms);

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

// ══ A. The invitation and the Path page ══════════════════════════════════════
console.log('\n── A. Invitation');
await gotoTab('Home');
check('A: Home invites to Paths', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1);
check('A: …saying there is no XP and nothing to lose', /No XP · nothing to lose/.test(await text('[data-testid="home-path-card"]')));
await gotoTab('Today');
check('A: Today has no Path row before a Path is chosen', (await count('[data-testid="today-path-row"]')) === 0);
await gotoTab('Home');
await page.locator('[data-testid="home-path-open"]').click();
await page.waitForSelector('[data-testid="path-page"]', { timeout: 5000 });
const pageTxt = await text('[data-testid="path-page"]');
check('A: the Path page makes its promise', /Practices for settling your body and mind/.test(pageTxt));
check('A: …says how it works, with no streaks and no XP', /No streaks, no XP, nothing to lose\./.test(pageTxt));
check('A: …and the honest line', /Some don't, at first or at all, and that's useful to learn too\./.test(pageTxt));
check('A: it offers sitting, moving and outside, and the everyday tools',
  (await count('[data-testid="try-sitting"]')) === 1 && (await count('[data-testid="try-moving"]')) === 1
    && (await count('[data-testid="try-outside"]')) === 1 && (await count('[data-testid="try-everyday"]')) === 1);
check('A: with faith off, no prayerful stillness', (await count('[data-testid="try-prayer"]')) === 0);
await page.locator('.pth-disclose').click();
check('A: "Is this for you?" names professional support and 988', /professional support/.test(await text('[data-testid="for-you"]')) && /988/.test(await text('[data-testid="for-you"]')));
await page.locator('.mtx-back').click();
check('A: Back shows the library of three, one available', (await count('[data-testid="paths-library"]')) === 1
  && (await page.locator('.pth-row.muted').count()) === 2);
await page.locator('[data-testid="library-calm_mind"]').click();

// ══ B. First session ═════════════════════════════════════════════════════════
console.log('\n── B. First session');
await page.locator('[data-testid="try-sitting"]').click();
await page.waitForSelector('[data-testid="fd-disclosure"]', { timeout: 5000 });
const disc = await text('[data-testid="fd-disclosure"]');
check('B: the Forge Daily note comes first, with the real rate', /Your Path never earns or costs XP/.test(disc) && /missed day there costs 60 XP/.test(disc), disc.replace(/\s+/g, ' ').slice(0, 160));
await page.locator('[data-testid="fd-keep"]').click();
await page.waitForSelector('[data-testid="path-session"][data-stage="ready"]', { timeout: 5000 });
check('B: First Breath opens with its own words', /There's nothing to get right\./.test(await text('[data-testid="session-intro"]')));
await page.locator('[data-testid="session-begin"]').click();
await page.waitForTimeout(200);
check('B: it starts with the settling breath', /long, slow breath out/.test(await text('[data-testid="session-cue"]')) && /Settle/i.test(await text('.pth-cue-label')));
await tick(61_000);
await page.waitForTimeout(250);
check('B: at one minute, slow down, with the pacing orb', /In for four\. Out for six\./.test(await text('[data-testid="session-cue"]')) && (await count('.pth-orb')) === 1);
await tick(120_000);
await page.waitForTimeout(250);
check('B: at three minutes, rest', /Your mind will wander\. When you notice, come back\./.test(await text('[data-testid="session-cue"]')) && (await count('.pth-orb')) === 0);
await tick(180_000);
await page.waitForTimeout(250);
check('B: at six minutes it ends with the closing line, and does not close itself',
  (await count('[data-testid="path-session"][data-stage="finished"]')) === 1 && /Whatever it is, that's fine\./.test(await text('[data-testid="session-cue"]')));
await tick(40_000);
await page.waitForTimeout(250);
check('B: staying past the timer is allowed', /\+0:4/.test(await text('[data-testid="session-clock"]')), await text('[data-testid="session-clock"]'));
await page.locator('[data-testid="session-finish"]').click();
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
check('B: after the first session, "How was that?"', (await count('[data-testid="feeling-question"]')) === 1);
await page.locator('[data-testid="feeling-question"] [data-feeling="restless"]').click();
await page.waitForTimeout(200);
const reply = await text('[data-testid="feeling-reply"]');
check('B: "Restless" is answered kindly and offers moving', /Sitting still isn't for everyone, or for every day\./.test(reply) && /Try moving · 6 min/.test(reply));
check('B: a two-minute read about wandering is offered', /Your mind will wander, and that's the practice/.test(await text('[data-testid="first-note"]')));
await page.locator('[data-testid="after-setup"]').click();
await page.waitForSelector('[data-testid="make-it-yours"]', { timeout: 5000 });
const setupTxt = await text('[data-testid="make-it-yours"]');
check('B: Make it yours asks why, how often, and a plan', /What would you like more calm for\?/.test(setupTxt) && /How often feels sustainable\?/.test(setupTxt) && /Three a week is plenty to build on\./.test(setupTxt));
check('B: …the reminder is off', /Reminder: Off\./.test(setupTxt));
check('B: …and faith is not offered as a reason with faith off', (await count('[data-reason="faith"]')) === 0);
await page.locator('[data-reason="work"]').click();
await page.locator('[data-reason="sleep"]').click();
await page.locator('[data-frequency="3"]').click();
check('B: the plan reads as a sentence', (await text('[data-testid="plan-sentence"]')) === "After my morning coffee, at the kitchen table, I'll sit for 5 minutes.");
await page.locator('[data-testid="setup-save"]').click();
await page.waitForSelector('[data-testid="path-home"]', { timeout: 5000 });
const s1 = await cm();
const first = s1.sessions[0];
check('B: the session is recorded by date, as it happened',
  s1.sessions.length === 1 && first.date === TODAY && first.practiceId === 'breath_focus' && first.first && first.completed && first.stayedPast
    && first.feeling === 'restless' && first.asked && first.seconds >= 400);
check('B: the plan, reasons and frequency are saved', s1.plan?.minutes === 5 && s1.reasons.join() === 'work,sleep' && s1.frequency === '3' && s1.setupDone && s1.disclosureSeen);
check('B: the stage is Discover', (await page.locator('[data-testid="path-stage"]').getAttribute('data-stage')) === 'discover');
check('B: Home leads with the practice and the plan', /Breath Focus/.test(await text('[data-testid="your-practice"]')) && /I'll sit for 5 minutes\./.test(await text('[data-testid="your-practice"]')));

// ══ C. Nothing else moved ════════════════════════════════════════════════════
console.log('\n── C. XP and records');
let after = await snapshot();
check('C: Lifetime XP unchanged', after.lifetime === before.lifetime, `${after.lifetime} vs ${before.lifetime}`);
check('C: Challenge XP unchanged', after.challenge === before.challenge, `${after.challenge} vs ${before.challenge}`);
check('C: rank unchanged', after.rank === before.rank);
check('C: day records untouched — no habit ticked', after.allDays === before.allDays);
check('C: archives untouched', after.archives === before.archives);
check('C: every profile field but paths is untouched', after.profiles === before.profiles);

// ══ D. Home and Today ════════════════════════════════════════════════════════
console.log('\n── D. Home and Today');
await gotoTab('Home');
const card = await text('[data-testid="home-path-card"]');
check('D: Home shows your Path and its stage', (await count('[data-testid="home-path-card"][data-state="active"]')) === 1 && /Discover/.test(card));
check('D: …your practice and length, practiced today', /Breath Focus · 5 min/.test(card) && /practiced today/.test(card), card.replace(/\s+/g, ' '));
await gotoTab('Today');
const row = page.locator('[data-testid="today-path-row"]');
check('D: Today has one quiet Path row', (await row.count()) === 1 && /Practiced today\. Again whenever you like\./.test(await row.textContent()));
check('D: …with no checkbox', (await row.locator('[role="checkbox"], input[type="checkbox"]').count()) === 0);
const todayTasksBefore = JSON.stringify((await store('allDays')).me);

// ══ E. A second session ══════════════════════════════════════════════════════
console.log('\n── E. Second session');
await row.locator('button').click();
await page.waitForSelector('[data-testid="path-session"][data-stage="ready"]', { timeout: 5000 });
check('E: the Today row opens your practice at your length', (await page.locator('.pth-chip[aria-checked="true"]', { hasText: '5 min' }).count()) === 1);
await page.locator('.pth-chip', { hasText: 'Light' }).click();
await page.locator('[data-testid="session-begin"]').click();
await tick(301_000);
await page.waitForTimeout(250);
await page.locator('[data-testid="session-finish"]').click();
await page.waitForSelector('[data-testid="session-after"]', { timeout: 5000 });
check('E: "How was that?" is never asked twice in a row', (await count('[data-testid="feeling-question"]')) === 0);
await page.locator('[data-testid="session-liked"]').click();
await page.waitForTimeout(200);
const s2 = await cm();
check('E: "I liked this" is saved on that session', s2.sessions.length === 2 && s2.sessions[1].liked === true && s2.sessions[1].minutes === 5);
check('E: Light guidance becomes the default', s2.guidance === 'light');
check('E: still no habit ticked', JSON.stringify((await store('allDays')).me) === todayTasksBefore);
await page.locator('[data-testid="after-done"]').click();
await page.waitForSelector('[data-testid="path-home"]', { timeout: 5000 });

// ══ F. A tool, an ability check, a moment ═══════════════════════════════════
console.log('\n── F. Tools');
await page.locator('[data-testid="home-tool-pause"]').click();
await page.waitForSelector('[data-testid="path-tool"][data-tool="pause"]', { timeout: 5000 });
for (let i = 0; i < 3; i++) { await page.locator('[data-testid="tool-next"]').click(); await page.waitForTimeout(100); }
await page.locator('[data-testid="tool-done"]').click();
await page.waitForSelector('[data-testid="tool-done-screen"]', { timeout: 5000 });
check('F: using Pause asks about "Pause before responding"', (await count('[data-testid="ability-check"][data-ability="pause"]')) === 1);
check('F: …with "Not yet" as a fine answer', /Not yet is a fine answer\. Nothing resets\./.test(await text('[data-testid="ability-check"]')));
await page.locator('[data-testid="ability-check"] .pth-btn', { hasText: 'Not yet' }).click();
await page.locator('[data-testid="moment-text"]').fill('Paused before replying to a tense email.');
await page.locator('[data-testid="moment-save"]').click();
await page.waitForTimeout(200);
const s3 = await cm();
check('F: the tool use is recorded by date', s3.tools.length === 1 && s3.tools[0].toolId === 'pause' && s3.tools[0].date === TODAY);
check('F: "Not yet" is recorded, and the question is not asked again this week', s3.abilities.pause?.status === 'not_yet' && s3.abilityAsks.length === 1);
check('F: the moment is saved, in their words, on the phone', s3.moments.length === 1 && s3.moments[0].text === 'Paused before replying to a tense email.');
await page.locator('[data-testid="tool-finished"]').click();
await page.waitForSelector('[data-testid="path-home"]', { timeout: 5000 });
await page.locator('[data-testid="home-tool-name_it"]').click();
await page.locator('.pth-chip', { hasText: 'frustration' }).click();
await page.locator('[data-testid="tool-done"]').click();
await page.waitForSelector('[data-testid="tool-done-screen"]', { timeout: 5000 });
check('F: a second tool the same week asks nothing', (await count('[data-testid="ability-check"]')) === 0);
check('F: the word tapped in Name It is not saved anywhere', !JSON.stringify(await paths()).includes('frustration'));
await page.locator('[data-testid="tool-finished"]').click();
await page.locator('[data-testid="open-moments"]').click();
check('F: Your moments lists it', /Paused before replying/.test(await text('[data-testid="paths-moments"]')));
await page.locator('[data-testid="paths-moments"] .pth-link', { hasText: 'Delete' }).click();
await page.waitForTimeout(200);
check('F: …and it can be deleted', (await cm()).moments.length === 0);
await page.locator('.mtx-back').click();

// ══ G. Abilities move the stage ═════════════════════════════════════════════
console.log('\n── G. Abilities');
await page.locator('[data-testid="open-abilities"]').click();
check('G: all ten abilities are listed by stage', (await page.locator('[data-testid^="ability-"]').count()) === 10);
await page.locator('[data-testid="ability-settle"]').click();
await page.locator('[data-testid="ability-check"] .pth-btn', { hasText: 'Yes, I can do this now' }).click();
await page.waitForTimeout(200);
await page.locator('.mtx-back').click();
await page.locator('.mtx-back').click();
check('G: one recognized ability is listed on the Path home', /Settle on purpose/.test(await text('[data-testid="recognized"]')));
check('G: …and the stage is still Discover', (await page.locator('[data-testid="path-stage"]').getAttribute('data-stage')) === 'discover');
await page.locator('[data-testid="open-abilities"]').click();
await page.locator('[data-testid="ability-find_practice"]').click();
await page.locator('[data-testid="ability-check"] .pth-btn', { hasText: 'Yes, I can do this now' }).click();
await page.locator('.mtx-back').click();
await page.locator('.mtx-back').click();
check('G: two recognized abilities make Establish', (await page.locator('[data-testid="path-stage"]').getAttribute('data-stage')) === 'establish');

// ══ H. Understanding, "This isn't working", pause ═══════════════════════════
console.log('\n── H. Understanding and when it isn\'t working');
await page.locator('[data-testid="open-notes"]').click();
check('H: eleven notes', (await page.locator('[data-testid^="note-"]').count()) === 11);
await page.locator('[data-testid="note-slow_breathing"]').click();
check('H: a note says how strong the evidence is', /Most of these studies are small and short/.test(await text('[data-testid="paths-note"]')));
await page.waitForTimeout(150);
check('H: …and is marked read', !!(await cm()).notesSeen.slow_breathing);
await page.locator('.mtx-back').click();
await page.locator('.mtx-back').click();
await page.locator('[data-testid="open-stuck"]').click();
await page.locator('[data-answer="heavy"]').first().click();
const heavy = await text('[data-testid="stuck-reply"]');
check('H: "Life is heavy" is met gently, with the crisis line', /Gentle practice or a pause are both fine\./.test(heavy) && /call or text 988/.test(heavy));
await page.locator('[data-testid="stuck-pause"]').click();
await page.waitForSelector('[data-testid="path-paused"]', { timeout: 5000 });
check('H: pausing keeps everything', (await cm()).paused === true && (await cm()).sessions.length === 2);
await closeSpace();
await gotoTab('Home');
check('H: Home says it is paused', (await count('[data-testid="home-path-card"][data-state="paused"]')) === 1);
await gotoTab('Today');
check('H: Today has no row while paused', (await count('[data-testid="today-path-row"]')) === 0);
await gotoTab('Home');
await page.locator('[data-testid="home-path-open"]').click();
await page.locator('[data-testid="path-resume"]').click();
await page.waitForTimeout(200);
check('H: resuming brings it back exactly', (await cm()).paused === false && (await count('[data-testid="your-practice"]')) === 1);

// ══ I. Welcome back ═════════════════════════════════════════════════════════
console.log('\n── I. Welcome back');
await closeSpace();
await page.evaluate((old) => {
  const p = JSON.parse(localStorage.getItem('profiles'));
  const s = p.me.paths.calm_mind;
  s.sessions = s.sessions.map(x => ({ ...x, date: old }));
  s.tools = s.tools.map(x => ({ ...x, date: old }));
  localStorage.setItem('profiles', JSON.stringify(p));
}, d(-20));
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
await page.locator('[data-testid="home-path-open"]').click();
await page.waitForSelector('[data-testid="path-home"]', { timeout: 5000 });
const wb = await text('[data-testid="welcome-back"]');
check('I: after twenty days, welcome back — nothing to catch up on', /Your practice is right where you left it\. There's nothing to catch up on\./.test(wb));
check('I: …nothing counted as missed', !/missed|streak|lost/i.test(wb));
await page.locator('[data-testid="welcome-two"]').click();
await page.waitForSelector('[data-testid="path-session"][data-stage="ready"]', { timeout: 5000 });
check('I: "Start with two minutes" offers two minutes', (await page.locator('.pth-chip[aria-checked="true"]', { hasText: '2 min' }).count()) === 1);
await page.locator('.pth-btn', { hasText: 'Not now' }).click();
await closeSpace();
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
await page.locator('[data-testid="home-path-open"]').click();
check('I: it is shown once per gap', (await count('[data-testid="welcome-back"]')) === 0);

// ══ J. Keep it simple, faith, the other profile ═════════════════════════════
console.log('\n── J. Settings, faith, both profiles');
await page.locator('[data-testid="open-settings"]').click();
await page.locator('[data-testid="keep-simple"]').check();
await page.waitForTimeout(150);
check('J: Keep it simple is saved', (await cm()).keepSimple === true);
await page.locator('.mtx-back').click();
await page.locator('.pth-link', { hasText: 'Choose another practice' }).click();
await page.locator('[data-testid="practice-breath_focus"]').click();
check('J: with Keep it simple, refinements wait until asked for', (await page.locator('.mtx-sec-h', { hasText: 'Variations' }).count()) === 0
  && (await page.locator('.pth-link', { hasText: 'Variations and refinements' }).count()) === 1);
await closeSpace();
await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('profiles')); p.me.faithEnabled = true; localStorage.setItem('profiles', JSON.stringify(p)); });
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
await page.locator('[data-testid="home-path-open"]').click();
await page.locator('[data-testid="open-ways"]').click();
check('J: with faith on, prayerful stillness is a way to practice', (await count('[data-testid="way-prayer"]')) === 1);
await closeSpace();
const meBefore = JSON.stringify((await store('profiles')).me.paths);
await gotoTab('Home');
await page.locator('.dash-switch-btn').click();
await page.waitForTimeout(500);
check('J: the other profile is only invited', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1 && !(await paths('girlfriend')));
await page.locator('.dash-switch-btn').click();
await page.waitForTimeout(400);
check('J: and switching back leaves the Path as it was', JSON.stringify((await store('profiles')).me.paths) === meBefore);

// ══ K. Backups and offline ══════════════════════════════════════════════════
console.log('\n── K. Backups and offline');
await gotoTab('Settings');
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.locator('button', { hasText: 'Export / Backup Data' }).click(),
]);
const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
check('K: a backup carries the Path', exported.profiles?.me?.paths?.calm_mind?.sessions?.length === 2 && exported.profiles.me.paths.focus === 'calm_mind');
const old = { ...exported, profiles: { ...exported.profiles, me: { ...exported.profiles.me } } };
delete old.profiles.me.paths;
await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
await page.waitForTimeout(2600);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('K: an older backup restores with no Path and no error', (await count('[data-testid="home-path-card"][data-state="invite"]')) === 1 && !(await paths()));
await gotoTab('Settings');
await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'new.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
await page.waitForTimeout(2600);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('K: restoring the new backup brings the Path back exactly', JSON.stringify(await paths()) === JSON.stringify(exported.profiles.me.paths));
check('K: …and XP is where it always was', (await lifetime()) === before.lifetime);
await context.setOffline(true);
await page.locator('[data-testid="home-path-open"]').click();
await page.locator('[data-testid="home-tool-slow_breathing"]').click();
await page.locator('[data-testid="tool-start"]').click();
await tick(5000);
await page.waitForTimeout(200);
check('K: offline, a tool works (the content ships with the app)', (await count('.pth-orb')) === 1);
await page.locator('[data-testid="tool-done"]').click();
await page.waitForTimeout(200);
check('K: …and is recorded', (await cm()).tools.some(t => t.toolId === 'slow_breathing'));
await context.setOffline(false);
await page.locator('[data-testid="tool-finished"]').click();

// ══ L. Delete All Data ══════════════════════════════════════════════════════
console.log('\n── L. Delete All Data');
await closeSpace();
await gotoTab('Settings');
// The danger zone is a collapsed <details>, so read its text rather than what is rendered.
const dz = await page.evaluate(() => document.querySelector('#root').textContent);
check('L: Delete All Data says it removes Paths', /experiments and Paths for this profile/.test(dz));

// ══ M. Widths ═══════════════════════════════════════════════════════════════
console.log('\n── M. Widths');
await gotoTab('Home');
for (const w of [320, 390, 430]) {
  await page.setViewportSize({ width: w, height: 844 });
  await page.locator('[data-testid="home-path-open"]').click();
  await page.waitForTimeout(300);
  const homeW = await page.evaluate(() => { const el = document.querySelector('[data-testid="paths-space"]'); return el.scrollWidth - el.clientWidth; });
  await page.locator('[data-testid="home-start"]').click();
  await page.locator('[data-testid="session-begin"]').click();
  await page.waitForTimeout(300);
  const runW = await page.evaluate(() => { const el = document.querySelector('[data-testid="paths-space"]'); return el.scrollWidth - el.clientWidth; });
  await page.locator('[data-testid="session-finish"]').click();
  await page.waitForTimeout(200);
  await closeSpace();
  const pageW = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`M: ${w}px — the Path home, a session and Home fit`, homeW <= 1 && runW <= 1 && pageW <= 1, `${homeW}/${runW}/${pageW}`);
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
