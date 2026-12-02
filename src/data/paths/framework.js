/**
 * Paths of Growth — what every Path shares.
 *
 * A Path is content (see the Path modules beside this file). Everything here
 * is the framework's own: the four stages, guidance levels, the questions it
 * asks after a practice, rhythms, the areas the library is ordered by, and the
 * few lines the framework itself speaks. No Path is special in this file, and
 * nothing here earns or costs XP. It imports nothing.
 */

// ── Progression ─────────────────────────────────────────────────────────────
// Every Path has the same four stages. A person moves between them only by
// choosing to: the abilities they recognize in themselves can prompt an offer,
// never a move. Never from time, sessions or minutes, and never as a gate.

export const STAGES = [
  { id: 'discover', name: 'Discover', line: 'Finding a way to practice that you enjoy.' },
  { id: 'establish', name: 'Establish', line: 'Making it part of ordinary days.' },
  { id: 'deepen', name: 'Deepen', line: 'Bringing it into the moments that matter.' },
  { id: 'embrace', name: 'Embrace', line: 'Your own practice, with Forge in the background.' },
];
export const STAGE_IDS = STAGES.map(s => s.id);
export const STAGE_NOTE = "Nothing unlocks and nothing is required. It's simply where you are.";

/** Moving between stages: the person's choice, offered and never made for them. */
export const STAGE_COPY = {
  title: 'Your stage',
  lead: 'Stages describe where you are, not what you have earned. You choose when to move, forward or back. The abilities you recognize can suggest a move.',
  here: 'Where you are now',
  move: (s) => `Move to ${s.name}`,
  open: 'Change your stage',
  offerTitle: (s) => `Ready for ${s.name}?`,
  offerWhy: 'The abilities you have recognized point here. Move when it feels true for you.',
  offerOwn: 'You chose your own practice. Embrace is here when it feels true for you.',
  notNow: 'Not now',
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
  lead: 'Challenges test. Paths cultivate. A Path is a set of practices to make your own, at your own pace, with no XP, no streaks and nothing to lose.',
  growQuestion: 'What would you like to grow?',
  all: 'All',
};

// ── Practice kinds ──────────────────────────────────────────────────────────
// Every practice declares a kind, and each kind has its own runner. The format
// knows all four; this build runs the first three. A Path whose practices need
// a kind without a runner cannot be made available.

export const PRACTICE_KINDS = ['guided', 'reflection', 'activity', 'workout'];
export const RUNNABLE_KINDS = ['guided', 'reflection', 'activity'];
export const TOOL_KINDS = ['sigh', 'pace', 'steps', 'name', 'checkin', 'routine', 'prompt'];

export const GUIDANCE = [
  { id: 'full', name: 'Full', hint: 'a cue every minute or so' },
  { id: 'light', name: 'Light', hint: 'cues at the start, middle and end' },
  { id: 'bells', name: 'Bells only', hint: 'a bell to start and finish' },
];

/** The closing line of a session, unless a practice has its own. */
export const SESSION_END = "Notice how you feel now. Whatever it is, that's fine.";

// ── After a practice ────────────────────────────────────────────────────────

export const FEELING_QUESTION = 'How was that?';
export const LIKED_LABEL = 'I liked this';
export const ABILITY_CHECK = {
  question: 'Has this changed for you?',
  yes: 'Yes, I can do this now',
  notYet: 'Not yet',
  footnote: 'Not yet is a fine answer. Nothing resets.',
};
export const KEEP_SIMPLE = {
  label: 'Keep it simple',
  hint: 'No suggestions of new practices. Your practice stays exactly as you set it, and refinements appear only if you ask.',
};

// ── Rhythm ──────────────────────────────────────────────────────────────────
// How often, and optionally which days and what time of day. A rhythm only
// shapes how Forge speaks on a given day; nothing is ever marked missed.

