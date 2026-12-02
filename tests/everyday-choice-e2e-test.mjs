/**
 * Forge Everyday, Release 2, in a browser: choosing Everyday or Forge Daily.
 *
 * Run against a production build:  npx vite preview --port 4173
 * then:                            node tests/everyday-choice-e2e-test.mjs
 *
 * Every transition is driven through the real buttons. Around each one the
 * test reads Lifetime XP, the archives and the day records, so "nothing earned
 * or lost" and "nothing already recorded changes" are checked, not assumed.
 *
 *   A. First start: a new profile chooses Everyday (or Forge Daily).
 *   B. Forge Daily to Everyday from Home: Forge Daily's period archived with its
 *      XP, today's log carried, Lifetime XP and rank unchanged, nothing shown in
 *      XP afterwards.
 *   C. Back to Forge Daily: fresh from today, nothing backdated, nothing
 *      copied; once a week.
 *   D. A completed challenge lands on the chosen baseline; the control lands
 *      on Forge Daily as before. The completion screen offers the other.
 *   E. A running support challenge keeps Forge Daily, and says why.
 *   F. Settings: Between challenges, Start New Challenge landing on it, the
 *      penalties line, and the restore warning from Everyday.
 *   G. Paths: the Forge Daily note offers Everyday, once per Forge Daily period.
 *   H. Both profiles; a backup carrying the choice; 320px.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFile } from 'node:fs/promises';

const BASE = process.env.FORGE_BASE || 'http://localhost:4173';
const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const d = (o) => { const x = new Date(); x.setDate(x.getDate() + o); return iso(x); };
const TODAY = d(0);

// ── Fixtures ────────────────────────────────────────────────────────────────
const FD_TASKS = [
  { id: 'fd_sleep', name: 'Hit sleep goal', icon: '😴', xp: 14, keystone: 0, source: 'template', order: 0, challenges: ['primary'] },
  { id: 'fd_move', name: 'Move your body', icon: '🏃', xp: 14, keystone: 0, source: 'template', order: 1, challenges: ['primary'] },
  { id: 'fd_mind', name: 'Mental Training', icon: '🧘', xp: 20, keystone: 1, source: 'template', order: 2, challenges: ['primary'] },
  { id: 'fd_read', name: 'Read', icon: '📚', xp: 11, keystone: 0, source: 'template', order: 3, challenges: ['primary'] },
  { id: 'fd_pray', name: 'Pray', icon: '🙏', xp: 11, keystone: 0, source: 'template', order: 4, challenges: ['primary'] },
  { id: 'fd_grat', name: 'Gratitude', icon: '📝', xp: 9, keystone: 0, source: 'template', order: 5, challenges: ['primary'] },
  { id: 'fd_water', name: 'Drink water', icon: '💧', xp: 9, keystone: 0, source: 'template', order: 6, challenges: ['primary'] },
  { id: 'daily_log', name: 'Daily Log', icon: '📊', xp: 12, keystone: 0, source: 'template', order: 7, challenges: ['primary'] },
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

/** A Forge Daily period archived earlier: +2,400 −300. */
const FD_ARCHIVE = {
  id: 'arch_fd_hist', archivedAt: d(-30), challenge: { ...FD_META }, challengeStart: d(-60), endDayNum: 29,
  endDate: d(-32), completed: false, completionDate: null, tasks: FD_TASKS, lane: 'primary',
  days: { 1: { date: d(-60), dayNumber: 1, tasks: { ...ALL } } }, quoteData: {}, weeklyReflections: {},
  weeklySessions: [], weeklyRequirements: { tracked: false },
  xpEarned: 2100, xpGained: 2400, xpLost: 300, xpAccounting: 2, badges: [], comebackHistory: [],
  xpOffset: 0, xpStartDay: 1, finalScore: null, scoreAvailable: false, passed: null,
  completionBonus: 0, bonusEarned: false, taskXP: 2100, bonusXP: 0, resultDate: null,
};

