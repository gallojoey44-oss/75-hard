/**
 * TEST FIXTURE, not app content. An outline of a Character Path in the shared
 * Path format: reflections and small acts, to check that a character Path
 * needs content and no framework code.
 */
export default {
  id: 'character_outline', name: 'Build Good Character', shortName: 'Character', emoji: '🧭',
  area: 'character', accent: '#C4B5FD', scene: 'lantern', time: 'A small act and a short review, a few times a week',
  contentStatus: 'outline', sourcesVerified: false, available: true,
  promise: 'Practices for living by the values you choose.',
  skills: ['naming your values', 'small acts of courage and kindness', 'honest review'],
  howItWorks: 'Choose a value and practice it in small ways. No streaks, no XP, nothing to lose.',
  honest: 'Character shows in choices over years. These practices give it room.',
  forYou: 'For anyone who wants to live more by their values. In the US, call or text 988 in a crisis.',
  ways: [
    { id: 'acts', name: 'Small acts', icon: '🤝', suits: 'learn by doing', practices: ['kind_act'], first: 'first_act', tryLabel: 'Try one kind act · today', verb: 'do one kind act', untimed: true },
    { id: 'review', name: 'Review', icon: '📝', suits: 'think best on paper', practices: ['virtue_review'], first: 'first_review', tryLabel: 'Try a review · 5 min', verb: 'review' },
  ],
  practices: [
    {
      id: 'kind_act', kind: 'activity', name: 'One Kind Act', scene: 'sky', tag: 'Any time today',
      ways: ['acts'], minutes: [], defaultMinutes: 0,
      inApp: 'Do one kind thing for someone today, without being asked.', goodFor: 'practicing kindness in ordinary days.',
      steps: ['Notice someone who could use a hand.', 'Do one small kind thing.', 'Let it go without needing thanks.'],
      questions: ['Who could use a hand today?', 'What small thing would help?'],
      variations: [{ name: 'Anonymous', text: 'do it without being seen.' }, { name: 'Stranger', text: 'for someone you do not know.' }],
      deeper: ['Notice who you overlook.'], afterPrompt: 'What did you do?',
    },
    {
      id: 'virtue_review', kind: 'reflection', name: 'Value Review', scene: 'lantern', tag: 'Writing · 5 to 10 minutes',
      ways: ['review'], minutes: [5, 10], defaultMinutes: 5,
      inApp: 'Look back at one value, and one choice that matched or missed it.', goodFor: 'learning from your own choices.',
      steps: ['Choose a value.', 'Recall one choice from today.', 'Note what you would keep or change.'],
      questions: ['Where did I live this value today?', 'Where did I miss it?'],
      variations: [{ name: 'Weekly', text: 'once a week, for the whole week.' }, { name: 'One line', text: 'just one sentence.' }],
      deeper: ['Notice patterns across weeks.'], afterPrompt: 'One thing to keep or change',
    },
  ],
  firstSessions: [
    { id: 'first_act', name: 'First Kind Act', way: 'acts', practiceId: 'kind_act', minutes: 0, intro: 'Sometime today, one small kind thing.' },
    { id: 'first_review', name: 'First Review', way: 'review', practiceId: 'virtue_review', minutes: 5, intro: 'Choose one value and look back kindly.' },
  ],
  tools: [{ id: 'name_value', name: 'Name the Value', icon: '🧭', time: '20 s', kind: 'name', when: 'a choice is in front of you', how: 'Name the value this moment calls for.', words: ['honesty', 'courage', 'kindness', 'fairness', 'patience'], builds: ['act_on_values'] }],
  abilities: [
    { id: 'name_values', name: 'Name your values', stage: 'discover', daily: 'You can say what matters to you.', knowWhen: 'It comes easily.', tryThis: 'Write three values.' },
    { id: 'enjoy_kindness', name: 'Enjoy small kindnesses', stage: 'discover', daily: 'Kind acts feel good to do.', knowWhen: 'You look for chances.', tryThis: 'One kind act.' },
    { id: 'act_on_values', name: 'Act on your values', stage: 'establish', daily: 'Choices follow values.', knowWhen: 'Hard choices get clearer.', tryThis: 'Name the value once.' },
    { id: 'honest_review', name: 'Review honestly', stage: 'establish', daily: 'You look back kindly and truthfully.', knowWhen: 'You learn without blame.', tryThis: 'Two reviews this week.' },
    { id: 'courage', name: 'Small courage', stage: 'deepen', daily: 'You say the true thing kindly.', knowWhen: 'You speak up when it matters.', tryThis: 'One honest conversation.' },
    { id: 'character_own', name: 'On your own', stage: 'embrace', daily: 'Your own practice.', knowWhen: 'The app is optional.', tryThis: 'Choose next week yourself.' },
  ],
  triggers: { 'tool:name_value': 'act_on_values', 'session:liked': 'enjoy_kindness' },
  notes: [
    { id: 'habits', title: 'Character as habit', body: 'Aristotle thought we become what we repeatedly do.', evidence: 'tradition.', sources: [] },
    { id: 'kindness', title: 'Kindness', body: 'Small kind acts are linked with wellbeing for the giver.', evidence: 'moderate.', sources: [] },
    { id: 'values', title: 'Values', body: 'Naming values can guide choices.', evidence: 'limited.', sources: [] },
    { id: 'self_compassion', title: 'Kind review', body: 'Reviewing kindly helps people learn from mistakes.', evidence: 'moderate.', sources: [] },
  ],
  feelings: [
    { id: 'good', label: 'Good', reply: 'Good to notice.' },
    { id: 'same', label: 'About the same', reply: 'Common.' },
    { id: 'awkward', label: 'Awkward', reply: 'New things often are.', actions: [{ label: 'Another way', to: 'ways' }] },
    { id: 'bored', label: 'Bored', reply: 'Try a variation.', actions: [{ label: 'See variations', to: 'variations' }] },
  ],
  reasons: [{ id: 'family', label: 'Family' }, { id: 'work', label: 'Work' }, { id: 'just_me', label: 'Just for me' }],
  rhythm: { question: 'How often?', hint: 'A few times a week.', options: [{ id: 'few', label: 'A few times a week' }, { id: 'weekly', label: 'Weekly' }] },
  plan: { anchors: ['dinner', 'lunch'], places: ['at home', 'at work'], minutes: [5, 10] },
  safety: { practice: 'A practice, not therapy.', support: 'Talk to someone you trust if something weighs on you.', stop: 'Stop if review turns into self-blame.' },
};
