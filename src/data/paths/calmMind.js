/**
 * Cultivate a Calm Mind — one Path of Growth.
 *
 * Content only, in the shared Path format (utils/pathSpec.js checks it), worded
 * exactly as approved in "Cultivate a Calm Mind: Path Content" (December 2026).
 * The framework supplies everything Paths share: stages, guidance levels, the
 * after-practice and ability questions, rhythm, welcome back, "This isn't
 * working", your own practice, the crisis line and privacy. This module
 * imports nothing, so it cannot reach the XP engine even by accident.
 *
 * SOURCES. Every research note was checked against its sources in December
 * 2026: bibliographic details and each claim against the abstract, the
 * publisher's page or the full text (see the Path's content doc for the
 * verification table). Where a note said more than its source supports, its
 * wording was corrected; the approved wording is otherwise unchanged.
 */

// ── The Path page ───────────────────────────────────────────────────────────

const CALM_MIND = {
  id: 'calm_mind',
  name: 'Cultivate a Calm Mind',
  shortName: 'Calm Mind',
  emoji: '🍃',
  promise: 'Practices for settling your body and mind, and for meeting stress with a little more room.',
  skills: [
    'settling yourself on purpose',
    'noticing stress earlier',
    'pausing before you respond',
    'keeping your attention where you want it',
    'knowing when to slow down',
  ],
  howItWorks: 'Choose a way to practice that you enjoy: sitting, moving, outside, or in everyday moments. A few short sessions a week is plenty. No streaks, no XP, nothing to lose.',
  honest: "Many people find these practices calming. Some don't, at first or at all, and that's useful to learn too.",
  forYou: "For anyone who wants more steadiness under stress. If you live with anxiety, panic, depression or trauma, practice alongside professional support. If you're in crisis, contact emergency services or a crisis line; in the US, call or text 988.",
};


// ── Ways to practice ────────────────────────────────────────────────────────
// No way ranks above another. Someone who only ever walks, or only uses the
// everyday tools, can develop every ability in this Path.

const WAYS = [
  {
    id: 'sitting', name: 'Sitting', icon: '🪑',
    suits: 'like stillness, or want the classic form',
    practices: ['breath_focus', 'body_scan', 'listening', 'composure'],
    first: 'first_breath', tryLabel: 'Try sitting · 6 min', verb: 'sit',
  },
  {
    id: 'moving', name: 'Moving', icon: '🤸',
    suits: 'find sitting restless, uncomfortable or dull',
    practices: ['moving_stillness', 'walking'],
    first: 'first_stretch', tryLabel: 'Try moving · 6 min', verb: 'stretch',
  },
  {
    id: 'outside', name: 'Outside', icon: '🌳',
    suits: 'feel better in fresh air and open space',
    practices: ['walking', 'listening'],
    first: 'first_walk', tryLabel: 'Try outside · 10 min', verb: 'walk',
  },
  {
    id: 'everyday', name: 'Everyday moments', icon: '☕',
    suits: "don't want sessions at all",
    practices: [],
    first: null, tryLabel: 'Just the everyday tools', verb: 'pause',
  },
  {
    id: 'prayer', name: 'Prayerful stillness', icon: '🙏',
    suits: 'want stillness within their faith',
    practices: ['prayerful_stillness'],
    first: 'first_stillness', tryLabel: 'Try prayerful stillness · 6 min', verb: 'pray',
    faithOnly: true,
  },
];


// ── Session practices ───────────────────────────────────────────────────────
// Every Calm Mind practice is a guided session: Full, Light or Bells-only guidance.

