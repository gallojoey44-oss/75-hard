/**
 * The Art of Recovery — one Path of Growth.
 *
 * Content only, in the shared Path format (utils/pathSpec.js checks it).
 * Approved for the initial beta on 2 December 2026; "The Art of Recovery: Path
 * Content" holds the same text. It follows the seven Paths rules: enjoyment
 * first, choice not a schedule, one practice can be enough, skills for real
 * life, honest claims, independence, safe and kind. This module imports
 * nothing.
 *
 * SOURCES. Every research note and health claim was checked against its
 * sources in December 2026 (bibliographic details, and each claim against the
 * abstract, the publisher's page, the full text or the clinical guideline).
 * The content doc holds the verification table.
 */

const WAYS = [
  {
    id: 'evening', name: 'Winding down', icon: '🌙', when: 'evening', bedtime: true,
    suits: 'find it hard to switch off at night',
    practices: ['wind_down', 'evening_scan', 'bed_breathing'],
    first: 'first_wind_down', tryLabel: 'Try winding down · 10 min', verb: 'wind down',
  },
  {
    id: 'daytime', name: 'Resting by day', icon: '☀️', when: 'day',
    suits: 'run low by mid-afternoon, or after a short night',
    practices: ['deep_rest', 'short_nap', 'easy_walk'],
    first: 'first_rest', tryLabel: 'Try a guided rest · 10 min', verb: 'rest',
  },
  {
    id: 'after_effort', name: 'After hard effort', icon: '🏃',
    suits: 'train hard, or have physically demanding days',
    practices: ['cool_down', 'gentle_mobility', 'easy_walk'],
    first: 'first_cool_down', tryLabel: 'Try a cool-down · 8 min', verb: 'cool down',
  },
  {
    id: 'everyday', name: 'Everyday moments', icon: '☕',
    suits: "don't want sessions at all",
    practices: [],
    first: null, tryLabel: 'Just the everyday tools', verb: 'reset',
  },
];