/** A challenge that ended early a few days ago, to restore from Everyday. */
const ENDED_CHALLENGE = {
  ...FD_ARCHIVE, id: 'arch_sleep_reset', challenge: { templateId: 'sleep_reset_challenge', name: 'Sleep Reset', emoji: '😴', variant: 'standard', durationDays: 21, xpEconomyVersion: 2, effortTier: 'medium', dailyBudget: 200 },
  challengeStart: d(-10), endDayNum: 5, endDate: d(-6), archivedAt: d(-5), xpEarned: 300, xpGained: 300, xpLost: 0, taskXP: 300,
  days: Object.fromEntries([1, 2, 3, 4, 5].map(n => [n, { date: d(-10 + n - 1), dayNumber: n, tasks: { ...ALL } }])),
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
const tap = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(350); };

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
const prof = async (id = 'me') => (await store('profiles'))[id];

const segment = (meta, startAgo, extra = {}) => ({
  challengeStart: d(-startAgo), activeChallenge: { ...meta }, tasks: FD_TASKS, xpPenalties: true,
  xpStartDay: 1, xpOffset: 0, ...extra,
});
/** Forge Daily for 5 days: days 1–3 full, day 4 missed, today (5) partly done with a Daily Log. */
const fdDays = () => ({
  1: { date: d(-4), dayNumber: 1, tasks: { ...ALL } },
  2: { date: d(-3), dayNumber: 2, tasks: { ...ALL } },
  3: { date: d(-2), dayNumber: 3, tasks: { ...ALL } },
  5: { date: TODAY, dayNumber: 5, tasks: { fd_read: true, fd_water: true, daily_log: true }, mood: 4, energy: 3, stress: 2 },
});

async function confirmSwitch() {
  await page.waitForSelector('[data-testid="baseline-switch-confirm"]', { timeout: 5000 });
  await tap('[data-testid="baseline-switch-go"]');
  await page.waitForTimeout(500);
}

await page.goto(BASE);
await page.evaluate(() => { localStorage.setItem('activeProfile', JSON.stringify('me')); });
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 15000 });

// ══ A. First start ══════════════════════════════════════════════════════════
console.log('\n── A. First start');
await seed({});
await gotoTab('Home');
check('A: a new profile is offered Everyday and Forge Daily side by side, with what each means',
  (await count('[data-testid="option-everyday"]')) === 1 && (await count('[data-testid="option-forge-daily"]')) === 1
  && /no XP gained or lost/.test(await text('[data-testid="option-everyday"]')) && /XP/.test(await text('[data-testid="option-forge-daily"]')));
check('A: neither is preselected: nothing is running yet', !(await prof()).activeChallenge || !(await prof()).challengeStart);
const a0 = await lifetime();
await tap('[data-testid="start-everyday"]');
let P = await prof();
check('A: Start Everyday starts Everyday today', P.activeChallenge?.templateId === 'forge_everyday' && P.challengeStart === TODAY);
check('A: …stamped with zero-XP habits', (P.tasks || []).length === 8 && P.tasks.every(t => t.xp === 0));
check('A: …and remembered as what runs between challenges', P.betweenChallenges === 'forge_everyday');
check('A: Home says no XP is earned or lost', (await count('[data-testid="everyday-banner"]')) === 1);
await gotoTab('Today');
await page.waitForSelector('.daily-view', { timeout: 8000 });
check('A: Today works, with no XP shown and the header saying Everyday', (await count('.f4-xp-stack')) === 0 && /Everyday/.test(await text('.f4-challenge-kicker')));
const firstHabit = page.locator('.check-item, .habit-row, [data-task-id]').first();
if (await firstHabit.count()) { await firstHabit.click().catch(() => {}); await page.waitForTimeout(300); }
check('A: Lifetime XP is untouched', (await lifetime()) === a0, `${await lifetime()} vs ${a0}`);

// ══ B. Forge Daily to Everyday, from Home ═══════════════════════════════════
console.log('\n── B. Forge Daily to Everyday');
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} }, archives: { me: [FD_ARCHIVE], girlfriend: [] } });
const b0 = await lifetime();
const r0 = await rankName();
check('B (control): Forge Daily shows its banner, its penalty note and the switch', (await count('[data-testid="fd-penalty-note"]')) === 1 && (await count('[data-testid="switch-to-everyday"]')) === 1);
await tap('[data-testid="switch-to-everyday"]');
check('B: the switch asks first, and says what changes', /XP you earned in Forge Daily is kept/.test(await text('[data-testid="baseline-switch-confirm"]'))
  && /once a week/.test(await text('[data-testid="baseline-switch-confirm"]')));