const PRACTICES = [
  {
    id: 'breath_focus', kind: 'guided', name: 'Breath Focus', scene: 'lake',
    tag: 'Sitting · 3 to 20 minutes · the core practice',
    ways: ['sitting'], minutes: [3, 5, 10, 15, 20], defaultMinutes: 5,
    builds: ['settle', 'come_back'],
    inApp: 'Rest your attention on your breathing. When it wanders, come back.',
    goodFor: 'settling down, training attention, and a simple daily anchor.',
    steps: [
      'Sit comfortably and upright: a chair, a cushion or the edge of the bed. Close your eyes, or rest them on one spot.',
      'Take three slow breaths, letting each breath out be a little longer than the breath in.',
      'Let your breathing return to normal. Find where you feel it most clearly: the nose, chest or belly.',
      'Rest your attention there, one breath at a time.',
      "When you notice you've drifted into thinking, see where you went, then return to the next breath. That return is the practice.",
      'In the last minute, widen your attention to your whole body and the room. Notice how you feel, whatever it is.',
    ],
    returnCue: 4,
    variations: [
      { name: 'Counting', builds: ['come_back'], text: 'count each breath out from one to ten, then start again. If you lose count, start at one.' },
      { name: 'Longer breath out', builds: ['settle'], orb: { in: 4, out: 6 }, orbFor: 180, text: 'for the first few minutes, breathe in for about four and out for about six.' },
      { name: 'Eyes open', builds: ['stay_with'], text: 'a soft gaze at the floor. This helps if closing your eyes feels uneasy or sleepy.' },
      { name: 'Noting', builds: ['name_feeling'], text: 'when you drift, give it a quiet one-word label, such as "thinking", "planning" or "hearing", then return.' },
    ],
    deeper: [
      'Notice the small pause at the end of each breath out.',
      "Notice where the breath is clearest today. It changes from day to day.",
      'Follow one whole breath from its start to its end, then the next.',
      'Drop from Full guidance to Light, then to Bells only.',
      'Practice somewhere new: outdoors, on a train, at your desk.',
    ],
    ifNot: "If you're sleepy, sit more upright, keep your eyes open or practice earlier in the day. If you're restless, try Moving Stillness or a shorter session. If watching your breath makes you anxious, rest your attention on sounds or the feeling of your feet instead.",
    notes: ['wander', 'slow_breathing'],
  },
  {
    id: 'body_scan', kind: 'guided', name: 'Body Scan', scene: 'pool',
    tag: 'Sitting or lying down · 5 to 20 minutes',
    ways: ['sitting'], minutes: [5, 10, 15, 20], defaultMinutes: 10,
    visual: 'scan',
    builds: ['notice_early', 'slow_down'],
    inApp: "Move your attention slowly through your body and notice what's there.",
    goodFor: 'winding down, noticing tension, bedtime routines, and learning your early signs of stress.',
    steps: [
      'Lie on your back or sit comfortably, and let your eyes close.',
      "Take a few slow breaths and feel the weight of your body where it's supported.",
      'Bring your attention to your feet. Warmth, coolness, pressure, tingling or nothing much: all are fine.',
      'Move slowly upward: ankles, legs, hips, belly, chest, hands, arms, shoulders, neck and face.',
      'Where you find tension, notice it. You can let it soften on a breath out, or simply let it be.',
      'Finish by feeling your whole body breathing for a few breaths.',
    ],
    returnCue: 3,
    variations: [
      { name: 'Quick scan, 3 minutes', builds: ['notice_early'], text: 'feet, belly, shoulders, face.', minutes: 3 },
      { name: 'Bedtime scan', builds: ['settle'], dims: true, text: 'in bed, with no closing cue. The screen dims and the session simply ends.' },
      { name: 'Tension check', builds: ['notice_early'], text: 'only the places you usually hold tension, such as the jaw, shoulders, hands and stomach.' },
    ],
    deeper: [
      'Go slower. Notice finer detail, finger by finger.',
      "Notice sensations that aren't tension, such as warmth, contact and the air on your skin.",
      'Then scan without guidance.',
    ],
    ifNot: "If you fall asleep when you don't want to, sit up. Feeling nothing in some places is normal. If a sensation or memory becomes distressing, open your eyes, listen to the sounds around you, and stop if you need to.",
    notes: ['sleep'],
  },
  {
    id: 'listening', kind: 'guided', name: 'Listening', scene: 'sky',
    tag: 'Sitting, or outside · 3 to 15 minutes',
    ways: ['sitting', 'outside'], minutes: [3, 5, 10, 15], defaultMinutes: 5,
    builds: ['come_back', 'stay_with'],
    inApp: 'Let sounds come to you: near and far, starting and stopping.',
    goodFor: 'anyone who finds watching the breath uncomfortable, noisy places, and feeling present.',
    steps: [
      'Sit or stand comfortably. Close your eyes if you like.',
      'Notice the nearest sound you can hear, then the farthest.',
      'Let sounds arrive without searching for them. Notice when each one starts, changes and stops.',
      'When you catch yourself labeling or judging a sound ("annoying car"), let the label go and hear the sound itself.',
      'When your mind drifts, come back to whatever you can hear now.',
    ],
    returnCue: 4,
    variations: [
      { name: 'Outdoors', builds: ['stay_with'], text: 'birds, wind, traffic, voices.' },
      { name: 'One piece of music', builds: ['stay_with'], text: 'listen to a whole track, start to finish, doing nothing else.' },
      { name: 'Sound and silence', builds: ['come_back'], text: 'notice the quiet between sounds.' },
    ],
    deeper: [
      'Widen your attention to everything at once: sounds, body sensations and thoughts, coming and going. This open awareness is the widest form of the practice.',
    ],
    ifNot: 'Any sound works, loud or quiet. If music pulls you into daydreams, choose something without words.',
    notes: ['wander'],
  },
  {
    id: 'composure', kind: 'guided', name: 'Composure Rehearsal', scene: 'peak',
    tag: "Sitting · 5 to 10 minutes · Forge's Inner Vision, applied to real life",
    ways: ['sitting'], minutes: [2, 5, 10], defaultMinutes: 5,
    builds: ['pause', 'notice_early'],
    inApp: 'Rehearse a hard moment calmly, including how you recover if it goes wrong.',
    goodFor: 'preparing for a difficult conversation, a presentation, a competition or an appointment you dread.',
    steps: [
      "Choose one specific situation that's coming up.",
      'Settle with a few slow breaths.',
      "Picture it in detail: where you are, who's there, what you can hear.",
      'Rehearse the response you want: your first words, your posture, your breathing.',
      'Run it again with a setback. It goes badly, and you rehearse recovering: a breath, a pause, a steady reply.',
      'Finish by picturing the moment just after, having handled it as well as you could.',
    ],
    returnCue: null,
    variations: [
      { name: 'Two-minute version', builds: ['pause'], text: 'just before you walk in.', minutes: 2 },
      { name: 'Looking back', builds: ['pause'], text: 'replay a moment that went badly and rehearse a better response for next time, without criticizing yourself.' },
      { name: 'Training and sport', builds: ['settle'], text: 'rehearse the hardest rep, the final stretch or the pressure point.' },
    ],
    deeper: [
      'Include the physical feelings of stress in the scene, and rehearse breathing through them.',
      'Rehearse in the real place when you can.',
    ],
    ifNot: 'If rehearsal turns into worrying, stop and take three settling breaths. Keep scenes realistic, setbacks included.',
    notes: ['rehearsing'],
  },
  {
    id: 'moving_stillness', kind: 'guided', name: 'Moving Stillness', scene: 'bamboo',
    tag: "Moving · 5 to 20 minutes · Forge's existing practice",
    ways: ['moving'], minutes: [3, 5, 10, 15, 20], defaultMinutes: 5,
    builds: ['settle', 'notice_early'],
    inApp: 'Slow, deliberate stretching with your full attention on breath and body.',
    goodFor: 'restless days, stiff bodies, and anyone who dislikes sitting still.',
    steps: [
      'Start the timer, then put your phone face down and out of reach.',
      'Choose four to six gentle movements: neck rolls, shoulder circles, a forward fold, hip openers, cat and cow.',
      'Move slowly. Breathe out as you ease into each position, and stay for a few slow breaths.',
      'Keep your attention on what you feel: the stretch, warmth, tension letting go, the breath.',
      'When your mind drifts, bring it back to the part of your body that\'s moving.',
      'Never push into pain.',
    ],
    deviceFree: true,
    returnCue: 4,
    variations: [
      { name: 'At your desk, 3 minutes', builds: ['slow_down'], text: 'seated stretches for the neck, shoulders, back and wrists.', minutes: 3 },
      { name: 'Morning flow', builds: ['notice_early'], text: 'a little brisker, to wake up.' },
      { name: 'Evening wind-down', builds: ['slow_down'], text: 'slower, with longer holds.' },
      { name: 'Slow flowing movement', builds: ['stay_with'], text: 'in the style of tai chi.' },
    ],
    deeper: [
      'Move more slowly than seems necessary.',
      'Notice the exact moment a stretch begins.',
      'Let each movement follow a breath.',
    ],
    ifNot: "If you're bored, change the sequence. If you want more intensity, that's training, which is welcome but a different thing. Keep this practice gentle.",
    care: 'Stay within a comfortable range. After an injury, or with a joint or back condition, ask a clinician which movements suit you.',
    notes: [],
  },
  {
    id: 'walking', kind: 'guided', name: 'Walking with Attention', scene: 'sky',
    tag: "Moving or outside · 5 to 30 minutes · includes Forge's Open Sky",
    ways: ['moving', 'outside'], minutes: [5, 10, 15, 20, 30], defaultMinutes: 10,
    builds: ['come_back', 'stay_with'],
    inApp: 'Walk a little slower than usual and pay attention to walking.',
    goodFor: "people who can't sit still, getting outside, and turning a walk you already take into practice.",
    steps: [
      'Choose a route: a hallway, a garden, a quiet street or a park. Put your phone away or on Do Not Disturb.',
      'Walk a little slower than normal.',
      'Feel each step: heel, sole, toes, the shift of weight.',
      'Widen to what\'s around you: air, light, colors, sounds.',
      'When you drift into thought, come back to the feeling of your feet.',
      'Before you finish, stand still for three breaths and notice how you feel.',
    ],
    deviceFree: true,
    returnCue: 4,
    variations: [
      { name: 'Indoors', builds: ['come_back'], text: 'walk 10 to 15 steps, turn slowly, and walk back.' },
      { name: 'Open Sky', builds: ['stay_with'], text: 'outdoors, find five things you can see, four you can hear and three you can feel.' },
      { name: 'On your commute', builds: ['on_your_own'], text: 'one stretch of a walk you already make.' },
    ],
    deeper: [
      'Try very slow steps, one breath per step.',
      'Walk with no destination.',
      'Notice the moment of turning around.',
    ],
    ifNot: 'If walking slowly in public feels awkward, walk at your normal pace with your attention on your feet and surroundings. In bad weather, indoors counts.',
    care: 'Keep your eyes open and stay aware of traffic.',
    notes: ['outside'],
  },
  {
    id: 'prayerful_stillness', kind: 'guided', name: 'Prayerful Stillness', scene: 'lantern',
    tag: 'Sitting · 5 to 20 minutes',
    ways: ['prayer'], minutes: [5, 10, 15, 20], defaultMinutes: 5, faithOnly: true,
    builds: ['settle', 'stay_with'],
    inApp: 'Rest in silence with a word or a short verse from your faith.',
    goodFor: 'people who want stillness to be part of their prayer life.',
    steps: [
      'Sit comfortably and quiet your body with a few slow breaths.',
      'Choose a short word or phrase that is meaningful to you, or a single verse, such as "Be still, and know that I am God" (Psalm 46:10, ASV).',
      'Say it quietly once, then rest in silence.',
      'When your mind wanders, return gently to your word.',
      'Close with a short prayer of your own, or a moment of thanks.',
    ],
    returnCue: 3,
    variations: [
      { name: 'Slow reading', builds: ['stay_with'], text: 'read a short passage slowly, twice. Sit with the word or phrase that stands out, then close in prayer.' },
      { name: 'Breath prayer', builds: ['settle'], text: 'a short phrase, half on the breath in and half on the breath out.' },
      { name: 'Thanks in silence', builds: ['stay_with'], text: 'sit quietly with one thing you\'re grateful for.' },
    ],
    deeper: ['Longer silences between returns to your word, and fewer words over time.'],
    ifNot: null,
    notes: [],
  },
];