const PRACTICES = [
  {
    id: 'wind_down', kind: 'activity', name: 'Wind-Down Routine', scene: 'lantern',
    tag: 'Evening · 10 to 30 minutes',
    ways: ['evening'], minutes: [10, 15, 20, 30], defaultMinutes: 15, deviceFree: true,
    builds: ['wind_down', 'sleep_window'],
    inApp: 'A short, regular routine that tells your body the day is ending.',
    goodFor: 'switching off after busy days, and making bedtime something you look forward to.',
    steps: [
      'About an hour before bed, dim the lights and lower the noise around you.',
      'Set tomorrow down: write any to-dos or worries on paper, so they wait there for the morning.',
      'Do one calm thing you enjoy: a warm shower, gentle stretching, a paper book or quiet music.',
      'Put your phone on charge out of reach, or at least face down and silenced.',
      "Go to bed when you feel sleepy, not just because it's time.",
    ],
    variations: [
      { name: 'Short version', builds: ['wind_down'], text: "dim the lights, write tomorrow's list, and read a few pages.", minutes: 10 },
      { name: 'Warm, then cool', builds: ['wind_down'], text: 'a warm shower or bath, then a cool, quiet bedroom.' },
      { name: 'Shared', builds: ['find_rest'], text: 'wind down with someone: a short walk, tea, or talking about the good parts of the day.' },
    ],
    deeper: [
      'Keep the routine roughly the same each night, so it becomes a cue in itself.',
      'Notice which step does the most for you, and protect it.',
      'Let the routine travel: a lighter version works in hotels and on busy nights.',
    ],
    ifNot: "If you can't switch off, make the routine longer and calmer rather than going to bed earlier. If you've been lying awake for a long time, get up, do something quiet in dim light, and go back to bed when you feel sleepy.",
    afterPrompt: 'What helped most tonight?',
    notes: ['wind_down', 'writing_it_down'],
  },
  {
    id: 'evening_scan', kind: 'guided', name: 'Evening Body Scan', scene: 'pool',
    tag: 'In bed · 5 to 20 minutes',
    ways: ['evening'], minutes: [5, 10, 15, 20], defaultMinutes: 10,
    visual: 'scan',
    builds: ['wind_down', 'notice_fatigue'],
    inApp: 'Let your attention move slowly through your body as you settle for sleep.',
    goodFor: "letting go of the day's tension, and drifting off without trying.",
    steps: [
      'Lie down the way you usually sleep, and let your eyes close.',
      'Let a few breaths out be slow and long.',
      'Feel the weight of your body on the bed: heels, legs, hips, back, shoulders, head.',
      'Move your attention slowly from your feet upward, letting each part be heavy.',
      'Where you find tension, let it soften on a breath out, or simply let it be.',
      'If you drift toward sleep, let it happen. There is nothing to finish.',
    ],
    returnCue: 3,
    sessionEnd: "Let sleep come when it's ready.",
    variations: [
      { name: 'Quick settle, 5 minutes', builds: ['wind_down'], text: 'feet, belly, shoulders, face.', minutes: 5 },
      { name: 'Counting down', builds: ['wind_down'], text: 'breathe out slowly and count down from ten, starting again whenever you lose count.' },
      { name: 'Heavy and warm', builds: ['wind_down'], text: 'with each part, think "heavy" on the breath in and "warm" on the breath out.' },
    ],
    deeper: [
      'Go slower, noticing smaller areas: each finger, each toe.',
      'Notice sensations other than tension: warmth, contact, the air on your skin.',
      'Scan without the guidance, and let the session end on its own.',
    ],
    ifNot: 'If the scan keeps you alert, try it earlier in the evening, sitting up. If a sensation or memory becomes distressing, open your eyes, notice the room around you, and stop.',
    notes: ['sleep_pressure', 'wind_down'],
  },
  {
    id: 'bed_breathing', kind: 'guided', name: 'Slow Breathing in Bed', scene: 'lake',
    tag: 'In bed · 3 to 10 minutes',
    ways: ['evening'], minutes: [3, 5, 10], defaultMinutes: 5,
    builds: ['wind_down', 'sleep_window'],
    orb: { in: 4, out: 6 },
    inApp: 'Breathe in for about four and out for about six, and let the slower rhythm settle you.',
    goodFor: 'a busy mind at bedtime, or waking in the night.',
    steps: [
      'Lie comfortably and let your hands rest on your belly.',
      'Breathe in through your nose for about four.',
      'Breathe out slowly for about six, as if through a straw.',
      'Let the counting go once the rhythm feels natural.',
      'When thoughts pull you away, come back to the next breath out.',
      'Let your breathing return to normal, and rest.',
    ],
    returnCue: 4,
    sessionEnd: "Let sleep come when it's ready.",
    variations: [
      { name: 'Longer breath out', builds: ['wind_down'], orb: { in: 4, out: 8 }, text: 'in for four, out for eight, if that feels easy.' },
      { name: 'Hands on chest and belly', builds: ['wind_down'], text: 'feel the lower hand rise more than the upper one.' },
      { name: 'In the night', builds: ['sleep_window'], text: 'if you wake, three slow breaths out before you decide whether to get up.' },
    ],
    deeper: [
      'Let the breath out lengthen on its own, without counting.',
      'Use it when you wake in the night, before reaching for the phone.',
    ],
    ifNot: 'If you feel light-headed, stop and breathe normally. If counting keeps you alert, drop the counts and just lengthen each breath out a little.',
    notes: ['wind_down'],
  },
  {
    id: 'deep_rest', kind: 'guided', name: 'Deep Rest', scene: 'pool',
    tag: 'Lying down · 10 to 20 minutes',
    ways: ['daytime'], minutes: [10, 15, 20], defaultMinutes: 10,
    visual: 'scan',
    builds: ['rest_without_guilt', 'rest_short'],
    inApp: 'A guided rest lying down, without trying to sleep. Some people call it non-sleep deep rest, or yoga nidra.',
    goodFor: 'a mid-afternoon dip, after a poor night, or between demanding parts of the day.',
    steps: [
      'Lie on your back with your arms by your sides, or sit back with your head supported. Let your eyes close.',
      'Let a few breaths out be long and easy.',
      'Notice where your body touches the floor or chair, and let it take your weight.',
      'Let your attention move slowly: feet, legs, hips, belly, hands, arms, shoulders, face.',
      'Rest without doing anything. If thoughts come, let them pass like sounds in the distance.',
      'To finish, take a fuller breath, move your fingers and toes, and open your eyes slowly.',
    ],
    returnCue: 4,
    variations: [
      { name: 'Seated at a desk', builds: ['rest_short'], text: 'feet flat, hands in your lap, eyes closed or resting on one spot.' },
      { name: 'With an intention', builds: ['choose_recovery'], text: 'at the start, choose a few words for how you want the rest of the day to go, and return to them at the end.' },
      { name: 'Outdoors', builds: ['find_rest'], text: 'lie on a blanket in a park or garden, eyes closed, and let the sounds come and go.' },
    ],
    deeper: [
      'Let the guidance get lighter until you can rest on your own.',
      'Notice the moment just before you drift, and rest there.',
    ],
    ifNot: "If you fall asleep, that's fine; set an alarm if you need to be somewhere. If lying still is uncomfortable, try an Easy Walk instead.",
    notes: ['deep_rest'],
  },
  {
    id: 'short_nap', kind: 'activity', name: 'Short Nap', scene: 'sky',
    tag: 'Early afternoon · 10 to 20 minutes',
    ways: ['daytime'], minutes: [10, 15, 20], defaultMinutes: 20, deviceFree: true,
    builds: ['rest_short', 'rest_without_guilt'],
    inApp: 'A short nap, early in the afternoon, with an alarm.',
    goodFor: 'short nights, early starts, and the afternoon dip.',
    steps: [
      'Find a quiet place where you can lie down or lean back.',
      'Start the timer. The bell counts from when you lie down, so it includes a few minutes to drift off.',
      'Close your eyes and rest, whether you fall asleep or not.',
      'When the bell rings, sit up, drink some water, and get some light.',
    ],
    variations: [
      { name: 'Eyes-closed rest', builds: ['rest_without_guilt'], text: "if sleep won't come, resting with your eyes closed is still rest." },
      { name: 'Ten minutes', builds: ['rest_short'], text: 'the shortest version, for when grogginess is a problem.', minutes: 10 },
      { name: 'At work', builds: ['rest_short'], text: 'lean back in a chair with your feet up and your eyes covered, and let the bell do the remembering.', minutes: 15 },
    ],
    deeper: [
      'Notice which length leaves you clearest: 10, 15 or 20 minutes.',
      "Keep naps early enough that they don't push your bedtime later.",
    ],
    ifNot: 'If you wake groggy, try a shorter nap. If naps make night sleep harder, keep them before mid-afternoon, or skip them.',
    care: "Naps don't replace enough sleep at night. If you're often too sleepy to stay awake in the day, talk to a doctor.",
    afterPrompt: 'How do you feel now?',
    notes: ['naps', 'sleep_pressure'],
  },
  {
    id: 'easy_walk', kind: 'activity', name: 'Easy Walk', scene: 'sky',
    tag: 'Outside · 10 to 30 minutes',
    ways: ['daytime', 'after_effort'], minutes: [10, 15, 20, 30], defaultMinutes: 15, deviceFree: true,
    builds: ['body_clock', 'after_effort'],
    inApp: 'An easy walk, outdoors if you can, at a pace where you could chat.',
    goodFor: 'clearing your head, gentle recovery after training, and getting daylight.',
    steps: [
      'Walk at an easy, conversational pace.',
      'Get outside if you can, especially in the morning.',
      'Let your shoulders drop and your breathing settle.',
      'Notice what you can see, hear and feel along the way.',
      'Before you finish, stand still for a few breaths and notice how your body feels.',
    ],
    variations: [
      { name: 'Morning light', builds: ['body_clock'], text: 'a walk soon after waking, outdoors, even on a cloudy day.' },
      { name: 'After a meal', builds: ['rest_short'], text: 'ten easy minutes after eating.', minutes: 10 },
      { name: 'With company', builds: ['find_rest'], text: 'walk and talk with someone, keeping it easy.' },
    ],
    deeper: [
      'Leave the headphones at home now and then.',
      'Notice how different paces feel, and choose the one that restores you.',
    ],
    ifNot: 'If walking feels like a chore, make it shorter, or pair it with something you enjoy, like a coffee or a call with a friend.',
    care: 'Stay aware of traffic, and keep it easy on recovery days.',
    afterPrompt: 'What did you notice on the way?',
    notes: ['light', 'recovery_training'],
  },
  {
    id: 'cool_down', kind: 'guided', name: 'Cool-Down', scene: 'peak',
    tag: 'After training · 5 to 10 minutes',
    ways: ['after_effort'], minutes: [5, 8, 10], defaultMinutes: 8,
    builds: ['after_effort', 'notice_fatigue'],
    inApp: 'Ease off gradually after hard effort, then notice what your body needs next.',
    goodFor: 'the end of a hard workout, a match, or a physically demanding day.',
    steps: [
      'Keep moving easily: walk or pedal slowly until your breathing settles.',
      'Stand or sit still. Breathe in through your nose and let a long breath out, five times.',
      'Gently stretch what worked hardest today, without pushing into pain.',
      'Notice how your body feels now: tired, tight, light, sore, or fine.',
      'Decide what will help most next: water, food, an easy day, an early night.',
    ],
    returnCue: null,
    variations: [
      { name: 'Short cool-down', builds: ['after_effort'], text: 'two minutes of easy movement and five long breaths out.', minutes: 5 },
      { name: 'After a match', builds: ['after_effort'], text: 'add a few minutes of easy jogging or walking before you stop.' },
      { name: 'Team cool-down', builds: ['find_rest'], text: 'do it together and talk through one thing that went well.' },
    ],
    deeper: [
      'Notice which parts of you tighten most after training, and give them a little more time.',
      'Plan your recovery for the rest of the day while you cool down.',
    ],
    ifNot: "If you're short of time, keep just the easy movement and the five breaths. If anything hurts sharply, stop stretching it.",
    care: 'Stretch gently and stop if anything hurts sharply. Dizziness, chest pain or unusual breathlessness after exercise needs medical attention.',
    notes: ['cool_down', 'recovery_training'],
  },
  {
    id: 'gentle_mobility', kind: 'guided', name: 'Gentle Mobility', scene: 'bamboo',
    tag: 'Moving · 5 to 15 minutes',
    ways: ['after_effort'], minutes: [5, 10, 15], defaultMinutes: 10,
    builds: ['after_effort', 'notice_fatigue'],
    inApp: 'Slow, easy movement through your joints, to loosen up after training or long sitting.',
    goodFor: 'stiff mornings, rest days, and long days at a desk.',
    steps: [
      'Stand or sit tall and breathe easily.',
      'Circle your neck, shoulders and wrists slowly, a few times each way.',
      'Hinge forward gently with soft knees, then roll back up.',
      'Circle your hips, then your knees and ankles.',
      'Move each part through a range that feels comfortable, never into pain.',
      'Finish standing still, noticing what feels looser.',
    ],
    returnCue: 4,
    variations: [
      { name: 'Morning', builds: ['body_clock'], text: 'a few minutes on waking, before the day gets going.' },
      { name: 'At your desk', builds: ['rest_short'], text: 'seated circles for the neck, shoulders, wrists and ankles.', minutes: 5 },
      { name: 'Rest day', builds: ['rest_without_guilt'], text: 'a slower, longer version, with a few minutes of easy walking first.' },
    ],
    deeper: [
      'Move more slowly than seems necessary, and notice where each movement begins.',
      'Let each movement follow a breath.',
    ],
    ifNot: "If you're bored, change the order or add an easy walk. If a joint hurts, leave it out and ask a clinician which movements suit you.",
    care: 'Stay within a comfortable range. After an injury, or with a joint or back condition, ask a clinician which movements suit you.',
    notes: ['recovery_training'],
  },
];

