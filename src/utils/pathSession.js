/**
 * A Path session's cues, as a plain function of time.
 *
 * Every session offers three guidance levels:
 *   Full       a cue every minute or so
 *   Light      cues at the start, middle and end
 *   Bells only a bell to start and finish, and no words
 *
 * A first session follows its own written script whatever the level, because
 * it is someone's first time. Everything here is derived from the seconds
 * elapsed, which come from timestamps (utils/sessionTimer), so a locked phone
 * or a throttled tab can never put the words out of step with the clock.
 */
import { SESSION_END } from '../data/paths/framework.js';

const RETURN_EVERY = 75;   // seconds between repeats of the return cue (Full)

/**
 * The cue timeline for a guided session: [{ at, text, label?, orb?, returnCue? }],
 * sorted by `at` (seconds). The last minute holds the closing step. Takes the
 * practice itself (from any Path) or a first session's script.
 */
export function buildTimeline({ firstSession = null, practice = null, minutes, guidance = 'full' }) {
  const total = Math.max(60, Math.round((Number(minutes) || 1) * 60));

  if (firstSession) {
    return firstSession.phases.map(p => ({ at: p.at, label: p.label, text: p.text, sub: p.sub || null, orb: p.orb || null }));
  }

  if (!practice?.steps?.length) return [];
  const steps = practice.steps;
  const last = steps.length - 1;
  const rc = practice.returnCue;                       // the step that returns attention, if any
  // Most practices end on a closing step. Listening's last step IS its return,
  // so it has no separate close: the return simply carries on to the end.
  const hasClose = rc == null || rc < last;
  const closeAt = Math.max(Math.round(total * 0.75), total - 60);

  if (guidance === 'bells') return [];

  if (guidance === 'light') {
    const mid = rc != null ? rc : Math.floor(last / 2);
    const out = [
      { at: 0, text: steps[0] },
      { at: Math.round(total / 2), text: steps[mid], returnCue: true },
    ];
    if (hasClose) out.push({ at: closeAt, text: steps[last] });
    return out;
  }

  // Full: the opening steps, at most about ninety seconds apart; then the
  // return cue every minute or so; then the closing step.
  const opening = hasClose ? last : last + 1;
  const end = hasClose ? closeAt : total;
  // Long sessions: the first ~45%, capped at ninety seconds a step. Short
  // ones may use more of the session, so no step shows for under 15 seconds.
  const steps15 = Math.min(15 * (opening - 1), end - 15);
  const openSpan = Math.max(0, Math.min(90 * Math.max(1, opening - 1), Math.max(Math.round(total * 0.45), steps15), end - 15));
  const out = [];
  for (let i = 0; i < opening; i++) {
    out.push({ at: Math.round((openSpan * i) / Math.max(1, opening - 1)), text: steps[i] });
  }
  if (rc != null) {
    for (let t = openSpan + RETURN_EVERY; t <= end - 45; t += RETURN_EVERY) {
      out.push({ at: t, text: steps[rc], returnCue: true });
    }
  }
  if (hasClose) out.push({ at: closeAt, text: steps[last] });
  return out.sort((a, b) => a.at - b.at);
}

/** The cue showing at `elapsedSec`, and its index (for re-announcing a repeat). */
export function cueAt(timeline, elapsedSec) {
  let idx = -1;
  for (let i = 0; i < timeline.length; i++) { if (timeline[i].at <= elapsedSec) idx = i; else break; }
  return idx >= 0 ? { ...timeline[idx], index: idx } : null;
}

/** The closing line, once the chosen length is reached: the practice's own, or the framework's. */
export const endLine = (practice = null) => practice?.sessionEnd || SESSION_END;

/**
 * Where a paced breath is, `t` seconds into a cycle of `inS` in and `outS`
 * out (with optional holds): { phase: 'in'|'hold'|'out'|'rest', progress 0–1 }.
 */
export function breathPhase(t, { in: inS = 4, out: outS = 6, holdIn = 0, holdOut = 0 } = {}) {
  const cycle = inS + holdIn + outS + holdOut;
  const x = ((t % cycle) + cycle) % cycle;
  if (x < inS) return { phase: 'in', progress: x / inS };
  if (x < inS + holdIn) return { phase: 'hold', progress: 1 };
  if (x < inS + holdIn + outS) return { phase: 'out', progress: 1 - (x - inS - holdIn) / outS };
  return { phase: 'rest', progress: 0 };
}

/** Seconds past the chosen length that count as staying with it. */
export const STAYED_PAST_SECONDS = 30;
