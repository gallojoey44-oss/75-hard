/**
 * Cultivate a Calm Mind — a Path of Growth, as a skill tree.
 *
 * Three branches grow from one root: Settle (calming the body), Notice
 * (catching what you feel, early) and Focus (steadying attention). They meet in
 * one mastery skill. Each skill says what it means, how to develop it, how to
 * make practicing it enjoyable, and how to recognize real progress, and the
 * person marks it when it's true in their own life.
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
    id: 'find_practice', name: 'Find a practice you like', kind: 'root', branch: null, tier: 0, requires: [], icon: 'sprout',
    meaning: 'A way of calming your mind that you look forward to: sitting, moving, walking outside or a quiet moment in your day.',
    develop: 'This week, try two ways for five minutes each, such as sitting with your breath and a slow walk with your attention on your steps. Then choose the one you would happily do again.',
    faithDevelop: 'You can also try prayerful stillness: sit quietly with a short word or verse, such as “Be still, and know that I am God” (Psalm 46:10, ASV).',
    enjoy: "Set it up so it feels good before you begin: a spot you like, a time you're not rushed, a seat or route that's comfortable. If one way bores you, swap it rather than push through.",
    progress: "You stop needing to talk yourself into it. It's yours when you come back without a reminder and would miss it if you stopped.",
  },

  // ── Settle: calming the body ──────────────────────────────────────────────
  {
    id: 'settling_breath', name: 'Settling breath', kind: 'technique', branch: 0, tier: 1, requires: ['find_practice'], icon: 'wind',
    meaning: 'A quick way to calm your body: two breaths in through the nose, a full one and then a short top-up, then one long, slow breath out through the mouth.',
    develop: "Do two to five rounds when you're keyed up, after a shock or before sleep. Try it a few times while you're calm, so it's easy to reach for when you're not.",
    enjoy: 'Let the long breath out be audible, like a sigh, and let your shoulders drop with it. Tie it to a moment you meet every day, such as sitting down in the car or waiting for the kettle.',
    progress: "Your breath out gets longer and smoother, and one or two rounds start to be enough. It's yours when you reach for it on your own when you're keyed up.",
  },
  {
    id: 'settle', name: 'Settle on purpose', kind: 'ability', branch: 0, tier: 2, requires: ['settling_breath'], icon: 'waves',
    meaning: 'You can calm your body down when you decide to, including after something stressful.',
    develop: "When you notice you're keyed up, take three settling breaths, or breathe in for about four and out for about six for a minute. Notice what, if anything, changes.",
    enjoy: 'Run it as an experiment: rate how wound up you are from 1 to 10, before and after. Watching the number drop, even by one, is its own reward.',
    progress: "Slow breaths change how you feel more often, and sooner. It's yours when you reach for them on your own, without being reminded.",
  },
  {
    id: 'slow_down', name: 'Know when to slow down', kind: 'ability', branch: 0, tier: 3, requires: ['settle', 'notice_early'], icon: 'hourglass',
    meaning: 'You recognize when you need rest, a break or a gentler pace, and you act on it before you run out.',
    develop: 'When you feel rushed today, slow one thing down on purpose: your walk, your typing or your speech. On a tired day, choose a shorter, gentler practice.',
    enjoy: 'Choose slowdowns you will actually like: the long way home, a coffee with your phone in your pocket, ten minutes on a bench. Slowing down should feel like a treat, not a test.',
    progress: "You notice the signs earlier: shallow breathing, rushing, snapping at people. It's yours when you take a break before you're exhausted, and choose a gentle day without guilt.",
  },
  {
    id: 'choose_help', name: 'Choose what helps', kind: 'ability', branch: 0, tier: 4, requires: ['slow_down', 'name_feeling'], icon: 'signpost',
    meaning: 'You can tell what today needs: your usual practice, a shorter one, something different, or rest.',
    develop: 'Before your next practice, ask “What does today need?” and choose from what you know: a settling breath, a walk, a sit, or rest.',
    enjoy: 'Keep a short menu of your three favorite options and pick from it like choosing a meal. Rotating them keeps practice fresh.',
    progress: "You stop following a plan just because it's the plan. It's yours when you adjust without needing a suggestion, and the choice usually fits the day.",
  },

  // ── Notice: catching what you feel, early ─────────────────────────────────
  {
    id: 'check_in', name: 'Check-in', kind: 'technique', branch: 1, tier: 1, requires: ['find_practice'], icon: 'compass',
    meaning: "A thirty-second scan: How's my breathing? Where am I holding tension? Am I rushing? Then make one adjustment.",
    develop: 'Check in at natural transitions: arriving at work, after lunch, before you walk in the door at home.',
    enjoy: "Ask with curiosity; there's no wrong answer. The one adjustment afterwards, a softer jaw or lower shoulders, is the reward.",
    progress: "Your answers get more precise: not just “stressed” but “tight jaw, fast breathing”. It's yours when you check in a few times a day without a reminder.",
  },
  {
    id: 'notice_early', name: 'Notice early', kind: 'ability', branch: 1, tier: 2, requires: ['check_in'], icon: 'eye',
    meaning: "You catch stress or strong feelings while they're still small.",
    develop: 'Do three check-ins today. What did your body tell you before your thoughts did?',
    enjoy: 'Give your early signals names, like “the jaw clench” or “the rush”. Catching one before it grows is a small, satisfying win.',
    progress: "You notice sooner, minutes rather than hours after stress begins. It's yours when you catch tight shoulders, a clenched jaw or rushing before they take over.",
  },
  {
    id: 'name_feeling', name: 'Name what you feel', kind: 'ability', branch: 1, tier: 3, requires: ['notice_early'], icon: 'tag',
    meaning: 'You can recognize and name emotions as they happen.',
    develop: 'When a strong feeling arrives today, name it silently: “this is frustration”, “anxious”, “hurt”. Notice what happens next.',
    enjoy: 'Hunt for the most precise word. “Irritated”, “slighted” or “overlooked” says far more than “bad”, and finding exactly the right one is satisfying.',
    progress: "Words come faster and fit better, and a feeling often loosens a little once it's named. It's yours when you name feelings in the moment, not only afterwards.",
  },
  {
    id: 'pause', name: 'Pause before responding', kind: 'ability', branch: 1, tier: 4, requires: ['name_feeling'], icon: 'pause',
    meaning: 'In a charged moment, you take a breath and choose your response.',
    develop: 'Before you reply to one tense message this week, notice your body, take one slow breath, then choose your words. Start with messages, which give you time; live conversations come later.',
    enjoy: "Make the pause pleasant as well as physical: lean back, take a sip of water, look out of a window. Afterwards, enjoy having sent a reply you're glad you sent.",
    progress: "The gap between what happens and what you do grows a little wider. It's yours when you notice that gap in real moments and use it.",
  },

  // ── Focus: steadying attention ────────────────────────────────────────────
  {
    id: 'breath_focus', name: 'Breath focus', kind: 'technique', branch: 2, tier: 1, requires: ['find_practice'], icon: 'target',
    meaning: 'The core practice: rest your attention on your breathing, and when it wanders, come back.',
    develop: 'Sit comfortably for three to five minutes. Take three slow breaths with a longer breath out, then follow your breathing where you feel it most clearly.',
    enjoy: "Keep it short enough that you'd happily do it again tomorrow. If it feels dull, count breaths out from one to ten and start again, or rest your eyes on one spot.",
    progress: "A few minutes of sitting feels familiar rather than strange, and you notice more about each breath. It's yours when you can sit down and settle into it on your own.",
  },
  {
    id: 'come_back', name: 'Come back', kind: 'ability', branch: 2, tier: 2, requires: ['breath_focus'], icon: 'rotate-ccw',
    meaning: 'When your attention drifts, you can bring it back without a fight.',
    develop: 'During one task today, notice each drift and come back. Each return is one repetition of the skill.',
    enjoy: 'Count the returns, not the drifts. Ten returns in five minutes is ten repetitions, not ten failures.',
    progress: "You catch drifts sooner and return with less frustration. It's yours when you come back without scolding yourself, in practice and at work.",
  },
  {
    id: 'one_thing', name: 'One thing, fully', kind: 'technique', branch: 2, tier: 3, requires: ['come_back'], icon: 'coffee',
    meaning: 'Doing one everyday routine with your attention on your senses: coffee, a shower, the dishes, a commute.',
    develop: 'Pick one routine this week and do it fully each day. When you drift, return to what you can see, hear, smell or feel.',
    enjoy: 'Start with something you already like, such as the first sips of coffee or the first bites of a meal. Savoring is the easiest way in.',
    progress: "Ordinary moments feel more vivid. It's yours when a routine has become a small pause in your day, without any effort to remember it.",
  },
  {
    id: 'stay_with', name: 'Stay with what matters', kind: 'ability', branch: 2, tier: 4, requires: ['one_thing', 'name_feeling'], icon: 'focus',
    meaning: 'You can keep your attention on one thing when it matters: a conversation, a task, a moment.',
    develop: "In one conversation today, keep your attention on the other person's words. Or work on one task for 20 minutes with your phone in another room.",
    enjoy: 'Start with people and work you care about, and set a clear finish line, such as one 20-minute stretch, so it feels like a challenge you can win.',
    progress: "Focused stretches get longer and drifts shorter. It's yours when you really listen to someone, or finish a focused stretch without drifting far.",
  },

  // ── Mastery ───────────────────────────────────────────────────────────────
  {
    id: 'on_your_own', name: 'A practice of your own', kind: 'mastery', branch: null, tier: 5, requires: ['choose_help', 'pause', 'stay_with'], icon: 'mountain',
    meaning: 'Calm is part of how you live: you practice because you value it, and you adjust it as life changes.',
    note: 'You can practice on your own from day one. Mastery is where you recognize that it has become yours, across all three branches.',
    develop: 'Practice once this week without opening the app, in your own way and at your own time.',
    enjoy: 'If you like, share it: show a friend the settling breath, or practice together on a walk. Explaining what works for you shows how much has become yours.',
    progress: "You can settle, notice and focus when it counts. It's yours when you practice in your own way, without opening the app, simply because you enjoy it.",
  },
];

const GUIDE = [
  { id: 'start', points: [
    "Pick a way you'd enjoy: sitting, moving, walking outside or everyday moments. None counts more than another.",
    'Start with three to five minutes. Take three slow breaths with a longer breath out, then rest your attention on your breathing.',
    'When your mind wanders, notice where it went and come back. That return is the practice, not a mistake.',
  ] },
  { id: 'enjoy', points: [
    "Choose the version you'd happily do again, not the one you think you should do. A practice you enjoy and keep is worth more than an ideal one you drop.",
    'Keep it short and attach it to something you already do: after coffee, on a walk, in bed.',
    "Restless? Walk, or listen to the sounds around you. Sleepy? Sit up, eyes open, or practice earlier. Some days it won't feel calming, and that's normal.",
  ] },
  { id: 'better', points: [
    'Add one refinement at a time: count breaths from one to ten, notice the pause after each breath out, follow one whole breath from start to end.',
    'Practice somewhere new: outdoors, on a train, at your desk.',
    'Use it when it counts: two minutes of slow breathing before a presentation, a game or a heavy lift.',
  ] },
  { id: 'progress', points: [
    "Progress isn't longer sessions. It's coming back sooner and more kindly, and catching tension before it takes over.",
    'Look for it in your day: a pause before a sharp reply, a steadier walk into a hard meeting.',
    'When you see a skill in yourself, mark it on your tree. Nothing is lost if you take a break.',
  ] },
  { id: 'everyday', points: [
    'Settling breath: two breaths in through the nose, one long breath out. Before a meeting, after a shock, before sleep.',
    "Check-in: How's my breathing? Where am I tense? Am I rushing? Then make one adjustment.",
    'One thing, fully: coffee, a shower or the dishes, with your attention on your senses.',
  ] },
];

export default {
  id: 'calm_mind',
  name: 'Cultivate a Calm Mind',
  shortName: 'Calm Mind',
  emoji: '🍃',
  promise: 'Settle your body and mind, and meet stress with a little more room.',
  honest: HONEST.calm_mind,
  area: 'mind',
  accent: '#6FD3BE',
  accentStrong: '#3FB79F',
  available: true,
  contentStatus: 'approved',
  sourcesVerified: true,
  branches: ['Settle', 'Notice', 'Focus'],
  skills: SKILLS,
  guide: GUIDE,
  safety: SAFETY.calm_mind,
  sources: SOURCES.calm_mind,
};