// ── First experiences ───────────────────────────────────────────────────────

const FIRST_SESSIONS = [
  {
    id: 'first_wind_down', name: 'First Wind-Down', way: 'evening', practiceId: 'evening_scan', minutes: 10, scene: 'lantern',
    intro: "Get ready for bed first, then start this once you're settled. There's nothing to get right.",
    phases: [
      { at: 0, label: 'Settle', text: 'Sit or lie somewhere comfortable, with the lights low.' },
      { at: 60, label: 'Slow down', text: 'Breathe in for four. Out for six.', orb: { in: 4, out: 6 } },
      { at: 180, label: 'Set it down', text: "Bring to mind anything still on your mind. Picture writing it on tomorrow's list, where it can wait." },
      { at: 330, label: 'Soften', text: 'Let each breath out soften your face, jaw, shoulders and hands.' },
      { at: 480, label: 'Drift', text: "When this ends, leave the phone out of reach and let sleep come when it's ready." },
    ],
  },
  {
    id: 'first_rest', name: 'First Rest', way: 'daytime', practiceId: 'deep_rest', minutes: 10, scene: 'pool',
    intro: "Lie down, or sit back with your head supported. You don't need to sleep.",
    phases: [
      { at: 0, label: 'Arrive', text: 'Let your eyes close and your body be heavy.' },
      { at: 60, label: 'Breathe', text: 'Let each breath out be long and easy.' },
      { at: 150, label: 'Body', text: 'Let your attention move slowly from your feet to your face, letting each part rest.' },
      { at: 330, label: 'Rest', text: 'Rest without doing anything. If you drift, let it happen.' },
      { at: 540, label: 'Return', text: 'Take a fuller breath, move your fingers and toes, and open your eyes slowly.' },
    ],
  },
  {
    id: 'first_cool_down', name: 'First Cool-Down', way: 'after_effort', practiceId: 'cool_down', minutes: 8, scene: 'peak',
    intro: 'Start this as your training ends, while you are still warm.',
    phases: [
      { at: 0, label: 'Ease off', text: 'Keep moving easily: walk or pedal slowly until your breathing settles.' },
      { at: 120, label: 'Breathe', text: 'Stand or sit still. Breathe in through your nose and let a long breath out.', orb: { in: 4, out: 6 } },
      { at: 210, label: 'Loosen', text: 'Gently stretch what worked hardest today, without pushing into pain.' },
      { at: 390, label: 'Notice', text: 'Notice how your body feels now. What would help most next: water, food, an easy day, an early night?' },
    ],
  },
];

