/**
 * Paths of Growth: what a person has done and chosen, as plain functions.
 *
 * The engine is the same for every Path. Anything that depends on content —
 * practices, abilities, the reasons Forge may ask about an ability — comes
 * from the Path's own definition (`spec`), passed in. Nothing here favours
 * any Path, and nothing names one.
 *
 * Paths live on the PROFILE, keyed by Path id and by calendar date, never on a
 * challenge's day records: challenges start, finish and are archived, and a
 * Path carries on through all of it untouched. Backups carry it because they
 * carry the profile.
 *
 * Nothing here reads or writes XP, ranks, streaks or habits. No count of
 * sessions, minutes or weeks unlocks, gates or scores anything. Counts are used
 * for two things only: leading with what a person chooses most, and pacing how
 * often Forge asks a question.
 *
 *   profile.paths = {
 *     version: 1,
 *     focus: '<path id>' | null,          // the one Path Home and Today show
 *     disclosureSeenFor: 'YYYY-MM-DD'?,   // the Forge Daily note, once per Forge Daily period (its start date)
 *     '<path id>': { …that Path's state… },
 *   }
 */
import { STAGES } from '../data/paths/framework.js';

export const PATHS_VERSION = 1;
export const WELCOME_BACK_GAP_DAYS = 14;
export const ABILITY_ASK_GAP_DAYS = 7;
export const ABILITY_REASK_DAYS = 14;
export const SUGGESTION_GAP_DAYS = 7;
const META_KEYS = new Set(['version', 'focus', 'disclosureSeen', 'disclosureSeenFor']);
const MAX_SESSIONS = 500;
const MAX_TOOLS = 500;
const MAX_MOMENTS = 100;
const MAX_REFLECTIONS = 300;
const MOMENT_CHARS = 280;
const REFLECTION_CHARS = 1200;

// ── Dates ───────────────────────────────────────────────────────────────────

const toUTC = (iso) => {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d) ? Date.UTC(y, m - 1, d) : NaN;
};

/** Whole calendar days from `a` to `b` (both YYYY-MM-DD); NaN if either is missing. */
export function daysBetween(a, b) {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

/** Day of the week for a YYYY-MM-DD date: 0 Sunday … 6 Saturday. */
export function weekdayOf(iso) {
  const t = toUTC(iso);
  return Number.isFinite(t) ? new Date(t).getUTCDay() : null;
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
    rhythm: null,
    plan: null,
    guidance: 'full',
    minutesOverride: null,
    keepSimple: false,
    bell: true,
    sessions: [],
    tools: [],
    abilities: {},
    abilityAsks: [],
    notesSeen: {},
    passagesRead: {},
    moments: [],
    reflections: [],
    lastSuggestionOn: null,
    welcomeBackSeenFor: null,
    paused: false,
    pausedOn: null,
    ownPractice: false,
    ownPracticeOn: null,
    // The stage is the person's own choice: { id, on } once they move, and
    // Discover until then. Forge may offer a move; it never makes one.
    stage: null,
    stageMoves: [],
    stageOfferDeclined: null,
    // The ability the person chose to work toward: { id, on }, or null for
    // Forge's suggestion. Changing it costs nothing and gates nothing.
    toward: null,
    // A bedtime practice keeps its question for the morning: { sessionId, on }.
    pendingReflection: null,
    // Refinements for someone who stays with it, marked as tried: { key: date }.
    experiences: {},
    // Ambient sound during sessions, for this Path. Off unless chosen.
    sound: 'off',
  };
}

/** The profile's Paths, normalised. Never mutates; missing data reads as empty. */
export function readPaths(profile) {
  const stored = profile?.paths;
  if (!stored || typeof stored !== 'object') return { version: PATHS_VERSION, focus: null };
  return { ...stored, version: PATHS_VERSION, focus: stored.focus || null };
}

/** One Path's state, filled out so every field reads safely, or null. */
export function pathState(paths, id) {
  const s = id ? paths?.[id] : null;
  if (!s || typeof s !== 'object' || META_KEYS.has(id)) return null;
  const base = freshPathState(s.way, s.startedOn || null);
  const arr = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const rec = (v) => (v && typeof v === 'object' && !Array.isArray(v) && v.id ? v : null);
  return {
    ...base, ...s,
    sessions: arr(s.sessions), tools: arr(s.tools), moments: arr(s.moments),
    reflections: arr(s.reflections), abilityAsks: arr(s.abilityAsks), reasons: arr(s.reasons),
    abilities: obj(s.abilities), notesSeen: obj(s.notesSeen), passagesRead: obj(s.passagesRead),
    stageMoves: arr(s.stageMoves),
    toward: rec(s.toward),
    pendingReflection: s.pendingReflection && typeof s.pendingReflection === 'object' && s.pendingReflection.sessionId ? s.pendingReflection : null,
    experiences: obj(s.experiences),
    sound: typeof s.sound === 'string' ? s.sound : 'off',
  };
}

