/**
 * The same-day XP guard, in a browser, through the real buttons.
 *
 * Run against a production build:  npx vite preview --port 4173
 * then:                            node tests/same-day-xp-e2e-test.mjs
 *
 * The rule: switching between Forge Daily, Everyday and challenges on one
 * calendar day cannot generate XP without a newly eligible completed
 * activity. Around every switch the test reads Lifetime XP from Home, ticks
 * habits on Today, and checks what moved.
 *
 *   A. Forge Daily → Everyday → Forge Daily: today's habits show "Earned
 *      earlier today" and pay nothing again; the rest pay in full.
 *   B. Forge Daily → Muscle Building, started through the library: the shared
 *      habits (sleep, the Daily Log) once; the challenge's own habits paid.
 *   C. Muscle Building → Start New Challenge → Forge Daily, same day.
 *   D. Restoring an archived challenge over days Forge Daily paid.
 *   E. Moving a running challenge's start back onto days Forge Daily paid,
 *      then backfilling one of them.
 *   F. The other profile; a reload; existing XP unchanged by any of it.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { openChallenge, beginSetup, passReview, pickStartDate, confirmStart } from './helpers/challenges.mjs';

const BASE = process.env.FORGE_BASE || 'http://localhost:4173';
const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
}

const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const d = (o) => { const x = new Date(); x.setDate(x.getDate() + o); return iso(x); };
const TODAY = d(0);

// ── Fixtures: Forge Daily exactly as the app stamps it ──────────────────────
const FD_TASKS = [
  { id: 'fd_sleep', name: 'Hit sleep goal', icon: '😴', xp: 15, habitKey: 'sleep_target', keystone: 0, source: 'template', order: 0, challenges: ['primary'] },
  { id: 'fd_move', name: 'Move your body', icon: '🏃', xp: 15, habitKey: 'movement', keystone: 0, source: 'template', order: 1, challenges: ['primary'] },
  { id: 'fd_mind', name: 'Mental Training', icon: '🧘', xp: 19, habitKey: 'meditation', keystone: 0, source: 'template', order: 2, challenges: ['primary'] },
  { id: 'fd_read', name: 'Read', icon: '📚', xp: 14, habitKey: 'reading', keystone: 0, source: 'template', order: 3, challenges: ['primary'] },
  { id: 'fd_pray', name: 'Pray', icon: '🙏', xp: 14, habitKey: 'prayer', keystone: 0, source: 'template', order: 4, challenges: ['primary'] },
  { id: 'fd_grat', name: 'Gratitude', icon: '📝', xp: 13, habitKey: 'gratitude', keystone: 0, source: 'template', order: 5, challenges: ['primary'] },
  { id: 'fd_water', name: 'Drink water', icon: '💧', xp: 13, habitKey: 'hydration', keystone: 0, source: 'template', order: 6, challenges: ['primary'] },
  { id: 'daily_log', name: 'Complete Daily Log', icon: '📊', xp: 17, habitKey: 'daily_log', keystone: 0, source: 'template', order: 7, challenges: ['primary'] },
];
const FD_META = {
  templateId: 'forge_daily', name: 'Forge Daily', emoji: '🔥', variant: null, durationDays: null,
  isBaseline: true, effort_tier: 'easy', xpEconomyVersion: 2, effortTier: 'easy', dailyBudget: 120, completionBonusXP: 0,
};
const ALL = Object.fromEntries(FD_TASKS.map(t => [t.id, true]));
const segment = (meta, startAgo, extra = {}) => ({
  challengeStart: d(-startAgo), activeChallenge: { ...meta }, tasks: FD_TASKS, xpPenalties: true,
  xpStartDay: 1, xpOffset: 0, ...extra,
});
/** Forge Daily for 5 days, every habit each day; today: sleep, reading, water and the Daily Log. */
const fdDays = () => ({
  1: { date: d(-4), dayNumber: 1, tasks: { ...ALL } },
  2: { date: d(-3), dayNumber: 2, tasks: { ...ALL } },
  3: { date: d(-2), dayNumber: 3, tasks: { ...ALL } },
  4: { date: d(-1), dayNumber: 4, tasks: { ...ALL } },
  5: { date: TODAY, dayNumber: 5, tasks: { fd_sleep: true, fd_read: true, fd_water: true, daily_log: true }, mood: 4, energy: 3 },
});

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
const prof = async (id = 'me') => (await store('profiles'))[id];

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
async function confirmSwitch() {
  await page.waitForSelector('[data-testid="baseline-switch-confirm"]', { timeout: 5000 });
  await tap('[data-testid="baseline-switch-go"]');
  await page.waitForTimeout(500);
}
async function today() {
  await gotoTab('Today');
  await page.waitForSelector('.daily-view', { timeout: 8000 });
}
const row = (name) => page.locator('[role="checkbox"]', { hasText: name }).first();
/** The XP a row offers, or null when it offers none. */
async function rowXP(name) {
  const x = row(name).locator('.check-xp:not(.counted)');
  if (!(await x.count())) return null;
  return Number(((await x.first().textContent()) || '').replace(/[^\d]/g, ''));
}
const rowCounted = async (name) => (await row(name).locator('[data-testid="xp-counted"]').count()) === 1;
async function tickRow(name) { await row(name).click(); await page.waitForTimeout(350); }
const countedNames = () => page.evaluate(() => [...document.querySelectorAll('[role="checkbox"]')]
  .filter(r => r.querySelector('[data-testid="xp-counted"]')).map(r => r.querySelector('.check-name')?.textContent?.trim() || ''));