// ── Everyday tools ──────────────────────────────────────────────────────────

const TOOLS = [
  {
    id: 'two_minute_reset', name: 'Two-Minute Reset', icon: '⏱️', time: '2 min', kind: 'steps',
    when: 'between tasks, or after a long stretch at a screen',
    how: 'Stand up, look at something far away, let three slow breaths out, and roll your shoulders. Then take the next thing slowly.',
    steps: [
      'Stand up and look at something far away.',
      'Let three slow breaths out.',
      'Roll your shoulders and stretch your arms overhead.',
      'Sit back down, or take the next thing slowly.',
    ],
    builds: ['rest_short'],
  },
  {
    id: 'energy_check', name: 'Energy Check', icon: '🔋', time: '30 s', kind: 'checkin',
    when: 'mid-afternoon, or when you feel foggy or short-tempered',
    how: "Ask how your energy is, and what it needs right now: water, food, movement, daylight or rest. Then do one of them.",
    questions: ["How's my energy: steady, low, or wired but tired?", 'When did I last eat, drink or move?', 'What would help most right now?'],
    adjustments: ['Drink water', 'Eat something', 'Step outside', 'Rest 10 minutes'],
    adjustLabel: 'Do one of them',
    builds: ['notice_fatigue'],
  },
  {
    id: 'settling_breath', name: 'Settling Breath', icon: '🌬️', time: '15 s to 1 min', kind: 'sigh',
    when: 'wound up before sleep, or after a stressful moment',
    how: 'Two breaths in through the nose, a full one and then a short top-up, then one long, slow breath out through the mouth. Repeat two to five times.',
    builds: ['wind_down'],
  },
  {
    id: 'light_and_caffeine', name: 'Light and Caffeine', icon: '☀️', time: '1 min', kind: 'steps',
    when: 'in the morning and early afternoon',
    how: 'Get outside light soon after waking, and finish your last coffee about nine hours before bed, or earlier for strong energy drinks.',
    steps: [
      'Morning: get outside light soon after waking, even for a few minutes.',
      'Afternoon: before a coffee, tea or energy drink, check that bedtime is about nine hours away. If it is closer, choose something without caffeine.',
      'Evening: keep lights lower as bedtime gets closer.',
    ],
    builds: ['body_clock'],
    note: 'caffeine',
  },
  {
    id: 'tomorrow_list', name: 'Tomorrow List', icon: '📝', time: '5 min', kind: 'steps',
    when: 'before bed, when your mind is busy',
    how: 'On paper, write down what you need to do tomorrow, as specifically as you can. Then close the notebook.',
    steps: [
      'Take a piece of paper, not your phone.',
      'Write down what you need to do tomorrow, as specifically as you can.',
      'Add anything else on your mind, with one next step for each.',
      'Close the notebook. It will be there in the morning.',
    ],
    builds: ['wind_down'],
    note: 'writing_it_down',
  },
  {
    id: 'awake_at_night', name: 'Awake at Night', icon: '🌌', time: 'a few minutes', kind: 'steps',
    when: "you wake in the night and can't get back to sleep",
    how: "Best learned by day, so the phone can stay out of reach at night. Leave the clock alone and breathe out slowly. If you're still wide awake after what feels like a while, get up, do something quiet in dim light, and go back to bed when you feel sleepy.",
    steps: [
      "Leave the clock and the phone alone, so you're not counting the minutes.",
      'Let a few slow breaths out be longer than the breaths in.',
      "If you're still wide awake after what feels like a while, get up and do something quiet in dim light, such as reading a paper book.",
      'Go back to bed when you feel sleepy, not before.',
    ],
    builds: ['wind_down'],
    note: 'wind_down',
  },
];

