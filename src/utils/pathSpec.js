/**
 * The Path format, checked.
 *
 * Every Path is content in one shared shape. This returns what is wrong with a
 * Path's definition — missing fields, references that don't resolve, practice
 * kinds the app can't run, copy that breaks the Paths promises — as a list of
 * plain sentences. An empty list means the Path fits the framework.
 *
 * The same checks run on Paths still being designed (see the test outlines for
 * Strong Body, Attention and Character): a Path that passes needs content, not
 * new framework code, to be built — unless it uses a practice kind that has no
 * runner yet, which `available: true` refuses.
 */
import { STAGE_IDS, PRACTICE_KINDS, RUNNABLE_KINDS, TOOL_KINDS, AREAS, LOOKS } from '../data/paths/framework.js';

const ACTION_RE = /^(ways|tools|variations|tool:[\w-]+|practice:[\w-]+|way:[\w-]+)$/;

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

/**
 * Problems with one Path's definition. `runnable` (default: the Path's own
 * `available`) also requires every practice kind to have a runner in this
 * build.
 */
export function validatePathSpec(spec, { runnable = spec?.available !== false } = {}) {
  const problems = [];
  const need = (cond, msg) => { if (!cond) problems.push(msg); };
  const ids = (list) => (list || []).map(x => x.id);
  const unique = (list, what) => {
    const seen = new Set();
    for (const id of ids(list)) { if (seen.has(id)) problems.push(`duplicate ${what} id "${id}"`); seen.add(id); }
  };

  if (!spec || typeof spec !== 'object') return ['not a Path definition'];
  for (const k of ['id', 'name', 'shortName', 'emoji', 'area', 'accent', 'promise', 'howItWorks', 'honest', 'forYou', 'time']) {
    need(typeof spec[k] === 'string' && spec[k].trim(), `missing ${k}`);
  }
  need(AREAS.some(a => a.id === spec.area), `unknown area "${spec.area}"`);
  need(/^#[0-9a-f]{6}$/i.test(spec.accent || ''), 'accent must be a #rrggbb colour');
  need(Array.isArray(spec.skills) && spec.skills.length >= 3, 'needs at least three skills');
  need(['approved', 'draft', 'outline'].includes(spec.contentStatus), 'contentStatus must be approved, draft or outline');
  need(typeof spec.sourcesVerified === 'boolean', 'sourcesVerified must say whether research sources were checked');
  if (spec.look != null) need(Object.prototype.hasOwnProperty.call(LOOKS, spec.look), `unknown look "${spec.look}"`);
  if (spec.completionWord != null) need(typeof spec.completionWord === 'string' && /^[a-z]+$/.test(spec.completionWord), 'completionWord must be one lowercase word');

  // Ways and practices
  const ways = spec.ways || [];
  const practices = spec.practices || [];
  need(ways.length >= 2, 'needs at least two ways to practice');
  need(practices.length >= 2, 'needs at least two practices');
  unique(ways, 'way'); unique(practices, 'practice');
  const practiceIds = new Set(ids(practices));
  for (const w of ways) {
    need(w.name && w.suits && w.tryLabel && w.verb, `way "${w.id}" needs name, suits, tryLabel and verb`);
    for (const pid of w.practices || []) need(practiceIds.has(pid), `way "${w.id}" lists unknown practice "${pid}"`);
    if (w.first) need((spec.firstSessions || []).some(f => f.id === w.first && f.way === w.id), `way "${w.id}" has no first session "${w.first}"`);
    need(w.first || (w.practices || []).length === 0, `way "${w.id}" has practices but no first experience`);
    if (w.when != null) need(['day', 'evening'].includes(w.when), `way "${w.id}" has unknown when "${w.when}"`);
    if (w.bedtime != null) need(typeof w.bedtime === 'boolean', `way "${w.id}" bedtime must be true or false`);
  }
  need(ways.some(w => w.first), 'at least one way must offer a first experience');

  for (const p of practices) {
    const where = `practice "${p.id}"`;
    need(PRACTICE_KINDS.includes(p.kind), `${where} has unknown kind "${p.kind}"`);
    if (runnable) need(RUNNABLE_KINDS.includes(p.kind), `${where} is a "${p.kind}" practice, which this build cannot run`);
    need(p.name && p.tag && p.inApp && p.goodFor, `${where} needs name, tag, inApp and goodFor`);
    need(Array.isArray(p.steps) && p.steps.length >= 3, `${where} needs at least three steps`);
    need(Array.isArray(p.variations) && p.variations.length >= 2, `${where} needs at least two variations`);
    need(Array.isArray(p.deeper) && p.deeper.length >= 1, `${where} needs a refinement for someone who stays with it`);
    need((p.ways || []).length >= 1 && p.ways.every(w => ways.some(x => x.id === w && (x.practices || []).includes(p.id))),
      `${where} must belong to the ways that list it`);
    if (p.kind === 'guided') {
      need(Array.isArray(p.minutes) && p.minutes.length >= 2 && p.minutes.includes(p.defaultMinutes), `${where} needs lengths that include its default`);
      need(p.returnCue == null || (p.returnCue >= 0 && p.returnCue < p.steps.length), `${where} has a return cue outside its steps`);
    }
    if (p.kind === 'reflection') {
      need(p.usesPassage || (Array.isArray(p.questions) && p.questions.length >= 1), `${where} needs questions or a passage`);
      if (p.usesPassage) need((spec.passages || []).length >= 1, `${where} uses passages, but the Path has none`);
    }
    if (p.kind === 'workout') {
      need(Array.isArray(p.blocks) && p.blocks.length >= 1, `${where} needs exercise blocks`);
      for (const b of p.blocks || []) need(b.name && (b.reps || b.seconds) && b.sets, `${where} has a block without name, sets and reps or time`);
    }
    for (const n of p.notes || []) need((spec.notes || []).some(x => x.id === n), `${where} points at unknown note "${n}"`);
    // What a practice and its techniques build. Links describe; they never gate.
    const known = (id) => (spec.abilities || []).some(a => a.id === id);
    for (const a of p.builds || []) need(known(a), `${where} builds unknown ability "${a}"`);
    for (const v of p.variations || []) {
      need(v && v.name && v.text, `${where} has a variation without a name and text`);
      for (const a of v?.builds || []) need(known(a), `${where} technique "${v.name}" builds unknown ability "${a}"`);
    }
    const keys = (p.variations || []).map(v => String(v?.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_'));
    need(new Set(keys).size === keys.length, `${where} has two techniques with the same name`);
  }

  for (const f of spec.firstSessions || []) {
    const where = `first session "${f.id}"`;
    const p = practices.find(x => x.id === f.practiceId);
    need(p, `${where} points at unknown practice "${f.practiceId}"`);
    need(ways.some(w => w.id === f.way), `${where} belongs to unknown way "${f.way}"`);
    need(f.name && f.intro, `${where} needs a name and an intro`);
    if (p?.kind === 'guided') {
      need(Array.isArray(f.phases) && f.phases[0]?.at === 0 && f.phases.every(ph => ph.at < (f.minutes || 0) * 60 && ph.text),
        `${where} needs phases that start at 0 and fit its length`);
    }
    if (f.passageId) need((spec.passages || []).some(x => x.id === f.passageId), `${where} points at unknown passage "${f.passageId}"`);
  }

  // Tools
  unique(spec.tools, 'tool');
  for (const t of spec.tools || []) {
    const where = `tool "${t.id}"`;
    need(TOOL_KINDS.includes(t.kind), `${where} has unknown kind "${t.kind}"`);
    need(t.name && t.when && t.how && t.time, `${where} needs name, when, how and time`);
    if (['steps', 'checkin'].includes(t.kind)) need((t.steps || t.questions || []).length >= 2, `${where} needs its steps or questions`);
    if (t.kind === 'checkin') need((t.adjustments || []).length >= 2, `${where} needs adjustments`);
    if (t.kind === 'prompt') need((t.prompts || []).length >= 2, `${where} needs prompts`);
    if (t.kind === 'name') need((t.words || []).length >= 4, `${where} needs words to choose from`);
    for (const a of t.builds || []) need((spec.abilities || []).some(x => x.id === a), `${where} builds unknown ability "${a}"`);
    if (t.note) need((spec.notes || []).some(x => x.id === t.note), `${where} points at unknown note "${t.note}"`);
  }

  // Abilities, stages and the reasons Forge may ask
  const abilities = spec.abilities || [];
  unique(abilities, 'ability');
  need(abilities.length >= 6, 'needs at least six abilities');
  for (const st of STAGE_IDS) need(abilities.some(a => a.stage === st), `no ability in stage "${st}"`);
  for (const a of abilities) {
    need(STAGE_IDS.includes(a.stage), `ability "${a.id}" has unknown stage "${a.stage}"`);
    need(a.name && a.daily && a.knowWhen && a.tryThis, `ability "${a.id}" needs name, daily, knowWhen and tryThis`);
  }
  for (const [trigger, abilityId] of Object.entries(spec.triggers || {})) {
    need(abilities.some(a => a.id === abilityId), `trigger "${trigger}" points at unknown ability "${abilityId}"`);
    if (trigger.startsWith('tool:')) need((spec.tools || []).some(t => `tool:${t.id}` === trigger), `trigger "${trigger}" names an unknown tool`);
    if (trigger.startsWith('feeling:')) need((spec.feelings || []).some(f => `feeling:${f.id}` === trigger), `trigger "${trigger}" names an unknown feeling`);
  }

  // Understanding
  unique(spec.notes, 'note');
  need((spec.notes || []).length >= 4, 'needs at least four Understanding notes');
  for (const n of spec.notes || []) {
    need(n.title && n.body && n.evidence && Array.isArray(n.sources), `note "${n.id}" needs title, body, evidence and sources`);
    // Once sources are verified, a note that makes a research claim must cite it.
    if (spec.sourcesVerified && n.research !== false) need((n.sources || []).length >= 1, `note "${n.id}" makes a research claim but cites no source`);
  }

  // After a practice
  need((spec.feelings || []).length >= 4, 'needs at least four after-practice answers');
  for (const f of spec.feelings || []) {
    need(f.label && f.reply, `answer "${f.id}" needs a label and a reply`);
    for (const a of [...(f.actions || []), ...(f.firstActions || [])]) {
      need(ACTION_RE.test(a.to || ''), `answer "${f.id}" has an action with unknown target "${a.to}"`);
      const [kind, ref] = String(a.to).split(':');
      if (kind === 'practice') need(practiceIds.has(ref), `answer "${f.id}" points at unknown practice "${ref}"`);
      if (kind === 'tool') need((spec.tools || []).some(t => t.id === ref), `answer "${f.id}" points at unknown tool "${ref}"`);
      if (kind === 'way') need(ways.some(w => w.id === ref && w.first), `answer "${f.id}" points at way "${ref}" with no first experience`);
    }
    if (f.note) need((spec.notes || []).some(x => x.id === f.note), `answer "${f.id}" points at unknown note "${f.note}"`);
  }

  // Make it yours
  need((spec.reasons || []).length >= 3, 'needs at least three reasons');
  need((spec.rhythm?.options || []).length >= 2, 'needs at least two rhythm options');
  need((spec.plan?.anchors || []).length >= 2 && (spec.plan?.places || []).length >= 2 && (spec.plan?.minutes || []).length >= 2, 'needs plan anchors, places and minutes');

  // Passages
  // A passage is either quoted from a public-domain text, or retold in our own
  // words and marked so. Once passages are verified, every quotation names the
  // text its wording was checked against.
  unique(spec.passages, 'passage');
  if ((spec.passages || []).length) need(typeof spec.passagesVerified === 'boolean', 'passagesVerified must say whether passages were checked');
  for (const p of spec.passages || []) {
    need(p.text && p.author && p.work && p.theme && (p.questions || []).length >= 2, `passage "${p.id}" needs text, author, work, theme and questions`);
    need(p.publicDomain === true || p.retold === true, `passage "${p.id}" must be quoted from the public domain, or retold in our own words`);
    if (p.retold) need(!p.translator && !p.publicDomain, `passage "${p.id}" is retold, so it names no translator and isn't a quotation`);
    else if (spec.passagesVerified) need(typeof p.checked === 'string' && p.checked.trim(), `passage "${p.id}" must say what its wording was checked against`);
  }

  // Safety
  need(spec.safety?.practice && spec.safety?.support && spec.safety?.stop, 'needs safety: practice, support and stop');

  // Welcome back's main action
  if (spec.welcomeBack?.mainTo) {
    const [k, ref] = spec.welcomeBack.mainTo.split(':');
    if (k === 'tool') need((spec.tools || []).some(t => t.id === ref), `welcome back points at unknown tool "${ref}"`);
    if (k === 'practice') need(practiceIds.has(ref), `welcome back points at unknown practice "${ref}"`);
  }

  // Copy rules
  const all = stringsOf(spec);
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
