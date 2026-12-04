/**
 * The Path format, checked.
 *
 * Every Path is content in one shared shape: a skill tree (see
 * src/data/paths/README.md). This returns what is wrong with a Path's
 * definition, as a list of plain sentences: a tree that isn't shaped like a
 * tree, a skill missing one of its four parts, guidance too long to be
 * concise, or copy that breaks the Paths promises. An empty list means the
 * Path fits the framework and needs no new screen code.
 */
import { TIERS, BRANCHES, SKILL_KINDS, AREAS, GUIDE_SECTIONS } from '../data/paths/framework.js';

/** Every string in a value, deeply. */
export function stringsOf(x, out = []) {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach(v => stringsOf(v, out));
  else if (x && typeof x === 'object') Object.values(x).forEach(v => stringsOf(v, out));
  return out;
}

/** Phrases a Path never uses: promised benefits, blame, and the language of scoring. */
export const BANNED_COPY = [
  /reduces? anxiety/i, /\bcures? (stress|anxiety|insomnia|depression|pain)/i, /you'll sleep better/i,
  /works in one minute/i, /clinically proven/i, /science (says|proves)/i, /you failed/i, /you missed/i,
  /streak broken/i, /guaranteed?/i, /\b(will|to) unlock/i, /level up/i, /you'll be (calmer|wiser|stronger|rested)/i,
  /makes? you (wise|wiser|calm|calmer)\b/i,
];

/** Concise means short: the most each part of a skill may say, in characters. */
export const LIMITS = { meaning: 180, develop: 260, enjoy: 240, progress: 220, note: 200, faithDevelop: 200, point: 240 };
const SKILL_TEXT = ['meaning', 'develop', 'enjoy', 'progress'];