const TOOL_CARE = 'If any breathing pattern makes you light-headed, stop and breathe normally. With a heart or lung condition, or during pregnancy, keep breathing gentle.';

// ── Abilities ───────────────────────────────────────────────────────────────

const ABILITIES = [
  {
    id: 'find_rest', name: 'Find rest you enjoy', stage: 'discover',
    daily: 'You have a way of resting that you look forward to, not one you put up with.',
    knowWhen: "You reach for it on your own, and you'd miss it if you stopped.",
    tryThis: 'Try two ways this week, such as a guided rest and an easy walk. Which would you choose again?',
  },
  {
    id: 'wind_down', name: 'Wind down on purpose', stage: 'discover',
    daily: 'You can shift from busy to settled in the evening when you decide to.',
    knowWhen: 'Your evening routine starts to feel like a signal, and switching off comes a little easier.',
    tryThis: 'Tonight, give yourself fifteen minutes of winding down before bed, with the phone out of reach.',
  },
  {
    id: 'notice_fatigue', name: 'Notice fatigue early', stage: 'establish',
    daily: "You catch tiredness while it's still small: heavy eyes, rereading, a short temper.",
    knowWhen: 'You take a break before you run out, not after.',
    tryThis: 'Do an Energy Check at three points today. What did you notice first?',
  },
  {
    id: 'rest_without_guilt', name: 'Rest without guilt', stage: 'establish',
    daily: 'You count rest as part of doing well, not a sign of falling behind.',
    knowWhen: 'You take an easy day or an early night and feel fine about it.',
    tryThis: 'Plan one easy evening this week, and treat it as part of your training.',
  },
  {
    id: 'sleep_window', name: 'Protect your sleep window', stage: 'establish',
    daily: 'You keep a fairly regular time for going to bed and getting up, most days.',
    knowWhen: 'You notice when a late night is a choice, and you make it deliberately.',
    tryThis: 'Choose a wake-up time you can keep for a week, weekends included, and see how it feels.',
  },
  {
    id: 'after_effort', name: 'Recover after hard effort', stage: 'deepen',
    daily: 'After training or a demanding day, you know what helps you: easy movement, food, water, sleep.',
    knowWhen: 'You plan recovery as part of the hard work, not as an afterthought.',
    tryThis: 'After your next hard session, do a cool-down and choose one recovery step for the evening.',
  },
  {
    id: 'body_clock', name: 'Work with your body clock', stage: 'deepen',
    daily: 'You time light, caffeine and rest in ways that help your sleep.',
    knowWhen: 'Mornings feel brighter, and afternoons need less rescuing.',
    tryThis: 'On a few mornings this week, get outside light within an hour of waking, and notice your evenings.',
  },
  {
    id: 'rest_short', name: 'Rest in short moments', stage: 'deepen',
    daily: "You use short resets between tasks, so tiredness doesn't pile up.",
    knowWhen: 'You reset before the next thing without being reminded.',
    tryThis: 'Take a Two-Minute Reset after each long stretch at a screen today.',
  },
  {
    id: 'choose_recovery', name: 'Choose what recovery needs', stage: 'embrace',
    daily: 'You can tell what today calls for: your usual routine, a nap, a walk, an early night, or simply carrying on.',
    knowWhen: 'You adjust without needing a suggestion.',
    tryThis: 'Before tonight, ask "What would help me recover today?" and do that.',
  },
  {
    id: 'recover_own', name: 'Recover on your own', stage: 'embrace',
    daily: 'You keep your own rhythm of rest because you value it, and adjust it as life changes.',
    knowWhen: "Forge's guidance feels optional, and you've wound down or rested well without opening the app.",
    tryThis: 'Do your wind-down once this week without the app.',
  },
];

const TRIGGERS = {
  'tool:energy_check': 'notice_fatigue',
  'tool:two_minute_reset': 'rest_short',
  'tool:light_and_caffeine': 'body_clock',
  'tool:tomorrow_list': 'wind_down',
  'tool:settling_breath': 'wind_down',
  'tool:awake_at_night': 'wind_down',
  'feeling:rested': 'find_rest',
  'session:liked': 'find_rest',
  'session:offApp': 'recover_own',
  moment: 'notice_fatigue',
};

// ── Understanding ───────────────────────────────────────────────────────────
// The text under each title is the in-app copy, shown with how strong the
// evidence is and the full sources. A note marked `research: false` makes no
// research claim.

