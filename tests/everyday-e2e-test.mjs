/**
 * Forge Everyday, Release 1, in a browser: an Everyday period is read as
 * worth nothing, everywhere, and nobody else sees any change.
 *
 * Run against a production build:  npx vite preview --port 4173
 * then:                            node tests/everyday-e2e-test.mjs
 *
 * Release 2 adds the choice of Everyday (tests/everyday-choice-e2e-test.mjs
 * drives it). Here a period arrives the way it would from a backup or another
 * device: written straight into storage. Each section seeds
 * the same day pattern on Forge Daily first, as a control, so every "absent"
 * assertion is one the guard is actually responsible for.
 *
 *   A. An existing user's Forge Daily is unchanged; Everyday appears only as a
 *      choice (Home's switch, Settings), and a new profile is offered both.
 *   B. An Everyday period: Lifetime XP and rank unchanged; Home, Today, habit
 *      rows, the Daily Log, Challenges and Insights show no XP, no penalty
 *      note, no missed-day notice, no comeback plan, no setback prompt.
 *   C. The era migration leaves an Everyday period alone (it restarts an old
 *      Forge Daily period, the control).
 *   D. An Everyday archive with figures in it (an older build's) counts 0.
 *   E. Starting a challenge from Everyday archives it at 0 XP and moves nothing.
 *   F. Both profiles: one in Everyday, one on Forge Daily, switching mid-session.
 *   G. Backups: Everyday live and archived survives export and import; an old
 *      backup restores as it always did.
 *   H. 320, 390 and 430px.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFile } from 'node:fs/promises';
import { openChallenge, beginSetup, passReview, pickStartDate, confirmStart } from './helpers/challenges.mjs';

const BASE = process.env.FORGE_BASE || 'http://localhost:4173';
const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const d = (o) => { const x = new Date(); x.setDate(x.getDate() + o); return iso(x); };

// ── Fixtures ────────────────────────────────────────────────────────────────
// Forge Daily's habits at their era-2 values, and Everyday's descriptor. The
// Everyday period below keeps PRICED habits on purpose: the worst an older
// build or a hand-made backup could store. It must still be worth nothing.
const FD_TASKS = [
  { id: 'fd_sleep', name: 'Hit sleep goal', icon: '😴', xp: 14, keystone: 0, source: 'template', order: 0 },
  { id: 'fd_move', name: 'Move your body', icon: '🏃', xp: 14, keystone: 0, source: 'template', order: 1 },
  { id: 'fd_mind', name: 'Mental Training', icon: '🧘', xp: 20, keystone: 1, source: 'template', order: 2 },
  { id: 'fd_read', name: 'Read', icon: '📚', xp: 11, keystone: 0, source: 'template', order: 3 },
  { id: 'fd_pray', name: 'Pray', icon: '🙏', xp: 11, keystone: 0, source: 'template', order: 4 },
  { id: 'fd_grat', name: 'Gratitude', icon: '📝', xp: 9, keystone: 0, source: 'template', order: 5 },
  { id: 'fd_water', name: 'Drink water', icon: '💧', xp: 9, keystone: 0, source: 'template', order: 6 },
  { id: 'daily_log', name: 'Daily Log', icon: '📊', xp: 12, keystone: 0, source: 'template', order: 7 },
];
const FD_META = {
  templateId: 'forge_daily', name: 'Forge Daily', emoji: '🔥', variant: null, durationDays: null,
  isBaseline: true, effort_tier: 'easy', xpEconomyVersion: 2, effortTier: 'easy', dailyBudget: 120, completionBonusXP: 0,
};
const ED_META = {
  templateId: 'forge_everyday', name: 'Everyday', emoji: '🌿', variant: null, durationDays: null,
  isBaseline: true, xpNeutral: true, effort_tier: 'easy', xpEconomyVersion: 2, effortTier: 'easy',
  dailyBudget: 0, completionBonusXP: 0,
};
const ALL = Object.fromEntries(FD_TASKS.map(t => [t.id, true]));

/** Today is day 13. Days 1–3 full, 4–8 missed, 9 partial, 10–12 missed. */
function patternDays(startAgo = 12) {
  const rec = (n, tasks) => ({ date: d(-startAgo + n - 1), dayNumber: n, tasks });
  return { 1: rec(1, { ...ALL }), 2: rec(2, { ...ALL }), 3: rec(3, { ...ALL }), 9: rec(9, { fd_read: true }) };
}

