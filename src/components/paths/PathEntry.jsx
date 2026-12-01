import { useApp } from '../../context/AppContext';
import { getTodayStr } from '../../utils/dateUtils';
import TrainingScene from '../training/TrainingScene';
import { CALM_MIND, CALM_MIND_ID } from '../../data/paths/calmMind';
import {
  readPaths, pathState, preferredPractice, preferredMinutes, stageOf, practisedOn,
} from '../../utils/paths';

/**
 * The two ways into Paths: a card on Home and a row on Today.
 *
 * Neither is a checklist. There is no checkbox, no count and nothing marked
 * missed: the card is an invitation, and the row says what your practice is
 * and offers to start it. Opening either changes nothing.
 */

function usePath() {
  const { profile } = useApp();
  const paths = readPaths(profile);
  const state = pathState(paths, CALM_MIND_ID);
  const inFocus = paths.focus === CALM_MIND_ID && !!state;
  const faithOn = !!profile?.faithEnabled;
  return { state, inFocus, faithOn };
}

/** Home: an invitation before a Path is chosen, then the way back into it. */
export function HomePathCard({ onOpen }) {
  const { state, inFocus, faithOn } = usePath();
  const today = getTodayStr();

  if (!inFocus) {
    return (
      <section className="f41-card pth-hc" data-testid="home-path-card" data-state="invite">
        <div className="f41-card-head">
          <h3 className="f41-card-title">Paths</h3>
          <span className="f41-card-meta">No XP · nothing to lose</span>
        </div>
        <div className="pth-hc-row">
          <span className="pth-hc-emoji" aria-hidden="true">{CALM_MIND.emoji}</span>
          <div className="pth-hc-text">
            <div className="pth-hc-title">{CALM_MIND.name}</div>
            <div className="pth-hc-sub">{CALM_MIND.promise}</div>
          </div>
        </div>
        <button type="button" className="pth-btn ghost pth-hc-btn" onClick={() => onOpen()} data-testid="home-path-open">
          Explore
        </button>
      </section>
    );
  }

  const practice = preferredPractice(state, faithOn);
  const minutes = preferredMinutes(state, practice.id);
  const stage = stageOf(state);
  const everydayOnly = state.way === 'everyday' && state.sessions.length === 0;
  return (
    <section className="f41-card pth-hc" data-testid="home-path-card" data-state={state.paused ? 'paused' : 'active'}>
      <div className="f41-card-head">
        <h3 className="f41-card-title">Your Path</h3>
        <span className="f41-card-meta">{stage.name}</span>
      </div>
      <button type="button" className="pth-hc-row as-button" onClick={() => onOpen()} data-testid="home-path-open">
        <span className="pth-row-thumb"><TrainingScene scene={practice.scene} still /></span>
        <span className="pth-hc-text">
          <span className="pth-hc-title">{CALM_MIND.name}</span>
          <span className="pth-hc-sub">
            {state.paused
              ? 'Paused. Everything is right where you left it.'
              : everydayOnly ? 'Everyday moments' : `${practice.name} · ${minutes} min`}
            {!state.paused && practisedOn(state, today) ? ' · practiced today' : ''}
          </span>
        </span>
        <span className="pth-row-go" aria-hidden="true">›</span>
      </button>
      {!state.paused && !everydayOnly && (
        <button type="button" className="pth-btn primary pth-hc-btn" onClick={() => onOpen({ start: practice.id, minutes })} data-testid="home-path-start">
          Start · {minutes} min
        </button>
      )}
    </section>
  );
}

/** Today: one quiet row for the Path in focus, with no checkbox. */
export function TodayPathRow({ onOpen }) {
  const { state, inFocus, faithOn } = usePath();
  if (!inFocus || state.paused) return null;
  const today = getTodayStr();
  const practice = preferredPractice(state, faithOn);
  const minutes = preferredMinutes(state, practice.id);
  const done = practisedOn(state, today);
  const everydayOnly = state.way === 'everyday' && state.sessions.length === 0;
  return (
    <section className="f4-card pth-today" data-testid="today-path-row" data-done={done ? 'yes' : 'no'}>
      <button type="button" className="pth-today-row" onClick={() => onOpen(everydayOnly ? { screen: 'tools' } : { start: practice.id, minutes })}>
        <span className="pth-row-thumb"><TrainingScene scene={practice.scene} still /></span>
        <span className="pth-hc-text">
          <span className="pth-today-kicker">{CALM_MIND.shortName}</span>
          <span className="pth-hc-title">{everydayOnly ? 'Everyday tools' : `${practice.name} · ${minutes} min`}</span>
          <span className="pth-hc-sub">{done ? 'Practiced today. Again whenever you like.' : 'Whenever suits you today.'}</span>
        </span>
        <span className="pth-today-go">{done ? 'Again' : everydayOnly ? 'Open' : 'Practice'}</span>
      </button>
    </section>
  );
}
