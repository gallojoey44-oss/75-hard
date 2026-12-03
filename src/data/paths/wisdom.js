/**
 * The Pursuit of Wisdom — one Path of Growth.
 *
 * Content only, in the shared Path format (utils/pathSpec.js checks it).
 * Approved for the initial beta on 2 December 2026; "The Pursuit of Wisdom:
 * Path Content" holds the same text. It follows the seven Paths rules:
 * enjoyment first, choice not a schedule, one practice can be enough, skills
 * for real life, honest claims, independence, safe and kind. This module
 * imports nothing.
 *
 * SOURCES. Every research note was checked against its sources in December
 * 2026 (bibliographic details, and each claim against the abstract, the
 * publisher's page or the full text). The content doc holds the table.
 *
 * PASSAGES. Every quotation was checked word for word against a transcription
 * of the named translation (`checked` says which), and every one is in the
 * public domain in the US and in countries that protect works for 70 years
 * after the author's or translator's death. Where the wording could not be
 * checked, or the translation is still protected outside the US, the passage
 * is retold in our own words and marked `retold`, never quoted. Scripture is
 * from the American Standard Version (1901), which carries no Crown rights in
 * the UK, unlike the King James Version.
 */

const WAYS = [
  {
    id: 'reading', name: 'Reading', icon: '📖',
    suits: 'enjoy ideas from books and great writers',
    practices: ['slow_reading', 'commonplace'],
    first: 'first_reading', tryLabel: 'Try a reading · 10 min', verb: 'read',
  },
  {
    id: 'writing', name: 'Writing', icon: '✍️',
    suits: 'think best on paper',
    practices: ['evening_review', 'big_question'],
    first: 'first_review', tryLabel: 'Try an evening review · 8 min', verb: 'write',
  },
  {
    id: 'conversation', name: 'Conversation', icon: '💬',
    suits: 'think best out loud, with other people',
    practices: ['good_question', 'steelman'],
    first: 'first_conversation', tryLabel: 'Try a good question · today', verb: 'ask one good question', untimed: true,
  },
  {
    id: 'quiet', name: 'Quiet reflection', icon: '🚶',
    suits: 'like to think while walking or sitting quietly',
    practices: ['question_walk', 'step_back'],
    first: 'first_question_walk', tryLabel: 'Try a question walk · 15 min', verb: 'reflect',
  },
  {
    id: 'everyday', name: 'Everyday moments', icon: '☕',
    suits: "don't want sessions at all",
    practices: [],
    first: null, tryLabel: 'Just the everyday tools', verb: 'pause',
  },
  {
    id: 'faith', name: 'Reading with faith', icon: '🙏',
    suits: 'want wisdom within their faith',
    practices: ['faith_reading'],
    first: 'first_faith_reading', tryLabel: 'Try reading with faith · 10 min', verb: 'read', faithOnly: true,
  },
];

