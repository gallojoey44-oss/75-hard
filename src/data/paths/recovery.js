/**
 * The Art of Recovery — a Path of Growth, as a skill tree.
 *
 * Three branches grow from one root: Sleep (winding down and a steady night),
 * Energy (catching tiredness and resting in short moments) and After effort
 * (recovering from hard training or demanding days). They meet in one mastery
 * skill. Each skill says what it means, how to develop it, how to make
 * practicing it enjoyable, and how to recognize real progress, and the person
 * marks it when it's true in their own life.
 *
 * The ten abilities of 4.4.0 keep their ids, so anything someone recognized
 * then is still recognized here. The skill and guide text keeps to the claims
 * checked in 4.4.0 (sources in verified.js).
 *
 * It imports only verified material, so it cannot reach the XP engine even by
 * accident.
 */
import { SOURCES, SAFETY, HONEST } from './verified.js';

const SKILLS = [
  // ── The root ──────────────────────────────────────────────────────────────
  {
    id: 'find_rest', name: 'Find rest you enjoy', kind: 'root', branch: null, tier: 0, requires: [], icon: 'sprout',
    meaning: 'A way of resting that you look forward to, not one you put up with: winding down at night, short breaks by day, or easing off after hard effort.',
    develop: 'This week, try two kinds of rest, such as a fifteen-minute wind-down before bed and an easy walk in the afternoon. Which would you choose again?',
    enjoy: 'Rest is allowed to feel good. Choose what actually restores you, such as a book, a bath, music or a slow walk, even if it is not what anyone else would pick.',
    progress: "You stop treating rest as wasted time. It's yours when you reach for it on your own and would miss it if you stopped.",
  },

  // ── Sleep ─────────────────────────────────────────────────────────────────
  {
    id: 'wind_down_routine', name: 'Wind-down routine', kind: 'technique', branch: 0, tier: 1, requires: ['find_rest'], icon: 'moon',
    meaning: 'A short, regular routine that tells your body the day is ending.',
    develop: 'Begin fifteen minutes before bed: lights lower, phone out of reach, then something calm such as reading or gentle stretching.',
    enjoy: 'Build it from things you look forward to, such as a book you are enjoying, a caffeine-free warm drink or a favorite playlist. Keep the same order each night so it becomes a ritual.',
    progress: "You start to switch off sooner after you begin. It's yours when the routine feels like a signal and you miss it on nights you skip it.",
  },
  {
    id: 'wind_down', name: 'Wind down on purpose', kind: 'ability', branch: 0, tier: 2, requires: ['wind_down_routine'], icon: 'bed',
    meaning: 'You can shift from busy to settled in the evening when you decide to.',
    develop: "On a busy night, write tomorrow's tasks on paper, as specifically as you can, then close the notebook. It will be there in the morning.",
    enjoy: 'Enjoy the moment you close the notebook: tomorrow is on paper now, so your head can let go of it. Let that relief be where your evening begins.',
    progress: "Evenings feel less wired. It's yours when switching off comes a little easier and your routine works as a signal.",
  },
  {
    id: 'sleep_window', name: 'Protect your sleep window', kind: 'ability', branch: 0, tier: 3, requires: ['wind_down', 'notice_fatigue'], icon: 'alarm-clock',
    meaning: 'You keep a fairly regular time for going to bed and getting up, most days.',
    develop: 'Choose a wake-up time you can keep for a week, weekends included, and see how it feels.',
    enjoy: 'Give the regular wake-up something to look forward to: coffee outside, a slow breakfast, ten quiet minutes before anyone else is up.',
    progress: "Getting up at your time gets easier. It's yours when a late night is a choice you make deliberately, not something that happens to you.",
  },
  {
    id: 'body_clock', name: 'Work with your body clock', label: 'Use your body clock', kind: 'ability', branch: 0, tier: 4, requires: ['sleep_window'], icon: 'sun',
    meaning: 'You time light, caffeine and rest in ways that help your sleep.',
    develop: 'Get outside light within an hour of waking, finish your last coffee about nine hours before bed, and keep lights lower as bedtime gets closer.',
    enjoy: 'Make evenings cozy: after dinner, swap ceiling lights for a lamp or two, and let the room grow dimmer as bedtime nears. Dim, warm light is a simple comfort.',
    progress: "Mornings feel brighter, and afternoons need less rescuing. It's yours when you time light and caffeine without having to think about it.",
  },

  // ── Energy ────────────────────────────────────────────────────────────────
  {
    id: 'energy_check', name: 'Energy check', kind: 'technique', branch: 1, tier: 1, requires: ['find_rest'], icon: 'battery-medium',
    meaning: "A thirty-second check: How's my energy? When did I last eat, drink or move? What would help most right now? Then do one thing.",
    develop: 'Check in mid-afternoon, or whenever you feel foggy or short-tempered. Then choose one fix: water, food, movement, daylight or rest.',
    enjoy: 'Make each fix something you like: a short walk outside, a proper snack, ten quiet minutes with music.',
    progress: "You learn which fix works for which kind of tired. It's yours when you check your energy without a reminder and the fix usually helps.",
  },
  {
    id: 'notice_fatigue', name: 'Notice fatigue early', kind: 'ability', branch: 1, tier: 2, requires: ['energy_check'], icon: 'battery-low',
    meaning: "You catch tiredness while it's still small: heavy eyes, rereading, a short temper.",
    develop: 'Do an energy check at three points today. What did you notice first?',
    enjoy: 'Read your energy like the weather: notice when your dip usually comes and what it feels like. Getting the forecast right is satisfying, and it lets you plan around it.',
    progress: "You catch tiredness earlier in the day. It's yours when you take a break before you run out, not after.",
  },
  {
    id: 'rest_short', name: 'Rest in short moments', kind: 'ability', branch: 1, tier: 3, requires: ['notice_fatigue'], icon: 'timer',
    meaning: "You use short resets between tasks, so tiredness doesn't pile up.",
    develop: 'After each long stretch at a screen, stand up, look at something far away, let three slow breaths out and roll your shoulders.',
    enjoy: 'Take your resets somewhere you like, by a window or outside, or with one favorite song playing. Two minutes can feel like a real break.',
    progress: "Afternoons feel steadier, with fewer crashes. It's yours when you reset before the next thing without being reminded.",
  },
  {
    id: 'choose_recovery', name: 'Choose what recovery needs', label: 'Choose your recovery', kind: 'ability', branch: 1, tier: 4, requires: ['rest_short', 'easy_day'], icon: 'signpost',
    meaning: 'You can tell what today calls for: your usual routine, a nap, a walk, an early night, or simply carrying on.',
    develop: 'Before tonight, ask “What would help me recover today?” and do that.',
    enjoy: "Ask it the way a good friend would: what would actually feel good tonight? Choosing what you're really in the mood for is part of the pleasure.",
    progress: "Your choices fit the day better: a nap after a short night, an early night after a hard week. It's yours when you adjust without needing a suggestion.",
  },

  // ── After effort ──────────────────────────────────────────────────────────
  {
    id: 'cool_down', name: 'Cool-down', kind: 'technique', branch: 2, tier: 1, requires: ['find_rest'], icon: 'footprints',
    meaning: 'Easing off gradually after hard effort, then noticing what your body needs next.',
    develop: 'After your next hard session, finish with a few minutes of easy movement and five slow breaths.',
    enjoy: 'Treat it as the victory lap: the hard part is done. Use it to replay one thing that went well in the session.',
    progress: "You finish hard sessions calmer and less wrung out. It's yours when a cool-down feels like part of training, not something you skip.",
  },
  {
    id: 'after_effort', name: 'Recover after hard effort', kind: 'ability', branch: 2, tier: 2, requires: ['cool_down'], icon: 'heart-pulse',
    meaning: 'After training or a demanding day, you know what helps you: easy movement, food, water, sleep.',
    develop: 'After your next hard session, do a cool-down and choose one recovery step for the evening.',
    enjoy: "Give hard sessions a good ending: decide before you start what's waiting afterwards, such as a favorite meal or an easy evening. Effort is easier to love when it ends well.",
    progress: "You plan recovery before you need it. It's yours when recovery is part of the hard work, not an afterthought.",
  },
  {
    id: 'easy_day', name: 'Easy day', kind: 'technique', branch: 2, tier: 3, requires: ['after_effort'], icon: 'calendar-heart',
    meaning: 'A deliberate easy day in your week, with no hard training.',
    develop: 'Put one easy day in your week on purpose: easy movement, good food, an early night.',
    enjoy: 'Fill it with slow things you enjoy and rarely make time for: a long walk, cooking a proper meal, time with friends.',
    progress: "Easy days are planned, not something that happens when you're worn out. It's yours when you keep your easy day even in a busy week.",
  },
  {
    id: 'rest_without_guilt', name: 'Rest without guilt', kind: 'ability', branch: 2, tier: 4, requires: ['easy_day'], icon: 'hand-heart',
    meaning: 'You count rest as part of doing well, not a sign of falling behind.',
    develop: 'Plan one easy evening this week, and treat it as part of your training.',
    enjoy: 'Rest fully: put the laptop away, tell someone you are off for the evening, and do something you love. Half-resting while feeling guilty gives you neither.',
    progress: "The guilt gets quieter. It's yours when you take an easy day or an early night and feel fine about it.",
  },

  // ── Mastery ───────────────────────────────────────────────────────────────
  {
    id: 'recover_own', name: 'A rhythm of your own', kind: 'mastery', branch: null, tier: 5, requires: ['body_clock', 'choose_recovery', 'rest_without_guilt'], icon: 'sunrise',
    meaning: 'Rest is part of how you live: you keep your own rhythm because you value it, and adjust it as life changes.',
    note: 'You can rest your own way from day one. Mastery is where you recognize that it has become yours, across all three branches.',
    develop: 'Do your wind-down once this week without opening the app.',
    enjoy: "If your rhythm starts to feel like a chore, refresh it: keep what you love, drop what doesn't fit, and try one new kind of rest, such as a midday nap or a slow afternoon outdoors.",
    progress: "You wind down, catch tiredness early and recover well after hard effort. It's yours when you rest well in your own way, without opening the app, and it feels like a pleasure, not a duty.",
  },
];