const NOTES = [
  {
    id: 'sleep_pressure', title: 'Two things make you sleepy',
    body: "Sleepiness builds the longer you're awake, like a pressure that sleep clears. Separately, your body clock makes you more alert at some times of day and sleepier at others. Most good sleep habits work with one or both: a regular wake-up time steadies the clock, and long or late naps let off pressure you'd otherwise have at night.",
    evidence: 'well established; this two-process model has guided sleep science for four decades.',
    sources: [
      'Borbély, A. A. (1982). A two process model of sleep regulation. Human Neurobiology, 1(3), 195–204.',
      'Borbély, A. A., Daan, S., Wirz-Justice, A., & Deboer, T. (2016). The two-process model of sleep regulation: a reappraisal. Journal of Sleep Research, 25(2), 131–143.',
    ],
  },
  {
    id: 'light', title: 'Morning light and your body clock',
    body: "Light is the main signal that sets your body clock. Bright light in the morning tends to bring sleepiness earlier at night, and bright light late in the evening tends to push it later. Daylight outdoors is usually much brighter than indoor light, even when it's cloudy. People vary, and light is one influence among several.",
    evidence: "strong for light's effect on the body clock, from laboratory studies; effects on sleep vary between people.",
    sources: [
      'Blume, C., Garbazza, C., & Spitschan, M. (2019). Effects of light on human circadian rhythms, sleep and mood. Somnologie, 23(3), 147–156.',
      'Khalsa, S. B. S., Jewett, M. E., Cajochen, C., & Czeisler, C. A. (2003). A phase response curve to single bright light pulses in human subjects. Journal of Physiology, 549(3), 945–952.',
    ],
  },
  {
    id: 'caffeine', title: 'Caffeine lasts longer than it feels',
    body: "Caffeine stays in the body for hours: on average it takes about five hours for half of it to clear, and much longer for some people. In one small study, a large dose taken six hours before bed still cut sleep by more than an hour, and people didn't notice. A later review of many studies suggested finishing a cup of coffee about nine hours before bed, and strong energy drinks earlier still. People vary, so try an earlier cut-off for a week and see how you sleep.",
    evidence: "moderate, from a meta-analysis of controlled studies; caffeine's half-life is well established; the six-hour study was small.",
    sources: [
      'Institute of Medicine (2001). Caffeine for the Sustainment of Mental Task Performance: Formulations for Military Operations. Washington, DC: National Academies Press.',
      'Drake, C., et al. (2013). Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. Journal of Clinical Sleep Medicine, 9(11), 1195–1200.',
      'Gardiner, C., et al. (2023). The effect of caffeine on subsequent sleep: a systematic review and meta-analysis. Sleep Medicine Reviews, 69, 101764.',
    ],
  },
  {
    id: 'naps', title: 'Short naps',
    body: "In a lab study of people who had slept only five hours, ten minutes of afternoon sleep improved alertness straight away, while thirty minutes left them groggy at first. Waking from deep sleep, which longer naps can reach, tends to bring more grogginess. And because sleepiness builds through the day, a late or long nap can make it harder to fall asleep at night.",
    evidence: 'limited for the best nap length, from small laboratory studies; well established that waking from deep sleep brings more grogginess.',
    sources: [
      'Brooks, A., & Lack, L. (2006). A brief afternoon nap following nocturnal sleep restriction: which nap duration is most recuperative? Sleep, 29(6), 831–840.',
      'Tassi, P., & Muzet, A. (2000). Sleep inertia. Sleep Medicine Reviews, 4(4), 341–353.',
      'Borbély, A. A. (1982). A two process model of sleep regulation. Human Neurobiology, 1(3), 195–204.',
    ],
  },
  {
    id: 'wind_down', title: 'Why winding down can help',
    body: "A calm, regular routine before bed can become a cue that the day is ending, and many people find it makes switching off easier. It isn't a treatment: on their own, sleep-hygiene tips don't treat insomnia. For long-lasting insomnia, the treatment with the strongest evidence is cognitive behavioral therapy for insomnia (CBT-I). Two of its parts are simple: go to bed when you feel sleepy, and get up when you can't sleep.",
    evidence: 'strong for CBT-I in chronic insomnia, from clinical guidelines; bedtime routines themselves are little studied, and sleep hygiene alone is not an effective treatment.',
    sources: [
      'Qaseem, A., et al. (2016). Management of chronic insomnia disorder in adults: a clinical practice guideline from the American College of Physicians. Annals of Internal Medicine, 165(2), 125–133.',
      'Edinger, J. D., et al. (2021). Behavioral and psychological treatments for chronic insomnia disorder in adults: an American Academy of Sleep Medicine clinical practice guideline. Journal of Clinical Sleep Medicine, 17(2), 255–262.',
    ],
  },
  {
    id: 'writing_it_down', title: 'Writing tomorrow down',
    body: "In one study, people who spent five minutes before bed writing a specific to-do list fell asleep faster than people who wrote about what they'd already done. It was a single, small study of healthy young adults, so it's a promising idea to try rather than a proven method.",
    evidence: 'limited, one small laboratory study.',
    sources: [
      'Scullin, M. K., et al. (2018). The effects of bedtime writing on difficulty falling asleep: a polysomnographic study comparing to-do lists and completed activity lists. Journal of Experimental Psychology: General, 147(1), 139–146.',
    ],
  },
  {
    id: 'recovery_training', title: 'Recovery is part of training',
    body: "Hard training is a stress, and getting better at your sport depends on balancing it with recovery. Sleep is a large part of that: in many studies, performance tends to suffer after sleep loss, though the results vary. Food and fluids after hard effort support recovery too. The right mix differs from person to person, so notice what helps you.",
    evidence: 'moderate, from expert consensus and reviews of mostly short studies.',
    sources: [
      'Kellmann, M., et al. (2018). Recovery and performance in sport: consensus statement. International Journal of Sports Physiology and Performance, 13(2), 240–245.',
      'Fullagar, H. H. K., et al. (2015). Sleep and athletic performance: the effects of sleep loss on exercise performance, and physiological and cognitive responses to exercise. Sports Medicine, 45(2), 161–186.',
      'Thomas, D. T., Erdman, K. A., & Burke, L. M. (2016). Nutrition and athletic performance: joint position statement of the American College of Sports Medicine, the Academy of Nutrition and Dietetics and Dietitians of Canada. Medicine & Science in Sports & Exercise, 48(3), 543–568.',
    ],
  },
  {
    id: 'cool_down', title: "What a cool-down does and doesn't do",
    body: "Reviews find that an easy cool-down does little for the next day's performance and doesn't prevent injuries, and that stretching afterwards doesn't meaningfully reduce soreness. That doesn't make it pointless. Easing off gently is a comfortable way to finish, and those few minutes are a good time to notice how your body feels and decide what it needs next.",
    evidence: 'moderate, from a review of studies on cool-downs and a review of randomized trials on stretching.',
    sources: [
      'Van Hooren, B., & Peake, J. M. (2018). Do we need a cool-down after exercise? A narrative review of the psychophysiological effects and the effects on performance, injuries and the long-term adaptive response. Sports Medicine, 48(7), 1575–1595.',
      'Herbert, R. D., de Noronha, M., & Kamper, S. J. (2011). Stretching to prevent or reduce muscle soreness after exercise. Cochrane Database of Systematic Reviews, (7), CD004577.',
    ],
  },
  {
    id: 'deep_rest', title: 'Rest without sleep',
    body: "Guided rest, such as yoga nidra or non-sleep deep rest, asks you to lie still with your attention resting on your body and breath. In one large online trial, eleven minutes a day of yoga nidra for a month was linked to slightly lower stress and better sleep quality than being on a waiting list. The effects were small, and the comparison wasn't another active practice, so the research is still early. Many people simply find it a pleasant way to rest.",
    evidence: 'limited, one large randomized trial against a waiting list, with small effects.',
    sources: [
      'Moszeik, E. N., von Oertzen, T., & Renner, K.-H. (2022). Effectiveness of a short Yoga Nidra meditation on stress, sleep, and well-being in a large and diverse sample. Current Psychology, 41, 5272–5286.',
    ],
  },
  {
    id: 'alcohol', title: 'Alcohol and sleep',
    body: "A drink can help you fall asleep sooner, but as the alcohol wears off, sleep in the second half of the night tends to be more disrupted, and larger amounts cut down dreaming (REM) sleep early in the night. That's why it isn't a good way to get to sleep.",
    evidence: 'moderate, from a review of laboratory studies in healthy volunteers.',
    sources: [
      'Ebrahim, I. O., Shapiro, C. M., Williams, A. J., & Fenwick, P. B. (2013). Alcohol and sleep I: effects on normal sleep. Alcoholism: Clinical and Experimental Research, 37(4), 539–549.',
    ],
  },
  {
    id: 'see_doctor', title: 'When to see a doctor',
    body: "Talk to a doctor if trouble falling or staying asleep happens three or more nights a week for three months or more and affects your days; if you snore loudly, gasp, or someone has seen your breathing stop in your sleep; or if you're so sleepy in the day that it affects driving, work or safety. These can be signs of insomnia disorder or sleep apnea, which are common and treatable.",
    evidence: 'clinical criteria and guidance.',
    sources: [
      'American Psychiatric Association (2013). Diagnostic and Statistical Manual of Mental Disorders, 5th edition: insomnia disorder.',
      'National Heart, Lung, and Blood Institute. Sleep apnea: symptoms. nhlbi.nih.gov.',
      'Qaseem, A., et al. (2016). Management of chronic insomnia disorder in adults: a clinical practice guideline from the American College of Physicians. Annals of Internal Medicine, 165(2), 125–133.',
    ],
  },
];