const PRACTICES = [
  {
    id: 'slow_reading', kind: 'reflection', name: 'Slow Reading', scene: 'lantern',
    tag: 'Reading · 5 to 20 minutes',
    ways: ['reading'], minutes: [5, 10, 15, 20], defaultMinutes: 10, usesPassage: true,
    builds: ['read_slowly', 'hold_question'],
    inApp: 'Read one short passage twice, slowly, and let one line stay with you.',
    goodFor: 'meeting great ideas a little at a time, and letting them change how you see a day.',
    steps: [
      'Read the passage once, at your normal pace.',
      'Read it again slowly, as if every word was chosen on purpose.',
      'Notice the line that stands out, whether you agree with it or not.',
      'Take the questions one at a time, in your head or in a note.',
    ],
    variations: [
      { name: 'Aloud', builds: ['read_slowly'], text: "read it aloud the second time; you'll notice different words." },
      { name: 'Copy it out', builds: ['read_slowly'], text: "copy the line that stands out by hand, and keep it where you'll see it." },
      { name: 'Carry it', builds: ['hold_question'], text: 'take the line with you for the day and notice where it fits.' },
    ],
    deeper: [
      'Read the whole work a passage comes from, a little at a time.',
      'Read a passage you disagree with as generously as you can.',
      'Come back to a passage after a month and notice what has changed: the text or you.',
    ],
    ifNot: "If old language gets in the way, read it aloud slowly, or choose another passage. If nothing lands today, that's fine: some passages make sense only later.",
    afterPrompt: 'What line stayed with you, and why?',
    notes: ['slow_reading', 'evening_review_history'],
  },
  {
    id: 'commonplace', kind: 'reflection', name: 'Commonplace Book', scene: 'lantern',
    tag: 'Reading · 5 to 10 minutes',
    ways: ['reading'], minutes: [5, 10], defaultMinutes: 5,
    builds: ['read_slowly', 'choose_inputs'],
    inApp: 'Keep the lines worth keeping, from anything you read or hear, with a note on why.',
    goodFor: 'readers who want what they read to stay with them.',
    steps: [
      'Think of something you read or heard recently that struck you.',
      'Write the line down exactly, with where it came from.',
      'Add a sentence on why it matters to you now.',
      "Now and then, read back over what you've kept.",
    ],
    questions: ['What line is worth keeping?', 'Why does it matter to you now?'],
    variations: [
      { name: 'Paper', builds: ['read_slowly'], text: 'keep a small notebook just for this, and leave the phone out of it.' },
      { name: 'Themes', builds: ['choose_inputs'], text: 'group what you keep by theme: work, people, courage, time.' },
      { name: 'Shared', builds: ['find_reflection'], text: 'send one kept line to a friend, with a sentence on why it struck you.' },
    ],
    deeper: [
      'Read back over a season of entries and notice what you keep returning to.',
      'Add a line from your own life: something someone said, or something you learned.',
    ],
    ifNot: "If you can't think of a line, keep one from today's passage, or skip it: there's no quota.",
    afterPrompt: 'The line, and why it matters to you now',
    notes: ['writing'],
  },
  {
    id: 'evening_review', kind: 'reflection', name: 'Evening Review', scene: 'lantern',
    tag: 'Writing · 5 to 10 minutes',
    ways: ['writing'], minutes: [5, 8, 10], defaultMinutes: 8,
    builds: ['learn_from_days', 'act_on_values'],
    inApp: 'Look back over the day with three questions: what went well, what you would do differently, and what you learned.',
    goodFor: 'learning from ordinary days, and ending them with some perspective.',
    steps: [
      'Sit somewhere quiet, with a notebook or this screen.',
      'Go back over the day from the morning, briefly, like watching a film.',
      'Answer the three questions honestly and kindly, as you would for a friend.',
      'Choose one small thing to carry into tomorrow.',
    ],
    questions: [
      'What went well today, and what part did I play in it?',
      'What would I do differently, and what got in the way?',
      'What did today teach me?',
    ],
    variations: [
      { name: "Franklin's questions", builds: ['act_on_values'], text: 'in the morning, "What good shall I do this day?"; at night, "What good have I done to-day?"' },
      { name: 'One line', builds: ['learn_from_days'], text: 'on a full day, just one sentence: the lesson of today.', minutes: 5 },
      { name: 'Weekly', builds: ['learn_from_days'], text: 'on Sunday, the same three questions for the whole week.' },
    ],
    deeper: [
      'Look for patterns across a few weeks of reviews.',
      'Notice when the same lesson keeps returning, and what it asks of you.',
      'Review a hard day the way a wise friend would.',
    ],
    ifNot: "If the review turns into replaying mistakes, stop at one lesson and one next step, then put it away. If you're too tired at night, do it at lunch the next day.",
    afterPrompt: 'The one thing to carry into tomorrow',
    notes: ['learning_reflection', 'evening_review_history', 'rumination'],
  },
  {
    id: 'big_question', kind: 'reflection', name: 'A Big Question', scene: 'peak',
    tag: 'Writing · 10 to 20 minutes',
    ways: ['writing'], minutes: [10, 15, 20], defaultMinutes: 10, choosesQuestion: true,
    builds: ['hold_question', 'act_on_values'],
    inApp: 'Write without stopping about one question that matters to you.',
    goodFor: 'decisions, crossroads, and working out what you really think.',
    steps: [
      'Choose one question below, or your own.',
      'Write for the whole time without stopping or editing.',
      'When you get stuck, write "What I really think is…" and carry on.',
      'At the end, underline the sentence that surprised you most.',
    ],
    questions: [
      'What do I want my life to stand for?',
      'What am I avoiding, and why?',
      "What would I do if I weren't afraid of looking foolish?",
      'What matters more to me than I admit?',
      'What will I wish I had done this year?',
    ],
    variations: [
      { name: 'On paper', builds: ['hold_question'], text: 'write by hand; it slows you down in a useful way.' },
      { name: 'Two sides', builds: ['other_side'], text: 'write for half the time on each side of a decision.' },
      { name: 'A letter ahead', builds: ['perspective'], text: 'answer the question as a letter to yourself a year from now.' },
    ],
    deeper: [
      'Return to the same question a month later, without reading what you wrote, then compare.',
      'Ask the question of someone you trust, and listen to their answer.',
    ],
    ifNot: "If the page stays blank, answer out loud on a walk instead. If a question stirs up too much, choose a lighter one; there's no prize for the hardest.",
    afterPrompt: 'The sentence that surprised you',
    notes: ['writing', 'rumination'],
  },
  {
    id: 'good_question', kind: 'activity', name: 'A Good Question', scene: 'sky',
    tag: 'Conversation · any time today',
    ways: ['conversation'], minutes: [], defaultMinutes: 0,
    builds: ['other_side', 'notice_assumptions'],
    inApp: 'Ask someone one real question today, and listen to the whole answer.',
    goodFor: 'learning from the people around you, and conversations that go somewhere.',
    steps: [
      "Choose someone you'll see or call today.",
      'Ask them one real question, such as one below.',
      'Listen to the whole answer without planning your reply.',
      'Ask one follow-up question about what they said.',
    ],
    questions: [
      "What's something you've changed your mind about?",
      "What's the best advice you've ever been given?",
      'What are you looking forward to, and why?',
      'What did you learn the hard way?',
      "What's something most people misunderstand about your work?",
    ],
    variations: [
      { name: 'An elder', builds: ['perspective'], text: 'ask someone older what they wish they had known at your age.' },
      { name: 'A stranger', builds: ['notice_assumptions'], text: 'ask someone whose work you know little about what it is really like.' },
      { name: 'At dinner', builds: ['other_side'], text: 'put one question on the table for everyone.' },
    ],
    deeper: [
      'Notice how often you listen to reply rather than to understand.',
      'Ask the question you are actually curious about, even if it feels a little bold.',
    ],
    ifNot: "If asking feels awkward, start with someone close and a light question. If no one's around today, ask yourself the question and answer it in a note.",
    afterPrompt: 'What did you learn?',
    notes: ['questions'],
  },
  {
    id: 'steelman', kind: 'reflection', name: 'Steelman', scene: 'peak',
    tag: 'Conversation · 5 to 10 minutes',
    ways: ['conversation'], minutes: [5, 10], defaultMinutes: 5,
    builds: ['other_side', 'notice_assumptions'],
    inApp: 'State the strongest version of a view you disagree with, until its holders would say you got it right.',
    goodFor: 'disagreements, divided topics, and decisions with more than one fair side.',
    steps: [
      'Choose a view you disagree with, on a topic or with a person.',
      'Write the best case for it, the way its smartest supporter would put it.',
      'Note what that view gets right, or what its holders care about.',
      'Then decide what you think now. You may not change your mind; you will understand it better.',
    ],
    questions: [
      'What is the strongest case for the other view?',
      'What does it get right?',
      'What would change my mind?',
    ],
    variations: [
      { name: 'Out loud', builds: ['other_side'], text: 'say it to the person, and ask if you got it right.' },
      { name: 'In reverse', builds: ['notice_assumptions'], text: 'write the strongest case against a view you hold.' },
      { name: 'With a friend', builds: ['other_side'], text: 'each of you argues the other side of something you disagree on, then compare.' },
    ],
    deeper: [
      'Steelman a view held by someone you find difficult.',
      'Notice which views you find hardest to state fairly, and why.',
    ],
    ifNot: "If it feels impossible to state a view fairly, ask someone who holds it to explain it, and just listen.",
    afterPrompt: 'What do you understand now that you didn\'t before?',
    notes: ['humility', 'distance'],
  },
  {
    id: 'question_walk', kind: 'activity', name: 'Question Walk', scene: 'sky',
    tag: 'Walking · 10 to 30 minutes',
    ways: ['quiet'], minutes: [10, 15, 20, 30], defaultMinutes: 15, deviceFree: true,
    builds: ['hold_question', 'perspective'],
    inApp: 'Take one question for a walk, with your phone put away, and see what comes.',
    goodFor: 'problems that need room, and people who think best on the move.',
    steps: [
      'Choose one question before you set out.',
      'Put the phone away and walk at an easy pace.',
      'Let the question turn over without forcing an answer.',
      'When your mind wanders, bring the question back.',
      'At the end, stop and say your best answer in one sentence.',
    ],
    questions: ['What is this really about?', 'What would I advise a friend in my place?', 'What matters most here?'],
    variations: [
      { name: 'Indoors', builds: ['hold_question'], text: 'pace a hallway or a room; the walking is what matters.' },
      { name: 'With someone', builds: ['other_side'], text: 'walk with a friend and give each other one question each.' },
      { name: 'First thing', builds: ['hold_question'], text: 'take the question out in the morning, before the day fills your head.' },
    ],
    deeper: [
      'Walk without a question and notice what your mind brings up by itself.',
      'Carry the same question on several walks and notice how the answer changes.',
    ],
    ifNot: "If the question goes round in circles, swap it for a smaller one: what's the next step?",
    care: 'Stay aware of traffic.',
    afterPrompt: 'Your one-sentence answer',
    notes: ['distance'],
  },
  {
    id: 'step_back', kind: 'reflection', name: 'Step Back', scene: 'peak',
    tag: 'Quiet · 5 to 10 minutes',
    ways: ['quiet'], minutes: [5, 10], defaultMinutes: 5,
    builds: ['perspective', 'notice_assumptions'],
    inApp: "Look at a problem as if it were a friend's, or as you'll see it in a year.",
    goodFor: 'hard decisions, conflicts, and moments when feelings run high.',
    steps: [
      'Bring to mind a situation that is bothering you.',
      'Describe it to yourself in the third person, using your own name: "Sam is worried that…"',
      'Ask how it will look in a week, a year and ten years.',
      'Ask what a wise friend would notice that you might be missing.',
      'Choose one next step that fits what matters most.',
    ],
    questions: [
      "How would I see this if it were a friend's problem?",
      'How will this look in a year?',
      'What might I be missing?',
    ],
    variations: [
      { name: 'Fly on the wall', builds: ['perspective'], text: 'picture the scene from a corner of the room, watching yourself and the others.' },
      { name: 'Letter to a friend', builds: ['perspective'], text: 'write the advice you would give a friend in exactly your situation.' },
      { name: 'Ten years on', builds: ['act_on_values'], text: 'write a short note to yourself from ten years from now, about this situation.' },
    ],
    deeper: [
      'Use it in the moment, not only afterwards: a few seconds of distance before you reply.',
      'Notice which situations pull you in closest, and step back from those first.',
    ],
    ifNot: 'If stepping back feels cold, picture someone who cares about you looking at the situation with you.',
    afterPrompt: 'The next step you chose',
    notes: ['distance', 'wisdom_research'],
  },
  {
    id: 'faith_reading', kind: 'reflection', name: 'Reading with Faith', scene: 'lantern',
    tag: 'Reading · 5 to 20 minutes',
    ways: ['faith'], minutes: [5, 10, 15, 20], defaultMinutes: 10, usesPassage: 'faith', faithOnly: true,
    builds: ['read_slowly', 'act_on_values'],
    inApp: 'Read a short passage of Scripture slowly, twice, and listen for what it asks of you today.',
    goodFor: 'people who want wisdom to grow within their faith.',
    steps: [
      'Quiet yourself with a few slow breaths.',
      'Read the passage once, slowly.',
      'Read it again, noticing the word or phrase that stands out.',
      'Sit with that word in silence for a while.',
      'Close with a short prayer of your own, asking how to live it today.',
    ],
    variations: [
      { name: 'Aloud', builds: ['read_slowly'], text: 'read it aloud the second time.' },
      { name: 'Through the day', builds: ['hold_question'], text: 'carry the word that stood out and return to it at midday and evening.' },
      { name: 'Together', builds: ['find_reflection'], text: 'read the same passage with someone, and tell each other the word that stood out.' },
    ],
    deeper: [
      'Read the whole chapter the passage comes from, a little each day.',
      'Keep the words that stand out in a notebook, and read back over them now and then.',
    ],
    ifNot: "If nothing stands out, that's fine. Sit quietly for a moment and close in prayer.",
    afterPrompt: 'The word that stood out',
    notes: ['slow_reading'],
  },
];