/** A Forge Daily period archived earlier, in gross accounting: +2,400 −300. */
const FD_ARCHIVE = {
  id: 'arch_fd_hist', archivedAt: d(-13), challenge: { ...FD_META }, challengeStart: d(-40), endDayNum: 27,
  endDate: d(-14), completed: false, completionDate: null, tasks: FD_TASKS, lane: 'primary',
  days: { 1: { date: d(-40), dayNumber: 1, tasks: { ...ALL } } }, quoteData: {}, weeklyReflections: {},
  weeklySessions: [], weeklyRequirements: { tracked: false },
  xpEarned: 2100, xpGained: 2400, xpLost: 300, xpAccounting: 2, badges: [], comebackHistory: [],
  xpOffset: 0, xpStartDay: 1, finalScore: null, scoreAvailable: false, passed: null,
  completionBonus: 0, bonusEarned: false, taskXP: 2100, bonusXP: 0, resultDate: null,
};

/** What an OLDER build would write for an Everyday period it did not understand. */
const STUFFED_ED_ARCHIVE = {
  ...FD_ARCHIVE, id: 'arch_ed_old', challenge: { ...ED_META }, challengeStart: d(-70), endDayNum: 29, endDate: d(-41),
  archivedAt: d(-41), xpEarned: 50000, xpGained: 52000, xpLost: 2000, taskXP: 48000, bonusXP: 2000,
  finalScore: 91, scoreAvailable: true, passed: true, completed: true, badges: ['streak_7', 'streak_14'],
};

// ── Browser plumbing ────────────────────────────────────────────────────────
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function gotoTab(name) {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('.bottom-nav .nav-tab')].find(x => new RegExp(n, 'i').test(x.textContent));
    if (b) b.click();
  }, name);
  await page.waitForTimeout(450);
}
const store = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const text = async (sel) => ((await page.locator(sel).count()) ? (await page.locator(sel).first().textContent()) || '' : '');
const count = (sel) => page.locator(sel).count();

async function seed({ me = null, gf = null, allDays = { me: {}, girlfriend: {} }, archives = { me: [], girlfriend: [] }, active = 'me' }) {
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('activeProfile', JSON.stringify('me')); });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.evaluate(({ me, gf, allDays, archives, active }) => {
    const p = JSON.parse(localStorage.getItem('profiles'));
    if (me) Object.assign(p.me, me);
    if (gf) Object.assign(p.girlfriend, gf);
    localStorage.setItem('profiles', JSON.stringify(p));
    localStorage.setItem('allDays', JSON.stringify(allDays));
    localStorage.setItem('archives', JSON.stringify(archives));
    localStorage.setItem('activeProfile', JSON.stringify(active));
  }, { me, gf, allDays, archives, active });
  await page.reload();
  await page.waitForSelector('.dashboard', { timeout: 10000 });
  await page.waitForTimeout(600);
}

async function lifetime() {
  await gotoTab('Home');
  await page.waitForSelector('.f41-rank-xp-num', { timeout: 8000 });
  return Number(((await page.textContent('.f41-rank-xp-num')) || '').replace(/[^\d-]/g, ''));
}
const rankName = () => text('.f41-rank-badge');

/** Every visible word on a tab, for "nothing says X" checks. */
async function tabText(name) {
  await gotoTab(name);
  await page.waitForTimeout(300);
  return page.evaluate(() => document.querySelector('#root')?.innerText || '');
}

const segment = (meta, startAgo = 12, extra = {}) => ({
  challengeStart: d(-startAgo), activeChallenge: { ...meta }, tasks: FD_TASKS, xpPenalties: true,
  xpStartDay: 1, xpOffset: 0, ...extra,
});

await page.goto(BASE);
await page.evaluate(() => { localStorage.setItem('activeProfile', JSON.stringify('me')); });
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 15000 });