await confirmSwitch();
P = await prof();
const archB = (await store('archives')).me;
const daysB = (await store('allDays')).me;
check('B: Everyday starts today', P.activeChallenge?.templateId === 'forge_everyday' && P.challengeStart === TODAY && P.betweenChallenges === 'forge_everyday');
const fdBank = archB.find(a => a.challenge?.templateId === 'forge_daily' && a.challengeStart === d(-4));
check('B: Forge Daily\'s period is archived, today included, with its XP', !!fdBank && fdBank.days?.[5]?.tasks?.fd_read === true && fdBank.xpGained > 0, fdBank ? `+${fdBank.xpGained} −${fdBank.xpLost}` : 'none');
check('B: the older archive is untouched', JSON.stringify(archB.find(a => a.id === 'arch_fd_hist')) === JSON.stringify(FD_ARCHIVE));
check('B: today\'s record comes along as Everyday\'s Day 1, Daily Log and all', daysB[1]?.date === TODAY && daysB[1]?.mood === 4 && daysB[1]?.tasks?.fd_read === true && Object.keys(daysB).join() === '1');
check('B: Lifetime XP is exactly what it was', (await lifetime()) === b0, `${await lifetime()} vs ${b0}`);
check('B: …and so is the rank', (await rankName()) === r0);
check('B: Home now reads Everyday, with no penalty note and no missed-day notice', (await count('[data-testid="everyday-banner"]')) === 1 && (await count('[data-testid="fd-penalty-note"]')) === 0 && (await count('.wb-card')) === 0);
await gotoTab('Today');
await page.waitForSelector('.daily-view', { timeout: 8000 });
check('B: Today shows today\'s ticks, with no XP', (await count('.f4-xp-stack')) === 0 && (await count('.check-xp')) === 0);
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 }); await page.waitForTimeout(500);
check('B: after a reload, Lifetime XP is still the same', (await lifetime()) === b0);

// ══ C. Back to Forge Daily, once a week ═════════════════════════════════════
console.log('\n── C. Back to Forge Daily');
await gotoTab('Home');
check('C: Everyday offers Forge Daily back', (await count('[data-testid="switch-to-forge-daily"]')) === 1);
await tap('[data-testid="switch-to-forge-daily"]');
check('C: …saying it starts fresh today and charges nothing before', /starts fresh today/.test(await text('[data-testid="baseline-switch-confirm"]')) && /Nothing before today is charged/.test(await text('[data-testid="baseline-switch-confirm"]')));
await confirmSwitch();
P = await prof();
const archC = (await store('archives')).me;
check('C: Forge Daily starts today, dated as a return', P.activeChallenge?.templateId === 'forge_daily' && P.challengeStart === TODAY && P.forgeDailyReturnedAt === TODAY && P.betweenChallenges === 'forge_daily');
check('C: its habits are priced again', P.tasks.some(t => t.xp > 0));
check('C: nothing is copied into Forge Daily', Object.keys((await store('allDays')).me || {}).length === 0);
const edBank = archC.find(a => a.challenge?.templateId === 'forge_everyday');
check('C: the Everyday period is archived at zero', !!edBank && edBank.xpEarned === 0 && edBank.xpGained === 0 && edBank.xpLost === 0);
check('C: Lifetime XP is still exactly the same', (await lifetime()) === b0, `${await lifetime()} vs ${b0}`);
check('C: nothing is backdated: no missed-day notice', (await count('.wb-card')) === 0);
await tap('[data-testid="switch-to-everyday"]');
await confirmSwitch();
check('C: Everyday again, any time', (await prof()).activeChallenge?.templateId === 'forge_everyday');
check('C: but Forge Daily waits a week: no switch, and the day it opens instead', (await count('[data-testid="switch-to-forge-daily"]')) === 0
  && (await count('[data-testid="forge-daily-opens"]')) === 1 && /once a week/.test(await text('[data-testid="forge-daily-opens"]')));
await page.evaluate((ago) => { const p = JSON.parse(localStorage.getItem('profiles')); p.me.forgeDailyReturnedAt = ago; localStorage.setItem('profiles', JSON.stringify(p)); }, d(-7));
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 }); await page.waitForTimeout(500);
await gotoTab('Home');
check('C: a week after the last return, it is open again', (await count('[data-testid="switch-to-forge-daily"]')) === 1);
check('C: and across all of it, Lifetime XP never moved', (await lifetime()) === b0);