// ── First experiences ───────────────────────────────────────────────────────

const FIRST_SESSIONS = [
  {
    id: 'first_reading', name: 'First Reading', way: 'reading', practiceId: 'slow_reading', minutes: 10,
    passageId: 'epictetus_control',
    intro: "Find a quiet minute. Read slowly; there's nothing to get right.",
  },
  {
    id: 'first_review', name: 'First Evening Review', way: 'writing', practiceId: 'evening_review', minutes: 8,
    intro: 'Do this near the end of the day. Answer in your head or in a note; the note stays on this phone.',
  },
  {
    id: 'first_conversation', name: 'First Good Question', way: 'conversation', practiceId: 'good_question', minutes: 0,
    intro: 'Sometime today, ask someone one real question and listen to the whole answer. Come back here afterwards, if you like, and note what you learned.',
  },
  {
    id: 'first_question_walk', name: 'First Question Walk', way: 'quiet', practiceId: 'question_walk', minutes: 15,
    intro: 'Choose one question, put your phone away, and walk at an easy pace. At the end, say your best answer in one sentence.',
  },
  {
    id: 'first_faith_reading', name: 'First Reading with Faith', way: 'faith', practiceId: 'faith_reading', minutes: 10,
    passageId: 'proverbs_4_7',
    intro: 'Quiet yourself with a few slow breaths, then read slowly. There is nothing to get right.',
  },
];

