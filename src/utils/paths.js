/**
 * Paths: what a person has done and chosen, as plain functions.
 *
 * A Path lives on the PROFILE, keyed by calendar date, never on a challenge's
 * day records. Challenges start, finish and are archived; a Path carries on
 * through all of it untouched, and a backup carries it because backups carry
 * the profile.
 *
 * Nothing here reads or writes XP, ranks, streaks or habits. The module imports
 * only the Path's own content, so no Path action can reach the XP engine, and
 * no count of sessions, minutes or weeks ever unlocks, gates or scores
 * anything. Counts are used for exactly two things: leading with what the
 * person chooses most, and pacing how often Forge asks a question.
 *
 *   profile.paths = {
 *     version: 1,
 *     focus: 'calm_mind' | null,          // the one Path in focus
 *     calm_mind: { …one Path's state… },
 *   }
 */
import {
  CALM_MIND_ID, ABILITIES, STAGES, getWay, getPractice, getFirstSession, visiblePractices,
} from '../data/paths/calmMind.js';

export const PATHS_VERSION = 1;
export const WELCOME_BACK_GAP_DAYS = 14;
export const ABILITY_ASK_GAP_DAYS = 7;
export const SUGGESTION_GAP_DAYS = 7;
const MAX_SESSIONS = 500;
const MAX_TOOLS = 500;
const MAX_MOMENTS = 100;
const MOMENT_CHARS = 280;

// ── Dates ───────────────────────────────────────────────────────────────────

const toUTC = (iso) => {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d) ? Date.UTC(y, m - 1, d) : NaN;
};