// ══ A. An existing user: Forge Daily unchanged, Everyday only as a choice ═════
console.log('\n── A. Existing users');
await seed({ me: segment(FD_META), allDays: { me: patternDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
const words = [await tabText('Home'), await tabText('Today'), await tabText('Challenges'), await tabText('Insights'), await tabText('Settings')];
check('A (control): Settings shows Challenge XP on Forge Daily', /Challenge XP/.test(words[4]));
check('A: Today, Challenges and Insights say nothing about Everyday',
  [words[1], words[2], words[3]].every(w => !/Everyday/.test(w)));
check('A: Home offers Everyday only as a switch, under the Forge Daily banner',
  /Switch to Everyday/.test(words[0]) && !/Everyday: no XP/.test(words[0]) && /No Active Challenge\./.test(words[0]));
check('A: Settings offers it under Between challenges, and says Everyday never costs XP',
  /Between challenges/i.test(words[4]) && /Everyday never costs XP/.test(words[4]));
await gotoTab('Home');
check('A: Forge Daily keeps its banner and penalty note', (await count('[data-testid="fd-penalty-note"]')) === 1
  && /−?60 XP|60 XP/.test(await text('[data-testid="fd-penalty-note"]')));
// The controls: this same day pattern triggers every notice on Forge Daily.
check('A (control): the missed-day notice shows on Forge Daily', (await count('.wb-card')) === 1);
check('A (control): the comeback plan is offered on Forge Daily', (await count('.comeback-card')) === 1);
check('A (control): the Challenge XP figure shows on Forge Daily', /Challenge:/.test(await text('.xp-split-row')));
const fdLifetime = await lifetime();
await gotoTab('Today');
await page.waitForSelector('.daily-view', { timeout: 8000 });
check('A (control): Today shows XP on Forge Daily', (await count('.f4-xp-stack')) === 1);
check('A (control): habit rows show XP on Forge Daily', (await count('.check-xp')) > 0);
check('A (control): the header says Daily Baseline', /Daily Baseline/.test(await text('.f4-challenge-kicker')));
await gotoTab('Insights');
check('A (control): Insights offers the setback prompt on Forge Daily', (await count('.setback-card')) === 1);

// A brand-new profile chooses: Everyday or Forge Daily, neither preselected
// (decision 3), and a challenge separately.
await seed({});
const fresh = await tabText('Home');
check('A: a new profile is offered Everyday and Forge Daily, side by side',
  /Start Forge Daily/.test(fresh) && /Start Everyday/.test(fresh) && (await count('[data-testid="option-everyday"]')) === 1 && (await count('[data-testid="option-forge-daily"]')) === 1);

// ══ B. An Everyday period ═══════════════════════════════════════════════════
console.log('\n── B. An Everyday period');
// Lifetime XP with only the history, no live segment at all.
await seed({ archives: { me: [FD_ARCHIVE], girlfriend: [] } });
const historyOnly = await lifetime();
const historyRank = await rankName();
check('B: the history alone is worth 2,100 XP (2,400 − 300)', historyOnly === 2100, String(historyOnly));

await seed({ me: segment(ED_META), allDays: { me: patternDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
const edLifetime = await lifetime();
check('B: 12 days of Everyday — full, partial and missed days — leave Lifetime XP exactly where it was',
  edLifetime === historyOnly, `${edLifetime} vs ${historyOnly}`);
check('B: and the rank', (await rankName()) === historyRank, `${await rankName()} vs ${historyRank}`);
check('B (control): the same days on Forge Daily did move it', fdLifetime !== historyOnly, `${fdLifetime}`);

await gotoTab('Home');
check('B: Home names the period Everyday', /Everyday/.test(await text('.dash-challenge-label')));
check('B: the banner says no XP is earned or lost',
  /no XP earned or lost/i.test(await text('[data-testid="everyday-banner"]')));
check('B: …and that rank and Lifetime XP stay where they are',
  /rank and Lifetime XP stay where they are/i.test(await text('[data-testid="everyday-banner"]')));
check('B: no Forge Daily penalty note', (await count('[data-testid="fd-penalty-note"]')) === 0);
check('B: the rank card shows no Challenge XP figure', !/Challenge:/.test(await text('.xp-split-row'))
  && /no XP earned or lost/.test(await text('[data-testid="everyday-xp-note"]')));
check('B: no missed-day notice, though seven days were missed', (await count('.wb-card')) === 0);
check('B: no comeback plan, though the last week was mostly empty', (await count('.comeback-card')) === 0);
check('B: no "wasn\'t fully completed" warning', (await count('.warn-banner')) === 0);
check('B: the challenge card calls it Everyday, a baseline',
  (await text('.f41-chal-name')).trim() === 'Everyday' && /Baseline/.test(await text('.f41-status')));
check('B: there is still a way to start a challenge',
  (await page.locator('[data-testid="everyday-banner"] button', { hasText: 'Start New Challenge' }).count()) === 1);

// Rank details: no missed-day deduction listed.
await page.locator('.xp-details-btn', { hasText: 'Details' }).click();
await page.waitForTimeout(400);
const detailsTxt = await text('.rank-details-card');
check('B: rank details list no missed-day deduction', !/Missed Days?:?\s*−/i.test(detailsTxt) && !/−\d/.test(detailsTxt),
  detailsTxt.replace(/\s+/g, ' ').slice(0, 160));
await page.locator('.xp-details-btn', { hasText: 'Details' }).click();
await page.waitForTimeout(200);

await gotoTab('Today');
await page.waitForSelector('.daily-view', { timeout: 8000 });
check('B: Today\'s header says Everyday', (await text('.f4-challenge-kicker')).trim() === 'Everyday');
check('B: Today shows no XP earned or left', (await count('.f4-xp-stack')) === 0 && (await count('.f4-xp-note')) === 0);
check('B: habit rows carry no XP label', (await count('.check-xp')) === 0, String(await count('.check-xp')));
check('B: the habits are all there', (await page.locator('.check-item').count()) >= 7);
const logHead = await text('.daily-log-card .f4-card-head');
check('B: the Daily Log quotes no XP', /Not logged/.test(logHead) && !/XP/.test(logHead), logHead.trim());

// Ticking a habit is saved like anywhere else, and moves nothing.
await page.locator('[role="checkbox"]', { hasText: 'Read' }).first().click();
await page.waitForTimeout(500);
const today13 = (await store('allDays')).me?.[13];
check('B: ticking a habit is saved to today\'s record', today13?.tasks?.fd_read === true);
check('B: …Today still shows no XP', (await count('.f4-xp-stack')) === 0 && (await count('.check-xp')) === 0);
check('B: …and Lifetime XP does not move', (await lifetime()) === historyOnly);
check('B: …with no "+XP" animation', (await count('.xp-float')) === 0);
// A full day, every habit: still nothing.
await gotoTab('Today');
for (const t of FD_TASKS.filter(x => x.id !== 'daily_log' && x.id !== 'fd_read')) {
  await page.locator('[role="checkbox"]', { hasText: t.name }).first().click();
  await page.waitForTimeout(120);
}
await page.waitForTimeout(400);
check('B: a full day earns nothing either', (await lifetime()) === historyOnly);

await gotoTab('Challenges');
await page.waitForSelector('.challenges-view', { timeout: 8000 });
check('B: Challenges says you are on Everyday, with no challenge running',
  /You’re on Everyday/.test(await page.evaluate(() => document.querySelector('.challenges-view')?.innerText || '')));
const settingsTxt = await tabText('Settings');
check('B: Settings shows Everyday instead of a Challenge XP figure',
  /Everyday\s*No XP earned or lost/.test(settingsTxt) && !/Challenge XP/.test(settingsTxt));
await gotoTab('Insights');
check('B: Insights has no XP trend', (await count('.xp-trend-card')) === 0);
check('B: …and no setback prompt', (await count('.setback-card')) === 0);
check('B: …but still reads the days', (await page.evaluate(() => document.querySelector('.ins-content')?.innerText || '')).length > 50);

// The XP trend, on its own pattern: XP rising while energy is low is what
// Insights warns about on Forge Daily. The same days on Everyday show nothing.
const lowEnergyDays = () => Object.fromEntries(Array.from({ length: 6 }, (_, i) => [i + 1,
  { date: d(-5 + i), dayNumber: i + 1, tasks: { ...ALL }, energy: 3, mood: 4 }]));
await seed({ me: segment(FD_META, 5), allDays: { me: lowEnergyDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
await gotoTab('Insights');
check('B (control): on Forge Daily, rising XP with low energy shows the XP trend warning', (await count('.xp-trend-card')) === 1);
await seed({ me: segment(ED_META, 5), allDays: { me: lowEnergyDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
await gotoTab('Insights');
check('B: on Everyday, the same days show no XP trend', (await count('.xp-trend-card')) === 0);
check('B: …while the rest of Insights still reads them', /energy|Energy/.test(await page.evaluate(() => document.querySelector('.ins-content')?.innerText || '')));

// Reload: still nothing.
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 10000 });
check('B: after a reload, Lifetime XP is unchanged', (await lifetime()) === historyOnly);
check('B: …and the period is still Everyday', (await store('profiles')).me.activeChallenge.templateId === 'forge_everyday');

// ══ C. The era migration leaves Everyday alone ═══════════════════════════════
console.log('\n── C. Era migration');
for (const [label, meta] of [
  ['an old-economy Everyday period', { ...ED_META, xpEconomyVersion: 1 }],
  ['an unstamped Everyday period', (() => { const m = { ...ED_META }; delete m.xpEconomyVersion; delete m.dailyBudget; return m; })()],
]) {
  const days = patternDays(20);
  await seed({ me: segment(meta, 20), allDays: { me: days, girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
  await page.waitForTimeout(500);
  const p = (await store('profiles')).me;
  check(`C: ${label} keeps its start date`, p.challengeStart === d(-20), p.challengeStart);
  check(`C: ${label} is not archived or restarted`, (await store('archives')).me.length === 1 && !p.xpEconomyMigratedAt);
  check(`C: ${label} keeps its descriptor as stored`, JSON.stringify(p.activeChallenge) === JSON.stringify(meta));
  check(`C: ${label} keeps its day records`, JSON.stringify((await store('allDays')).me) === JSON.stringify(days));
}
// Control: the same old-economy period on Forge Daily IS restarted on the new economy.
await seed({ me: segment({ ...FD_META, xpEconomyVersion: 1 }, 20), allDays: { me: patternDays(20), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
await page.waitForTimeout(500);
const migrated = (await store('profiles')).me;
check('C (control): an old-economy Forge Daily period is migrated as before',
  migrated.challengeStart === d(0) && !!migrated.xpEconomyMigratedAt && (await store('archives')).me.length === 2);

// ══ D. An Everyday archive with figures in it ════════════════════════════════
console.log('\n── D. Archives');
await seed({ me: segment(ED_META), allDays: { me: patternDays(), girlfriend: {} }, archives: { me: [STUFFED_ED_ARCHIVE, FD_ARCHIVE], girlfriend: [] } });
check('D: an Everyday archive holding 50,000 XP adds nothing to Lifetime XP', (await lifetime()) === historyOnly,
  String(await lifetime()));
check('D: no streak badges from it', !/streak_7|7-Day/i.test(await text('.f41-achievements, .achievements-card')));
await gotoTab('Challenges');
await page.locator('[aria-label="Challenge history"]').click();
await page.waitForTimeout(500);
const historyRows = await page.evaluate(() => [...document.querySelectorAll('.f4c-hist')]
  .map(e => e.innerText).filter(t => /Everyday/.test(t)));
check('D: Challenge History lists the Everyday period', historyRows.length >= 1);
check('D: …with no XP figure and no pass', historyRows.every(t => !/50,000|\+50/.test(t) && !/Passed/i.test(t)),
  historyRows.map(t => t.replace(/\s+/g, ' ').slice(0, 90)).join(' | '));
const storedArch = (await store('archives')).me.find(a => a.id === 'arch_fd_hist');
check('D: the other archive is untouched in storage', JSON.stringify(storedArch) === JSON.stringify(FD_ARCHIVE));

// ══ E. Starting a challenge from Everyday ════════════════════════════════════
console.log('\n── E. Leaving Everyday');
await seed({ me: segment(ED_META), allDays: { me: patternDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
const ledgerBefore = JSON.stringify((await store('profiles')).me.xpLedger?.carried || []);
await gotoTab('Challenges');
await page.waitForSelector('.challenges-view', { timeout: 8000 });
await openChallenge(page, 'Fat Loss Challenge');
await page.locator('.tpl-duration-card', { hasText: '14 DAYS' }).click();
await page.waitForTimeout(150);
await beginSetup(page);
await passReview(page);
await page.waitForSelector('.letter-modal', { timeout: 8000 });
await page.locator('.letter-modal .letter-textarea').first().fill('Steady, not perfect.');
await page.locator('.letter-modal .btn-primary', { hasText: 'Save & Begin' }).click();
await page.waitForSelector('.start-when-options', { timeout: 8000 });
await pickStartDate(page, 'today');
await confirmStart(page);
await page.waitForSelector('.daily-view', { timeout: 8000 });
const after = await store('profiles');
const archAfter = (await store('archives')).me;
const edArch = archAfter.find(a => a.challenge?.templateId === 'forge_everyday');
check('E: the challenge started', after.me.activeChallenge.templateId === 'fat_loss_phase');
check('E: the Everyday period was archived', !!edArch && archAfter.length === 2);
check('E: …at 0 XP', edArch && edArch.xpEarned === 0 && edArch.xpGained === 0 && edArch.xpLost === 0
  && edArch.taskXP === 0 && edArch.bonusXP === 0, edArch && JSON.stringify({ e: edArch.xpEarned, g: edArch.xpGained, l: edArch.xpLost }));
check('E: …with no score, no pass or fail and no badges', edArch && edArch.finalScore === null && edArch.passed === null
  && edArch.completed === false && edArch.badges.length === 0);
check('E: …and its days kept for Insights', edArch && ['1', '2', '3', '9'].every(k => !!edArch.days?.[k]),
  edArch && Object.keys(edArch.days || {}).join(','));
check('E: no carried ledger record was written', JSON.stringify(after.me.xpLedger?.carried || []) === ledgerBefore);
check('E: Lifetime XP did not move', (await lifetime()) === historyOnly);
check('E: Home now shows the challenge', /Fat Loss/.test(await text('.dash-challenge-label')));
check('E: and the challenge earns XP as usual (Today shows XP)', await (async () => {
  await gotoTab('Today'); await page.waitForSelector('.daily-view', { timeout: 8000 });
  return (await count('.f4-xp-stack')) === 1 && (await count('.check-xp')) > 0;
})());

// ══ F. Both profiles ═════════════════════════════════════════════════════════
console.log('\n── F. Both profiles');
const gfDays = { 1: { date: d(-4), dayNumber: 1, tasks: { ...ALL } }, 2: { date: d(-3), dayNumber: 2, tasks: { ...ALL } },
  3: { date: d(-2), dayNumber: 3, tasks: { ...ALL } }, 4: { date: d(-1), dayNumber: 4, tasks: { ...ALL } } };
await seed({
  me: segment(ED_META), gf: segment(FD_META, 4),
  allDays: { me: patternDays(), girlfriend: gfDays }, archives: { me: [FD_ARCHIVE], girlfriend: [] },
});
const meL = await lifetime();
check('F: in Everyday, me shows the Everyday banner', (await count('[data-testid="everyday-banner"]')) === 1);
await page.locator('.dash-switch-btn').click();
await page.waitForTimeout(600);
check('F: the other profile is on Forge Daily, with its penalty note', (await count('[data-testid="fd-penalty-note"]')) === 1
  && (await count('[data-testid="everyday-banner"]')) === 0);
check('F: …and its Challenge XP figure', /Challenge:/.test(await text('.xp-split-row')));
const gfL = await lifetime();
check('F: …and real XP from four full days', gfL > 0, String(gfL));
await gotoTab('Today');
await page.waitForSelector('.daily-view', { timeout: 8000 });
check('F: its Today shows XP', (await count('.f4-xp-stack')) === 1 && (await count('.check-xp')) > 0);
await page.locator('[role="checkbox"]', { hasText: 'Read' }).first().click();
await page.waitForTimeout(500);
check('F: ticking a habit there earns XP', (await lifetime()) > gfL);
await gotoTab('Home');
await page.locator('.dash-switch-btn').click();
await page.waitForTimeout(600);
check('F: switching back, Everyday is untouched', (await lifetime()) === meL && (await count('[data-testid="everyday-banner"]')) === 1);
await gotoTab('Today');
await page.waitForSelector('.daily-view', { timeout: 8000 });
check('F: …and its Today still shows no XP', (await count('.f4-xp-stack')) === 0 && (await count('.check-xp')) === 0);
check('F: each profile kept its own records', (await store('allDays')).girlfriend[5]?.tasks?.fd_read === true
  && !(await store('allDays')).me[13]);

// ══ G. Backups ═══════════════════════════════════════════════════════════════
console.log('\n── G. Backups');
await seed({ me: segment(ED_META), allDays: { me: patternDays(), girlfriend: {} }, archives: { me: [STUFFED_ED_ARCHIVE, FD_ARCHIVE], girlfriend: [] } });
const preExport = await lifetime();
await gotoTab('Settings');
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.locator('button', { hasText: 'Export / Backup Data' }).click(),
]);
const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
check('G: the backup carries the live Everyday period', exported.profiles?.me?.activeChallenge?.templateId === 'forge_everyday');
check('G: …and the archived one', (exported.archives?.me || []).some(a => a.challenge?.templateId === 'forge_everyday'));
check('G: …and no new storage key', Object.keys(exported).every(k =>
  ['profiles', 'allDays', 'activeProfile', 'quoteData', 'experiments', 'dismissedHints', 'archives', 'notifPrefs', 'weeklyReflections',
    'exportedAt', 'version', 'appVersion', 'pastSelf', 'backupVersion'].includes(k)), Object.keys(exported).join(','));

// Restore it over a different state.
await seed({ me: segment(FD_META), allDays: { me: patternDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
await gotoTab('Settings');
await page.locator('input[type="file"][accept*="json"]').setInputFiles({
  name: 'forge-backup-everyday.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)),
});
await page.waitForTimeout(2400);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('G: restoring it brings Everyday back', (await store('profiles')).me.activeChallenge.templateId === 'forge_everyday');
check('G: …with Lifetime XP exactly as before the export', (await lifetime()) === preExport, `${await lifetime()} vs ${preExport}`);
check('G: …and the Everyday banner', (await count('[data-testid="everyday-banner"]')) === 1);

// An old backup (no Everyday anywhere) restores as it always did.
const oldBackup = {
  ...exported,
  profiles: { ...exported.profiles, me: { ...exported.profiles.me, ...segment(FD_META) } },
  archives: { me: [FD_ARCHIVE], girlfriend: [] },
};
await gotoTab('Settings');
await page.locator('input[type="file"][accept*="json"]').setInputFiles({
  name: 'forge-backup-old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(oldBackup)),
});
await page.waitForTimeout(2400);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('G: an old backup restores onto Forge Daily', (await store('profiles')).me.activeChallenge.templateId === 'forge_daily'
  && (await count('[data-testid="fd-penalty-note"]')) === 1);
check('G: …with its XP exactly as on Forge Daily before', (await lifetime()) === fdLifetime, `${await lifetime()} vs ${fdLifetime}`);

// ══ H. Widths ════════════════════════════════════════════════════════════════
console.log('\n── H. Widths');
await seed({ me: segment(ED_META), allDays: { me: patternDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
for (const w of [320, 390, 430]) {
  await page.setViewportSize({ width: w, height: 844 });
  for (const tab of ['Home', 'Today']) {
    await gotoTab(tab);
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="everyday-banner"], .f4-challenge-card');
      const r = el ? el.getBoundingClientRect() : null;
      return { overflow: document.documentElement.scrollWidth - window.innerWidth,
        inside: !r || (r.left >= -1 && r.right <= window.innerWidth + 1) };
    });
    check(`H: ${tab} at ${w}px has no horizontal overflow`, m.overflow <= 1 && m.inside, `${m.overflow}px`);
  }
}
await page.setViewportSize({ width: 390, height: 844 });

check('no page errors throughout',
  errors.filter(e => !/favicon|manifest|service worker|404|Failed to fetch/i.test(e)).length === 0,
  errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter(x => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