// ── Passages ────────────────────────────────────────────────────────────────
// Short passages from public-domain translations and texts, each with a theme
// and questions. `faith` passages appear only when faith is on.

const PASSAGES = [
  {
    id: 'epictetus_control', theme: 'What is up to you',
    text: 'There are things which are within our power, and there are things which are beyond our power.',
    author: 'Epictetus', work: 'Enchiridion, 1', translator: 'Thomas Wentworth Higginson', year: 1865,
    checked: 'Higginson, The Works of Epictetus (Little, Brown, 1865; 1891 printing).',
    questions: [
      "What in your life right now is up to you, and what isn't?",
      "Where are you spending energy on something that isn't yours to control?",
      'What one thing that is up to you will you act on today?',
    ],
  },
  {
    id: 'epictetus_notions', theme: 'The story you tell',
    text: 'Men are disturbed, not by things, but by the principles and notions which they form concerning things.',
    author: 'Epictetus', work: 'Enchiridion, 5', translator: 'Elizabeth Carter', year: 1758,
    checked: 'Carter, All the Works of Epictetus (1758), in a transcription of the 1758 text; capitals modernized.',
    questions: [
      'What upset you recently?',
      'What did you tell yourself about it?',
      'Is there another way to see it that is just as true?',
    ],
  },
  {
    id: 'marcus_morning', theme: 'Expect difficulty',
    text: 'Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.',
    author: 'Marcus Aurelius', work: 'Meditations, 2.1', translator: 'George Long', year: 1862,
    checked: "Long's translation, in the MIT Internet Classics Archive and Standard Ebooks texts.",
    questions: [
      'Who might test your patience today?',
      "What might be going on for them that you can't see?",
      'How do you want to respond, whatever they do?',
    ],
  },
  {
    id: 'marcus_retreat', theme: 'A retreat within',
    text: 'Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself.',
    author: 'Marcus Aurelius', work: 'Meditations, 4.3', translator: 'George Long', year: 1862,
    checked: "Long's translation, in the MIT Internet Classics Archive text.",
    questions: [
      'Where do you go to get away?',
      'What helps you find quiet without going anywhere?',
      'When today could you take a minute to retreat into yourself?',
    ],
  },
  {
    id: 'marcus_dyed', theme: 'What you dwell on',
    text: 'Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts.',
    author: 'Marcus Aurelius', work: 'Meditations, 5.16', translator: 'George Long', year: 1862,
    checked: "Long's translation, in the Lexundria text.",
    questions: [
      'What thoughts have you been dwelling on lately?',
      'What are they coloring: your mood, your work, how you see people?',
      'What would you rather your mind took its color from?',
    ],
  },
  {
    id: 'marcus_avenge', theme: 'Not becoming them',
    text: 'The best way of avenging thyself is not to become like the wrong doer.',
    author: 'Marcus Aurelius', work: 'Meditations, 6.6', translator: 'George Long', year: 1862,
    checked: "Long's translation, in the Standard Ebooks text.",
    questions: [
      'Who has wronged you, recently or long ago?',
      'What would becoming like them look like?',
      'What would the better response be?',
    ],
  },
  {
    id: 'seneca_time', theme: 'Your time', retold: true,
    text: 'In his first letter to his friend Lucilius, Seneca urged him to take back his time: some of it is taken from us, some is stolen, and some simply slips away. Everything else, he wrote, belongs to others; only our time is our own.',
    author: 'Seneca', work: 'Letters to Lucilius, 1',
    questions: [
      'Where did your time go this week?',
      'What took it without your choosing?',
      'What one hour will you protect this week?',
    ],
  },
  {
    id: 'aristotle_habit', theme: 'We become what we do', retold: true,
    text: 'Aristotle taught that we become just by doing just acts, self-controlled by acting with self-control, and brave by doing brave things, just as builders become builders by building. Character, in his view, grows out of what we repeatedly do.',
    author: 'Aristotle', work: 'Nicomachean Ethics, Book II',
    questions: [
      'Judging by what you do, what kind of person are you becoming?',
      'What small act would build the quality you most want?',
    ],
  },
  {
    id: 'aristotle_swallow', theme: 'A whole life', retold: true,
    text: 'Aristotle said that one swallow does not make a spring, and neither does one fine day. In the same way, one good day or a short time does not make someone happy: happiness, for him, belongs to a whole life.',
    author: 'Aristotle', work: 'Nicomachean Ethics, Book I',
    questions: [
      'What are you judging too quickly, in yourself or someone else?',
      'What would it mean to measure your life in years, not days?',
    ],
  },
  {
    id: 'confucius_knowledge', theme: "Knowing what you don't know",
    text: "The Master said, 'Yû, shall I teach you what knowledge is? When you know a thing, to hold that you know it; and when you do not know a thing, to allow that you do not know it;—this is knowledge.'",
    author: 'Confucius', work: 'Analects, 2.17', translator: 'James Legge', year: 1861,
    checked: "Legge's translation, in the Standard Ebooks text.",
    questions: [
      "What are you sure about that you haven't really checked?",
      'Where would "I don\'t know" be the honest answer?',
    ],
  },
  {
    id: 'confucius_teachers', theme: 'Everyone can teach you',
    text: "The Master said, 'When I walk along with two others, they may serve me as my teachers. I will select their good qualities and follow them, their bad qualities and avoid them.'",
    author: 'Confucius', work: 'Analects, 7.21', translator: 'James Legge', year: 1861,
    checked: "Legge's translation, in a transcription of The Chinese Classics.",
    questions: [
      'Who did you learn from this week, by example or by warning?',
      'What good quality in someone near you would you like to borrow?',
    ],
  },
  {
    id: 'laozi_knows', theme: 'Mastering yourself',
    text: 'He who knows other men is discerning; he who knows himself is intelligent. He who overcomes others is strong; he who overcomes himself is mighty.',
    author: 'Laozi', work: 'Tao Te Ching, 33', translator: 'James Legge', year: 1891,
    checked: "Legge's translation (Sacred Books of the East, vol. 39), in the Sacred Texts transcription.",
    questions: [
      'What do you understand about others that you overlook in yourself?',
      'What in yourself would be worth overcoming?',
    ],
  },
  {
    id: 'thoreau_deliberately', theme: 'Living deliberately',
    text: 'I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.',
    author: 'Henry David Thoreau', work: 'Walden, "Where I Lived, and What I Lived For"', translator: null, year: 1854,
    checked: 'Walden (1854), in published transcriptions.',
    questions: [
      'What would living deliberately look like this week?',
      'What is essential in your life, and what is clutter?',
    ],
  },
  {
    id: 'emerson_concerns', theme: 'Your own course',
    text: 'What I must do is all that concerns me, not what the people think.',
    author: 'Ralph Waldo Emerson', work: 'Self-Reliance', translator: null, year: 1841,
    checked: 'Essays: First Series (1841), in the University of Virginia transcription.',
    questions: [
      'Where are you deciding by what others will think?',
      'What would you do if no one were watching?',
    ],
  },
  {
    id: 'socrates_examined', theme: 'Examining your life',
    text: '…the life which is unexamined is not worth living…',
    author: 'Plato, the words of Socrates', work: 'Apology, 38a', translator: 'Benjamin Jowett', year: 1871,
    checked: "Jowett's translation, in a published reader's transcription.",
    questions: [
      'What do you do every day without asking why?',
      'What question about your life deserves more of your attention?',
    ],
  },
  {
    id: 'franklin_good', theme: 'A good day',
    text: 'Morning question: “What good shall I do this day?” Evening question: “What good have I done to-day?”',
    author: 'Benjamin Franklin', work: 'Autobiography, his daily schedule', translator: null, year: 1791,
    checked: 'The two questions as they appear in the schedule in his Autobiography; the labels are ours.',
    questions: [
      'What good will you do today?',
      'Looking back at yesterday, what good did you do?',
    ],
  },
  {
    id: 'pascal_room', theme: 'Sitting quietly',
    text: '…all the unhappiness of men arises from one single fact, that they cannot stay quietly in their own chamber.',
    author: 'Blaise Pascal', work: 'Pensées, 139', translator: 'W. F. Trotter', year: 1910,
    checked: "Trotter's translation (1910), in published transcriptions of fragment 139.",
    questions: [
      'When did you last sit quietly with nothing to do?',
      'What do you reach for to avoid being alone with your thoughts?',
    ],
  },
  // Faith (shown only when faith is on). American Standard Version (1901).
  {
    id: 'proverbs_4_7', theme: 'Get understanding', faith: true,
    text: 'Wisdom is the principal thing; therefore get wisdom; Yea, with all thy getting get understanding.',
    author: 'Proverbs 4:7', work: 'American Standard Version', translator: null, year: 1901,
    checked: 'American Standard Version (1901), in several published texts.',
    questions: [
      'What would getting understanding look like for you right now?',
      'Where do you need wisdom more than knowledge?',
    ],
  },
  {
    id: 'james_1_19', theme: 'Swift to hear', faith: true,
    text: '…let every man be swift to hear, slow to speak, slow to wrath…',
    author: 'James 1:19', work: 'American Standard Version', translator: null, year: 1901,
    checked: 'American Standard Version (1901), in several published texts.',
    questions: [
      'In which conversation do you most need to be swift to hear?',
      'What helps you be slow to wrath?',
    ],
  },
  {
    id: 'ecclesiastes_3_1', theme: 'A time for everything', faith: true,
    text: 'For everything there is a season, and a time for every purpose under heaven…',
    author: 'Ecclesiastes 3:1', work: 'American Standard Version', translator: null, year: 1901,
    checked: 'American Standard Version (1901), in several published texts.',
    questions: [
      'What season are you in?',
      'What is it a time for, and what is it not a time for?',
    ],
  },
  {
    id: 'psalm_90_12', theme: 'Numbering our days', faith: true,
    text: 'So teach us to number our days, That we may get us a heart of wisdom.',
    author: 'Psalm 90:12', work: 'American Standard Version', translator: null, year: 1901,
    checked: 'American Standard Version (1901), in several published texts.',
    questions: [
      'If you counted your days, what would you give more of them to?',
      'What would a heart of wisdom ask of you this week?',
    ],
  },
].map(p => (p.retold ? p : { ...p, publicDomain: true }));

