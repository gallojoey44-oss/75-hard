/**
 * Paths of Growth — progress, for any Path.
 *
 * A Path is a skill tree (see src/data/paths). Progress is the skills a person
 * has recognized in themselves, kept in `profile.paths[pathId].abilities` as
 * `{ status: 'yes', on: 'YYYY-MM-DD' }`, the same field 4.4.0 wrote. Every
 * other stored field (sessions, notes, plans from earlier versions) is kept
 * exactly as it is: nothing here deletes or rewrites it, except a note the
 * person has confirmed they want deleted.
 *
 * Writes go through AppContext.updatePaths, which touches `profile.paths` and
 * nothing else: no habit, day record, XP figure or rank. This module imports
 * nothing, so it cannot reach the XP engine even by accident.
 */

export const PATHS_VERSION = 1;
const META_KEYS = new Set(['version', 'focus', 'disclosureSeenFor']);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The profile's Paths, normalised. Never mutates; missing data reads as empty. */
export function readPaths(profile) {
  const stored = profile?.paths;
  if (!stored || typeof stored !== 'object') return { version: PATHS_VERSION, focus: null };
  return { ...stored, version: PATHS_VERSION, focus: stored.focus || null };
}

/** One Path's state, with the fields Paths reads made safe, or null if never begun. */
export function pathState(paths, id) {
  const s = id && !META_KEYS.has(id) ? paths?.[id] : null;
  if (!isObj(s)) return null;
  return {
    ...s,
    abilities: isObj(s.abilities) ? s.abilities : {},
    moments: Array.isArray(s.moments) ? s.moments : [],
    reflections: Array.isArray(s.reflections) ? s.reflections : [],
  };
}

/** Every Path this profile has begun, in the order first begun. */
export function startedPathIds(paths) {
  return Object.keys(paths || {})
    .filter(k => !META_KEYS.has(k) && isObj(paths[k]))
    .sort((a, b) => String(paths[a].startedOn || '').localeCompare(String(paths[b].startedOn || '')));
}

/** `paths` with one Path's stored object replaced by `fn(stored or null)`. */
function writePath(paths, id, fn) {
  const raw = isObj(paths?.[id]) ? paths[id] : null;
  return { ...paths, [id]: fn(raw) };
}

// ── The tree ────────────────────────────────────────────────────────────────

export const isRecognized = (state, skillId) => state?.abilities?.[skillId]?.status === 'yes';
export const getSkill = (spec, id) => spec?.skills?.find(s => s.id === id) || null;

/**
 * The skills that count as recognized: the ones the person marked, and the
 * techniques beneath them. A technique is something to do; recognizing a
 * skill built on it means the person can do what it builds on, so it counts
 * too. This keeps progress from 4.4.0, which had no techniques, whole on the
 * tree. Nothing is stored for a technique that counts this way.
 */
export function recognitions(spec, state) {
  const skills = spec?.skills || [];
  const byId = new Map(skills.map(s => [s.id, s]));
  const marked = new Set(skills.filter(s => isRecognized(state, s.id)).map(s => s.id));
  const implied = new Set();
  const stack = [...marked];
  while (stack.length) {
    for (const r of byId.get(stack.pop())?.requires || []) {
      if (byId.get(r)?.kind === 'technique' && !marked.has(r) && !implied.has(r)) { implied.add(r); stack.push(r); }
    }
  }
  return { marked, implied };
}

/**
 * Where each skill stands: `done` (recognized), `open` (everything it builds
 * on is recognized, so it can be marked), `near` (everything it builds on is
 * done or open: the next step after that) or `far`. Only recognitions count;
 * never time, sessions or minutes.
 */
export function skillStatuses(spec, state) {
  const { marked, implied } = recognitions(spec, state);
  const isDone = (id) => marked.has(id) || implied.has(id);
  const out = {};
  const byId = new Map((spec?.skills || []).map(s => [s.id, s]));
  const get = (skill) => {
    if (out[skill.id]) return out[skill.id];
    out[skill.id] = 'far'; // a guard while this skill's requirements resolve
    let st;
    if (isDone(skill.id)) st = 'done';
    else if (skill.requires.every(isDone)) st = 'open';
    else if (skill.requires.every(r => byId.has(r) && ['done', 'open'].includes(get(byId.get(r))))) st = 'near';
    else st = 'far';
    out[skill.id] = st;
    return st;
  };
  (spec?.skills || []).forEach(get);
  return out;
}