// ── First sessions ──────────────────────────────────────────────────────────
// Each way's first session. Phases start at `at` seconds; an `orb` paces the
// breath (seconds in, seconds out).

const FIRST_SESSIONS = [
  {
    id: 'first_breath', name: 'First Breath', way: 'sitting', practiceId: 'breath_focus', minutes: 6, scene: 'lake',
    intro: "Find a comfortable seat. Eyes open or closed. There's nothing to get right.",
    phases: [
      { at: 0, label: 'Settle', text: 'Breathe in through your nose, then a little more, then a long, slow breath out.', sub: 'Three times.' },
      { at: 60, label: 'Slow down', text: 'In for four. Out for six.', orb: { in: 4, out: 6 } },
      { at: 180, label: 'Rest', text: "Let your breathing be natural and rest your attention on it. Your mind will wander. When you notice, come back. That's the practice." },
    ],
  },
  {
    id: 'first_stretch', name: 'First Stretch', way: 'moving', practiceId: 'moving_stillness', minutes: 6, scene: 'bamboo',
    intro: 'Stand or sit tall.',
    phases: [
      { at: 0, label: 'Shoulders', text: 'Roll your shoulders slowly, breathing out as they drop.' },
      { at: 120, label: 'Neck', text: 'Let your head tip gently to one side, then the other.' },
      { at: 240, label: 'Fold', text: 'Fold forward as far as is comfortable. With each movement, feel it rather than rush it.' },
    ],
  },
  {
    id: 'first_walk', name: 'First Walk', way: 'outside', practiceId: 'walking', minutes: 10, scene: 'sky',
    deviceFree: true,
    intro: 'Put your phone away. Walk a little slower than usual. Feel your feet, then notice the air, light and sounds around you. When you drift into thinking, come back to your feet. At the end, stand still for three breaths.',
    phases: [
      { at: 0, label: 'Walk', text: 'Walk a little slower than usual. Feel your feet, then notice the air, light and sounds around you.' },
      { at: 540, label: 'Stand still', text: 'At the end, stand still for three breaths.' },
    ],
  },
  {
    id: 'first_stillness', name: 'First Stillness', way: 'prayer', practiceId: 'prayerful_stillness', minutes: 6, scene: 'lantern',
    intro: 'Sit comfortably and quiet your body with a few slow breaths.',
    phases: [
      { at: 0, label: 'Settle', text: 'Sit comfortably and quiet your body with a few slow breaths.' },
      { at: 60, label: 'Your word', text: 'Choose a short word or phrase that is meaningful to you, or a single verse, such as "Be still, and know that I am God" (Psalm 46:10, ASV). Say it quietly once, then rest in silence.' },
      { at: 150, label: 'Rest', text: 'When your mind wanders, return gently to your word.' },
      { at: 300, label: 'Close', text: 'Close with a short prayer of your own, or a moment of thanks.' },
    ],
  },
];


