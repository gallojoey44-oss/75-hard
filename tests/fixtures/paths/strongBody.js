/**
 * TEST FIXTURE, not app content. An outline of "Develop a Strong Body" in the
 * shared Path format, used to check that a physical-training Path fits the
 * framework without redesign. Its practices are `workout` practices, which
 * have no runner in this build, so it cannot be made available yet.
 */
const block = (name, sets, reps, rest = 60) => ({ name, sets, reps, rest });

export default {
  id: 'strong_body', name: 'Develop a Strong Body', shortName: 'Strong Body', emoji: '💪',
  area: 'body', accent: '#F59E8B', accentStrong: '#EF7A63', scene: 'peak',
  time: 'Two or three short workouts a week',
  contentStatus: 'outline', sourcesVerified: false, available: false,
  promise: 'Practices for building strength you can use, at a pace you can keep.',
  skills: ['moving with good form', 'progressing gradually', 'recovering between sessions'],
  howItWorks: 'Choose where you like to train. Two or three short workouts a week is plenty. No streaks, no XP, nothing to lose.',
  honest: 'Strength comes slowly and unevenly. These workouts give it room.',
  forYou: 'For anyone who wants to get stronger. Check with a doctor first if you have a heart condition or an injury. In the US, call or text 988 in a crisis.',
  reasonsWord: 'strength',
  ways: [
    { id: 'home', name: 'At home', icon: '🏠', suits: 'want to train without equipment', practices: ['full_body'], first: 'first_home', tryLabel: 'Try a home workout · 15 min', verb: 'train' },
    { id: 'gym', name: 'At the gym', icon: '🏋️', suits: 'have weights to hand', practices: ['strength_basics'], first: 'first_gym', tryLabel: 'Try the basics · 30 min', verb: 'lift' },
    { id: 'everyday', name: 'Everyday movement', icon: '🚶', suits: "don't want workouts at all", practices: [], first: null, tryLabel: 'Just the everyday tools', verb: 'move' },
  ],
  practices: [
    {
      id: 'full_body', kind: 'workout', name: 'Full-Body Basics', scene: 'peak', tag: 'Home · 15 to 30 minutes',
      ways: ['home'], minutes: [15, 20, 30], defaultMinutes: 15,
      inApp: 'Squats, push-ups and rows, done slowly and well.', goodFor: 'starting out, and keeping a base of strength.',
      steps: ['Warm up for three minutes.', 'Work through the blocks at an easy pace.', 'Stop each set two or three reps short of failure.'],
      blocks: [block('Squat', 3, 10), block('Push-up (incline is fine)', 3, 8), block('Backpack row', 3, 10)],
      variations: [{ name: 'Shorter', text: 'two sets of each.' }, { name: 'Harder', text: 'slow the lowering to three seconds.' }],
      deeper: ['Add a rep or two when the last set feels easy.'],
    },
    {
      id: 'strength_basics', kind: 'workout', name: 'Strength Basics', scene: 'peak', tag: 'Gym · 30 to 45 minutes',
      ways: ['gym'], minutes: [30, 45], defaultMinutes: 30,
      inApp: 'Three big lifts with plenty of rest.', goodFor: 'building strength steadily with weights.',
      steps: ['Warm up with light sets.', 'Do the working sets with good form.', 'Rest fully between sets.'],
      blocks: [block('Goblet squat', 3, 8, 90), block('Dumbbell press', 3, 8, 90), block('Cable row', 3, 10, 90)],
      variations: [{ name: 'Machines', text: 'use machines while learning the movements.' }, { name: 'Supersets', text: 'pair two lifts to save time.' }],
      deeper: ['Keep a simple log and add weight slowly.'],
    },
  ],
  firstSessions: [
    { id: 'first_home', name: 'First Home Workout', way: 'home', practiceId: 'full_body', minutes: 15, intro: 'Go gently. Stop well short of failure.' },
    { id: 'first_gym', name: 'First Gym Session', way: 'gym', practiceId: 'strength_basics', minutes: 30, intro: 'Light weights today; learn the movements.' },
  ],
  tools: [
    { id: 'stairs', name: 'Take the Stairs', icon: '🪜', time: '1 min', kind: 'steps', when: 'when there is a choice', how: 'Take the stairs at an easy pace.', steps: ['Choose the stairs.', 'Climb at an easy pace.'], builds: ['move_often'] },
    { id: 'carry', name: 'Carry It', icon: '🛍️', time: '1 min', kind: 'steps', when: 'carrying shopping', how: 'Carry with a tall posture, one bag in each hand.', steps: ['Stand tall.', 'Carry evenly.'], builds: ['strength_in_life'] },
  ],
  abilities: [
    { id: 'find_training', name: 'Find training you enjoy', stage: 'discover', daily: 'You look forward to a workout.', knowWhen: 'You come back to it unprompted.', tryThis: 'Try both ways this week.' },
    { id: 'good_form', name: 'Move with good form', stage: 'discover', daily: 'You know how each movement should feel.', knowWhen: 'You correct your form without thinking.', tryThis: 'Film one set and watch it.' },
    { id: 'move_often', name: 'Move often', stage: 'establish', daily: 'You move through the day without planning it.', knowWhen: 'Stairs feel like the default.', tryThis: 'Take the stairs all week.' },
    { id: 'progress', name: 'Progress gradually', stage: 'establish', daily: 'You add a little when it is easy.', knowWhen: 'You add reps without rushing.', tryThis: 'Add one rep to one set.' },
    { id: 'strength_in_life', name: 'Use your strength', stage: 'deepen', daily: 'Everyday loads feel easier.', knowWhen: 'You carry shopping without thinking about it.', tryThis: 'Notice one task that got easier.' },
    { id: 'train_own', name: 'Train on your own', stage: 'embrace', daily: 'You plan your own training.', knowWhen: 'The app feels optional.', tryThis: 'Plan next week yourself.' },
  ],
  triggers: { 'tool:stairs': 'move_often', 'tool:carry': 'strength_in_life', 'session:liked': 'find_training' },
  notes: [
    { id: 'progression', title: 'Small steps', body: 'Strength grows when the load rises gradually.', evidence: 'strong.', sources: [] },
    { id: 'rest', title: 'Rest matters', body: 'Muscles adapt between sessions.', evidence: 'strong.', sources: [] },
    { id: 'form', title: 'Form first', body: 'Learning the movement comes before load.', evidence: 'practical.', sources: [] },
    { id: 'any_amount', title: 'Some is good', body: 'Even a little strength training is linked with health benefits.', evidence: 'moderate.', sources: [] },
  ],
  feelings: [
    { id: 'strong', label: 'Strong', reply: 'Good to notice.' },
    { id: 'same', label: 'About the same', reply: 'Common at first.', actions: [{ label: 'Another way', to: 'ways' }] },
    { id: 'sore', label: 'Sore', reply: 'Some soreness is normal. Go lighter next time.' },
    { id: 'bored', label: 'Bored', reply: 'Try a variation.', actions: [{ label: 'See variations', to: 'variations' }] },
  ],
  reasons: [{ id: 'health', label: 'Health' }, { id: 'sport', label: 'Sport' }, { id: 'just_me', label: 'Just for me' }],
  rhythm: { question: 'How often feels sustainable?', hint: 'Two a week is plenty.', options: [{ id: '2', label: '2' }, { id: '3', label: '3' }] },
  plan: { anchors: ['work', 'the school run'], places: ['at home', 'at the gym'], minutes: [15, 30] },
  safety: { practice: 'This is a practice, not medical advice.', support: 'See a doctor first with a heart condition or injury.', stop: 'Stop if you feel pain, dizziness or chest discomfort.' },
};