// ── Everyday tools ──────────────────────────────────────────────────────────

const TOOLS = [
  {
    id: 'question_to_carry', name: 'A Question to Carry', icon: '❔', time: '10 s', kind: 'prompt',
    when: 'at the start of a day or a meeting',
    how: 'Choose one question and carry it with you. Let it shape what you notice.',
    prompts: [
      'What matters most here?',
      'What am I not seeing?',
      'What would I advise a friend to do?',
      'What can I learn from this?',
      "What is mine to do, and what isn't?",
    ],
    pickLabel: 'Choose a question',
    picked: 'Carry it with you: “{word}”',
    builds: ['hold_question'],
  },
  {
    id: 'zoom_out', name: 'Zoom Out', icon: '🔭', time: '30 s', kind: 'steps',
    when: 'something feels huge or urgent',
    how: 'Ask how this will matter in a week, a year and ten years. Then choose a response of the right size.',
    steps: ['How will this matter in a week?', 'In a year?', 'In ten years?', 'What size of response does it deserve?'],
    builds: ['perspective'],
  },
  {
    id: 'fly_on_the_wall', name: 'Fly on the Wall', icon: '🪟', time: '1 min', kind: 'steps',
    when: 'feelings are running high, or you feel stuck in a problem',
    how: 'Picture the situation from the outside, or talk to yourself by name, and ask what you notice from there.',
    steps: [
      'Picture the scene from the outside, as if watching from a corner of the room.',
      'Describe it to yourself in the third person, using your name.',
      'Ask what that person needs, and what a wise friend would say to them.',
    ],
    builds: ['perspective'],
    note: 'distance',
  },
  {
    id: 'say_it_back', name: 'Say It Back', icon: '🔁', time: '1 min', kind: 'steps',
    when: 'you disagree with someone',
    how: "Before you answer, say their view back in a way they'd agree with. Then reply.",
    steps: [
      'Listen to the whole point.',
      'Say it back in a way they\'d agree with: "So you\'re saying…"',
      'Ask if you got it right.',
      'Then give your view.',
    ],
    builds: ['other_side'],
  },
  {
    id: 'name_the_value', name: 'Name the Value', icon: '🧭', time: '20 s', kind: 'name',
    when: 'a choice is in front of you',
    how: 'Ask which of your values this moment calls for, and let it guide your next step.',
    words: ['honesty', 'patience', 'courage', 'kindness', 'fairness', 'loyalty', 'humility', 'discipline'],
    pickLabel: 'The value this moment calls for',
    picked: 'Let {word} guide your next step.',
    pickHint: 'Or name it in your own words.',
    builds: ['act_on_values'],
  },
  {
    id: 'might_be_wrong', name: 'I Might Be Wrong', icon: '🤔', time: '30 s', kind: 'steps',
    when: 'you feel completely sure',
    how: 'Say quietly, "I might be wrong about this." Then name one thing that would change your mind.',
    steps: [
      'Say quietly: "I might be wrong about this."',
      'Name one thing that would change your mind.',
      'Ask a question instead of making a point.',
    ],
    builds: ['notice_assumptions'],
    note: 'humility',
  },
];

