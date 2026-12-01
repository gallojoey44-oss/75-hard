/**
 * Cultivate a Calm Mind — the Path's content.
 *
 * Everything a person reads in this Path comes from here, worded exactly as
 * approved in "Cultivate a Calm Mind: Path Content" (December 2026). The
 * components only arrange it. Seven rules shaped every line:
 *
 *   Enjoyment first · Choice, never a schedule · One technique can be enough ·
 *   Skills for real life · Honest claims · Independence · Safe and kind.
 *
 * Nothing here unlocks after a number of weeks, sessions or minutes, and
 * nothing here earns or costs XP. This module imports nothing, so it cannot
 * reach the XP engine even by accident.
 *
 * SOURCES. The research notes' references were cited from memory: PubMed and
 * doi.org were unreachable when the content was written. Each claim must be
 * checked against its abstract before this Path ships to production, and the
 * figures in the notes are approximate until then. `SOURCES_VERIFIED` records
 * that state so a release check can refuse to ship it.
 */

export const CALM_MIND_ID = 'calm_mind';
export const SOURCES_VERIFIED = false;

// ── The Path page ───────────────────────────────────────────────────────────

export const CALM_MIND = {
  id: CALM_MIND_ID,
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

export const WAYS = [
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
// Every session offers three guidance levels: Full (a cue every minute or so),
// Light (cues at the start, middle and end) and Bells only.

export const GUIDANCE = [
  { id: 'full', name: 'Full', hint: 'a cue every minute or so' },
  { id: 'light', name: 'Light', hint: 'cues at the start, middle and end' },
  { id: 'bells', name: 'Bells only', hint: 'a bell to start and finish' },
];

export const PRACTICES = [
  {
    id: 'breath_focus', name: 'Breath Focus', scene: 'lake',
    tag: 'Sitting · 3 to 20 minutes · the core practice',
    ways: ['sitting'], minutes: [3, 5, 10, 15, 20], defaultMinutes: 5,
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
      { name: 'Counting', text: 'count each breath out from one to ten, then start again. If you lose count, start at one.' },
      { name: 'Longer breath out', text: 'for the first few minutes, breathe in for about four and out for about six.' },
      { name: 'Eyes open', text: 'a soft gaze at the floor. This helps if closing your eyes feels uneasy or sleepy.' },
      { name: 'Noting', text: 'when you drift, give it a quiet one-word label, such as "thinking", "planning" or "hearing", then return.' },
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
    id: 'body_scan', name: 'Body Scan', scene: 'pool',
    tag: 'Sitting or lying down · 5 to 20 minutes',
    ways: ['sitting'], minutes: [5, 10, 15, 20], defaultMinutes: 10,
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
      { name: 'Quick scan, 3 minutes', text: 'feet, belly, shoulders, face.', minutes: 3 },
      { name: 'Bedtime scan', text: 'in bed, with no closing cue. The screen dims and the session simply ends.' },
      { name: 'Tension check', text: 'only the places you usually hold tension, such as the jaw, shoulders, hands and stomach.' },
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
    id: 'listening', name: 'Listening', scene: 'sky',
    tag: 'Sitting, or outside · 3 to 15 minutes',
    ways: ['sitting', 'outside'], minutes: [3, 5, 10, 15], defaultMinutes: 5,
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
      { name: 'Outdoors', text: 'birds, wind, traffic, voices.' },
      { name: 'One piece of music', text: 'listen to a whole track, start to finish, doing nothing else.' },
      { name: 'Sound and silence', text: 'notice the quiet between sounds.' },
    ],
    deeper: [
      'Widen your attention to everything at once: sounds, body sensations and thoughts, coming and going. This open awareness is the widest form of the practice.',
    ],
    ifNot: 'Any sound works, loud or quiet. If music pulls you into daydreams, choose something without words.',
    notes: ['wander'],
  },
  {
    id: 'composure', name: 'Composure Rehearsal', scene: 'peak',
    tag: "Sitting · 5 to 10 minutes · Forge's Inner Vision, applied to real life",
    ways: ['sitting'], minutes: [2, 5, 10], defaultMinutes: 5,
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
      { name: 'Two-minute version', text: 'just before you walk in.', minutes: 2 },
      { name: 'Looking back', text: 'replay a moment that went badly and rehearse a better response for next time, without criticizing yourself.' },
      { name: 'Training and sport', text: 'rehearse the hardest rep, the final stretch or the pressure point.' },
    ],
    deeper: [
      'Include the physical feelings of stress in the scene, and rehearse breathing through them.',
      'Rehearse in the real place when you can.',
    ],
    ifNot: 'If rehearsal turns into worrying, stop and take three settling breaths. Keep scenes realistic, setbacks included.',
    notes: ['rehearsing'],
  },
  {
    id: 'moving_stillness', name: 'Moving Stillness', scene: 'bamboo',
    tag: "Moving · 5 to 20 minutes · Forge's existing practice",
    ways: ['moving'], minutes: [3, 5, 10, 15, 20], defaultMinutes: 5,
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
      { name: 'At your desk, 3 minutes', text: 'seated stretches for the neck, shoulders, back and wrists.', minutes: 3 },
      { name: 'Morning flow', text: 'a little brisker, to wake up.' },
      { name: 'Evening wind-down', text: 'slower, with longer holds.' },
      { name: 'Slow flowing movement', text: 'in the style of tai chi.' },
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
    id: 'walking', name: 'Walking with Attention', scene: 'sky',
    tag: "Moving or outside · 5 to 30 minutes · includes Forge's Open Sky",
    ways: ['moving', 'outside'], minutes: [5, 10, 15, 20, 30], defaultMinutes: 10,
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
      { name: 'Indoors', text: 'walk 10 to 15 steps, turn slowly, and walk back.' },
      { name: 'Open Sky', text: 'outdoors, find five things you can see, four you can hear and three you can feel.' },
      { name: 'On your commute', text: 'one stretch of a walk you already make.' },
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
    id: 'prayerful_stillness', name: 'Prayerful Stillness', scene: 'lantern',
    tag: 'Sitting · 5 to 20 minutes',
    ways: ['prayer'], minutes: [5, 10, 15, 20], defaultMinutes: 5, faithOnly: true,
    inApp: 'Rest in silence with a word or a short verse from your faith.',
    goodFor: 'people who want stillness to be part of their prayer life.',
    steps: [
      'Sit comfortably and quiet your body with a few slow breaths.',
      'Choose a short word or phrase that is meaningful to you, or a single verse, such as "Be still, and know that I am God" (Psalm 46:10, KJV).',
      'Say it quietly once, then rest in silence.',
      'When your mind wanders, return gently to your word.',
      'Close with a short prayer of your own, or a moment of thanks.',
    ],
    returnCue: 3,
    variations: [
      { name: 'Slow reading', text: 'read a short passage slowly, twice. Sit with the word or phrase that stands out, then close in prayer.' },
      { name: 'Breath prayer', text: 'a short phrase, half on the breath in and half on the breath out.' },
      { name: 'Thanks in silence', text: 'sit quietly with one thing you\'re grateful for.' },
    ],
    deeper: ['Longer silences between returns to your word, and fewer words over time.'],
    ifNot: null,
    notes: [],
  },
];