const GUIDE = [
  { id: 'start', points: [
    'Pick the kind of rest you need most: winding down at night, short rests by day, or easing off after hard effort.',
    'Start with one thing this week: a fifteen-minute wind-down, an afternoon energy check, or a few easy minutes after hard effort.',
    'A few minutes is enough to start. Rest you enjoy beats rest you put up with.',
  ] },
  { id: 'enjoy', points: [
    'Notice which kinds of rest leave you refreshed and which only pass the time, and choose more of the first.',
    'If a routine feels like a chore, make it shorter or change the order.',
    "If you can't switch off, make the wind-down longer and calmer rather than going to bed earlier.",
  ] },
  { id: 'better', points: [
    'Keep the same wake-up time for a week, weekends included.',
    'Get outside light within an hour of waking, and finish your last coffee about nine hours before bed.',
    'Add short resets between tasks, and one deliberate easy day a week.',
  ] },
  { id: 'progress', points: [
    "Progress isn't hours in bed. It's switching off more easily, catching tiredness earlier and resting without guilt.",
    'Look for it in your day: steadier afternoons, a break taken before you run out.',
    'When you see a skill in yourself, mark it on your tree. Nothing is lost if you take a break.',
  ] },
  { id: 'everyday', points: [
    'Two-minute reset: stand, look far away, let three slow breaths out, roll your shoulders.',
    "Energy check: How's my energy? When did I last eat, drink or move? What would help most? Then do one thing.",
    "Awake at night: leave the clock alone and breathe out slowly. If you're still wide awake after a while, get up, do something quiet in dim light, and go back to bed when you feel sleepy.",
  ] },
];

export default {
  id: 'recovery',
  name: 'The Art of Recovery',
  shortName: 'Recovery',
  emoji: '🌙',
  promise: 'Rest well: wind down at night, recover by day, and come back after hard effort.',
  honest: HONEST.recovery,
  area: 'rest',
  accent: '#A5B4FC',
  accentStrong: '#818CF8',
  available: true,
  contentStatus: 'approved',
  sourcesVerified: true,
  branches: ['Sleep', 'Energy', 'After effort'],
  skills: SKILLS,
  guide: GUIDE,
  safety: SAFETY.recovery,
  sources: SOURCES.recovery,
};