// ── Abilities ───────────────────────────────────────────────────────────────

const ABILITIES = [
  {
    id: 'find_reflection', name: 'Find a way of reflecting you enjoy', stage: 'discover',
    daily: 'You have a way of thinking things through that you look forward to: reading, writing, talking or walking.',
    knowWhen: "You come back to it without a reminder, and you'd miss it if you stopped.",
    tryThis: 'Try two ways this week, such as a reading and an evening review. Which would you choose again?',
  },
  {
    id: 'read_slowly', name: 'Read slowly', stage: 'discover',
    daily: 'You can take a short passage and find what matters in it.',
    knowWhen: 'A line from something you read comes back to you later, at the right moment.',
    tryThis: 'Read one passage twice this week, slowly, and carry one line for a day.',
  },
  {
    id: 'learn_from_days', name: 'Learn from your days', stage: 'establish',
    daily: 'You regularly draw a lesson from what happened, good or bad.',
    knowWhen: 'You catch yourself thinking "next time I will…" without being prompted.',
    tryThis: 'Do a few evening reviews this week, then read them together. Which lesson came up more than once?',
  },
  {
    id: 'hold_question', name: 'Hold a question', stage: 'establish',
    daily: 'You can stay with an open question without rushing to an answer.',
    knowWhen: 'You let a decision wait a day when it needs to, and the answer gets clearer.',
    tryThis: 'Carry one question for a whole day and see what you notice.',
  },
  {
    id: 'notice_assumptions', name: 'Notice your assumptions', stage: 'establish',
    daily: "You catch the moments when you're sure of something you haven't checked.",
    knowWhen: 'You say "I might be wrong" and mean it, and you ask before you assume.',
    tryThis: 'Use I Might Be Wrong once this week, when you feel certain.',
  },
  {
    id: 'other_side', name: 'See the other side', stage: 'deepen',
    daily: 'You can state a view you disagree with so fairly that its holders would agree.',
    knowWhen: 'Disagreements turn into conversations more often than arguments.',
    tryThis: 'Steelman one view you disagree with this week.',
  },
  {
    id: 'perspective', name: 'Step back when it matters', stage: 'deepen',
    daily: 'When feelings run high, you can look at a situation from a distance before you act.',
    knowWhen: 'You ask "how will this look in a year?" in the moment, not only afterwards.',
    tryThis: 'Next time something upsets you, use Zoom Out or Fly on the Wall before you respond.',
  },
  {
    id: 'act_on_values', name: 'Act on what matters', stage: 'deepen',
    daily: 'You notice when your choices match or miss your values, and you adjust.',
    knowWhen: 'Hard choices get a little clearer because you know what you care about.',
    tryThis: 'Before one decision this week, name the value it calls for.',
  },
  {
    id: 'choose_inputs', name: 'Choose what you think about', stage: 'embrace',
    daily: 'You choose your own reading and questions, and notice what feeds your thinking and what drains it.',
    knowWhen: 'You keep your own reading list and know why each thing is on it.',
    tryThis: "Choose next week's reading or question yourself.",
  },
  {
    id: 'wisdom_own', name: 'Reflect on your own', stage: 'embrace',
    daily: 'You keep reflecting because you value it, and adapt how as life changes.',
    knowWhen: "Forge's guidance feels optional, and you've reflected without opening the app.",
    tryThis: 'Do one review or reading this week without the app.',
  },
];

const TRIGGERS = {
  'tool:question_to_carry': 'hold_question',
  'tool:zoom_out': 'perspective',
  'tool:fly_on_the_wall': 'perspective',
  'tool:say_it_back': 'other_side',
  'tool:name_the_value': 'act_on_values',
  'tool:might_be_wrong': 'notice_assumptions',
  'feeling:clearer': 'learn_from_days',
  'session:liked': 'find_reflection',
  'session:offApp': 'wisdom_own',
  moment: 'learn_from_days',
};

// ── Understanding ───────────────────────────────────────────────────────────
// The text under each title is the in-app copy, shown with how strong the
// evidence is and the full sources. A note marked `research: false` makes no
// research claim.

