/**
 * TEST FIXTURE, not app content. An outline of a Focus Path in the shared
 * Path format, using only practice kinds this build can run, to check that an
 * attention Path needs content and no framework code.
 */
export default {
  id: 'focus_outline', name: 'Train Your Attention', shortName: 'Focus', emoji: '🎯',
  area: 'attention', accent: '#7DD3FC', scene: 'sky', time: 'A few focused blocks a week',
  contentStatus: 'outline', sourcesVerified: false, available: true,
  promise: 'Practices for giving one thing your full attention.',
  skills: ['single-tasking', 'noticing distraction', 'protecting focus time'],
  howItWorks: 'Choose a way that suits your days. No streaks, no XP, nothing to lose.',
  honest: 'Attention wanders; that is normal. These practices give it a place to come back to.',
  forYou: 'For anyone who wants more focus. In the US, call or text 988 in a crisis.',
  ways: [
    { id: 'work', name: 'Deep work', icon: '💻', suits: 'do focused work', practices: ['focus_block'], first: 'first_block', tryLabel: 'Try a focus block · 25 min', verb: 'focus' },
    { id: 'quiet', name: 'Quiet attention', icon: '🕯️', suits: 'like short sits', practices: ['one_point'], first: 'first_point', tryLabel: 'Try one point · 5 min', verb: 'sit' },
  ],
  practices: [
    {
      id: 'focus_block', kind: 'activity', name: 'Focus Block', scene: 'sky', tag: 'Work · 25 to 50 minutes',
      ways: ['work'], minutes: [25, 50], defaultMinutes: 25, deviceFree: true,
      inApp: 'One task, one block of time, phone away.', goodFor: 'work that needs depth.',
      steps: ['Choose one task.', 'Put the phone away.', 'Work until the time is up.'],
      variations: [{ name: 'Short', text: 'fifteen minutes.' }, { name: 'Paired', text: 'work alongside someone.' }],
      deeper: ['Notice what pulls you away, and remove it next time.'],
    },
    {
      id: 'one_point', kind: 'guided', name: 'One Point', scene: 'lantern', tag: 'Sitting · 3 to 10 minutes',
      ways: ['quiet'], minutes: [3, 5, 10], defaultMinutes: 5, returnCue: 2,
      inApp: 'Rest your attention on one point, and return when it wanders.', goodFor: 'training the return.',
      steps: ['Choose one point to look at.', 'Rest your attention there.', 'When it wanders, come back.', 'Let the session end.'],
      variations: [{ name: 'Sound', text: 'one sound instead of a point.' }, { name: 'Breath', text: 'the breath at the nose.' }],
      deeper: ['Return more gently each time.'],
    },
  ],
  firstSessions: [
    { id: 'first_block', name: 'First Focus Block', way: 'work', practiceId: 'focus_block', minutes: 25, intro: 'One task. Phone away.' },
    { id: 'first_point', name: 'First Point', way: 'quiet', practiceId: 'one_point', minutes: 5, intro: 'Nothing to get right.', phases: [{ at: 0, text: 'Choose a point.' }, { at: 120, text: 'Come back when you wander.' }] },
  ],
  tools: [{ id: 'one_tab', name: 'One Tab', icon: '🗂️', time: '10 s', kind: 'steps', when: 'starting work', how: 'Close everything but the task.', steps: ['Close the other tabs.', 'Begin.'], builds: ['single_task'] }],
  abilities: [
    { id: 'find_focus', name: 'Find focus you enjoy', stage: 'discover', daily: 'A way of focusing you like.', knowWhen: 'You reach for it.', tryThis: 'Try both ways.' },
    { id: 'notice_pull', name: 'Notice the pull', stage: 'discover', daily: 'You notice distraction arriving.', knowWhen: 'You catch the reach for the phone.', tryThis: 'Count the reaches once.' },
    { id: 'single_task', name: 'Single-task', stage: 'establish', daily: 'One thing at a time.', knowWhen: 'You finish before switching.', tryThis: 'One Tab, twice.' },
    { id: 'return', name: 'Return gently', stage: 'establish', daily: 'You come back without scolding.', knowWhen: 'Returning feels ordinary.', tryThis: 'One Point, three times.' },
    { id: 'protect', name: 'Protect focus time', stage: 'deepen', daily: 'You guard time for deep work.', knowWhen: 'Others know your focus hours.', tryThis: 'Block one hour.' },
    { id: 'focus_own', name: 'Focus on your own', stage: 'embrace', daily: 'Your own routines.', knowWhen: 'The app is optional.', tryThis: 'Plan a week yourself.' },
  ],
  triggers: { 'tool:one_tab': 'single_task', 'session:liked': 'find_focus' },
  notes: [
    { id: 'switching', title: 'Switching costs', body: 'Switching tasks takes time to recover from.', evidence: 'moderate.', sources: [] },
    { id: 'wandering', title: 'Minds wander', body: 'Wandering is normal.', evidence: 'strong.', sources: [] },
    { id: 'phones', title: 'Phones nearby', body: 'A visible phone can pull attention.', evidence: 'mixed.', sources: [] },
    { id: 'breaks', title: 'Breaks help', body: 'Short breaks can restore focus.', evidence: 'limited.', sources: [] },
  ],
  feelings: [
    { id: 'clear', label: 'Clear', reply: 'Good to notice.' },
    { id: 'same', label: 'About the same', reply: 'Common.' },
    { id: 'scattered', label: 'Scattered', reply: 'Try a shorter block.', actions: [{ label: 'One Tab', to: 'tool:one_tab' }] },
    { id: 'bored', label: 'Bored', reply: 'Try a variation.', actions: [{ label: 'See variations', to: 'variations' }] },
  ],
  reasons: [{ id: 'work', label: 'Work' }, { id: 'study', label: 'Study' }, { id: 'just_me', label: 'Just for me' }],
  rhythm: { question: 'How often?', hint: 'A few blocks a week.', options: [{ id: 'few', label: 'A few times a week' }, { id: 'most', label: 'Most days' }] },
  plan: { anchors: ['morning coffee', 'lunch'], places: ['at my desk', 'in the library'], minutes: [25, 50] },
  safety: { practice: 'A practice, not treatment.', support: 'Talk to a professional if focus problems affect your life.', stop: 'Stop if it becomes distressing.' },
};