/** Problems with one Path's definition; an empty list when it fits. */
export function validatePathSpec(spec) {
  const problems = [];
  const need = (cond, msg) => { if (!cond) problems.push(msg); };
  if (!spec || typeof spec !== 'object') return ['not a Path definition'];

  for (const k of ['id', 'name', 'shortName', 'emoji', 'area', 'accent', 'accentStrong', 'promise', 'honest']) {
    need(typeof spec[k] === 'string' && spec[k].trim(), `missing ${k}`);
  }
  need(AREAS.some(a => a.id === spec.area), `unknown area "${spec.area}"`);
  need(/^#[0-9a-f]{6}$/i.test(spec.accent || '') && /^#[0-9a-f]{6}$/i.test(spec.accentStrong || ''), 'accent and accentStrong must be #rrggbb colours');
  need(['approved', 'draft', 'outline'].includes(spec.contentStatus), 'contentStatus must be approved, draft or outline');
  need(typeof spec.sourcesVerified === 'boolean', 'sourcesVerified must say whether research sources were checked');
  need(Array.isArray(spec.branches) && spec.branches.length === BRANCHES && spec.branches.every(b => typeof b === 'string' && b.trim()), `needs ${BRANCHES} named branches`);

  // ── The tree ──
  const skills = Array.isArray(spec.skills) ? spec.skills : [];
  need(skills.length === 2 + BRANCHES * (TIERS - 2), `needs ${2 + BRANCHES * (TIERS - 2)} skills: a root, ${BRANCHES} branches of ${TIERS - 2}, and mastery`);
  const byId = new Map();
  for (const s of skills) {
    if (byId.has(s.id)) problems.push(`duplicate skill id "${s.id}"`);
    byId.set(s.id, s);
  }
  const at = (branch, tier) => skills.filter(s => s.branch === branch && s.tier === tier);
  const roots = skills.filter(s => s.kind === 'root');
  const masteries = skills.filter(s => s.kind === 'mastery');
  need(roots.length === 1, 'needs exactly one root skill');
  need(masteries.length === 1, 'needs exactly one mastery skill');
  const root = roots[0];
  const mastery = masteries[0];
  if (root) need(root.tier === 0 && root.branch === null && root.requires.length === 0, 'the root sits at tier 0, in no branch, and builds on nothing');

  for (const s of skills) {
    const where = `skill "${s.id}"`;
    need(Object.keys(SKILL_KINDS).includes(s.kind), `${where} has unknown kind "${s.kind}"`);
    need(typeof s.name === 'string' && s.name.trim(), `${where} needs a name`);
    need(typeof s.icon === 'string' && s.icon.trim(), `${where} needs an icon`);
    need(Array.isArray(s.requires), `${where} needs a requires list`);
    for (const k of SKILL_TEXT) {
      need(typeof s[k] === 'string' && s[k].trim(), `${where} needs ${k}`);
      if (typeof s[k] === 'string') need(s[k].length <= LIMITS[k], `${where}: ${k} is longer than ${LIMITS[k]} characters`);
    }
    for (const k of ['note', 'faithDevelop']) if (s[k] !== undefined) need(typeof s[k] === 'string' && s[k].length <= LIMITS[k], `${where}: ${k} must be text of at most ${LIMITS[k]} characters`);
    if (s.label !== undefined) need(typeof s.label === 'string' && s.label.length < s.name.length, `${where}: a label is a shorter name`);
    for (const r of s.requires || []) {
      const req = byId.get(r);
      need(!!req, `${where} builds on unknown skill "${r}"`);
      if (req && s.kind !== 'mastery' && s.tier > 1) {
        need(req.tier === s.tier - 1, `${where} may only build on skills one tier down`);
        need(req.branch !== null && Math.abs(req.branch - s.branch) <= 1, `${where} may only build on its own branch or a neighbouring one`);
      }
    }
  }

  for (let b = 0; b < BRANCHES; b++) {
    for (let t = 1; t <= TIERS - 2; t++) {
      const here = at(b, t);
      need(here.length === 1, `branch ${b + 1} needs exactly one skill at tier ${t}`);
      const s = here[0];
      if (!s) continue;
      need(s.kind === 'technique' || s.kind === 'ability', `skill "${s.id}" in a branch must be a technique or an ability`);
      if (t === 1) {
        need(s.kind === 'technique', `branch ${b + 1} starts with a technique, something to do`);
        need(root && s.requires.length === 1 && s.requires[0] === root.id, `skill "${s.id}" builds on the root and nothing else`);
      } else {
        const below = at(b, t - 1)[0];
        need(below && s.requires.includes(below.id), `skill "${s.id}" builds on the skill below it in its branch`);
      }
    }
  }
  if (mastery) {
    need(mastery.tier === TIERS - 1 && mastery.branch === null, 'mastery sits at the top, in no branch');
    const tops = Array.from({ length: BRANCHES }, (_, b) => at(b, TIERS - 2)[0]?.id).filter(Boolean);
    need(mastery.requires.length === BRANCHES && tops.every(id => mastery.requires.includes(id)), 'mastery builds on the top skill of every branch, and nothing else');
    need(typeof mastery.note === 'string' && mastery.note.trim(), 'mastery says that practicing never waits for it');
  }

  // ── The guide ──
  const guide = Array.isArray(spec.guide) ? spec.guide : [];
  need(guide.map(g => g.id).join() === GUIDE_SECTIONS.map(g => g.id).join(), `the guide has the five sections, in order: ${GUIDE_SECTIONS.map(g => g.id).join(', ')}`);
  for (const g of guide) {
    need(Array.isArray(g.points) && g.points.length >= 2 && g.points.length <= 4, `guide section "${g.id}" needs two to four points`);
    for (const p of g.points || []) need(typeof p === 'string' && p.trim() && p.length <= LIMITS.point, `guide section "${g.id}" has a point longer than ${LIMITS.point} characters`);
  }

  // ── Passages ──
  // A passage is either quoted from a public-domain text, or retold in our own
  // words and marked so. Once verified, every quotation names the text its
  // wording was checked against. One skill carries them, one at a time.
  const passages = Array.isArray(spec.passages) ? spec.passages : [];
  const seen = new Set();
  for (const p of passages) {
    if (seen.has(p.id)) problems.push(`duplicate passage id "${p.id}"`);
    seen.add(p.id);
    need(p.text && p.author && p.work && p.theme && (p.questions || []).length >= 2, `passage "${p.id}" needs text, author, work, theme and questions`);
    need(p.publicDomain === true || p.retold === true, `passage "${p.id}" must be quoted from the public domain, or retold in our own words`);
    if (p.retold) need(!p.translator && !p.publicDomain, `passage "${p.id}" is retold, so it names no translator and isn't a quotation`);
    else if (spec.passagesVerified) need(typeof p.checked === 'string' && p.checked.trim(), `passage "${p.id}" must say what its wording was checked against`);
  }
  if (passages.length) {
    need(typeof spec.passagesVerified === 'boolean', 'passagesVerified must say whether passages were checked');
    need(skills.filter(s => s.passages).length === 1, 'exactly one skill carries the passages');
  } else {
    need(!skills.some(s => s.passages), 'a skill carries passages, but the Path has none');
  }

  // ── Safety and sources ──
  need(spec.safety?.practice && spec.safety?.support && spec.safety?.stop, 'needs safety: practice, support and stop');
  need(Array.isArray(spec.sources) && (!spec.sourcesVerified || spec.sources.length > 0), 'a Path whose sources were checked lists them');

  // ── Copy rules ──
  const all = stringsOf({ ...spec, sources: [] });
  for (const re of BANNED_COPY) {
    const hit = all.find(s => re.test(s));
    if (hit) problems.push(`copy breaks the Paths promises (${re}): "${hit.slice(0, 80)}"`);
  }
  const xp = all.filter(s => /\bXP\b/.test(s));
  if (xp.some(s => !/no XP/.test(s))) problems.push(`XP is mentioned other than to say there is none: "${xp.find(s => !/no XP/.test(s)).slice(0, 80)}"`);
  const streak = all.filter(s => /streak/i.test(s));
  if (streak.some(s => !/no streaks/i.test(s))) problems.push(`streaks are mentioned other than to say there are none: "${streak.find(s => !/no streaks/i.test(s)).slice(0, 80)}"`);
  for (const k of ['default', 'featured', 'recommended', 'priority']) need(!(k in spec), `a Path may not be marked "${k}"`);

  return problems;
}
