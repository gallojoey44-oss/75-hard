/**
 * The Pursuit of Wisdom — a Path of Growth, as a skill tree.
 *
 * Three branches grow from one root: Read (taking in great ideas slowly),
 * Reflect (learning from your own days and values) and Understand (seeing past
 * your own certainty). They meet in one mastery skill. Each skill says what it
 * means, how to develop it, how to make practicing it enjoyable, and how to
 * recognize real progress, and the person marks it when it's true in their
 * own life.
 *
 * Read it twice carries the 21 checked passages, one at a time. The ten
 * abilities of 4.4.0 keep their ids, so anything someone recognized then is
 * still recognized here. The skill and guide text keeps to the claims checked
 * in 4.4.0 (sources in verified.js).
 *
 * It imports only verified material, so it cannot reach the XP engine even by
 * accident.
 */
import { SOURCES, SAFETY, HONEST, PASSAGES } from './verified.js';

const SKILLS = [
  // ── The root ──────────────────────────────────────────────────────────────
  {
    id: 'find_reflection', name: 'Find a way of reflecting you enjoy', label: 'Find your way to reflect', kind: 'root', branch: null, tier: 0, requires: [], icon: 'sprout',
    meaning: 'A way of thinking things through that you look forward to: reading, writing, talking or walking.',
    develop: 'This week, try two ways, such as reading one short passage slowly and writing a short evening review. Which would you choose again?',
    faithDevelop: 'You can also read a short passage of Scripture slowly, twice, and listen for what it asks of you today.',
    enjoy: "Follow your curiosity: pick the books and questions you'd think about even if no one asked you to. Give them a place you like, such as a favorite chair or a quiet table.",
    progress: "Reflection stops feeling like homework. It's yours when you come back to it without a reminder and would miss it if you stopped.",
  },

  // ── Read ──────────────────────────────────────────────────────────────────
  {
    id: 'slow_reading', name: 'Read it twice', kind: 'technique', branch: 0, tier: 1, requires: ['find_reflection'], icon: 'book-open', passages: true,
    meaning: 'Reading one short passage twice, slowly, and letting one line stay with you.',
    develop: 'Read the passage below once through, then again slowly. Choose one line to carry with you for the day.',
    enjoy: 'Read it aloud in a comfortable spot, with something warm to drink. If the old language gets in the way, choose another passage; some make sense only later.',
    progress: "You find the line that matters sooner, and it comes back to you later in the day. It's yours when reading slowly feels restful rather than slow.",
  },
  {
    id: 'read_slowly', name: 'Read slowly', kind: 'ability', branch: 0, tier: 2, requires: ['slow_reading'], icon: 'glasses',
    meaning: 'You can take a short passage and find what matters in it.',
    develop: 'Read one passage twice this week, slowly, and carry one line for a day. Ask what it says about something in your life right now.',
    enjoy: 'Keep the lines you love in one place, in a notebook or a note on your phone, with a word on why. Rereading your collection becomes a pleasure of its own.',
    progress: "Lines start to come back to you when you need them. It's yours when something you read returns at the right moment.",
  },
  {
    id: 'hold_question', name: 'Hold a question', kind: 'ability', branch: 0, tier: 3, requires: ['read_slowly', 'learn_from_days'], icon: 'message-circle-question',
    meaning: 'You can stay with an open question without rushing to an answer.',
    develop: 'Carry one question for a whole day, such as “What matters most here?”, and notice what you notice.',
    enjoy: 'Take the question for a walk with your phone put away, and see what comes. Jot down anything worth keeping.',
    progress: "You get more comfortable not knowing for a while. It's yours when you let a decision wait a day when it needs to, and the answer gets clearer.",
  },
  {
    id: 'choose_inputs', name: 'Choose what you think about', label: 'Choose your reading', kind: 'ability', branch: 0, tier: 4, requires: ['hold_question'], icon: 'library',
    meaning: 'You choose your own reading and questions, and notice what feeds your thinking and what drains it.',
    develop: "Choose next week's reading or question yourself. Notice which things leave you clearer and which leave you scattered.",
    enjoy: 'Let one thing lead to the next: when something grabs you, read what it mentions or quotes. A trail you follow yourself is more fun than any set list.',
    progress: "Your reading list starts to feel like your own. It's yours when you know why each thing is on it.",
  },

  // ── Reflect ───────────────────────────────────────────────────────────────
  {
    id: 'evening_review', name: 'Evening review', kind: 'technique', branch: 1, tier: 1, requires: ['find_reflection'], icon: 'notebook-pen',
    meaning: "Looking back over the day with three questions: what went well, what you'd do differently, and what you learned.",
    develop: 'Write a few lines tonight, one for each question. Stop at one lesson and one next step, then put it away.',
    enjoy: "Start with what went well, so the review is something to look forward to. If you're too tired at night, do it over lunch the next day.",
    progress: "Your reviews get quicker and more honest. It's yours when reviewing the day feels like closing it, not like homework.",
  },
  {
    id: 'learn_from_days', name: 'Learn from your days', kind: 'ability', branch: 1, tier: 2, requires: ['evening_review'], icon: 'lightbulb',
    meaning: 'You regularly draw a lesson from what happened, good or bad.',
    develop: 'Do a few evening reviews this week, then read them together. Which lesson came up more than once?',
    enjoy: 'Look for patterns, not mistakes. Spotting one is like solving a small puzzle about yourself.',
    progress: "The same lessons come up less often, because you act on them. It's yours when you catch yourself thinking “next time I will…” without being prompted.",
  },
  {
    id: 'name_the_value', name: 'Name the value', kind: 'technique', branch: 1, tier: 3, requires: ['learn_from_days'], icon: 'compass',
    meaning: 'When a choice is in front of you, asking which of your values it calls for: honesty, patience, courage, kindness, or one of your own.',
    develop: 'Before one decision this week, name the value it calls for, and let it guide your next step.',
    enjoy: 'Choose values that feel like yours, not the ones you think you should have, and write your top three somewhere you will see them.',
    progress: "Naming the value gets quicker, and choices feel less tangled. It's yours when your values come to mind on their own when a choice comes up.",
  },
  {
    id: 'act_on_values', name: 'Act on what matters', kind: 'ability', branch: 1, tier: 4, requires: ['name_the_value', 'hold_question'], icon: 'flag',
    meaning: 'You notice when your choices match or miss your values, and you adjust.',
    develop: 'Choose one value and look for one chance a day to act on it.',
    enjoy: 'Keep it small and concrete, such as one honest sentence or one patient reply. At night, recall one moment you acted on your value; remembering it is the reward.',
    progress: "The gap between what you value and what you do shrinks. It's yours when hard choices get clearer because you know what you care about.",
  },

  // ── Understand ────────────────────────────────────────────────────────────
  {
    id: 'might_be_wrong', name: 'I might be wrong', kind: 'technique', branch: 2, tier: 1, requires: ['find_reflection'], icon: 'circle-help',
    meaning: 'When you feel completely sure, saying quietly, “I might be wrong about this,” and naming one thing that would change your mind.',
    develop: 'Use it once this week, the next time you feel certain. Then ask a question instead of making a point.',
    enjoy: "Say it lightly, even with a smile. There's real relief in not having to be right, and people often tell you more once you stop defending a position.",
    progress: "Saying it gets easier, and you mean it more. It's yours when you can say it in a real disagreement without it stinging.",
  },
  {
    id: 'notice_assumptions', name: 'Notice your assumptions', kind: 'ability', branch: 2, tier: 2, requires: ['might_be_wrong'], icon: 'eye',
    meaning: "You catch the moments when you're sure of something you haven't checked.",
    develop: "Before you act on something you're sure of, ask one question to check it.",
    enjoy: 'Keep a private tally of the times a check taught you something new. Every surprise is a point in your favor.',
    progress: "You catch assumptions before they cause trouble. It's yours when you say “I might be wrong” and mean it, and you ask before you assume.",
  },
  {
    id: 'other_side', name: 'See the other side', kind: 'ability', branch: 2, tier: 3, requires: ['notice_assumptions'], icon: 'scale',
    meaning: 'You can state a view you disagree with so fairly that the people who hold it would agree.',
    develop: "In your next disagreement, say their view back in a way they'd agree with before you answer: “So you're saying…”",
    enjoy: 'Make it a test of skill: can you make their case better than they did? Watch how the conversation changes when they feel understood.',
    progress: "Disagreements turn into conversations more often than arguments. It's yours when people tell you that you got their view right.",
  },
  {
    id: 'perspective', name: 'Step back when it matters', label: 'Step back', kind: 'ability', branch: 2, tier: 4, requires: ['other_side', 'name_the_value'], icon: 'telescope',
    meaning: 'When feelings run high, you can look at a situation from a distance before you act.',
    develop: 'Next time something upsets you, ask how it will matter in a week, a year and ten years. Then choose a response of the right size.',
    enjoy: 'Make it a small ritual: step outside or look at the sky before you answer, and ask what a wise friend beside you would say. Watching a problem shrink to its real size is a relief.',
    progress: "Upsets shrink to their real size sooner. It's yours when you ask “how will this look in a year?” in the moment, not only afterwards.",
  },

  // ── Mastery ───────────────────────────────────────────────────────────────
  {
    id: 'wisdom_own', name: 'Wisdom of your own', kind: 'mastery', branch: null, tier: 5, requires: ['choose_inputs', 'act_on_values', 'perspective'], icon: 'lamp',
    meaning: 'Reflection is part of how you live: you keep reading, questioning and reviewing because you value it, and adapt how as life changes.',
    note: 'You can reflect your own way from day one. Mastery is where you recognize that it has become yours, across all three branches.',
    develop: 'Do one review or reading this week without opening the app.',
    enjoy: 'If you keep notes, reread them now and then: seeing how your thinking has grown is one of the quiet pleasures of reflecting over time.',
    progress: "You read closely, learn from your days and see past your own certainty. It's yours when you reflect in your own way, without opening the app, for the pleasure of thinking things through.",
  },
];