// ── Everyday tools ──────────────────────────────────────────────────────────
// Used in real moments, not sessions. Someone can use only these and still
// follow the whole Path.

const TOOLS = [
  {
    id: 'settling_breath', name: 'Settling Breath', icon: '🌬️', time: '15 s to 1 min',
    when: 'keyed up, after a shock, before sleep',
    how: 'Two breaths in through the nose, a full one and then a short top-up, then one long, slow breath out through the mouth. Repeat two to five times.',
    kind: 'sigh', builds: ['settle'], note: 'settling_breath',
  },
  {
    id: 'slow_breathing', name: 'Slow Breathing', icon: '🫁', time: '1 to 5 min',
    when: 'before a meeting, a lift, an exam or a hard call',
    how: 'Breathe in for about four and out for about six. Optional box pattern before pressure: in 4, hold 4, out 4, hold 4. The holds are optional.',
    kind: 'pace', builds: ['settle'], note: 'slow_breathing',
  },
  {
    id: 'pause', name: 'Pause', icon: '⏸️', time: '10 s',
    when: 'before replying to something tense, or when rushed',
    how: "Notice what's happening in your body and mood. Take one slow breath. Then choose your next word or action.",
    kind: 'steps', builds: ['pause'], lastStep: 'Chosen',
    steps: ["Notice what's happening in your body and mood.", 'Take one slow breath.', 'Then choose your next word or action.'],
  },
  {
    id: 'name_it', name: 'Name It', icon: '🏷️', time: '10 s',
    when: 'a strong feeling is rising',
    how: 'Quietly name it: "this is frustration", "anxious", "hurt". If you like, notice where you feel it in your body.',
    kind: 'name', builds: ['name_feeling'], note: 'naming',
    pickLabel: 'Name what you feel',
    picked: '"This is {word}." If you like, notice where you feel it in your body.',
    pickHint: 'Or name it in your own words, quietly.',
    words: ['frustration', 'anxious', 'hurt', 'angry', 'sad', 'restless', 'tired', 'overwhelmed', 'nervous', 'calm'],
  },
  {
    id: 'check_in', name: 'Check-in', icon: '🧭', time: '30 s',
    when: 'transitions, mid-afternoon, when irritable',
    how: "Ask: How's my breathing? Where am I holding tension? Am I rushing? Make one adjustment: slow down, loosen up or take a break.",
    kind: 'checkin', builds: ['notice_early', 'slow_down'],
    questions: ["How's my breathing?", 'Where am I holding tension?', 'Am I rushing?'],
    adjustments: ['Slow down', 'Loosen up', 'Take a break'],
  },
  {
    id: 'one_thing', name: 'One Thing, Fully', icon: '☕', time: 'as long as the routine',
    when: 'anything you do every day',
    how: 'Pick one routine, such as coffee, a shower, the dishes or a commute. Do it with your attention on your senses, and return when you drift.',
    kind: 'routine', builds: ['stay_with'],
    pickLabel: 'A routine',
    picked: 'Next time: {word}, with your attention on your senses. When you drift, return.',
    routines: ['coffee', 'a shower', 'the dishes', 'a commute'],
  },
];