const NOTES = [
  {
    id: 'distance', title: 'Stepping back helps you think',
    body: "People tend to reason more wisely about other people's problems than their own. In experiments, asking people to think about their own situation from a distance, as an observer or in the third person, made their reasoning about it wiser: more humble, more open to other views and to compromise. The studies are moderate in size, and how much this carries into daily life is still being studied.",
    evidence: 'moderate, from three experiments with about 700 people and related studies.',
    sources: [
      "Grossmann, I., & Kross, E. (2014). Exploring Solomon's paradox: self-distancing eliminates the self-other asymmetry in wise reasoning about close relationships in younger and older adults. Psychological Science, 25(8), 1571–1580.",
      'Kross, E., & Ayduk, O. (2011). Making meaning out of negative experiences by self-distancing. Current Directions in Psychological Science, 20(3), 187–191.',
    ],
  },
  {
    id: 'learning_reflection', title: 'Reflecting on what you learned',
    body: "In one set of studies, people who spent the end of a training day reflecting on what they had learned later performed better than people who spent the same time practicing. The studies are about learning at work and appear in a working paper rather than a journal, so treat this as promising, not settled. It suggests that looking back is part of learning, not time taken from it.",
    evidence: 'limited, from a field experiment and laboratory studies published as a working paper.',
    sources: [
      'Di Stefano, G., Gino, F., Pisano, G. P., & Staats, B. R. Learning by thinking: how reflection can spur progress along the learning curve. Harvard Business School Working Paper 14-093 (first circulated 2014; revised 2023).',
    ],
  },
  {
    id: 'writing', title: 'Writing to think',
    body: "Writing about experiences, especially hard ones, has been studied for decades. On average the benefits are small, and they vary a lot between people and studies. Many people still find that writing helps them work out what they think. It isn't a substitute for support when something is weighing on you.",
    evidence: 'small and mixed, from a meta-analysis of 146 randomized studies.',
    sources: [
      'Pennebaker, J. W., & Beall, S. K. (1986). Confronting a traumatic event: toward an understanding of inhibition and disease. Journal of Abnormal Psychology, 95(3), 274–281.',
      'Frattaroli, J. (2006). Experimental disclosure and its moderators: a meta-analysis. Psychological Bulletin, 132(6), 823–865.',
    ],
  },
  {
    id: 'humility', title: "Knowing what you don't know",
    body: 'Intellectual humility means recognizing that your views might be wrong. In studies, people who score higher on it tend to notice the difference between strong and weak arguments, and judge people less harshly for holding different views. Most of this research is correlational, so it shows a link, not proof that humility causes better judgment.',
    evidence: 'moderate for the link, from four studies; limited for cause and effect.',
    sources: [
      'Leary, M. R., et al. (2017). Cognitive and interpersonal features of intellectual humility. Personality and Social Psychology Bulletin, 43(6), 793–813.',
    ],
  },
  {
    id: 'questions', title: 'Asking good questions',
    body: 'In studies of conversations, people who asked more questions, especially follow-up questions, were liked more by their partners. Questions are also how we learn what other people know. The research is mostly about conversations between strangers, and one of its analyses has been debated, so real relationships may differ.',
    evidence: 'moderate, from several studies; one analysis has been disputed.',
    sources: [
      "Huang, K., Yeomans, M., Brooks, A. W., Minson, J., & Gino, F. (2017). It doesn't hurt to ask: question-asking increases liking. Journal of Personality and Social Psychology, 113(3), 430–452.",
    ],
  },
  {
    id: 'evening_review_history', title: 'An old practice', research: false,
    body: 'Looking back over the day is ancient. Seneca described reviewing each day before sleep, and Benjamin Franklin asked himself each evening, "What good have I done to-day?" It\'s a tradition, not a research finding, and it has lasted because people found it useful.',
    evidence: 'none needed; this is history, not a research claim.',
    sources: [
      'Seneca, On Anger (De Ira), Book 3, chapter 36.',
      'Benjamin Franklin, Autobiography (written 1771–1790), his daily schedule.',
    ],
  },
  {
    id: 'wisdom_research', title: "What wisdom research does and doesn't show",
    body: 'Psychologists who study wisdom broadly agree on a few common elements: recognizing the limits of what you know, considering other perspectives, and looking for ways to balance different interests. In a diary study, how wisely people reasoned varied more from one situation to the next than from one person to another, which suggests the right conditions can bring these habits out. Whether practicing them makes people wiser over the long run is not yet known.',
    evidence: 'moderate for the common elements, from an expert consensus; one diary study for the variation; unknown for long-term training.',
    sources: [
      'Grossmann, I., et al. (2020). The science of wisdom in a polarized world: knowns and unknowns. Psychological Inquiry, 31(2), 103–133.',
      'Grossmann, I., Gerlach, T. M., & Denissen, J. J. A. (2016). Wise reasoning in the face of everyday life challenges. Social Psychological and Personality Science, 7(7), 611–622.',
    ],
  },
  {
    id: 'rumination', title: 'Reflection or rumination?',
    body: 'Reflection looks for understanding and a next step. Rumination circles the same painful thoughts without moving, and research links it with low mood. If a review keeps pulling you into the same worry, stop, do something absorbing or physical, and come back to it another day, or talk it through with someone.',
    evidence: 'moderate, from clinical and laboratory research.',
    sources: [
      'Nolen-Hoeksema, S., Wisco, B. E., & Lyubomirsky, S. (2008). Rethinking rumination. Perspectives on Psychological Science, 3(5), 400–424.',
      'Watkins, E. R. (2008). Constructive and unconstructive repetitive thought. Psychological Bulletin, 134(2), 163–206.',
    ],
  },
  {
    id: 'slow_reading', title: 'Why read slowly', research: false,
    body: "There's little research on slow reading for wisdom, and we won't pretend otherwise. The case for it is practical: a short passage read closely, and returned to, has time to connect with your own life. Many traditions, from monastic reading to commonplace books, have worked this way.",
    evidence: 'none; a practical tradition, not a research claim.',
    sources: [],
  },
];