const GUIDE = [
  { id: 'start', points: [
    'Pick a way that suits how you think: reading, writing, conversation or quiet reflection.',
    'Start small: one short passage read twice, or three lines of evening review.',
    'A few unhurried minutes a few times a week is plenty.',
  ] },
  { id: 'enjoy', points: [
    "Stop while it's still interesting: one passage, one question or three lines is enough, and leaves you wanting to come back.",
    'Talk it over: a good conversation about an idea or your day is reflection too, and often the most enjoyable kind.',
    'If the page stays blank, answer out loud on a walk instead.',
  ] },
  { id: 'better', points: [
    'Keep the lines worth keeping, with a note on why.',
    'In a disagreement, say the other view back before you answer.',
    'Before a decision, name the value it calls for.',
  ] },
  { id: 'progress', points: [
    "Look for wisdom in moments, not in how much you've read or written.",
    'A line comes back at the right time. You catch yourself thinking “next time I will…”. An argument becomes a conversation.',
    'When you see a skill in yourself, mark it on your tree. Nothing is lost if you take a break.',
  ] },
  { id: 'everyday', points: [
    'A question to carry: “What matters most here?” at the start of a day or a meeting.',
    'Zoom out: how will this matter in a week, a year, ten years?',
    'I might be wrong: say it quietly when you feel completely sure.',
  ] },
];

export default {
  id: 'wisdom',
  name: 'The Pursuit of Wisdom',
  shortName: 'Wisdom',
  emoji: '📜',
  promise: 'Think clearly, learn from life and great ideas, and act on what matters to you.',
  honest: HONEST.wisdom,
  area: 'wisdom',
  accent: '#F2C879',
  accentStrong: '#E0A53E',
  available: true,
  contentStatus: 'approved',
  sourcesVerified: true,
  passagesVerified: true,
  branches: ['Read', 'Reflect', 'Understand'],
  skills: SKILLS,
  guide: GUIDE,
  passages: PASSAGES,
  safety: SAFETY.wisdom,
  sources: SOURCES.wisdom,
};
