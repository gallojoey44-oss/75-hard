# Paths of Growth: content

Each Path is one module here, in one shared shape, checked by
`src/utils/pathSpec.js`. Adding a Path is writing a module and listing it in
`index.js`; the screens need no new code.

## A Path is a skill tree

- **One root** (`kind: 'root'`, tier 0): finding a way into the practice that
  the person enjoys.
- **Three branches** (`branches`, names shown on the tree), each with four
  skills at tiers 1 to 4. Tier 1 is a technique: something to do, so every
  branch starts concrete.
- **One mastery skill** (`kind: 'mastery'`, tier 5) that builds on the top
  skill of all three branches.
- `requires` lists the skills a skill builds on: the skill below it in its own
  branch, and sometimes a skill from a neighbouring branch one tier down.

A skill opens once every skill it builds on is recognized. People recognize
skills themselves ("That's me now"), when they are true in their own life:
nothing opens with time, sessions, minutes or counts, and there is no XP, no
streak and nothing to lose. Every skill can be read at any time, and nothing on
the tree is needed to practice or to read the guide.

## Every skill says four things

| Field      | Heading                | What it holds                                    |
| ---------- | ---------------------- | ------------------------------------------------ |
| `meaning`  | What it means          | the skill, in a sentence                         |
| `develop`  | How to develop it      | one concrete thing to try in real life           |
| `enjoy`    | Make it enjoyable      | a specific way to make practicing it a pleasure  |
| `progress` | Signs of real progress | what improving looks like, and when it's yours   |

`enjoy` is never a slogan: it names something to do (a setting, a pairing, a
game, a way of noticing) that makes this practice more enjoyable. Optional:
`label` (a shorter name the tree shows when the full name would take more than
two lines, as on a 320px phone; the sheet always shows the name), `faithDevelop` (shown only when faith
is on), `note` (mastery: that practicing never waits for it), `passages`
(the skill shows the Path's passages, one at a time).

## The rest of a Path

- `guide`: five short sections (ids `start`, `enjoy`, `better`, `progress`,
  `everyday`), always open.
- `safety`, `sources`, `honest`, `passages`: carried word for word from 4.4.0
  in `verified.js`, where they were checked. Change a claim only with its
  source.

## Stored progress

Recognized skills live in `profile.paths[pathId].abilities` as
`{ status: 'yes', on: 'YYYY-MM-DD' }`, the same field 4.4.0 used, so the ten
abilities of each 4.4.0 Path keep their ids and stay recognized. Techniques
are new ids in the same map; 4.4.0 reads only its own ids, so the map stays
readable by older versions and backups. Nothing else is written.