const TOOL_CARE = 'If any breathing pattern makes you light-headed, stop and breathe normally. With a heart or lung condition, or during pregnancy, keep breathing gentle and skip breath holds unless a clinician advises otherwise.';


// ── Abilities ───────────────────────────────────────────────────────────────
// What actually changes in someone's life. The person recognizes each one for
// themselves; none depends on a count of sessions, minutes or techniques.

const ABILITIES = [
  {
    id: 'find_practice', name: 'Find a practice you like', stage: 'discover',
    daily: 'You have a way of practicing you look forward to, or come back to willingly.',
    knowWhen: "You return without a reminder, and you'd miss it if you stopped.",
    tryThis: 'Try two ways this week, such as sitting and walking. Which would you choose again?',
  },
  {
    id: 'settle', name: 'Settle on purpose', stage: 'discover',
    daily: 'You can calm your body down when you decide to, including after something stressful.',
    knowWhen: 'Slow breaths often change how you feel, and you reach for them on your own.',
    tryThis: "Next time you're keyed up, take three settling breaths and notice what, if anything, changes.",
  },
  {
    id: 'come_back', name: 'Come back', stage: 'establish',
    daily: 'When your attention drifts, you can bring it back without a fight.',
    knowWhen: 'In practice you return without scolding yourself. At work you catch the drift to your phone and return.',
    tryThis: 'During one task today, notice each drift and come back.',
  },
  {
    id: 'notice_early', name: 'Notice early', stage: 'establish',
    daily: 'You catch stress or strong feelings while they\'re still small.',
    knowWhen: 'You notice tight shoulders, a clenched jaw or rushing before they take over.',
    tryThis: 'Do three check-ins today. What did your body tell you before your thoughts did?',
  },
  {
    id: 'slow_down', name: 'Know when to slow down', stage: 'establish',
    daily: 'You recognize when you need rest, a break or a gentler pace, and you act on it.',
    knowWhen: "You take a break before you're exhausted, or choose a gentle practice on a tired day without guilt.",
    tryThis: 'When you feel rushed today, slow one thing down on purpose: your walk, your typing or your speech.',
  },
  {
    id: 'pause', name: 'Pause before responding', stage: 'deepen',
    daily: 'In a charged moment, you take a breath and choose your response.',
    knowWhen: 'You notice a gap between what happened and what you did, and you use it.',
    tryThis: 'Use Pause before replying to one tense message this week.',
  },
  {
    id: 'name_feeling', name: 'Name what you feel', stage: 'deepen',
    daily: 'You can recognize and name emotions as they happen.',
    knowWhen: 'Naming comes more easily, and the feeling often loosens a little.',
    tryThis: 'When a strong feeling arrives today, name it silently and notice what happens next.',
  },
  {
    id: 'stay_with', name: 'Stay with what matters', stage: 'deepen',
    daily: 'You can keep your attention on one thing when it matters: a conversation, a task, a moment.',
    knowWhen: 'You really listened, or finished a focused stretch without drifting far.',
    tryThis: "In one conversation today, keep your attention on the other person's words.",
  },
  {
    id: 'choose_help', name: 'Choose what helps', stage: 'embrace',
    daily: 'You can tell what today needs: your usual practice, a shorter one, something different, or rest.',
    knowWhen: 'You adjust without needing a suggestion.',
    tryThis: 'Before your next practice, ask "What does today need?" and decide.',
  },
  {
    id: 'on_your_own', name: 'Practice on your own', stage: 'embrace',
    daily: 'You keep practicing because you value it, and you adjust it as life changes.',
    knowWhen: "Forge's guidance feels optional, and you've practiced without opening the app.",
    tryThis: 'Practice once this week without the app.',
  },
];


// ── Understanding ───────────────────────────────────────────────────────────
// The text under each title is the in-app copy, shown with how strong the
// evidence is and the full sources. Every claim was checked against its
// sources in December 2026 (see `sourcesVerified`); a note marked
// `research: false` makes no research claim.