// ══ D. A completed challenge lands on the chosen baseline ═══════════════════
console.log('\n── D. After a challenge');
const finished = (extra) => segment({ templateId: 'sleep_reset_challenge', name: 'Sleep Reset', emoji: '😴', variant: 'standard', durationDays: 14, xpEconomyVersion: 2, effortTier: 'medium', dailyBudget: 200, completionBonusXP: 560, passingScore: 70 }, 14, extra);
const fourteen = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, { date: d(-14 + i), dayNumber: i + 1, tasks: { ...ALL }, mood: 6 }]));
await seed({ me: finished({}), allDays: { me: fourteen, girlfriend: {} } });
await page.waitForSelector('.challenge-complete-screen', { timeout: 10000 });
check('D (control): with no choice made, a finished challenge lands on Forge Daily, as before', (await prof()).activeChallenge?.templateId === 'forge_daily'
  && /Return to Forge Daily/.test(await text('.challenge-complete-screen')));
check('D (control): …and the completion screen offers Everyday', (await count('.challenge-complete-screen [data-testid="switch-to-everyday"]')) === 1);
await seed({ me: finished({ betweenChallenges: 'forge_everyday' }), allDays: { me: fourteen, girlfriend: {} } });
await page.waitForSelector('.challenge-complete-screen', { timeout: 10000 });
P = await prof();
check('D: having chosen Everyday, a finished challenge lands on Everyday', P.activeChallenge?.templateId === 'forge_everyday' && P.challengeStart === TODAY);
check('D: the challenge is archived with its XP, as always', (await store('archives')).me.some(a => a.challenge?.templateId === 'sleep_reset_challenge' && a.xpEarned > 0));
check('D: the completion screen says where they are and offers Forge Daily', /Continue in Everyday/.test(await text('.challenge-complete-screen'))
  && /on Everyday until you choose/.test(await text('[data-testid="cc-landed"]')) && (await count('.challenge-complete-screen [data-testid="switch-to-forge-daily"]')) === 1);
await page.locator('[data-testid="cc-continue"]').click(); await page.waitForTimeout(500);
const d1 = await lifetime();
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 }); await page.waitForTimeout(500);
check('D: Everyday adds nothing afterwards', (await lifetime()) === d1);

// ══ E. A running support challenge keeps Forge Daily ════════════════════════
console.log('\n── E. A support challenge');
await seed({ me: segment(FD_META, 4, { supportChallenge: { templateId: 'cold_shower_challenge', name: 'Cold Showers', emoji: '🧊', durationDays: 14, xpEconomyVersion: 2 }, supportChallengeStart: d(-2) }), allDays: { me: fdDays(), girlfriend: {} } });
await gotoTab('Home');
check('E: no switch while a support challenge runs, and the reason is given', (await count('[data-testid="switch-to-everyday"]')) === 0
  && /Everyday opens once Cold Showers ends/.test(await text('[data-testid="everyday-after-support"]')));
check('E: Forge Daily is untouched', (await prof()).activeChallenge?.templateId === 'forge_daily');

// ══ F. Settings ═════════════════════════════════════════════════════════════
console.log('\n── F. Settings');
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} }, archives: { me: [ENDED_CHALLENGE], girlfriend: [] } });
await gotoTab('Settings');
check('F: Between challenges names what runs now and offers the other', /Between challenges/.test(await text('[data-testid="between-challenges"]'))
  && (await text('[data-testid="between-now"]')) === 'Forge Daily' && (await count('[data-testid="between-challenges"] [data-testid="switch-to-everyday"]')) === 1);