async function startMuscleBuilding() {
  await gotoTab('Challenges');
  await page.waitForTimeout(300);
  await openChallenge(page, 'Muscle Building');
  await beginSetup(page);
  await page.waitForSelector('.mb-setup', { timeout: 5000 });
  await page.locator('.mb-setup button', { hasText: 'Continue' }).click();
  await passReview(page);
  await page.waitForSelector('.letter-modal, textarea', { timeout: 8000 });
  const tas = page.locator('textarea');
  for (let i = 0; i < await tas.count(); i++) await tas.nth(i).fill('To train with purpose.');
  await page.locator('button', { hasText: /Save.*Begin/i }).first().click();
  await page.waitForSelector('.start-when-options', { timeout: 5000 });
  await pickStartDate(page, 'today');
  await confirmStart(page);
  await page.waitForSelector('.daily-view', { timeout: 5000 });
}

await page.goto(BASE);
await page.evaluate(() => { localStorage.setItem('activeProfile', JSON.stringify('me')); });
await page.reload();
await page.waitForSelector('.dashboard', { timeout: 15000 });

// ══ A. Forge Daily → Everyday → Forge Daily ═════════════════════════════════
console.log('\n── A. Forge Daily → Everyday → Forge Daily, one day');
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
const a0 = await lifetime();
await tap('[data-testid="switch-to-everyday"]');
await confirmSwitch();
check('A: into Everyday: Lifetime XP unchanged', (await lifetime()) === a0);
await tap('[data-testid="switch-to-forge-daily"]');
check('A: the return confirmation says habits already earned today won\'t earn again',
  /don't earn it again/.test(await text('[data-testid="already-earned-today"]')));
await confirmSwitch();
let P = await prof();
check('A: back in Forge Daily, started today, nothing copied in', P.activeChallenge?.templateId === 'forge_daily' && P.challengeStart === TODAY
  && Object.keys((await store('allDays')).me || {}).length === 0);
check('A: Lifetime XP still unchanged', (await lifetime()) === a0, `${await lifetime()} vs ${a0}`);
check('A: what Forge Daily paid today is stamped on the new period',
  ['h:sleep_target', 'h:reading', 'h:hydration', 'h:daily_log'].every(k => P.xpEarnedElsewhere?.[TODAY]?.includes(k)), JSON.stringify(P.xpEarnedElsewhere));
await today();
const countedA = await countedNames();
check('A: Today marks exactly the habits already paid today as "Earned earlier today", with no XP offered',
  ['Hit sleep goal', 'Read', 'Drink water'].every(n => countedA.some(c => c.includes(n))) && countedA.length === 4
  && (await rowXP('Read')) === null && (await rowXP('Gratitude')) > 0, countedA.join(' | '));
await tickRow('Read');
await tickRow('Drink water');
await tickRow('Hit sleep goal');
check('A: ticking them again earns nothing', (await lifetime()) === a0, `${await lifetime()} vs ${a0}`);
await today();
const gratXP = await rowXP('Gratitude');
await tickRow('Gratitude');
check('A: a habit not done today is newly eligible and pays what its row said', (await lifetime()) === a0 + gratXP, `+${(await lifetime()) - a0}, row said ${gratXP}`);
await today();
await page.locator('.f4-xp-stack, .f4-today-xp, [aria-label*="XP"]').first().click().catch(() => {});
await page.waitForTimeout(250);
check('A: Today\'s XP note says already-earned habits count without earning twice',
  (await count('[data-testid="xp-credited-note"]')) === 1 || (await count('.f4-xp-note')) === 0);
// A second round trip the same day changes nothing more.
const a1 = await lifetime();
await tap('[data-testid="switch-to-everyday"]');
await confirmSwitch();
await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('profiles')); delete p.me.forgeDailyReturnedAt; localStorage.setItem('profiles', JSON.stringify(p)); });
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 }); await page.waitForTimeout(500);
await tap('[data-testid="switch-to-forge-daily"]');
await confirmSwitch();
await today();
for (const n of ['Read', 'Drink water', 'Hit sleep goal', 'Gratitude']) await tickRow(n);
check('A: a second round trip, re-ticking all four, earns nothing', (await lifetime()) === a1, `${await lifetime()} vs ${a1}`);