/** The closing line every session ends on. */
export const SESSION_END = "Notice how you feel now. Whatever it is, that's fine.";

// ── First sessions ──────────────────────────────────────────────────────────
// Each way's first session. Phases start at `at` seconds; an `orb` paces the
// breath (seconds in, seconds out).

export const FIRST_SESSIONS = [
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
      { at: 60, label: 'Your word', text: 'Choose a short word or phrase that is meaningful to you, or a single verse, such as "Be still, and know that I am God" (Psalm 46:10, KJV). Say it quietly once, then rest in silence.' },
      { at: 150, label: 'Rest', text: 'When your mind wanders, return gently to your word.' },
      { at: 300, label: 'Close', text: 'Close with a short prayer of your own, or a moment of thanks.' },
    ],
  },
];

// ── Everyday tools ──────────────────────────────────────────────────────────
// Used in real moments, not sessions. Someone can use only these and still
// follow the whole Path.

export const TOOLS = [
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
    kind: 'steps', builds: ['pause'],
    steps: ["Notice what's happening in your body and mood.", 'Take one slow breath.', 'Then choose your next word or action.'],
  },
  {
    id: 'name_it', name: 'Name It', icon: '🏷️', time: '10 s',
    when: 'a strong feeling is rising',
    how: 'Quietly name it: "this is frustration", "anxious", "hurt". If you like, notice where you feel it in your body.',
    kind: 'name', builds: ['name_feeling'], note: 'naming',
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
    routines: ['coffee', 'a shower', 'the dishes', 'a commute'],
  },
];

export const TOOL_CARE = 'If any breathing pattern makes you light-headed, stop and breathe normally. With a heart or lung condition, or during pregnancy, keep breathing gentle and skip breath holds unless a clinician advises otherwise.';

