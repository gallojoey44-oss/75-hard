/**
 * What Forge says about the two baselines, everywhere it offers a choice:
 * first start, Home, Settings, the completion screen and the Paths note.
 * Kept in one place so every screen says the same thing.
 *
 * Forge Daily: light daily habits that earn XP, and with XP Penalties on can
 * cost it. Everyday: Today, the Daily Log and Paths with nothing gained or
 * lost. Challenges are separate commitments with their own rules.
 */
export const BASELINE_COPY = {
  everyday: 'Everyday',
  forgeDaily: 'Forge Daily',
  everydayWhat: 'Today, the Daily Log and your Paths, with no XP gained or lost. Your rank and Lifetime XP stay where they are.',
  forgeDailyWhat: 'Light daily habits that keep a streak going and earn XP.',
  forgeDailyCost: (xp) => `With XP Penalties on, a day with nothing logged costs ${Number(xp).toLocaleString()} XP.`,
  firstStartLead: 'Choose what you run when no challenge is. You can change it any time in Settings.',
  startEveryday: 'Start Everyday',
  startForgeDaily: 'Start Forge Daily',
  switchToEveryday: 'Switch to Everyday',
  switchToForgeDaily: 'Switch to Forge Daily',
  // Switching
  toEverydayTitle: 'Switch to Everyday?',
  toEverydayBody: 'Everyday keeps Today, the Daily Log and your Paths, with no XP gained or lost from now on. Your rank and Lifetime XP stay where they are, and the XP you earned in Forge Daily is kept. Anything logged today comes with you. Forge Daily\'s streak ends here.',
  toForgeDailyTitle: 'Switch to Forge Daily?',
  toForgeDailyBody: (xp, habitXP = 0) => `Forge Daily starts fresh today, with a new streak. Its habits earn XP, and with XP Penalties on, a day with nothing logged costs ${Number(xp).toLocaleString()} XP${habitXP > 0 ? ` and each habit left unticked costs up to ${Number(habitXP).toLocaleString()} XP once the day is over` : ''}. Nothing before today is charged.`,
  // A same-day return: what was already paid today stays paid once.
  alreadyEarnedToday: 'Habits you already earned XP for today count as done but don\'t earn it again.',
  onceAWeek: 'Coming back to Forge Daily is open once a week, so switching back and forth can\'t restart its streak bonuses.',
  returnOpens: (dateLabel) => `Forge Daily opens again on ${dateLabel}. Coming back is open once a week.`,
  supportFirst: (name) => `Everyday opens once ${name || 'your support challenge'} ends. Its habits are scored with Forge Daily until then.`,
  // Settings
  betweenTitle: 'Between challenges',
  betweenLead: 'What you run when no challenge is. Forge Daily earns XP and can cost it; Everyday never does. Challenges keep their own rules either way.',
  betweenNext: (name) => `After your challenge, you'll be on ${name}.`,
  penaltiesEveryday: ' Everyday never costs XP.',
  // Start New Challenge
  untilThen: (name) => `Until then you're on ${name}, so you can keep logging while you decide.`,
  // Restore (decision 5)
  // Shown in every mode (decision 3): a restored attempt keeps its start date.
  restoreMissed: (n, xp, penaltiesOn) => (n > 0
    ? `${n} day${n === 1 ? '' : 's'} since it ended will count as missed for this challenge${penaltiesOn && xp > 0 ? `, costing up to ${Number(xp).toLocaleString()} XP with XP Penalties on` : ''}. It keeps its original start date, so those days count against it whatever you did on them: Forge Daily, Everyday or another challenge.`
    : 'No days will count as missed.'),
  // Completion
  landedOn: (name) => `You're on ${name} until you choose your next challenge.`,
};