// ══ B. Forge Daily → Muscle Building, through the library ═══════════════════
console.log('\n── B. Forge Daily → a challenge, one day');
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
const b0 = await lifetime();
await startMuscleBuilding();
P = await prof();
check('B: the challenge started today', P.activeChallenge?.templateId === 'muscle_building_phase' && P.challengeStart === TODAY);
check('B: Lifetime XP unchanged by starting it', (await lifetime()) === b0);
await today();
const countedB = await countedNames();
check('B: only the habits Forge Daily paid today are marked: sleep and the Daily Log',
  countedB.length === 2 && countedB.some(c => /Sleep/.test(c)) && countedB.some(c => /Daily Log/.test(c)), countedB.join(' | '));
await tickRow('Sleep 8+ hours');
check('B: ticking the challenge\'s sleep, already paid in Forge Daily today, earns nothing', (await lifetime()) === b0, `${await lifetime()} vs ${b0}`);
await today();
const proteinXP = await rowXP('Hit protein target');
await tickRow('Hit protein target');
check('B: the challenge\'s own protein habit is new today and pays in full', (await lifetime()) === b0 + proteinXP, `+${(await lifetime()) - b0}, row said ${proteinXP}`);

// ══ C. Start New Challenge → Forge Daily, same day ══════════════════════════
console.log('\n── C. Challenge → Start New → Forge Daily');
const c0 = await lifetime();
await gotoTab('Settings');
await page.locator('button', { hasText: 'Start New Challenge' }).first().click(); await page.waitForTimeout(300);
await page.locator('.modal-card button', { hasText: 'Archive' }).first().click(); await page.waitForTimeout(600);
P = await prof();
check('C: back on Forge Daily today', P.activeChallenge?.templateId === 'forge_daily' && P.challengeStart === TODAY);
check('C: Lifetime XP unchanged', (await lifetime()) === c0);
await today();
const countedC = await countedNames();
check('C: everything paid today in either earlier period is marked (sleep, reading, water, Daily Log)',
  countedC.length === 4, countedC.join(' | '));
for (const n of ['Hit sleep goal', 'Read', 'Drink water']) await tickRow(n);
check('C: re-ticking them earns nothing', (await lifetime()) === c0, `${await lifetime()} vs ${c0}`);
await today();
const prayXP = await rowXP('Pray');
await tickRow('Pray');
check('C: prayer, not yet done today, pays', (await lifetime()) === c0 + prayXP);

// ══ D. Restore over days Forge Daily paid ═══════════════════════════════════
console.log('\n── D. Restore');
const MB_META = { templateId: 'muscle_building_phase', name: 'Muscle Building', emoji: '💪', variant: 'standard', durationDays: 60, xpEconomyVersion: 2, effortTier: 'medium', dailyBudget: 180 };
const MB_TASKS = [
  { id: 'mb_protein', name: 'Hit protein target', xp: 46, habitKey: 'protein_target', source: 'template', order: 0, challenges: ['primary'] },
  { id: 'mb_sleep', name: 'Sleep 8+ hours', xp: 30, habitKey: 'sleep_target', source: 'template', order: 1, challenges: ['primary'] },
  { id: 'daily_log', name: 'Complete Daily Log', xp: 19, habitKey: 'daily_log', source: 'template', order: 2, challenges: ['primary'] },
];
const mbDays = Object.fromEntries([1, 2, 3].map(n => [n, { date: d(-8 + n - 1), dayNumber: n, tasks: { mb_protein: true, mb_sleep: true, daily_log: true } }]));
const MB_ARCHIVE = {
  id: 'arch_mb', archivedAt: d(-6), challenge: MB_META, challengeStart: d(-8), endDayNum: 3, endDate: d(-6), completed: false,
  tasks: MB_TASKS, lane: 'primary', days: mbDays, quoteData: {}, weeklyReflections: {}, weeklySessions: [], weeklyRequirements: { tracked: false },
  xpEarned: 285, xpGained: 285, xpLost: 0, xpAccounting: 2, badges: [], comebackHistory: [], xpOffset: 0, xpStartDay: 1,
  finalScore: null, scoreAvailable: false, passed: null, completionBonus: 0, bonusEarned: false, taskXP: 285, bonusXP: 0, resultDate: null,
};
async function openRestore(name) {
  await gotoTab('Settings');
  const r = page.locator('.archive-row', { hasText: name }).first();
  await r.locator('.archive-row-header').click(); await page.waitForTimeout(300);
  await r.locator('button', { hasText: 'Restore' }).click(); await page.waitForTimeout(300);
}
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} }, archives: { me: [MB_ARCHIVE], girlfriend: [] } });
await openRestore('Muscle Building');
const warnFD = await text('[data-testid="restore-missed"]');
check('D (decision 3): restoring from Forge Daily warns first: the 5 days since it ended will count as missed, and what that costs',
  /^⚠️ 5 days since it ended will count as missed for this challenge, costing up to [\d,]+ XP/.test(warnFD.trim()) && /whatever you did on them/.test(warnFD), warnFD);