/** Every Path this profile has started, in the order first started. */
export function startedPathIds(paths) {
  return Object.keys(paths || {})
    .filter(k => !META_KEYS.has(k) && paths[k] && typeof paths[k] === 'object')
    .sort((a, b) => String(paths[a].startedOn || '').localeCompare(String(paths[b].startedOn || '')));
}

/** `paths` with one Path's state replaced by `fn(state)`. */
export function withPath(paths, id, fn) {
  const cur = pathState(paths, id);
  const next = fn(cur);
  return { ...paths, version: PATHS_VERSION, [id]: next };
}

// ── Focus, pausing, stepping away ───────────────────────────────────────────
// Changing or pausing a Path never costs anything: every Path keeps all it has,
// and coming back picks up exactly where it was.

/**
 * Put a Path in focus. A Path started before keeps everything it had; one
 * started for the first time begins empty. A paused Path resumes. Any other
 * Path keeps everything, and simply isn't the focus.
 */
export function beginPath(paths, id, wayId, today, { focus = true } = {}) {
  const existing = pathState(paths, id);
  const state = existing
    ? { ...existing, way: wayId || existing.way, paused: false, pausedOn: null }
    : freshPathState(wayId, today);
  return { ...paths, version: PATHS_VERSION, focus: focus ? id : (paths?.focus || null), [id]: state };
}

/** Make a started Path the focus. Every other Path keeps everything. */
export function setFocus(paths, id) {
  if (!pathState(paths, id)) return paths;
  return { ...paths, version: PATHS_VERSION, focus: id };
}

export function pausePath(paths, id, today) {
  if (!pathState(paths, id)) return paths;
  return withPath(paths, id, s => ({ ...s, paused: true, pausedOn: today }));
}

export function resumePath(paths, id) {
  if (!pathState(paths, id)) return paths;
  return { ...withPath(paths, id, s => ({ ...s, paused: false, pausedOn: null })), focus: id };
}

/** No Path in focus. Every Path keeps its history. */
export function clearFocus(paths) {
  return { ...paths, version: PATHS_VERSION, focus: null };
}

// ── Recording ───────────────────────────────────────────────────────────────

let seq = 0;
const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * One practice, as recorded. `seconds` is what the timer actually ran;
 * nothing judges it. `completed` only says whether a chosen length was reached.
 */
export function sessionRecord({ practiceId, kind = 'guided', way = null, minutes = 0, seconds = 0, completed = false, first = false, offApp = false, stayedPast = false, passageId = null, variationId = null, today, id = null }) {
  return {
    id: id || newId('ses'),
    date: today,
    practiceId,
    kind,
    way,
    minutes: Number(minutes) || 0,
    seconds: Math.max(0, Math.round(Number(seconds) || 0)),
    completed: !!completed,
    first: !!first,
    offApp: !!offApp,
    stayedPast: !!stayedPast,
    passageId: passageId || null,
    // The technique (a variation of the practice) chosen, if any.
    variationId: variationId || null,
    liked: false,
    feeling: null,
    asked: false,
  };
}

export function addSession(state, rec) {
  const passagesRead = rec.passageId && !state.passagesRead?.[rec.passageId]
    ? { ...(state.passagesRead || {}), [rec.passageId]: rec.date }
    : (state.passagesRead || {});
  return {
    ...state,
    firstSessionDone: state.firstSessionDone || !!rec.first,
    passagesRead,
    sessions: [...state.sessions, rec].slice(-MAX_SESSIONS),
  };
}