/** The recognized skills built directly on this one. */
export function recognizedAbove(spec, state, skillId) {
  const st = skillStatuses(spec, state);
  return (spec?.skills || []).filter(s => s.requires.includes(skillId) && st[s.id] === 'done').map(s => s.id);
}

/**
 * Whether a mark can be taken back: only one the person made, and only while
 * nothing recognized builds on it, so the tree never shows a skill held up
 * by one that isn't there.
 */
export function canUndo(spec, state, skillId) {
  return isRecognized(state, skillId) && recognizedAbove(spec, state, skillId).length === 0;
}

/** How far along a tree is: recognized, open now, and in all. */
export function treeProgress(spec, state) {
  const st = skillStatuses(spec, state);
  const values = Object.values(st);
  return { done: values.filter(v => v === 'done').length, open: values.filter(v => v === 'open').length, total: values.length };
}

/** The skills that build on this one. */
export const leadsTo = (spec, skillId) => (spec?.skills || []).filter(s => s.requires.includes(skillId));

/**
 * Recognize one open skill. Begins the Path if it wasn't begun and makes it
 * the one Home shows. A skill that isn't open yet is left alone.
 */
export function recognizeSkill(paths, spec, skillId, today) {
  if (skillStatuses(spec, pathState(paths, spec.id))[skillId] !== 'open') return paths;
  const next = writePath(paths, spec.id, raw => ({
    ...(raw || {}),
    startedOn: raw?.startedOn || today,
    abilities: { ...(isObj(raw?.abilities) ? raw.abilities : {}), [skillId]: { status: 'yes', on: today } },
  }));
  return { ...next, focus: spec.id };
}

/**
 * Take back one recognition the person made, while nothing recognized builds
 * on it. Only that skill's mark goes; nothing else changes.
 */
export function unrecognizeSkill(paths, spec, skillId) {
  if (!canUndo(spec, pathState(paths, spec.id), skillId)) return paths;
  return writePath(paths, spec.id, raw => {
    const abilities = { ...raw.abilities };
    delete abilities[skillId];
    return { ...raw, abilities };
  });
}

/** The skills newly open after recognizing `skillId`: what to tell the person. */
export function newlyOpen(spec, before, after) {
  return (spec?.skills || []).filter(s => after[s.id] === 'open' && before[s.id] !== 'open').map(s => s.id);
}

// ── Notes from earlier versions ─────────────────────────────────────────────

/** Notes someone wrote in 4.4.0 (moments and reflections), newest first. */
export function pathNotes(state) {
  const ok = (x) => isObj(x) && typeof x.text === 'string' && x.text.trim() && x.id;
  const moments = (state?.moments || []).filter(ok).map(x => ({ kind: 'moment', id: x.id, date: x.date || '', text: x.text, prompt: null }));
  const reflections = (state?.reflections || []).filter(ok).map(x => ({ kind: 'reflection', id: x.id, date: x.date || '', text: x.text, prompt: x.prompt || null }));
  return [...moments, ...reflections].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/** Delete one note, once the person has confirmed. Nothing else changes. */
export function deleteNote(paths, pathId, note) {
  if (!note?.id) return paths;
  const field = note.kind === 'moment' ? 'moments' : 'reflections';
  if (!isObj(paths?.[pathId]) || !Array.isArray(paths[pathId][field])) return paths;
  return writePath(paths, pathId, raw => ({ ...raw, [field]: raw[field].filter(x => x?.id !== note.id) }));
}

// ── Passages ────────────────────────────────────────────────────────────────

/** The passages someone sees: faith passages only when faith is on. */
export const visiblePassages = (spec, faithOn) => (spec?.passages || []).filter(p => !p.faith || faithOn);

/** The passage for a day, the same all day; `offset` steps on through the rest. Nothing is recorded. */
export function passageFor(spec, faithOn, today, offset = 0) {
  const list = visiblePassages(spec, faithOn);
  if (!list.length) return null;
  const day = Math.floor(Date.parse(`${today}T12:00:00Z`) / 86400000) || 0;
  const n = list.length;
  return list[(((day + offset) % n) + n) % n];
}

/**
 * Where a passage comes from: "Epictetus, Enchiridion, 5, tr. Elizabeth
 * Carter (1758)"; a passage retold in our own words says so.
 */
export function passageSource(p, retoldLabel = 'retold in our words') {
  if (!p) return '';
  const by = [p.author, p.work].filter(Boolean).join(', ');
  if (p.retold) return `${by} · ${retoldLabel}`;
  return `${by}${p.translator ? `, tr. ${p.translator}` : ''}${p.year ? ` (${p.year})` : ''}`;
}