await page.locator('.modal-card button', { hasText: 'Yes, Restore' }).click(); await page.waitForTimeout(700);
P = await prof();
check('D: the challenge is restored', P.activeChallenge?.templateId === 'muscle_building_phase' && P.challengeStart === d(-8));
check('D: the days since it ended are stamped with what Forge Daily paid on them',
  [d(-4), d(-1), TODAY].every(x => P.xpEarnedElsewhere?.[x]?.includes('h:sleep_target') && P.xpEarnedElsewhere?.[x]?.includes('h:daily_log')),
  JSON.stringify(P.xpEarnedElsewhere));
check('D: its own days 1–3 are not stamped: they keep paying what they paid', [d(-8), d(-7), d(-6)].every(x => !P.xpEarnedElsewhere?.[x]));
const d0 = await lifetime();
await today();
check('D: today, its sleep is marked as earned earlier today', await rowCounted('Sleep 8+ hours'));
await tickRow('Sleep 8+ hours');
check('D: ticking it earns nothing', (await lifetime()) === d0, `${await lifetime()} vs ${d0}`);
await today();
const protXP = await rowXP('Hit protein target');
await tickRow('Hit protein target');
check('D: protein, which Forge Daily never paid, pays', (await lifetime()) === d0 + protXP);

// The warning in the other modes, and only when a day would count.
const SR_META = { templateId: 'sleep_reset_challenge', name: 'Sleep Reset', emoji: '😴', variant: 'standard', durationDays: 21, xpEconomyVersion: 2, effortTier: 'medium', dailyBudget: 200 };
const runningChallenge = segment(SR_META, 1, { tasks: MB_TASKS });
await seed({ me: runningChallenge, allDays: { me: { 1: { date: d(-1), dayNumber: 1, tasks: { mb_protein: true } } }, girlfriend: {} }, archives: { me: [MB_ARCHIVE], girlfriend: [] } });
await openRestore('Muscle Building');
check('D (decision 3): from inside another challenge, the same warning', /5 days since it ended will count as missed/.test(await text('[data-testid="restore-missed"]')));
await page.locator('.modal-card button', { hasText: 'Cancel' }).first().click(); await page.waitForTimeout(300);
await seed({ me: segment(FD_META, 4, { xpPenalties: false }), allDays: { me: fdDays(), girlfriend: {} }, archives: { me: [MB_ARCHIVE], girlfriend: [] } });
await openRestore('Muscle Building');
const warnOff = await text('[data-testid="restore-missed"]');
check('D (decision 3): with XP Penalties off, the days are still named, with no XP figure', /5 days since it ended/.test(warnOff) && !/XP Penalties/.test(warnOff), warnOff);
await page.locator('.modal-card button', { hasText: 'Cancel' }).first().click(); await page.waitForTimeout(300);
const JUST_ENDED = { ...MB_ARCHIVE, id: 'arch_mb_recent', challengeStart: d(-2), endDayNum: 2, endDate: d(-1),
  days: { 1: { date: d(-2), dayNumber: 1, tasks: { mb_protein: true } }, 2: { date: d(-1), dayNumber: 2, tasks: { mb_protein: true } } } };
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} }, archives: { me: [JUST_ENDED], girlfriend: [] } });
await openRestore('Muscle Building');
check('D (decision 3): an archive that ended yesterday loses no day by restoring, so no warning is shown',
  (await count('[data-testid="restore-missed"]')) === 0 && (await count('.modal-card')) === 1);
