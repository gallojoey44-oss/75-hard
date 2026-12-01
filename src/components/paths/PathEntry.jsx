import { useApp } from '../../context/AppContext';
import { getTodayStr } from '../../utils/dateUtils';
import TrainingScene from '../training/TrainingScene';
import { AVAILABLE_PATHS, getPathSpec } from '../../data/paths';
import { LIBRARY, RHYTHM_COPY } from '../../data/paths/framework';
import {
  readPaths, pathState, preferredPractice, preferredMinutes, stageOf, practisedOn, isRhythmDay, startedPathIds,
} from '../../utils/paths';
import { pathThemeStyle } from '../../utils/pathTheme';

/**
 * The two ways into Paths of Growth: a card on Home and a row on Today.
 *
 * Neither is a checklist. There is no checkbox, no count and nothing marked
 * missed. Before a Path is in focus, the card invites someone into the library
 * and names every Path equally; after, it shows the Path in focus, whichever
 * it is, and offers to start its practice. Opening either changes nothing.
 */

function useFocusPath() {
  const { profile } = useApp();
  const paths = readPaths(profile);
  const spec = paths.focus ? getPathSpec(paths.focus) : null;
  const state = spec && spec.available !== false ? pathState(paths, spec.id) : null;
  const faithOn = !!profile?.faithEnabled;
  return { paths, spec: state ? spec : null, state, faithOn };
}

/** What the focus Path leads with today: a practice and its length, or the tools. */
function leadWith(spec, state, faithOn) {
  const everydayOnly = state.way === 'everyday' && state.sessions.length === 0;
  const practice = everydayOnly ? null : preferredPractice(spec, state, faithOn);
  const untimed = practice && practice.kind === 'activity' && !(practice.minutes || []).length;
  const minutes = practice && !untimed ? preferredMinutes(spec, state, practice.id) : 0;
  return { everydayOnly: everydayOnly || !practice, practice, minutes, untimed };
}

/** Home: an invitation into the library, then the Path in focus. */
export function HomePathCard({ onOpen }) {
  const { paths, spec, state, faithOn } = useFocusPath();
  const today = getTodayStr();

  if (!spec) {
    const kept = startedPathIds(paths).length > 0;
    return (
      <section className="f41-card pth-hc" data-testid="home-path-card" data-state="invite">
        <div className="f41-card-head">
          <h3 className="f41-card-title">{LIBRARY.title}</h3>
          <span className="f41-card-meta">No XP · nothing to lose</span>
        </div>
        <p className="pth-hc-q">{LIBRARY.growQuestion}</p>
        <ul className="pth-hc-paths" aria-label="Paths">
          {AVAILABLE_PATHS.map(p => (
            <li key={p.id} style={pathThemeStyle(p)}><span aria-hidden="true">{p.emoji}</span> {p.name}</li>
          ))}
        </ul>
        {kept && <p className="pth-hc-sub">Your Paths are kept exactly as you left them.</p>}
        <button type="button" className="pth-btn ghost pth-hc-btn" onClick={() => onOpen({ library: true })} data-testid="home-path-open">
          Explore Paths
        </button>
      </section>
    );
  }

  const { everydayOnly, practice, minutes, untimed } = leadWith(spec, state, faithOn);
  const stage = stageOf(spec, state);
  return (
    <section className="f41-card pth-hc" style={pathThemeStyle(spec)} data-testid="home-path-card" data-state={state.paused ? 'paused' : 'active'} data-path={spec.id}>
      <div className="f41-card-head">
        <h3 className="f41-card-title">Your Path</h3>
        <span className="f41-card-meta">{stage.name}</span>
      </div>
      <button type="button" className="pth-hc-row as-button" onClick={() => onOpen()} data-testid="home-path-open">
        <span className="pth-row-thumb"><TrainingScene scene={practice?.scene || spec.scene} still /></span>
        <span className="pth-hc-text">
          <span className="pth-hc-title">{spec.name}</span>
          <span className="pth-hc-sub">
            {state.paused
              ? 'Paused. Everything is right where you left it.'
              : everydayOnly ? 'Everyday moments' : untimed ? practice.name : `${practice.name} · ${minutes} min`}
            {!state.paused && practisedOn(state, today) ? ' · practiced today' : ''}
          </span>
        </span>
        <span className="pth-row-go" aria-hidden="true">›</span>
      </button>
      {!state.paused && !everydayOnly && (
        <button type="button" className="pth-btn primary pth-hc-btn" onClick={() => onOpen({ start: practice.id, minutes })} data-testid="home-path-start">
          {untimed ? 'Open' : `Start · ${minutes} min`}
        </button>
      )}
    </section>
  );
}

/** Today: one quiet row for the Path in focus, with no checkbox. */
export function TodayPathRow({ onOpen }) {
  const { spec, state, faithOn } = useFocusPath();
  if (!spec || state.paused) return null;
  const today = getTodayStr();
  const { everydayOnly, practice, minutes, untimed } = leadWith(spec, state, faithOn);
  const done = practisedOn(state, today);
  const line = done ? RHYTHM_COPY.practisedToday : isRhythmDay(state.rhythm, today) ? RHYTHM_COPY.rhythmDay : RHYTHM_COPY.anyDay;
  return (
    <section className="f4-card pth-today" style={pathThemeStyle(spec)} data-testid="today-path-row" data-path={spec.id} data-done={done ? 'yes' : 'no'}>
      <button type="button" className="pth-today-row" onClick={() => onOpen(everydayOnly ? { screen: 'tools' } : { start: practice.id, minutes })}>
        <span className="pth-row-thumb"><TrainingScene scene={practice?.scene || spec.scene} still /></span>
        <span className="pth-hc-text">
          <span className="pth-today-kicker">{spec.shortName}</span>
          <span className="pth-hc-title">{everydayOnly ? 'Everyday tools' : untimed ? practice.name : `${practice.name} · ${minutes} min`}</span>
          <span className="pth-hc-sub" data-testid="today-path-line">{line}</span>
        </span>
        <span className="pth-today-go">{done ? 'Again' : everydayOnly || untimed ? 'Open' : 'Practice'}</span>
      </button>
    </section>
  );
}