/** Whole calendar days from `a` to `b` (both YYYY-MM-DD); NaN if either is missing. */
export function daysBetween(a, b) {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

// ── Shape ───────────────────────────────────────────────────────────────────

/** A fresh Path state. */
export function freshPathState(wayId, today) {
  return {
    startedOn: today,
    way: wayId || null,
    firstSessionDone: false,
    setupDone: false,
    reasons: [],
    frequency: null,
    plan: null,
    guidance: 'full',
    minutesOverride: null,
    keepSimple: false,
    sessions: [],
    tools: [],
    abilities: {},
    abilityAsks: [],
    notesSeen: {},
    moments: [],
    lastSuggestionOn: null,
    welcomeBackSeenFor: null,
    paused: false,
    pausedOn: null,
    disclosureSeen: false,
    ownPractice: false,
  };
}

/** The profile's Paths, normalised. Never mutates; missing data reads as empty. */
export function readPaths(profile) {
  const stored = profile?.paths;
  if (!stored || typeof stored !== 'object') return { version: PATHS_VERSION, focus: null };
  return { ...stored, version: PATHS_VERSION, focus: stored.focus || null };
}

/** One Path's state, filled out so every field reads safely, or null. */
export function pathState(paths, id = CALM_MIND_ID) {
  const s = paths?.[id];
  if (!s || typeof s !== 'object') return null;
  const base = freshPathState(s.way, s.startedOn || null);
  return {
    ...base, ...s,
    sessions: Array.isArray(s.sessions) ? s.sessions : [],
    tools: Array.isArray(s.tools) ? s.tools : [],
    moments: Array.isArray(s.moments) ? s.moments : [],
    abilityAsks: Array.isArray(s.abilityAsks) ? s.abilityAsks : [],
    reasons: Array.isArray(s.reasons) ? s.reasons : [],
    abilities: s.abilities && typeof s.abilities === 'object' ? s.abilities : {},
    notesSeen: s.notesSeen && typeof s.notesSeen === 'object' ? s.notesSeen : {},
  };
}

/** `paths` with one Path's state replaced by `fn(state)`. */
export function withPath(paths, id, fn) {
  const cur = pathState(paths, id);
  const next = fn(cur);
  return { ...paths, version: PATHS_VERSION, [id]: next };
}

// ── Starting, pausing, leaving ──────────────────────────────────────────────

/**
 * Put a Path in focus. A Path started before keeps everything it had; one
 * started for the first time begins empty. Paused Paths resume.
 */
export function beginPath(paths, id, wayId, today) {
  const existing = pathState(paths, id);
  const state = existing
    ? { ...existing, way: wayId || existing.way, paused: false, pausedOn: null }
    : freshPathState(wayId, today);
  return { ...paths, version: PATHS_VERSION, focus: id, [id]: state };
}

/** Pause the Path in focus. Nothing is deleted, and it resumes exactly as it was. */
export function pausePath(paths, id, today) {
  if (!pathState(paths, id)) return paths;
  return withPath(paths, id, s => ({ ...s, paused: true, pausedOn: today }));
}

export function resumePath(paths, id) {
  if (!pathState(paths, id)) return paths;
  return { ...withPath(paths, id, s => ({ ...s, paused: false, pausedOn: null })), focus: id };
}

/** Step away: no Path in focus. Every Path keeps its history. */
export function clearFocus(paths) {
  return { ...paths, version: PATHS_VERSION, focus: null };
}

// ── Recording ───────────────────────────────────────────────────────────────

let seq = 0;
const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * One session, as recorded. `seconds` is what the timer actually ran; nothing
 * judges it. `completed` only says whether the chosen length was reached.
 */
export function sessionRecord({ practiceId, way = null, minutes, seconds = 0, completed = false, first = false, offApp = false, stayedPast = false, today, id = null }) {
  return {
    id: id || newId('ses'),
    date: today,
    practiceId,
    way,
    minutes: Number(minutes) || 0,
    seconds: Math.max(0, Math.round(Number(seconds) || 0)),
    completed: !!completed,
    first: !!first,
    offApp: !!offApp,
    stayedPast: !!stayedPast,
    liked: false,
    feeling: null,
    asked: false,
  };
}

export function addSession(state, rec) {
  return {
    ...state,
    firstSessionDone: state.firstSessionDone || !!rec.first,
    sessions: [...state.sessions, rec].slice(-MAX_SESSIONS),
  };
}

/** Feedback on a recorded session: "I liked this", and the optional "How was that?". */
export function updateSession(state, sessionId, patch) {
  const allowed = {};
  if ('liked' in patch) allowed.liked = !!patch.liked;
  if ('feeling' in patch) allowed.feeling = patch.feeling || null;
  if ('asked' in patch) allowed.asked = !!patch.asked;
  if ('stayedPast' in patch) allowed.stayedPast = !!patch.stayedPast;
  return { ...state, sessions: state.sessions.map(s => (s.id === sessionId ? { ...s, ...allowed } : s)) };
}

export function addToolUse(state, toolId, today) {
  return { ...state, tools: [...state.tools, { id: newId('tool'), date: today, toolId }].slice(-MAX_TOOLS) };
}

/** A moment in the person's own words. Kept on the phone; empty text saves nothing. */
export function addMoment(state, text, source, today) {
  const t = String(text || '').trim().slice(0, MOMENT_CHARS);
  if (!t) return state;
  return { ...state, moments: [...state.moments, { id: newId('mom'), date: today, text: t, source: source || null }].slice(-MAX_MOMENTS) };
}

export function removeMoment(state, momentId) {
  return { ...state, moments: state.moments.filter(m => m.id !== momentId) };
}

export function setAbility(state, abilityId, status, today) {
  if (!ABILITIES.some(a => a.id === abilityId)) return state;
  if (status !== 'yes' && status !== 'not_yet' && status !== null) return state;
  const abilities = { ...state.abilities };
  if (status === null) delete abilities[abilityId];
  else abilities[abilityId] = { status, on: today };
  return { ...state, abilities };
}

export function markAbilityAsked(state, abilityId, today) {
  return { ...state, abilityAsks: [...state.abilityAsks, { id: abilityId, on: today }].slice(-60) };
}

export function markNoteSeen(state, noteId, today) {
  if (state.notesSeen[noteId]) return state;
  return { ...state, notesSeen: { ...state.notesSeen, [noteId]: today } };
}

// ── Reading ─────────────────────────────────────────────────────────────────

export function recognizedAbilities(state) {
  return ABILITIES.filter(a => state?.abilities?.[a.id]?.status === 'yes').map(a => a.id);
}

/**
 * Where someone is, from the abilities they recognize in themselves — never
 * from time, sessions or minutes. The order of abilities is loose and no stage
 * locks anything; this only names the season they are in.
 */
export function stageOf(state) {
  if (!state) return STAGES[0];
  if (state.ownPractice) return STAGES[3];
  const n = recognizedAbilities(state).length;
  if (n >= 8) return STAGES[3];
  if (n >= 5) return STAGES[2];
  if (n >= 2) return STAGES[1];
  return STAGES[0];
}

/** The most recent date anything was practised: a session or a tool. */
export function lastActivity(state) {
  const dates = [...(state?.sessions || []).map(s => s.date), ...(state?.tools || []).map(t => t.date)].filter(Boolean);
  return dates.length ? dates.sort().at(-1) : null;
}

/** Practised (a session or a tool) on this date. */
export function practisedOn(state, date) {
  return (state?.sessions || []).some(s => s.date === date) || (state?.tools || []).some(t => t.date === date);
}

/**
 * Welcome back: shown once per gap, when the last practice was at least two
 * weeks ago. Nothing is counted as missed and nothing needs catching up.
 */
export function welcomeBackDue(state, today, gapDays = WELCOME_BACK_GAP_DAYS) {
  if (!state || state.paused) return false;
  const last = lastActivity(state);
  if (!last) return false;
  if (state.welcomeBackSeenFor === last) return false;
  return daysBetween(last, today) >= gapDays;
}

/**
 * The practice to lead with: what the person chooses most, with any session
 * they marked "I liked this" counting double, ties going to the most recent.
 * Falls back to the first practice of their way.
 */
export function preferredPractice(state, faithOn = false) {
  const allowed = new Set(visiblePractices(faithOn).map(p => p.id));
  const recent = (state?.sessions || []).filter(s => allowed.has(s.practiceId)).slice(-20);
  if (recent.length) {
    const score = new Map();
    const lastSeen = new Map();
    recent.forEach((s, i) => {
      score.set(s.practiceId, (score.get(s.practiceId) || 0) + 1 + (s.liked ? 1 : 0));
      lastSeen.set(s.practiceId, i);
    });
    const best = [...score.entries()].sort((a, b) => (b[1] - a[1]) || (lastSeen.get(b[0]) - lastSeen.get(a[0])))[0];
    if (best) return getPractice(best[0]);
  }
  const way = getWay(state?.way);
  const fromWay = way?.practices?.find(id => allowed.has(id));
  return getPractice(fromWay || 'breath_focus');
}

/**
 * The length to offer. "Make it lighter for a while" wins until a different
 * length is chosen; then the one they pick most for this practice, else their
 * plan's, else the practice's default.
 */
export function preferredMinutes(state, practiceId) {
  const override = Number(state?.minutesOverride);
  if (override > 0) return override;
  const practice = getPractice(practiceId);
  const picks = (state?.sessions || []).filter(s => s.practiceId === practiceId && !s.first && s.minutes > 0).slice(-12);
  if (picks.length) {
    const count = new Map();
    for (const s of picks) count.set(s.minutes, (count.get(s.minutes) || 0) + 1);
    return [...count.entries()].sort((a, b) => (b[1] - a[1]) || (b[0] - a[0]))[0][0];
  }
  const planned = Number(state?.plan?.minutes);
  if (planned > 0) return planned;
  return practice?.defaultMinutes || 5;
}

/**
 * "Breath Focus has become your practice." Said when one practice is clearly
 * the one they keep coming back to. A statement of preference, not an award:
 * nothing depends on it.
 */
export function settledPractice(state) {
  const recent = (state?.sessions || []).filter(s => !s.first).slice(-6);
  if (recent.length < 5) return null;
  const count = new Map();
  for (const s of recent) count.set(s.practiceId, (count.get(s.practiceId) || 0) + 1);
  const [id, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  return n >= 4 ? getPractice(id) : null;
}

// ── When Forge asks ─────────────────────────────────────────────────────────

/**
 * Whether to ask "How was that?" after the session just recorded (the last
 * in the list). Always after the very first, so a person who found it
 * restless is offered another way. After that: every few sessions, and never
 * twice in a row.
 */
export function shouldAskFeeling(state) {
  const list = state?.sessions || [];
  const n = list.length;
  if (n === 0) return false;
  if (n === 1) return true;
  if (list[n - 2]?.asked) return false;
  let lastAsked = -1;
  for (let i = n - 2; i >= 0; i--) { if (list[i].asked) { lastAsked = i; break; } }
  return (n - 1) - lastAsked >= 3;
}

/**
 * Which ability, if any, to ask about now. Only when there is a reason — a
 * tool just used, a saved moment, sessions that often feel calmer, sessions
 * they liked — and at most one question a week. An ability already
 * recognized is never asked again; one answered "Not yet" can come up again
 * after a fortnight.
 */
const TRIGGER_ABILITY = {
  'tool:pause': 'pause',
  'tool:name_it': 'name_feeling',
  'tool:check_in': 'notice_early',
  'tool:settling_breath': 'settle',
  'tool:slow_breathing': 'settle',
  'tool:one_thing': 'stay_with',
  'session:calmer': 'settle',
  'session:liked': 'find_practice',
  'session:offApp': 'on_your_own',
  moment: 'notice_early',
};

export function abilityToAsk(state, trigger, today) {
  if (!state) return null;
  const id = TRIGGER_ABILITY[trigger];
  if (!id) return null;
  if (state.abilities?.[id]?.status === 'yes') return null;
  const asks = state.abilityAsks || [];
  const lastAny = asks.map(a => a.on).filter(Boolean).sort().at(-1);
  if (lastAny && daysBetween(lastAny, today) < ABILITY_ASK_GAP_DAYS) return null;
  const lastThis = asks.filter(a => a.id === id).map(a => a.on).sort().at(-1);
  if (lastThis && daysBetween(lastThis, today) < 14) return null;
  const sessions = state.sessions || [];
  if (trigger === 'session:calmer') {
    const calmer = sessions.slice(-5).filter(s => s.feeling === 'calmer').length;
    if (calmer < 2) return null;
  }
  if (trigger === 'session:liked') {
    if (sessions.filter(s => s.liked).length < 2) return null;
  }
  return id;
}

/**
 * Whether Forge may suggest something new right now. Only with a reason (the
 * caller passes one), never while "Keep it simple" is on, and at most once a
 * week.
 */
export function maySuggest(state, today) {
  if (!state || state.keepSimple) return false;
  if (!state.lastSuggestionOn) return true;
  return daysBetween(state.lastSuggestionOn, today) >= SUGGESTION_GAP_DAYS;
}

export function markSuggested(state, today) {
  return { ...state, lastSuggestionOn: today };
}

// ── Lookups for the screens ─────────────────────────────────────────────────

export function firstSessionFor(wayId) {
  const way = getWay(wayId);
  return way?.first ? getFirstSession(way.first) : null;
}

/** The verb a plan uses, from the way they practise: sit, stretch or walk. */
export function planVerb(wayId) {
  return getWay(wayId)?.verb || 'sit';
}