// ── After a practice ────────────────────────────────────────────────────────

const FEELINGS = [
  { id: 'clearer', label: 'Clearer', reply: 'Good to notice. Clarity is worth coming back to.' },
  {
    id: 'same', label: 'About the same', reply: 'Common. Some reflections only make sense days later.',
    offerText: 'Keep going, or try another way to reflect.',
    actions: [{ label: 'Another way to practice', to: 'ways' }],
  },
  {
    id: 'stuck', label: 'Stuck', reply: "That's part of thinking hard about something. Try another angle, or let it rest and come back to it.",
    offerText: 'A different angle on the same question.',
    actions: [{ label: 'Zoom Out', to: 'tool:zoom_out' }, { label: 'Step Back', to: 'practice:step_back' }],
  },
  {
    id: 'restless', label: 'Restless', reply: "Sitting with words isn't for every day.",
    offerText: 'Thinking on the move.',
    actions: [{ label: 'Question Walk', to: 'practice:question_walk' }],
  },
  {
    id: 'bored', label: 'Bored', reply: 'Boredom is worth noticing too.',
    offerText: 'A variation, or another way to reflect.',
    actions: [{ label: 'See variations', to: 'variations' }, { label: 'Another way to practice', to: 'ways' }],
  },
  {
    id: 'stirred', label: 'Stirred up', reply: 'Thanks for saying so. Reflection can bring things up, and you can stop any time.',
    offerText: 'Something absorbing or physical for a while, then come back to it another day, or talk it through with someone.',
    note: 'rumination',
  },
];

const REASONS = [
  { id: 'decisions', label: 'Decisions' },
  { id: 'work', label: 'Work' },
  { id: 'relationships', label: 'Relationships' },
  { id: 'reading', label: 'Reading more' },
  { id: 'faith', label: 'Faith', faithOnly: true },
  { id: 'just_me', label: 'Just for me' },
];

const SAFETY = {
  practice: 'The Pursuit of Wisdom is a practice, not therapy.',
  support: 'If reflecting brings up painful memories or feelings that stay with you, talk to someone you trust or a professional.',
  stop: 'Stop if reflection keeps circling the same painful thoughts, and do something absorbing or physical instead.',
  specificTitle: 'Reflection and notes',
  specific: [
    'A lighter question is always a fine choice.',
    'If a review turns into blaming yourself, stop at one lesson and one next step.',
    'Your notes are private and stay on this phone.',
    'On question walks, stay aware of traffic.',
  ],
};

const FIELD_PRACTICES = [
  { id: 'question_week', name: 'A question for the week', week: 'Carry one question all week and note what you notice.', reasons: ['decisions', 'just_me'], builds: ['hold_question'] },
  { id: 'say_it_back_week', name: 'Say it back', week: "In every disagreement this week, say the other view back before you answer.", reasons: ['work', 'relationships'], builds: ['other_side'] },
  { id: 'review_week', name: 'Three reviews', week: 'A few evening reviews in a week, then read them together.', reasons: ['work', 'just_me'], builds: ['learn_from_days'] },
  { id: 'elder_week', name: 'Ask an elder', week: 'Ask someone older one real question about what they have learned.', reasons: ['relationships'], builds: ['other_side'] },
  { id: 'value_week', name: 'One value', week: 'Choose one value and look for one chance a day to act on it.', reasons: ['decisions', 'faith'], builds: ['act_on_values'] },
];

export default {
  id: 'wisdom',
  name: 'The Pursuit of Wisdom',
  shortName: 'Wisdom',
  emoji: '📜',
  area: 'wisdom',
  accent: '#F2C879',
  accentStrong: '#E0A53E',
  scene: 'peak',
  // How the Path is drawn: its abilities are stations on an ink trail.
  look: 'ink',
  completionWord: 'unhurried',
  time: 'A few unhurried minutes, a few times a week',
  contentStatus: 'approved',
  sourcesVerified: true,
  passagesVerified: true,
  available: true,
  promise: 'Practices for thinking clearly, learning from life and from great ideas, and acting on what matters to you.',
  skills: [
    'reading slowly and well',
    'learning from your own days',
    'seeing more than one side',
    'stepping back when it matters',
    'living by your values',
  ],
  howItWorks: 'Choose a way to practice that you enjoy: reading, writing, conversation or quiet reflection. A few unhurried minutes a few times a week is plenty. No streaks, no XP, nothing to lose.',
  honest: "Wisdom grows slowly and can't be measured. These practices give it room; what you take from them is yours.",
  forYou: "For anyone who wants to think more clearly and live more deliberately. Reflection can bring up hard memories or feelings: go gently, and talk to someone you trust or a professional if something weighs on you. If you're in crisis, contact emergency services or a crisis line; in the US, call or text 988.",
  reasonsWord: 'wisdom',
  ways: WAYS,
  practices: PRACTICES,
  firstSessions: FIRST_SESSIONS,
  passages: PASSAGES,
  tools: TOOLS,
  abilities: ABILITIES,
  triggers: TRIGGERS,
  notes: NOTES,
  feelings: FEELINGS,
  reasons: REASONS,
  rhythm: {
    question: 'How often feels sustainable?',
    hint: 'A few unhurried minutes is plenty.',
    options: [{ id: 'daily', label: 'Daily' }, { id: 'few', label: 'A few times a week' }, { id: 'weekly', label: 'Weekly' }, { id: 'flex', label: 'When I like' }],
  },
  plan: {
    anchors: ['morning coffee', 'lunch', 'dinner', 'getting into bed'],
    places: ['at the kitchen table', 'in a quiet corner', 'at my desk', 'outside'],
    minutes: [5, 10, 15, 20],
  },
  welcomeBack: { main: 'Start with one short passage', mainTo: 'practice:slow_reading', mainMinutes: 5 },
  stuck: {
    nothing: "That's common. Wisdom tends to show up later, in a decision or a conversation. Your notes and moments are here if they help. Or try another way.",
  },
  safety: SAFETY,
  fieldPractices: FIELD_PRACTICES,
};