// ── After a practice ────────────────────────────────────────────────────────

const FEELINGS = [
  { id: 'rested', label: 'More rested', reply: 'Good to notice. That feeling is worth coming back to.' },
  {
    id: 'same', label: 'About the same', reply: 'Common, especially at first. Rest often shows up later in the day, or the next morning.',
    offerText: 'Keep going, or try another way to rest.',
    actions: [{ label: 'Another way to rest', to: 'ways' }],
  },
  {
    id: 'wired', label: "Couldn't switch off", reply: 'That happens, especially after a busy day. A longer, quieter wind-down often helps more than trying harder.',
    offerText: 'Put tomorrow on paper first, or slow your breathing in bed.',
    actions: [{ label: 'Tomorrow List', to: 'tool:tomorrow_list' }, { label: 'Slow Breathing in Bed', to: 'practice:bed_breathing' }],
  },
  {
    id: 'dozed', label: 'Dozed off', reply: "That's fine. Your body may have needed it.",
    offerText: 'If it was the middle of the day, a short nap with an alarm can be part of your rest.',
    actions: [{ label: 'Short Nap', to: 'practice:short_nap' }],
  },
  {
    id: 'bored', label: 'Bored', reply: 'Boredom is worth noticing too.',
    offerText: 'A variation of the same practice, or another way to rest.',
    actions: [{ label: 'See variations', to: 'variations' }, { label: 'Another way to rest', to: 'ways' }],
  },
  {
    id: 'uncomfortable', label: 'Uncomfortable', reply: 'Thanks for saying so. You can stop any time.',
    offerText: 'Something with your eyes open, or gentle movement.',
    actions: [{ label: 'Easy Walk', to: 'practice:easy_walk' }, { label: 'Another way to rest', to: 'ways' }],
  },
];