const NOTES = [
  {
    id: 'wander', title: "Your mind will wander, and that's the practice",
    body: "Minds wander constantly. In one large study that checked in with people through their phones, their minds were wandering in nearly half of the moments sampled. Meditation doesn't stop this. It trains the moment you notice and come back. Researchers describe focused practice as a repeating cycle: drifting, noticing, returning, staying. Each return is a repetition of the skill.",
    evidence: 'moderate for how common wandering is; the cycle is a descriptive model.',
    sources: [
      'Killingsworth, M. A., & Gilbert, D. T. (2010). A wandering mind is an unhappy mind. Science, 330(6006), 932.',
      'Hasenkamp, W., Wilson-Mendenhall, C. D., Duncan, E., & Barsalou, L. W. (2012). Mind wandering and attention during focused meditation: a fine-grained temporal analysis of fluctuating cognitive states. NeuroImage, 59(1), 750–760.',
    ],
  },
  {
    id: 'slow_breathing', title: 'Why slow breathing can feel calming',
    body: 'Your heart rate rises a little as you breathe in and eases as you breathe out. Slow breathing with longer breaths out leans into that easing. Studies of slow breathing, often around six breaths a minute, link it with higher heart rate variability, and with people reporting that they feel more relaxed. Most of these studies are small and short, and people respond differently.',
    evidence: 'moderate for heart rate variability, from a meta-analysis of many studies; limited for feeling more relaxed, from small studies.',
    sources: [
      'Zaccaro, A., et al. (2018). How breath-control can change your life: a systematic review on psycho-physiological correlates of slow breathing. Frontiers in Human Neuroscience, 12, 353.',
      'Laborde, S., Allen, M. S., Borges, U., et al. (2022). Effects of voluntary slow breathing on heart rate and heart rate variability: a systematic review and a meta-analysis. Neuroscience & Biobehavioral Reviews, 138, 104711.',
    ],
  },
  {
    id: 'settling_breath', title: 'The settling breath',
    body: "The settling breath, sometimes called a cyclic sigh, is a double breath in followed by a long breath out. In a month-long randomized study, five minutes a day of it was linked to a larger lift in positive mood than mindfulness meditation, and to a larger drop in breathing rate. That's one study with a modest effect, so treat it as a promising tool, not a proven treatment.",
    evidence: 'limited, one randomized trial.',
    sources: [
      'Balban, M. Y., et al. (2023). Brief structured respiration practices enhance mood and reduce physiological arousal. Cell Reports Medicine, 4(1), 100895.',
    ],
  },
  {
    id: 'research', title: "What meditation research does and doesn't show",
    body: "A large review of meditation programs found small-to-moderate improvements in anxiety, depression and pain for some people. It found no evidence that meditation works better than other active approaches, such as exercise or therapy, and the evidence for effects on stress, attention and sleep was weaker. Meditation isn't a cure, and it isn't for everyone. It's a skill that many people find useful.",
    evidence: 'moderate, from a meta-analysis of 47 randomized trials.',
    sources: [
      'Goyal, M., et al. (2014). Meditation programs for psychological stress and well-being: a systematic review and meta-analysis. JAMA Internal Medicine, 174(3), 357–368.',
    ],
  },
  {
    id: 'naming', title: 'Naming feelings',
    body: "Putting a feeling into words, even one word, appears to take some of the edge off it. In lab studies, naming emotions reduced activity in brain areas involved in emotional reactions, and people reported feeling less distressed. The effects are usually modest, and naming doesn't make a feeling go away. It gives you a moment of choice.",
    evidence: 'moderate, from laboratory studies; some later studies are mixed.',
    sources: [
      'Lieberman, M. D., et al. (2007). Putting feelings into words: affect labeling disrupts amygdala activity in response to affective stimuli. Psychological Science, 18(5), 421–428.',
      'Torre, J. B., & Lieberman, M. D. (2018). Putting feelings into words: affect labeling as implicit emotion regulation. Emotion Review, 10(2), 116–124.',
    ],
  },
  {
    id: 'calm_feeling', title: "Calm isn't the absence of feeling", research: false,
    body: "Calm doesn't mean feeling nothing, or always feeling peaceful. It means having enough steadiness to notice what you feel and choose what to do. A calm person can still be angry, sad or nervous. They're less likely to be carried away by it.",
    evidence: "none needed. This describes what the Path aims for; it isn't a research claim.",
    sources: [],
  },
  {
    id: 'short_regular', title: 'Short and regular',
    body: "There's no agreed ideal amount of practice. Studies use anything from a few minutes a day to long courses. In one study of new daily habits, it took about two months on average for a habit to feel automatic, with a very wide range, and missing a single day didn't undo the progress. A practice you enjoy and keep is worth more than an ideal one you drop.",
    evidence: 'moderate for habit formation, from one study of 96 people; the ideal amount of practice is unsettled.',
    sources: [
      'Lally, P., van Jaarsveld, C. H. M., Potts, H. W. W., & Wardle, J. (2010). How are habits formed: modelling habit formation in the real world. European Journal of Social Psychology, 40(6), 998–1009.',
    ],
  },
  {
    id: 'sleep', title: 'Winding down and sleep',
    body: 'A body scan or slow breathing can be a gentle part of winding down. Reviews of randomized trials suggest mindfulness practice can improve self-reported sleep quality for some people, though the evidence is moderate at best. If sleep problems last for months, the treatment with the strongest evidence is cognitive behavioral therapy for insomnia (CBT-I), and a doctor can point you to it.',
    evidence: 'moderate for mindfulness and sleep quality; CBT-I is the recommended first treatment for chronic insomnia.',
    sources: [
      'Rusch, H. L., et al. (2019). The effect of mindfulness meditation on sleep quality: a systematic review and meta-analysis of randomized controlled trials. Annals of the New York Academy of Sciences, 1445(1), 5–16.',
      'Qaseem, A., et al. (2016). Management of chronic insomnia disorder in adults: a clinical practice guideline from the American College of Physicians. Annals of Internal Medicine, 165(2), 125–133.',
    ],
  },
  {
    id: 'outside', title: 'Time outside',
    body: "Many people find time outdoors restful. In a large survey in England, people who spent about two hours a week in nature were more likely to report good health and wellbeing. That's an association, not proof that nature caused it. One theory holds that natural settings rest the effortful attention we use all day.",
    evidence: 'an association from survey data of about 20,000 people; attention restoration is a theory.',
    sources: [
      'White, M. P., et al. (2019). Spending at least 120 minutes a week in nature is associated with good health and wellbeing. Scientific Reports, 9, 7730.',
      'Kaplan, S. (1995). The restorative benefits of nature: toward an integrative framework. Journal of Environmental Psychology, 15(3), 169–182.',
    ],
  },
  {
    id: 'rehearsing', title: 'Rehearsing hard moments',
    body: 'Mentally rehearsing a task can improve how you perform it, especially when the task involves thinking and decisions, though real practice helps more. Rehearsing a calm response is different from worrying: rehearsal has a plan and an ending, while worry goes in circles. If rehearsal turns into worry, stop and come back to your breath.',
    evidence: 'moderate for mental practice and performance, from meta-analyses; using it for composure is an application of that research.',
    sources: [
      'Driskell, J. E., Copper, C., & Moran, A. (1994). Does mental practice enhance performance? Journal of Applied Psychology, 79(4), 481–492.',
      'Feltz, D. L., & Landers, D. M. (1983). The effects of mental practice on motor skill learning and performance: a meta-analysis. Journal of Sport Psychology, 5(1), 25–57.',
    ],
  },
  {
    id: 'not_good', title: "When practice doesn't feel good",
    body: "Sometimes practice brings up restlessness, sadness or anxiety. A large review of meditation studies found that a minority of people reported unpleasant experiences, most often anxiety or low mood. It's fine to stop, open your eyes, shorten the session or switch to moving. If difficult feelings stay with you, talk to someone you trust or a professional.",
    evidence: 'moderate, from a systematic review of 83 studies.',
    sources: [
      'Farias, M., et al. (2020). Adverse events in meditation practices and meditation-based therapies: a systematic review. Acta Psychiatrica Scandinavica, 142(5), 374–393.',
    ],
  },
];


