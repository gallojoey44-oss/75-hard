/**
 * Paths of Growth — what every Path shares.
 *
 * A Path is content: one skill tree (see the Path modules beside this file).
 * Everything here is the framework's own: the shape every tree has, the areas
 * the library is ordered by, the guide's five sections, and the few lines the
 * framework itself speaks. No Path is special in this file, and nothing here
 * earns or costs XP. It imports nothing.
 */

// ── The shape of a tree ─────────────────────────────────────────────────────
// Every Path grows the same way: one root skill (tier 0), three branches of
// four skills each (tiers 1 to 4), and one mastery skill (tier 5) that builds
// on the top skill of all three branches. A branch can lean on a neighbour:
// a skill may also build on a skill from another branch, one tier down.
//
// A skill opens once every skill it builds on is recognized, and the person
// recognizes skills themselves, when they are true in their own life. Nothing
// opens with time, sessions, minutes or counts. Every skill can be read, and
// tried in real life, at any time; nothing on the tree is needed to practice,
// or to read the guide.

export const TIERS = 6;
export const BRANCHES = 3;
export const SKILL_KINDS = {
  root: 'Where it starts',
  technique: 'Technique',
  ability: 'Ability',
  mastery: 'Mastery',
};

// ── The library ─────────────────────────────────────────────────────────────
// Paths are ordered by area of life, the whole person from body to character.
// A Path's place comes from its area, never from being featured; nothing in
// the library is preselected.

export const AREAS = [
  { id: 'body', name: 'Strength' },
  { id: 'rest', name: 'Rest' },
  { id: 'mind', name: 'Calm' },
  { id: 'attention', name: 'Focus' },
  { id: 'wisdom', name: 'Wisdom' },
  { id: 'character', name: 'Character' },
];

export const LIBRARY = {
  title: 'Paths of Growth',
  lead: 'Challenges test. Paths cultivate. Each Path is a tree of real skills to grow at your own pace and learn to enjoy, with no XP, no streaks and nothing to lose.',
  growQuestion: 'What would you like to grow?',
  meta: 'No XP · nothing to lose',
  kept: 'Your Paths are kept exactly as you left them.',
  explore: 'Explore Paths',
  yourPath: 'Your Path',
  begin: 'Begin at the root',
  progress: (done, total, open) => `${done} of ${total} skills${open ? `, ${open} open to you` : ''}`,
};

// ── A Path's tree ───────────────────────────────────────────────────────────

export const TREE_COPY = {
  startHere: 'Start here',
  firstHint: 'Tap the glowing skill to begin.',
  openCount: (n) => `${n} skill${n === 1 ? '' : 's'}`,
  openTail: ' open to you',
  mastered: 'Every skill on this tree is yours.',
  count: (done, total) => `${done} of ${total} skills`,
  guide: 'Guide',
  guideAndNotes: 'Guide and notes',
};

// ── A skill ─────────────────────────────────────────────────────────────────
// Every skill says the same four things, in the same order.

export const SKILL_COPY = {
  meaning: 'What it means',
  develop: 'How to develop it',
  enjoy: 'Make it enjoyable',
  progress: 'Signs of real progress',
  withFaith: 'Within your faith',
  mark: "That's me now",
  markNote: "Mark it when it's true in your own life, not after a number of sessions. You can undo it any time.",
  recognized: (when) => `You recognized this ${when}`,
  undo: 'Undo',
  stays: 'Skills built on this one are recognized, so it stays yours.',
  implied: (names) => `Counts as yours: you recognized ${names}, which builds on it.`,
  nowOpen: 'Now open to you',
  opensWhen: 'Opens when you can',
  opensNote: 'You can read and try it any time. It opens for marking once the skills it builds on are yours.',
  leadsTo: 'Leads to',
  state: { done: 'recognized', open: 'open now', locked: 'not yet' },
};

// ── The guide ───────────────────────────────────────────────────────────────
// Five short sections, always open, wherever someone is on the tree.

export const GUIDE_SECTIONS = [
  { id: 'start', title: 'Getting started' },
  { id: 'enjoy', title: 'Enjoying it' },
  { id: 'better', title: 'Getting better' },
  { id: 'progress', title: 'Noticing progress' },
  { id: 'everyday', title: 'In everyday life' },
];

export const GUIDE_COPY = {
  title: (shortName) => `${shortName} guide`,
  kicker: 'Always open, wherever you are on the tree',
  safety: 'Safety',
  sources: 'Where this comes from',
  sourcesLead: 'The guidance on this Path keeps to what these sources show.',
};

// ── Passages ────────────────────────────────────────────────────────────────

export const PASSAGE_COPY = {
  title: "Today's passage",
  another: 'Another passage',
  carry: 'A question to carry',
  retold: 'retold in our words',
};

// ── Notes from earlier versions ─────────────────────────────────────────────
// Paths no longer ask for notes, but the ones people wrote stay theirs: shown
// read-only, and deleted only after a confirmation.

export const NOTES_COPY = {
  title: 'Your notes',
  lead: 'Notes you wrote in an earlier version of Paths.',
  delete: 'Delete',
  confirm: "Delete this note? It can't be undone.",
  confirmYes: 'Delete note',
  keep: 'Keep it',
};

// ── Safety and privacy ──────────────────────────────────────────────────────

export const CRISIS_LINE = "If you're in crisis or thinking about harming yourself, contact emergency services or a crisis line now. In the US, call or text 988.";
export const PRIVACY = "Your notes stay on this phone. Paths never send them anywhere, and they're included in Forge's backups.";

// ── Forge Daily ─────────────────────────────────────────────────────────────
// The note shown once per Forge Daily period, when Forge Daily runs with XP
// Penalties on, as someone opens a Path: Paths never earn or cost XP, but
// Forge Daily's missed days do, so the note offers Everyday beside it.

export const DISCLOSURE_COPY = {
  kicker: 'Before you start',
  title: (shortName) => `${shortName} and Forge Daily`,
};

export const forgeDailyDisclosure = (rate) =>
  `Your Path never earns or costs XP. Forge Daily is separate: it's running, and with XP Penalties on, a missed day there costs ${Number(rate).toLocaleString()} XP. Practicing a Path doesn't log a day or tick a habit there.`;

/**
 * Beside that note, the non-punitive choice, so a Path is never practiced
 * under deductions nobody chose. Everyday keeps Today, the Daily Log and
 * Paths with nothing gained or lost.
 */
export const EVERYDAY_OFFER = {
  body: 'Prefer no XP at all? Everyday keeps Today, the Daily Log and your Paths, with nothing gained or lost. Your rank and Lifetime XP stay where they are.',
  keep: 'Keep Forge Daily',
  switch: 'Switch to Everyday',
  // What each choice means, side by side, so neither is chosen blind
  // (decision 2). Switch stays the highlighted one; both say what they cost.
  keepPoints: (rate, habitXP) => [
    'Its habits keep earning XP, and your streak goes on.',
    `With XP Penalties on, it can cost XP too: ${Number(rate).toLocaleString()} XP for a day with nothing logged${habitXP > 0 ? `, and up to ${Number(habitXP).toLocaleString()} XP for each habit left unticked once the day is over` : ''}.`,
  ],
  switchPoints: [
    'From now on nothing is gained or lost: no XP, no penalties.',
    'Your Lifetime XP and rank stay exactly where they are, and anything logged today comes with you.',
    'Forge Daily\'s streak ends here. You can come back to Forge Daily once a week, starting fresh that day.',
  ],
  support: (name) => `Everyday opens once ${name || 'your support challenge'} ends. Its habits are scored with Forge Daily until then.`,
  ok: 'Continue',
};
