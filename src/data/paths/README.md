# Paths of Growth

Every Path is content in one shared format. The screens, the engine and the
progression are the same for every Path; nothing in them names a Path.

| File | What it holds |
| --- | --- |
| `framework.js` | What every Path shares: the four stages, the areas of life, practice and tool kinds, rhythm, the plan sentence, the journey, and the lines the framework speaks. Imports nothing. |
| `calmMind.js`, `recovery.js`, `wisdom.js` | One Path each, as a default export in the shared format. Import nothing. |
| `index.js` | The library: every Path, ordered by area of life. No Path is default or featured. |
| `../../utils/pathSpec.js` | The format, checked: `validatePathSpec(spec)` returns a list of problems. |
| `../../utils/paths.js` | The engine: state, focus, stages, milestones, when Forge asks. Reads content from the Path passed in. |

## Adding a Path

1. Write a module beside these, in the same shape (the Recovery and Wisdom
   modules are the most complete examples). Set `contentStatus: 'draft'` and
   `sourcesVerified: false` until the content is approved and its sources are
   checked.
2. Add it to `index.js`.
3. Run `node tests/run.mjs paths-unit`. The format check runs on every Path in
   the library; an empty list of problems means the Path needs no new code.

## Sources and passages

- Every Understanding note shows its evidence line and full sources in the
  app. Once `sourcesVerified` is true, the format check refuses a note that
  makes a research claim without a source; a note that makes none says so with
  `research: false`.
- A passage is either quoted or retold. A quotation is public domain in the US
  and wherever protection lasts 70 years after the translator's death, and,
  once `passagesVerified` is true, names what its wording was checked against
  in `checked`. Where the wording can't be checked, or the translation is
  still protected somewhere, the passage is retold in our own words with
  `retold: true`, and the app says "retold in our words".
- Scripture is quoted from the American Standard Version (1901). The King
  James Version carries Crown rights in the UK.

A Path whose practices use a kind with no runner yet (`workout`, for Develop a
Strong Body) passes the check as an outline (`validatePathSpec(spec, {
runnable: false })`) but cannot be made available until that runner exists.
`tests/fixtures/paths/strongBody.js` is such an outline, kept for the tests.

## What every Path must keep

- Enjoyment first; choice, never a schedule; one practice can be enough.
- Nothing is unlocked, scored or lost: no XP, no streaks, no counts that gate.
  A stage changes only when the person chooses to move, forward or back.
  The abilities they recognize in themselves can prompt an offer, which
  "Not now" puts away; Forge never moves a stage itself. Milestones follow
  what the person recognizes and chooses, never a count of sessions.
- No answer is ever required. An ability question left unanswered counts
  as asked, so it waits its week rather than returning after every practice.
- Honest claims, with the strength of the evidence named.
- Everything optional; notes and moments stay on the phone.
- A crisis line in "Is this for you?", and safety that says when to stop.

The format check refuses the worst breaches of these (promised benefits, XP or
streak language, a Path marked default or featured).