// ── Abilities ───────────────────────────────────────────────────────────────
// What actually changes in someone's life. The person recognizes each one for
// themselves; none depends on a count of sessions, minutes or techniques, and
// no stage locks any of them.

export const ABILITIES = [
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

export const ABILITY_CHECK = {
  question: 'Has this changed for you?',
  yes: 'Yes, I can do this now',
  notYet: 'Not yet',
  footnote: 'Not yet is a fine answer. Nothing resets.',
};

// ── Stages ──────────────────────────────────────────────────────────────────
// Where someone is, read from what they recognize in themselves. Never from
// time, sessions or minutes, and never a gate.

export const STAGES = [
  { id: 'discover', name: 'Discover', line: 'Finding a way to practice that you enjoy.' },
  { id: 'establish', name: 'Establish', line: 'Making it part of ordinary days.' },
  { id: 'deepen', name: 'Deepen', line: 'Bringing it into the moments that matter.' },
  { id: 'embrace', name: 'Embrace', line: 'Your own practice, with Forge in the background.' },
];

// ── Understanding ───────────────────────────────────────────────────────────
// The text under each title is the in-app copy. `evidence` and `sources` are
// for review, and the sources are not yet verified (see SOURCES_VERIFIED).

export const NOTES = [
  {
    id: 'wander', title: "Your mind will wander, and that's the practice",
    body: "Minds wander constantly. In one large study that checked in with people through their phones, their minds were wandering in nearly half of the moments sampled. Meditation doesn't stop this. It trains the moment you notice and come back. Researchers describe focused practice as a repeating cycle: drifting, noticing, returning, staying. Each return is a repetition of the skill.",
    evidence: 'moderate for how common wandering is; the cycle is a descriptive model.',
    sources: ['Killingsworth and Gilbert, 2010', 'Hasenkamp and others, 2012'],
  },
  {
    id: 'slow_breathing', title: 'Why slow breathing can feel calming',
    body: 'Your heart rate rises a little as you breathe in and eases as you breathe out. Slow breathing with longer breaths out leans into that easing. Studies of breathing at around six breaths a minute link it with higher heart rate variability, and with people reporting that they feel more relaxed. Most of these studies are small and short, and people respond differently.',
    evidence: 'limited, from small studies.',
    sources: ['Zaccaro and others, 2018'],
  },
  {
    id: 'settling_breath', title: 'The settling breath',
    body: "The settling breath, sometimes called a cyclic sigh, is a double breath in followed by a long breath out. In a month-long randomized study, five minutes a day of it was linked to a larger lift in positive mood than mindfulness meditation, and to a slower resting breathing rate. That's one study with a modest effect, so treat it as a promising tool, not a proven treatment.",
    evidence: 'limited, one randomized trial.',
    sources: ['Balban and others, 2023'],
  },
  {
    id: 'research', title: "What meditation research does and doesn't show",
    body: "Large reviews of meditation programs find small-to-moderate improvements in anxiety, depression and pain for some people. They find no evidence that meditation works better than other active approaches, such as exercise or therapy. Evidence for effects on stress, attention and sleep is weaker. Meditation isn't a cure, and it isn't for everyone. It's a skill that many people find useful.",
    evidence: 'moderate, from a meta-analysis of randomized trials.',
    sources: ['Goyal and others, 2014'],
  },
  {
    id: 'naming', title: 'Naming feelings',
    body: "Putting a feeling into words, even one word, appears to take some of the edge off it. In lab studies, naming emotions reduced activity in brain areas involved in emotional reactions, and people reported feeling less distressed. The effects are usually modest, and naming doesn't make a feeling go away. It gives you a moment of choice.",
    evidence: 'moderate, from laboratory studies.',
    sources: ['Lieberman and others, 2007', 'Torre and Lieberman, 2018'],
  },
  {
    id: 'calm_feeling', title: "Calm isn't the absence of feeling",
    body: "Calm doesn't mean feeling nothing, or always feeling peaceful. It means having enough steadiness to notice what you feel and choose what to do. A calm person can still be angry, sad or nervous. They're less likely to be carried away by it.",
    evidence: "none needed. This describes what the Path aims for; it isn't a research claim.",
    sources: [],
  },
  {
    id: 'short_regular', title: 'Short and regular',
    body: "There's no agreed ideal amount of practice. Studies use anything from a few minutes a day to long courses. In one study of new daily habits, it took about two months on average for a habit to feel automatic, with a very wide range, and missing a single day didn't undo the progress. A practice you enjoy and keep is worth more than an ideal one you drop.",
    evidence: 'moderate for habit formation; the ideal amount of practice is unsettled.',
    sources: ['Lally and others, 2010'],
  },
  {
    id: 'sleep', title: 'Winding down and sleep',
    body: 'A body scan or slow breathing can be a gentle part of winding down. Reviews of randomized trials suggest mindfulness practice can improve self-reported sleep quality for some people, though the evidence is moderate at best. If sleep problems last for months, the treatment with the strongest evidence is cognitive behavioral therapy for insomnia (CBT-I), and a doctor can point you to it.',
    evidence: 'moderate for mindfulness and sleep quality; CBT-I is the recommended first treatment for chronic insomnia.',
    sources: ['Rusch and others, 2019', 'Qaseem and others, 2016'],
  },
  {
    id: 'outside', title: 'Time outside',
    body: "Many people find time outdoors restful. In a large survey in England, people who spent about two hours a week in nature were more likely to report good health and wellbeing. That's an association, not proof that nature caused it. One theory holds that natural settings rest the effortful attention we use all day.",
    evidence: 'an association from survey data; attention restoration is a theory.',
    sources: ['White and others, 2019', 'Kaplan, 1995'],
  },
  {
    id: 'rehearsing', title: 'Rehearsing hard moments',
    body: 'Mentally rehearsing a task can improve how you perform it, especially when the task involves thinking and decisions, and it works best alongside real practice. Rehearsing a calm response is different from worrying: rehearsal has a plan and an ending, while worry goes in circles. If rehearsal turns into worry, stop and come back to your breath.',
    evidence: 'moderate for mental practice and performance; using it for composure is an application of that research.',
    sources: ['Driskell, Copper and Moran, 1994'],
  },
  {
    id: 'not_good', title: "When practice doesn't feel good",
    body: "Sometimes practice brings up restlessness, sadness or anxiety. Reviews of meditation studies find that a minority of people report unpleasant experiences, most often anxiety or low mood. It's fine to stop, open your eyes, shorten the session or switch to moving. If difficult feelings stay with you, talk to someone you trust or a professional.",
    evidence: 'moderate, from a systematic review.',
    sources: ['Farias and others, 2020'],
  },
];

// ── Enjoyment and preference ────────────────────────────────────────────────
// "How was that?" — optional, every few sessions, never twice in a row.

export const FEELINGS = [
  { id: 'calmer', label: 'Calmer', reply: 'Good to notice. A few slow breaths out can bring you back toward that, wherever you are.', offer: null },
  { id: 'same', label: 'About the same', reply: 'Common, especially early on. The skill is noticing, not feeling a particular way.', offer: 'another_way' },
  { id: 'restless', label: 'Restless', reply: "Sitting still isn't for everyone, or for every day.", offer: 'moving' },
  { id: 'sleepy', label: 'Sleepy', reply: "That happens, especially when you're tired.", offer: 'sleepy' },
  { id: 'bored', label: 'Bored', reply: 'Boredom is worth noticing too.', offer: 'variation' },
  { id: 'uncomfortable', label: 'Uncomfortable', reply: 'Thanks for saying so. You can stop any time.', offer: 'gentler', note: 'not_good' },
];

export const OFFERS = {
  another_way: 'Keep going, or try another way to practice.',
  moving: 'Moving Stillness or Walking with Attention might suit you better.',
  sleepy: 'Eyes open, sitting upright, an earlier time. Or take it as a sign to rest.',
  variation: 'One variation or refinement of the same practice, or another way to practice.',
  gentler: 'A shorter session, eyes open, sounds instead of breath, or movement.',
};

export const LIKED_LABEL = 'I liked this';
export const KEEP_SIMPLE = {
  label: 'Keep it simple',
  hint: 'No suggestions of new techniques. Your practice stays exactly as you set it, and refinements appear only if you ask.',
};

/** Staying with one practice is success, and Forge says so. */
export const ownPracticeLine = (practiceName) => `${practiceName} has become your practice.`;

// ── Make it yours ───────────────────────────────────────────────────────────

export const REASONS = [
  { id: 'sleep', label: 'Sleep' },
  { id: 'work', label: 'Work' },
  { id: 'family', label: 'Family' },
  { id: 'hard_conversations', label: 'Hard conversations' },
  { id: 'training', label: 'Training' },
  { id: 'just_me', label: 'Just for me' },
  { id: 'faith', label: 'Faith and prayer', faithOnly: true },
];

export const FREQUENCIES = [
  { id: '2', label: '2' },
  { id: '3', label: '3' },
  { id: '4', label: '4' },
  { id: 'most', label: 'Most days' },
];

export const MAKE_IT_YOURS = {
  reasonsQ: 'What would you like more calm for?',
  frequencyQ: 'How often feels sustainable?',
  frequencyHint: 'Three a week is plenty to build on.',
  planQ: 'Your plan',
  anchors: ['morning coffee', 'lunch', 'getting home', 'brushing my teeth at night'],
  places: ['the kitchen table', 'my desk', 'the bedroom', 'the park'],
  minutes: [2, 5, 10, 15, 20],
  reminder: 'Reminder: Off.',
  reminderHint: 'Optional. Your plan usually does the reminding.',
};

/** "After my morning coffee, at the kitchen table, I'll sit for 5 minutes." */
export function planSentence(plan) {
  if (!plan) return null;
  const anchor = String(plan.anchor || '').trim();
  const place = String(plan.place || '').trim();
  const verb = plan.verb || 'sit';
  const mins = Number(plan.minutes) || 5;
  const parts = [];
  if (anchor) parts.push(`After my ${anchor}`);
  if (place) parts.push(`at ${place}`);
  const lead = parts.length ? `${parts.join(', ')}, I'll` : "I'll";
  return `${lead} ${verb} for ${mins} minute${mins === 1 ? '' : 's'}.`;
}

// ── Coming back, and when it isn't working ──────────────────────────────────

export const WELCOME_BACK = {
  title: 'Welcome back.',
  body: "Your practice is right where you left it. There's nothing to catch up on.",
  main: 'Start with two minutes',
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
    { id: 'else', label: "I'd rather do something else", reply: 'Explore another Path. Calm Mind will be here, exactly as you left it.' },
  ],
};