/** Feedback on a recorded session: "I liked this", and the optional after-practice question. */
export function updateSession(state, sessionId, patch) {
  const allowed = {};
  if ('liked' in patch) allowed.liked = !!patch.liked;
  if ('feeling' in patch) allowed.feeling = patch.feeling || null;
  if ('asked' in patch) allowed.asked = !!patch.asked;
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

/**
 * A reflection: a private note in the person's own words, on a milestone, a
 * practice or simply a look back. Kept on the phone; empty text saves nothing.
 */
export function addReflection(state, { key, prompt = null, text, today }) {
  const t = String(text || '').trim().slice(0, REFLECTION_CHARS);
  if (!t) return state;
  return {
    ...state,
    reflections: [...state.reflections, { id: newId('ref'), date: today, key: key || 'lookback', prompt, text: t }].slice(-MAX_REFLECTIONS),
  };
}

export function removeReflection(state, reflectionId) {
  return { ...state, reflections: state.reflections.filter(r => r.id !== reflectionId) };
}

export function setAbility(spec, state, abilityId, status, today) {
  if (!spec?.abilities?.some(a => a.id === abilityId)) return state;
  if (status !== 'yes' && status !== 'not_yet' && status !== null) return state;
  const abilities = { ...state.abilities };
  if (status === null) delete abilities[abilityId];
  else abilities[abilityId] = { status, on: today };
  // An ability the person was working toward, now theirs: the suggestion
  // moves on to the next one, and they can still choose any other.
  const toward = status === 'yes' && state.toward?.id === abilityId ? null : (state.toward ?? null);
  return { ...state, abilities, toward };
}

export function markAbilityAsked(state, abilityId, today) {
  return { ...state, abilityAsks: [...state.abilityAsks, { id: abilityId, on: today }].slice(-60) };
}

export function markNoteSeen(state, noteId, today) {
  if (state.notesSeen[noteId]) return state;
  return { ...state, notesSeen: { ...state.notesSeen, [noteId]: today } };
}

// ── Stages ──────────────────────────────────────────────────────────────────

export function recognizedAbilities(spec, state) {
  return (spec?.abilities || []).filter(a => state?.abilities?.[a.id]?.status === 'yes').map(a => a.id);
}

/**
 * The thresholds into each stage, from the Path's own abilities: a stage
 * begins once as many abilities are recognized as all the stages before it
 * hold. A Path with 2, 3, 3 and 2 abilities per stage moves at 2, 5 and 8.
 * The order of abilities is loose: any ability counts toward any stage.
 */
export function stageThresholds(spec) {
  let sum = 0;
  return STAGES.map((st) => {
    const at = sum;
    sum += (spec?.abilities || []).filter(a => a.stage === st.id).length;
    return at;
  });
}

/**
 * Where someone is: the stage THEY chose, and Discover until they choose one.
 * Never moved by time, sessions or minutes, and never moved by Forge either:
 * recognized abilities can only prompt an offer (`stageOffer`), which the
 * person may take, put off or ignore.
 */
export function stageOf(spec, state) {
  const id = state?.stage?.id;
  return STAGES.find(s => s.id === id) || STAGES[0];
}

/**
 * The stage a person's own answers point to: the furthest stage whose
 * threshold their recognized abilities meet, or Embrace once they have chosen
 * their own practice. A suggestion only; see `stageOffer`.
 */
export function suggestedStage(spec, state) {
  if (!state) return STAGES[0];
  if (state.ownPractice) return STAGES[STAGES.length - 1];
  const n = recognizedAbilities(spec, state).length;
  const th = stageThresholds(spec);
  let idx = 0;
  th.forEach((t, i) => { if (i > 0 && n >= t && t > 0) idx = i; });
  return STAGES[idx];
}

/**
 * The move Forge may offer, or null: the suggested stage when it lies beyond
 * the chosen one. "Not now" holds that offer back until the person's answers
 * point further still, so it is never repeated after every practice.
 */
export function stageOffer(spec, state) {
  if (!state) return null;
  const idx = (st) => STAGES.findIndex(s => s.id === st);
  const here = idx(stageOf(spec, state).id);
  const sug = suggestedStage(spec, state);
  if (idx(sug.id) <= here) return null;
  const declined = state.stageOfferDeclined?.stageId;
  if (declined && idx(sug.id) <= idx(declined)) return null;
  return sug;
}

/** Move to a stage, forward or back, because the person chose to. Nothing is lost either way. */
export function moveStage(spec, state, stageId, today) {
  if (!state || !STAGES.some(s => s.id === stageId)) return state;
  if (stageOf(spec, state).id === stageId) return state;
  return {
    ...state,
    stage: { id: stageId, on: today },
    stageMoves: [...(state.stageMoves || []), { id: stageId, on: today }].slice(-40),
    stageOfferDeclined: null,
  };
}

/** "Not now" to an offered move. The stage stays exactly where the person put it. */
export function declineStageOffer(state, stageId, today) {
  if (!state || !stageId) return state;
  return { ...state, stageOfferDeclined: { stageId, on: today } };
}

/**
 * The stages a person has moved into, each with the date they first chose it.
 * Moving back later takes nothing away: a stage once reached stays in the
 * journey.
 */
export function stageHistory(spec, state) {
  const out = [];
  for (const m of state?.stageMoves || []) {
    if (!m || m.id === STAGES[0].id || !STAGES.some(s => s.id === m.id)) continue;
    if (!out.some(s => s.stageId === m.id)) out.push({ stageId: m.id, on: m.on || null });
  }
  return out;
}

// ── Reading ─────────────────────────────────────────────────────────────────

/** The most recent date anything was practised: a session or a tool. */
export function lastActivity(state) {
  const dates = activityDates(state);
  return dates.length ? dates.at(-1) : null;
}

function activityDates(state) {
  return [...(state?.sessions || []).map(s => s.date), ...(state?.tools || []).map(t => t.date)].filter(Boolean).sort();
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

export function visibleWays(spec, faithOn) { return (spec?.ways || []).filter(w => !w.faithOnly || faithOn); }
export function visiblePractices(spec, faithOn) { return (spec?.practices || []).filter(p => !p.faithOnly || faithOn); }
export function visibleReasons(spec, faithOn) { return (spec?.reasons || []).filter(r => !r.faithOnly || faithOn); }
export function visiblePassages(spec, faithOn, faithOnly = false) {
  return (spec?.passages || []).filter(p => (faithOnly ? p.faith : (!p.faith || false)) && (!p.faith || faithOn));
}

export const getWay = (spec, id) => spec?.ways?.find(w => w.id === id) || null;
export const getPractice = (spec, id) => spec?.practices?.find(p => p.id === id) || null;
export const getFirstSession = (spec, id) => spec?.firstSessions?.find(s => s.id === id) || null;
export const getTool = (spec, id) => spec?.tools?.find(t => t.id === id) || null;
export const getAbility = (spec, id) => spec?.abilities?.find(a => a.id === id) || null;
export const getNote = (spec, id) => spec?.notes?.find(n => n.id === id) || null;
export const getFeeling = (spec, id) => spec?.feelings?.find(f => f.id === id) || null;
export const getPassage = (spec, id) => spec?.passages?.find(p => p.id === id) || null;

/**
 * The practice to lead with: what the person chooses most, with any session
 * marked "I liked this" counting double and ties going to the most recent.
 * Falls back to the first practice of their way, then the Path's first.
 */
export function preferredPractice(spec, state, faithOn = false) {
  const allowed = new Set(visiblePractices(spec, faithOn).map(p => p.id));
  const recent = (state?.sessions || []).filter(s => allowed.has(s.practiceId)).slice(-20);
  if (recent.length) {
    const score = new Map();
    const lastSeen = new Map();
    recent.forEach((s, i) => {
      score.set(s.practiceId, (score.get(s.practiceId) || 0) + 1 + (s.liked ? 1 : 0));
      lastSeen.set(s.practiceId, i);
    });
    const best = [...score.entries()].sort((a, b) => (b[1] - a[1]) || (lastSeen.get(b[0]) - lastSeen.get(a[0])))[0];
    if (best) return getPractice(spec, best[0]);
  }
  const way = getWay(spec, state?.way);
  const fromWay = way?.practices?.find(id => allowed.has(id));
  return getPractice(spec, fromWay) || visiblePractices(spec, faithOn)[0] || null;
}

/**
 * The length to offer. "Make it lighter for a while" wins until a different
 * length is chosen; then the one picked most for this practice, else the plan's
 * length, else the practice's default.
 */
export function preferredMinutes(spec, state, practiceId) {
  const override = Number(state?.minutesOverride);
  if (override > 0) return override;
  const practice = getPractice(spec, practiceId);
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

/** The next passage to read, in the Path's order, skipping ones already read; then from the top. */
export function nextPassage(spec, state, faithOn = false, faithOnly = false) {
  const list = visiblePassages(spec, faithOn, faithOnly);
  if (!list.length) return null;
  const read = state?.passagesRead || {};
  return list.find(p => !read[p.id]) || list[0];
}

// ── Rhythm ──────────────────────────────────────────────────────────────────

/** True when the person chose particular days and this date is one of them. */
export function isRhythmDay(rhythm, date) {
  const days = Array.isArray(rhythm?.days) ? rhythm.days : [];
  if (!days.length) return false;
  return days.includes(weekdayOf(date));
}

// ── When Forge asks ─────────────────────────────────────────────────────────

/**
 * Whether to ask the after-practice question for the session just recorded
 * (the last in the list). Always after the very first, so someone who found it
 * restless is offered another way; after that, every few sessions and never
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
 * Which ability, if any, to ask about now. Only with a reason the Path
 * declares (`spec.triggers`: a tool just used, a saved moment, sessions that
 * often feel a particular way, sessions they liked) and at most one question a
 * week. A recognized ability is never asked again; "Not yet" can come up again
 * after a fortnight.
 */
export function abilityToAsk(spec, state, trigger, today) {
  if (!state || !trigger) return null;
  const id = spec?.triggers?.[trigger];
  if (!id || !getAbility(spec, id)) return null;
  if (state.abilities?.[id]?.status === 'yes') return null;
  const asks = state.abilityAsks || [];
  const lastAny = asks.map(a => a.on).filter(Boolean).sort().at(-1);
  if (lastAny && daysBetween(lastAny, today) < ABILITY_ASK_GAP_DAYS) return null;
  const lastThis = asks.filter(a => a.id === id).map(a => a.on).sort().at(-1);
  if (lastThis && daysBetween(lastThis, today) < ABILITY_REASK_DAYS) return null;
  const sessions = state.sessions || [];
  if (trigger.startsWith('feeling:')) {
    const f = trigger.slice('feeling:'.length);
    if (sessions.slice(-5).filter(s => s.feeling === f).length < 2) return null;
  }
  if (trigger === 'session:liked' && sessions.filter(s => s.liked).length < 2) return null;
  return id;
}

/**
 * Whether Forge may suggest something new right now: only with a reason (the
 * caller has one), never while "Keep it simple" or your own practice is on,
 * and at most once a week.
 */
export function maySuggest(state, today) {
  if (!state || state.keepSimple || state.ownPractice) return false;
  if (!state.lastSuggestionOn) return true;
  return daysBetween(state.lastSuggestionOn, today) >= SUGGESTION_GAP_DAYS;
}

export function markSuggested(state, today) {
  return { ...state, lastSuggestionOn: today };
}

// ── Milestones ──────────────────────────────────────────────────────────────

/**
 * The person's journey, newest first, read entirely from what they have done
 * and chosen: starting, a first practice, each ability they recognize in
 * themselves, each stage they chose to move into, coming back after a break,
 * choosing their own practice. None comes from a count of sessions or
 * minutes: doing the same practice again earns nothing, and none is ever taken
 * away for absence. Each carries a stable key so a reflection can be attached.
 */
export function milestones(spec, state) {
  if (!state) return [];
  const out = [];
  if (state.startedOn) out.push({ key: 'started', kind: 'started', date: state.startedOn });

  const acts = [
    ...(state.sessions || []).map(s => ({ date: s.date, ref: s.practiceId, type: 'practice' })),
    ...(state.tools || []).map(t => ({ date: t.date, ref: t.toolId, type: 'tool' })),
  ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (acts.length) out.push({ key: 'first', kind: 'first', date: acts[0].date, ref: acts[0].ref, refType: acts[0].type });

  for (const id of recognizedAbilities(spec, state)) {
    out.push({ key: `ability:${id}`, kind: 'ability', date: state.abilities[id].on, ref: id });
  }
  for (const st of stageHistory(spec, state)) {
    out.push({ key: `stage:${st.stageId}`, kind: 'stage', date: st.on, ref: st.stageId });
  }

  // Coming back after a break of two weeks or more.
  const dates = [...new Set(acts.map(a => a.date))];
  for (let i = 1; i < dates.length; i++) {
    if (daysBetween(dates[i - 1], dates[i]) >= WELCOME_BACK_GAP_DAYS) {
      out.push({ key: `returned:${dates[i]}`, kind: 'returned', date: dates[i] });
    }
  }
  if (state.ownPractice) out.push({ key: 'own', kind: 'own', date: state.ownPracticeOn || null });

  return out
    .filter(m => m.date)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.kind === 'stage') - (a.kind === 'stage'));
}

// ── Lookups for the screens ─────────────────────────────────────────────────

export function firstSessionFor(spec, wayId) {
  const way = getWay(spec, wayId);
  return way?.first ? getFirstSession(spec, way.first) : null;
}

/** The verb a plan uses, from the way someone practises: "sit", "wind down", "read". */
export function planVerb(spec, wayId) {
  return getWay(spec, wayId)?.verb || spec?.planVerb || 'practice';
}

// ── Abilities, practices and techniques ─────────────────────────────────────
// A practice declares the abilities it builds (`builds`), and so may each of
// its variations: the techniques. The links describe; they never gate. Every
// practice stays open, every technique can be tried at any time, and an
// ability becomes the person's only when they recognize it in their own life.

const DAY_HOURS = [5, 17];   // a way marked `when: 'day'` suits 5am–5pm; 'evening' the rest

/** A technique's stable id within its practice: its name, as a slug. */
export function variationKey(v) {
  return v?.id || String(v?.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function getVariation(practice, key) {
  if (!practice || !key) return null;
  return (practice.variations || []).find(v => variationKey(v) === key) || null;
}

/** The abilities a practice builds, with a technique's own added. */
export function buildsOf(spec, practiceId, variationId = null) {
  const p = getPractice(spec, practiceId);
  if (!p) return [];
  const v = getVariation(p, variationId);
  return [...new Set([...(p.builds || []), ...(v?.builds || [])])].filter(id => getAbility(spec, id));
}

/** Everything that builds an ability: practices, their techniques, and tools. */
export function abilityBuilders(spec, abilityId, faithOn = false) {
  const practices = [];
  for (const p of visiblePractices(spec, faithOn)) {
    if ((p.builds || []).includes(abilityId)) practices.push({ practice: p, variation: null });
    for (const v of p.variations || []) {
      if ((v.builds || []).includes(abilityId)) practices.push({ practice: p, variation: v });
    }
  }
  const tools = (spec?.tools || []).filter(t => (t.builds || []).includes(abilityId));
  return { practices, tools };
}

/** Techniques the person has tried, as `practiceId:variationId`. */
export function triedTechniques(state) {
  return new Set((state?.sessions || []).filter(s => s.variationId).map(s => `${s.practiceId}:${s.variationId}`));
}

/**
 * Abilities the person has practiced toward: built by any practice,
 * technique or tool they have used. Descriptive only; recognizing an ability
 * never depends on it.
 */
export function practicedAbilities(spec, state) {
  const out = new Set();
  for (const s of state?.sessions || []) buildsOf(spec, s.practiceId, s.variationId).forEach(id => out.add(id));
  for (const t of state?.tools || []) (getTool(spec, t.toolId)?.builds || []).forEach(id => out.add(id));
  return out;
}

const stageIndex = (id) => STAGES.findIndex(s => s.id === id);

/**
 * The ability Forge suggests working toward: one the person hasn't
 * recognized, from the stage they chose (then later stages, then earlier
 * ones), preferring what their usual practice builds. A suggestion only:
 * nothing is required before a first practice, and the person may choose any
 * other at any time (`setToward`).
 */
export function recommendedAbility(spec, state, faithOn = false) {
  const recognized = new Set(recognizedAbilities(spec, state));
  const open = (spec?.abilities || []).filter(a => !recognized.has(a.id));
  if (!open.length) return null;
  // Not started yet: what the first practice it would begin with builds.
  const way = state ? null : defaultWay(spec, faithOn);
  const practice = state ? preferredPractice(spec, state, faithOn) : getPractice(spec, getFirstSession(spec, way?.first)?.practiceId);
  const built = new Set(practice?.builds || []);
  const here = stageIndex(stageOf(spec, state).id);
  const order = (spec.abilities || []).map(a => a.id);
  return [...open].sort((a, b) => {
    const sa = stageIndex(a.stage); const sb = stageIndex(b.stage);
    return ((sa < here) - (sb < here)) || (sa - sb) || (built.has(b.id) - built.has(a.id)) || (order.indexOf(a.id) - order.indexOf(b.id));
  })[0];
}

/** What the person is working toward: { ability, chosen }, or null when every ability is theirs. */
export function towardAbility(spec, state, faithOn = false) {
  const chosen = state?.toward?.id ? getAbility(spec, state.toward.id) : null;
  if (chosen && state.abilities?.[chosen.id]?.status !== 'yes') return { ability: chosen, chosen: true };
  const rec = recommendedAbility(spec, state, faithOn);
  return rec ? { ability: rec, chosen: false } : null;
}

/** Choose what to work toward, or `null` to follow Forge's suggestion again. */
export function setToward(spec, state, abilityId, today) {
  if (!state) return state;
  if (abilityId === null) return { ...state, toward: null };
  if (!getAbility(spec, abilityId)) return state;
  return { ...state, toward: { id: abilityId, on: today } };
}

/**
 * The technique to suggest with a practice: one that builds the ability being
 * worked toward. None while "Keep it simple" or your own practice is on, and
 * none when the practice itself already builds that ability.
 */
export function suggestedTechnique(spec, state, practice, abilityId) {
  if (!practice || !abilityId || state?.keepSimple || state?.ownPractice) return null;
  if ((practice.builds || []).includes(abilityId)) return null;
  return (practice.variations || []).find(v => (v.builds || []).includes(abilityId)) || null;
}

/**
 * Where an ability stands for this person: 'recognized' (theirs), 'toward'
 * (what they're working toward), 'practicing' (something they've done builds
 * it) or 'ahead'.
 */
export function abilityStatus(spec, state, abilityId, { toward = null, practiced = null } = {}) {
  if (state?.abilities?.[abilityId]?.status === 'yes') return 'recognized';
  if (toward && toward === abilityId) return 'toward';
  const done = practiced || practicedAbilities(spec, state);
  return done.has(abilityId) ? 'practicing' : 'ahead';
}

/** A refinement ("for someone who stays with it") as a stable key. */
export const experienceKey = (practiceId, index) => `${practiceId}:${index}`;

/** Mark a refinement tried, or not. Nothing depends on it. */
export function markExperience(state, key, today, tried = true) {
  const experiences = { ...(state?.experiences || {}) };
  if (tried) experiences[key] = experiences[key] || today;
  else delete experiences[key];
  return { ...state, experiences };
}

// ── When a way suits, and bedtime ───────────────────────────────────────────

/** Whether a way suits this hour: `when: 'day'` or `'evening'`, or any time. */
export function waySuits(way, hour) {
  if (!way?.when || !Number.isFinite(hour)) return true;
  const day = hour >= DAY_HOURS[0] && hour < DAY_HOURS[1];
  return way.when === 'day' ? day : way.when === 'evening' ? !day : true;
}

/**
 * The way a first practice starts with, from the library's Begin: the first
 * way (in the Path's own order) with a first experience that suits the hour.
 */
export function defaultWay(spec, faithOn = false, hour = new Date().getHours()) {
  const ways = visibleWays(spec, faithOn).filter(w => w.first && getFirstSession(spec, w.first));
  return ways.find(w => waySuits(w, hour)) || ways[0] || null;
}

/**
 * A practice done at bedtime: one that belongs only to ways marked `bedtime`
 * (or is started from one), done in the evening or the night. Its screen can
 * dim, and its question waits for the morning.
 */
export function isBedtime(spec, practiceId, wayId = null, hour = new Date().getHours()) {
  if (waySuits({ when: 'day' }, hour)) return false;
  const holders = (spec?.ways || []).filter(w => (w.practices || []).includes(practiceId));
  const way = getWay(spec, wayId);
  if (way && holders.includes(way)) return !!way.bedtime;
  return holders.length > 0 && holders.every(w => w.bedtime);
}

export const PENDING_REFLECTION_DAYS = 3;

/**
 * Keep a bedtime practice's questions for the morning. `ask`: whether "How
 * was that?" was due, so the morning asks it no more often than usual.
 */
export function setPendingReflection(state, sessionId, today, ask = false) {
  return { ...state, pendingReflection: { sessionId, on: today, ask: !!ask } };
}

export function clearPendingReflection(state) {
  return state?.pendingReflection ? { ...state, pendingReflection: null } : state;
}

/**
 * The bedtime practice to ask about now, or null: from a previous night,
 * within a few days. One left longer is simply let go; nothing is owed.
 */
export function pendingReflectionDue(state, today) {
  const pr = state?.pendingReflection;
  if (!pr?.sessionId) return null;
  const gap = daysBetween(pr.on, today);
  if (!(gap >= 1) || gap > PENDING_REFLECTION_DAYS) return null;
  return (state.sessions || []).find(s => s.id === pr.sessionId) || null;
}