export const DEFAULT_RHYTHM = {
  question: 'How often feels sustainable?',
  hint: 'Start smaller than you think. You can change it any time.',
  options: [
    { id: 'most', label: 'Most days' },
    { id: 'few', label: 'A few times a week' },
    { id: 'weekly', label: 'Once a week' },
    { id: 'flex', label: 'Whenever it suits me' },
  ],
};
export const DAYS = [
  { id: 1, label: 'Mon' }, { id: 2, label: 'Tue' }, { id: 3, label: 'Wed' }, { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' }, { id: 6, label: 'Sat' }, { id: 0, label: 'Sun' },
];
export const TIMES = [
  { id: 'morning', label: 'Morning' },
  { id: 'midday', label: 'Midday' },
  { id: 'evening', label: 'Evening' },
  { id: 'any', label: 'Any time' },
];
export const RHYTHM_COPY = {
  daysQuestion: 'Any particular days? (optional)',
  timeQuestion: 'What time of day suits you? (optional)',
  rhythmDay: 'Part of your rhythm today.',
  anyDay: 'Whenever suits you today.',
  practisedToday: 'Practiced today. Again whenever you like.',
};

export const MAKE_IT_YOURS = {
  title: 'Make it yours',
  reasonsQ: (p) => `What would you like more ${p.reasonsWord || 'of this'} for?`,
  planQ: 'Your plan',
  reminder: 'Reminder: Off.',
  reminderHint: 'Optional. Your plan usually does the reminding.',
};

/**
 * "After morning coffee, at the kitchen table, I'll sit for 5 minutes." A
 * place carries its own preposition ("in the bedroom", "outside"); one typed
 * without one reads "at …". A way with no set length (`untimed`, such as a
 * conversation) leaves the minutes out: "After dinner, at the kitchen table,
 * I'll ask one good question."
 */
export const PLACE_PREPOSITION = /^(at|in|on|by|near|under|outside|outdoors|inside|indoors|anywhere|wherever|around|from)\b/i;
export function planSentence(plan) {
  if (!plan) return null;
  const anchor = String(plan.anchor || '').trim();
  const place = String(plan.place || '').trim();
  const verb = plan.verb || 'practice';
  const parts = [];
  if (anchor) parts.push(`After ${anchor}`);
  if (place) parts.push(PLACE_PREPOSITION.test(place) ? place : `at ${place}`);
  const lead = parts.length ? `${parts.join(', ')}, I'll` : "I'll";
  if (plan.untimed) return `${lead} ${verb}.`;
  const mins = Number(plan.minutes) || 5;
  return `${lead} ${verb} for ${mins} minute${mins === 1 ? '' : 's'}.`;
}

// ── Coming back, and when it isn't working ──────────────────────────────────
// A Path may override any of these with its own words.

export const WELCOME_BACK = {
  title: 'Welcome back.',
  body: "Your practice is right where you left it. There's nothing to catch up on.",
  main: 'Start with two minutes',
  mainTo: 'preferred:2',
  options: [
    { id: 'lighter', label: 'Make it lighter for a while' },
    { id: 'time', label: 'Practice at a different time' },
    { id: 'another_way', label: 'Try another way to practice' },
    { id: 'pause', label: 'Pause this Path' },
  ],
  onYourOwn: "Been practicing on your own? That's the goal. You can switch to your own practice whenever you like.",
};

export const STUCK = {
  question: "What's getting in the way?",
  answers: [
    { id: 'bored', label: "I'm bored", reply: 'Want to try a variation, or a different way to practice?' },
    { id: 'time', label: "I don't have time", reply: 'Two minutes counts. Want a shorter default?' },
    { id: 'nothing', label: "I'm not feeling anything", reply: "That's common. Your reasons and your moments are here if they help. Or try another way." },
    { id: 'heavy', label: 'Life is heavy right now', reply: 'Thank you for saying so. Gentle practice or a pause are both fine.', crisis: true },
    { id: 'else', label: "I'd rather do something else", reply: (p) => `Explore another Path. ${p.shortName} will be here, exactly as you left it.` },
  ],
};

export const ownPracticeBody = (p) =>
  `You know how to do this. ${p.shortName} is part of your life now. Forge will step back, and stay here whenever you want it.`;

// ── Journey: milestones and reflections ─────────────────────────────────────
// Milestones mark what a person recognizes and chooses (an ability, a stage,
// coming back, their own practice), never a count of sessions. Each can carry
// an optional reflection, kept on the phone.

export const MILESTONE_PROMPTS = {
  started: 'What drew you to this Path?',
  first: 'How did your first practice feel?',
  ability: 'What made you notice this?',
  stage: "What's different now from when you started?",
  returned: 'What brought you back?',
  own: 'How do you want your practice to look from here?',
};
export const LOOK_BACK_PROMPTS = [
  'What do you enjoy most about your practice right now?',
  'Where has it shown up in an ordinary day lately?',
  'What would you tell yourself on the day you started?',
  'What would make it a little more yours?',
];

// ── Safety, privacy, XP ─────────────────────────────────────────────────────

export const CRISIS_LINE = "If you're in crisis or thinking about harming yourself, contact emergency services or a crisis line now. In the US, call or text 988.";
export const PRIVACY = "Your moments, notes and answers stay on this phone. Paths never send them anywhere, and they're included in Forge's backups.";

/**
 * The Forge Daily note. Paths never earn or cost XP; Forge Daily is a separate
 * thing that may be running beside a Path, and with XP Penalties on its missed
 * days cost XP. Said once, plainly, before a first practice.
 */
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

/** Switching focus between Paths: nothing is lost, nothing is penalized. */
export const focusSwitchCopy = (next, current) => ({
  title: `Make ${next.shortName} your focus?`,
  body: `${current.shortName} keeps everything, exactly as it is, and you can come back to it any time. Your focus is the Path Home and Today show.`,
  confirm: `Focus on ${next.shortName}`,
  cancel: 'Not now',
  keep: `Keep ${current.shortName} as my focus`,
});

// ── Lines the screens share ─────────────────────────────────────────────────

export const PATH_STATUS = {
  focus: 'Your focus',
  kept: 'Started · kept as you left it',
  paused: 'Paused · kept as you left it',
};
export const notFocusLine = (p) => `${p.shortName} isn't your focus right now. Everything here still works, and all of it is kept.`;

export const JOURNEY = {
  title: 'Your journey',
  lead: 'What you have done and noticed, newest first. Nothing here is a score, and nothing is taken away.',
  milestones: 'Milestones',
  notes: 'Your notes',
  moments: 'Moments',
  lookBack: 'Look back',
  addReflection: 'Add a reflection',
  write: 'Write',
  emptyNotes: 'Notes you write after a practice, or on a milestone, gather here.',
};

/** A milestone in words, from the Path and what it refers to. */
export function milestoneLabel(m, { spec, refName = null, stageName = null }) {
  switch (m.kind) {
    case 'started': return `Started ${spec.shortName}`;
    case 'first': return `First practice: ${refName || 'a practice'}`;
    case 'ability': return refName || 'An ability';
    case 'stage': return `Reached ${stageName || 'a new stage'}`;
    case 'returned': return 'Came back after a break';
    case 'own': return 'Chose your own practice';
    default: return '';
  }
}

export const ON_YOUR_OWN = {
  row: 'I practiced on my own',
  title: 'Practiced on your own?',
  lead: "That's the goal. Note it here if you like. It isn't counted toward anything.",
  pick: 'What did you practice?',
};

export const ACTIVITY_COPY = {
  start: 'Start',
  did: 'I did it',
  already: 'I already did it',
  away: "Enjoy it. Forge keeps time by the clock, so you can lock your phone. Come back when you're done.",
  back: "I'm back",
  carry: 'Your question',
};

export const REFLECTION_COPY = {
  passageHint: 'Read it twice, slowly.',
  questionOf: (i, n) => `Question ${i} of ${n}`,
  next: 'Next question',
  previous: 'Previous',
  choose: 'Choose a question',
  own: 'Or your own',
  allDone: "That's all of them. Stay with whatever stayed with you.",
  chooseAnother: 'Choose another passage',
  retold: 'retold in our words',
};

/** How an Understanding note shows its evidence and sources. */
export const NOTE_COPY = {
  evidence: 'How strong is the evidence?',
  sources: 'Sources',
  noClaim: 'Not a research claim',
};