export const OWN_PRACTICE = {
  body: 'You know how to do this. Calm Mind is part of your life now. Forge will step back, and stay here whenever you want it.',
};

// ── Safety and honesty ──────────────────────────────────────────────────────

export const CRISIS_LINE = "If you're in crisis or thinking about harming yourself, contact emergency services or a crisis line now. In the US, call or text 988.";

export const SAFETY = {
  practice: 'Calm Mind is a practice, not treatment.',
  support: 'Practice alongside professional support if you live with an anxiety disorder, panic attacks, depression, trauma or PTSD, dissociation or psychosis. Start with short sessions, eyes open, and an outward focus such as sounds or walking.',
  stop: 'Stop if you feel dizzy, panicky, detached or unreal, or if distressing memories come up, or if your mood keeps dropping. Open your eyes, feel your feet, notice the sounds around you, and talk to someone if it stays with you.',
  breathing: [
    'Light-headed means back to normal breathing.',
    'Breath holds are always optional.',
    'With a heart or lung condition, or during pregnancy, keep breathing gentle and skip the holds unless a clinician advises otherwise.',
    'Stretching never goes into pain.',
  ],
  privacy: "Your moments, notes and answers stay on this phone. Paths never send them anywhere, and they're included in Forge's backups.",
};

/**
 * The Forge Daily note. Paths never earn or cost XP; Forge Daily is a separate
 * thing that may be running beside a Path, and with XP Penalties on its missed
 * days cost XP. Said once, plainly, before the first session.
 */