// ── Make it yours ───────────────────────────────────────────────────────────

const REASONS = [
  { id: 'sleep', label: 'Sleep' },
  { id: 'work', label: 'Work' },
  { id: 'family', label: 'Family' },
  { id: 'hard_conversations', label: 'Hard conversations' },
  { id: 'training', label: 'Training' },
  { id: 'just_me', label: 'Just for me' },
  { id: 'faith', label: 'Faith and prayer', faithOnly: true },
];


// ── Field practices (data for a later phase) ────────────────────────────────

const FIELD_PRACTICES = [
  { id: 'before_reply', name: 'Before you reply', week: 'Use Pause before answering a tense message or comment.', reasons: ['work', 'family', 'hard_conversations'], builds: ['pause'] },
  { id: 'doorway', name: 'Doorway breath', week: 'Take one settling breath before you walk in the door at home or into a meeting.', reasons: ['family', 'work'], builds: ['settle'] },
  { id: 'waiting', name: 'Waiting, phone away', week: 'In queues, at red lights or during loading screens, breathe or look around instead of reaching for the phone.', reasons: ['just_me'], builds: ['come_back'] },
  { id: 'one_task', name: 'One task, one stretch', week: 'Work on one task for 20 minutes with the phone in another room. When you drift, return.', reasons: ['work'], builds: ['stay_with'] },
  { id: 'full_listening', name: 'Full listening', week: "In one conversation a day, keep your attention on the other person's words.", reasons: ['family'], builds: ['stay_with'] },
  { id: 'name_moment', name: 'Name it in the moment', week: 'When a strong feeling arrives, name it silently.', reasons: ['hard_conversations', 'family'], builds: ['name_feeling'] },
  { id: 'three_checkins', name: 'Three check-ins', week: 'Morning, mid-afternoon and evening: breathing, tension and pace, then one adjustment.', reasons: ['any'], builds: ['notice_early', 'slow_down'] },
  { id: 'before_pressure', name: 'Before pressure', week: 'Two minutes of slow breathing before a presentation, a game or a heavy lift.', reasons: ['training', 'work'], builds: ['settle'] },
  { id: 'wind_down', name: 'Wind-down', week: 'A body scan or slow breathing in bed, with the phone out of reach.', reasons: ['sleep'], builds: ['slow_down'] },
  { id: 'after_storm', name: 'After the storm', week: 'After a stressful moment, two minutes of settling breaths or a short walk before the next thing.', reasons: ['any'], builds: ['settle'] },
  { id: 'savor', name: 'Savor one thing', week: 'The first sips of coffee or the first bites of a meal, with full attention.', reasons: ['just_me'], builds: ['find_practice'] },
];