check('F: XP Penalties says Everyday never costs XP, and still covers challenges and Forge Daily', /in challenges and in Forge\s+Daily/.test(await text('[data-testid="xp-penalties-desc"]')) && /Everyday never costs XP/.test(await text('[data-testid="xp-penalties-desc"]')));
await page.locator('[data-testid="between-challenges"] [data-testid="switch-to-everyday"]').click(); await page.waitForTimeout(300);
await confirmSwitch();
check('F: switching from Settings works the same way', (await prof()).activeChallenge?.templateId === 'forge_everyday');
// The restore warning from Everyday (decision 5)
await gotoTab('Settings');
const sleepRow = page.locator('.archive-row', { hasText: 'Sleep Reset' }).first();
await sleepRow.locator('.archive-row-header').click(); await page.waitForTimeout(300);
await sleepRow.locator('button', { hasText: 'Restore' }).click(); await page.waitForTimeout(300);
const warning = await text('[data-testid="restore-missed"]');
check('F: restoring from Everyday first says how many days would count as missed', /days? since it ended will count as missed/.test(warning) && /Everyday/.test(warning), warning);
await page.locator('.modal-card button', { hasText: 'Cancel' }).first().click();
await page.waitForTimeout(300);
check('F: cancelling restores nothing', (await prof()).activeChallenge?.templateId === 'forge_everyday');
// During a challenge: the choice is a preference for what comes after.
await seed({ me: segment({ templateId: 'sleep_reset_challenge', name: 'Sleep Reset', emoji: '😴', variant: 'standard', durationDays: 21, xpEconomyVersion: 2, effortTier: 'medium', dailyBudget: 200 }, 3), allDays: { me: { 1: { date: d(-3), dayNumber: 1, tasks: { ...ALL } }, 2: { date: d(-2), dayNumber: 2, tasks: { ...ALL } } }, girlfriend: {} } });
await gotoTab('Settings');
check('F: during a challenge, Forge Daily is the choice until changed', (await page.locator('[data-testid="between-forge_daily"]').getAttribute('aria-checked')) === 'true');
await tap('[data-testid="between-forge_everyday"]');
check('F: choosing Everyday changes only what comes after', (await prof()).betweenChallenges === 'forge_everyday' && (await prof()).activeChallenge?.templateId === 'sleep_reset_challenge'
  && /on Everyday/.test(await text('[data-testid="between-next"]')));