export const forgeDailyDisclosure = (rate) =>
  `Your Path never earns or costs XP. Forge Daily is separate: it's running, and with XP Penalties on, a missed day there costs ${Number(rate).toLocaleString()} XP.`;

// ── Field practices (data for a later phase) ────────────────────────────────

export const FIELD_PRACTICES = [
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

// ── Lookups ─────────────────────────────────────────────────────────────────

export const getWay = (id) => WAYS.find(w => w.id === id) || null;
export const getPractice = (id) => PRACTICES.find(p => p.id === id) || null;
export const getFirstSession = (id) => FIRST_SESSIONS.find(s => s.id === id) || null;
export const getTool = (id) => TOOLS.find(t => t.id === id) || null;
export const getAbility = (id) => ABILITIES.find(a => a.id === id) || null;
export const getNote = (id) => NOTES.find(n => n.id === id) || null;
export const getFeeling = (id) => FEELINGS.find(f => f.id === id) || null;

/** What a person can see, given their faith setting. */
export function visibleWays(faithOn) { return WAYS.filter(w => !w.faithOnly || faithOn); }
export function visiblePractices(faithOn) { return PRACTICES.filter(p => !p.faithOnly || faithOn); }
export function visibleReasons(faithOn) { return REASONS.filter(r => !r.faithOnly || faithOn); }