// ── After a practice ────────────────────────────────────────────────────────
// "How was that?" — optional, every few sessions, never twice in a row. An
// offer is shown only when Forge may suggest something (at most weekly, never
// with Keep it simple on); `firstActions` apply after a first session.

const FEELINGS = [
  { id: 'calmer', label: 'Calmer', reply: 'Good to notice. A few slow breaths out can bring you back toward that, wherever you are.' },
  {
    id: 'same', label: 'About the same', reply: 'Common, especially early on. The skill is noticing, not feeling a particular way.',
    offerText: 'Keep going, or try another way to practice.',
    actions: [{ label: 'Try another way to practice', to: 'ways' }],
  },
  {
    id: 'restless', label: 'Restless', reply: "Sitting still isn't for everyone, or for every day.",
    offerText: 'Moving Stillness or Walking with Attention might suit you better.',
    actions: [
      { label: 'Try moving · 6 min', to: 'way:moving', unlessWay: 'moving' },
      { label: 'Walking with Attention', to: 'practice:walking', onlyWay: 'moving' },
    ],
  },
  {
    id: 'sleepy', label: 'Sleepy', reply: "That happens, especially when you're tired.",
    offerText: 'Eyes open, sitting upright, an earlier time. Or take it as a sign to rest.',
  },
  {
    id: 'bored', label: 'Bored', reply: 'Boredom is worth noticing too.',
    offerText: 'One variation or refinement of the same practice, or another way to practice.',
    actions: [{ label: 'See variations', to: 'variations' }, { label: 'Another way to practice', to: 'ways' }],
  },
  {
    id: 'uncomfortable', label: 'Uncomfortable', reply: 'Thanks for saying so. You can stop any time.',
    offerText: 'A shorter session, eyes open, sounds instead of breath, or movement.',
    firstActions: [{ label: 'Try outside · 10 min', to: 'way:outside' }, { label: 'Just the everyday tools', to: 'tools' }],
    actions: [{ label: 'Listening', to: 'practice:listening' }, { label: 'Another way to practice', to: 'ways' }],
    note: 'not_good',
  },
];

/** The reasons Forge may ask about an ability: what was just done, mapped to the ability it builds. */
const TRIGGERS = {
  'tool:pause': 'pause',
  'tool:name_it': 'name_feeling',
  'tool:check_in': 'notice_early',
  'tool:settling_breath': 'settle',
  'tool:slow_breathing': 'settle',
  'tool:one_thing': 'stay_with',
  'feeling:calmer': 'settle',
  'session:liked': 'find_practice',
  'session:offApp': 'on_your_own',
  moment: 'notice_early',
};

// ── Safety and honesty ──────────────────────────────────────────────────────

const SAFETY = {
  practice: 'Calm Mind is a practice, not treatment.',
  support: 'Practice alongside professional support if you live with an anxiety disorder, panic attacks, depression, trauma or PTSD, dissociation or psychosis. Start with short sessions, eyes open, and an outward focus such as sounds or walking.',
  stop: 'Stop if you feel dizzy, panicky, detached or unreal, or if distressing memories come up, or if your mood keeps dropping. Open your eyes, feel your feet, notice the sounds around you, and talk to someone if it stays with you.',
  specificTitle: 'Breathing and movement',
  specific: [
    'Light-headed means back to normal breathing.',
    'Breath holds are always optional.',
    'With a heart or lung condition, or during pregnancy, keep breathing gentle and skip the holds unless a clinician advises otherwise.',
    'Stretching never goes into pain.',
  ],
};

export default {
  ...CALM_MIND,
  area: 'mind',
  accent: '#6FD3BE',
  accentStrong: '#3FB79F',
  scene: 'lake',
  // How the Path is drawn: its abilities are stars in a night sky.
  look: 'stars',
  completionWord: 'quiet',
  time: 'A few short sessions a week',
  contentStatus: 'approved',
  sourcesVerified: true,
  available: true,
  reasonsWord: 'calm',
  ways: WAYS,
  practices: PRACTICES,
  firstSessions: FIRST_SESSIONS,
  tools: TOOLS,
  toolCare: TOOL_CARE,
  abilities: ABILITIES,
  triggers: TRIGGERS,
  notes: NOTES,
  feelings: FEELINGS,
  reasons: REASONS,
  rhythm: {
    question: 'How often feels sustainable?',
    hint: 'Three a week is plenty to build on.',
    options: [{ id: '2', label: '2' }, { id: '3', label: '3' }, { id: '4', label: '4' }, { id: 'most', label: 'Most days' }],
  },
  plan: {
    anchors: ['morning coffee', 'lunch', 'getting home', 'brushing my teeth at night'],
    places: ['at the kitchen table', 'at my desk', 'in the bedroom', 'in the park'],
    minutes: [2, 5, 10, 15, 20],
  },
  safety: SAFETY,
  fieldPractices: FIELD_PRACTICES,
};