const REASONS = [
  { id: 'sleep', label: 'Sleep' },
  { id: 'energy', label: 'Energy' },
  { id: 'training', label: 'Training' },
  { id: 'stress', label: 'Stress' },
  { id: 'just_me', label: 'Just for me' },
];

const SAFETY = {
  practice: 'The Art of Recovery is a practice, not treatment.',
  support: "See a doctor if poor sleep, loud snoring with pauses in breathing, or daytime sleepiness is affecting your life. Don't change prescribed sleep medication without medical advice.",
  stop: 'Stop any practice that makes you dizzy, panicky or distressed, and talk to someone if the feeling stays with you.',
  specificTitle: 'Rest and recovery',
  specific: [
    "Don't drive or use machinery when you're very sleepy.",
    'Breath holds are always optional. Light-headed means back to normal breathing.',
    'Stretching never goes into pain.',
    'Alcohol is not a sleep aid.',
  ],
};

const FIELD_PRACTICES = [
  { id: 'same_wake', name: 'Same wake-up time', week: 'Get up at the same time every day for a week, weekends included.', reasons: ['sleep', 'energy'], builds: ['sleep_window'] },
  { id: 'morning_light', name: 'Morning light', week: 'Get outside within an hour of waking, even for five minutes.', reasons: ['sleep', 'energy'], builds: ['body_clock'] },
  { id: 'caffeine_cutoff', name: 'Caffeine cut-off', week: 'For a week, no caffeine within about nine hours of bed. Notice how you sleep.', reasons: ['sleep'], builds: ['body_clock'] },
  { id: 'phone_outside', name: 'Phone outside the bedroom', week: 'Charge your phone outside the bedroom every night.', reasons: ['sleep', 'stress'], builds: ['wind_down'] },
  { id: 'reset_breaks', name: 'Reset breaks', week: 'A Two-Minute Reset after every long stretch at a screen.', reasons: ['energy', 'stress'], builds: ['rest_short'] },
  { id: 'easy_day', name: 'One easy day', week: 'Make one day this week a deliberate easy day, with no hard training.', reasons: ['training'], builds: ['rest_without_guilt', 'after_effort'] },
];

export default {
  id: 'recovery',
  name: 'The Art of Recovery',
  shortName: 'Recovery',
  emoji: '🌙',
  area: 'rest',
  accent: '#A5B4FC',
  accentStrong: '#818CF8',
  scene: 'pool',
  // How the Path is drawn: its abilities grow in a moonlit garden.
  look: 'grove',
  completionWord: 'restful',
  time: 'A few minutes, most days or evenings',
  contentStatus: 'approved',
  sourcesVerified: true,
  available: true,
  promise: 'Practices for resting well: winding down at night, recovering during the day, and coming back to yourself after hard effort.',
  skills: [
    'winding down on purpose',
    'noticing fatigue early',
    'resting without guilt',
    'protecting your sleep',
    'recovering after hard effort',
  ],
  howItWorks: 'Choose a way to rest that you enjoy: winding down in the evening, short rests during the day, or easing off after hard effort. A few minutes is enough to start. No streaks, no XP, nothing to lose.',
  honest: "Many people find these practices restoring. They don't fix every sleep problem, and noticing what doesn't help is useful too.",
  forYou: "For anyone who wants to rest and recover better. If you've had trouble sleeping three or more nights a week for three months or more, snore loudly or stop breathing in your sleep, or feel so sleepy in the day that it affects driving or work, see a doctor: these can be signs of conditions that need treatment. If you're in crisis, contact emergency services or a crisis line; in the US, call or text 988.",
  reasonsWord: 'rest',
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
    hint: 'Small and regular is a fine place to start.',
    options: [{ id: 'most', label: 'Most evenings' }, { id: 'few', label: 'A few times a week' }, { id: 'need', label: 'When I need it' }],
  },
  plan: {
    anchors: ['dinner', 'brushing my teeth', 'lunch', 'training'],
    places: ['in the bedroom', 'on the couch', 'at my desk', 'outside'],
    minutes: [5, 10, 15, 20, 30],
  },
  welcomeBack: { main: 'Start with a Two-Minute Reset', mainTo: 'tool:two_minute_reset' },
  stuck: {
    nothing: "That's common. Rest often shows up later: the next morning, or the next week. Your moments are here if they help. Or try another way.",
  },
  safety: SAFETY,
  fieldPractices: FIELD_PRACTICES,
};
