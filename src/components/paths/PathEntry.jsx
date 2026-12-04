import { useApp } from '../../context/AppContext';
import { AVAILABLE_PATHS, getPathSpec } from '../../data/paths';
import { LIBRARY } from '../../data/paths/framework';
import { readPaths, pathState, skillStatuses, treeProgress, startedPathIds } from '../../utils/paths';
import { pathThemeStyle } from '../../utils/pathTheme';
import { MiniTree } from './SkillTree';

/**
 * The way into Paths of Growth: one card on Home. It is not a checklist:
 * there is no checkbox, nothing due, and nothing marked missed. Before any
 * Path has begun, it invites someone into the library and names every Path
 * equally; after, it shows the Path they are growing, with its tree. Opening
 * it changes nothing.
 */
export function HomePathCard({ onOpen }) {
  const { profile } = useApp();
  const paths = readPaths(profile);
  const focus = paths.focus ? getPathSpec(paths.focus) : null;
  const spec = focus && focus.available !== false ? focus : null;
  const state = spec ? pathState(paths, spec.id) : null;

  if (!spec || !state) {
    const kept = startedPathIds(paths).length > 0;
    return (
      <section className="f41-card pth-hc" data-testid="home-path-card" data-state="invite">
        <div className="f41-card-head">
          <h3 className="f41-card-title">{LIBRARY.title}</h3>
          <span className="f41-card-meta">{LIBRARY.meta}</span>
        </div>
        <p className="pth-hc-q">{LIBRARY.growQuestion}</p>
        <ul className="pth-hc-paths" aria-label="Paths">
          {AVAILABLE_PATHS.map(p => (
            <li key={p.id} style={pathThemeStyle(p)}><span aria-hidden="true">{p.emoji}</span> {p.shortName}</li>
          ))}
        </ul>
        {kept && <p className="pth-hc-sub">{LIBRARY.kept}</p>}
        <button type="button" className="pth-btn ghost wide" onClick={() => onOpen({ library: true })} data-testid="home-path-open">
          {LIBRARY.explore}
        </button>
      </section>
    );
  }

  const statuses = skillStatuses(spec, state);
  const pr = treeProgress(spec, state);
  return (
    <section className="f41-card pth-hc" style={pathThemeStyle(spec)} data-testid="home-path-card" data-state="active" data-path={spec.id}>
      <div className="f41-card-head">
        <h3 className="f41-card-title">{LIBRARY.yourPath}</h3>
        <span className="f41-card-meta">{LIBRARY.meta}</span>
      </div>
      <button type="button" className="pth-hc-row" onClick={() => onOpen({ pathId: spec.id })} data-testid="home-path-open">
        <MiniTree spec={spec} statuses={statuses} w={64} h={80} />
        <span className="pth-hc-text">
          <span className="pth-hc-title"><span aria-hidden="true">{spec.emoji}</span> {spec.shortName}</span>
          <span className="pth-hc-sub" data-testid="home-path-progress">{pr.done ? LIBRARY.progress(pr.done, pr.total, pr.open) : LIBRARY.begin}</span>
        </span>
        <span className="pth-hc-go" aria-hidden="true">›</span>
      </button>
    </section>
  );
}