// Start New Challenge lands on the chosen baseline
const sn = page.locator('button', { hasText: 'Start New Challenge' }).first();
if (await sn.count()) {
  await sn.click(); await page.waitForTimeout(300);
  check('F: Start New Challenge says where you\'ll be meanwhile', /Until then you're on Everyday/.test(await text('.modal-card')));
  await page.locator('.modal-card button', { hasText: 'Archive' }).first().click(); await page.waitForTimeout(600);
  check('F: …and lands there', (await prof()).activeChallenge?.templateId === 'forge_everyday' && (await store('archives')).me.some(a => a.challenge?.templateId === 'sleep_reset_challenge'));
} else {
  check('F: Start New Challenge is reachable in Settings', false);
}

// ══ G. Paths ════════════════════════════════════════════════════════════════
console.log('\n── G. Paths');
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
const g0 = await lifetime();
await tap('[data-testid="home-path-open"]');
await tap('[data-testid="library-wisdom"]');
await tap('[data-testid="try-reading"]');
check('G: before a first practice on Forge Daily, the note offers Everyday beside Keep Forge Daily', (await count('[data-testid="fd-disclosure"]')) === 1
  && /Forge Daily is separate/.test(await text('[data-testid="fd-disclosure"]')) && /Everyday keeps Today, the Daily Log and your Paths/.test(await text('[data-testid="everyday-offer"]'))
  && (await count('[data-testid="fd-keep"]')) === 1 && (await count('[data-testid="fd-switch-everyday"]')) === 1);
check('G (decision 2): each choice says what it means — Keep: XP earned and what it can cost; Switch: nothing gained or lost, the streak ends',
  /keep earning XP/.test(await text('[data-testid="keep-means"]')) && /XP for a day with nothing logged/.test(await text('[data-testid="keep-means"]'))
  && /for each habit left unticked/.test(await text('[data-testid="keep-means"]'))
  && /nothing is gained or lost/.test(await text('[data-testid="switch-means"]')) && /streak ends here/.test(await text('[data-testid="switch-means"]'))
  && /once a week/.test(await text('[data-testid="switch-means"]')));
check('G (decision 2): Switch to Everyday stays the highlighted choice',
  /highlighted/.test(await page.getAttribute('[data-testid="switch-means"]', 'class')) && /primary/.test(await page.getAttribute('[data-testid="fd-switch-everyday"]', 'class'))
  && /ghost/.test(await page.getAttribute('[data-testid="fd-keep"]', 'class')));
await tap('[data-testid="fd-switch-everyday"]');
check('G: Switch to Everyday goes straight on to the practice', (await count('[data-testid="path-session"]')) === 1);
P = await prof();
check('G: …and the profile is in Everyday, with today\'s log carried', P.activeChallenge?.templateId === 'forge_everyday' && (await store('allDays')).me[1]?.mood === 4);
await page.locator('[aria-label="Close Paths"]').click().catch(() => {}); await page.waitForTimeout(300);
check('G: Lifetime XP unchanged', (await lifetime()) === g0, `${await lifetime()} vs ${g0}`);
// Keep Forge Daily: once per Forge Daily period
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
await tap('[data-testid="home-path-open"]');
await tap('[data-testid="library-wisdom"]');
await tap('[data-testid="try-reading"]');
await tap('[data-testid="fd-keep"]');
check('G: Keep Forge Daily keeps it, and goes on to the practice', (await prof()).activeChallenge?.templateId === 'forge_daily' && (await count('[data-testid="path-session"]')) === 1
  && (await prof()).paths?.disclosureSeenFor === d(-4));
await page.locator('[aria-label="Close Paths"]').click().catch(() => {}); await page.waitForTimeout(300);
await tap('[data-testid="home-path-open"]');
const startBtn = page.locator('[data-testid="home-start"]');
if (await startBtn.count()) { await startBtn.click(); await page.waitForTimeout(300); }
check('G: the note is not repeated in the same Forge Daily period', (await count('[data-testid="fd-disclosure"]')) === 0);
// A new Forge Daily period brings it back once
await page.evaluate((s) => { const p = JSON.parse(localStorage.getItem('profiles')); p.me.challengeStart = s; localStorage.setItem('profiles', JSON.stringify(p)); }, d(-1));
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 }); await page.waitForTimeout(500);
await tap('[data-testid="home-path-open"]');
if (await page.locator('[data-testid="home-start"]').count()) { await tap('[data-testid="home-start"]'); }
check('G: a new Forge Daily period shows the note once more', (await count('[data-testid="fd-disclosure"]')) === 1);
await page.locator('[aria-label="Close Paths"]').click().catch(() => {}); await page.waitForTimeout(300);
// In Everyday there is nothing to disclose
await seed({ me: segment(ED_META, 3, { tasks: FD_TASKS.map(t => ({ ...t, xp: 0, keystone: 0 })) }) });
await tap('[data-testid="home-path-open"]');
await tap('[data-testid="library-wisdom"]');
await tap('[data-testid="try-reading"]');
check('G: in Everyday, a first practice opens with no note at all', (await count('[data-testid="fd-disclosure"]')) === 0 && (await count('[data-testid="path-session"]')) === 1);
await page.locator('[aria-label="Close Paths"]').click().catch(() => {}); await page.waitForTimeout(300);

// ══ H. Both profiles, a backup, 320px ═══════════════════════════════════════
console.log('\n── H. Both profiles and a backup');
await seed({ me: segment(FD_META, 4), gf: segment(FD_META, 9), allDays: { me: fdDays(), girlfriend: fdDays() } });
const gfBefore = JSON.stringify((await store('profiles')).girlfriend);
await gotoTab('Home');
await tap('[data-testid="switch-to-everyday"]');
await confirmSwitch();
check('H: switching one profile leaves the other exactly as it was', JSON.stringify((await store('profiles')).girlfriend) === gfBefore && (await prof()).activeChallenge?.templateId === 'forge_everyday');
await gotoTab('Settings');
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.locator('button', { hasText: 'Export / Backup Data' }).click(),
]);
const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
check('H: a backup carries the choice', exported.profiles?.me?.betweenChallenges === 'forge_everyday' && exported.profiles?.me?.activeChallenge?.templateId === 'forge_everyday');
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
await gotoTab('Settings');
await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'forge-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
await page.waitForTimeout(2400);
await page.waitForSelector('.dashboard', { timeout: 15000 });
check('H: …and restoring it brings the choice back', (await prof()).betweenChallenges === 'forge_everyday' && (await prof()).activeChallenge?.templateId === 'forge_everyday');
// 320px: the first start and the switch fit
await seed({});
await page.setViewportSize({ width: 320, height: 700 });
await gotoTab('Home');
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
check('H: at 320px the first start fits, with no sideways scroll', !overflow && (await count('[data-testid="start-everyday"]')) === 1);
await page.setViewportSize({ width: 390, height: 844 });

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exit(1);