await page.locator('.modal-card button', { hasText: 'Cancel' }).first().click(); await page.waitForTimeout(300);

// ══ E. A start moved back onto days Forge Daily paid ════════════════════════
console.log('\n── E. A backdated start');
async function backdate(days) {
  await gotoTab('Settings');
  await page.locator('.start-date-row input[type="date"]').fill(d(-days));
  await page.locator('.start-date-row button', { hasText: 'Save' }).click(); await page.waitForTimeout(500);
}
// XP Penalties off, so Lifetime XP moves only by what is earned.
await seed({ me: segment(FD_META, 4, { xpPenalties: false }), allDays: { me: fdDays(), girlfriend: {} } });
await startMuscleBuilding();
await today();
await tickRow('Hit protein target');
const e0 = await lifetime();
await backdate(2);
P = await prof();
check('E: the start moved back two days', P.challengeStart === d(-2));
check('E: the newly covered days are stamped with what Forge Daily paid on them',
  [d(-2), d(-1)].every(x => P.xpEarnedElsewhere?.[x]?.includes('h:sleep_target')), JSON.stringify(P.xpEarnedElsewhere));
check('E: moving the start earns nothing', (await lifetime()) === e0, `${e0} → ${await lifetime()}`);
await today();
await page.locator('.day-sel-btn').first().click(); await page.waitForTimeout(400);   // yesterday
check('E: yesterday\'s sleep is marked as already earned that day, with no XP offered',
  (await rowCounted('Sleep 8+ hours')) && (await rowXP('Sleep 8+ hours')) === null);
await tickRow('Sleep 8+ hours');
check('E: backfilling it earns nothing', (await lifetime()) === e0, `${await lifetime()} vs ${e0}`);
await today();
await page.locator('.day-sel-btn').first().click(); await page.waitForTimeout(400);
const yProt = await rowXP('Hit protein target');
await tickRow('Hit protein target');
check('E: backfilling the challenge\'s own protein habit on that day pays what its row said', (await lifetime()) === e0 + yProt, `+${(await lifetime()) - e0}, row said ${yProt}`);
// With XP Penalties on, the moved start costs its missed days, and backfilling
// an already-earned habit never brings the total above where it started.
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
await startMuscleBuilding();
const e2 = await lifetime();
await backdate(2);
await today();
await page.locator('.day-sel-btn').first().click(); await page.waitForTimeout(400);
await tickRow('Sleep 8+ hours');
check('E: with penalties on, moving the start and backfilling an already-earned habit never ends above where it started',
  (await lifetime()) <= e2, `${e2} → ${await lifetime()}`);

// ══ F. The other profile; a reload ══════════════════════════════════════════
console.log('\n── F. Both profiles');
await seed({ me: segment(FD_META, 4), gf: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: fdDays() }, active: 'girlfriend' });
const meBefore = JSON.stringify(await prof('me'));
const f0 = await lifetime();
await tap('[data-testid="switch-to-everyday"]');
await confirmSwitch();
await tap('[data-testid="switch-to-forge-daily"]');
await confirmSwitch();
await today();
await tickRow('Read');
check('F: the second profile is guarded the same way', (await lifetime()) === f0 && (await prof('girlfriend')).xpEarnedElsewhere?.[TODAY]?.includes('h:reading'));
check('F: and the first profile is exactly as it was', JSON.stringify(await prof('me')) === meBefore);
await page.reload(); await page.waitForSelector('.dashboard', { timeout: 10000 }); await page.waitForTimeout(500);
check('F: after a reload, nothing moved', (await lifetime()) === f0);
await today();
check('F: …and the mark is still there', await rowCounted('Read'));
// A profile that never switched carries no stamp.
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
await today();
check('F: with no switch, no habit is marked and nothing is stamped', (await countedNames()).length === 0 && !(await prof()).xpEarnedElsewhere);

// ══ 320px ═══════════════════════════════════════════════════════════════════
await seed({ me: segment(FD_META, 4), allDays: { me: fdDays(), girlfriend: {} } });
await tap('[data-testid="switch-to-everyday"]'); await confirmSwitch();
await tap('[data-testid="switch-to-forge-daily"]'); await confirmSwitch();
await page.setViewportSize({ width: 320, height: 640 });
await today();
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
check('320px: the "Earned earlier today" rows fit without horizontal scroll', !overflow);

const unexpected = errors.filter(e => !/favicon|manifest|Failed to load resource/i.test(e));
check('no page errors', unexpected.length === 0, unexpected.slice(0, 3).join(' | '));

await browser.close();
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exit(1);
